import type { ReactNode } from "react";
import { Marker, TagChip } from "@/components/ui";
import { count, day, plainPct, price, words } from "@/lib/format";
import type { Num, OrangeMarket } from "@/lib/types";

// Market state → label and colour. The label is always shown, so colour is never the only cue.
const STATES: Record<string, { label: string; text: string; dot: string }> = {
  confirmed_uptrend: { label: "Confirmed uptrend", text: "text-gain", dot: "bg-gain" },
  uptrend_under_pressure: { label: "Uptrend under pressure", text: "text-warn-fg", dot: "bg-warn-fg" },
  rally_attempt: { label: "Rally attempt", text: "text-warn-fg", dot: "bg-warn-fg" },
  downtrend: { label: "Downtrend", text: "text-loss", dot: "bg-loss" },
};

function stateOf(s: string) {
  const known = STATES[s];
  if (known) return known;
  const label = words(s);
  return { label: label.charAt(0).toUpperCase() + label.slice(1), text: "text-muted", dot: "bg-muted" };
}

/** The latest v_orange_market row as stored: it decides whether and how big new Orange trades may be. */
export function MarketGate({ row }: { row: OrangeMarket | null }) {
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
          <div className="mb-4 flex flex-wrap items-center gap-x-3 gap-y-1">
            <StateBadge state={row.market_state} />
            {row.state_source === "proxy" && <Marker>proxy</Marker>}
            {row.marketsmith_label && row.marketsmith_label !== row.market_state && (
              // Neutral on purpose: the badge is the gate's verdict, this only says where it came from.
              <TagChip prefix="MarketSmith" tag={stateOf(row.marketsmith_label).label} />
            )}
            {row.state_since && <span className="text-sm text-muted">Since {day(row.state_since)}</span>}
          </div>
          <dl className="grid grid-cols-2 gap-x-4 gap-y-3 text-sm tabular-nums sm:grid-cols-4 lg:grid-cols-7">
            <Item label="Nifty">{price(row.nifty_close)}</Item>
            <Item label="50-day SMA">{sma(row.nifty_sma50)}</Item>
            <Item label="150-day SMA">{sma(row.nifty_sma150)}</Item>
            <Item label="200-day SMA">{sma(row.nifty_sma200)}</Item>
            <Item label="MA stack">
              {row.nifty_stack_ok === null ? (
                <span className="font-normal text-muted">not computed</span>
              ) : row.nifty_stack_ok ? (
                "aligned"
              ) : (
                <span className="rounded bg-warn-bg px-1.5 py-0.5 text-warn-fg">not aligned</span>
              )}
            </Item>
            <Item label="Filter">
              {count(row.filter_count)} <span className="font-normal text-muted">of {count(row.universe_count)}</span>
            </Item>
            <Item label="Size guidance">{plainPct(row.size_guidance_pct)}</Item>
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

export function StateBadge({ state }: { state: string }) {
  const s = stateOf(state);
  return (
    <span className={`inline-flex items-center gap-2 rounded-full border border-line px-3 py-1 text-sm font-semibold ${s.text}`}>
      <span aria-hidden className={`inline-block h-2 w-2 rounded-full ${s.dot}`} />
      {s.label}
    </span>
  );
}

function sma(v: Num | null): ReactNode {
  return v === null ? <span className="font-normal text-muted">not computed</span> : price(v);
}

function Item({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <dt className="text-xs text-muted">{label}</dt>
      <dd className="mt-0.5 font-semibold">{children}</dd>
    </div>
  );
}
