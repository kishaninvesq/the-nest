import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { MonthColumns } from "../hq/charts";
import {
  aed,
  channels,
  day,
  endOf,
  fullDay,
  TODAY,
  isSale,
  monthOf,
  monthStart,
  percent,
  plural,
  shortDay,
  statementFor,
  terms,
  unitById,
  weekday,
  type Booking,
} from "../hq/data";
import {
  flow,
  listingById,
  maskIban,
  permitDays,
  photoSrc,
  useFlow,
  type Listing,
  type ListingContent,
} from "../hq/flow";
import { ListingPill, ListingPreview, privateGuest } from "../hq/flowUi";
import { downloadStatement, StatementSheet } from "../hq/Money";
import { useHq } from "../hq/store";
import { Avatar, ChannelMark, Chip, Choose, Drawer, Empty, Facts, FormPanel, Input, Tabs, type Tone } from "../hq/ui";
import { Button, Icon, IconButton, photo } from "../nest";
import { Link, navigate, useQuery } from "../router";
import { CodeInput, previewCode } from "../ui";
import { feeOf, nextPayout, ownerMonth, useOwner, type OwnerMonth } from "./context";
import { itemsFor, kindOf, monthName, nightsOf, rateOn, type CalItem, type NightKind } from "./nights";
import { averageOf, Fortnight, homeTitle, Hundred, Light, Payout, Says, Stays, useHomes, useMonths } from "./parts";
import { ownerTeam, samplePictures, topics } from "./sample";
import { Dusk, firstMonth, lastMonth, SiteBody, WindowKey } from "./Street";
import { stepForField } from "./Wizard";

export const Page = ({ title, lead, actions, children }: { title: string; lead?: ReactNode; actions?: ReactNode; children: ReactNode }) => (
  <div className="hq-stack owner-page">
    <div className="page-head">
      <div>
        <h1>{title}</h1>
        <p>
          <span>{lead ?? `${fullDay(TODAY)} · Dubai time`}</span>
        </p>
      </div>
      {actions && <div className="page-actions">{actions}</div>}
    </div>
    {children}
  </div>
);
const unitLabel = (listing: Listing | undefined, unit: string) => listing?.content.title ?? unitById(unit).name;
export const permitChip = (content: ListingContent) => {
  const days = permitDays(content);
  if (days === null) return <Chip tone="warning" icon="alert">No permit yet</Chip>;
  if (days < 0) return <Chip tone="error" icon="alert">Permit expired</Chip>;
  if (days <= 60) return <Chip tone="warning" icon="clock">Permit expires in {plural(days, "day")}</Chip>;
  return <Chip tone="success" icon="check">Permit valid</Chip>;
};

/* ───────────── Properties ───────────── */
export function Properties() {
  const { legacy, unitIds } = useOwner();
  const { bookings, expenses, reviews } = useHq();
  const homes = useHomes();
  const said = reviews.filter(({ unit }) => unitIds.includes(unit));
  const live = homes.filter(({ listing }) => listing.status === "Live").length;
  return (
    <Page
      title="Your properties"
      lead={`${plural(homes.length, "home")}, ${live || "none"} on sale tonight.`}
      actions={
        <Button onClick={() => navigate("/owner/properties/new")}>
          <Icon name="plus" size={16} />
          Add property
        </Button>
      }
    >
      <ul className="homes">
        {homes.map(({ listing: one, items, tonight, done }) => {
          const { content, unitId } = one;
          const draft = one.status === "Draft" || one.status === "Changes requested";
          const to = draft ? `/owner/properties/${one.id}/edit/${one.status === "Draft" ? "basics" : stepForField(one.comments[0]?.field ?? "")}` : `/owner/properties/${one.id}`;
          const month = unitId ? statementFor(bookings, { ...legacy, units: [unitId] }, 0, expenses) : undefined;
          return (
            <li key={one.id}>
              <Link to={to} className={`home-card is-${tonight.kind}`}>
                <span className="home-card-front">
                  {tonight.kind === "building" ? (
                    <>
                      <Dusk />
                      <SiteBody done={done} />
                    </>
                  ) : (
                    content.photos[0] && <img src={photoSrc(content.photos[0].src)} alt="" />
                  )}
                  {content.unitNumber && <b>{content.unitNumber}</b>}
                </span>
                <ListingPill status={one.status} side="owner" pending={one.pending?.state} />
                <span className="home-card-body">
                  <strong>{homeTitle(one)}</strong>
                  <span className={`home-card-now ${tonight.alert ? "is-alert" : ""}`}>
                    <Light kind={tonight.kind} />
                    {tonight.short}
                  </span>
                  {month ? (
                    <>
                      <Fortnight items={items} />
                      <small className="home-card-dates">
                        <span>Tonight</span>
                        <span>{shortDay(13)}</span>
                      </small>
                      <dl>
                        <div>
                          <dt>Booked in {monthName(0)}</dt>
                          <dd>{percent(month.nights / (monthStart(-1) - monthStart(0)))}</dd>
                        </div>
                        <div>
                          <dt>Your share</dt>
                          <dd>{aed(month.net)}</dd>
                        </div>
                      </dl>
                    </>
                  ) : (
                    <span className="home-card-next">
                      <span>
                        {one.status === "Draft"
                          ? "Pick up where you left off. Everything is saved."
                          : one.status === "Changes requested"
                            ? `${plural(one.comments.length, "comment")} from our team to work through.`
                            : "We’re checking the details and photos. You’ll hear from us within 2 working days."}
                      </span>
                      {draft && <span className="btn btn-secondary">{one.status === "Draft" ? "Continue" : "Fix it"}</span>}
                    </span>
                  )}
                </span>
              </Link>
            </li>
          );
        })}
        <li>
          <Link to="/owner/properties/new" className="home-card is-plot">
            <Icon name="plus" size={24} />
            <strong>Add a home</strong>
            <small>About 20 minutes. Saved as you go.</small>
          </Link>
        </li>
      </ul>
      {said.length > 0 && (
        <section className="home-part" aria-labelledby="says-title">
          <header>
            <h2 id="says-title">What guests say</h2>
            <p className="says-score">
              <strong>{averageOf(said).toFixed(1)}</strong> out of 5, from {plural(said.length, "review")}
            </p>
          </header>
          <Says rows={said.slice(0, 3)} home={(unit) => homeTitle(homes.find(({ listing }) => listing.unitId === unit)?.listing)} />
        </section>
      )}
    </Page>
  );
}

