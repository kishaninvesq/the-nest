import { useState, type ReactNode } from "react";
import { ChartCard, MonthColumns } from "../hq/charts";
import { aed, monthStart, percent, performance, plural, shortDay, statementFor, unitById, weekday } from "../hq/data";
import { firstName, listingGaps, permitDays, stepsDone, wizardSteps, type Listing } from "../hq/flow";
import { useHq } from "../hq/store";
import { Avatar, type Tone } from "../hq/ui";
import { Button, Icon, photo } from "../nest";
import { Link, navigate } from "../router";
import { upcomingSales, useOwner } from "./context";
import { monthName, type CalItem } from "./nights";
import { averageOf, greeting, Hundred, Payout, Rating, Stays, Steps, Tonight, useHomes, useMonths } from "./parts";
import { care, ownerTeam } from "./sample";
import { Picked, StatementPanel, StayDialogs } from "./Screens";
import Street, { Evening, Plot } from "./Street";
import { stepForField } from "./Wizard";

/** The owner's front page: their homes tonight, what they keep, who's coming and who's looking after it. */
export default function Home() {
  const { me, listings, unitIds, legacy, act } = useOwner();
  const { bookings, expenses } = useHq();
  const [back, setBack] = useState(0);
  const [picked, setPicked] = useState<CalItem | null>(null);
  const [plan, setPlan] = useState<{ listing: Listing; on: number } | null>(null);
  const [sheet, setSheet] = useState<number | null>(null);
  const todo = useTodo();
  const homes = useHomes();
  if (!listings.length) return <Welcome />;

  const sells = unitIds.length > 0;
  const month = statementFor(bookings, legacy, back, expenses);
  const from = monthStart(back);
  const to = monthStart(back - 1);
  const name = monthName(from);
  const share = performance(bookings, from, to, (one) => unitIds.includes(one.unit), Math.max(1, unitIds.length));
  const tonight = homes.map((one) => one.tonight.long).filter(Boolean);
  const upcoming = upcomingSales(bookings, unitIds);
  return (
    <div className="home">
      <Street
        homes={homes}
        back={back}
        onBack={setBack}
        onNight={(listing, night) => {
          if (night.item) setPicked(night.item);
          else if (night.on >= 0) act(() => setPlan({ listing, on: night.on }));
        }}
      >
        <Tonight />
        <h1>
          {greeting()}, <strong>{firstName(me.name)}</strong>
        </h1>
        <p className="street-tonight">
          {tonight.slice(0, 3).join(" ")}
          {tonight.length > 3 && ` ${plural(tonight.length - 3, "more home")} below.`}
        </p>
        {sells && (
          <p className="street-money">
            <strong>{aed(month.net)}</strong>
            <span>
              {back < 0
                ? `already booked for ${name}, after fees`
                : `your share of ${name}, after fees${month.expenseTotal ? " and repairs" : ""}`}
              <br />
              {share.nights} of {plural(unitIds.length * (to - from), "night")} booked, {percent(share.occupancy)}
            </span>
          </p>
        )}
      </Street>

      {todo.length > 0 && (
        <section className="needs" aria-labelledby="needs-title">
          <h2 id="needs-title">
            Needs you <span className="count">{todo.length}</span>
          </h2>
          <ul>
            {todo.map(({ tone, title, text, to, action }) => (
              <li key={to} className={`tone-${tone}`}>
                <Icon name={tone === "info" ? "edit" : "alert"} size={18} />
                <p>
                  <strong>{title}</strong> {text}
                </p>
                <Button variant="secondary" onClick={() => navigate(to)}>
                  {action}
                </Button>
              </li>
            ))}
          </ul>
        </section>
      )}

      {sells && (
        <>
          <div className="home-pair">
            <Hundred statement={month} name={name} />
            <Payout onOpen={() => setSheet(1)} />
          </div>
          <div className="home-pair">
            <section className="home-part" aria-labelledby="next-title">
              <header>
                <h2 id="next-title">Next at your door</h2>
                <Link className="hq-link" to="/owner/bookings">
                  All bookings
                </Link>
              </header>
              {upcoming.length ? (
                <Stays rows={upcoming.slice(0, 6)} onOpen={(one) => setPicked({ ref: one.ref, start: one.start, nights: one.nights, kind: one.channel, label: "", booking: one })} />
              ) : (
                <p className="home-quiet">No stays booked yet. New bookings show here as soon as they come in.</p>
              )}
            </section>
            <SixMonths onPick={setSheet} />
          </div>
          <CareLine />
        </>
      )}
      <Voices />

      {picked && <Picked item={picked} onClose={() => setPicked(null)} />}
      {plan && <StayDialogs listing={plan.listing} open="owner" start={plan.on} onClose={() => setPlan(null)} />}
      {sheet !== null && <StatementPanel back={sheet} onClose={() => setSheet(null)} />}
    </div>
  );
}

