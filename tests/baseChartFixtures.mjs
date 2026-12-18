// Edge-case chart records built from the service's sample by small mutations.
import { readFileSync } from "node:fs";

const SAMPLE = new URL("./fixtures/orange-chart-record.sample.json", import.meta.url);
export const sample = () => JSON.parse(readFileSync(SAMPLE, "utf8"));

const edit = (fn) => { const r = sample(); fn(r); return r; };

export const cases = {
  valid: sample,
  gradeE: () => edit((r) => { Object.assign(r.base, { valid: false, grade: "E", zone: "red", depth_pct: 31.2, reasons: ["red_zone", "grade_e"] }); r.levels = null; }),
  noBase: () => edit((r) => { Object.assign(r.base, { status: "no_base", valid: false, reasons: ["min_candles"], candles_after_point1: 12, candidates: [], primary_index: null, bands: [], zone: null, grade: null, depth_pct: null }); r.levels = null; }),
  noLevels: () => edit((r) => { r.levels = null; }),
  noPrimary: () => edit((r) => { r.base.primary_index = null; }),
  disagreement: () => edit((r) => { Object.assign(r.base, { pivot_disagreement: true, pivot_spread_pct: 3.2 }); }),
  nullDates: () => edit((r) => { r.bars.dates = null; }),
  version2: () => edit((r) => { r.v = 2; }),
  unequalBars: () => edit((r) => { r.bars.open.pop(); }),
  stringPrice: () => edit((r) => { r.bars.close[3] = "1300"; }),
  tooFew: () => edit((r) => { for (const k of ["open", "high", "low", "close"]) r.bars[k] = r.bars[k].slice(0, 3); r.bars.dates = r.bars.dates.slice(0, 3); r.base.point1 = null; r.base.candidates = []; r.base.primary_index = null; }),
  smallWindow: () => edit((r) => { r.chart_cfg.max_candles = 20; }),
};
