import { useState, type ReactNode } from "react";
import { Button, Icon } from "../nest";
import { Link, navigate } from "../router";
import { ChannelShare, Sparkline } from "./charts";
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
} from "./data";
import { AlertList } from "./Hq";
import { alertsFor, canOpen, seesMoney, useHq } from "./store";
import { Timeline } from "./Timeline";
import { Card, ChannelBadge, Chip, Empty, IdChip, PaidChip, RegChip, StageChip, Tabs } from "./ui";

export function Kpi({
  label,
  value,
  change,
  good = true,
  note,
  spark,
  onClick,
}: {
  label: string;
  value: string;
  /** Share of change against the same days last month. */
  change?: number;
  good?: boolean;
  note?: string;
  spark?: number[];
  onClick?: () => void;
}) {
  const up = (change ?? 0) >= 0;
  const flat = Math.abs(change ?? 0) < 0.0005;
  const inside = (
    <>
      <span className="kpi-label">{label}</span>
      <span className="kpi-value">{value}</span>
      <span className="kpi-foot">
        {change !== undefined && flat ? (
          <small>Same as last month</small>
        ) : change !== undefined ? (
          <span className={`kpi-change ${up === good ? "is-good" : "is-bad"}`}>
            <Icon name={up ? "up" : "down"} size={12} />
            {up ? "+" : "−"}
            {Math.abs(change * 100).toFixed(1)}% <small>vs last month</small>
          </span>
        ) : (
          <small>{note}</small>
        )}
        {spark && <Sparkline values={spark} />}
      </span>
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
  const daily = Array.from({ length: 12 }, (_, index) =>
    performance(bookings, index - 11, index - 10),
  );
  const change = (a: number, b: number) => (b ? (a - b) / b : 0);
  return {
    now,
    revenue: change(now.revenue, then.revenue),
    occupancy: change(now.occupancy, then.occupancy),
    adr: change(now.adr, then.adr),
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

export function Today() {
  const hq = useHq();
  const { bookings, role, me, setOpen, update, say, showToast, tasks } = hq;
  const [tab, setTab] = useState<(typeof lists)[number]>("Arrivals");
  const today = useToday();
  const alerts = alertsFor(hq);
  const { now, revenue, occupancy, adr, daily } = monthToDate(bookings);
  const missing = today.Arrivals.filter(({ id }) => id !== "approved").length;
  const cleaning = (unit: string) =>
    tasks.find((task) => task.unit === unit && task.type === "Cleaning" && task.due === 0);
  const money = seesMoney(role);
  /** Sales and content don’t work with stays, so they don’t see who is arriving. */
  const staysRole = canOpen(role, "bookings") || canOpen(role, "calendar");
  const recent = bookings
    .filter((one) => isSale(one) && one.created <= 0)
    .sort((a, b) => b.created - a.created)
    .slice(0, 6);
  const byChannel = Object.fromEntries(
    sellingChannels.map((channel) => [
      channel,
      performance(bookings, monthStart(0), 1, (one) => one.channel === channel).revenue,
    ]),
  ) as Partial<Record<Channel, number>>;
  const action = (one: Booking): ReactNode =>
    tab === "Arrivals" ? (
      <Button
        variant="secondary"
        disabled={one.in || one.id !== "approved" || !one.paid}
        title={
          one.id !== "approved"
            ? "Approve the ID first"
            : !one.paid
              ? "Take payment first"
              : undefined
        }
        onClick={() => {
          update(one.ref, { in: true, deposit: "held" }, "Marked as checked in");
          showToast({ message: `${one.guest} is checked in` });
        }}
      >
        {one.in ? "Checked in" : "Check in"}
      </Button>
    ) : tab === "Departures" ? (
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
    ) : (
      <Button
        variant="secondary"
        onClick={() => {
          say(one.guest, {
            from: "team",
            text: "Hi, how is your stay going? Reply here if you need anything.",
            at: "Now",
          });
          showToast({ message: `Message sent to ${one.guest}` });
        }}
      >
        Check on guest
      </Button>
    );
  return (
    <div className="hq-stack">
      <p className="greeting">
        Good morning, {me.split(" ")[0]}
        {staysRole &&
          `. ${plural(today.Arrivals.length, "arrival")}, ${plural(today.Departures.length, "departure")}`}
        {canOpen(role, "bookings") &&
          `, ${missing ? `${plural(missing, "ID")} missing` : "all IDs in"}`}
        .
      </p>
      <div className="kpi-row">
        {money ? (
          <Kpi
            label="Revenue, month to date"
            value={aed(now.revenue)}
            change={revenue}
            spark={daily.map((one) => one.revenue)}
          />
        ) : (
          <Kpi
            label="Arrivals today"
            value={String(today.Arrivals.length)}
            note={`${plural(today["In-house"].length, "stay")} in-house`}
          />
        )}
        <Kpi
          label="Occupancy, month to date"
          value={percent(now.occupancy)}
          change={occupancy}
          spark={daily.map((one) => one.occupancy)}
        />
        {money ? (
          <Kpi
            label="Average nightly rate"
            value={aed(now.adr)}
            change={adr}
            spark={daily.map((one) => one.adr)}
          />
        ) : (
          <Kpi
            label="Departures today"
            value={String(today.Departures.length)}
            note="Checkout by 11:00"
          />
        )}
        <Kpi
          label="Action needed"
          value={String(alerts.length)}
          note="IDs, payments and errors"
          onClick={() => document.getElementById("alerts")?.scrollIntoView({ block: "center" })}
        />
      </div>
      <div className="hq-grid">
        {staysRole && (
          <Card
            className="span-8"
            title="Today"
            action={
              <Tabs
                label="Today’s list"
                tabs={lists}
                value={tab}
                onChange={setTab}
                counts={{
                  Arrivals: today.Arrivals.length,
                  Departures: today.Departures.length,
                  "In-house": today["In-house"].length,
                }}
              />
            }
          >
            {today[tab].length ? (
              <ul className="day-list">
                {today[tab].map((one) => {
                  const clean = cleaning(one.unit);
                  return (
                    <li key={one.ref}>
                      <button type="button" onClick={() => setOpen({ ref: one.ref })}>
                        <strong>{unitById(one.unit).code}</strong>
                        <span>{one.guest}</span>
                      </button>
                      <div>
                        <ChannelBadge channel={one.channel} />
                        <span>
                          {tab === "Arrivals"
                            ? one.arrival
                            : tab === "Departures"
                              ? "11:00"
                              : `Until ${shortDay(endOf(one))}`}
                        </span>
                      </div>
                      <div className="chips">
                        {canOpen(role, "bookings") && (
                          <>
                            <IdChip booking={one} />
                            <PaidChip booking={one} />
                            <RegChip booking={one} />
                          </>
                        )}
                        {clean && tab === "Arrivals" && (
                          <Chip
                            tone={
                              clean.status === "Ready" || clean.status === "Inspected"
                                ? "success"
                                : "warning"
                            }
                            icon="broom"
                          >
                            {clean.status === "Inspected" ? "Ready" : clean.status}
                          </Chip>
                        )}
                      </div>
                      {canOpen(role, "bookings") && role !== "finance" && action(one)}
                    </li>
                  );
                })}
              </ul>
            ) : (
              <Empty title={`No ${tab.toLowerCase()} today. Enjoy the quiet.`} />
            )}
          </Card>
        )}
        <div className={staysRole ? "span-4" : "span-12"} id="alerts">
          <Card title="Needs attention">
            <AlertList />
          </Card>
        </div>
      </div>
      {canOpen(role, "calendar") && (
        <Card
          title="Next two weeks"
          action={
            <Link to="/hq/calendar" className="hq-link">
              Open calendar
            </Link>
          }
        >
          <Timeline from={-1} days={14} width={60} compact />
        </Card>
      )}
      {canOpen(role, "bookings") && (
        <div className="hq-grid">
          <Card
            className={money ? "span-6" : "span-12"}
            title="Recent bookings"
            action={
              <Button variant="secondary" onClick={() => navigate("/hq/bookings")}>
                All bookings
              </Button>
            }
          >
            <ul className="recent-list">
              {recent.map((one) => (
                <li key={one.ref}>
                  <button type="button" onClick={() => setOpen({ ref: one.ref })}>
                    <strong>{one.guest}</strong>
                    <span>
                      {unitById(one.unit).code} · {shortDay(one.start)} – {shortDay(endOf(one))}
                    </span>
                  </button>
                  <ChannelBadge channel={one.channel} />
                  <span className="end">{aed(totalOf(one))}</span>
                  <StageChip booking={one} />
                </li>
              ))}
            </ul>
          </Card>
          {money && (
            <Card className="span-6" title="Revenue by channel, month to date">
              <ChannelShare amounts={byChannel} format={aed} />
              <p className="card-note">
                Room revenue for nights from {shortDay(monthStart(0))} to {fullDay(day(0))}.
              </p>
            </Card>
          )}
        </div>
      )}
    </div>
  );
}
