import "server-only";
import { cache } from "react";
import { FEATURES, SOURCES, type Strategy } from "./strategy";
import {
  checklistOf,
  isNearMiss,
  PAGE_SIZE,
  SIGNAL_VERDICTS,
  type SignalFilters,
  type ViewCheck,
} from "./signals";
import { supabase } from "./supabase";
import type {
  BookRisk,
  ChecklistRow,
  ClosedTrade,
  Dashboard,
  EquityRow,
  Idea,
  LedgerEvent,
  OpenPosition,
  Activity,
  GateRead,
  OrangeGate,
  OrangeOpenExtras,
  OrangeOverview,
  OrangeSignal,
  PendingEntry,
  Plan,
  PnlMonth,
  PnlYear,
  PositionLite,
  PriceBar,
  Rationale,
  Review,
  ReviewNote,
  RuleEffect,
  RunRow,
  RunSignal,
  SignalEntry,
  SignalsPage,
  SignalOutcome,
  StrategySummary,
  Trade,
  TradeReviewRow,
  TradeStat,
  WatchItem,
  Watchlist,
} from "./types";

// Every figure comes from a DB view or table; this module only selects and orders.
// Each reader runs its selects in one Promise.all and throws on any error, so a page
// either has all its data or shows the "unreachable" error.

type Result = { error: { message: string } | null };

function check(...results: Result[]) {
  for (const r of results) {
    if (r.error) throw new Error(`Supabase read failed: ${r.error.message}`);
  }
}

const PLAN_COLUMNS =
  "signal_id, run_id, symbol, signal_date, verdict, setup, stage, why_grade, priority_rank, excluded, retro_seeded, skill_version, entry_ref, entry_high, stop_ref, trim_ref, size_pct, risk_pct_plan, reward_pct_plan, rr_plan, position_value, rupee_risk, rupee_reward_at_trim, capital_risk_pct, passes, weak, fails, failed_rules, book_status, book_reason";

const RATIONALE_COLUMNS = "thesis, catalyst, risks, invalidation, alternatives, data_gaps, confidence";

const REVIEW_COLUMNS =
  "signal_id, symbol, verdict, why_grade, status, fill_date, fill_price, stop_at_fill, trim_price, exit_date, exit_price, exit_reason, realized_pnl, r_multiple, days_held, skill_stop, mfe_pct, mae_pct, skill_stop_still_intact, post_exit_run_pct, auto_tag, review_tag, review_lesson, review_author";

/** Stands in for a read the selected strategy doesn't have, so Promise.all keeps its shape. */
const NO_ROWS = Promise.resolve({ data: [] as unknown[], error: null });

export async function getDashboard(strategy: Strategy): Promise<Dashboard> {
  const db = supabase();
  const src = SOURCES[strategy];
  const [equity, open, closed, pending, summary, bookRisk, ideas, monthly, yearly] = await Promise.all([
    db
      .from(src.equity)
      .select("as_of, capital, equity, realized_cum, unrealized, return_pct")
      .order("as_of"),
    db
      .from(src.open)
      .select(src.openColumns)
      .order("dist_to_stop_pct", { ascending: true, nullsFirst: false }),
    db
      .from(src.positions)
      .select(src.closedColumns)
      .eq("status", "closed")
      .order("exit_date", { ascending: false })
      .order("signal_id"),
    db
      .from("positions")
      .select(
        "signal_id, symbol, entry_low, entry_high, window_start, window_end, stop_initial, signals(verdict, retro_seeded)",
      )
      .eq("status", "pending")
      .eq("strategy", strategy)
      .order("window_start")
      .order("signal_id"),
    db
      .from("v_strategy_summary")
      .select("strategy, label, processed_through, book_started_on, last_run_at")
      .eq("strategy", strategy)
      .maybeSingle(),
    db
      .from(src.bookRisk)
      .select(
        "as_of, equity, cash, cash_pct, open_positions, max_open_positions, open_risk_rupees, open_risk_pct, pending_committed_rupees, cash_after_pending",
      )
      .maybeSingle(),
    FEATURES[strategy].ideas
      ? db
          .from("v_suggestions")
          .select(
            `bucket, ${PLAN_COLUMNS}, why_text, alert_trigger, req_vol_abs, ${RATIONALE_COLUMNS}, book_cash, fundable_now`,
          )
          .order("priority_rank", { ascending: true, nullsFirst: false })
          .order("rr_plan", { ascending: false, nullsFirst: false })
      : NO_ROWS,
    db
      .from(src.pnlMonthly)
      .select("month, pnl, return_pct, realized, trades_closed, winners")
      .order("month", { ascending: false }),
    db
      .from(src.pnlYearly)
      .select("year, equity_end, pnl, return_pct, trades_closed")
      .order("year", { ascending: false }),
  ]);
  check(equity, open, closed, pending, summary, bookRisk, ideas, monthly, yearly);

  return {
    equity: (equity.data ?? []) as EquityRow[],
    open: ((open.data ?? []) as unknown as Record<string, unknown>[]).map((r) => toOpenPosition(r, strategy)),
    closed: ((closed.data ?? []) as unknown as ClosedTrade[]).map((t) => ({ ...t, retro_seeded: Boolean(t.retro_seeded) })),
    pending: (pending.data ?? []) as unknown as PendingEntry[],
    summary: (summary.data ?? null) as StrategySummary | null,
    bookRisk: (bookRisk.data ?? null) as BookRisk | null,
    ideas: (ideas.data ?? []) as unknown as Idea[],
    monthly: (monthly.data ?? []) as PnlMonth[],
    yearly: (yearly.data ?? []) as PnlYear[],
  };
}