/** What the side panel shows once a listing is sent. */
export function Submitted({ id, onClose }: { id: string; onClose: () => void }) {
  const { state } = useOwner();
  const listing = listingById(state, id);
  if (!listing) return <Empty title="Listing not found." />;
  return (
    <div className="submitted">
      <span className="submitted-mark" aria-hidden="true">
        <Icon name="check" size={28} />
      </span>
      <h3>Sent for review.</h3>
      <p>We’ll check the details and photos and reply within 2 working days. We’ll tell you by email and WhatsApp.</p>
      <ListingPill status={listing.status} side="owner" />
      <div className="submitted-card">
        <ListingPreview content={listing.content} compact />
      </div>
      <Button onClick={onClose}>Done</Button>
    </div>
  );
}

/* ───────────── Calendar ───────────── */
/** The month's name between two arrows. The sample bookings run from October to January. */
const MonthPager = ({ back, onBack }: { back: number; onBack: (back: number) => void }) => (
  <div className="month-pager">
    <IconButton icon="left" label="Previous month" disabled={back >= firstMonth} onClick={() => onBack(back + 1)} />
    <strong role="status">{monthOf(monthStart(back))}</strong>
    <IconButton icon="right" label="Next month" disabled={back <= lastMonth} onClick={() => onBack(back - 1)} />
  </div>
);
/** A month of one home. A stay is one lit window with a pane for each night; free nights show their price. */
export function MonthCalendar({
  listing,
  back,
  onBack,
  onPick,
  onFree,
}: {
  listing: Listing;
  back: number;
  onBack: (back: number) => void;
  onPick: (item: CalItem) => void;
  onFree: (on: number) => void;
}) {
  const { bookings } = useHq();
  const { state } = useOwner();
  const first = monthStart(back);
  const last = monthStart(back - 1);
  const lead = (day(first).getDay() + 6) % 7;
  const items = itemsFor(listing, bookings, state.blocks);
  const weeks: number[] = [];
  for (let start = first - lead; start < last; start += 7) weeks.push(start);
  const open = listing.status !== "Blocked";
  return (
    <div className="month-cal">
      <MonthPager back={back} onBack={onBack} />
      <div className="month-cal-days" aria-hidden="true">
        {[0, 1, 2, 3, 4, 5, 6].map((index) => (
          <span key={index}>{weekday(first - lead + index)}</span>
        ))}
      </div>
      <ol className="month-cal-weeks">
        {weeks.map((start) => {
          const from = Math.max(start, first);
          const to = Math.min(start + 7, last);
          return (
            <li key={start} className="month-week">
              {nightsOf(items, start, start + 7).map(({ on, item }, column) => {
                const out = on < first || on >= last;
                const price = !out && !item && on >= 0 && open ? aed(rateOn(listing, on).rate) : "";
                const inside = (
                  <>
                    <b>{day(on).getDate()}</b>
                    {on === 0 && <span>Tonight</span>}
                    {price && <small>{price}</small>}
                  </>
                );
                const look = `month-day ${out ? "is-out" : ""} ${on < 0 ? "is-past" : ""} ${on === 0 ? "is-tonight" : ""}`;
                return price ? (
                  <button key={on} type="button" className={`${look} is-free`} style={{ gridColumn: column + 1 }} onClick={() => onFree(on)} aria-label={`${fullDay(on)}, free, ${price} a night. Book it for yourself or block it.`}>
                    {inside}
                  </button>
                ) : (
                  <span key={on} className={look} style={{ gridColumn: column + 1 }}>
                    {inside}
                  </span>
                );
              })}
              {items
                .filter((one) => one.start < to && endOf(one) > from)
                .map((one) => {
                  const left = Math.max(one.start, from);
                  const right = Math.min(endOf(one), to);
                  return (
                    <button
                      key={one.ref}
                      type="button"
                      className={`stay-bar is-${kindOf(one)} ${one.start < left ? "is-cont" : ""} ${endOf(one) > right ? "goes-on" : ""} ${endOf(one) <= 0 ? "is-past" : ""}`}
                      style={{ gridColumn: `${left - start + 1} / ${right - start + 1}`, "--panes": right - left } as CSSProperties}
                      onClick={() => onPick(one)}
                      aria-label={`${one.label}, ${fullDay(one.start)} to ${fullDay(endOf(one))}, ${channels[one.kind].label}`}
                    >
                      {kindOf(one) === "guest" && <ChannelMark channel={one.kind} />}
                      <span>{one.label}</span>
                    </button>
                  );
                })}
            </li>
          );
        })}
      </ol>
    </div>
  );
}

