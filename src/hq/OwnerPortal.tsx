import { useState, type ReactNode } from "react";
import { Button, Icon, type IconName } from "../nest";
import { Link } from "../router";
import {
  aed,
  endOf,
  fromInput,
  fullDay,
  inputDay,
  isSale,
  monthStart,
  owners,
  percent,
  performance,
  plural,
  shortDay,
  statementFor,
  unitById,
  type Booking,
} from "./data";
import { downloadStatement, StatementSheet } from "./Money";
import { useHq } from "./store";
import { Kpi } from "./Today";
import { Card, Chip, Choose, Empty, Input } from "./ui";

const me = owners[1];
const tabs: [string, string, IconName][] = [
  ["", "Overview", "home"],
  ["calendar", "My calendar", "calendar"],
  ["statements", "Statements", "wallet"],
  ["documents", "Documents", "document"],
  ["stay", "Request a stay", "key"],
];
/** Owners never see who a guest is beyond a first name and initial. */
const guestName = ({ guest }: Booking) => `${guest.split(" ")[0]} ${guest.split(" ").at(-1)![0]}.`;

export function OwnerPortal({
  tab,
  topBar,
}: {
  tab: string;
  topBar: (title: string) => ReactNode;
}) {
  const { bookings, expenses, clash, showToast } = useHq();
  const [unit, setUnit] = useState(me.units[0]);
  const [start, setStart] = useState(30);
  const [nights, setNights] = useState(3);
  const [asked, setAsked] = useState<string[]>([]);
  const current = tabs.find(([path]) => path === tab) ?? tabs[0];
  const mine = bookings
    .filter((one) => me.units.includes(one.unit) && one.state === "active" && isSale(one))
    .sort((a, b) => a.start - b.start);
  const now = performance(
    bookings,
    monthStart(0),
    1,
    (one) => me.units.includes(one.unit),
    me.units.length,
  );
  const last = statementFor(bookings, me, 1, expenses);
  const taken = clash(unit, start, nights);
  const upcoming = mine.filter((one) => endOf(one) > 0);
  const stayList = (list: Booking[]) => (
    <ul className="recent-list">
      {list.map((one) => (
        <li key={one.ref}>
          <span>
            <strong>{guestName(one)}</strong>
            <small>{unitById(one.unit).code}</small>
          </span>
          <span>
            {shortDay(one.start)} – {shortDay(endOf(one))}
          </span>
          <span className="end">{aed(one.rate * one.nights)}</span>
        </li>
      ))}
    </ul>
  );
  return (
    <>
      <nav className="hq-sidebar" aria-label="Owner portal">
        <div className="hq-brand">
          <span>
            THE NEST <b>Owners</b>
          </span>
        </div>
        <div className="hq-nav">
          <ul>
            {tabs.map(([path, label, icon]) => (
              <li key={path}>
                <Link
                  to={`/hq${path && `/${path}`}`}
                  aria-current={current[0] === path ? "page" : undefined}
                >
                  <Icon name={icon} />
                  <span>{label}</span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </nav>
      <div className="hq-page">
        {topBar(current[1])}
        <main id="main" tabIndex={-1}>
          <div className="hq-stack">
            {current[0] === "" && (
              <>
                <div className="kpi-row">
                  <Kpi
                    label="Room revenue this month"
                    value={aed(now.revenue)}
                    note="Before fees"
                  />
                  <Kpi
                    label="Occupancy this month"
                    value={percent(now.occupancy)}
                    note={plural(now.nights, "night")}
                  />
                  <Kpi
                    label={`Paid for ${last.month}`}
                    value={aed(last.net)}
                    note="After fees and expenses"
                  />
                  <Kpi label="Next payout" value="[date]" note="Payout day to be confirmed" />
                </div>
                <Card title="Coming up">{stayList(upcoming.slice(0, 6))}</Card>
              </>
            )}
            {current[0] === "calendar" &&
              me.units.map((id) => (
                <Card key={id} title={unitById(id).code}>
                  {stayList(upcoming.filter((one) => one.unit === id))}
                </Card>
              ))}
            {current[0] === "statements" &&
              [1, 2].map((back) => {
                const statement = statementFor(bookings, me, back, expenses);
                return (
                  <Card
                    key={back}
                    title={statement.month}
                    action={
                      <Button variant="secondary" onClick={() => downloadStatement(me, statement)}>
                        <Icon name="download" size={16} />
                        PDF
                      </Button>
                    }
                  >
                    <StatementSheet owner={me} statement={statement} />
                  </Card>
                );
              })}
            {current[0] === "documents" && (
              <Card title="Your documents">
                <ul className="recent-list">
                  {["Management contract", "Title deeds", "DET permits"].map((name) => (
                    <li key={name}>
                      <strong>{name}</strong>
                      <Chip tone="neutral" icon="lock">
                        Not uploaded in this preview
                      </Chip>
                    </li>
                  ))}
                </ul>
              </Card>
            )}
            {current[0] === "stay" && (
              <Card title="Stay in your own home">
                <form
                  onSubmit={(event) => {
                    event.preventDefault();
                    if (taken) return;
                    setAsked([
                      `${unitById(unit).code}, ${fullDay(start)}, ${plural(nights, "night")}`,
                      ...asked,
                    ]);
                    showToast({ message: "Request sent. We’ll confirm it on WhatsApp." });
                  }}
                >
                  <div className="form-grid">
                    <Choose
                      label="Home"
                      value={unit}
                      options={me.units.map((id) => ({ value: id, label: unitById(id).code }))}
                      onChange={setUnit}
                    />
                    <Input label="Arrive">
                      {(id) => (
                        <input
                          id={id}
                          type="date"
                          min={inputDay(1)}
                          value={inputDay(start)}
                          onChange={(event) =>
                            event.target.value && setStart(fromInput(event.target.value))
                          }
                        />
                      )}
                    </Input>
                    <Input label="Nights">
                      {(id) => (
                        <input
                          id={id}
                          type="number"
                          min={1}
                          max={30}
                          value={nights}
                          onChange={(event) => setNights(Math.max(1, Number(event.target.value)))}
                        />
                      )}
                    </Input>
                  </div>
                  <p
                    className={`inline-note ${taken ? "tone-error" : "tone-success"}`}
                    role="status"
                  >
                    <Icon name={taken ? "alert" : "check"} size={16} />
                    {taken
                      ? "A guest is booked on some of those nights."
                      : "Your home is free on those nights."}
                  </p>
                  <Button type="submit" disabled={!!taken}>
                    Send request
                  </Button>
                </form>
                {asked.length > 0 && (
                  <ul className="plain-list">
                    {asked.map((one) => (
                      <li key={one}>
                        {one}{" "}
                        <Chip tone="warning" icon="clock">
                          Waiting for approval
                        </Chip>
                      </li>
                    ))}
                  </ul>
                )}
              </Card>
            )}
            {!upcoming.length && current[0] === "" && <Empty title="No stays coming up." />}
          </div>
        </main>
      </div>
    </>
  );
}
