import type { Metadata } from "next";
import type { ReactNode } from "react";
import { connection } from "next/server";
import { BookRisk } from "@/components/BookRisk";
import { DataList, type Column } from "@/components/DataList";
import { EquityCurve } from "@/components/EquityCurve";
import { Ideas } from "@/components/Ideas";
import { MarketGate } from "@/components/MarketGate";
import { FreshnessBadge, LatestReviews, RecentActivity, WatchSummary } from "@/components/OrangeOverview";
import { Returns } from "@/components/Returns";
import { SiteNav } from "@/components/SiteNav";
import { Empty, RetroBadge, Section, Signed, SymbolLink } from "@/components/ui";
import { asNumber, day, inr, pct, price, signedInr } from "@/lib/format";
import { getDashboard, getOrangeGate, getOrangeOverview } from "@/lib/queries";
import { FEATURES, pageMetadata, parseStrategy, STRATEGIES, type Strategy } from "@/lib/strategy";
import type { ClosedTrade, OpenPosition, PendingEntry, StrategySummary } from "@/lib/types";

// A position whose DB-reported distance to stop is at or below this is highlighted.
const NEAR_STOP_PCT = 3;

function isNearStop(p: OpenPosition): boolean {
  const dist = asNumber(p.dist_to_stop_pct);
  return dist !== null && dist <= NEAR_STOP_PCT;
}

function openColumns(strategy: Strategy): Column<OpenPosition>[] {
  const shared: Column<OpenPosition>[] = [
    { label: "Symbol", cell: (p) => <Sym id={p.signal_id} symbol={p.symbol} retro={p.retro_seeded} strategy={strategy} /> },
    {
      label: "P&L %",
      primary: true,
      cell: (p) => <Signed value={p.unrealized_pct}>{pct(p.unrealized_pct)}</Signed>,
    },
    { label: "Stop", primary: true, cell: (p) => price(p.stop_current) },
    {
      label: "To stop",
      cell: (p) =>
        isNearStop(p) ? (
          <span className="font-semibold text-warn-fg">{pct(p.dist_to_stop_pct)} · near stop</span>
        ) : (
          pct(p.dist_to_stop_pct)
        ),
    },
    { label: "Filled", cell: (p) => day(p.fill_date) },
    { label: "Fill", cell: (p) => price(p.fill_price) },
    { label: "Last close", cell: (p) => price(p.last_close) },
  ];
  if (strategy !== "orange") return shared;
  return [
    ...shared,
    { label: "Target", cell: (p) => price(p.orange?.target_price) },
    { label: "To target", cell: (p) => pct(p.orange?.dist_to_target_pct) },
    { label: "Trend", cell: (p) => <TrendFlags p={p} /> },
  ];
}

function closedColumns(strategy: Strategy): Column<ClosedTrade>[] {
  return [
    { label: "Symbol", cell: (t) => <Sym id={t.signal_id} symbol={t.symbol} retro={t.retro_seeded} strategy={strategy} /> },
    {
      label: "P&L",
      primary: true,
      cell: (t) => <Signed value={t.realized_pnl}>{signedInr(t.realized_pnl, 2)}</Signed>,
    },
    { label: "Reason", primary: true, cell: (t) => t.exit_reason ?? "—" },
    { label: "Entry", cell: (t) => day(t.fill_date) },
    { label: "Entry price", cell: (t) => price(t.fill_price) },
    { label: "Exit", cell: (t) => day(t.exit_date) },
    { label: "Exit price", cell: (t) => price(t.exit_price) },
  ];
}

function pendingColumns(strategy: Strategy): Column<PendingEntry>[] {
  return [
    {
      label: "Symbol",
      cell: (e) => <Sym id={e.signal_id} symbol={e.symbol} retro={Boolean(e.signals?.retro_seeded)} strategy={strategy} />,
    },
    { label: "Stop", primary: true, cell: (e) => price(e.stop_initial) },
    { label: "Verdict", cell: (e) => e.signals?.verdict ?? "—" },
    {
      label: "Entry zone",
      cell: (e) => (
        <>
          {price(e.entry_low)} – {price(e.entry_high)}
        </>
      ),
    },
    {
      label: "Window",
      cell: (e) => (
        <>
          {day(e.window_start)} – {day(e.window_end)}
        </>
      ),
    },
  ];
}

// What each empty Orange position list needs before it shows a row.
const ORANGE_EMPTY_HINTS = {
  open: "One appears after a signal meets the paper fill rules.",
  closed: "A trade appears here once an open position is exited.",
  pending: "One appears when a run records a buy-zone signal, until it fills or its entry window ends.",
};

export async function generateMetadata({ searchParams }: PageProps<"/">): Promise<Metadata> {
  return pageMetadata(parseStrategy((await searchParams).strategy));
}

