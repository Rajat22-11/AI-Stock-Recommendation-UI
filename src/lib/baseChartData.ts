import "server-only";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { supabase } from "@/lib/supabase";

// Read-only readers for the Orange chart records. They never throw: every failure becomes an
// "empty" result the page can explain. Only JSON sub-paths are selected, because a whole run
// `result` is about 1.5 MB.

export type EmptyReason = "unreadable" | "no_run" | "no_charts" | "no_record";

/** Where a chart came from. "run" and any dry-run fixture are marked as dry runs on screen. */
export type ChartSource = {
  kind: "snapshot" | "run";
  /** True unless the run's live_writes is explicitly true; snapshots are never dry runs. */
  dryRun: boolean;
  sessionDate: string | null;
  /** True only when read from ORANGE_CHART_FIXTURE_DIR (test-only). */
  fixture: boolean;
};

export type ReviewItem = {
  symbol: string;
  verdict: string;
  score: number | null;
  reasons: string[];
  pivot: number | null;
  band: [number, number] | null;
  stop: number | null;
  target: number | null;
  size_pct: number | null;
  /** The service sets `chart` only when the symbol has a record; the path itself is ignored. */
  hasChart: boolean;
};

export type RunList =
  | { kind: "list"; source: ChartSource; runType: string; omitted: number | null; items: ReviewItem[] }
  | { kind: "empty"; reason: "unreadable" | "no_run" };

export type ChartResult =
  /** `record` is raw JSON: the page validates it with parseRecord so a bad one gets its own message. */
  | { kind: "chart"; record: unknown; source: ChartSource }
  | { kind: "empty"; reason: EmptyReason; source: ChartSource | null };

const SYMBOL = /^[A-Za-z0-9&_-]{1,20}$/;
export const validSymbol = (s: string) => SYMBOL.test(s);

const num = (x: unknown): number | null => (typeof x === "number" && Number.isFinite(x) ? x : null);

function toItem(x: unknown): ReviewItem | null {
  if (typeof x !== "object" || x === null) return null;
  const r = x as Record<string, unknown>;
  if (typeof r.symbol !== "string" || !r.symbol) return null;
  const band = Array.isArray(r.band) && r.band.length === 2 && num(r.band[0]) !== null && num(r.band[1]) !== null
    ? ([r.band[0], r.band[1]] as [number, number])
    : null;
  return {
    symbol: r.symbol,
    verdict: typeof r.verdict === "string" ? r.verdict : "",
    score: num(r.score),
    reasons: Array.isArray(r.reasons) ? r.reasons.filter((s): s is string => typeof s === "string") : [],
    pivot: num(r.pivot),
    band,
    stop: num(r.stop),
    target: num(r.target),
    size_pct: num(r.size_pct),
    hasChart: r.chart != null,
  };
}

// ----------------------------------------------------------------------- fixture (test only)

/** Server-only and unset in production: lets browser tests run without database rows. */
function fixtureDir(): string | null {
  return process.env.ORANGE_CHART_FIXTURE_DIR || null;
}

async function fixtureJson(file: string): Promise<unknown | undefined> {
  try {
    return JSON.parse(await readFile(path.join(/*turbopackIgnore: true*/ fixtureDir()!, file), "utf8"));
  } catch {
    return undefined;
  }
}

async function fixtureList(): Promise<RunList> {
  const run = (await fixtureJson("run.json")) as Record<string, unknown> | undefined;
  if (!run) return { kind: "empty", reason: "no_run" };
  const items = (Array.isArray(run.review) ? run.review : []).map(toItem).filter((i): i is ReviewItem => i !== null);
  return {
    kind: "list",
    source: { kind: "run", dryRun: run.live_writes !== true, sessionDate: typeof run.session_date === "string" ? run.session_date : null, fixture: true },
    runType: typeof run.run_type === "string" ? run.run_type : "",
    omitted: num(run.review_omitted),
    items,
  };
}

// ----------------------------------------------------------------------- readers

