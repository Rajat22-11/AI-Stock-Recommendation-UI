// The one place that knows which strategy reads which views. Pages parse the strategy from
// the URL and pass it on; readers look up SOURCES; nothing else names a strategy's view.
// Shared by server pages and the client nav, so it must stay free of server-only imports.

export type Strategy = "breakout" | "orange";

export const STRATEGY_PARAM = "strategy";

/** Only the exact value "orange" selects Orange; anything else (or nothing) is Breakout. */
export function parseStrategy(value: string | string[] | null | undefined): Strategy {
  return value === "orange" ? "orange" : "breakout";
}

/** Adds strategy=orange to an internal href, keeping its query and hash. Breakout hrefs are returned unchanged. */
export function withStrategy(href: string, strategy: Strategy): string {
  if (strategy === "breakout") return href;
  const [beforeHash, hash] = splitOnce(href, "#");
  const [path, query] = splitOnce(beforeHash, "?");
  const params = new URLSearchParams(query ?? "");
  params.set(STRATEGY_PARAM, strategy);
  return `${path}?${params.toString()}${hash !== undefined ? `#${hash}` : ""}`;
}

function splitOnce(s: string, sep: string): [string, string | undefined] {
  const i = s.indexOf(sep);
  return i === -1 ? [s, undefined] : [s.slice(0, i), s.slice(i + 1)];
}

/** Where a signal's detail lives: the trade page for Breakout, the watchlist drawer for Orange. */
export function signalHref(id: number, strategy: Strategy): string {
  return strategy === "orange" ? `${withStrategy("/watchlist", strategy)}&signal=${id}` : `/trade/${id}`;
}

type StrategyInfo = {
  label: string;
  /** Home page subtitle. Breakout's is the pre-switcher text and must not change. */
  subtitle: string;
  /** Fixed verdict order for run mixes and chips; unknown verdicts follow alphabetically. */
  verdictOrder: string[];
  /** Verdict → background class, so a verdict keeps its colour everywhere. */
  verdictBg: Record<string, string>;
};

export const STRATEGIES: Record<Strategy, StrategyInfo> = {
  breakout: {
    label: "Breakout",
    subtitle: "Breakout-with-volume paper book",
    verdictOrder: ["ENTRY", "ENTRY_REDUCED", "WAIT_ALERT", "WAIT", "HOLD", "NO_GO"],
    verdictBg: {
      ENTRY: "bg-v-entry",
      ENTRY_REDUCED: "bg-v-reduced",
      WAIT_ALERT: "bg-v-alert",
      WAIT: "bg-v-wait",
      HOLD: "bg-v-hold",
      NO_GO: "bg-v-nogo",
    },
  },
  orange: {
    label: "Orange",
    subtitle: "Orange swing paper book",
    verdictOrder: ["BUY_ZONE", "BUY_ZONE_REDUCED", "WATCH", "HOLD", "REDUCE", "EXIT", "SKIP", "CASH"],
    verdictBg: {
      BUY_ZONE: "bg-v-entry",
      BUY_ZONE_REDUCED: "bg-v-reduced",
      WATCH: "bg-v-wait",
      HOLD: "bg-v-hold",
      REDUCE: "bg-v-alert",
      EXIT: "bg-loss",
      SKIP: "bg-v-nogo",
      CASH: "bg-v-nogo",
    },
  },
};

const ORANGE_DESCRIPTION = "Read-only paper P&L for the Orange swing strategy.";

/**
 * Title and description for a page. Breakout's Home passes no page and inherits the root layout's;
 * its other pages keep their old titles. Orange titles and descriptions name the Orange book.
 */
export function pageMetadata(strategy: Strategy, page?: string): { title?: string; description?: string } {
  if (strategy === "breakout") return page ? { title: `${page} · Paper P&L` } : {};
  const title = [page, STRATEGIES.orange.label, "Paper P&L"].filter(Boolean).join(" · ");
  return { title, description: ORANGE_DESCRIPTION };
}

