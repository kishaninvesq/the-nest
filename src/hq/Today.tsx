import { useState, type CSSProperties } from "react";
import { Button, Icon } from "../nest";
import { Link, navigate } from "../router";
import { Donut, Sparkline } from "./charts";
import {
  aed,
  day,
  endOf,
  fullDay,
  isSale,
  monthStart,
  percent,
  performance,
  plural,
  sellingChannels,
  shortDay,
  totalOf,
  unitById,
  type Booking,
  type Channel,
  channels,
  terms,
  units,
  weekday,
} from "./data";
import { alertsFor, useHq, type Alert } from "./store";
import { TaskChip } from "./Operations";
import { OwnersCard } from "./OwnerAdmin";
import { Legend } from "./Timeline";
import {
  Avatar,
  Card,
  ChannelMark,
  Chip,
  Empty,
  Flag,
  PageActions,
  PageContext,
  readinessOf,
  ReadinessMeter,
  Tabs,
  UnitThumb,
} from "./ui";

export function Kpi({
  label,
  value,
  change,
  good = true,
  note,
  spark,
  onClick,
  versus = "last month",
}: {
  label: string;
  value: string;
  /** Share of change against the same days last month. */
  change?: number;
  good?: boolean;
  note?: string;
  spark?: number[];
  onClick?: () => void;
  versus?: string;
}) {
  const up = (change ?? 0) >= 0;
  const flat = Math.abs(change ?? 0) < 0.0005;
  const inside = (
    <>
      <span className="kpi-label">{label}</span>
      <span className="kpi-body">
        <span className="kpi-value">{value}</span>
        <span className="kpi-foot">
          {change !== undefined && flat ? (
            <small>Same as {versus}</small>
          ) : change !== undefined ? (
            <span className={`kpi-change ${up === good ? "is-good" : "is-bad"}`}>
              <Icon name={up ? "up" : "down"} size={12} />
              {Math.abs(change * 100).toFixed(1)}% <small>vs {versus}</small>
              <span className="sr-only">{up === good ? ", better" : ", worse"}</span>
            </span>
          ) : (
            <small>{note}</small>
          )}
        </span>
      </span>
      {spark && <Sparkline values={spark} />}
    </>
  );
  return onClick ? (
    <button type="button" className="kpi" onClick={onClick}>
      {inside}
    </button>
  ) : (
    <div className="kpi">{inside}</div>
  );
}

/** Month to date against the same number of days last month. */
export function monthToDate(bookings: Booking[]) {
  const from = monthStart(0);
  const before = monthStart(1);
  const now = performance(bookings, from, 1);
  const then = performance(bookings, before, before + 1 - from);
  const daily = Array.from({ length: 14 }, (_, index) =>
    performance(bookings, index - 13, index - 12),
  );
  const change = (a: number, b: number) => (b ? (a - b) / b : 0);
  return {
    now,
    then,
    revenue: change(now.revenue, then.revenue),
    occupancy: change(now.occupancy, then.occupancy),
    adr: change(now.adr, then.adr),
    revpar: change(now.revpar, then.revpar),
    daily,
  };
}

const lists = ["Arrivals", "Departures", "In-house"] as const;
export function useToday() {
  const { bookings } = useHq();
  const live = bookings.filter((one) => one.state === "active" && isSale(one) && !one.conflict);
  return {
    Arrivals: live
      .filter(({ start }) => start === 0)
      .sort((a, b) => a.arrival.localeCompare(b.arrival)),
    Departures: live.filter((one) => endOf(one) === 0),
    "In-house": live.filter((one) => one.start < 0 && endOf(one) > 0),
  };
}

const hhmm = (time: string) => {
  const [h, m] = time.split(":").map(Number);
  return h + (m || 0) / 60;
};
const span = (hours: number) => {
  const h = Math.floor(hours);
  const m = Math.round((hours - h) * 60);
  return m ? `${h} h ${m} m` : `${h} h`;
};
const DAY_FROM = 8;
const DAY_TO = 24;
const at = (hour: number) => `${((hour - DAY_FROM) / (DAY_TO - DAY_FROM)) * 100}%`;

