import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import type { ReactNode } from "react";
import { SiteNav } from "@/components/SiteNav";
import { Empty, SymbolLink, VerdictDot } from "@/components/ui";
import { day, words } from "@/lib/format";
import { getSignals } from "@/lib/queries";
import {
  countMarks,
  MARKS,
  NEAR_MAX_FAILS,
  NEAR_MIN_EVALUATED,
  parseSignalFilters,
  SIGNAL_VERDICTS,
  type Mark,
  type SignalFilters,
} from "@/lib/signals";
import { pageMetadata, parseStrategy, withStrategy } from "@/lib/strategy";
import type { SignalEntry } from "@/lib/types";

export const metadata: Metadata = pageMetadata("orange", "Signals");

const HOME = withStrategy("/signals", "orange");

/** A /signals link carrying these filters; unset ones are left out. */
function href(filters: SignalFilters): string {
  const params = new URLSearchParams();
  if (filters.date) params.set("date", filters.date);
  if (filters.verdict) params.set("verdict", filters.verdict);
  if (filters.near) params.set("near", "1");
  if (filters.page > 1) params.set("page", String(filters.page));
  const query = params.toString();
  return query ? `${HOME}&${query}` : HOME;
}

export default async function SignalsPage({ searchParams }: PageProps<"/signals">) {
  await connection(); // render per request: every run adds signals
  const query = await searchParams;
  const filters = parseSignalFilters(query);
  // The signals page only exists for Orange; keep the URL truthful instead of guessing.
  if (parseStrategy(query.strategy) !== "orange") redirect(href(filters));
  const { dates, date, entries, total, page, pages } = await getSignals(filters);
  const filtered = filters.date !== null || filters.verdict !== null || filters.near;

  return (
    <>
      <SiteNav strategy="orange" />
      <main className="mx-auto flex max-w-5xl flex-col gap-4 px-4 py-6 sm:py-8">
        <header className="mb-1">
          <h1 className="text-2xl font-semibold tracking-tight">Signals</h1>
          <p className="text-sm text-muted">Names Orange skipped or is only watching, with the reason and the checklist.</p>
        </header>

        {dates.length === 0 ? (
          <Empty>No signals yet</Empty>
        ) : (
          <>
            <Filters key={href(filters)} dates={dates} date={date} filters={filters} />
            <p className="text-sm text-muted" role="status">
              {total} matching {total === 1 ? "signal" : "signals"}
              {date !== "all" && <> on {day(date)}</>}
            </p>
            {entries.length === 0 ? (
              <p className="py-2 text-sm text-muted">
                No signals match.{" "}
                {filtered && (
                  <Link href={HOME} className="underline decoration-line underline-offset-4">
                    Clear filters
                  </Link>
                )}
              </p>
            ) : (
              <ul className="flex flex-col gap-3">
                {entries.map((e) => (
                  <Entry key={e.signal_id} entry={e} />
                ))}
              </ul>
            )}
            {pages > 1 && <Pager filters={{ ...filters, date }} page={page} pages={pages} />}
          </>
        )}
        <p className="text-xs text-muted">Figures come from the tracker database. Paper trading, not investment advice.</p>
      </main>
    </>
  );
}

const CONTROL = "min-h-11 rounded-md border border-line bg-background px-2 text-sm";

/** A plain GET form: works without client JavaScript. It omits `page`, so a new filter starts at 1. */
function Filters({ dates, date, filters }: { dates: string[]; date: string; filters: SignalFilters }) {
  // A date from the URL that has no signals still has to show as the current choice.
  const choices = date === "all" || dates.includes(date) ? dates : [date, ...dates];
  return (
    <form
      action="/signals"
      method="get"
      aria-label="Filter signals"
      className="flex flex-wrap items-end gap-3 rounded-xl border border-line bg-surface p-4"
    >
      <input type="hidden" name="strategy" value="orange" />
      <label className="flex flex-col gap-1 text-xs text-muted">
        Signal date
        <select name="date" defaultValue={date} className={CONTROL}>
          <option value="all">All dates</option>
          {choices.map((d) => (
            <option key={d} value={d}>
              {day(d)}
            </option>
          ))}
        </select>
      </label>
      <label className="flex flex-col gap-1 text-xs text-muted">
        Verdict
        <select name="verdict" defaultValue={filters.verdict ?? "all"} className={CONTROL}>
          <option value="all">All</option>
          {SIGNAL_VERDICTS.map((v) => (
            <option key={v} value={v}>
              {v}
            </option>
          ))}
        </select>
      </label>
      <label className="flex min-h-11 items-center gap-2 text-sm">
        <input type="checkbox" name="near" value="1" defaultChecked={filters.near} className="h-4 w-4" />
        Near-miss only
      </label>
      <button type="submit" className="min-h-11 rounded-md border border-line bg-chip px-4 text-sm font-medium">
        Apply
      </button>
      <p className="w-full text-xs text-muted">
        Near-miss: at least {NEAR_MIN_EVALUATED} rules evaluated (pass, weak or fail) and no more than {NEAR_MAX_FAILS}{" "}
        fails.
      </p>
    </form>
  );
}

