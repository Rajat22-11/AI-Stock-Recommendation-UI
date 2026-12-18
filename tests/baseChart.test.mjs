import test from "node:test";
import assert from "node:assert/strict";
import { cases } from "./baseChartFixtures.mjs";
import { parseRecord, layoutBase, explainReason, resultLine } from "../src/lib/baseChart.ts";

const ok = (name) => { const p = parseRecord(cases[name]()); assert.ok(p.ok, `${name}: ${p.message}`); return p.record; };

test("sample parses", () => { assert.equal(ok("valid").symbol, "ACE"); });
test("version 2 is named", () => {
  const p = parseRecord(cases.version2());
  assert.equal(p.ok, false); assert.equal(p.reason, "version"); assert.match(p.message, /version 2/);
});
test("malformed records are refused, not thrown", () => {
  for (const n of ["unequalBars", "stringPrice", "tooFew"]) { const p = parseRecord(cases[n]()); assert.equal(p.ok, false, n); assert.equal(p.reason, "malformed"); }
  for (const x of [null, 5, "x", [], {}]) assert.equal(parseRecord(x).ok, false);
});
test("window starts before point 1 and keeps the zones ordered", () => {
  const r = ok("valid"); const L = layoutBase(r);
  assert.equal(L.start, 247 - 20); assert.equal(L.count, 260 - 227); assert.equal(L.capped, false);
  assert.equal(L.zoneFrom, 20);
  assert.deepEqual(L.bands.map((b) => b.name), ["green", "blue", "red"]);
  assert.ok(L.bands[0].low >= L.bands[1].high - 1e-9 && L.bands[1].low >= L.bands[2].high - 1e-9);
});
test("pivot sits at its stored bar", () => {
  const L = layoutBase(ok("valid"));
  assert.equal(L.pivot.n, 5); assert.equal(L.pivot.idx, 256); assert.equal(L.pivot.i, 256 - L.start);
  assert.equal(L.primary.points.length, 6); assert.equal(L.candidates.length, 2);
  assert.equal(L.candidates.filter((c) => c.primary).length, 1);
});
test("close state and scale", () => {
  const L = layoutBase(ok("valid"));
  assert.equal(L.closeState, "below"); // 1342.6 < band_low 1355.7
  for (const v of [L.levels.stop, L.levels.target, L.levels.band_high, ...L.bands.map((b) => b.high)]) assert.ok(v > L.yMin && v < L.yMax);
});
test("no levels, no primary, null dates", () => {
  assert.equal(layoutBase(ok("noLevels")).closeState, null);
  assert.equal(layoutBase(ok("noLevels")).levels, null);
  const np = layoutBase(ok("noPrimary")); assert.equal(np.primary, null); assert.equal(np.pivot, null);
  const nd = layoutBase(ok("nullDates")); assert.equal(nd.firstDate, null); assert.equal(nd.candles[0].date, null);
});
test("max_candles caps to the latest bars", () => {
  const L = layoutBase(ok("smallWindow"));
  assert.equal(L.count, 20); assert.equal(L.start, 240); assert.equal(L.capped, true);
  assert.equal(L.zoneFrom, 7); // point 1 at 247
});
test("points before the window are clamped", () => {
  const r = ok("smallWindow"); r.base.candidates[0].points[0].idx = 5;
  assert.equal(layoutBase(r).primary.points[0].i, 0);
});
test("result lines", () => {
  assert.match(resultLine(ok("valid")).text, /^VALID base · zone GREEN · grade A · depth 5\.5% · 6 points · mixed market/);
  const e = resultLine(ok("gradeE")); assert.equal(e.tone, "loss"); assert.match(e.text, /^INVALID/);
  assert.match(resultLine(ok("noBase")).text, /^NO BASE: min_candles \(12 candles after point 1\)/);
});
test("reason explanations", () => {
  for (const c of ["red_zone", "grade_e", "strong_market_grade", "mixed_market_green_only", "mixed_market_grade", "insufficient_history", "min_candles", "min_points", "flat_base", "no_contraction"]) assert.notEqual(explainReason(c), c, c);
  assert.match(explainReason("green_needs_4_points"), /green.*at least 4/);
  assert.equal(explainReason("weird_code"), "weird_code");
});
