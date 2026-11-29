import Link from "next/link";
import type { ReactNode } from "react";
import { NoBase, Qualifiers } from "@/components/Watchlist";
import { Empty, Marker, Section, Signed, SymbolLink, VerdictDot, verdictRank } from "@/components/ui";
import { asNumber, count, day, istTime, price, rr, signedInr, words } from "@/lib/format";
import { freshness, todayInIndia, type Freshness } from "@/lib/freshness";
import { withStrategy } from "@/lib/strategy";
import type { Activity, OrangeOverview, WatchItem } from "@/lib/types";

// The sections only Orange Home has: freshness, watchlist summary, reviews and activity.

const AGE_TONE: Record<Freshness, string> = {
  fresh: "text-gain",
  ageing: "bg-warn-bg text-warn-fg",
  stale: "text-loss",
};

/** How old the book's data is, and how the latest run ended. */
export function FreshnessBadge({
  dataDate,
  latestRun,
}: {
  dataDate: string | null;
  latestRun: OrangeOverview["latestRun"];
}) {
  const age = dataDate ? freshness(dataDate, todayInIndia()) : null;
  return (
    <p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
      {dataDate && age ? (
        <span className={`inline-flex items-center gap-1.5 rounded-full border border-line px-3 py-0.5 font-semibold ${AGE_TONE[age]}`}>
          {day(dataDate)} · {age}
        </span>
      ) : (
        <span className="rounded-full border border-line px-3 py-0.5 text-muted">No data yet</span>
      )}
      {latestRun ? (
        <span className="text-muted">
          Latest run
          {latestRun.status === "succeeded" ? <> {latestRun.status}</> : <Marker warn>{latestRun.status}</Marker>} ·{" "}
          {istTime(latestRun.started_at)}
        </span>
      ) : (
        <span className="text-muted">No runs yet</span>
      )}
    </p>
  );
}

// ---------- Watchlist ----------

/** v_orange_watchlist in brief: buy zone first, keeping the view's priority order within a verdict. */
export function WatchSummary({ items, dataDate }: { items: WatchItem[]; dataDate: string | null }) {
  const rows = [...items].sort((a, b) => verdictRank(a.verdict, "orange") - verdictRank(b.verdict, "orange"));
  return (
    <Section title="Watchlist" count={rows.length}>
      {rows.length === 0 ? (
        <Empty>Nothing on the watchlist{dataDate && <> as of {day(dataDate)}</>}</Empty>
      ) : (
        <ul className="grid gap-2 md:grid-cols-2">
          {rows.map((item) => (
            <WatchRow key={item.signal_id} item={item} />
          ))}
        </ul>
      )}
      <More href={withStrategy("/watchlist", "orange")}>Full watchlist</More>
    </Section>
  );
}

function WatchRow({ item: w }: { item: WatchItem }) {
  return (
    <li className="flex min-w-0 flex-col gap-2 rounded-lg border border-line p-3 text-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="font-semibold">
          <SymbolLink id={w.signal_id} symbol={w.symbol} strategy="orange" />
        </span>
        <span className="flex items-center gap-1.5 text-xs font-medium">
          <VerdictDot verdict={w.verdict} strategy="orange" />
          {w.verdict}
        </span>
      </div>
      <div className="flex flex-wrap items-center gap-1.5">
        <Qualifiers row={w} />
        {w.base_grade && <span className="rounded bg-chip px-1.5 py-0.5 text-xs font-medium">grade {w.base_grade}</span>}
      </div>
      {w.pivot === null ? (
        <NoBase row={w} />
      ) : (
        <dl className="grid grid-cols-2 gap-x-3 gap-y-1 tabular-nums">
          <Pair label="Pivot">{price(w.pivot)}</Pair>
          <Pair label="Buy band">
            {price(w.band_low)} – {price(w.band_high)}
          </Pair>
          <Pair label="Stop">{w.stop === null ? "n/a" : price(w.stop)}</Pair>
          <Pair label="R:R">{rr(w.reward_risk)}</Pair>
        </dl>
      )}
      <p className="tabular-nums">
        <span className="text-muted">Last close</span> {price(w.last_close)}
        <BandPosition item={w} />
      </p>
      {w.why_text && (
        <details>
          <summary className="cursor-pointer text-xs font-medium">Why</summary>
          <p className="mt-1">{w.why_text}</p>
        </details>
      )}
    </li>
  );
}