export default async function Home({ searchParams }: PageProps<"/">) {
  await connection(); // render per request: data changes whenever a run processes the ledger
  const query = await searchParams;
  const strategy = parseStrategy(query.strategy);
  const features = FEATURES[strategy];
  const orange = strategy === "orange";
  const [{ equity, open, closed, pending, summary, bookRisk, ideas, monthly, yearly }, market, overview] =
    await Promise.all([
      getDashboard(strategy),
      features.marketGate ? getOrangeGate() : null,
      orange ? getOrangeOverview() : null,
    ]);
  const latest = equity.at(-1);
  const tab = query.ideas === "watch" ? "watch" : "entry";
  const dataDate = summary?.processed_through ?? null;
  const hint = (key: keyof typeof ORANGE_EMPTY_HINTS) => (orange ? `. ${ORANGE_EMPTY_HINTS[key]}` : null);

  const tiles = (
    <section className="grid grid-cols-2 gap-3 sm:grid-cols-5" aria-label="Summary">
      <Tile label="Capital" value={inr(latest?.capital)} />
      <Tile label="Equity" value={inr(latest?.equity)} />
      <Tile
        label="Realised P&L"
        value={<Signed value={latest?.realized_cum ?? null}>{signedInr(latest?.realized_cum)}</Signed>}
      />
      <Tile
        label="Unrealised P&L"
        value={<Signed value={latest?.unrealized ?? null}>{signedInr(latest?.unrealized)}</Signed>}
      />
      <Tile
        label="Return"
        wide
        value={<Signed value={latest?.return_pct ?? null}>{pct(latest?.return_pct)}</Signed>}
      />
    </section>
  );

  const performance = (
    <>
      <Section title="Equity curve">
        <EquityCurve rows={equity} />
      </Section>

      <Returns monthly={monthly} yearly={yearly} />
    </>
  );

  const positions = (
    <>
      <Section title="Open positions" count={open.length}>
        {open.length === 0 ? (
          <Empty>No open positions{hint("open")}</Empty>
        ) : (
          <DataList
            rows={open}
            columns={openColumns(strategy)}
            rowKey={(p) => p.signal_id}
            highlight={isNearStop}
          />
        )}
      </Section>

      <Section title="Closed trades" count={closed.length}>
        {closed.length === 0 ? (
          <Empty>No closed trades yet{hint("closed")}</Empty>
        ) : (
          <DataList rows={closed} columns={closedColumns(strategy)} rowKey={(t) => t.signal_id} />
        )}
      </Section>

      <Section title="Pending entries" count={pending.length}>
        {pending.length === 0 ? (
          <Empty>No pending entries{hint("pending")}</Empty>
        ) : (
          <DataList rows={pending} columns={pendingColumns(strategy)} rowKey={(e) => e.signal_id} />
        )}
      </Section>
    </>
  );

  return (
    <>
      <SiteNav strategy={strategy} />
      <main className="mx-auto flex max-w-5xl flex-col gap-4 px-4 py-6 sm:py-8">
        <header className="mb-2">
          <h1 className="text-2xl font-semibold tracking-tight">Paper P&amp;L</h1>
          <p className="text-sm text-muted">{subtitle(strategy, summary)}</p>
          {overview && <FreshnessBadge dataDate={dataDate} latestRun={overview.latestRun} />}
        </header>

        {market && <MarketGate {...market} />}
        {overview && <WatchSummary items={overview.watchlist} dataDate={dataDate} />}

        {tiles}

        <BookRisk row={bookRisk} />

        {features.ideas && <Ideas ideas={ideas} tab={tab} />}

        {/* Orange leads with the positions; Breakout keeps the curve above them. */}
        {orange ? positions : performance}
        {orange ? performance : positions}

        {overview && <LatestReviews reviews={overview.reviews} />}
        {overview && <RecentActivity rows={overview.activity} />}

        <footer className="pt-2 text-xs text-muted">
          Figures are computed by the tracker database; this page only displays them. Paper trading, not
          investment advice.
        </footer>
      </main>
    </>
  );
}

/** "<book> · Data through <date>", plus the not-yet-open and no-runs states. Dates compare as stored strings. */
function subtitle(strategy: Strategy, s: StrategySummary | null): string {
  const parts = [STRATEGIES[strategy].subtitle, `Data through ${day(s?.processed_through)}`];
  if (s?.book_started_on && s.processed_through && s.book_started_on > s.processed_through) {
    parts.push(`Book opens ${day(s.book_started_on)}`);
  }
  if (s && !s.last_run_at) parts.push("No runs yet");
  return parts.join(" · ");
}

/** Orange's close-based exit signals: below the 8 EMA trims, below the 21 EMA exits. */
function TrendFlags({ p }: { p: OpenPosition }) {
  const o = p.orange;
  if (!o) return "—";
  const flags = [
    o.below_ema8 && <Flag key="8" tone="bg-warn-bg text-warn-fg">below 8 EMA</Flag>,
    o.below_ema21 && <Flag key="21" tone="bg-chip text-loss">below 21 EMA</Flag>,
    o.partial_exit_done && <Flag key="p" tone="bg-chip text-muted">partial exit</Flag>,
  ].filter(Boolean);
  return flags.length > 0 ? (
    <span className="inline-flex flex-wrap gap-1">{flags}</span>
  ) : (
    <span className="text-muted">above 8 &amp; 21 EMA</span>
  );
}

function Flag({ tone, children }: { tone: string; children: ReactNode }) {
  return <span className={`rounded px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-wide ${tone}`}>{children}</span>;
}

function Sym({ id, symbol, retro, strategy }: { id: number; symbol: string; retro: boolean; strategy: Strategy }) {
  return (
    <>
        <SymbolLink id={id} symbol={symbol} strategy={strategy} />
        {retro && <RetroBadge />}
    </>
  );
}

function Tile({ label, value, wide }: { label: string; value: ReactNode; wide?: boolean }) {
  return (
    <div className={`rounded-xl border border-line bg-surface p-3 sm:p-4 ${wide ? "col-span-2 sm:col-span-1" : ""}`}>
      <div className="text-xs text-muted">{label}</div>
      <div className="mt-1 text-lg font-semibold tabular-nums sm:text-xl">{value}</div>
    </div>
  );
}
