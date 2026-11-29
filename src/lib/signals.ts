// The /signals page's URL filters and checklist marks. Pure, so the server reader and the
// page share one definition of each. Counting stored statuses is display classification.

export const PAGE_SIZE = 25;
/** A near-miss needs this many evaluated rules (pass, weak or fail)… */
export const NEAR_MIN_EVALUATED = 8;
/** …and no more than this many fails. */
export const NEAR_MAX_FAILS = 2;
export const SIGNAL_VERDICTS = ["SKIP", "WATCH"] as const;

export type SignalVerdict = (typeof SIGNAL_VERDICTS)[number];

export type SignalFilters = {
  /** A signal date, "all", or null for the default (the latest date with signals). */
  date: string | null;
  verdict: SignalVerdict | null;
  near: boolean;
  page: number;
};

type Query = Record<string, string | string[] | undefined>;

/** Anything unrecognised, including a repeated parameter, counts as not set. */
export function parseSignalFilters(query: Query): SignalFilters {
  const { date, verdict, near, page } = query;
  return {
    date: typeof date === "string" && (date === "all" || isDate(date)) ? date : null,
    verdict: SIGNAL_VERDICTS.find((v) => v === verdict) ?? null,
    near: near === "1",
    page: typeof page === "string" && /^[1-9]\d{0,8}$/.test(page) ? Number(page) : 1,
  };
}

/** A real calendar date written YYYY-MM-DD, so the database never sees "2026-13-40". */
function isDate(s: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const t = new Date(`${s}T00:00:00Z`);
  return !Number.isNaN(t.getTime()) && t.toISOString().startsWith(s);
}

export type Mark = "pass" | "weak" | "fail" | "unknown";

export const MARKS: Mark[] = ["pass", "weak", "fail", "unknown"];

export type CheckItem = { label: string; measured: string | null; mark: Mark };

/** `pending`, `n/a` and any status not listed all mean the rule was not decided. */
export function markOf(status: unknown): Mark {
  return status === "pass" || status === "weak" || status === "fail" ? status : "unknown";
}

export type ViewCheck = { rule: string; measured?: string | null; status: string };

type DetailItem = { k?: string; label?: string; value?: string | null; status?: string };

/** The signal's own detail checklist when it holds items, otherwise the 12 view rows. */
export function checklistOf(detail: unknown, view: ViewCheck[]): CheckItem[] {
  if (Array.isArray(detail) && detail.length > 0) {
    return (detail as DetailItem[]).map((c) => ({
      label: c.label ?? c.k ?? "Rule",
      measured: c.value ?? null,
      mark: markOf(c.status),
    }));
  }
  return view.map((c) => ({ label: c.rule, measured: c.measured ?? null, mark: markOf(c.status) }));
}

export function countMarks(items: { mark: Mark }[]): Record<Mark, number> {
  const counts: Record<Mark, number> = { pass: 0, weak: 0, fail: 0, unknown: 0 };
  for (const i of items) counts[i.mark] += 1;
  return counts;
}

export function isNearMiss(items: { mark: Mark }[]): boolean {
  const c = countMarks(items);
  return c.pass + c.weak + c.fail >= NEAR_MIN_EVALUATED && c.fail <= NEAR_MAX_FAILS;
}
