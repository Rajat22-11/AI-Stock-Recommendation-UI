import { ChartCursor } from "@/components/ChartCursor";
import type { ChartSource, EmptyReason } from "@/lib/baseChartData";
import {
  explainReason,
  layoutBase,
  parseRecord,
  resultLine,
  type BaseLayout,
  type BaseRecord,
  type ZoneName,
} from "@/lib/baseChart";
import { niceTicks, priceLabel, spreadLabels } from "@/lib/chart";
import { day, price } from "@/lib/format";

const W = 1000;
const H = 300;

const ZONE_FILL: Record<ZoneName, string> = { green: "fill-zone-green", blue: "fill-zone-blue", red: "fill-zone-red" };
const ZONE_TEXT: Record<ZoneName, string> = { green: "text-zone-green", blue: "text-zone-blue", red: "text-zone-red" };
const ZONE_NAME: Record<ZoneName, string> = { green: "Green", blue: "Blue", red: "Red" };
const TONE_TEXT = { gain: "text-gain", loss: "text-loss", muted: "text-muted" } as const;

const EMPTY_TEXT: Record<EmptyReason, string> = {
  unreadable: "The chart data cannot be read right now. The rest of the page still works.",
  no_run: "No Orange run has been saved yet.",
  no_charts: "Charts for this run are no longer stored.",
  no_record: "No chart record for this stock.",
};

/** The mark that says where a chart came from; empty for live snapshots. */
export function SourceMark({ source }: { source: ChartSource | null }) {
  if (!source) return null;
  const date = source.sessionDate ? ` · session ${day(source.sessionDate)}` : "";
  return (
    <span className="flex flex-wrap items-center gap-1.5 text-xs">
      {source.dryRun && (
        <span className="rounded-md bg-warn-bg px-2 py-0.5 font-medium text-warn-fg">
          Dry run{date} · not stored in the tracker
        </span>
      )}
      {source.fixture && <span className="rounded-md bg-chip px-2 py-0.5 font-medium text-muted">Fixture data</span>}
    </span>
  );
}

export function BaseChartEmpty({ reason, source, detail }: { reason: EmptyReason | "unsupported" | "malformed"; source?: ChartSource | null; detail?: string }) {
  const text =
    reason === "unsupported" || reason === "malformed"
      ? reason === "unsupported"
        ? detail ?? "This chart record version is not supported."
        : `This chart record cannot be drawn${detail ? `: ${detail}` : "."}`
      : EMPTY_TEXT[reason];
  return (
    <div role="status" className="space-y-2 rounded-lg border border-dashed border-line bg-surface px-4 py-6 text-sm text-muted">
      <p>{text}</p>
      <SourceMark source={source ?? null} />
    </div>
  );
}

/** Validates the raw stored record and draws it, or explains why it cannot. */
export function BaseChartView({ raw, source, symbol }: { raw: unknown; source: ChartSource | null; symbol: string }) {
  const parsed = parseRecord(raw);
  if (!parsed.ok) {
    return <BaseChartEmpty reason={parsed.reason === "version" ? "unsupported" : "malformed"} detail={parsed.message} source={source} />;
  }
  return <BaseChart record={parsed.record} source={source} symbol={symbol} />;
}

type GutterLabel = { key: string; text: string; tone: string; top: number };