/** Orange has no retro seeding and carries its own target/EMA columns, kept apart from the shared shape. */
function toOpenPosition(r: Record<string, unknown>, strategy: Strategy): OpenPosition {
  const p = { ...r, retro_seeded: Boolean(r.retro_seeded) } as unknown as OpenPosition;
  if (strategy !== "orange") return p;
  const { target_price, dist_to_target_pct, below_ema8, below_ema21, partial_exit_done } = r as OrangeOpenExtras;
  return { ...p, orange: { target_price, dist_to_target_pct, below_ema8, below_ema21, partial_exit_done } };
}

/** Bars older than this many days before the latest bar are not charted (52 weeks + slack). */
const BAR_LOOKBACK_DAYS = 371;

/**
 * Everything the trade page shows for one signal, or null when the signal has no plan row.
 * Wrapped in cache() so generateMetadata and the page share one set of reads per request.
 */
export const getTrade = cache(async (signalId: number): Promise<Trade | null> => {
  const db = supabase();
  const [plan, signal, rationale, checklist, review, note, position, events, exclusion] =
    await Promise.all([
      db.from("v_signal_plan").select(PLAN_COLUMNS).eq("signal_id", signalId).maybeSingle(),
      db.from("signals").select("why_text, pivot").eq("id", signalId).maybeSingle(),
      db.from("signal_rationale").select(RATIONALE_COLUMNS).eq("signal_id", signalId).maybeSingle(),
      db
        .from("v_signal_checklist")
        .select("ord, rule, measured, target, status")
        .eq("signal_id", signalId)
        .order("ord"),
      db.from("v_trade_review").select(REVIEW_COLUMNS).eq("signal_id", signalId).maybeSingle(),
      db
        .from("trade_reviews")
        .select("signal_id, symbol, tag, lesson, author, created_at")
        .eq("signal_id", signalId)
        .order("created_at", { ascending: false })
        .limit(1),
      db
        .from("positions")
        .select("status, fill_date, fill_price, stop_current, exit_date, exit_price, exit_reason")
        .eq("signal_id", signalId)
        .maybeSingle(),
      db
        .from("events")
        .select("id, event_date, event_type, price, qty, pnl, rule")
        .eq("signal_id", signalId)
        .order("event_date")
        .order("id"),
      db.from("signal_exclusions").select("batch, reason").eq("signal_id", signalId).maybeSingle(),
    ]);
  check(plan, signal, rationale, checklist, review, note, position, events, exclusion);
  if (!plan.data) return null;

  const p = plan.data as unknown as Plan;
  const latest = await db
    .from("price_bars")
    .select("bar_date")
    .eq("symbol", p.symbol)
    .order("bar_date", { ascending: false })
    .limit(1)
    .maybeSingle();
  check(latest);

  let bars: PriceBar[] = [];
  if (latest.data) {
    const barRows = await db
      .from("price_bars")
      .select("bar_date, open, high, low, close, volume")
      .eq("symbol", p.symbol)
      .gte("bar_date", daysBefore(latest.data.bar_date as string, BAR_LOOKBACK_DAYS))
      .order("bar_date");
    check(barRows);
    bars = (barRows.data ?? []) as PriceBar[];
  }

  return {
    plan: p,
    signal: (signal.data ?? { why_text: null, pivot: null }) as Trade["signal"],
    rationale: (rationale.data ?? null) as Rationale | null,
    checklist: (checklist.data ?? []) as ChecklistRow[],
    review: (review.data ?? null) as TradeReviewRow | null,
    note: ((note.data ?? [])[0] ?? null) as ReviewNote | null,
    position: (position.data ?? null) as PositionLite | null,
    events: (events.data ?? []) as LedgerEvent[],
    exclusion: (exclusion.data ?? null) as Trade["exclusion"],
    bars,
  };
});