export function StayDialogs({ listing, open: asked, start = 14, onClose }: { listing: Listing; open: "" | "block" | "owner"; start?: number; onClose: () => void }) {
  const { act, who } = useOwner();
  const { clash, showToast } = useHq();
  const [from, setFrom] = useState(start);
  const [nights, setNights] = useState(start === 14 ? 3 : 1);
  const [note, setNote] = useState("");
  // A free night opens this without saying which of the two it's for, so either can be picked here.
  const [kind, setKind] = useState<"" | "block" | "owner">("");
  const open = asked && (kind || asked);
  if (!open) return null;
  const taken = listing.unitId ? clash(listing.unitId, from, nights) : undefined;
  const save = () =>
    act(() => {
      flow.addBlock({ listingId: listing.id, start: from, nights, kind: open === "owner" ? "owner" : "blocked", note: note || (open === "owner" ? "Owner stay" : "Blocked by owner") }, who);
      showToast({ message: open === "owner" ? "Owner stay booked. The team has been told." : "Dates blocked on every channel." });
      onClose();
    });
  return (
    <FormPanel
      title={open === "block" ? "Block dates" : "Book an owner stay"}
      icon={open === "block" ? "lock" : "plus"}
      sub={listing.content.title}
      submit={open === "block" ? "Block dates" : "Book owner stay"}
      disabled={!!taken}
      onSubmit={save}
      onClose={onClose}
    >
      <Tabs
        label="What the dates are for"
        tabs={["Owner stay", "Block dates"] as const}
        value={open === "owner" ? "Owner stay" : "Block dates"}
        onChange={(next) => setKind(next === "Owner stay" ? "owner" : "block")}
      />
      <div className="form-grid">
        <Input label="From">
          {(id) => (
            <input
              id={id}
              type="date"
              value={(() => {
                const date = day(from);
                return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
              })()}
              onChange={(event) => {
                if (!event.target.value) return;
                const [y, m, d] = event.target.value.split("-").map(Number);
                setFrom(Math.round((new Date(y, m - 1, d).getTime() - day(0).getTime()) / 86400000));
              }}
            />
          )}
        </Input>
        <Input label="Nights">
          {(id) => <input id={id} type="number" min={1} max={30} value={nights} onChange={(event) => setNights(Math.max(1, Number(event.target.value)))} />}
        </Input>
      </div>
      <Input label={open === "block" ? "Reason (only our team sees it)" : "Who’s staying? (optional)"}>
        {(id) => <input id={id} value={note} onChange={(event) => setNote(event.target.value)} />}
      </Input>
      <p className={`inline-note ${taken ? "tone-error" : "tone-success"}`} role="status">
        <Icon name={taken ? "alert" : "check"} size={16} />
        {taken ? "A guest is booked on some of those nights. Choose other dates." : `Free: ${fullDay(from)} to ${fullDay(from + nights)}.`}
      </p>
      {open === "owner" && <p className="card-note">Owner stays are free. We’ll clean before and after, and tell housekeeping.</p>}
    </FormPanel>
  );
}

