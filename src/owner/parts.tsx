import { aed, channels, day, endOf, monthOf, monthStart, performance, plural, shortDay, statementFor, unitById, weekday, type Booking, type Review } from "../hq/data";
import { photoSrc, stepsDone, type Listing } from "../hq/flow";
import { privateGuest } from "../hq/flowUi";
import { useHq } from "../hq/store";
import { ChannelBadge, ChannelMark, Chip } from "../hq/ui";
import { Icon } from "../nest";
import { Link } from "../router";
import { feeOf, netByHome, nextPayout, ownerMonth, useOwner } from "./context";
import { itemsFor, monthName, nightsOf, sameStay, tonightAt, type CalItem, type Tonight as TonightAt } from "./nights";

/*
 * Pieces the owner screens share. A lit window is a booked night everywhere: on the street, in the
 * calendar, in a row of stays and in the menu.
 */

/** The owner's homes, with their nights, who has them tonight and how far a draft has come. */
export function useHomes() {
  const { listings, state, me } = useOwner();
  const { bookings } = useHq();
  return listings.map((listing) => {
    const items = itemsFor(listing, bookings, state.blocks);
    return { listing, items, tonight: tonightAt(listing, items, me.mode), done: stepsDone(listing, me.mode) };
  });
}
/** Good morning, afternoon or evening, by the clock in Dubai. */
export const greeting = () => {
  const hour = Number(new Date().toLocaleString("en-GB", { hour: "2-digit", hour12: false, timeZone: "Asia/Dubai" }));
  return `Good ${hour < 12 ? "morning" : hour < 18 ? "afternoon" : "evening"}`;
};
export const Tonight = () => (
  <p className="street-date">{day(0).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" })} in Dubai</p>
);
/** What's done and what's still to do, as ruled rows. */
export const Steps = ({ rows }: { rows: { label: string; done?: boolean; to?: string }[] }) => (
  <ol className="steps">
    {rows.map(({ label, done, to }, index) => (
      <li key={label} className={done ? "is-done" : ""}>
        <span aria-hidden="true">{done ? <Icon name="check" size={14} /> : index + 1}</span>
        {to ? <Link to={to}>{label}</Link> : label}
        {done !== undefined && <span className="sr-only">{done ? ", done" : ", to do"}</span>}
      </li>
    ))}
  </ol>
);
export const homeTitle = (listing?: Listing) => listing?.content.title || "Untitled draft";

/** One home tonight as one small window: lit, yours, closed or dark. */
export const Light = ({ kind }: { kind: TonightAt["kind"] }) => <i className={`light is-${kind}`} aria-hidden="true" />;

/** A stay as one lit window with a pane for each night. */
export const Panes = ({ nights }: { nights: number }) => (
  <span className="panes" aria-hidden="true">
    {Array.from({ length: Math.min(nights, 14) }, (_, index) => (
      <i key={index} />
    ))}
  </span>
);

export const Rating = ({ stars }: { stars: number }) => (
  <span className="rating" role="img" aria-label={`${stars} out of 5 stars`}>
    {"★".repeat(stars)}
    <span>{"★".repeat(5 - stars)}</span>
  </span>
);
/** Guests' own words, newest first. */
export function Says({ rows, home }: { rows: Review[]; home?: (unit: string) => string }) {
  return (
    <ul className="says">
      {rows.map((one) => (
        <li key={one.id}>
          <Rating stars={one.stars} />
          <blockquote>“{one.text}”</blockquote>
          <p>
            <strong>{one.guest.split(" ")[0]}</strong>
            {home && `, ${home(one.unit)}`} <small>{shortDay(one.on)}</small>
          </p>
          {!home && one.reply && <p className="says-reply">Our reply: {one.reply}</p>}
        </li>
      ))}
    </ul>
  );
}
export const averageOf = (rows: Review[]) => rows.reduce((sum, { stars }) => sum + stars, 0) / Math.max(1, rows.length);

/** The next two weeks of a home in one row of windows. */
export function Fortnight({ items }: { items: CalItem[] }) {
  const nights = nightsOf(items, 0, 14);
  const booked = nights.filter(({ kind }) => kind === "guest").length;
  return (
    <span className="fortnight" role="img" aria-label={`${booked} of the next 14 nights are booked`}>
      {nights.map((night, index) => (
        <span key={night.on}>
          <i className={`pane is-${night.kind} ${sameStay(night, nights[index + 1]) ? "joins-next" : ""} ${sameStay(night, nights[index - 1]) ? "joins-last" : ""}`} />
        </span>
      ))}
    </span>
  );
}

/** Stays as ruled rows, a day stamp first. "full" adds the photo, the channel's name and the state. */
export function Stays({
  rows,
  onOpen,
  selected,
  full = false,
  stage,
  oneHome,
}: {
  rows: Booking[];
  onOpen: (one: Booking) => void;
  selected?: string;
  full?: boolean;
  stage?: (one: Booking) => string;
  /** Every stay is in the same home, so the row says when it ends in place of the home's name. */
  oneHome?: boolean;
}) {
  const { state, unitIds } = useOwner();
  const ends = !full && (oneHome || unitIds.length === 1);
  return (
    <ul className={`stays ${full ? "is-full" : ""}`}>
      {rows.map((one, index) => {
        const listing = state.listings.find(({ unitId }) => unitId === one.unit);
        const title = listing?.content.title ?? unitById(one.unit).name;
        const cover = listing?.content.photos[0];
        const net = one.state === "active" ? feeOf(one).net : 0;
        const note = stage?.(one);
        return (
          <li key={one.ref}>
            <button type="button" className={selected === one.ref ? "is-open" : ""} onClick={() => onOpen(one)}>
              <span className={`stay-day ${rows[index - 1]?.start === one.start ? "is-repeat" : ""}`}>
                <b>{day(one.start).getDate()}</b>
                <small>{one.start === 0 ? "Today" : weekday(one.start)}</small>
              </span>
              {full && <span className="stay-photo">{cover && <img src={photoSrc(cover.src)} alt="" loading="lazy" />}</span>}
              <span className="stay-who">
                <strong>
                  {privateGuest(one.guest)}
                  {note && <Chip tone={note === "Staying now" ? "gold" : "neutral"} icon={note === "Staying now" ? "key" : "close"}>{note}</Chip>}
                </strong>
                <small>{ends ? `until ${weekday(endOf(one))} ${shortDay(endOf(one))}` : title}</small>
              </span>
              <span className="stay-panes">
                <Panes nights={one.nights} />
                <small>
                  {plural(one.nights, "night")}
                  {full && `, to ${weekday(endOf(one))} ${day(endOf(one)).getDate()}`}
                </small>
              </span>
              {full ? <ChannelBadge channel={one.channel} /> : <ChannelMark channel={one.channel} />}
              <span className="sr-only">{full ? "" : channels[one.channel].label}</span>
              <strong className="stay-net">{aed(net)}</strong>
            </button>
          </li>
        );
      })}
    </ul>
  );
}

/* ───────────── What the owner keeps: every AED 100 as a hundred slats ───────────── */
/** Whole dirhams that always add up to 100: the largest leftovers are rounded up. */
export function outOfHundred(amounts: number[]) {
  const total = amounts.reduce((sum, one) => sum + one, 0) || 1;
  const exact = amounts.map((one) => (one / total) * 100);
  const whole = exact.map(Math.floor);
  const left = 100 - whole.reduce((sum, one) => sum + one, 0);
  [...exact.keys()]
    .sort((a, b) => (exact[b] % 1) - (exact[a] % 1))
    .slice(0, left)
    .forEach((index) => whole[index]++);
  return whole;
}
type Money = Pick<ReturnType<typeof statementFor>, "revenue" | "channelFees" | "paymentFees" | "managementFee" | "expenseTotal" | "net">;
export function Hundred({ statement, name }: { statement: Money; name: string }) {
  const all = [
    { key: "you", label: "You", amount: statement.net },
    { key: "nest", label: "The Nest’s fee", amount: statement.managementFee },
    { key: "sites", label: "Airbnb and Booking.com", amount: statement.channelFees },
    { key: "work", label: "Repairs and cleaning", amount: statement.expenseTotal },
    { key: "cards", label: "Card payments", amount: statement.paymentFees },
  ].filter(({ amount }) => amount > 0);
  const slats = outOfHundred(all.map(({ amount }) => amount));
  if (!statement.revenue) return null;
  return (
    <section className="home-part hundred" aria-labelledby="hundred-title">
      <header>
        <h2 id="hundred-title">
          You keep AED {slats[0]} of every AED 100 guests pay
        </h2>
      </header>
      <p className="home-note">
        {name}: guests paid {aed(statement.revenue)} for their nights.
      </p>
      <div className="slats" aria-hidden="true">
        {all.map(({ key }, index) => (
          <span key={key} className={`is-${key}`} style={{ flexGrow: slats[index] }}>
            {Array.from({ length: slats[index] }, (_, slat) => (
              <i key={slat} />
            ))}
          </span>
        ))}
      </div>
      <dl>
        {all.map(({ key, label, amount }, index) => (
          <div key={key} className={`is-${key}`}>
            <dt>{label}</dt>
            <dd>
              <strong>{slats[index] || "<1"}</strong>
              <span>{aed(amount)}</span>
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

/* ───────────── The next payout, as the cheque a landlord would know ───────────── */
const ones = ["", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve", "thirteen", "fourteen", "fifteen", "sixteen", "seventeen", "eighteen", "nineteen"];
const tens = ["", "", "twenty", "thirty", "forty", "fifty", "sixty", "seventy", "eighty", "ninety"];
/** 12765 → "twelve thousand seven hundred and sixty-five". */
export function inWords(value: number): string {
  if (value < 20) return ones[value];
  if (value < 100) return tens[Math.floor(value / 10)] + (value % 10 ? `-${ones[value % 10]}` : "");
  if (value < 1000) return `${ones[Math.floor(value / 100)]} hundred${value % 100 ? ` and ${inWords(value % 100)}` : ""}`;
  const rest = value % 1000;
  return `${inWords(Math.floor(value / 1000))} thousand${rest ? `${rest < 100 ? " and" : ""} ${inWords(rest)}` : ""}`;
}
export function Payout({ onOpen }: { onOpen?: () => void }) {
  const { me, legacy } = useOwner();
  const { bookings, expenses } = useHq();
  const due = ownerMonth(bookings, legacy, 1, expenses);
  const { payout } = me.app;
  const ready = !payout.later && !!payout.iban;
  const words = inWords(Math.max(0, Math.round(due.net)));
  const steps: [string, boolean][] = [
    [`${due.month.split(" ")[0]} closed`, true],
    ["Statement approved", true],
    [`In your bank by ${nextPayout.date.replace(/ \d{4}$/, "")}`, false],
  ];
  return (
    <section className="home-part payout" aria-labelledby="payout-title">
      <header>
        <h2 id="payout-title">Next payout</h2>
        {onOpen && (
          <button type="button" className="hq-link" onClick={onOpen}>
            See the statement
          </button>
        )}
      </header>
      <div className="cheque">
        <p className="cheque-top">
          <span>THE NEST</span>
          <span>{nextPayout.date}</span>
        </p>
        <p className="cheque-name">
          <small>Pay to</small> {payout.holder || me.name}
        </p>
        <p className="cheque-words">{words ? `${words[0].toUpperCase()}${words.slice(1)} dirhams` : "Nothing due"}</p>
        <p className="cheque-sum">{aed(due.net)}</p>
        <p className="cheque-foot">
          {due.month} · {ready ? `${payout.bank}, account ending ${payout.iban.slice(-4)}` : "No bank account added yet"}
        </p>
      </div>
      <ol className="payout-steps">
        {steps.map(([label, done]) => (
          <li key={label} className={done ? "is-done" : ""}>
            <span aria-hidden="true">{done && <Icon name="check" size={12} />}</span>
            {label}
            <span className="sr-only">{done ? ", done" : ", to come"}</span>
          </li>
        ))}
      </ol>
    </section>
  );
}

/* ───────────── Six months, home by home ───────────── */
export function useMonths() {
  const { legacy, unitIds, state } = useOwner();
  const { bookings, expenses } = useHq();
  const names = unitIds.map((id) => state.listings.find(({ unitId }) => unitId === id)?.content.title ?? unitById(id).name);
  const sold = (unit: string, from: number, to: number) => performance(bookings, from, to, (one) => one.unit === unit, 1).revenue;
  const rows = [5, 4, 3, 2, 1, 0].map((back) => ({
    ...ownerMonth(bookings, legacy, back, expenses),
    label: monthName(monthStart(back)).slice(0, 3),
    title: monthOf(monthStart(back)),
    parts: netByHome(bookings, legacy, back, expenses),
    // Nights after tonight are booked but not stayed yet.
    ahead: back ? undefined : unitIds.map((id) => sold(id, 1, monthStart(-1)) / (sold(id, monthStart(0), monthStart(-1)) || 1)),
  }));
  return { names, rows };
}
