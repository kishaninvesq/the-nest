import { useEffect, useState, type ReactNode } from "react";
import { Button, Icon, IconButton, type IconName } from "../nest";
import { navigate, previewState } from "../router";
import { BookingTabs } from "./Bookings";
import {
  aed,
  day,
  endOf,
  fullDay,
  monthOf,
  monthStart,
  percent,
  savedReplies,
  shortDay,
  TODAY,
  unitById,
  units,
  weekday,
  isSale,
  type Booking,
  type Task,
} from "./data";
import { lens } from "./glass";
import { AlertList } from "./Hq";
import { NewTask, TaskChecklist, TaskChip } from "./Operations";
import { roleName, SUPER, useRoles } from "./access";
import { alertsFor, useHq } from "./store";
import { monthToDate, useToday } from "./Today";
import { Avatar, ChannelMark, Choose, IdChip, PaidChip, StageChip } from "./ui";

type Tab = "Today" | "Calendar" | "Inbox" | "Tasks" | "More";
const tabs: [Tab, IconName, string][] = [
  ["Today", "home", ""],
  ["Calendar", "calendar", "calendar"],
  ["Inbox", "inbox", "inbox"],
  ["Tasks", "broom", "operations"],
  ["More", "menu", ""],
];

function StayRow({ booking, time }: { booking: Booking; time: string }) {
  const { setOpen, opens } = useHq();
  return (
    <li>
      <button type="button" onClick={() => setOpen({ ref: booking.ref })}>
        <ChannelMark channel={booking.channel} />
        <span>
          <strong>{booking.guest}</strong>
          <small>
            {unitById(booking.unit).code} · {time}
          </small>
          <span className="chips">
            {opens("bookings") && (
              <>
                <IdChip booking={booking} />
                <PaidChip booking={booking} />
              </>
            )}
          </span>
        </span>
        <Icon name="right" size={18} />
      </button>
    </li>
  );
}