/** Pick a home by its door number. */
function Doors({ homes, current, onPick }: { homes: ReturnType<typeof useHomes>; current: string; onPick: (id: string) => void }) {
  return (
    <div className="doors" role="group" aria-label="Choose a home">
      {homes.map(({ listing, tonight }) => (
        <button key={listing.id} type="button" aria-pressed={listing.id === current} onClick={() => onPick(listing.id)}>
          <b>{listing.content.unitNumber}</b>
          <span>
            <strong>{homeTitle(listing)}</strong>
            <small>
              <Light kind={tonight.kind} />
              {tonight.short}
            </small>
          </span>
        </button>
      ))}
    </div>
  );
}
export function OwnerCalendar() {
  const { legacy, act } = useOwner();
  const { bookings, expenses } = useHq();
  const homes = useHomes().filter(({ listing }) => listing.status !== "Draft");
  const [id, setId] = useState(homes[0]?.listing.id ?? "");
  const [back, setBack] = useState(0);
  // The create menu in the top bar opens a panel here: ?new=block or ?new=owner.
  const [asked, setDialog] = useQuery("new");
  const [start, setStart] = useState<number>();
  const [picked, setPicked] = useState<CalItem | null>(null);
  const home = homes.find(({ listing }) => listing.id === id) ?? homes[0];
  if (!home) return <Page title="Calendar"><Empty title="Your calendar appears once a listing is sent for review." /></Page>;
  const { listing, items } = home;
  const from = monthStart(back);
  const nights = nightsOf(items, from, monthStart(back - 1));
  const guests = nights.filter(({ kind }) => kind === "guest").length;
  const free = listing.status === "Blocked" ? [] : nights.filter(({ kind, on }) => kind === "open" && on >= 0);
  const month = listing.unitId ? statementFor(bookings, { ...legacy, units: [listing.unitId] }, back, expenses) : undefined;
  const plan = (kind: "owner" | "block", on?: number) =>
    act(() => {
      setStart(on);
      setDialog(kind);
    });
  return (
    <Page
      title="Calendar"
      lead="A lit window is a booked night. Choose a free one to keep it for yourself or block it."
      actions={
        <>
          <Button variant="secondary" onClick={() => plan("block")}>Block dates</Button>
          <Button onClick={() => plan("owner")}>Book an owner stay</Button>
        </>
      }
    >
      <Doors homes={homes} current={listing.id} onPick={setId} />
      <div className="calendar-pair">
        <MonthCalendar listing={listing} back={back} onBack={setBack} onPick={setPicked} onFree={(on) => plan("owner", on)} />
        <aside className="calendar-side" aria-label={`${homeTitle(listing)} in ${monthOf(from)}`}>
          <p className="big-figure">
            {guests}
            <small>of {plural(nights.length, "night")} booked by guests</small>
          </p>
          {month && (
            <p className="big-figure">
              {aed(month.net)}
              <small>your share of {monthName(from)}, after fees</small>
            </p>
          )}
          {free.length > 0 && (
            <p className="big-figure">
              {free.length}
              <small>
                {free.length === 1 ? "night is" : "nights are"} still free, worth {aed(free.reduce((sum, { on }) => sum + rateOn(listing, on).rate, 0))} at your rates
              </small>
            </p>
          )}
          <WindowKey />
          <p className="privacy-note">
            <Icon name="lock" size={16} />
            You see a guest’s first name and initial. The rest stays private.
          </p>
        </aside>
      </div>
      {(asked === "block" || asked === "owner") && <StayDialogs key={listing.id} listing={listing} open={asked} start={start} onClose={() => setDialog("")} />}
      {picked && <Picked item={picked} onClose={() => setPicked(null)} />}
    </Page>
  );
}
/** Whatever was picked on a calendar: a guest's stay, an owner stay or blocked dates. */
export function Picked({ item, onClose }: { item: CalItem; onClose: () => void }) {
  return item.booking && kindOf(item) === "guest" ? <BookingPanel booking={item.booking} onClose={onClose} /> : <PickedBlock item={item} onClose={onClose} />;
}
/** The stay as one window: a pane for each night, the first and last day under its corners. */
function StayWindow({ start, nights, kind, from, to }: { start: number; nights: number; kind: NightKind; from: string; to: string }) {
  return (
    <div className="stay-window">
      <span aria-hidden="true">
        {Array.from({ length: nights }, (_, index) => (
          <i key={index} className={`is-${kind} ${start + index < 0 ? "is-past" : ""} ${start + index === 0 ? "is-tonight" : ""}`}>
            {nights <= 14 && day(start + index).getDate()}
          </i>
        ))}
      </span>
      <p>
        <strong>{fullDay(start)}</strong>
        <small>{from}</small>
      </p>
      <p>
        <strong>{fullDay(start + nights)}</strong>
        <small>{to}</small>
      </p>
    </div>
  );
}
function PickedBlock({ item, onClose }: { item: CalItem; onClose: () => void }) {
  const { act, state } = useOwner();
  const fromOwner = item.ref.startsWith("BL-b") || item.ref.startsWith("b");
  const permit = item.label === "Blocked: permit";
  const home = state.listings.find(({ unitId }) => unitId && unitId === item.booking?.unit);
  return (
    <Drawer
      title={item.label}
      icon="calendar"
      sub={[home && homeTitle(home), plural(item.nights, "night")].filter(Boolean).join(" · ")}
      onClose={onClose}
      footer={
        fromOwner ? (
          <div className="foot-actions">
            <Button variant="secondary" onClick={onClose}>Keep</Button>
            <Button onClick={() => act(() => (flow.removeBlock(item.ref.replace(/^BL-/, "")), onClose()))}>Open these dates</Button>
          </div>
        ) : permit && home ? (
          <Button onClick={() => navigate(`/owner/properties/${home.id}/documents`)}>
            <Icon name="upload" size={16} />
            Upload permit
          </Button>
        ) : (
          <Button variant="secondary" onClick={() => navigate("/owner/messages")}>
            <Icon name="chat" size={16} />
            Message the team
          </Button>
        )
      }
    >
      <StayWindow start={item.start} nights={item.nights} kind={kindOf(item)} from="First night" to="Free again" />
      <p className="home-quiet">
        {fromOwner
          ? "You set these dates. Open them again and guests can book."
          : item.kind === "owner"
            ? "Your own stay. We clean before you come and after you leave. Message us to change the dates."
            : permit
              ? "Guests can’t book until we have the renewed permit. Dates open again the day it arrives."
              : "We’ve blocked these dates for work in your home. Message us if they don’t suit you."}
      </p>
    </Drawer>
  );
}

/* ───────────── Bookings ───────────── */
const ownerStage = (one: Booking) =>
  one.state !== "active" ? (one.state === "cancelled" ? "Cancelled" : "No-show") : endOf(one) <= 0 ? "Completed" : one.start <= 0 ? "Staying now" : "Confirmed";