function BaseChart({ record, source, symbol }: { record: BaseRecord; source: ChartSource | null; symbol: string }) {
  const L = layoutBase(record);
  const line = resultLine(record);
  const b = record.base;
  const { ticks, step } = niceTicks(L.yMin, L.yMax, 5);

  const slot = W / L.count;
  const cx = (i: number) => slot * (i + 0.5);
  const y = (v: number) => ((L.yMax - v) / (L.yMax - L.yMin)) * H;
  const px = (i: number) => (cx(i) / W) * 100;
  const py = (v: number) => (y(v) / H) * 100;
  const body = Math.max(1, slot * 0.6);
  const levels = L.levels;

  const gutter: GutterLabel[] = [];
  if (levels) {
    gutter.push({ key: "target", text: `Target ${priceLabel(levels.target, 0.01)} +${levels.target_pct.toFixed(1)}%`, tone: "text-gain", top: py(levels.target) });
    gutter.push({ key: "band", text: `Band ${levels.band_low.toFixed(1)}–${levels.band_high.toFixed(1)}`, tone: "text-warn-fg", top: py((levels.band_low + levels.band_high) / 2) });
    gutter.push({ key: "stop", text: `Stop ${priceLabel(levels.stop, 0.01)} −${levels.stop_pct.toFixed(1)}%`, tone: "text-loss", top: py(levels.stop) });
  }
  if (L.pivot) gutter.push({ key: "pivot", text: `Pivot ${priceLabel(L.pivot.price, 0.01)}`, tone: "text-foreground", top: py(L.pivot.price) });
  gutter.push({ key: "close", text: `Close ${priceLabel(L.lastClose, 0.01)}`, tone: "text-muted", top: py(L.lastClose) });
  const labels = spreadLabels(gutter);
  const zoneLabels = spreadLabels(L.bands.map((z) => ({ ...z, top: py((z.low + z.high) / 2) })), 3.5);

  const cursor = L.candles.map((c) => ({
    x: px(c.i),
    lines: [
      c.date ? day(c.date) : `Bar ${L.start + c.i + 1}`,
      `O ${price(c.open)}  H ${price(c.high)}`,
      `L ${price(c.low)}  C ${price(c.close)}`,
    ],
  }));

  const range = L.firstDate && L.lastDate ? `${day(L.firstDate)} – ${day(L.lastDate)}` : `${L.count} bars`;
  const label = `${symbol || record.symbol} daily candles, ${range}. ${line.text}`;
  const closeText =
    L.closeState === "in" ? "Last close in the buy band"
    : L.closeState === "below" ? "Last close below the buy band"
    : L.closeState === "above" ? "Last close above the buy band"
    : null;

  return (
    <figure className="space-y-3">
      <div className="space-y-1">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <h3 className="text-lg font-semibold tracking-tight">{symbol || record.symbol}</h3>
          <SourceMark source={source} />
        </div>
        <p className={`text-sm font-medium ${TONE_TEXT[line.tone]}`}>{line.text}</p>
        {b.reasons.length > 0 && (
          <ul className="space-y-0.5 text-sm text-muted">
            {b.reasons.map((r) => {
              const why = explainReason(r);
              return (
                <li key={r}>
                  {why === r ? <code className="text-xs">{r}</code> : <>{why} <code className="text-xs">{r}</code></>}
                </li>
              );
            })}
          </ul>
        )}
      </div>

      <div className="flex gap-2">
        <div aria-hidden className="relative w-12 shrink-0 text-right text-[10px] tabular-nums text-muted">
          {ticks.map((t) => (
            <span key={t} className="absolute right-0 -translate-y-1/2" style={{ top: `${py(t)}%` }}>
              {priceLabel(t, step)}
            </span>
          ))}
        </div>
        <div className="relative h-80 min-w-0 flex-1 sm:h-[28rem]">
          <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="h-full w-full overflow-visible" role="img" aria-label={label}>
            {L.bands.map((z) => (
              <rect
                key={z.name}
                data-zone={z.name}
                x={cx(L.zoneFrom)}
                width={W - cx(L.zoneFrom)}
                y={y(z.high)}
                height={Math.max(y(z.low) - y(z.high), 0.5)}
                className={ZONE_FILL[z.name]}
                fillOpacity={0.14}
              />
            ))}
            {ticks.map((t) => (
              <line key={t} x1={0} x2={W} y1={y(t)} y2={y(t)} className="stroke-line" strokeWidth={1} vectorEffect="non-scaling-stroke" />
            ))}
            {levels && L.pivot && (
              <rect
                data-part="buy-band"
                x={cx(L.pivot.i)}
                width={W - cx(L.pivot.i)}
                y={y(levels.band_high)}
                height={Math.max(y(levels.band_low) - y(levels.band_high), 2)}
                className="fill-warn-fg"
                fillOpacity={0.3}
              />
            )}
            {L.candles.map((c) => {
              const up = c.close >= c.open;
              const top = y(Math.max(c.open, c.close));
              const bottom = y(Math.min(c.open, c.close));
              return (
                <g key={c.i} className={up ? "fill-gain stroke-gain" : "fill-loss stroke-loss"}>
                  <line x1={cx(c.i)} x2={cx(c.i)} y1={y(c.high)} y2={y(c.low)} strokeWidth={1} vectorEffect="non-scaling-stroke" />
                  <rect x={cx(c.i) - body / 2} width={body} y={top} height={Math.max(bottom - top, 0.8)} fillOpacity={up ? 0.25 : 0.9} strokeWidth={1} vectorEffect="non-scaling-stroke" />
                </g>
              );
            })}
            {L.candidates
              .filter((c) => c.points.length > 1)
              .sort((a, c) => Number(a.primary) - Number(c.primary))
              .map((c) => (
                <polyline
                  key={c.k}
                  data-candidate={c.primary ? "primary" : "other"}
                  points={c.points.map((p) => `${cx(p.i)},${y(p.price)}`).join(" ")}
                  fill="none"
                  className="stroke-foreground"
                  strokeWidth={c.primary ? 1.75 : 1}
                  strokeOpacity={c.primary ? 1 : 0.4}
                  strokeDasharray={c.primary ? undefined : "5 4"}
                  vectorEffect="non-scaling-stroke"
                />
              ))}
            {levels && (
              <>
                <line x1={0} x2={W} y1={y(levels.stop)} y2={y(levels.stop)} className="stroke-loss" strokeWidth={1.25} strokeDasharray="6 4" vectorEffect="non-scaling-stroke" />
                <line x1={0} x2={W} y1={y(levels.target)} y2={y(levels.target)} className="stroke-gain" strokeWidth={1.25} strokeDasharray="6 4" vectorEffect="non-scaling-stroke" />
              </>
            )}
          </svg>

          {zoneLabels.map((z) => (
            <span
              key={z.name}
              aria-hidden
              data-zone-label={z.name}
              className={`absolute -translate-x-full -translate-y-1/2 whitespace-nowrap rounded-sm bg-surface/85 px-1 text-[10px] font-medium leading-tight tabular-nums ${ZONE_TEXT[z.name]}`}
              style={{ left: `${px(L.zoneFrom) - 0.5}%`, top: `${z.top}%` }}
            >
              {ZONE_NAME[z.name]} {priceLabel(z.low, 0.01)}–{priceLabel(z.high, 0.01)}
            </span>
          ))}

          {L.primary?.points.map((p) => (
            <span
              key={p.n}
              aria-hidden
              title={`Point ${p.n} (${p.kind}) ${price(p.price)}`}
              className={`absolute flex h-4 w-4 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border border-foreground text-[9px] font-semibold leading-none ${p.kind === "high" ? "bg-foreground text-background" : "bg-surface text-foreground"}`}
              style={{ left: `${px(p.i)}%`, top: `${py(p.price)}%` }}
            >
              {p.n}
            </span>
          ))}
          {L.primary?.tentative && (
            <span
              aria-hidden
              title={`Swing still forming (not counted) ${price(L.primary.tentative.price)}`}
              className="absolute h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full border border-dashed border-muted"
              style={{ left: `${px(L.primary.tentative.i)}%`, top: `${py(L.primary.tentative.price)}%` }}
            />
          )}
          {L.pivot && (
            <span
              aria-hidden
              data-part="pivot"
              className="absolute h-7 w-7 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-warn-fg"
              style={{ left: `${px(L.pivot.i)}%`, top: `${py(L.pivot.price)}%` }}
            />
          )}
          <span
            aria-hidden
            data-part="close-marker"
            title={closeText ?? "Last close"}
            className="absolute -translate-x-1/2 -translate-y-1/2 text-xs leading-none text-foreground"
            style={{ left: `${px(L.count - 1)}%`, top: `${py(L.lastClose)}%` }}
          >
            ◆
          </span>

          <ChartCursor points={cursor} label={`${symbol || record.symbol} daily candles`} />
        </div>
        <div aria-hidden className="relative w-28 shrink-0 text-[10px] tabular-nums sm:w-36">
          {labels.map((l) => (
            <span key={l.key} className={`absolute left-0 -translate-y-1/2 whitespace-nowrap ${l.tone}`} style={{ top: `${l.top}%` }}>
              {l.text}
            </span>
          ))}
        </div>
      </div>

      <figcaption className="pl-14 text-xs text-muted">
        Daily candles, {range}. Bars are not split-adjusted.{L.capped ? ` Latest ${L.count} bars shown.` : ""}
      </figcaption>

      <Notes L={L} record={record} closeText={closeText} />
      <TextList L={L} record={record} />
    </figure>
  );
}

