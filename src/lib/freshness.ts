// How old the book's data is, for the Orange header badge.

/** Up to this many calendar days old is fresh: a weekend plus a holiday. */
export const FRESH_MAX_DAYS = 4;
/** Older than fresh and up to this many days is ageing; beyond it, stale. */
export const AGEING_MAX_DAYS = 7;

export type Freshness = "fresh" | "ageing" | "stale";

/** Judged on whole calendar days between two YYYY-MM-DD dates. */
export function freshness(dataDate: string, today: string): Freshness {
  const days = Math.round((Date.parse(today.slice(0, 10)) - Date.parse(dataDate.slice(0, 10))) / 86_400_000);
  if (days <= FRESH_MAX_DAYS) return "fresh";
  return days <= AGEING_MAX_DAYS ? "ageing" : "stale";
}

/** Today's date in Asia/Kolkata as YYYY-MM-DD ("en-CA" formats dates that way). */
export function todayInIndia(now: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(now);
}