/** Where the last close sits against the stored buy band; silent without a band or a close. */
function BandPosition({ item: w }: { item: WatchItem }) {
  if (w.last_close_in_band) return <Marker>in band</Marker>;
  const close = asNumber(w.last_close);
  const low = asNumber(w.band_low);
  const high = asNumber(w.band_high);
  if (close === null) return null;
  if (low !== null && close < low) return <Marker>below band</Marker>;
  if (high !== null && close > high) return <Marker>above band</Marker>;
  return null;
}

function Pair({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs text-muted">{label}</dt>
      <dd>{children}</dd>
    </div>
  );
}

// ---------- Reviews ----------

/** The newest runs that wrote something down; only the first is open. */
export function LatestReviews({ reviews }: { reviews: OrangeOverview["reviews"] }) {
  return (
    <Section title="Latest reviews">
      {reviews.length === 0 ? (
        <Empty>No reviews yet</Empty>
      ) : (
        <div className="flex flex-col gap-2">
          {reviews.map((r, i) => (
            <details key={r.run_id} open={i === 0} className="rounded-lg border border-line text-sm">
              <summary className="cursor-pointer px-3 py-2 font-medium">
                {words(r.run_type)} · data as of {day(r.data_as_of)}
              </summary>
              <div className="space-y-3 px-3 pb-3">
                <Note heading="Observations" body={r.observations} />
                <Note heading="Lessons" body={r.lessons} />
                <Link
                  href={withStrategy(`/runs#run-${r.run_id}`, "orange")}
                  className="inline-block text-xs underline decoration-line underline-offset-4"
                >
                  Run {r.run_id}
                </Link>
              </div>
            </details>
          ))}
        </div>
      )}
    </Section>
  );
}

function Note({ heading, body }: { heading: string; body: string | null }) {
  if (!body) return null;
  return (
    <div>
      <h3 className="text-xs font-semibold uppercase tracking-wide text-muted">{heading}</h3>
      <p className="mt-0.5 whitespace-pre-line">{body}</p>
    </div>
  );
}

// ---------- Activity ----------

export function RecentActivity({ rows }: { rows: Activity[] }) {
  return (
    <Section title="Recent activity">
      {rows.length === 0 ? (
        <Empty>No activity yet</Empty>
      ) : (
        <ol className="divide-y divide-line text-sm">
          {rows.map((a, i) => (
            <li key={i} className="py-2 first:pt-0">
              <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5 tabular-nums">
                <span className="text-xs text-muted">{day(a.d)}</span>
                <span className="font-medium">
                  {a.signal_id === null ? a.symbol : <SymbolLink id={a.signal_id} symbol={a.symbol} strategy="orange" />}
                </span>
                <span className="text-xs text-muted">{a.kind}</span>
                <span className="font-medium">{a.what}</span>
                {a.price !== null && (
                  <span>
                    {/* A signal row's price is its stop (v_orange_activity). */}
                    <span className="text-muted">{a.kind === "signal" ? "Stop" : "Price"}</span> {price(a.price)}
                  </span>
                )}
                {a.qty !== null && (
                  <span>
                    <span className="text-muted">Qty</span> {count(a.qty)}
                  </span>
                )}
                {a.pnl !== null && <Signed value={a.pnl}>{signedInr(a.pnl, 2)}</Signed>}
              </div>
              {a.detail && (
                <details className="mt-0.5">
                  <summary className="cursor-pointer text-xs text-muted">Detail</summary>
                  <p className="mt-1">{a.detail}</p>
                </details>
              )}
            </li>
          ))}
        </ol>
      )}
      <More href={withStrategy("/signals", "orange")}>Skipped and watched signals</More>
    </Section>
  );
}

function More({ href, children }: { href: string; children: ReactNode }) {
  return (
    <p className="mt-3 text-sm">
      <Link href={href} className="underline decoration-line underline-offset-4 hover:decoration-current">
        {children} <span aria-hidden>→</span>
      </Link>
    </p>
  );
}