function TodayTab() {
  const hq = useHq();
  const { bookings, opens, may, me } = hq;
  const today = useToday();
  const { now } = monthToDate(bookings);
  const tiles: [string, string][] = [
    may("money")
      ? ["Revenue", aed(now.revenue)]
      : ["Departures", String(today.Departures.length)],
    ["Occupancy", percent(now.occupancy)],
    ["Arrivals", String(today.Arrivals.length)],
    ["Action needed", String(alertsFor(hq).length)],
  ];
  return (
    <>
      <h1>Good morning, {me.split(" ")[0]}</h1>
      <p className="app-date">{fullDay(TODAY)}</p>
      <dl className="app-tiles">
        {tiles.map(([label, value]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
      {opens("calendar") || opens("bookings") ? (
        <>
          <h2>Today’s check-ins</h2>
          <ul className="app-list">
            {today.Arrivals.map((one) => (
              <StayRow key={one.ref} booking={one} time={one.arrival} />
            ))}
          </ul>
          <h2>Leaving today</h2>
          <ul className="app-list">
            {today.Departures.map((one) => (
              <StayRow key={one.ref} booking={one} time="By 11:00" />
            ))}
          </ul>
        </>
      ) : null}
      <h2>Needs attention</h2>
      <AlertList />
    </>
  );
}

function CalendarTab() {
  const { bookings, setOpen } = useHq();
  const [from, setFrom] = useState(0);
  const [unit, setUnit] = useState("");
  const live = bookings.filter((one) => one.state === "active");
  const bar = (one: Booking) => `${one.guest.split(" ")[0]}`;
  const first = monthStart(0);
  const length = monthStart(-1) - first;
  return (
    <>
      <div className="app-bar">
        <h1>Calendar</h1>
        <Choose
          hidden
          label="Show"
          value={unit}
          options={[
            { value: "", label: "All studios" },
            ...units.map(({ id, code }) => ({ value: id, label: code })),
          ]}
          onChange={setUnit}
        />
      </div>
      {unit ? (
        <>
          <p className="app-date">{monthOf(0)}</p>
          <div className="app-month">
            {["M", "T", "W", "T", "F", "S", "S"].map((name, index) => (
              <b key={index}>{name}</b>
            ))}
            {Array.from({ length: (day(first).getDay() + 6) % 7 }, (_, index) => (
              <span key={index} />
            ))}
            {Array.from({ length }, (_, index) => {
              const date = first + index;
              const stay = live.find(
                (one) => one.unit === unit && one.start <= date && endOf(one) > date,
              );
              return stay ? (
                <button
                  key={date}
                  type="button"
                  className={`is-${stay.channel}`}
                  aria-label={`${fullDay(date)}, ${stay.guest}`}
                  onClick={() => setOpen({ ref: stay.ref })}
                >
                  {day(date).getDate()}
                </button>
              ) : (
                <span key={date}>{day(date).getDate()}</span>
              );
            })}
          </div>
        </>
      ) : (
        <>
          <div className="app-bar">
            <IconButton icon="left" label="Previous week" onClick={() => setFrom(from - 7)} />
            <p role="status">
              {shortDay(from)} – {shortDay(from + 6)}
            </p>
            <IconButton icon="right" label="Next week" onClick={() => setFrom(from + 7)} />
          </div>
          <div className="app-week" dir="ltr">
            <div className="app-week-head">
              <span />
              {Array.from({ length: 7 }, (_, index) => (
                <span key={index} className={from + index === 0 ? "is-today" : ""}>
                  {weekday(from + index)[0]}
                  <b>{day(from + index).getDate()}</b>
                </span>
              ))}
            </div>
            {units.map(({ id }) => (
              <div key={id} className="app-week-row">
                <strong>{id}</strong>
                <div>
                  {live
                    .filter((one) => one.unit === id && one.start < from + 7 && endOf(one) > from)
                    .map((one) => {
                      const a = Math.max(0, one.start - from + 0.5);
                      const b = Math.min(7, endOf(one) - from + 0.5);
                      return (
                        <button
                          key={one.ref}
                          type="button"
                          className={`is-${one.channel} ${one.conflict ? "is-conflict" : ""}`}
                          style={{
                            left: `${(a / 7) * 100}%`,
                            width: `calc(${((b - a) / 7) * 100}% - 3px)`,
                          }}
                          aria-label={`${one.guest}, ${fullDay(one.start)} to ${fullDay(endOf(one))}`}
                          onClick={() => setOpen({ ref: one.ref })}
                        >
                          {b - a >= 1.5 && bar(one)}
                        </button>
                      );
                    })}
                </div>
              </div>
            ))}
          </div>
        </>
      )}
    </>
  );
}

function InboxTab() {
  const { threads, readThread, say, bookings, setOpen, may, opens } = useHq();
  const replies = may("inbox.reply");
  const [id, setId] = useState("");
  const [text, setText] = useState("");
  const thread = threads.find((one) => one.id === id);
  const booking =
    thread && bookings.find((one) => one.guest === thread.ref && one.state === "active");
  if (!thread)
    return (
      <>
        <h1>Inbox</h1>
        <ul className="app-list">
          {threads.map((one) => (
            <li key={one.id}>
              <button
                type="button"
                onClick={() => {
                  setId(one.id);
                  if (replies) readThread(one.id);
                }}
              >
                <Avatar name={one.ref} />
                <span>
                  <strong>{one.ref}</strong>
                  <small>{one.messages.at(-1)?.text}</small>
                </span>
                {one.unread && (
                  <i className="dot-new">
                    <span className="sr-only">Unread</span>
                  </i>
                )}
              </button>
            </li>
          ))}
        </ul>
      </>
    );
  return (
    <div className="app-thread">
      <div className="app-bar">
        <IconButton icon="left" label="Back to the inbox" onClick={() => setId("")} />
        <h1>{thread.ref}</h1>
        {booking && opens("bookings") && (
          <button type="button" className="hq-link" onClick={() => setOpen({ ref: booking.ref })}>
            {unitById(booking.unit).code}
          </button>
        )}
      </div>
      <div className="thread" role="log">
        {thread.messages.map(({ from, text, at }, index) => (
          <p key={index} className={`bubble is-${from}`}>
            {text}
            <small>{at}</small>
          </p>
        ))}
      </div>
      {replies && (
        <>
          <div className="app-replies" role="group" aria-label="Saved replies">
            {savedReplies.map(([name, body]) => (
              <button key={name} type="button" onClick={() => setText(body)}>
                {name}
              </button>
            ))}
          </div>
          <form
            className="composer"
            onSubmit={(event) => {
              event.preventDefault();
              if (!text.trim()) return;
              say(thread.ref, { from: "team", text: text.trim(), at: "Now" });
              setText("");
            }}
          >
            <label className="sr-only" htmlFor="app-text">
              Reply to {thread.ref}
            </label>
            <textarea
              id="app-text"
              placeholder="Write a reply"
              value={text}
              onChange={(event) => setText(event.target.value)}
            />
            <Button type="submit" variant="dark">
              Send
            </Button>
          </form>
        </>
      )}
    </div>
  );
}

function TasksTab() {
  const { tasks, updateTask, showToast, may, me } = useHq();
  // Whoever hands out the work sees all of it. Everyone else sees their own.
  const own = !may("operations.assign");
  const [id, setId] = useState("");
  const [reporting, setReporting] = useState(false);
  const mine = tasks.filter((one) => one.due === 0 && (!own || one.who === me));
  const task: Task | undefined = tasks.find((one) => one.id === id);
  if (!task)
    return (
      <>
        <h1>{own ? "My tasks today" : "Tasks today"}</h1>
        <ul className="app-list">
          {mine.map((one) => (
            <li key={one.id}>
              <button type="button" onClick={() => setId(one.id)}>
                <span>
                  <strong>{unitById(one.unit).code}</strong>
                  <small>
                    {one.title} · {one.window}
                    {!own && ` · ${one.who}`}
                  </small>
                  <span className="chips">
                    <TaskChip task={one} />
                  </span>
                </span>
                <Icon name="right" size={18} />
              </button>
            </li>
          ))}
        </ul>
      </>
    );
  const finished = task.status === "Ready" || task.status === "Done";
  return (
    <>
      <div className="app-bar">
        <IconButton icon="left" label="Back to tasks" onClick={() => setId("")} />
        <h1>{unitById(task.unit).code}</h1>
        <TaskChip task={task} />
      </div>
      <p className="app-date">
        {task.title} · {task.window}
      </p>
      {task.note && <p className="inline-note">{task.note}</p>}
      <TaskChecklist task={task} large />
      {may("operations.add") && (
        <Button variant="secondary" onClick={() => setReporting(true)}>
          <Icon name="alert" size={16} />
          Report an issue
        </Button>
      )}
      {may("operations.update") && (
        <div className="app-action">
          <Button
            disabled={finished}
            onClick={() => {
              updateTask(task.id, { status: task.type === "Cleaning" ? "Ready" : "Done" });
              showToast({
                message: `${unitById(task.unit).code} is ${task.type === "Cleaning" ? "ready" : "done"}`,
              });
              setId("");
            }}
          >
            {finished ? "All done" : task.type === "Cleaning" ? "Mark ready" : "Mark done"}
          </Button>
        </div>
      )}
      {reporting && <NewTask onClose={() => setReporting(false)} />}
    </>
  );
}

function MoreTab({
  offline,
  setOffline,
}: {
  offline: boolean;
  setOffline: (offline: boolean) => void;
}) {
  const { role, setRole, me, theme, setTheme } = useHq();
  const { roles } = useRoles();
  const samples = [
    ["New booking", "Studio 712, 28 Dec, 4 nights"],
    ["ID uploaded", "Chloe Martin, arriving tomorrow"],
    ["Arriving in 1 hour", "Priya Nair, Studio 311"],
    ["Sync error", "Booking.com needs a retry"],
    ["New task", "Turnover clean, Studio 416"],
  ];
  return (
    <>
      <h1>More</h1>
      <p className="app-date">
        {me}, {roleName(role)}
      </p>
      {role === SUPER && (
        <Choose
          label="View as"
          value={role}
          options={roles.map(({ id, name }) => ({ value: id, label: name }))}
          onChange={setRole}
        />
      )}
      <div className="app-buttons">
        {role !== SUPER && <Button onClick={() => setRole(SUPER)}>Back to super admin</Button>}
        <Button variant="secondary" onClick={() => setTheme(theme === "dark" ? "light" : "dark")}>
          {theme === "dark" ? "Light theme" : "Dark theme"}
        </Button>
        <Button variant="secondary" aria-pressed={offline} onClick={() => setOffline(!offline)}>
          {offline ? "Go back online" : "Preview offline"}
        </Button>
        <Button
          variant="secondary"
          onClick={() => {
            setRole(SUPER);
            navigate("/hq/sign-in");
          }}
        >
          Sign out
        </Button>
      </div>
      <h2>Notifications</h2>
      <ul className="app-pushes">
        {samples.map(([title, body]) => (
          <li key={title}>
            <b aria-hidden="true">N</b>
            <p>
              <strong>{title}</strong>
              {body}
            </p>
            <small>now</small>
          </li>
        ))}
      </ul>
    </>
  );
}

function Sheet({ booking }: { booking: Booking }) {
  const { open, setOpen, update, showToast, opens, may } = useHq();
  const full = isSale(booking) && opens("bookings");
  const [writes, moves] = [may("inbox.reply"), may("bookings.edit")];
  const close = () => setOpen(null);
  useEffect(() => {
    const keys = (event: KeyboardEvent) => event.key === "Escape" && close();
    window.addEventListener("keydown", keys);
    return () => window.removeEventListener("keydown", keys);
  }, []);
  const ready = booking.start === 0 && !booking.in && booking.id === "approved" && booking.paid;
  return (
    <>
      <button
        type="button"
        className="sheet-shade"
        aria-label="Close"
        tabIndex={-1}
        onClick={close}
      />
      <section className="sheet" role="dialog" aria-modal="true" aria-label={booking.guest}>
        <header>
          <h2>{booking.guest}</h2>
          {full && <StageChip booking={booking} />}
          <IconButton icon="close" label="Close" autoFocus onClick={close} />
        </header>
        <div>
          {full ? (
            <BookingTabs key={`${booking.ref}-${open?.tab}`} booking={booking} start={open?.tab} />
          ) : (
            <p>
              {unitById(booking.unit).code}, {fullDay(booking.start)} to {fullDay(endOf(booking))}
            </p>
          )}
        </div>
        {full && (writes || moves) && (
          <footer>
            {writes && (
              <Button
                variant="secondary"
                onClick={() => setOpen({ ref: booking.ref, tab: "Messages" })}
              >
                Message
              </Button>
            )}
            {moves && (
              <Button
                variant="dark"
                disabled={!ready}
                onClick={() => {
                  update(booking.ref, { in: true, deposit: "held" }, "Marked as checked in");
                  showToast({ message: `${booking.guest} is checked in` });
                  close();
                }}
              >
                {booking.in ? "Checked in" : "Mark checked in"}
              </Button>
            )}
          </footer>
        )}
      </section>
    </>
  );
}

export function MobileApp({ framed = false }: { framed?: boolean }) {
  const { role, me, threads, open, booking: find, opens } = useHq();
  const allowed = tabs.filter(([name, , path]) => name === "Today" || name === "More" || opens(path));
  const asked = tabs.find(([name]) => name.toLowerCase() === previewState())?.[0];
  const [tab, setTab] = useState<Tab>(asked ?? (opens("operations") && !opens("bookings") ? "Tasks" : "Today"));
  const [offline, setOffline] = useState(false);
  const current = allowed.some(([name]) => name === tab) ? tab : "Today";
  const booking = open && find(open.ref);
  const unread = threads.filter((one) => one.unread).length;
  const views: Record<Tab, ReactNode> = {
    Today: <TodayTab />,
    Calendar: <CalendarTab />,
    Inbox: <InboxTab />,
    Tasks: <TasksTab key={role} />,
    More: <MoreTab offline={offline} setOffline={setOffline} />,
  };
  const app = (
    <div className="app">
      <header className="app-head">
        <span>THE NEST</span>
        <button type="button" onClick={() => setTab("More")}>
          <Avatar name={me} />
          <span className="sr-only">Your account</span>
        </button>
      </header>
      {offline && (
        <p className="app-offline" role="status">
          You’re offline. Changes are kept and sync when you’re back.
        </p>
      )}
      <main id="main" tabIndex={-1} key={current}>
        {views[current]}
      </main>
      <nav aria-label="Nest HQ" className="hq-tabbar glass" ref={lens}>
        <ul>
          {allowed.map(([name, icon]) => (
            <li key={name}>
              <button type="button" aria-current={current === name ? "page" : undefined} onClick={() => setTab(name)}>
                <span className="tab-icon">
                  <Icon name={icon} size={22} />
                  {name === "Inbox" && unread > 0 && (
                    <span className="count">
                      {unread}
                      <span className="sr-only"> unread</span>
                    </span>
                  )}
                </span>
                {name}
              </button>
            </li>
          ))}
        </ul>
      </nav>
      {booking && <Sheet booking={booking} />}
    </div>
  );
  return framed ? (
    <div className="app-stage">
      <div className="app-frame">{app}</div>
      <Button variant="secondary" onClick={() => navigate("/hq")}>
        Back to desktop
      </Button>
    </div>
  ) : (
    app
  );
}
