// Orange base chart record: validation and layout as plain numbers. No React and no "@/" imports,
// so Node can run it directly under `node --test`. Nothing here recomputes a base: zones, points,
// pivot and trade levels are drawn exactly as the selection service stored them.

export const RECORD_VERSION = 1;
/** Fewer candles than this in the window and the chart is not drawn. */
export const MIN_CANDLES = 5;
const PAD = 0.06;

export type BasePoint = { n: number; idx: number; kind: "high" | "low"; price: number };
export type BaseCandidate = {
  k: number;
  points: BasePoint[];
  pivot: BasePoint | null;
  tentative: BasePoint | null;
  flags: string[];
};
export type ZoneName = "green" | "blue" | "red";
export type Band = { name: ZoneName; low: number; high: number };
export type TradeLevels = {
  band_low: number;
  band_high: number;
  stop: number;
  target: number;
  stop_pct: number;
  target_pct: number;
};
export type BaseRecord = {
  v: 1;
  symbol: string;
  as_of_label: string;
  chart_cfg: { candles_before_point1: number; max_candles: number };
  bars: { dates: string[] | null; open: number[]; high: number[]; low: number[]; close: number[] };
  base: {
    status: "base" | "no_base";
    valid: boolean;
    reasons: string[];
    point1: BasePoint | null;
    candles_after_point1: number;
    base_low: number | null;
    base_low_idx: number | null;
    depth_pct: number | null;
    grade: string | null;
    zone: ZoneName | null;
    bands: Band[];
    primary_index: number | null;
    candidates: BaseCandidate[];
    pivot_spread_pct: number | null;
    pivot_disagreement: boolean;
    regime: string;
  };
  levels: TradeLevels | null;
};

export type Parsed = { ok: true; record: BaseRecord } | { ok: false; reason: "version" | "malformed"; message: string };

const bad = (message: string): Parsed => ({ ok: false, reason: "malformed", message });
const isNum = (x: unknown): x is number => typeof x === "number" && Number.isFinite(x);
const isObj = (x: unknown): x is Record<string, unknown> => typeof x === "object" && x !== null && !Array.isArray(x);
const numOrNull = (x: unknown) => x === null || x === undefined || isNum(x);

function okPoint(p: unknown, n: number): boolean {
  return isObj(p) && isNum(p.n) && isNum(p.idx) && isNum(p.price) && (p.kind === "high" || p.kind === "low") && p.idx >= 0 && p.idx < n;
}

