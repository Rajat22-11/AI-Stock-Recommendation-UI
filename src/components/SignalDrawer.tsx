import Link from "next/link";
import type { ReactNode } from "react";
import { NoBase, PlanGrid, Proxies, Qualifiers, RiskSources, Strength, WhyBlock } from "@/components/Watchlist";
import { StatusChip, VerdictDot } from "@/components/ui";
import { day } from "@/lib/format";
import { withStrategy } from "@/lib/strategy";
import type { ChecklistRow, OrangeSignal } from "@/lib/types";

/**
 * One Orange signal beside the watchlist, opened by ?signal=<id> so it survives refresh and can
 * be linked. Server-rendered and non-modal: the page behind stays usable and a link closes it.
 */
export function SignalDrawer({
  row,
  checklist,
  onWatchlist,
  baseChart,
}: {
  row: OrangeSignal | null;
  checklist: ChecklistRow[];
  onWatchlist: boolean;
  /** The signal's "Base chart" section body, built by the page so a failed read cannot break the panel. */
  baseChart: ReactNode;
}) {
  const close = withStrategy("/watchlist", "orange");
  return (
    <aside
      role="dialog"
      aria-labelledby="signal-drawer-title"
      className="fixed inset-y-0 right-0 z-20 w-full overflow-y-auto border-l border-line bg-background shadow-2xl md:w-[30rem]"
    >
      <div className="sticky top-0 flex items-center justify-between gap-3 border-b border-line bg-background px-4 py-3">
        <h2 id="signal-drawer-title" className="text-lg font-semibold tracking-tight">
          {row ? row.symbol : "Signal not found"}
        </h2>
        {/* autoFocus moves focus into the panel when it opens; no client script needed. */}
        <Link
          href={close}
          scroll={false}
          autoFocus
          className="rounded-md border border-line bg-surface px-2.5 py-1 text-sm hover:bg-chip"
        >
          Close
        </Link>
      </div>

      {!row ? (
        <p className="px-4 py-4 text-sm text-muted">No Orange signal with that id exists in the tracker.</p>
      ) : (
        <div className="flex flex-col gap-4 px-4 py-4 text-sm">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span className="flex items-center gap-1.5 font-medium">
              <VerdictDot verdict={row.verdict} strategy="orange" />
              {row.verdict}
            </span>
            <span className="text-muted">Signal {day(row.signal_date)}</span>
            {row.superseded && <span className="text-xs text-muted">superseded</span>}
            {row.excluded && <span className="text-xs text-muted">excluded</span>}
          </div>
          {!onWatchlist && (
            <p className="rounded-md bg-chip px-3 py-2 text-muted">Not on the current watchlist</p>
          )}

          <Qualifiers row={row} />
          {row.pivot !== null ? <PlanGrid row={row} target={row.target_price} /> : <NoBase row={row} />}
          <Strength row={row} hasBase={row.pivot !== null} />
          <RiskSources row={row} open />
          <Proxies row={row} open />
          <WhyBlock row={row} open />

          <section aria-labelledby="signal-base-chart" className="space-y-2">
            <h3 id="signal-base-chart" className="text-xs font-semibold uppercase tracking-wide text-muted">
              Base chart
            </h3>
            {baseChart}
          </section>

          <section aria-labelledby="signal-checklist">
            <h3
              id="signal-checklist"
              className="mb-2 flex items-baseline gap-2 text-xs font-semibold uppercase tracking-wide text-muted"
            >
              Checklist
              <span className="rounded-full bg-chip px-2 py-0.5 normal-case tracking-normal">{checklist.length}</span>
            </h3>
            {checklist.length === 0 ? (
              <p className="text-muted">No checklist recorded for this signal</p>
            ) : (
              <ol className="divide-y divide-line rounded-lg border border-line">
                {checklist.map((c) => (
                  <li key={c.ord} className={`px-3 py-2 ${c.status === "n/a" ? "opacity-60" : ""}`}>
                    <div className="flex items-start justify-between gap-3">
                      <span className="font-medium">{c.rule}</span>
                      <StatusChip status={c.status} />
                    </div>
                    <p className="mt-0.5 tabular-nums">{c.measured ?? "n/a"}</p>
                    <p className="text-xs text-muted">{c.target ?? "n/a"}</p>
                  </li>
                ))}
              </ol>
            )}
          </section>
        </div>
      )}
    </aside>
  );
}
