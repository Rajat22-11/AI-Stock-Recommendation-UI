import Link from "next/link";
import type { ReactNode } from "react";
import { Field, Marker, Section, SubLabel, TagChip, VerdictDot } from "@/components/ui";
import { day, inr, pct, plainPct, price, proxyList, rr } from "@/lib/format";
import { signalHref } from "@/lib/strategy";
import type { Num, OrangeSignal, WatchItem } from "@/lib/types";

const GROUPS = [
  { verdict: "BUY_ZONE", title: "Buy zone" },
  { verdict: "BUY_ZONE_REDUCED", title: "Buy zone · reduced size" },
  { verdict: "WATCH", title: "Watch" },
];

/** v_orange_watchlist grouped by verdict, in the view's priority order. Empty groups are left out. */
export function WatchGroups({ items }: { items: WatchItem[] }) {
  const groups = GROUPS.map((g) => ({ ...g, rows: items.filter((i) => i.verdict === g.verdict) })).filter(
    (g) => g.rows.length > 0,
  );
  if (groups.length === 0) {
    return (
      <Section title="Watchlist">
        <p className="py-2 text-sm text-muted">Nothing on the watchlist</p>
      </Section>
    );
  }
  return groups.map((g) => (
    <Section key={g.verdict} title={g.title} count={g.rows.length}>
      <ul className="grid gap-3 md:grid-cols-2">
        {g.rows.map((item) => (
          <WatchCard key={item.signal_id} item={item} />
        ))}
      </ul>
    </Section>
  ));
}

function WatchCard({ item: w }: { item: WatchItem }) {
  return (
    <li className="flex flex-col gap-3 rounded-lg border border-line p-3 text-sm sm:p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <Link
            href={signalHref(w.signal_id, "orange")}
            scroll={false}
            className="text-base font-semibold underline decoration-line underline-offset-4 hover:decoration-current"
          >
            {w.symbol}
          </Link>
          <div className="text-xs text-muted">{day(w.signal_date)}</div>
        </div>
        <div className="flex items-center gap-1.5 font-medium">
          <VerdictDot verdict={w.verdict} strategy="orange" />
          {w.verdict}
        </div>
      </div>

      <Qualifiers row={w} />

      {w.pivot !== null ? (
        <PlanGrid row={w} target={w.target} positionValue={w.position_value} rupeeRisk={w.rupee_risk} portfolioRisk={w.portfolio_risk_pct} />
      ) : (
        <NoBase row={w} />
      )}

      <p className="tabular-nums">
        <span className="text-muted">Last close</span> {price(w.last_close)}
        {w.last_dist_to_pivot_pct !== null && <> · {pct(w.last_dist_to_pivot_pct)} to pivot</>}
        {w.last_close_in_band && <Marker>in band</Marker>}
      </p>

      <Strength row={w} hasBase={w.pivot !== null} />

      <div className="space-y-2">
        <RiskSources row={w} />
        <Proxies row={w} />
        <WhyBlock row={w} />
      </div>
    </li>
  );
}

type Plan = Pick<
  OrangeSignal,
  | "band_low"
  | "band_high"
  | "stop"
  | "stop_pct"
  | "target_pct"
  | "reward_risk"
  | "size_pct"
  | "window_start"
  | "window_end"
  | "zone"
  | "rs_tag"
  | "base_points"
  | "base_candles"
  | "base_depth_pct"
  | "base_grade"
  | "perf_3m"
  | "perf_6m"
  | "perf_12m"
  | "comparative_passes"
  | "comparative_needed"
  | "risk_sources"
  | "risk_source_count"
  | "proxies"
  | "why_text"
  | "notes"
  | "signal_id"
>;

/** Stored plan figures only; a missing value reads "n/a". */
export function PlanGrid({
  row: r,
  target,
  positionValue,
  rupeeRisk,
  portfolioRisk,
}: {
  row: Plan;
  target: Num | null;
  positionValue?: Num | null;
  rupeeRisk?: Num | null;
  portfolioRisk?: Num | null;
}) {
  return (
    <dl className="grid grid-cols-2 gap-x-4 gap-y-2 sm:grid-cols-3">
      <Field label="Buy band">
        {price(r.band_low)} – {price(r.band_high)}
      </Field>
      <Field label="Stop">
        <WithSub value={price(r.stop)} sub={plainPct(r.stop_pct)} />
      </Field>
      <Field label="Target">
        <WithSub value={price(target)} sub={plainPct(r.target_pct)} />
      </Field>
      <Field label="R:R">{rr(r.reward_risk)}</Field>
      <Field label="Size">
        <WithSub value={plainPct(r.size_pct)} sub={positionValue === undefined ? "—" : inr(positionValue)} />
      </Field>
      {rupeeRisk !== undefined && (
        <Field label="₹ risk">
          <WithSub value={inr(rupeeRisk)} sub={plainPct(portfolioRisk)} />
        </Field>
      )}
      {/* Two dates don't fit one narrow cell; spanning keeps them on one line. */}
      <div className="col-span-2">
        <Field label="Window">
          {day(r.window_start)} – {day(r.window_end)}
        </Field>
      </div>
    </dl>
  );
}