/** "YYYY-MM-DD" minus n calendar days, as a date string (UTC arithmetic on a date, no timezone). */
function daysBefore(date: string, n: number): string {
  const [y, m, d] = date.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d) - n * 86_400_000).toISOString().slice(0, 10);
}

export async function getReview(strategy: Strategy): Promise<Review> {
  const db = supabase();
  const src = SOURCES[strategy];
  // The outcome lists (and so their reads) exist only for Breakout; notes and positions are raw
  // tables shared by both books, so they are filtered to the strategy.
  const buckets = FEATURES[strategy].reviewBuckets;
  const stats = src.tradeStatOrder.reduce(
    (q, col) => q.order(col, { nullsFirst: false }),
    db.from(src.tradeStats).select(src.tradeStatColumns).order("grp"),
  );
  const [reviews, notes, positions, exclusions, outcomes, rules, statRows] = await Promise.all([
    buckets ? db.from("v_trade_review").select(REVIEW_COLUMNS) : NO_ROWS,
    buckets
      ? db
          .from("trade_reviews")
          .select("signal_id, symbol, tag, lesson, author, created_at, signals(verdict, signal_date)")
          .eq("strategy", strategy)
          .order("created_at", { ascending: false })
      : NO_ROWS,
    buckets ? db.from("positions").select("signal_id, status").eq("strategy", strategy) : NO_ROWS,
    buckets ? db.from("signal_exclusions").select("signal_id") : NO_ROWS,
    buckets
      ? db
          .from("v_signal_outcomes")
          .select(
            "signal_id, symbol, signal_date, verdict, provisional, trigger_hit_date, ret_4w_pct, max_up_4w_pct, max_down_4w_pct",
          )
          .order("signal_date", { ascending: false })
          .order("signal_id", { ascending: false })
      : NO_ROWS,
    db
      .from(src.ruleEffectiveness)
      .select("ord, rule, status, trades, winners, avg_r, avg_return_pct")
      .order("ord"),
    stats,
  ]);
  check(reviews, notes, positions, exclusions, outcomes, rules, statRows);

  return {
    reviews: (reviews.data ?? []) as unknown as TradeReviewRow[],
    notes: (notes.data ?? []) as unknown as Review["notes"],
    positioned: new Map(
      ((positions.data ?? []) as { signal_id: number; status: string }[]).map((r) => [Number(r.signal_id), String(r.status)]),
    ),
    excluded: new Set(((exclusions.data ?? []) as { signal_id: number }[]).map((r) => Number(r.signal_id))),
    outcomes: (outcomes.data ?? []) as unknown as SignalOutcome[],
    rules: (rules.data ?? []) as RuleEffect[],
    stats: (statRows.data ?? []) as unknown as TradeStat[],
  };
}

export async function getRuns(strategy: Strategy): Promise<{ runs: RunRow[]; signals: RunSignal[] }> {
  const db = supabase();
  const src = SOURCES[strategy];
  const [runs, signals] = await Promise.all([
    db
      .from(src.runLog)
      .select(
        "run_id, run_type, data_as_of, started_at, skill_version, model, status, summary, verdicts, observations, lessons, proposed_change, proposal_status",
      )
      .order("started_at", { ascending: false, nullsFirst: false })
      .order("run_id", { ascending: false }),
    db.from(src.runSignals).select("signal_id, run_id, symbol, verdict").order("symbol"),
  ]);
  check(runs, signals);
  return {
    runs: (runs.data ?? []) as RunRow[],
    signals: (signals.data ?? []) as RunSignal[],
  };
}

/** The newest Orange market gate and the book's data date. */
export async function getOrangeGate(): Promise<GateRead> {
  const db = supabase();
  const [gate, summary] = await Promise.all([
    db
      .from("orange_gate_log")
      .select("as_of, state, pct_above_50dma, index_trend, ad_ratio, advances, declines, size_cap_pct, notes")
      .order("as_of", { ascending: false })
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle(),
    db.from("v_strategy_summary").select("processed_through").eq("strategy", "orange").maybeSingle(),
  ]);
  check(gate, summary);
  return {
    gate: (gate.data ?? null) as OrangeGate | null,
    processedThrough: (summary.data?.processed_through ?? null) as string | null,
  };
}