/** Units as rows, 08:00 to midnight: who leaves, when it's cleaned, who arrives. */
function DayTimeline() {
  const { bookings, tasks, setOpen } = useHq();
  const live = bookings.filter((one) => one.state === "active" && isSale(one) && !one.conflict);
  const clock = new Date();
  const now = clock.getHours() + clock.getMinutes() / 60;
  const rows = units.map((unit) => {
    const leaving = live.find((one) => one.unit === unit.id && endOf(one) === 0);
    const arriving = live.find((one) => one.unit === unit.id && one.start === 0);
    const clean = tasks.find(
      (task) => task.unit === unit.id && task.type === "Cleaning" && task.due === 0,
    );
    const [from, to] = clean ? clean.window.split("–").map(hhmm) : [0, 0];
    const done = clean && (clean.status === "Ready" || clean.status === "Inspected");
    const buffer = clean && arriving ? hhmm(arriving.arrival) - to : 99;
    return { unit, leaving, arriving, clean, from, to, done, tight: !done && buffer < 1.5 };
  });
  const cleanings = rows.filter(({ clean }) => clean);
  const tight = cleanings.filter(({ tight }) => tight);
  const hours = [8, 10, 12, 14, 16, 18, 20, 22, 24];
  return (
    <>
      {/* On narrow screens the hours scroll sideways inside the card. */}
      <div className="day-scroll">
      <div className="day-timeline" role="table" aria-label="Today, hour by hour">
        <div className="day-hours" role="row">
          <span role="columnheader">
            <span className="sr-only">Unit</span>
          </span>
          <div aria-hidden="true">
            {hours.map((hour) => (
              <span key={hour} style={{ left: at(hour) }}>
                {String(hour % 24).padStart(2, "0")}:00
              </span>
            ))}
          </div>
        </div>
        {rows.map(({ unit, leaving, arriving, clean, from, to, done, tight }) => (
          <div className="day-row" role="row" key={unit.id}>
            <span role="rowheader">{unit.code}</span>
            <div role="cell">
              {!leaving && !arriving && !clean && <span className="sr-only">Nothing today</span>}
              {leaving && (
                <button
                  type="button"
                  className="day-mark is-out"
                  style={{ left: at(11) }}
                  data-tip={`${leaving.guest} checks out · 11:00`}
                  aria-label={`${leaving.guest} checks out at 11:00`}
                  onClick={() => setOpen({ ref: leaving.ref })}
                >
                  <Icon name="up" size={11} />
                </button>
              )}
              {clean && (
                <span
                  className={`day-clean ${done ? "is-done" : ""} ${tight ? "is-tight" : ""}`}
                  style={{ left: at(from), width: `calc(${at(to)} - ${at(from)})` }}
                  data-tip={`Cleaning ${clean.window} · ${clean.who} · ${clean.status}`}
                >
                  <span>
                    {clean.status === "Inspected" ? "Ready" : clean.status} · {clean.who}
                  </span>
                </span>
              )}
              {arriving && (
                <button
                  type="button"
                  className="day-mark is-in"
                  style={{ left: at(hhmm(arriving.arrival)) }}
                  data-tip={`${arriving.guest} arrives · ${arriving.arrival}`}
                  aria-label={`${arriving.guest} arrives around ${arriving.arrival}`}
                  onClick={() => setOpen({ ref: arriving.ref })}
                >
                  <Icon name="down" size={11} />
                </button>
              )}
            </div>
          </div>
        ))}
        {now >= DAY_FROM && now < DAY_TO && (
          <span className="day-now" style={{ "--at": at(now) } as CSSProperties} aria-hidden="true">
            <b>Now</b>
          </span>
        )}
      </div>
      </div>
      <p className="day-summary">
        <Icon name="broom" size={16} />
        Cleaning windows: {cleanings.length - tight.length} on track
        {tight.length > 0 && (
          <>
            ,{" "}
            <span className="tone-warning tight">
              {tight.length} tight (
              {tight
                .map(({ unit, to, arriving }) => `${unit.code}: ends ${String(to).padStart(2, "0")}:00, guest at ${arriving?.arrival}`)
                .join("; ")}
              )
            </span>
          </>
        )}
      </p>
      <ul className="day-key" aria-label="Key">
        <li>
          <i className="is-out" /> Checkout
        </li>
        <li>
          <i className="is-clean" /> Cleaning
        </li>
        <li>
          <i className="is-in" /> Arrival
        </li>
      </ul>
    </>
  );
}