const stageTone = (stage: string): Tone => (stage === "Cancelled" || stage === "No-show" ? "neutral" : stage === "Staying now" ? "info" : stage === "Completed" ? "neutral" : "success");
export function BookingPanel({ booking, onClose }: { booking: Booking; onClose: () => void }) {
  const { state } = useOwner();
  const money = feeOf(booking);
  const listing = state.listings.find(({ unitId }) => unitId === booking.unit);
  const stage = ownerStage(booking);
  const steps: [string, boolean][] = [
    ["Booked", true],
    ["Paid", booking.paid],
    ["Checked in", booking.in || endOf(booking) <= 0],
    ["Checked out", booking.out || endOf(booking) <= 0],
  ];
  return (
    <Drawer
      title={privateGuest(booking.guest)}
      sub={`${unitLabel(listing, booking.unit)} · ${channels[booking.channel].label}`}
      status={<Chip tone={stageTone(stage)} icon="check">{stage}</Chip>}
      onClose={onClose}
      footer={
        <Button onClick={() => navigate(`/owner/messages?about=${booking.ref}`)}>
          <Icon name="chat" size={16} />
          Message the team about this booking
        </Button>
      }
    >
      <StayWindow start={booking.start} nights={booking.nights} kind="guest" from={`From ${listing?.content.checkIn ?? "15:00"}`} to={`By ${listing?.content.checkOut ?? "11:00"}`} />
      <Facts
        rows={[
          ["Nights", booking.nights],
          ["Guests", booking.guests],
          ["Reference", booking.ref],
        ]}
      />
      <section className="price-break">
        <h3>Your earnings</h3>
        <dl>
          <div><dt>Gross ({aed(booking.rate)} × {plural(booking.nights, "night")})</dt><dd>{aed(money.gross)}</dd></div>
          {money.channel > 0 && <div><dt>{channels[booking.channel].label} fee</dt><dd>{aed(-money.channel)}</dd></div>}
          {money.payment > 0 && <div><dt>Payment fee</dt><dd>{aed(-money.payment)}</dd></div>}
          <div><dt>Management fee ({percent(terms.managementFee)})</dt><dd>{aed(-money.management)}</dd></div>
          <div className="is-total"><dt>Net to you</dt><dd>{aed(money.net)}</dd></div>
        </dl>
      </section>
      <ol className="status-timeline is-vertical">
        {steps.map(([label, on]) => (
          <li key={label} className={on ? "is-done" : ""}>
            <span aria-hidden="true">{on ? <Icon name="check" size={12} /> : null}</span>
            {label}
            <span className="sr-only">{on ? ", done" : ", to come"}</span>
          </li>
        ))}
      </ol>
      <p className="privacy-note">
        <Icon name="lock" size={16} />
        Guest details are kept private. Message our team about this booking.
      </p>
    </Drawer>
  );
}
const bookingTabs = ["Coming up", "Past", "Cancelled"] as const;
export function OwnerBookings() {
  const { unitIds, state } = useOwner();
  const { bookings } = useHq();
  const [tab, setTab] = useState<(typeof bookingTabs)[number]>("Coming up");
  const [unit, setUnit] = useState("");
  // Search opens a stay here with ?selected=<ref>.
  const [open, setOpen] = useState<Booking | null>(() => {
    const ref = new URLSearchParams(window.location.search).get("selected");
    return bookings.find((one) => one.ref === ref && unitIds.includes(one.unit)) ?? null;
  });
  const title = (id: string) => homeTitle(state.listings.find(({ unitId }) => unitId === id));
  const mine = bookings.filter((one) => unitIds.includes(one.unit) && isSale(one) && !one.conflict && (!unit || one.unit === unit));
  const inTab = {
    "Coming up": mine.filter((one) => one.state === "active" && endOf(one) > 0).sort((a, b) => a.start - b.start),
    Past: mine.filter((one) => one.state === "active" && endOf(one) <= 0).sort((a, b) => b.start - a.start),
    Cancelled: mine.filter((one) => one.state !== "active").sort((a, b) => b.start - a.start),
  };
  const rows = inTab[tab];
  const months = [...new Set(rows.map((one) => monthOf(one.start)))];
  const nights = rows.reduce((sum, one) => sum + one.nights, 0);
  const total = (list: Booking[]) => list.reduce((sum, one) => sum + feeOf(one).net, 0);
  return (
    <Page title="Bookings" lead="Every stay in your homes. Amounts are what you earn after fees.">
      <div className="toolbar">
        <Tabs label="Which bookings" tabs={bookingTabs} value={tab} onChange={setTab} counts={{ "Coming up": inTab["Coming up"].length }} />
        {unitIds.length > 1 && (
          <Choose label="Property" hidden value={unit} options={[{ value: "", label: "All properties" }, ...unitIds.map((id) => ({ value: id, label: title(id) }))]} onChange={setUnit} />
        )}
      </div>
      {tab !== "Cancelled" && rows.length > 0 && (
        <dl className="figures">
          <div>
            <dt>{tab === "Coming up" ? "Your share, still to come" : "Your share so far"}</dt>
            <dd>{aed(total(rows))}</dd>
          </div>
          <div>
            <dt>Nights</dt>
            <dd>{nights}</dd>
          </div>
          <div>
            <dt>Average stay</dt>
            <dd>{(nights / rows.length).toFixed(1)} nights</dd>
          </div>
          <div>
            <dt>Your share a night</dt>
            <dd>{aed(Math.round(total(rows) / nights))}</dd>
          </div>
        </dl>
      )}
      {months.map((month) => {
        const list = rows.filter((one) => monthOf(one.start) === month);
        return (
          <section key={month} className="stay-month" aria-label={month}>
            <h2>
              {month}
              <span>
                {plural(list.length, "stay")}
                {tab !== "Cancelled" && `, ${aed(total(list))}`}
              </span>
            </h2>
            <Stays full rows={list} selected={open?.ref} onOpen={setOpen} stage={(one) => (["Staying now", "Cancelled", "No-show"].includes(ownerStage(one)) ? ownerStage(one) : "")} />
          </section>
        );
      })}
      {!rows.length && <Empty title={tab === "Coming up" ? "No stays booked yet." : tab === "Past" ? "No stays yet." : "Nothing cancelled."} />}
      <p className="privacy-note">
        <Icon name="lock" size={16} />
        Guest details are kept private. Message our team about any booking.
      </p>
      {open && <BookingPanel key={open.ref} booking={open} onClose={() => setOpen(null)} />}
    </Page>
  );
}