export const STRATEGY_LIST: Strategy[] = ["breakout", "orange"];

/** Top-level pages per strategy, in nav order. A path missing here does not exist for that strategy. */
export const ROUTES: Record<Strategy, { href: string; label: string }[]> = {
  breakout: [
    { href: "/", label: "Home" },
    { href: "/review", label: "Review" },
    { href: "/runs", label: "Runs" },
  ],
  orange: [
    { href: "/", label: "Home" },
    { href: "/watchlist", label: "Watchlist" },
    { href: "/signals", label: "Signals" },
    { href: "/bases", label: "Bases" },
    { href: "/review", label: "Review" },
    { href: "/runs", label: "Runs" },
  ],
};

/** The top-level route a pathname belongs to ("/trade/28" → "/trade"). */
export function routeOf(pathname: string): string {
  const first = pathname.split("/")[1];
  return first ? `/${first}` : "/";
}

export const FEATURES: Record<
  Strategy,
  { ideas: boolean; tradePage: boolean; reviewBuckets: boolean; marketGate: boolean; watchlist: boolean }
> = {
  breakout: { ideas: true, tradePage: true, reviewBuckets: true, marketGate: false, watchlist: false },
  orange: { ideas: false, tradePage: false, reviewBuckets: false, marketGate: true, watchlist: true },
};

const OPEN_SHARED =
  "signal_id, symbol, verdict, fill_date, fill_price, last_close, unrealized_pct, stop_current, dist_to_stop_pct";
const CLOSED_SHARED =
  "signal_id, symbol, verdict, fill_date, fill_price, exit_date, exit_price, exit_reason, realized_pnl";
const STATS_SHARED =
  "dimension, verdict, skill_version, closed, open, not_filled, win_rate_pct, avg_return_pct, avg_r, avg_days_held, realized_pnl";

type Sources = {
  equity: string;
  open: string;
  openColumns: string;
  positions: string;
  closedColumns: string;
  bookRisk: string;
  pnlMonthly: string;
  pnlYearly: string;
  runLog: string;
  /** Signals listed under each run (signal_id, run_id, symbol, verdict). */
  runSignals: string;
  tradeStats: string;
  tradeStatColumns: string;
  /** Order columns after `grp`, nulls last. */
  tradeStatOrder: string[];
  ruleEffectiveness: string;
};

export const SOURCES: Record<Strategy, Sources> = {
  breakout: {
    equity: "v_equity_daily",
    open: "v_open_positions",
    openColumns: `${OPEN_SHARED}, retro_seeded`,
    positions: "v_positions",
    closedColumns: `${CLOSED_SHARED}, retro_seeded`,
    bookRisk: "v_book_risk",
    pnlMonthly: "v_pnl_monthly",
    pnlYearly: "v_pnl_yearly",
    runLog: "v_run_log",
    runSignals: "v_signal_plan",
    tradeStats: "v_trade_stats",
    tradeStatColumns: `${STATS_SHARED}, why_grade, setup`,
    tradeStatOrder: ["verdict", "why_grade", "setup", "skill_version"],
    ruleEffectiveness: "v_rule_effectiveness",
  },
  orange: {
    equity: "v_orange_equity_daily",
    open: "v_orange_open_positions",
    openColumns: `${OPEN_SHARED}, target_price, dist_to_target_pct, below_ema8, below_ema21, partial_exit_done`,
    positions: "v_orange_positions",
    closedColumns: CLOSED_SHARED,
    bookRisk: "v_orange_book_risk",
    pnlMonthly: "v_orange_pnl_monthly",
    pnlYearly: "v_orange_pnl_yearly",
    runLog: "v_orange_run_log",
    runSignals: "v_orange_signals",
    tradeStats: "v_orange_trade_stats",
    tradeStatColumns: `${STATS_SHARED}, zone, rs_tag, market_state`,
    tradeStatOrder: ["verdict", "zone", "rs_tag", "market_state", "skill_version"],
    ruleEffectiveness: "v_orange_rule_effectiveness",
  },
};
