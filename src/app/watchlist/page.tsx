import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { MarketGate } from "@/components/MarketGate";
import { SignalDrawer } from "@/components/SignalDrawer";
import { SiteNav } from "@/components/SiteNav";
import { WatchGroups } from "@/components/Watchlist";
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
        />
      )}
    </>
  );
}