const ORANGE_PLAN_COLUMNS =
  "signal_id, symbol, signal_date, verdict, priority_rank, pivot, band_low, band_high, stop, stop_pct, target_pct, reward_risk, size_pct, window_start, window_end, market_state, zone, base_points, base_candles, base_depth_pct, base_grade, rs_tag, perf_3m, perf_6m, perf_12m, group_rank, is_leader, demand_grade, comparative_passes, comparative_needed, fundamentals_score, risk_sources, risk_source_count, proxies, why_text, notes";

const WATCH_COLUMNS = `${ORANGE_PLAN_COLUMNS}, target, position_value, rupee_risk, portfolio_risk_pct, last_close, last_dist_to_pivot_pct, last_close_in_band`;

function readWatchlist() {
  return supabase()
    .from("v_orange_watchlist")
    .select(WATCH_COLUMNS)
    .order("priority_rank", { ascending: true, nullsFirst: false })
    .order("symbol");
}

/** Home's activity feed length and number of reviews. */
const ACTIVITY_ROWS = 10;
const REVIEW_ROWS = 3;

/** What Orange Home shows besides the paper book. */
export async function getOrangeOverview(): Promise<OrangeOverview> {
  const db = supabase();
  const [watchlist, latestRun, reviews, activity] = await Promise.all([
    readWatchlist(),
    db
      .from("v_orange_run_log")
      .select("run_id, status, started_at")
      .order("started_at", { ascending: false, nullsFirst: false })
      .order("run_id", { ascending: false })
      .limit(1)
      .maybeSingle(),
    db
      .from("v_orange_run_log")
      .select("run_id, run_type, data_as_of, observations, lessons")
      .or("observations.not.is.null,lessons.not.is.null")
      .order("started_at", { ascending: false, nullsFirst: false })
      .order("run_id", { ascending: false })
      .limit(REVIEW_ROWS),
    db
      .from("v_orange_activity")
      .select("ts, d, kind, symbol, what, price, qty, pnl, detail, signal_id, position_id")
      .order("ts", { ascending: false })
      .order("signal_id", { ascending: false })
      .limit(ACTIVITY_ROWS),
  ]);
  check(watchlist, latestRun, reviews, activity);
  return {
    watchlist: (watchlist.data ?? []) as unknown as WatchItem[],
    latestRun: (latestRun.data ?? null) as OrangeOverview["latestRun"],
    reviews: (reviews.data ?? []) as OrangeOverview["reviews"],
    activity: (activity.data ?? []) as Activity[],
  };
}

/** The Orange watchlist, plus one signal and its checklist when the drawer asks for it. */
export async function getWatchlist(signalId: number | null): Promise<Watchlist> {
  const db = supabase();
  const [items, signal, checklist] = await Promise.all([
    readWatchlist(),
    signalId === null
      ? Promise.resolve({ data: null, error: null })
      : db
          .from("v_orange_signals")
          .select(`${ORANGE_PLAN_COLUMNS}, run_id, target_price, superseded, excluded`)
          .eq("signal_id", signalId)
          .maybeSingle(),
    signalId === null
      ? NO_ROWS
      : db
          .from("v_orange_signal_checklist")
          .select("ord, rule, measured, target, status")
          .eq("signal_id", signalId)
          .order("ord"),
  ]);
  check(items, signal, checklist);
  return {
    items: (items.data ?? []) as unknown as WatchItem[],
    signal:
      signalId === null
        ? null
        : {
            id: signalId,
            row: (signal.data ?? null) as unknown as OrangeSignal | null,
            checklist: (checklist.data ?? []) as ChecklistRow[],
          },
  };
}

/** Rows requested per call by readAll; must not exceed the API's own row cap. */
const API_PAGE = 1000;

/** Reads every row of a query that may exceed one response. The query needs a total order. */
async function readAll<T>(
  query: (from: number, to: number) => PromiseLike<{ data: unknown; error: { message: string } | null }>,
): Promise<T[]> {
  const rows: T[] = [];
  for (;;) {
    const r = await query(rows.length, rows.length + API_PAGE - 1);
    check(r);
    const batch = (r.data ?? []) as T[];
    rows.push(...batch);
    if (batch.length < API_PAGE) return rows;
  }
}

const SIGNAL_COLUMNS = "signal_id, symbol, signal_date, verdict, source, why_text, notes";

type SignalRow = Omit<SignalEntry, "checklist">;
type ChecklistViewRow = ViewCheck & { signal_id: number };
type DetailChecklist = { signal_id: number; checklist: unknown };