/** Grouped by when it needs doing, each with one action. */
function NeedsAttention() {
  const hq = useHq();
  const { setOpen, retrySync, booking } = hq;
  const [all, setAll] = useState(false);
  const alerts = alertsFor(hq);
  const when = (one: Alert) => {
    if (one.id.startsWith("c-") || (one.id.startsWith("permit-") && one.tone === "error"))
      return "Urgent";
    const stay = one.ref ? booking(one.ref) : undefined;
    // Things for guests arriving today. Deposit releases, syncs and leads can wait a day.
    return stay && stay.start === 0 && !one.id.startsWith("d-") ? "Today" : "This week";
  };
  const groups = (["Urgent", "Today", "This week"] as const).map((name) => ({
    name,
    items: alerts.filter((one) => when(one) === name),
  }));
  const icons = { error: "alert", warning: "clock", info: "info" } as const;
  let shown = 0;
  const limit = all ? 99 : 7;
  return (
    <Card
      className="span-4 attention"
      title={
        <>
          Needs attention <span className="count">{alerts.length}</span>
        </>
      }
    >
      {!alerts.length && <Empty title="All clear. Nothing needs you right now." />}
      {groups.map(({ name, items }) => {
        const room = Math.max(0, limit - shown);
        const list = items.slice(0, room);
        shown += list.length;
        return (
          list.length > 0 && (
            <section key={name} className={`attention-group group-${name.split(" ")[0].toLowerCase()}`}>
              <h3 className="overline">
                {name} <span>{items.length}</span>
              </h3>
              <ul>
                {list.map((one) => (
                  <li key={one.id} className={`tone-${one.tone}`}>
                    <span className="attention-icon">
                      <Icon name={icons[one.tone]} size={14} />
                    </span>
                    <p>{one.text}</p>
                    <Button
                      variant="secondary"
                      onClick={() => {
                        if (one.sync) retrySync(one.sync);
                        else if (one.ref) setOpen({ ref: one.ref, tab: one.tab });
                        else if (one.to) navigate(one.to);
                      }}
                    >
                      {one.action}
                      <span className="sr-only">: {one.text}</span>
                    </Button>
                  </li>
                ))}
              </ul>
            </section>
          )
        );
      })}
      {alerts.length > 7 && (
        <button type="button" className="card-foot-link" onClick={() => setAll(!all)}>
          {all ? "Show fewer" : `View all ${alerts.length}`}
        </button>
      )}
    </Card>
  );
}

/** What blocks a check-in, and which tab of the booking fixes it. */
const fixTab = { id: "Guests & ID", payment: "Payments", registration: "Guests & ID", cleaning: "Overview" };

function Arrivals({ list }: { list: Booking[] }) {
  const { tasks, setOpen, update, showToast, may, opens } = useHq();
  const refs = list.map(({ ref }) => ref);
  const acts = may("bookings.edit");
  return (
    <Card
      className="span-6"
      title={
        <>
          Arrivals today <span className="count">{list.length}</span>
        </>
      }
      action={
        opens("bookings") && (
          <Link to="/hq/bookings" className="hq-link">
            All bookings
          </Link>
        )
      }
    >
      {list.length ? (
        <ul className="rich-list">
          {list.map((one) => {
            const unit = unitById(one.unit);
            const left = readinessOf(one, tasks).filter(({ done }) => !done);
            return (
              <li key={one.ref}>
                <UnitThumb unit={unit} />
                <button
                  type="button"
                  className="cell-two row-open"
                  onClick={() => setOpen({ ref: one.ref, list: refs })}
                >
                  <span>
                    {one.guest} <Flag code={one.country} />
                  </span>
                  <span>
                    {unit.code} · ETA {one.arrival}
                  </span>
                </button>
                <ChannelMark channel={one.channel} />
                <ReadinessMeter booking={one} tasks={tasks} />
                {acts &&
                  (one.in ? (
                    <Chip tone="success" icon="key">
                      Checked in
                    </Chip>
                  ) : left.length ? (
                    <Button
                      variant="secondary"
                      onClick={() => setOpen({ ref: one.ref, tab: fixTab[left[0].key], list: refs })}
                    >
                      Resolve {left.length}
                      <span className="sr-only">
                        {" "}
                        for {one.guest}: {left.map(({ label, text }) => `${label} ${text}`).join(", ")}
                      </span>
                    </Button>
                  ) : (
                    <Button
                      variant="primary"
                      className="is-quiet-primary"
                      onClick={() => {
                        update(one.ref, { in: true, deposit: "held" }, "Marked as checked in");
                        showToast({ message: `${one.guest} is checked in` });
                      }}
                    >
                      Check in
                    </Button>
                  ))}
              </li>
            );
          })}
        </ul>
      ) : (
        <Empty title="No arrivals today. Enjoy the quiet." />
      )}
    </Card>
  );
}

