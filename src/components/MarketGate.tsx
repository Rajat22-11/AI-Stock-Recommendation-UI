import type { ReactNode } from "react";
import { count, day, plain, plainPct, trendText, words } from "@/lib/format";
import type { GateRead } from "@/lib/types";

// Market Strength state → colour. The label is always shown, so colour is never the only cue.
const STATES: Record<string, { text: string; dot: string }> = {
  strong: { text: "text-gain", dot: "bg-gain" },
  mixed: { text: "text-warn-fg", dot: "bg-warn-fg" },
  weak: { text: "text-loss", dot: "bg-loss" },
};

/** The newest orange_gate_log row as stored: it decides whether and how big new Orange trades may be. */
export function MarketGate({ gate: row, processedThrough }: GateRead) {
  // Both are YYYY-MM-DD, so string order is date order.
  const behind = row !== null && processedThrough !== null && row.as_of < processedThrough;
  return (
    <section aria-labelledby="market-gate" className="rounded-xl border border-line bg-surface p-4 sm:p-5">
      <h2
        id="market-gate"
        className="mb-3 flex items-baseline justify-between gap-2 text-sm font-semibold uppercase tracking-wide text-muted"
      >
        Market gate
        {row && <span className="text-xs font-normal normal-case tracking-normal">as of {day(row.as_of)}</span>}
      </h2>
      {!row ? (
        <p className="text-sm text-muted">No market read yet</p>
      ) : (
        <>
          {behind && (
            <p role="status" className="mb-3 rounded-md bg-warn-bg px-3 py-2 text-sm text-warn-fg">
              This gate is older than the book&apos;s data, which runs through {day(processedThrough)}.
            </p>
          )}
          <div className="mb-4">
            <StateBadge state={row.state} />
          </div>
          <dl className="grid grid-cols-2 gap-x-4 gap-y-3 text-sm tabular-nums lg:grid-cols-4">
            <Item label="Above 50-day average">{recorded(plainPct(row.pct_above_50dma))}</Item>
            <Item label="Nifty 500 vs 21/50/200 EMA">{recorded(trendText(row.index_trend))}</Item>
            <Item label="Advance / decline">
              {recorded(plain(row.ad_ratio))}
              {row.advances !== null && row.declines !== null && (
                <span className="block text-xs font-normal text-muted">
                  {count(row.advances)} up · {count(row.declines)} down
                </span>
              )}
            </Item>
            <Item label="Size cap">{recorded(plainPct(row.size_cap_pct))}</Item>
          </dl>
          {row.notes && (
            <details className="mt-4 text-sm">
              <summary className="cursor-pointer text-xs font-semibold uppercase tracking-wide text-muted">
                Agent&apos;s read
              </summary>
              <p className="mt-1 whitespace-pre-line">{row.notes}</p>
            </details>
          )}
        </>
      )}
    </section>
  );
}

function StateBadge({ state }: { state: string }) {
  const s = STATES[state] ?? { text: "text-muted", dot: "bg-muted" };
  const label = words(state);
  return (
    <span className={`inline-flex items-center gap-2 rounded-full border border-line px-3 py-1 text-sm font-semibold ${s.text}`}>
      <span aria-hidden className={`inline-block h-2 w-2 rounded-full ${s.dot}`} />
      {label.charAt(0).toUpperCase() + label.slice(1)}
    </span>
  );
}

/** A formatted value, with the table dash spelled out. */
function recorded(formatted: string): ReactNode {
  return formatted === "—" ? <span className="font-normal text-muted">not recorded</span> : formatted;
}

function Item({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs text-muted">{label}</dt>
      <dd className="mt-0.5 break-words font-semibold">{children}</dd>
    </div>
  );
}
