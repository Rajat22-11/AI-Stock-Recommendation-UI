// Display formatting only: no trading math happens here.
import type { Num } from "./types";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

const inr0 = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 });
const inr2 = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", minimumFractionDigits: 2, maximumFractionDigits: 2 });
const num2 = new Intl.NumberFormat("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

function toNumber(v: Num | null | undefined): number | null {
  if (v === null || v === undefined || v === "") return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

/** ₹ amount with Indian grouping: 1000000 → "₹10,00,000"; decimals=2 → "-₹1,234.50". */
export function inr(v: Num | null | undefined, decimals: 0 | 2 = 0): string {
  const n = toNumber(v);
  if (n === null) return "—";
  return (decimals === 2 ? inr2 : inr0).format(n);
}

/** ₹ amount with an explicit sign for P&L: "+₹1,234" / "-₹1,234". */
export function signedInr(v: Num | null | undefined, decimals: 0 | 2 = 0): string {
  const n = toNumber(v);
  if (n === null) return "—";
  return (n > 0 ? "+" : "") + inr(n, decimals);
}

/** Plain price with Indian grouping and 2 decimals: 1891.3 → "1,891.30". */
export function price(v: Num | null | undefined): string {
  const n = toNumber(v);
  return n === null ? "—" : num2.format(n);
}

/** Signed percentage with 2 decimals: -2.333 → "-2.33%". */
export function pct(v: Num | null | undefined): string {
  const n = toNumber(v);
  if (n === null) return "—";
  return (n > 0 ? "+" : "") + n.toFixed(2) + "%";
}

/** Sign of a DB value, for colouring: 1, -1 or 0. */
export function sign(v: Num | null | undefined): number {
  const n = toNumber(v);
  return n === null ? 0 : Math.sign(n);
}

/** Postgres `date` string → "28 Sep 2026". String-based, so no timezone shift. */
export function day(d: string | null | undefined): string {
  if (!d) return "—";
  const [y, m, dd] = d.slice(0, 10).split("-");
  const month = MONTHS[Number(m) - 1];
  if (!y || !month || !dd) return d;
  return `${Number(dd)} ${month} ${y}`;
}

/** Postgres `timestamptz` → IST wall-clock time, e.g. "2 Oct 2026, 4:43 pm IST". */
export function istTime(ts: string | null | undefined): string {
  if (!ts) return "—";
  const t = new Date(ts);
  if (Number.isNaN(t.getTime())) return ts;
  return (
    new Intl.DateTimeFormat("en-IN", {
      timeZone: "Asia/Kolkata",
      day: "numeric",
      month: "short",
      year: "numeric",
      hour: "numeric",
      minute: "2-digit",
    }).format(t) + " IST"
  );
}

/** Coerce a DB numeric for comparisons against UI constants (e.g. near-stop). */
export function asNumber(v: Num | null | undefined): number | null {
  return toNumber(v);
}

const int = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 0 });

/** Whole number with Indian grouping: 23577470 → "2,35,77,470". */
export function count(v: Num | null | undefined): string {
  const n = toNumber(v);
  return n === null ? "—" : int.format(n);
}

/** Checklist cells say "n/a" for a missing value instead of the table dash. */
export function na(formatted: string): string {
  return formatted === "—" ? "n/a" : formatted;
}

const upTo2 = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 2 });

/** Number with at most 2 decimals and no sign: 0.9 → "0.9", 5 → "5". */
export function plain(v: Num | null | undefined): string {
  const n = toNumber(v);
  return n === null ? "—" : upTo2.format(n);
}

/** Unsigned percentage for sizes and depths: 5 → "5%", 42.6 → "42.6%". */
export function plainPct(v: Num | null | undefined): string {
  const s = plain(v);
  return s === "—" ? s : s + "%";
}

/** Planned reward-to-risk as a ratio: 3.12 → "1 : 3.12". */
export function rr(v: Num | null | undefined): string {
  const n = toNumber(v);
  return n === null ? "n/a" : `1 : ${num2.format(n)}`;
}

/** R multiple with sign: -1.134 → "-1.13 R". */
export function rMult(v: Num | null | undefined): string {
  const n = toNumber(v);
  return n === null ? "—" : (n > 0 ? "+" : "") + n.toFixed(2) + " R";
}

/** First-of-month `date` string → "Oct 2026". String-based, like day(). */
export function month(d: string | null | undefined): string {
  if (!d) return "—";
  const [y, m] = d.slice(0, 10).split("-");
  const name = MONTHS[Number(m) - 1];
  return y && name ? `${name} ${y}` : d;
}

/** A stored snake_case tag in words: "uptrend_under_pressure" → "uptrend under pressure". */
export function words(tag: string): string {
  return tag.replace(/_/g, " ");
}

/**
 * The stored `proxies` JSON as display lines. Runs have written it both as a list of tags and
 * as an object of measurement notes ("name: value"); any other shape gives no lines.
 */
export function proxyList(v: unknown): string[] {
  if (Array.isArray(v)) return v.map((e) => words(jsonText(e)));
  if (typeof v !== "object" || v === null) return [];
  return Object.entries(v).map(([name, value]) => {
    const text = Array.isArray(value) ? value.map((e) => words(jsonText(e))).join(", ") : jsonText(value);
    return `${words(name)}: ${text}`;
  });
}

function jsonText(v: unknown): string {
  return typeof v === "string" ? v : JSON.stringify(v);
}

const TREND_LEVELS = [
  ["close", "Close"],
  ["ema21", "21 EMA"],
  ["ema50", "50 EMA"],
  ["ema200", "200 EMA"],
] as const;

/**
 * The gate's Nifty 500 trend from the stored `index_trend` JSON. Runs have written `nifty500` as
 * free text and as an object of levels; text is shown as is, levels as "Close … · 21 EMA …", and
 * any other shape gives the table dash. Never throws: the input is agent-written and unchecked.
 */
export function trendText(indexTrend: unknown): string {
  if (typeof indexTrend !== "object" || indexTrend === null) return "—";
  const trend = (indexTrend as Record<string, unknown>).nifty500;
  if (typeof trend === "string") return trend.trim() === "" ? "—" : trend;
  if (typeof trend !== "object" || trend === null || Array.isArray(trend)) return "—";
  const levels = trend as Record<string, unknown>;
  const parts = TREND_LEVELS.flatMap(([key, label]) => {
    const v = levels[key];
    const shown = typeof v === "number" || typeof v === "string" ? price(v) : "—";
    return shown === "—" ? [] : [`${label} ${shown}`];
  });
  return parts.length > 0 ? parts.join(" · ") : "—";
}

/** Agent confidence on its 1–5 scale. */
export function confidence(v: number | null | undefined): string {
  return v === null || v === undefined ? "n/a" : `${v} / 5`;
}