function Leaving({ departures, inHouse }: { departures: Booking[]; inHouse: Booking[] }) {
  const { tasks, setOpen, update, showToast, may } = useHq();
  const [tab, setTab] = useState<"Departures" | "In-house">("Departures");
  const list = tab === "Departures" ? departures : inHouse;
  const refs = list.map(({ ref }) => ref);
  const acts = may("bookings.edit");
  const hold = (one: Booking) =>
    one.deposit === "held"
      ? `Hold releases ${shortDay(endOf(one) + terms.releaseDays)}`
      : one.deposit === "released"
        ? "Hold released"
        : "No deposit hold";
  return (
    <Card
      className="span-6"
      title="Departures & in-house"
      action={
        <Tabs
          label="Departures or in-house"
          tabs={["Departures", "In-house"] as const}
          value={tab}
          onChange={setTab}
          counts={{ Departures: departures.length, "In-house": inHouse.length }}
        />
      }
    >
      {list.length ? (
        <ul className="rich-list">
          {list.map((one) => {
            const unit = unitById(one.unit);
            const clean = tasks.find(
              (task) => task.unit === one.unit && task.type === "Cleaning" && task.due === 0,
            );
            return (
              <li key={one.ref}>
                <UnitThumb unit={unit} />
                <button
                  type="button"
                  className="cell-two row-open"
                  onClick={() => setOpen({ ref: one.ref, list: refs })}
                >
                  <span>
                    {one.guest} <Flag code={one.country} />
                  </span>
                  <span>
                    {unit.code} ·{" "}
                    {tab === "Departures" ? "Checkout 11:00" : `Until ${shortDay(endOf(one))}`}
                  </span>
                </button>
                <span className="cell-two is-meta">
                  <span>{hold(one)}</span>
                  <span>{clean ? `Cleaner: ${clean.who}` : "No cleaning booked"}</span>
                </span>
                {acts && tab === "Departures" && (
                  <Button
                    variant="secondary"
                    disabled={one.out}
                    onClick={() => {
                      update(one.ref, { in: false, out: true }, "Marked as checked out");
                      showToast({ message: `${one.guest} is checked out` });
                    }}
                  >
                    {one.out ? "Checked out" : "Check out"}
                  </Button>
                )}
              </li>
            );
          })}
        </ul>
      ) : (
        <Empty title={tab === "Departures" ? "No departures today." : "Nobody in-house right now."} />
      )}
    </Card>
  );
}

/** For people whose day is a list of tasks. Whoever can’t assign people sees only their own. */
function TasksToday() {
  const { tasks, may, me } = useHq();
  const own = !may("operations.assign");
  const list = tasks.filter((one) => one.due === 0 && (!own || one.who === me));
  return (
    <Card
      className="span-8"
      title={
        <>
          {own ? "Your tasks today" : "Tasks today"} <span className="count">{list.length}</span>
        </>
      }
      action={
        <Link to="/hq/operations" className="hq-link">
          Housekeeping
        </Link>
      }
    >
      {list.length ? (
        <ul className="rich-list">
          {list.map((one) => (
            <li key={one.id}>
              <UnitThumb unit={unitById(one.unit)} />
              <button type="button" className="cell-two row-open" onClick={() => navigate(`/hq/operations?task=${one.id}`)}>
                <span>{one.title}</span>
                <span>
                  {unitById(one.unit).code} · {one.window}
                </span>
              </button>
              {!own && (
                <span className="cell-two is-meta">
                  <span>{one.who}</span>
                </span>
              )}
              <TaskChip task={one} />
            </li>
          ))}
        </ul>
      ) : (
        <Empty title="Nothing left for you today." />
      )}
    </Card>
  );
}

