import { useRef, useState, type CSSProperties, type PointerEvent } from "react";
import { Icon } from "../nest";
import {
  aed,
  buildings,
  channels,
  endOf,
  fullDay,
  isSale,
  plural,
  shortDay,
  stageOf,
  stages,
  terms,
  totalOf,
  unitById,
  units,
  weekday,
  day,
  type Booking,
  type Channel,
  type Stage,
} from "./data";
import { rateFor } from "./rates";
import { canOpen, useHq } from "./store";
import { ChannelBadge, ChannelMark, ReadinessMeter, StageChip, UnitThumb } from "./ui";

export type Move = { booking: Booking; start: number; nights: number };
export type Pick = { unit: string; start: number; nights: number; x: number; y: number };

function Bar({
  booking,
  from,
  width,
  onMove,
}: {
  booking: Booking;
  from: number;
  width: number;
  onMove?: (move: Move) => void;
}) {
  const { setOpen, role, tasks } = useHq();
  const [card, setCard] = useState<{ x: number; y: number } | null>(null);
  const [drag, setDrag] = useState<{ start: number; nights: number } | null>(null);
  const origin = useRef<{ x: number; edge: boolean } | null>(null);
  const moved = useRef(false);
  const { start, nights } = drag ?? booking;
  const stage = stageOf(booking);
  const sale = isSale(booking);
  const movable = onMove && sale && stage !== "out";
  const first = sale
    ? `${booking.guest.split(" ")[0]} ${booking.guest.split(" ").at(-1)![0]}.`
    : booking.guest;
  // A stay that began before the visible range is cut at the left edge. It keeps its name and
  // shows a ◂ edge, so it never reads as "A… 4n".
  const cut = start - from + 0.5 < 0;
  const visible = (nights + Math.min(0, start - from + 0.5)) * width - 4;
  const idMissing = sale && booking.start >= 0 && (booking.id === "missing" || booking.id === "rejected");
  const unpaid = sale && !booking.paid && booking.state === "active";
  const show = (target: HTMLElement) => {
    const box = target.getBoundingClientRect();
    setCard({
      x: Math.max(270, Math.min(box.left, window.innerWidth - 320)),
      y: box.top > 330 ? box.top - 8 : box.bottom + 8,
    });
  };
  function down(event: PointerEvent<HTMLButtonElement>) {
    moved.current = false;
    if (!movable || event.button) return;
    const box = event.currentTarget.getBoundingClientRect();
    origin.current = { x: event.clientX, edge: box.right - event.clientX < 10 };
    event.currentTarget.setPointerCapture(event.pointerId);
  }
  function move(event: PointerEvent) {
    if (!origin.current) return;
    const days = Math.round((event.clientX - origin.current.x) / width);
    if (Math.abs(event.clientX - origin.current.x) > 4) {
      moved.current = true;
      setCard(null);
    }
    setDrag(
      origin.current.edge
        ? { start: booking.start, nights: Math.max(1, booking.nights + days) }
        : { start: booking.start + days, nights: booking.nights },
    );
  }
  function up() {
    if (origin.current && drag && (drag.start !== booking.start || drag.nights !== booking.nights))
      onMove?.({ booking, ...drag });
    origin.current = null;
    setDrag(null);
  }
  return (
    <>
      <button
        type="button"
        className={`bar is-${booking.channel} ${booking.conflict ? "is-conflict" : ""} ${drag ? "is-dragging" : ""} ${stage === "out" ? "is-out" : ""} ${cut ? "is-cut" : ""}`}
        // Half a day in at check-in and checkout, so two stays can share a turnover day.
        // A stay that began earlier starts at the edge, so its name stays in view.
        style={{
          left: Math.max(0, start - from + 0.5) * width + 2,
          width: (nights + Math.min(0, start - from + 0.5)) * width - 4,
        }}
        aria-label={`${booking.guest}, ${channels[booking.channel].label}, ${fullDay(booking.start)} to ${fullDay(endOf(booking))}, ${stages[stage]}${booking.conflict ? ", overbooking" : ""}${idMissing ? ", ID missing" : ""}${unpaid ? ", payment due" : ""}`}
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={() => {
          origin.current = null;
          setDrag(null);
        }}
        onMouseEnter={(event) => !origin.current && show(event.currentTarget)}
        onMouseLeave={() => setCard(null)}
        onFocus={(event) =>
          event.currentTarget.matches(":focus-visible") && show(event.currentTarget)
        }
        onBlur={() => setCard(null)}
        onClick={() => {
          if (moved.current) return;
          setCard(null);
          setOpen({ ref: booking.ref });
        }}
      >
        {cut && (
          <span className="cut-edge" aria-hidden="true">
            ◂
          </span>
        )}
        {booking.conflict ? (
          <Icon name="alert" size={14} />
        ) : (
          !cut && visible > 70 && <ChannelMark channel={booking.channel} />
        )}
        <span>{first}</span>
        {visible > 130 && <small>{nights} n</small>}
        {(idMissing || unpaid) && visible > 110 && (
          <span className="bar-flags" aria-hidden="true">
            {idMissing && <Icon name="document" size={13} />}
            {unpaid && <b>AED</b>}
          </span>
        )}
      </button>
      {card && (
        <div
          className={`bar-card ${card.y < 330 ? "is-below" : ""}`}
          style={{ left: card.x, top: card.y }}
          role="tooltip"
        >
          <strong>{booking.guest}</strong>
          <p>
            {shortDay(booking.start)} → {shortDay(endOf(booking))} ·{" "}
            {plural(booking.nights, "night")}
            {sale && ` · ${plural(booking.guests, "guest")}`}
          </p>
          <ChannelBadge channel={booking.channel} />
          {sale && canOpen(role, "bookings") && (
            <>
              <p>
                {aed(totalOf(booking))} · {booking.ref}
              </p>
              <p className="chips">
                <StageChip booking={booking} />
                {booking.state === "active" && !booking.in && !booking.out && (
                  <ReadinessMeter booking={booking} tasks={tasks} />
                )}
              </p>
            </>
          )}
          {booking.conflict && (
            <p className="tone-error">Overlaps another booking. Open to resolve.</p>
          )}
          <small>Select to open</small>
        </div>
      )}
    </>
  );
}

