import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { BaseChartEmpty, BaseChartView, SourceMark } from "@/components/BaseChart";
import { SiteNav } from "@/components/SiteNav";
import { VerdictDot } from "@/components/ui";
import { getBaseList, getRunChart, validSymbol, type ReviewItem } from "@/lib/baseChartData";
import { day, price } from "@/lib/format";
import { pageMetadata, parseStrategy, withStrategy } from "@/lib/strategy";

export const metadata: Metadata = pageMetadata("orange", "Bases");

export default async function BasesPage({ searchParams }: PageProps<"/bases">) {
  await connection(); // render per request: the run changes with every Orange run
  const query = await searchParams;
  const wanted = typeof query.symbol === "string" && validSymbol(query.symbol) ? query.symbol : null;
  // Orange-only page: keep the URL truthful instead of guessing.
  if (parseStrategy(query.strategy) !== "orange") {
    const base = withStrategy("/bases", "orange");
    redirect(wanted ? `${base}&symbol=${encodeURIComponent(wanted)}` : base);
  }

  const list = await getBaseList();
  const items = list.kind === "list" ? list.items : [];
  const selected: ReviewItem | null =
    items.find((i) => i.symbol === wanted) ?? items.find((i) => i.hasChart) ?? items[0] ?? null;
  // A run where no stock carries a chart flag has had its charts pruned (dry-run charts expire after 30 days).
  const pruned = items.length > 0 && !items.some((i) => i.hasChart);
  const chart = list.kind === "list" && selected ? await getRunChart(selected.symbol, list, selected.hasChart || pruned) : null;

  return (
    <>
      <SiteNav strategy="orange" />
      <main className="mx-auto flex max-w-5xl flex-col gap-4 px-4 py-6 sm:py-8">
        <header className="mb-1 space-y-1">
          <h1 className="text-2xl font-semibold tracking-tight">Bases</h1>
          <p className="text-sm text-muted">
            The base behind each Orange verdict in the latest saved run: daily candles, counted points, zones and trade plan.
          </p>
          {list.kind === "list" && (
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted">
              <span>Session {day(list.source.sessionDate)}</span>
              <SourceMark source={list.source} />
            </div>
          )}
        </header>

        {list.kind === "empty" ? (
          <BaseChartEmpty reason={list.reason} />
        ) : items.length === 0 ? (
          <p role="status" className="rounded-lg border border-dashed border-line bg-surface px-4 py-6 text-sm text-muted">
            The latest run flagged no stocks.
          </p>
        ) : (
          <div className="grid gap-6 md:grid-cols-[14rem_minmax(0,1fr)]">
            <nav aria-label="Flagged stocks">
              <ul className="flex flex-col gap-1 text-sm">
                {items.map((i) => {
                  const current = i.symbol === selected?.symbol;
                  return (
                    <li key={i.symbol}>
                      <Link
                        href={withStrategy(`/bases?symbol=${encodeURIComponent(i.symbol)}`, "orange")}
                        aria-current={current ? "true" : undefined}
                        className={`flex items-center justify-between gap-2 rounded-md px-2.5 py-1.5 ${current ? "bg-chip font-medium" : "hover:bg-chip"}`}
                      >
                        <span className="flex items-center gap-1.5">
                          <VerdictDot verdict={i.verdict} strategy="orange" />
                          {i.symbol}
                        </span>
                        <span className="flex items-center gap-2 text-xs text-muted">
                          {i.verdict}
                          <span title={i.hasChart ? "Chart record saved" : "No chart record"}>{i.hasChart ? "chart" : "no chart"}</span>
                        </span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
              {list.omitted ? (
                <p className="mt-2 px-2.5 text-xs text-muted">{list.omitted} more reviewed stocks were left out of the saved list.</p>
              ) : null}
            </nav>

            <section aria-label="Base chart" className="min-w-0 space-y-3">
              {selected && <Plan item={selected} />}
              {chart?.kind === "chart" ? (
                <BaseChartView raw={chart.record} source={chart.source} symbol={selected!.symbol} />
              ) : chart ? (
                <BaseChartEmpty reason={chart.reason} source={chart.source} />
              ) : null}
            </section>
          </div>
        )}
        <p className="text-xs text-muted">Figures come from the Orange selection service. Paper trading, not investment advice.</p>
      </main>
    </>
  );
}

function Plan({ item }: { item: ReviewItem }) {
  const bits: [string, string][] = [
    ["Score", item.score === null ? "—" : String(item.score)],
    ["Pivot", price(item.pivot)],
    ["Band", item.band ? `${price(item.band[0])} – ${price(item.band[1])}` : "—"],
    ["Stop", price(item.stop)],
    ["Target", price(item.target)],
    ["Size", item.size_pct === null ? "—" : `${item.size_pct.toFixed(1)}%`],
  ];
  return (
    <div className="rounded-lg border border-line bg-surface px-3 py-2 text-xs tabular-nums">
      <p className="mb-1 text-sm font-medium">
        {item.symbol} <span className="text-muted">· {item.verdict}</span>
      </p>
      <dl className="flex flex-wrap gap-x-4 gap-y-1">
        {bits.map(([k, v]) => (
          <div key={k} className="flex gap-1">
            <dt className="text-muted">{k}</dt>
            <dd>{v}</dd>
          </div>
        ))}
      </dl>
      {item.reasons.length > 0 && <p className="mt-1 text-muted">Reasons: {item.reasons.join(", ")}</p>}
    </div>
  );
}