/** 8 units by 14 days. Each booked night takes its channel's tint. */
function HeatStrip() {
  const { bookings } = useHq();
  const days = Array.from({ length: 14 }, (_, index) => index);
  const live = bookings.filter((one) => one.state === "active" && !one.conflict);
  const on = (unit: string, date: number) =>
    live.find((one) => one.unit === unit && one.start <= date && endOf(one) > date);
  return (
    <Card
      className="span-8"
      title="Occupancy, next 14 days"
      action={
        <Link to="/hq/calendar" className="hq-link">
          Open calendar
        </Link>
      }
    >
      <div className="heat" role="table" aria-label="Booked nights by unit for the next 14 days">
        <div role="row" className="heat-head">
          <span role="columnheader">
            <span className="sr-only">Unit</span>
          </span>
          {days.map((date) => (
            <span role="columnheader" key={date} className={date === 0 ? "is-now" : ""}>
              <small>{weekday(date).slice(0, 2)}</small>
              {day(date).getDate()}
            </span>
          ))}
        </div>
        {units.map((unit) => (
          <div role="row" key={unit.id}>
            <span role="rowheader">{unit.code.replace("Studio ", "")}</span>
            {days.map((date) => {
              const stay = on(unit.id, date);
              return (
                <span
                  role="cell"
                  key={date}
                  className={stay ? `is-${stay.channel}` : "is-open"}
                  title={stay ? `${unit.code}, ${shortDay(date)}: ${channels[stay.channel].label}` : `${unit.code}, ${shortDay(date)}: open`}
                >
                  <span className="sr-only">{stay ? channels[stay.channel].label : "Open"}</span>
                </span>
              );
            })}
          </div>
        ))}
        <div role="row" className="heat-foot">
          <span role="rowheader">Occ.</span>
          {days.map((date) => {
            const sold = units.filter((unit) => {
              const stay = on(unit.id, date);
              return stay && isSale(stay);
            }).length;
            return (
              <span role="cell" key={date}>
                {Math.round((sold / units.length) * 100)}
              </span>
            );
          })}
        </div>
      </div>
      <Legend />
    </Card>
  );
}

/** The whole team’s changes, for roles that can read the audit log. Everyone else sees their own. */
function Activity() {
  const { audit, bookings, opens, me } = useHq();
  const changes = opens("settings") ? audit : audit.filter(({ who }) => who === me);
  const created = (opens("bookings") ? bookings : [])
    .filter((one) => isSale(one) && one.created <= 0 && one.created > -3)
    .sort((a, b) => b.created - a.created)
    .slice(0, 4)
    .map((one) => ({
      who: channels[one.channel].label,
      what: `Booking ${one.ref} created for ${one.guest}, ${unitById(one.unit).code}`,
      when: one.created === 0 ? "Today" : fullDay(one.created).split(" ").slice(0, 3).join(" "),
      channel: one.channel,
    }));
  const feed = [...changes.slice(0, 6).map((one) => ({ ...one, channel: undefined })), ...created].slice(0, 8);
  if (!feed.length) return null;
  return (
    <Card className="span-12" title="Recent activity">
      <ol className="feed">
        {feed.map(({ who, what, when, channel }, index) => (
          <li key={index}>
            {channel ? <ChannelMark channel={channel} /> : <Avatar name={who} size={28} />}
            <p>
              <strong>{who}</strong> {what.charAt(0).toLowerCase() + what.slice(1)}
            </p>
            <time>{when}</time>
          </li>
        ))}
      </ol>
    </Card>
  );
}