/* ───────────── Earnings & payouts ───────────── */
const asStatement = (one: OwnerMonth) => ({
  month: one.month,
  revenue: one.gross,
  channelFees: one.fees - Math.round(one.gross * terms.managementFee),
  paymentFees: 0,
  managementFee: Math.round(one.gross * terms.managementFee),
  expenses: [] as ReturnType<typeof statementFor>["expenses"],
  expenseTotal: one.expenses,
  net: one.net,
  nights: one.nights,
});
const statusOf = (one: OwnerMonth) =>
  one.status === "Paid" ? `Paid on ${one.paidOn}` : one.status === "Approved" ? `Approved, paid by ${nextPayout.date}` : "Month in progress";
export function Earnings() {
  const { legacy, me, act } = useOwner();
  const { bookings, expenses } = useHq();
  const { names, rows } = useMonths();
  const [back, setBack] = useState(1);
  const [changing, setChanging] = useState(false);
  const payout = me.app.payout;
  const picked = rows.find((one) => one.back === back)!;
  // Real statements for the months the sample bookings cover, estimates before that.
  const sheet = back <= 2 ? statementFor(bookings, legacy, back, expenses) : asStatement(picked);
  const bank = (
    <div className="bank">
      <span>
        {payout.later || !payout.iban ? (
          "We need your bank details before we can pay you."
        ) : (
          <>
            <strong>{payout.bank}</strong>
            <span className="mono">{maskIban(payout.iban)}</span>
          </>
        )}
      </span>
      <Button variant="secondary" onClick={() => act(() => setChanging(true))}>
        {payout.iban ? "Change bank details" : "Add bank details"}
      </Button>
    </div>
  );
  return (
    <Page title="Earnings & payouts" lead={`We pay by the 10th of each month. The next one is due by ${nextPayout.date}.`}>
      {!legacy.units.length ? (
        <>
          <p className="home-quiet">Your earnings show here once your first home is live and booked.</p>
          {bank}
        </>
      ) : (
        <>
          <div className="home-pair is-first">
            <section className="home-part" aria-labelledby="month-title">
              <header>
                <h2 id="month-title">{picked.month}</h2>
                <Chip tone={picked.status === "Paid" ? "success" : picked.status === "Approved" ? "info" : "neutral"} icon={picked.status === "Draft" ? "edit" : "check"}>
                  {statusOf(picked)}
                </Chip>
              </header>
              <p className="huge-figure">{aed(picked.net)}</p>
              <p className="home-note">
                Your share of {plural(picked.nights, "booked night")}, after fees{picked.expenses > 0 && ` and ${aed(picked.expenses)} of repairs and cleaning`}.
                {picked.sample && " This month is a sample estimate."}
              </p>
              <MonthColumns names={names} rows={rows} format={aed} picked={rows.indexOf(picked)} onPick={(index) => setBack(rows[index].back)} action="Show this month" />
            </section>
            <div className="home-part">
              <Payout />
              {bank}
            </div>
          </div>
          <div className="home-pair">
            <section className="home-part" aria-labelledby="sheet-title">
              <header>
                <h2 id="sheet-title">Statement</h2>
                <Button variant="secondary" onClick={() => downloadStatement(legacy, sheet)}>
                  <Icon name="download" size={16} />
                  Download PDF
                </Button>
              </header>
              <StatementSheet owner={legacy} statement={sheet} />
            </section>
            <Hundred statement={sheet} name={picked.month} />
          </div>
        </>
      )}
      {changing && <BankPanel onClose={() => setChanging(false)} />}
    </Page>
  );
}

/** One month's statement in the side panel. */
export function StatementPanel({ back, onClose }: { back: number; onClose: () => void }) {
  const { legacy } = useOwner();
  const { bookings, expenses } = useHq();
  const month = ownerMonth(bookings, legacy, back, expenses);
  const sheet = back <= 2 ? statementFor(bookings, legacy, back, expenses) : asStatement(month);
  return (
    <Drawer
      title={month.month}
      icon="document"
      sub={statusOf(month)}
      onClose={onClose}
      footer={
        <Button onClick={() => downloadStatement(legacy, sheet)}>
          <Icon name="download" size={16} />
          Download PDF
        </Button>
      }
    >
      <StatementSheet owner={legacy} statement={sheet} />
      {month.sample && <p className="card-note">Sample estimate. The sample bookings start in October.</p>}
    </Drawer>
  );
}