export function Timeline({
  from,
  days,
  width,
  building = "",
  owner = "",
  groupBy = "building",
  channel = "",
  stage = "",
  prices = false,
  compact = false,
  totals = false,
  onMove,
  onPick,
}: {
  from: number;
  days: number;
  width: number;
  building?: string;
  /** Only this owner's units. */
  owner?: string;
  /** Rows sit under their building, or under their owner's name. */
  groupBy?: "building" | "owner";
  channel?: Channel | "";
  stage?: Stage | "";
  prices?: boolean;
  compact?: boolean;
  totals?: boolean;
  onMove?: (move: Move) => void;
  onPick?: (pick: Pick) => void;
}) {
  const hq = useHq();
  const { bookings } = hq;
  const [range, setRange] = useState<{ unit: string; a: number; b: number } | null>(null);
  const columns = Array.from({ length: days }, (_, index) => from + index);
  const shown = bookings.filter(
    (one) =>
      one.state === "active" &&
      one.start < from + days &&
      endOf(one) > from &&
      (!channel || one.channel === channel) &&
      (!stage || stageOf(one) === stage),
  );
  const ownerOf = (unit: string) => hq.flow.listings.find((one) => one.unitId === unit)?.ownerId ?? unitById(unit).owner.id;
  const ownerName = (id: string) => hq.flow.accounts.find((one) => one.id === id)?.name ?? id;
  const list = units.filter((unit) => (!building || unit.building === building) && (!owner || ownerOf(unit.id) === owner));
  const groups: [string, typeof list][] =
    groupBy === "owner"
      ? [...new Set(list.map((unit) => ownerOf(unit.id)))].map((id) => [ownerName(id), list.filter((unit) => ownerOf(unit.id) === id)])
      : buildings.filter((name) => !building || name === building).map((name) => [name, list.filter((unit) => unit.building === name)]);
  const taken = (unit: string, date: number) =>
    bookings.some(
      (one) =>
        one.unit === unit && one.state === "active" && one.start <= date && endOf(one) > date,
    );
  const at = (event: PointerEvent<HTMLElement>) =>
    from +
    Math.max(
      0,
      Math.min(
        days - 1,
        Math.floor((event.clientX - event.currentTarget.getBoundingClientRect().left) / width),
      ),
    );
  const weekend = (date: number) => [0, 6].includes(day(date).getDay());
  const tone = (date: number) =>
    `${date === 0 ? "is-today" : ""} ${weekend(date) ? "is-weekend" : ""}`;
  return (
    <div
      className={`timeline ${compact ? "is-compact" : ""}`}
      // Days always run left to right, in Arabic layouts too, so dates and bars stay lined up.
      dir="ltr"
      style={{ "--day": `${width}px` } as CSSProperties}
    >
      <div className="timeline-scroll" tabIndex={0} role="region" aria-label="Booking timeline">
        <div style={{ width: 240 + days * width }}>
          <div className="timeline-head">
            <span>{compact ? "Studio" : "Dubai time (GST)"}</span>
            {columns.map((date) => (
              <span key={date} className={tone(date)}>
                {width > 30 && <small>{weekday(date)}</small>}
                <b>{day(date).getDate()}</b>
                {(day(date).getDate() === 1 || date === from) && (
                  <em>{shortDay(date).split(" ")[1]}</em>
                )}
              </span>
            ))}
          </div>
          {groups
            .filter(([, here]) => here.length)
            .map(([name, here]) => {
              return (
                <div key={name}>
                  <p className="timeline-group">
                    {name} · {plural(here.length, "unit")} ·{" "}
                    {Math.round(
                      (bookings.filter(
                        (one) =>
                          one.state === "active" &&
                          isSale(one) &&
                          !one.conflict &&
                          here.some(({ id }) => id === one.unit),
                      ).reduce(
                        (sum, one) =>
                          sum + Math.max(0, Math.min(endOf(one), from + days) - Math.max(one.start, from)),
                        0,
                      ) /
                        (here.length * days)) *
                        100,
                    )}
                    % booked
                  </p>
                  {here.map((unit) => (
                    <div className="timeline-row" key={unit.id}>
                      <div className="unit-row-head">
                        {!compact && <UnitThumb unit={unit} square />}
                        <span>
                        <strong>{unit.code}</strong>
                        {!compact && <small>Studio · 2 guests</small>}
                        {unit.permit.expires < 0 && (
                          <span className="permit-flag">
                            <Icon name="alert" size={13} /> Permit expired
                          </span>
                        )}
                        </span>
                      </div>
                      <div
                        className={`timeline-cells ${onPick ? "is-pickable" : ""}`}
                        onPointerDown={(event) => {
                          if (!onPick || event.target !== event.currentTarget || event.button)
                            return;
                          event.currentTarget.setPointerCapture(event.pointerId);
                          const date = at(event);
                          setRange({ unit: unit.id, a: date, b: date });
                        }}
                        onPointerMove={(event) => {
                          if (range?.unit === unit.id) setRange({ ...range, b: at(event) });
                        }}
                        onPointerUp={(event) => {
                          if (!range) return;
                          const b = at(event);
                          setRange(null);
                          onPick?.({
                            unit: unit.id,
                            start: Math.min(range.a, b),
                            nights: Math.abs(range.a - b) + 1,
                            x: event.clientX,
                            y: event.clientY,
                          });
                        }}
                        onPointerCancel={() => setRange(null)}
                      >
                        {columns.map((date, index) => (
                          <i key={date} className={tone(date)} style={{ left: index * width }}>
                            {prices && width > 40 && !taken(unit.id, date) && (
                              <>
                                {rateFor(hq, unit, date).rate}
                                <small>{rateFor(hq, unit, date).min}+</small>
                              </>
                            )}
                          </i>
                        ))}
                        {range?.unit === unit.id && (
                          <i
                            className="pick-range"
                            style={{
                              left: (Math.min(range.a, range.b) - from + 0.5) * width,
                              width: (Math.abs(range.a - range.b) + 1) * width,
                            }}
                          />
                        )}
                        {shown
                          .filter((one) => one.unit === unit.id)
                          .sort((a, b) => a.start - b.start)
                          .map((one) => (
                            <Bar
                              key={one.ref}
                              booking={one}
                              from={from}
                              width={width}
                              onMove={onMove}
                            />
                          ))}
                      </div>
                    </div>
                  ))}
                </div>
              );
            })}
          {totals && (
            <div className="timeline-totals">
              <div>
                <strong>Occupancy</strong>
                <small>In / out</small>
              </div>
              {columns.map((date) => {
                const live = bookings.filter(
                  (one) =>
                    one.state === "active" &&
                    isSale(one) &&
                    !one.conflict &&
                    list.some(({ id }) => id === one.unit),
                );
                const nights = live.filter((one) => one.start <= date && endOf(one) > date).length;
                return (
                  <span key={date} className={tone(date)}>
                    <b>{Math.round((nights / list.length) * 100)}%</b>
                    {width > 30 && (
                      <small>
                        {live.filter((one) => one.start === date).length}/
                        {live.filter((one) => endOf(one) === date).length}
                      </small>
                    )}
                  </span>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export function Legend() {
  return (
    <ul className="timeline-legend">
      {(Object.keys(channels) as Channel[]).map((channel) => (
        <li key={channel}>
          <ChannelMark channel={channel} />
          {channels[channel].label}
        </li>
      ))}
      <li>
        <span className="conflict-key" aria-hidden="true">
          <Icon name="alert" size={12} />
        </span>
        Overbooking
      </li>
    </ul>
  );
}
export const unitName = (id: string) => `${unitById(id).code}, ${unitById(id).building}`;
export const depositLine = `AED ${terms.deposit.toLocaleString("en")}`;