type Todo = { tone: Tone; title: string; text: string; to: string; action: string };
/** Only what the owner can do something about, the most urgent first. */
function useTodo() {
  const { me, listings } = useOwner();
  const list: Todo[] = [];
  for (const one of listings) {
    const title = one.content.title || "Your new listing";
    const days = permitDays(one.content);
    if ((one.status === "Live" || one.status === "Blocked" || one.status === "Paused") && days !== null && days <= 60)
      list.push({
        tone: days < 30 ? "error" : "warning",
        title: days < 0 ? `${title} is off sale.` : `The permit for ${title} ends in ${plural(days, "day")}.`,
        text: days < 0 ? `Its permit ran out on ${shortDay(days)}. Send us the new one and it goes back on sale.` : `Send us the renewed one before ${shortDay(days)} to stay on sale.`,
        to: `/owner/properties/${one.id}/documents`,
        action: "Upload permit",
      });
    if (one.status === "Changes requested" || one.pending?.state === "Changes requested")
      list.push({
        tone: "warning",
        title: `${title} needs a few changes.`,
        text: one.comments[0]?.text ?? "Open it to see what we asked for.",
        to: one.pending ? `/owner/properties/${one.id}/listing` : `/owner/properties/${one.id}/edit/${stepForField(one.comments[0]?.field ?? "")}`,
        action: "Fix it",
      });
    if (one.status === "Draft") {
      const gaps = listingGaps(one.content, me.mode);
      const next = wizardSteps.find(([key]) => gaps[key].length) ?? wizardSteps[8];
      list.push({
        tone: "info",
        title: `Finish ${one.content.title || "your new listing"}.`,
        text: `${stepsDone(one, me.mode)} of 9 steps done. Next: ${next[1].toLowerCase()}.`,
        to: `/owner/properties/${one.id}/edit/${next[0]}`,
        action: "Continue",
      });
    }
  }
  if (me.app.payout.later || !me.app.payout.iban)
    list.push({ tone: "warning", title: "We can’t pay you yet.", text: "Add the account your payouts should go to.", to: "/owner/earnings", action: "Add bank details" });
  const order: Tone[] = ["error", "warning", "info"];
  return list.sort((a, b) => order.indexOf(a.tone) - order.indexOf(b.tone));
}

/* ───────────── Six months, home by home ───────────── */
function SixMonths({ onPick }: { onPick: (back: number) => void }) {
  const { names, rows } = useMonths();
  const best = rows.reduce((top, one) => (one.net > top.net ? one : top));
  return (
    <ChartCard
      plain
      title={best.back ? `${monthName(monthStart(best.back))} was your best month` : `${monthName(0)} is your best month yet`}
      note={`${aed(best.net)} after fees. July to September are sample estimates.`}
      table={{
        head: ["Month", ...(names.length > 1 ? names : []), "Net to you"],
        rows: rows.map((one) => [one.title, ...(names.length > 1 ? one.parts.map(aed) : []), aed(one.net)]),
      }}
    >
      <MonthColumns names={names} rows={rows} format={aed} action="Open the statement" onPick={(index) => onPick(rows[index].back)} />
    </ChartCard>
  );
}

