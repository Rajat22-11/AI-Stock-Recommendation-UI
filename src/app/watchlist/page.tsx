import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import Link from "next/link";
import { BaseChartEmpty, BaseChartView } from "@/components/BaseChart";
import { MarketGate } from "@/components/MarketGate";
import { SignalDrawer } from "@/components/SignalDrawer";
import { SiteNav } from "@/components/SiteNav";
import { WatchGroups } from "@/components/Watchlist";
import { getBaseList, getSnapshotBySignal } from "@/lib/baseChartData";
import { getOrangeGate, getWatchlist } from "@/lib/queries";
import { pageMetadata, parseStrategy, withStrategy } from "@/lib/strategy";

export const metadata: Metadata = pageMetadata("orange", "Watchlist");

/** A signal id from the query, 0 (which matches nothing) when malformed, null when absent. */
function parseSignal(raw: string | string[] | undefined): number | null {
  if (raw === undefined) return null;
  return typeof raw === "string" && /^[1-9]\d{0,17}$/.test(raw) ? Number(raw) : 0;
}

export default async function WatchlistPage({ searchParams }: PageProps<"/watchlist">) {
  await connection(); // render per request: the watchlist changes with every Orange run
  const query = await searchParams;
  const signalId = parseSignal(query.signal);
  // The watchlist only exists for Orange; keep the URL truthful instead of guessing.
  if (parseStrategy(query.strategy) !== "orange") {
    redirect(signalId === null ? withStrategy("/watchlist", "orange") : `${withStrategy("/watchlist", "orange")}&signal=${signalId}`);
  }
  const [market, { items, signal }] = await Promise.all([getOrangeGate(), getWatchlist(signalId)]);

  const baseChart = signal ? await drawerChart(signal.id, signal.row?.symbol ?? null) : null;

  return (
    <>
      <SiteNav strategy="orange" />
      <main className="mx-auto flex max-w-5xl flex-col gap-4 px-4 py-6 sm:py-8">
        <header className="mb-1">
          <h1 className="text-2xl font-semibold tracking-tight">Watchlist</h1>
          <p className="text-sm text-muted">Latest Orange signal per symbol over the last 21 days, buy zone first.</p>
        </header>
        <MarketGate {...market} />
        <WatchGroups items={items} />
        <p className="text-xs text-muted">Figures come from the tracker database. Paper trading, not investment advice.</p>
      </main>
      {signal && (
        <SignalDrawer
          row={signal.row}
          checklist={signal.checklist}
          onWatchlist={items.some((i) => i.signal_id === signal.id)}
          baseChart={baseChart}
        />
      )}
    </>
  );
}

/** The drawer's base chart: the signal's snapshot, plus a link to /bases when the latest run holds a chart for the symbol. */
async function drawerChart(signalId: number, symbol: string | null) {
  const [snap, list] = await Promise.all([getSnapshotBySignal(signalId), symbol ? getBaseList() : null]);
  const inRun = list?.kind === "list" && list.items.some((i) => i.symbol === symbol && i.hasChart);
  return (
    <>
      {snap.kind === "chart" ? (
        <BaseChartView raw={snap.record} source={snap.source} symbol={symbol ?? ""} />
      ) : snap.reason === "unreadable" ? (
        <BaseChartEmpty reason="unreadable" />
      ) : (
        <p className="text-muted">No chart record is saved for this signal.</p>
      )}
      {inRun && symbol && (
        <Link href={withStrategy(`/bases?symbol=${encodeURIComponent(symbol)}`, "orange")} className="text-sm underline">
          See the latest run&apos;s chart for {symbol}
        </Link>
      )}
    </>
  );
}