/** Changing where payouts go: the form in the side panel, then a code to prove it’s the owner. */
export function BankPanel({ onClose }: { onClose: () => void }) {
  const { me, who } = useOwner();
  const { showToast } = useHq();
  const [step, setStep] = useState<"form" | "code">("form");
  const [bank, setBank] = useState({ bank: "", holder: me.name, iban: "" });
  const valid = !!bank.bank && !!bank.holder && /^AE\d{21}$/.test(bank.iban.replace(/\s/g, ""));
  if (step === "code")
    return (
      <Drawer title="Confirm it’s you" icon="lock" sub="Before we change where your money goes." onClose={onClose}>
        <CodeInput
          sentTo={me.phone || me.email}
          onDone={() => {
            flow.updateApp(me.id, (app) => ({ ...app, payout: { ...app.payout, ...bank, iban: bank.iban.replace(/\s/g, ""), later: false } }));
            flow.log(me.id, who, "Changed the payout bank details (to verify)");
            showToast({ message: "Bank details changed. We’ll verify them before the next payout." });
            onClose();
          }}
        />
        <p className="field-hint">Preview: the code is {previewCode}.</p>
      </Drawer>
    );
  return (
    <FormPanel
      title={me.app.payout.iban ? "Change bank details" : "Add bank details"}
      icon="wallet"
      sub="Checked with a code, then verified before the next payout."
      submit="Continue"
      disabled={!valid}
      onSubmit={() => setStep("code")}
      onClose={onClose}
    >
      <Input label="Bank name">{(id) => <input id={id} placeholder="e.g. Emirates NBD" value={bank.bank} onChange={(event) => setBank({ ...bank, bank: event.target.value })} />}</Input>
      <Input label="Account holder" hint="Must match your name or company">{(id) => <input id={id} value={bank.holder} onChange={(event) => setBank({ ...bank, holder: event.target.value })} />}</Input>
      <Input label="IBAN" hint="AE followed by 21 digits">{(id) => <input id={id} className="mono" placeholder="AE07 0331 2345 6789 0123 456" value={bank.iban} onChange={(event) => setBank({ ...bank, iban: event.target.value.toUpperCase() })} />}</Input>
      <p className="privacy-note">
        <Icon name="lock" size={14} />
        Only the finance team sees the full number. Everywhere else it shows as {maskIban("AE070331234567890123456")}.
      </p>
    </FormPanel>
  );
}

/* ───────────── Messages ───────────── */
/** One owner's conversation with the team. The owner portal and HQ both use it. */
export function Thread({
  ownerId,
  side,
  author,
  readOnly = false,
  act = (run) => run(),
  starter,
}: {
  ownerId: string;
  side: "owner" | "team";
  author: string;
  readOnly?: boolean;
  act?: (run: () => void) => void;
  /** Words to start the message with, from a list of topics beside the thread. */
  starter?: { text: string };
}) {
  const state = useFlow();
  const about = side === "owner" ? new URLSearchParams(window.location.search).get("about") ?? "" : "";
  const [text, setText] = useState(about ? `About booking ${about}: ` : "");
  const [file, setFile] = useState("");
  const picker = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLOListElement>(null);
  const words = useRef<HTMLTextAreaElement>(null);
  useEffect(() => {
    if (!starter) return;
    setText(starter.text);
    words.current?.focus();
  }, [starter]);
  const thread = state.messages.filter((one) => one.ownerId === ownerId);
  useEffect(() => {
    if (!readOnly) flow.seeMessages(ownerId, side);
    const toEnd = () => list.current?.scrollTo({ top: list.current.scrollHeight });
    toEnd();
    // Text can still reflow while the fonts load.
    void document.fonts.ready.then(toEnd);
  }, [thread.length]);
  return (
    <div className="thread">
      <ol className="thread-list" aria-label="Messages" ref={list} tabIndex={0}>
        {thread.map((one) => (
          <li key={one.id} className={one.from === side ? "is-mine" : ""}>
            {one.from !== side && <Avatar name={one.who} size={32} />}
            <p className="thread-who">{one.who}</p>
            <div className="thread-bubble">
              <p>{one.text}</p>
              {one.file && samplePictures[one.file] && <img src={photo(samplePictures[one.file])} alt="" loading="lazy" />}
              {one.file && (
                <span className="thread-file">
                  <Icon name="document" size={14} />
                  {one.file}
                </span>
              )}
            </div>
            <p className="thread-meta">
              {one.when}
              {one.from === side && <> · {one.seen ? "Seen" : "Sent"}</>}
            </p>
          </li>
        ))}
        {!thread.length && <li className="hq-empty">No messages yet.</li>}
      </ol>
      {/* “View as owner” keeps the box, as the owner sees it, and says why nothing is sent. */}
      {(!readOnly || side === "owner") && (
        <form
          className="thread-compose"
          onSubmit={(event) => {
            event.preventDefault();
            if (!text.trim()) return;
            act(() => {
              flow.send(ownerId, side, author, text.trim(), { file: file || undefined, about: about || undefined });
              setText("");
              setFile("");
            });
          }}
        >
          <label className="sr-only" htmlFor={`compose-${side}`}>
            Message
          </label>
          <textarea
            ref={words}
            id={`compose-${side}`}
            rows={2}
            value={text}
            placeholder={side === "owner" ? "Write to The Nest team" : "Write to the owner"}
            onChange={(event) => setText(event.target.value)}
          />
          <input ref={picker} type="file" hidden onChange={(event) => setFile(event.target.files?.[0]?.name ?? "")} />
          <div className="thread-tools">
            {file ? (
              <span className="thread-file">
                <Icon name="document" size={14} />
                {file}
                <IconButton icon="close" label="Remove attachment" onClick={() => setFile("")} />
              </span>
            ) : (
              <Button variant="ghost" onClick={() => picker.current?.click()}>
                <Icon name="upload" size={16} />
                Attach
              </Button>
            )}
            <Button type="submit" disabled={!text.trim()}>
              Send
            </Button>
          </div>
        </form>
      )}
    </div>
  );
}
export function Messages() {
  const { me, act, who, readOnly } = useOwner();
  const [starter, setStarter] = useState<{ text: string }>();
  return (
    <Page title="Messages" lead="Your line to The Nest team. We reply within a few hours, 9:00 to 21:00 Dubai time.">
      <div className="talk">
        <Thread ownerId={me.id} side="owner" author={who} readOnly={readOnly} act={act} starter={starter} />
        <aside aria-label="Your team">
          <h2>Your team</h2>
          <ul className="team">
            {ownerTeam.map(({ name, role, helps }) => (
              <li key={name}>
                <Avatar name={name} size={40} />
                <span>
                  <strong>{name}</strong>
                  <small>
                    {role}. {helps}.
                  </small>
                </span>
              </li>
            ))}
          </ul>
          <h2>Write about</h2>
          <ul className="topics">
            {topics.map(([label, icon, text]) => (
              <li key={label}>
                <button type="button" onClick={() => setStarter({ text })}>
                  <Icon name={icon} size={16} />
                  {label}
                </button>
              </li>
            ))}
          </ul>
        </aside>
      </div>
    </Page>
  );
}