/** Shown instead of six empty plan fields when the agent found no base (pivot null). */
export function NoBase({ row: r }: { row: Plan }) {
  return (
    <p className="rounded-md bg-chip px-3 py-2 text-sm">
      <span className="font-medium">No base yet</span>
      <span className="text-muted">
        {" "}
        · {plural(r.base_points, "point")}, {plural(r.base_candles, "candle")}
      </span>
    </p>
  );
}

const ZONE: Record<string, string> = { green: "text-gain", blue: "text-v-wait", red: "text-loss" };

/** Zone and RS tag chips; each always shows its name, colour only reinforces it. */
export function Qualifiers({ row: r }: { row: Plan }) {
  if (!r.zone && !r.rs_tag) return null;
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {r.zone && (
        <span className={`inline-block rounded bg-chip px-1.5 py-0.5 text-xs font-medium ${ZONE[r.zone] ?? "text-muted"}`}>
          {r.zone} zone
        </span>
      )}
      {r.rs_tag && <TagChip tag={r.rs_tag} />}
    </div>
  );
}

/** Base (only when there is one; NoBase covers the rest), RS windows and comparative pillars, as stored. */
export function Strength({ row: r, hasBase }: { row: Plan; hasBase: boolean }) {
  const base =
    hasBase && r.base_points !== null && r.base_candles !== null && r.base_depth_pct !== null
      ? `Base ${plural(r.base_points, "point")} · ${plural(r.base_candles, "candle")} · ${plainPct(r.base_depth_pct)} deep${r.base_grade ? ` (${r.base_grade})` : ""}`
      : null;
  return (
    <div className="space-y-0.5 text-xs text-muted tabular-nums">
      {base && <p>{base}</p>}
      <p>
        3m {pct(r.perf_3m)} · 6m {pct(r.perf_6m)} · 12m {pct(r.perf_12m)}
      </p>
      {r.comparative_passes !== null && r.comparative_needed !== null && (
        <p>
          {r.comparative_passes} of {r.comparative_needed} comparative pillars
        </p>
      )}
    </div>
  );
}

/** The checklist's own rule: 0 risk sources best, 1–2 caution, 3+ skip. */
function riskTone(n: number): string {
  if (n === 0) return "text-gain";
  if (n <= 2) return "bg-warn-bg text-warn-fg";
  return "text-loss";
}

export function RiskSources({ row: r, open }: { row: Plan; open?: boolean }) {
  const n = r.risk_source_count ?? r.risk_sources?.length ?? 0;
  const label = `${n} risk ${n === 1 ? "source" : "sources"}`;
  const list = r.risk_sources ?? [];
  if (list.length === 0) {
    return <span className={`inline-block rounded-full border border-line px-2 py-0.5 text-xs font-semibold ${riskTone(n)}`}>{label}</span>;
  }
  return (
    <details open={open} className="rounded-md border border-line">
      <summary className="flex cursor-pointer items-center gap-2 px-3 py-2 text-xs font-medium">
        <span className={`rounded-full border border-line px-2 py-0.5 font-semibold ${riskTone(n)}`}>{label}</span>
      </summary>
      <ul className="list-disc space-y-1 px-3 pb-3 pl-7 text-sm">
        {list.map((s, k) => (
          <li key={k}>{s}</li>
        ))}
      </ul>
    </details>
  );
}

/** Where the agent used a proxy or skipped a check; qualifiers, so collapsed by default. */
export function Proxies({ row: r, open }: { row: Plan; open?: boolean }) {
  const list = proxyList(r.proxies);
  if (list.length === 0) return null;
  return (
    <details open={open} className="rounded-md border border-line">
      <summary className="cursor-pointer px-3 py-2 text-xs font-medium">
        {list.length} {list.length === 1 ? "proxy" : "proxies"}
      </summary>
      <ul className="flex flex-wrap gap-1.5 px-3 pb-3">
        {list.map((p, k) => (
          <li key={k} className="min-w-0 break-words rounded bg-chip px-1.5 py-0.5 text-xs text-muted">
            <span className="font-medium uppercase tracking-wide">proxy</span> {p}
          </li>
        ))}
      </ul>
    </details>
  );
}

export function WhyBlock({ row: r, open }: { row: Plan; open?: boolean }) {
  if (!r.why_text && !r.notes) return null;
  return (
    <details open={open} className="rounded-md border border-line">
      <summary className="cursor-pointer px-3 py-2 text-xs font-medium">Why</summary>
      <div className="space-y-2 px-3 pb-3 text-sm">
        {r.why_text && <p>{r.why_text}</p>}
        {r.notes && (
          <p>
            <SubLabel>Notes</SubLabel>
            {r.notes}
          </p>
        )}
      </div>
    </details>
  );
}

/** "1,855.00 · 6.54%"; a missing value reads "n/a" and a missing qualifier is dropped, never "— · —". */
function WithSub({ value, sub }: { value: string; sub: string }) {
  return (
    <>
      {value === "—" ? "n/a" : value}
      {sub !== "—" && <Sub> · {sub}</Sub>}
    </>
  );
}

function Sub({ children }: { children: ReactNode }) {
  return <span className="text-muted">{children}</span>;
}

function plural(n: number | null, word: string): string {
  return n === null ? `n/a ${word}s` : `${n} ${word}${n === 1 ? "" : "s"}`;
}