/** The latest succeeded run's review list, or why there is none. */
export async function getBaseList(): Promise<RunList> {
  if (fixtureDir()) return fixtureList();
  try {
    const { data, error } = await supabase()
      .from("orange_run_state")
      .select("session_date, run_type, live:result->>live_writes, omitted:result->>review_omitted, review:result->review")
      .eq("status", "succeeded")
      .order("session_date", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (error) return { kind: "empty", reason: "unreadable" };
    if (!data) return { kind: "empty", reason: "no_run" };
    const row = data as unknown as {
      session_date: string;
      run_type: string;
      live: string | null;
      omitted: string | null;
      review: unknown;
    };
    const items = (Array.isArray(row.review) ? row.review : []).map(toItem).filter((i): i is ReviewItem => i !== null);
    return {
      kind: "list",
      source: { kind: "run", dryRun: row.live !== "true", sessionDate: row.session_date, fixture: false },
      runType: row.run_type,
      omitted: row.omitted !== null && Number.isFinite(Number(row.omitted)) ? Number(row.omitted) : null,
      items,
    };
  } catch {
    return { kind: "empty", reason: "unreadable" };
  }
}

const SNAP_SOURCE = (date: string | null, fixture = false): ChartSource => ({ kind: "snapshot", dryRun: false, sessionDate: date, fixture });

/** A snapshot by signal id (the drawer). Missing row is no_record; a failed read is unreadable. */
export async function getSnapshotBySignal(signalId: number): Promise<ChartResult> {
  if (fixtureDir()) {
    const rec = await fixtureJson(`snapshots/${signalId}.json`);
    return rec === undefined ? { kind: "empty", reason: "no_record", source: null } : { kind: "chart", record: rec, source: SNAP_SOURCE(null, true) };
  }
  try {
    const { data, error } = await supabase()
      .from("orange_base_snapshots")
      .select("signal_date, record")
      .eq("signal_id", signalId)
      .maybeSingle();
    if (error) return { kind: "empty", reason: "unreadable", source: null };
    if (!data) return { kind: "empty", reason: "no_record", source: null };
    const row = data as unknown as { signal_date: string; record: unknown };
    return row.record == null
      ? { kind: "empty", reason: "no_record", source: SNAP_SOURCE(row.signal_date) }
      : { kind: "chart", record: row.record, source: SNAP_SOURCE(row.signal_date) };
  } catch {
    return { kind: "empty", reason: "unreadable", source: null };
  }
}

/**
 * The chart for one symbol of a run: the snapshot for the run's session date when one exists,
 * otherwise the run's own `charts` entry. `hasChart` is the review list's flag for the symbol;
 * it tells a pruned run (flagged, no data) from a symbol that never had a record.
 */
export async function getRunChart(symbol: string, run: Extract<RunList, { kind: "list" }>, hasChart: boolean): Promise<ChartResult> {
  if (!validSymbol(symbol)) return { kind: "empty", reason: "no_record", source: run.source };
  const miss: ChartResult = { kind: "empty", reason: hasChart ? "no_charts" : "no_record", source: run.source };

  if (fixtureDir()) {
    const snap = await fixtureJson(`snapshots/by-symbol/${symbol}.json`);
    if (snap !== undefined) return { kind: "chart", record: snap, source: SNAP_SOURCE(run.source.sessionDate, true) };
    const rec = await fixtureJson(`charts/${symbol}.json`);
    return rec === undefined ? miss : { kind: "chart", record: rec, source: run.source };
  }

  try {
    const db = supabase();
    if (run.source.sessionDate) {
      const snap = await db
        .from("orange_base_snapshots")
        .select("record")
        .eq("symbol", symbol)
        .eq("signal_date", run.source.sessionDate)
        .limit(1)
        .maybeSingle();
      const rec = (snap.data as { record?: unknown } | null)?.record;
      if (!snap.error && rec != null) return { kind: "chart", record: rec, source: SNAP_SOURCE(run.source.sessionDate) };
    }
    const { data, error } = await db
      .from("orange_run_state")
      .select(`chart:result->charts->${symbol}`)
      .eq("status", "succeeded")
      .order("session_date", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (error) return { kind: "empty", reason: "unreadable", source: run.source };
    const chart = (data as unknown as { chart?: unknown } | null)?.chart;
    return chart == null ? miss : { kind: "chart", record: chart, source: run.source };
  } catch {
    return { kind: "empty", reason: "unreadable", source: run.source };
  }
}