function groupBySignal(rows: ChecklistViewRow[]): Map<number, ViewCheck[]> {
  const map = new Map<number, ViewCheck[]>();
  for (const r of rows) {
    const list = map.get(r.signal_id) ?? [];
    list.push(r);
    map.set(r.signal_id, list);
  }
  return map;
}

/** One page of live SKIP and WATCH signals under the URL's filters, with their checklists. */
export async function getSignals(filters: SignalFilters): Promise<SignalsPage> {
  const db = supabase();
  const verdicts: string[] = filters.verdict ? [filters.verdict] : [...SIGNAL_VERDICTS];

  const dated = await readAll<{ signal_date: string }>((from, to) =>
    db
      .from("v_orange_signals")
      .select("signal_date")
      .eq("superseded", false)
      .eq("excluded", false)
      .in("verdict", [...SIGNAL_VERDICTS])
      .order("signal_date", { ascending: false })
      .order("signal_id")
      .range(from, to),
  );
  const dates = [...new Set(dated.map((r) => r.signal_date))];
  const date = filters.date ?? dates[0] ?? "all";

  /** The matching signals, unordered. */
  const matching = (columns: string, options?: { count: "exact"; head: true }) => {
    const q = db
      .from("v_orange_signals")
      .select(columns, options)
      .eq("superseded", false)
      .eq("excluded", false)
      .in("verdict", verdicts);
    return date === "all" ? q : q.eq("signal_date", date);
  };
  const ordered = (columns: string) =>
    matching(columns).order("signal_date", { ascending: false }).order("symbol").order("signal_id");
  const clamp = (total: number) => {
    const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
    return { total, pages, page: Math.min(filters.page, pages) };
  };

  let paging: ReturnType<typeof clamp>;
  let rows: SignalRow[];
  if (!filters.near) {
    // Count first: asking for an offset past the end is an API error.
    const counted = await matching("signal_id", { count: "exact", head: true });
    check(counted);
    paging = clamp(counted.count ?? 0);
    const from = (paging.page - 1) * PAGE_SIZE;
    const page = await ordered(SIGNAL_COLUMNS).range(from, from + PAGE_SIZE - 1);
    check(page);
    rows = (page.data ?? []) as unknown as SignalRow[];
  } else {
    // The database stores no fail counts, so every candidate's statuses are counted here. The
    // checklist view is filtered the same way as the signals (it already omits superseded ones).
    const [candidates, statuses, details] = await Promise.all([
      readAll<SignalRow>((from, to) => ordered(SIGNAL_COLUMNS).range(from, to)),
      readAll<ChecklistViewRow>((from, to) => {
        const q = db
          .from("v_orange_signal_checklist")
          .select("signal_id, rule, status")
          .eq("excluded", false)
          .in("verdict", verdicts)
          .neq("status", "n/a");
        return (date === "all" ? q : q.eq("signal_date", date)).order("signal_id").order("ord").range(from, to);
      }),
      readAll<DetailChecklist>((from, to) =>
        db
          .from("orange_signal_detail")
          .select("signal_id, checklist")
          .not("checklist", "is", null)
          .order("signal_id")
          .range(from, to),
      ),
    ]);
    const view = groupBySignal(statuses);
    const detail = new Map(details.map((d) => [d.signal_id, d.checklist]));
    const near = candidates.filter((c) => isNearMiss(checklistOf(detail.get(c.signal_id), view.get(c.signal_id) ?? [])));
    paging = clamp(near.length);
    rows = near.slice((paging.page - 1) * PAGE_SIZE, paging.page * PAGE_SIZE);
  }

  let entries: SignalEntry[] = [];
  if (rows.length > 0) {
    const ids = rows.map((r) => r.signal_id);
    const [view, detail] = await Promise.all([
      db
        .from("v_orange_signal_checklist")
        .select("signal_id, rule, measured, status")
        .in("signal_id", ids)
        .order("signal_id")
        .order("ord"),
      db.from("orange_signal_detail").select("signal_id, checklist").in("signal_id", ids),
    ]);
    check(view, detail);
    const byView = groupBySignal((view.data ?? []) as ChecklistViewRow[]);
    const byDetail = new Map(((detail.data ?? []) as DetailChecklist[]).map((d) => [d.signal_id, d.checklist]));
    entries = rows.map((r) => ({
      ...r,
      checklist: checklistOf(byDetail.get(r.signal_id), byView.get(r.signal_id) ?? []),
    }));
  }

  return { dates, date, entries, ...paging };
}