/* ───────────── Documents ───────────── */
type Paper = { name: string; file: string; ok: string; to?: string; onOpen?: () => void };
export function Documents() {
  const { me } = useOwner();
  const { showToast } = useHq();
  const { agreement, identity, about } = me.app;
  const homes = useHomes().filter(({ listing }) => listing.status !== "Draft");
  const papers: Paper[] = [
    {
      name: "Management agreement",
      file: agreement.signedOn !== undefined ? `Signed by ${agreement.name}, ${fullDay(agreement.signedOn)}` : "",
      ok: "Signed",
      onOpen: () => showToast({ message: "Agreement PDF downloaded (sample)." }),
    },
    ...(identity.kind === "Emirates ID"
      ? [
          { name: "Emirates ID, front", file: identity.front, ok: "Verified" },
          { name: "Emirates ID, back", file: identity.back, ok: "Verified" },
        ]
      : [{ name: "Passport", file: identity.passport, ok: "Verified" }]),
    ...(about.type === "Company" ? [{ name: "Trade licence", file: about.licence, ok: "Valid to Mar 2027" }] : []),
    ...homes.map(({ listing }) => ({
      name: `Title deed or tenancy, ${homeTitle(listing)}`,
      file: listing.content.deedFile,
      ok: "On file",
      to: `/owner/properties/${listing.id}/documents`,
    })),
  ];
  return (
    <Page title="Documents" lead="Everything we hold for you. IDs are encrypted, and only the approvals team can open them.">
      {homes.length > 0 && (
        <section className="home-part" aria-labelledby="permits-title">
          <header>
            <h2 id="permits-title">Holiday home permits</h2>
          </header>
          <ul className="permits">
            {homes.map(({ listing: { id, content } }) => {
              const days = permitDays(content);
              const soon = days === null || days <= 60;
              return (
                <li key={id} className={`tone-${days === null || days < 30 ? "error" : soon ? "warning" : "success"}`}>
                  <b className="door-number">{content.unitNumber}</b>
                  <p>
                    <strong>{content.title}</strong>
                    <small>{content.permitNumber ? `DET permit ${content.permitNumber}` : "No DET permit yet"}</small>
                  </p>
                  <div className="permit-life">
                    <p>
                      {days === null ? "We need a permit before this home can go on sale." : days < 0 ? `Ran out on ${shortDay(days)}. New bookings are paused.` : `Valid to ${fullDay(days)}`}
                      {days !== null && days >= 0 && <span>{plural(days, "day")} left</span>}
                    </p>
                    <i aria-hidden="true">
                      <b style={{ width: `${days === null ? 0 : Math.min(100, Math.max(2, (days / 365) * 100))}%` }} />
                    </i>
                  </div>
                  <Button variant="secondary" onClick={() => navigate(`/owner/properties/${id}/documents`)}>
                    {soon ? "Upload permit" : "Open"}
                  </Button>
                </li>
              );
            })}
          </ul>
        </section>
      )}
      <section className="home-part" aria-labelledby="papers-title">
        <header>
          <h2 id="papers-title">Your papers</h2>
        </header>
        <ul className="papers">
          {papers.map(({ name, file, ok, to, onOpen }) => (
            <li key={name}>
              <span className="paper-mark" aria-hidden="true">
                <Icon name="document" size={18} />
              </span>
              <p>
                <strong>{name}</strong>
                <small>{file || "Not uploaded yet"}</small>
              </p>
              {file ? <Chip tone="success" icon="check">{ok}</Chip> : <Chip tone="warning" icon="alert">Missing</Chip>}
              {onOpen && file && <IconButton icon="download" label={`Download: ${name}`} onClick={onOpen} />}
              {to && <IconButton icon="right" label={`Open: ${name}`} onClick={() => navigate(to)} />}
            </li>
          ))}
        </ul>
      </section>
    </Page>
  );
}
