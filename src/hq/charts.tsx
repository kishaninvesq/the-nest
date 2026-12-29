import { useId, useState, type ReactNode } from "react";
import { channels, percent, sellingChannels, type Channel } from "./data";

type Table = { head: string[]; rows: (string | number)[][] };
/** Every chart can be read as a table instead. */
export function ChartCard({
  title,
  note,
  table,
  plain = false,
  children,
}: {
  title: string;
  note?: string;
  table: Table;
  /** Sits on the page itself, without a card around it. */
  plain?: boolean;
  children: ReactNode;
}) {
  const [asTable, setAsTable] = useState(false);
  return (
    <section className={plain ? "chart-card is-plain" : "card chart-card"}>
      <header>
        <div>
          <h2>{title}</h2>
          {note && <p>{note}</p>}
        </div>
        <button
          type="button"
          className="hq-link"
          aria-pressed={asTable}
          onClick={() => setAsTable(!asTable)}
        >
          {asTable ? "View as chart" : "View as table"}
        </button>
      </header>
      {asTable ? (
        <div className="table-wrap" tabIndex={0} role="region" aria-label={title}>
          <table className="hq-table is-small">
            <thead>
              <tr>
                {table.head.map((cell, index) => (
                  <th key={cell} scope="col" className={index ? "end" : ""}>
                    {cell}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {table.rows.map((row) => (
                <tr key={row[0]}>
                  {row.map((cell, index) =>
                    index ? (
                      <td key={index} className="end">
                        {cell}
                      </td>
                    ) : (
                      <th key={index} scope="row">
                        {cell}
                      </th>
                    ),
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        children
      )}
    </section>
  );
}

/** Round axis steps: 0 / 1,000 / 2,000 rather than 0 / 973 / 1,946. */
function ticks(max: number) {
  const rough = (max || 1) / 4;
  const power = 10 ** Math.floor(Math.log10(rough));
  const step = [1, 2, 2.5, 5, 10].map((one) => one * power).find((one) => one >= rough)!;
  return Array.from({ length: Math.ceil(max / step) + 1 }, (_, index) => index * step);
}
/** 9000 → "9K", 14100 → "14.1K". */
const thousands = (value: number) => (value >= 1000 ? `${Math.round(value / 100) / 10}K` : String(value));
const compact = (value: number) =>
  value >= 10000 ? `${value / 1000}K` : value.toLocaleString("en", { maximumFractionDigits: 1 });

const W = 560;
const H = 220;
const left = 44;
const bottom = 26;
export function LineChart({
  labels,
  series,
  format,
  name,
}: {
  labels: string[];
  /** The first line is the story. A second, dashed and grey, is what it's compared with. */
  series: { name: string; values: number[] }[];
  format: (value: number) => string;
  name: string;
}) {
  const [at, setAt] = useState<number | null>(null);
  const top = Math.max(...series.flatMap(({ values }) => values));
  const marks = ticks(top);
  const max = marks[marks.length - 1] || 1;
  const x = (index: number) => left + (index / Math.max(1, labels.length - 1)) * (W - left - 14);
  const y = (value: number) => 12 + (1 - value / max) * (H - bottom - 12);
  const every = Math.ceil(labels.length / 7);
  const last = labels.length - 1;
  const move = (next: number) => setAt(Math.max(0, Math.min(last, next)));
  return (
    <figure className="chart">
      {series.length > 1 && (
        <figcaption className="legend">
          {series.map(({ name }, index) => (
            <span key={name}>
              <i className={index ? "key-line is-past" : "key-line"} />
              {name}
            </span>
          ))}
        </figcaption>
      )}
      <div className="chart-plot">
        <svg
          viewBox={`0 0 ${W} ${H}`}
          role="img"
          aria-label={`${name}. Use the left and right arrow keys to read each point.`}
          tabIndex={0}
          onPointerMove={(event) => {
            const box = event.currentTarget.getBoundingClientRect();
            const inside = ((event.clientX - box.left) / box.width) * W;
            move(Math.round(((inside - left) / (W - left - 14)) * last));
          }}
          onPointerLeave={() => setAt(null)}
          onBlur={() => setAt(null)}
          onFocus={() => setAt(last)}
          onKeyDown={(event) => {
            if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
            event.preventDefault();
            move((at ?? last) + (event.key === "ArrowRight" ? 1 : -1));
          }}
        >
          {marks.map((mark) => (
            <g key={mark}>
              <line className="grid" x1={left} x2={W - 14} y1={y(mark)} y2={y(mark)} />
              <text className="axis" x={left - 8} y={y(mark) + 4} textAnchor="end">
                {compact(mark)}
              </text>
            </g>
          ))}
          {labels.map(
            (label, index) =>
              index % every === 0 && (
                <text className="axis" key={index} x={x(index)} y={H - 6} textAnchor="middle">
                  {label}
                </text>
              ),
          )}
          {at !== null && (
            <line className="crosshair" x1={x(at)} x2={x(at)} y1={12} y2={H - bottom} />
          )}
          {[...series].reverse().map(({ name, values }) => (
            <polyline
              key={name}
              className={name === series[0].name ? "line" : "line is-past"}
              points={values.map((value, index) => `${x(index)},${y(value)}`).join(" ")}
            />
          ))}
          {series.map(({ name, values }, index) => {
            const point = at ?? last;
            return index && at === null ? null : (
              <circle
                key={name}
                className={index ? "dot is-past" : "dot"}
                cx={x(point)}
                cy={y(values[point])}
                r="5"
              />
            );
          })}
        </svg>
        {at !== null && (
          <div
            className="chart-tip"
            role="status"
            style={{
              left: `${(x(at) / W) * 100}%`,
              translate: at > last * 0.7 ? "-104% 0" : "4% 0",
            }}
          >
            <span>{labels[at]}</span>
            {series.map(({ name, values }, index) => (
              <span key={name}>
                <i className={index ? "key-line is-past" : "key-line"} />
                <strong>{format(values[at])}</strong> {series.length > 1 && name}
              </span>
            ))}
          </div>
        )}
      </div>
    </figure>
  );
}

/** Horizontal bars for named things, with the value at the tip. */
export function Bars({
  rows,
  format,
}: {
  rows: { label: string; value: number; detail?: string }[];
  format: (value: number) => string;
}) {
  const max = Math.max(...rows.map(({ value }) => value), 0) || 1;
  return (
    <ul className="bars">
      {rows.map(({ label, value, detail }) => (
        <li key={label} title={detail}>
          <span>{label}</span>
          <div>
            <i style={{ width: `${(value / max) * 82}%` }} />
            <strong>{format(value)}</strong>
          </div>
        </li>
      ))}
    </ul>
  );
}

/** Columns for ordered groups such as lead time. */
export function Columns({
  rows,
  format = String,
}: {
  rows: { label: string; value: number }[];
  format?: (value: number) => string;
}) {
  const max = Math.max(...rows.map(({ value }) => value), 0) || 1;
  return (
    <ul className="chart-columns">
      {rows.map(({ label, value }) => (
        <li key={label}>
          <strong>{format(value)}</strong>
          <i style={{ height: `${(value / max) * 100}%` }} />
          <span>{label}</span>
        </li>
      ))}
    </ul>
  );
}

/**
 * Months as stacked columns, one colour per home. The part of a month that is booked but not
 * yet stayed is drawn paler. Each column is a button: hover or focus reads it, a click opens it.
 */
export function MonthColumns({
  names,
  rows,
  format,
  picked,
  onPick,
  action = "Open",
}: {
  names: string[];
  rows: { label: string; title: string; parts: number[]; ahead?: number[] }[];
  format: (value: number) => string;
  picked?: number;
  onPick?: (index: number) => void;
  /** What a click does, for screen readers. */
  action?: string;
}) {
  const [at, setAt] = useState<number | null>(null);
  const sum = (parts: number[]) => parts.reduce((total, one) => total + Math.max(0, one), 0);
  const totals = rows.map(({ parts }) => sum(parts));
  const marks = ticks(Math.max(...totals));
  const max = marks[marks.length - 1] || 1;
  const best = totals.indexOf(Math.max(...totals));
  const last = rows.length - 1;
  const ahead = rows.some((row) => row.ahead?.some((share) => share > 0));
  return (
    <figure className="month-columns">
      <div className="month-columns-plot">
        <ol aria-hidden="true" className="month-columns-axis">
          {marks.map((mark) => (
            <li key={mark} style={{ bottom: `${(mark / max) * 100}%` }}>
              <span>{thousands(mark)}</span>
            </li>
          ))}
        </ol>
        <ul onPointerLeave={() => setAt(null)} onBlur={() => setAt(null)}>
          {rows.map(({ label, title, parts, ahead: share }, index) => (
            <li key={title}>
              <button
                type="button"
                aria-pressed={picked === undefined ? undefined : picked === index}
                aria-label={`${title}: ${format(totals[index])}. ${names.length > 1 ? names.map((name, part) => `${name} ${format(parts[part])}`).join(", ") + ". " : ""}${action}`}
                onPointerEnter={() => setAt(index)}
                onFocus={() => setAt(index)}
                onClick={() => onPick?.(index)}
              >
                <span className="month-column" style={{ height: `${(totals[index] / max) * 100}%` }}>
                  {(index === best || index === last) && <strong>{thousands(totals[index])}</strong>}
                  {parts.map((part, slot) =>
                    part > 0 ? (
                      <i key={slot} className={`home-${slot + 1}`} style={{ flexGrow: part }}>
                        {!!share?.[slot] && <b style={{ height: `${share[slot] * 100}%` }} />}
                      </i>
                    ) : null,
                  )}
                </span>
                <span className="month-columns-label">{label}</span>
              </button>
            </li>
          ))}
        </ul>
        {at !== null && (
          <div
            className="chart-tip"
            aria-hidden="true"
            style={{ left: `calc(var(--axis) + (100% - var(--axis)) * ${(at + 0.5) / rows.length})`, translate: at > last / 2 ? "-100% 0" : "0 0" }}
          >
            <strong>{format(totals[at])}</strong>
            <span>{rows[at].title}</span>
            {names.length > 1 &&
              names.map((name, slot) => (
                <span key={name}>
                  <i className={`key-line home-${slot + 1}`} />
                  <strong>{format(rows[at].parts[slot])}</strong> {name}
                </span>
              ))}
          </div>
        )}
      </div>
      {(names.length > 1 || ahead) && (
        <figcaption className="legend">
          {names.length > 1 &&
            names.map((name, slot) => (
              <span key={name}>
                <i className={`key-block home-${slot + 1}`} />
                {name}
              </span>
            ))}
          {ahead && (
            <span>
              <i className="key-block is-ahead" />
              Booked, still to come
            </span>
          )}
        </figcaption>
      )}
    </figure>
  );
}

/** One whole split by channel. The share sits inside a block only when it fits. */
export function ChannelShare({
  amounts,
  format,
}: {
  amounts: Partial<Record<Channel, number>>;
  format: (value: number) => string;
}) {
  const id = useId();
  const total = sellingChannels.reduce((sum, channel) => sum + (amounts[channel] ?? 0), 0) || 1;
  const parts = sellingChannels
    .map((channel) => ({
      channel,
      value: amounts[channel] ?? 0,
      share: (amounts[channel] ?? 0) / total,
    }))
    .filter(({ value }) => value > 0);
  return (
    <div className="share">
      <div role="img" aria-labelledby={id}>
        {parts.map(({ channel, share, value }) => (
          <span
            key={channel}
            className={`is-${channel}`}
            style={{ flexGrow: share }}
            title={`${channels[channel].label}: ${format(value)}, ${percent(share)}`}
          >
            {share > 0.08 && percent(share)}
          </span>
        ))}
      </div>
      <ul id={id}>
        {parts.map(({ channel, share, value }) => (
          <li key={channel}>
            <i className={`is-${channel}`} />
            {channels[channel].label}
            <strong>{format(value)}</strong>
            <span className={share > 0.08 ? "sr-only" : ""}>{percent(share)}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function Sparkline({ values }: { values: number[] }) {
  const id = useId().replace(/:/g, "");
  const max = Math.max(...values, 1);
  const min = Math.min(...values, 0);
  const point = (value: number, index: number) =>
    [
      (index / Math.max(1, values.length - 1)) * 92 + 2,
      29 - ((value - min) / (max - min || 1)) * 25,
    ] as const;
  const line = values.map((value, index) => point(value, index).join(",")).join(" ");
  const [x, y] = point(values[values.length - 1], values.length - 1);
  return (
    <svg className="sparkline" viewBox="0 0 96 32" width="96" height="32" aria-hidden="true">
      <defs>
        <linearGradient id={id} x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="var(--gold)" stopOpacity="0.24" />
          <stop offset="1" stopColor="var(--gold)" stopOpacity="0" />
        </linearGradient>
      </defs>
      <polygon points={`2,32 ${line} 94,32`} fill={`url(#${id})`} />
      <polyline points={line} />
      <circle cx={x} cy={y} r="2.5" />
    </svg>
  );
}

/** A donut for a whole split by channel, with the legend as text so nothing rests on colour. */
export function Donut({
  amounts,
  format,
  center,
}: {
  amounts: Partial<Record<Channel, number>>;
  format: (value: number) => string;
  center?: { value: string; label: string };
}) {
  const id = useId();
  const total = sellingChannels.reduce((sum, channel) => sum + (amounts[channel] ?? 0), 0) || 1;
  const parts = sellingChannels
    .map((channel) => ({ channel, value: amounts[channel] ?? 0, share: (amounts[channel] ?? 0) / total }))
    .filter(({ value }) => value > 0);
  const r = 52;
  const c = 2 * Math.PI * r;
  let offset = 0;
  return (
    <div className="donut">
      <div className="donut-plot">
        <svg viewBox="0 0 132 132" width="132" height="132" role="img" aria-labelledby={id}>
          <circle cx="66" cy="66" r={r} className="donut-track" />
          {parts.map(({ channel, share }) => {
            const length = Math.max(0, share * c - 3);
            const dash = (
              <circle
                key={channel}
                cx="66"
                cy="66"
                r={r}
                className={`donut-part is-${channel}`}
                strokeDasharray={`${length} ${c}`}
                strokeDashoffset={-offset}
                transform="rotate(-90 66 66)"
              />
            );
            offset += share * c;
            return dash;
          })}
        </svg>
        {center && (
          <p>
            <strong>{center.value}</strong>
            <span>{center.label}</span>
          </p>
        )}
      </div>
      <ul id={id}>
        {parts.map(({ channel, share, value }) => (
          <li key={channel}>
            <i className={`is-${channel}`} />
            <span>{channels[channel].label}</span>
            <strong>{percent(share)}</strong>
            <small>{format(value)}</small>
          </li>
        ))}
      </ul>
    </div>
  );
}