/** Checks a stored record and returns it typed, or says why it cannot be drawn. Never throws. */
export function parseRecord(raw: unknown): Parsed {
  if (!isObj(raw)) return bad("The record is not an object.");
  if (raw.v !== RECORD_VERSION) {
    return { ok: false, reason: "version", message: `Chart record version ${String(raw.v)} is not supported.` };
  }
  const bars = raw.bars;
  if (!isObj(bars)) return bad("The record has no bars.");
  const keys = ["open", "high", "low", "close"] as const;
  for (const k of keys) {
    if (!Array.isArray(bars[k])) return bad(`Bars are missing "${k}".`);
  }
  const n = (bars.close as unknown[]).length;
  for (const k of keys) {
    const a = bars[k] as unknown[];
    if (a.length !== n) return bad("Bar arrays differ in length.");
    if (!a.every(isNum)) return bad(`Bars hold a non-numeric ${k} price.`);
  }
  if (n < MIN_CANDLES) return bad(`Only ${n} candles are stored; at least ${MIN_CANDLES} are needed.`);
  let dates: string[] | null = null;
  if (bars.dates !== null && bars.dates !== undefined) {
    if (!Array.isArray(bars.dates) || bars.dates.length !== n || !bars.dates.every((d) => typeof d === "string")) {
      return bad("Bar dates do not match the bars.");
    }
    dates = bars.dates as string[];
  }
  const cfg = raw.chart_cfg;
  if (!isObj(cfg) || !isNum(cfg.candles_before_point1) || !isNum(cfg.max_candles) || cfg.max_candles < 1) {
    return bad("Chart settings are missing.");
  }
  const base = raw.base;
  if (!isObj(base)) return bad("The record has no base result.");
  if (base.status !== "base" && base.status !== "no_base") return bad("Base status is unknown.");
  if (!Array.isArray(base.reasons) || !base.reasons.every((r) => typeof r === "string")) return bad("Base reasons are malformed.");
  if (base.point1 != null && !okPoint(base.point1, n)) return bad("Point 1 is out of range.");
  if (!Array.isArray(base.bands)) return bad("Zone bands are malformed.");
  for (const b of base.bands) {
    if (!isObj(b) || !isNum(b.low) || !isNum(b.high) || !["green", "blue", "red"].includes(b.name as string)) {
      return bad("A zone band is malformed.");
    }
  }
  if (!Array.isArray(base.candidates)) return bad("Candidates are malformed.");
  for (const c of base.candidates) {
    if (!isObj(c) || !Array.isArray(c.points) || !c.points.every((p) => okPoint(p, n))) return bad("A candidate point is out of range.");
    if (c.pivot != null && !okPoint(c.pivot, n)) return bad("A candidate pivot is out of range.");
    if (c.tentative != null && !okPoint(c.tentative, n)) return bad("A tentative point is out of range.");
  }
  const pi = base.primary_index;
  if (pi != null && !(Number.isInteger(pi) && (pi as number) >= 0 && (pi as number) < base.candidates.length)) {
    return bad("The primary candidate index is out of range.");
  }
  for (const k of ["base_low", "depth_pct", "pivot_spread_pct"] as const) {
    if (!numOrNull(base[k])) return bad(`Base ${k} is not a number.`);
  }
  const lv = raw.levels;
  if (lv != null) {
    if (!isObj(lv) || !(["band_low", "band_high", "stop", "target", "stop_pct", "target_pct"] as const).every((k) => isNum(lv[k]))) {
      return bad("Trade levels are malformed.");
    }
  }
  const value = raw as unknown as BaseRecord;
  // Fill defaults for fields the contract allows to be absent, so the drawing code has one shape.
  const record: BaseRecord = {
    ...value,
    symbol: typeof raw.symbol === "string" ? raw.symbol : "",
    as_of_label: typeof raw.as_of_label === "string" ? raw.as_of_label : "",
    bars: { ...value.bars, dates },
    levels: lv == null ? null : (lv as TradeLevels),
    base: {
      ...value.base,
      point1: (base.point1 ?? null) as BasePoint | null,
      primary_index: (pi ?? null) as number | null,
      base_low: (base.base_low ?? null) as number | null,
      depth_pct: (base.depth_pct ?? null) as number | null,
      pivot_spread_pct: (base.pivot_spread_pct ?? null) as number | null,
      grade: (base.grade ?? null) as string | null,
      zone: (base.zone ?? null) as ZoneName | null,
      candles_after_point1: isNum(base.candles_after_point1) ? base.candles_after_point1 : 0,
      pivot_disagreement: base.pivot_disagreement === true,
      regime: typeof base.regime === "string" ? base.regime : "",
    },
  };
  return { ok: true, record };
}

// ---------------------------------------------------------------------------------- layout

export type LayoutCandle = { i: number; date: string | null; open: number; high: number; low: number; close: number };
export type LayoutPoint = BasePoint & { i: number };
export type LayoutCandidate = {
  k: number;
  primary: boolean;
  points: LayoutPoint[];
  pivot: LayoutPoint | null;
  tentative: LayoutPoint | null;
  flags: string[];
};
export type CloseState = "below" | "in" | "above";

export type BaseLayout = {
  /** Index of the first drawn bar in the stored arrays. */
  start: number;
  count: number;
  /** True when the window was cut to the latest max_candles. */
  capped: boolean;
  yMin: number;
  yMax: number;
  candles: LayoutCandle[];
  /** Window index where zones start (point 1, clamped to the window). */
  zoneFrom: number;
  bands: Band[];
  candidates: LayoutCandidate[];
  primary: LayoutCandidate | null;
  pivot: LayoutPoint | null;
  levels: TradeLevels | null;
  lastClose: number;
  closeState: CloseState | null;
  firstDate: string | null;
  lastDate: string | null;
};