/* ───────────── What the team has done, and what's next ───────────── */
function CareLine() {
  const { unitIds, state } = useOwner();
  const mine = care.filter(({ unit }) => unitIds.includes(unit)).sort((a, b) => a.on - b.on);
  const done = mine.filter(({ on }) => on < 0).slice(-3);
  const list = [...done, ...mine.filter(({ on }) => on >= 0)].slice(0, 6);
  if (!list.length) return null;
  const title = (unit: string) => state.listings.find(({ unitId }) => unitId === unit)?.content.title ?? unitById(unit).name;
  return (
    <section className="care" aria-labelledby="care-title">
      <div className="care-in">
        <header>
          <h2 id="care-title">Looking after your {unitIds.length > 1 ? "homes" : "home"}</h2>
          <div className="care-team">
            <span aria-hidden="true">
              {ownerTeam.map(({ name }) => (
                <Avatar key={name} name={name} size={32} />
              ))}
            </span>
            <p>{ownerTeam.map(({ name }) => name.split(" ")[0]).join(", ").replace(/, (?=[^,]*$)/, " and ")} look after you</p>
            <Button variant="secondary" onClick={() => navigate("/owner/messages")}>
              <Icon name="chat" size={16} />
              Message them
            </Button>
          </div>
        </header>
        <ol className="care-line">
          {list.map((one) => (
            <li key={`${one.unit}${one.on}${one.what}`} className={one.on < 0 ? "is-done" : one.on === 0 ? "is-now" : ""}>
              <p className="care-when">
                {one.on === 0 ? "Today" : `${weekday(one.on)} ${shortDay(one.on)}`}
                {one.time && <span>, {one.time}</span>}
              </p>
              <i aria-hidden="true">
                <Icon name={one.icon} size={16} />
              </i>
              {one.photo && <img src={photo(one.photo)} alt="" loading="lazy" />}
              <h3>{one.what}</h3>
              <p>{one.detail}</p>
              <small>
                {one.who} · {title(one.unit)}
              </small>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

/* ───────────── The latest guest review and the latest word from the team ───────────── */
function Voices() {
  const { me, unitIds, state } = useOwner();
  const { reviews } = useHq();
  const mine = reviews.filter(({ unit }) => unitIds.includes(unit)).sort((a, b) => b.stars - a.stars || b.on - a.on);
  const quote = mine[0];
  const note = state.messages.filter((one) => one.ownerId === me.id && one.from === "team").at(-1);
  if (!quote && !note) return null;
  const listing = state.listings.find(({ unitId }) => unitId === quote?.unit);
  let words: ReactNode = null;
  if (quote)
    words = (
      <figure className="quote">
        <blockquote>{quote.text}</blockquote>
        <figcaption>
          <Rating stars={quote.stars} />
          {quote.guest.split(" ")[0]}, after a stay at{" "}
          <Link to={`/owner/properties/${listing?.id}/reviews`}>{listing?.content.title ?? unitById(quote.unit).name}</Link>
          <small>
            {averageOf(mine).toFixed(1)} from {plural(mine.length, "guest review")}
          </small>
        </figcaption>
      </figure>
    );
  return (
    <div className="home-pair voices">
      {words}
      {note && (
        <section className="home-part latest" aria-labelledby="latest-title">
          <header>
            <h2 id="latest-title">Latest from the team</h2>
            <Link className="hq-link" to="/owner/messages">
              All messages
            </Link>
          </header>
          <div className={`latest-note ${note.seen ? "" : "is-new"}`}>
            <Avatar name={note.who} size={40} />
            <div>
              <p>
                <strong>{note.who}</strong> <small>{note.when}</small>
              </p>
              <p>{note.text}</p>
              <Link className="hq-link" to="/owner/messages">
                Reply
              </Link>
            </div>
          </div>
        </section>
      )}
    </div>
  );
}

/** Before the first home: the street is there, and so is the plot. */
function Welcome() {
  const { me } = useOwner();
  const onHold = me.status === "Suspended";
  return (
    <div className="home">
      <Evening
        className="is-quiet"
        count={1}
        words={
          <>
            <Tonight />
            <h1>
              {onHold ? "Hello" : "You’re in"}, <strong>{firstName(me.name)}</strong>
            </h1>
            <p className="street-tonight">
              {onHold
                ? `Your account is on hold. ${me.decision?.message ?? "We’ll be in touch soon."}`
                : "There’s a plot here for your first home. Adding it takes about 20 minutes, and you can stop at any step."}
            </p>
            <Button onClick={() => navigate(onHold ? "/owner/messages" : "/owner/properties/new")}>
              <Icon name={onHold ? "chat" : "plus"} size={16} />
              {onHold ? "Message the team" : "Add a property"}
            </Button>
          </>
        }
      >
        <Plot />
      </Evening>
      {!onHold && (
        <div className="home-pair">
          <section className="home-part" aria-labelledby="start-title">
            <header>
              <h2 id="start-title">To get started</h2>
            </header>
            <Steps
              rows={[
                { label: "Add a property", done: false, to: "/owner/properties/new" },
                { label: "Add payout details", done: !me.app.payout.later && !!me.app.payout.iban, to: "/owner/earnings" },
                { label: "Download your agreement", done: false, to: "/owner/documents" },
              ]}
            />
          </section>
        </div>
      )}
    </div>
  );
}