export function Today() {
  const hq = useHq();
  const { bookings, may, opens, setOpen } = hq;
  const today = useToday();
  const { now, then, revenue, occupancy, adr, revpar, daily } = monthToDate(bookings);
  const missing = today.Arrivals.filter(({ id }) => id === "missing");
  const money = may("money");
  /** Sales and content don’t work with stays, so they don’t see who is arriving. */
  const staysRole = opens("bookings") || opens("calendar");
  const share = (perf: ReturnType<typeof performance>, all: number) => (all ? perf.revenue / all : 0);
  const byChannel = Object.fromEntries(
    sellingChannels.map((channel) => [
      channel,
      performance(bookings, monthStart(0), 1, (one) => one.channel === channel).revenue,
    ]),
  ) as Partial<Record<Channel, number>>;
  const websiteNow = share(performance(bookings, monthStart(0), 1, (one) => one.channel === "direct"), now.revenue);
  const websiteThen = share(
    performance(bookings, monthStart(1), monthStart(1) + 1 - monthStart(0), (one) => one.channel === "direct"),
    then.revenue,
  );
  const points = Math.round((websiteNow - websiteThen) * 100);
  return (
    <div className="hq-grid bento">
      <PageContext>
        {staysRole && (
          <>
            {" · "}
            {plural(today.Arrivals.length, "arrival")} · {plural(today.Departures.length, "departure")}
            {opens("bookings") && opens("compliance") && missing.length > 0 && (
              <>
                {" · "}
                <button
                  type="button"
                  onClick={() => setOpen({ ref: missing[0].ref, tab: "Guests & ID", list: missing.map(({ ref }) => ref) })}
                >
                  {plural(missing.length, "ID")} missing
                </button>
              </>
            )}
          </>
        )}
      </PageContext>
      {may("bookings.add") && (
        <PageActions>
          <Button onClick={() => navigate("/hq/bookings/new")}>
            <Icon name="plus" size={16} />
            Add booking
          </Button>
        </PageActions>
      )}
      <div className="span-12 kpi-row">
        {money ? (
          <Kpi label="Revenue, month to date" value={aed(now.revenue)} change={revenue} spark={daily.map((one) => one.revenue)} />
        ) : (
          <Kpi label="Arrivals today" value={String(today.Arrivals.length)} note={`${plural(today["In-house"].length, "stay")} in-house`} />
        )}
        <Kpi label="Occupancy, month to date" value={percent(now.occupancy)} change={occupancy} spark={daily.map((one) => one.occupancy)} />
        {money ? (
          <Kpi label="Average nightly rate" value={aed(now.adr)} change={adr} spark={daily.map((one) => one.adr)} />
        ) : (
          <Kpi label="Departures today" value={String(today.Departures.length)} note="Checkout by 11:00" />
        )}
        {money ? (
          <Kpi label="RevPAR" value={aed(now.revpar)} change={revpar} spark={daily.map((one) => one.revpar)} />
        ) : (
          <Kpi label="In-house" value={String(today["In-house"].length)} note="Guests staying tonight" />
        )}
      </div>
      {staysRole && (
        <Card
          className="span-8 today-card"
          title="Today"
          action={
            opens("operations") && (
              <Link to="/hq/operations" className="hq-link">
                Housekeeping
              </Link>
            )
          }
        >
          <DayTimeline />
        </Card>
      )}
      {!staysRole && opens("operations") && <TasksToday />}
      <NeedsAttention />
      {opens("owners") && <OwnersCard />}
      {staysRole && (
        <>
          <Arrivals list={today.Arrivals} />
          <Leaving departures={today.Departures} inHouse={today["In-house"]} />
        </>
      )}
      {opens("calendar") && <HeatStrip />}
      {money && (
        <Card className="span-4" title="Revenue by channel" action={<small>Month to date</small>}>
          <Donut amounts={byChannel} format={aed} center={{ value: aed(now.revenue), label: "Room revenue" }} />
          <p className="card-note direct-share">
            Website share {percent(websiteNow)}{" "}
            <span className={points >= 0 ? "tone-success" : "tone-error"}>
              {points >= 0 ? "↑" : "↓"} {Math.abs(points)} pts
            </span>{" "}
            vs last month
          </p>
        </Card>
      )}
      <Activity />
    </div>
  );
}