export function layoutBase(rec: BaseRecord): BaseLayout {
  const { bars, base, chart_cfg: cfg, levels } = rec;
  const total = bars.close.length;
  let start = 0;
  if (base.point1) start = Math.max(0, base.point1.idx - cfg.candles_before_point1);
  let capped = false;
  if (total - start > cfg.max_candles) {
    start = total - cfg.max_candles;
    capped = true;
  }
  const count = total - start;
  const at = (p: BasePoint): LayoutPoint => ({ ...p, i: Math.max(0, p.idx - start) });

  const candles: LayoutCandle[] = [];
  for (let j = start; j < total; j++) {
    candles.push({
      i: j - start,
      date: bars.dates ? bars.dates[j] : null,
      open: bars.open[j],
      high: bars.high[j],
      low: bars.low[j],
      close: bars.close[j],
    });
  }

  const candidates: LayoutCandidate[] = base.candidates.map((c, k) => ({
    k: c.k,
    primary: k === base.primary_index,
    points: c.points.map(at),
    pivot: c.pivot ? at(c.pivot) : null,
    tentative: c.tentative ? at(c.tentative) : null,
    flags: c.flags ?? [],
  }));
  const primary = candidates.find((c) => c.primary) ?? null;

  const values = [
    ...candles.flatMap((c) => [c.high, c.low]),
    ...base.bands.flatMap((b) => [b.low, b.high]),
    ...(levels ? [levels.band_low, levels.band_high, levels.stop, levels.target] : []),
  ];
  const lo = Math.min(...values);
  const hi = Math.max(...values);
  const span = hi - lo || hi * 0.02 || 1;

  const lastClose = bars.close[total - 1];
  const closeState: CloseState | null = levels
    ? lastClose < levels.band_low ? "below" : lastClose > levels.band_high ? "above" : "in"
    : null;

  return {
    start,
    count,
    capped,
    yMin: lo - span * PAD,
    yMax: hi + span * PAD,
    candles,
    zoneFrom: base.point1 ? Math.max(0, base.point1.idx - start) : 0,
    bands: base.bands,
    candidates,
    primary,
    pivot: primary?.pivot ?? null,
    levels,
    lastClose,
    closeState,
    firstDate: candles[0].date,
    lastDate: candles[candles.length - 1].date,
  };
}

// ---------------------------------------------------------------------------------- wording

export type ResultLine = { tone: "gain" | "loss" | "muted"; text: string };

/** One-line result, in the service's own wording: VALID, INVALID or NO BASE. */
export function resultLine(rec: BaseRecord): ResultLine {
  const b = rec.base;
  if (b.status === "no_base") {
    const after = b.reasons.includes("min_candles") ? ` (${b.candles_after_point1} candles after point 1)` : "";
    return { tone: "loss", text: `NO BASE: ${b.reasons.join(", ") || "no reason stored"}${after}` };
  }
  const parts = [
    b.zone ? `zone ${b.zone.toUpperCase()}` : null,
    b.grade ? `grade ${b.grade}` : null,
    b.depth_pct != null ? `depth ${b.depth_pct.toFixed(1)}%` : null,
    `${(b.primary_index != null ? b.candidates[b.primary_index].points.length : 0)} points`,
    b.regime ? `${b.regime} market` : null,
  ].filter(Boolean);
  return b.valid
    ? { tone: "gain", text: `VALID base · ${parts.join(" · ")}` }
    : { tone: "loss", text: `INVALID base · ${parts.join(" · ")}` };
}

const REASONS: Record<string, string> = {
  red_zone: "The pivot sits in the red zone, which this rule set does not buy.",
  grade_e: "The base is too deep (grade E) to buy.",
  strong_market_grade: "In a strong market this depth grade is not accepted.",
  mixed_market_green_only: "In a mixed or weak market only a green-zone pivot is bought.",
  mixed_market_grade: "In a mixed or weak market this depth grade is not accepted.",
  insufficient_history: "Not enough price history to find a 52-week high and count a base.",
  min_candles: "Too few candles since the 52-week high to call it a base.",
  min_points: "Too few swing points were found to form a base.",
  flat_base: "The base is too flat to count points on.",
  no_contraction: "The swings do not contract.",
};

/** Plain sentence for a stored reason code, or the code itself when it is not one we know. */
export function explainReason(code: string): string {
  if (REASONS[code]) return REASONS[code];
  const m = /^(green|blue|red)_needs_(\d+)_points$/.exec(code);
  if (m) return `A ${m[1]}-zone pivot needs at least ${m[2]} points; fewer were counted.`;
  return code;
}