function Notes({ L, record, closeText }: { L: BaseLayout; record: BaseRecord; closeText: string | null }) {
  const b = record.base;
  const notes: string[] = [];
  if (b.pivot_disagreement) notes.push(`Candidate pivots differ by ${b.pivot_spread_pct != null ? b.pivot_spread_pct.toFixed(1) : "?"}%.`);
  if (b.status === "base" && !L.primary) notes.push("No base count was found, so no points are numbered.");
  if (!L.levels) notes.push("No trade plan: no buy band, stop or target is drawn.");
  if (L.primary?.tentative) notes.push("The dashed circle is a swing still forming; it is not counted.");
  if (closeText) notes.push(`${closeText}.`);
  if (notes.length === 0) return null;
  return (
    <ul className="space-y-0.5 text-xs text-muted">
      {notes.map((n) => (
        <li key={n}>{n}</li>
      ))}
    </ul>
  );
}

/** Everything the figure shows, as text: the accessible description and the colour-free reading. */
function TextList({ L, record }: { L: BaseLayout; record: BaseRecord }) {
  const b = record.base;
  return (
    <dl className="grid gap-x-6 gap-y-1 text-xs tabular-nums sm:grid-cols-2">
      {L.bands.length > 0 && (
        <div>
          <dt className="font-medium">Zones{b.zone ? ` (pivot is in ${b.zone})` : ""}</dt>
          {L.bands.map((z) => (
            <dd key={z.name} className="text-muted">
              <span className={ZONE_TEXT[z.name]}>{ZONE_NAME[z.name]}</span> {price(z.low)} – {price(z.high)}
            </dd>
          ))}
        </div>
      )}
      {L.primary && (
        <div>
          <dt className="font-medium">Points (primary count)</dt>
          {L.primary.points.map((p) => (
            <dd key={p.n} className="text-muted">
              {p.n} {p.kind === "high" ? "high (buy point)" : "low"} {price(p.price)}
              {L.primary?.pivot?.n === p.n ? " · pivot" : ""}
            </dd>
          ))}
        </div>
      )}
      {L.levels && (
        <div>
          <dt className="font-medium">Trade plan</dt>
          <dd className="text-muted">Buy band {price(L.levels.band_low)} – {price(L.levels.band_high)}</dd>
          <dd className="text-muted">Stop {price(L.levels.stop)} (−{L.levels.stop_pct.toFixed(2)}%)</dd>
          <dd className="text-muted">Target {price(L.levels.target)} (+{L.levels.target_pct.toFixed(2)}%)</dd>
        </div>
      )}
    </dl>
  );
}