const MARK: Record<Mark, { glyph: string; cls: string }> = {
  pass: { glyph: "✓", cls: "text-gain" },
  weak: { glyph: "~", cls: "bg-warn-bg text-warn-fg" },
  fail: { glyph: "✗", cls: "text-loss" },
  unknown: { glyph: "?", cls: "text-muted" },
};

/** One mark with its name, so colour and glyph are never the only cue. */
function MarkChip({ mark, children }: { mark: Mark; children?: ReactNode }) {
  const m = MARK[mark];
  return (
    <span className={`inline-flex shrink-0 items-center gap-1 rounded-full border border-line px-2 py-0.5 text-xs font-medium tabular-nums ${m.cls}`}>
      <span aria-hidden>{m.glyph}</span>
      {children} {mark}
    </span>
  );
}

function Entry({ entry: e }: { entry: SignalEntry }) {
  const counts = countMarks(e.checklist);
  const reason = e.why_text || e.notes;
  return (
    <li className="flex flex-col gap-2 rounded-xl border border-line bg-surface p-4 text-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-baseline gap-x-2">
          <span className="text-base font-semibold">
            <SymbolLink id={e.signal_id} symbol={e.symbol} strategy="orange" />
          </span>
          <span className="text-xs text-muted">
            {day(e.signal_date)}
            {e.source && <> · {words(e.source)}</>}
          </span>
        </div>
        <span className="flex items-center gap-1.5 font-medium">
          <VerdictDot verdict={e.verdict} strategy="orange" />
          {e.verdict}
        </span>
      </div>
      {reason ? <p className="break-words">{reason}</p> : <p className="text-muted">No reason recorded</p>}
      {e.checklist.length === 0 ? (
        <p className="text-xs text-muted">No checklist recorded</p>
      ) : (
        <details className="rounded-md border border-line">
          <summary className="cursor-pointer px-3 py-2">
            <span className="mr-2 text-xs font-medium">Checklist</span>
            <span className="inline-flex flex-wrap gap-1.5 align-middle">
              {MARKS.map((m) => (
                <MarkChip key={m} mark={m}>
                  {counts[m]}
                </MarkChip>
              ))}
            </span>
          </summary>
          <ol className="divide-y divide-line border-t border-line">
            {e.checklist.map((c, i) => (
              <li key={i} className="flex items-start justify-between gap-3 px-3 py-2">
                <div className="min-w-0">
                  <p className="font-medium">{c.label}</p>
                  <p className="break-words text-muted tabular-nums">{c.measured || "n/a"}</p>
                </div>
                <MarkChip mark={c.mark} />
              </li>
            ))}
          </ol>
        </details>
      )}
    </li>
  );
}

function Pager({ filters, page, pages }: { filters: SignalFilters; page: number; pages: number }) {
  const link = "inline-flex min-h-11 items-center rounded-md border border-line bg-surface px-4";
  const off = `${link} text-muted opacity-50`;
  return (
    <nav aria-label="Pages" className="flex items-center justify-between gap-3 text-sm">
      {page > 1 ? (
        <Link href={href({ ...filters, page: page - 1 })} className={link}>
          Previous
        </Link>
      ) : (
        <span className={off}>Previous</span>
      )}
      <span className="text-muted tabular-nums">
        Page {page} of {pages}
      </span>
      {page < pages ? (
        <Link href={href({ ...filters, page: page + 1 })} className={link}>
          Next
        </Link>
      ) : (
        <span className={off}>Next</span>
      )}
    </nav>
  );
}
