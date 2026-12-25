import { useEffect, useRef, useState, type ReactNode } from "react";
import { Dialog } from "../controls";
import { ChartCard, Columns } from "../hq/charts";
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
  performance,
  plural,
  shortDay,
  statementFor,
  terms,
  unitById,
  weekday,
  type Booking,
  type Channel,
} from "../hq/data";
import {
  firstName,
  flow,
  listingById,
  maskIban,
  permitDays,
  photoSrc,
  stepsDone,
  useFlow,
  type Listing,
  type ListingContent,
} from "../hq/flow";
import { ListingPill, ListingPreview, privateGuest, Waterfall } from "../hq/flowUi";
import { downloadStatement, StatementSheet } from "../hq/Money";
import { useHq } from "../hq/store";
import { Kpi } from "../hq/Today";
import { Card, ChannelBadge, Chip, Choose, DataTable, Drawer, Empty, Facts, FormPanel, Input, Ring, Tabs, type Tone } from "../hq/ui";
import { Button, Icon, IconButton } from "../nest";
import { Link, navigate } from "../router";
import { CodeInput, previewCode } from "../ui";
import { feeOf, nextPayout, ownerMonth, ownerStays, upcomingSales, useOwner, type OwnerMonth } from "./context";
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

/* ───────────── Home ───────────── */
export function Home() {
  const { me, listings, unitIds, legacy, state } = useOwner();
  const { bookings, expenses } = useHq();
  const [basis, setBasis] = useState<"Net" | "Gross">("Net");
  if (!listings.length) return <Welcome />;
  const month = ownerMonth(bookings, legacy, 0, expenses);
  const now = performance(bookings, monthStart(0), monthStart(-1), (one) => unitIds.includes(one.unit), Math.max(1, unitIds.length));
  const upcoming = upcomingSales(bookings, unitIds);
  const soon = upcoming.filter((one) => one.start < 30).reduce((sum, one) => sum + Math.min(endOf(one), 30) - Math.max(one.start, 0), 0);
  const last = ownerMonth(bookings, legacy, 1, expenses);
  const months = [5, 4, 3, 2, 1, 0].map((back) => ownerMonth(bookings, legacy, back, expenses));
  const todo: { tone: Tone; text: ReactNode; to: string; action: string }[] = [];
  for (const one of listings) {
    const days = permitDays(one.content);
    if (one.status === "Live" || one.status === "Blocked" || one.status === "Paused")
      if (days !== null && days <= 60)
        todo.push({
          tone: days < 30 ? "error" : "warning",
          text: days < 0 ? <>{one.content.title}: the permit has expired. Upload the new one to go back on sale.</> : <>{unitById(one.unitId ?? "204")?.code ?? one.content.title} permit expires in {plural(days, "day")}: upload the new one</>,
          to: `/owner/properties/${one.id}/documents`,
          action: "Upload",
        });
    if (one.status === "Changes requested" || one.pending?.state === "Changes requested")
      todo.push({
        tone: "warning",
        text: <>Your listing <em>{one.content.title}</em> needs changes</>,
        to: one.pending ? `/owner/properties/${one.id}/listing` : `/owner/properties/${one.id}/edit/${stepForField(one.comments[0]?.field ?? "")}`,
        action: "Fix",
      });
    if (one.status === "Draft")
      todo.push({
        tone: "info",
        text: <>Finish <em>{one.content.title || "your new listing"}</em>: {stepsDone(one, me.mode)} of 9 steps done</>,
        to: `/owner/properties/${one.id}/edit/basics`,
        action: "Continue",
      });
  }
  if (me.app.payout.later || !me.app.payout.iban)
    todo.push({ tone: "warning", text: "Add payout details so we can pay you", to: "/owner/earnings", action: "Add" });
  const team = state.messages.filter((one) => one.ownerId === me.id && one.from === "team").slice(-3).reverse();
  return (
    <Page title={`Hello, ${firstName(me.name)}`} lead={`${plural(listings.length, "property", "properties")} · ${me.mode}`}>
      <div className="kpi-row">
        <Kpi label="Earnings this month" value={aed(month.net)} note="Net, after fees and expenses" />
        <Kpi label="Occupancy this month" value={percent(now.occupancy)} note={plural(now.nights, "night")} />
        <Kpi label="Nights booked, next 30 days" value={String(soon)} note={plural(upcoming.filter((one) => one.start < 30).length, "stay")} />
        <Kpi label="Next payout" value={aed(last.net)} note={`${nextPayout.date} · for ${last.month}`} />
      </div>
      <div className="hq-grid bento">
        <Card className="span-5" title={<>To do <span className="count">{todo.length}</span></>}>
          {todo.length ? (
            <ul className="todo-list">
              {todo.map(({ tone, text, to, action }, index) => (
                <li key={index} className={`tone-${tone}`}>
                  <Icon name={tone === "info" ? "edit" : "alert"} size={16} />
                  <p>{text}</p>
                  <Button variant="secondary" onClick={() => navigate(to)}>
                    {action}
                  </Button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="hq-empty">Nothing to do. Your homes are all set.</p>
          )}
        </Card>
        <Card className="span-7" title="Upcoming stays" action={<Link className="hq-link" to="/owner/bookings">All bookings</Link>}>
          {upcoming.length ? (
            <ul className="stay-list">
              {upcoming.slice(0, 5).map((one) => {
                const listing = state.listings.find(({ unitId }) => unitId === one.unit);
                return (
                  <li key={one.ref}>
                    <img src={photoSrc(listing?.content.photos[0]?.src ?? unitById(one.unit).img)} alt="" />
                    <span className="stay-main">
                      <strong>{privateGuest(one.guest)}</strong>
                      <small>{unitLabel(listing, one.unit)}</small>
                    </span>
                    <span className="stay-dates">
                      {shortDay(one.start)} – {shortDay(endOf(one))}
                      <small>{plural(one.nights, "night")}</small>
                    </span>
                    <ChannelBadge channel={one.channel} />
                    <strong className="end">{aed(feeOf(one).net)}</strong>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="hq-empty">No stays booked yet. Once your listing is live, bookings show here.</p>
          )}
        </Card>
        <div className="span-7">
          <ChartCard
            title="Earnings, last 6 months"
            note={`${basis} · AED${months.some(({ sample }) => sample) ? " · Jul–Sep are sample estimates" : ""}`}
            table={{ head: ["Month", "Gross", "Net"], rows: months.map((one) => [one.month, aed(one.gross), aed(one.net)]) }}
          >
            <Tabs label="Show" tabs={["Net", "Gross"] as const} value={basis} onChange={setBasis} />
            <Columns rows={months.map((one) => ({ label: one.month.slice(0, 3), value: basis === "Net" ? one.net : one.gross }))} format={(value) => `${Math.round(value / 1000)}k`} />
          </ChartCard>
        </div>
        <Card className="span-5" title="Messages from The Nest" action={<Link className="hq-link" to="/owner/messages">Open</Link>}>
          {team.length ? (
            <ul className="note-list">
              {team.map((one) => (
                <li key={one.id} className={one.seen ? "" : "is-new"}>
                  <strong>{one.who}</strong>
                  <p>{one.text}</p>
                  <small>{one.when}</small>
                </li>
              ))}
            </ul>
          ) : (
            <p className="hq-empty">No messages yet.</p>
          )}
        </Card>
      </div>
    </Page>
  );
}

function Welcome() {
  const { me, listings } = useOwner();
  const items: [string, boolean, string][] = [
    ["Add a property", listings.length > 0, "/owner/properties/new"],
    ["Add payout details", !me.app.payout.later && !!me.app.payout.iban, "/owner/earnings"],
    ["Download your agreement", false, "/owner/documents"],
  ];
  return (
    <div className="welcome">
      <p className="welcome-kicker">Approved</p>
      <h1>You’re in, {firstName(me.name)}.</h1>
      <p className="welcome-lead">Let’s add your first property. It takes about 20 minutes, and you can stop at any step.</p>
      <Button onClick={() => navigate("/owner/properties/new")}>
        <Icon name="plus" size={16} />
        Add a property
      </Button>
      <ol className="welcome-list">
        {items.map(([label, done, to]) => (
          <li key={label} className={done ? "is-done" : ""}>
            <span aria-hidden="true">{done ? <Icon name="check" size={14} /> : null}</span>
            <Link to={to}>{label}</Link>
            <span className="sr-only">{done ? ", done" : ", to do"}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}

/* ───────────── Properties ───────────── */
export function Properties() {
  const { listings, me } = useOwner();
  const { bookings } = useHq();
  return (
    <Page title="Your properties" lead={`${plural(listings.filter(({ status }) => status === "Live").length, "home")} live`}>
      <ul className="owner-cards">
        {listings.map((one) => {
          const next = one.unitId ? upcomingSales(bookings, [one.unitId]).find((stay) => stay.start >= 0) : undefined;
          const occupancy = one.unitId ? performance(bookings, monthStart(0), monthStart(-1), (stay) => stay.unit === one.unitId, 1).occupancy : 0;
          const done = stepsDone(one, me.mode);
          const draft = one.status === "Draft" || one.status === "Changes requested";
          const to = draft ? `/owner/properties/${one.id}/edit/${one.status === "Draft" ? "basics" : stepForField(one.comments[0]?.field ?? "")}` : `/owner/properties/${one.id}`;
          return (
            <li key={one.id}>
              <Link to={to} className="owner-card">
                <span className="owner-card-photo">
                  {one.content.photos[0] ? <img src={photoSrc(one.content.photos[0].src)} alt="" /> : <span><Icon name="camera" size={22} /></span>}
                </span>
                <span className="owner-card-body">
                  <strong>{one.content.title || "Untitled listing"}</strong>
                  <small>{one.content.building || "Building to add"}{one.content.unitNumber && ` · Unit ${one.content.unitNumber}`}</small>
                  <ListingPill status={one.status} side="owner" pending={one.pending?.state} />
                  {one.status === "Draft" ? (
                    <span className="draft-meter">
                      <Ring value={done / 9} size={40} label={`${done} of 9 steps done`}>{done}</Ring>
                      <span>{done} of 9 steps done</span>
                      <span className="btn btn-secondary">Continue</span>
                    </span>
                  ) : one.status === "Changes requested" ? (
                    <span className="draft-meter">
                      <Icon name="chat" size={16} />
                      <span>{plural(one.comments.length, "comment")} from our team</span>
                      <span className="btn btn-secondary">Fix</span>
                    </span>
                  ) : (
                    <dl>
                      <div>
                        <dt>Occupancy</dt>
                        <dd>{one.unitId ? percent(occupancy) : "—"}</dd>
                      </div>
                      <div>
                        <dt>Next booking</dt>
                        <dd>{next ? shortDay(next.start) : "None"}</dd>
                      </div>
                    </dl>
                  )}
                </span>
              </Link>
            </li>
          );
        })}
        <li>
          <Link to="/owner/properties/new" className="owner-card is-add">
            <Icon name="plus" size={22} />
            <strong>Add property</strong>
            <small>About 20 minutes. Saved as you go.</small>
          </Link>
        </li>
      </ul>
    </Page>
  );
}

export function Submitted({ id }: { id: string }) {
  const { state } = useOwner();
  const listing = listingById(state, id);
  if (!listing) return <Empty title="Listing not found." />;
  return (
    <div className="submitted">
      <main id="main" tabIndex={-1}>
        <span className="submitted-mark" aria-hidden="true">
          <Icon name="check" size={28} />
        </span>
        <h1>Sent for review.</h1>
        <p>We’ll check the details and photos and reply within 2 working days. We’ll tell you by email and WhatsApp.</p>
        <ListingPill status={listing.status} side="owner" />
        <div className="submitted-card">
          <ListingPreview content={listing.content} compact />
        </div>
        <div className="submitted-actions">
          <Button onClick={() => navigate("/owner/properties")}>Back to properties</Button>
          <Button variant="secondary" onClick={() => navigate("/owner")}>Go home</Button>
        </div>
      </main>
    </div>
  );
}

/* ───────────── Calendar ───────────── */
type CalItem = { ref: string; start: number; nights: number; label: string; kind: Channel; booking?: Booking };
export function itemsFor(listing: Listing, bookings: Booking[], blocks: { id: string; listingId: string; start: number; nights: number; kind: string; note: string }[]): CalItem[] {
  if (listing.unitId)
    return ownerStays(bookings, [listing.unitId]).map((one) => ({
      ref: one.ref,
      start: one.start,
      nights: one.nights,
      kind: one.channel,
      booking: one,
      label: one.channel === "owner" ? "Owner stay" : one.channel === "blocked" ? (one.guest === "Permit expired" ? "Blocked: permit" : "Blocked") : privateGuest(one.guest),
    }));
  return blocks
    .filter((one) => one.listingId === listing.id)
    .map((one) => ({ ref: one.id, start: one.start, nights: one.nights, kind: one.kind === "owner" ? "owner" : "blocked", label: one.kind === "owner" ? "Owner stay" : "Blocked" }));
}
export function MonthCalendar({ listing, onPick }: { listing: Listing; onPick?: (item: CalItem) => void }) {
  const { bookings } = useHq();
  const { state } = useOwner();
  const [back, setBack] = useState(0);
  const first = monthStart(back);
  const last = monthStart(back - 1);
  const lead = (day(first).getDay() + 6) % 7;
  const weeks: number[] = [];
  for (let start = first - lead; start < last; start += 7) weeks.push(start);
  const items = itemsFor(listing, bookings, state.blocks);
  return (
    <div className="month-cal">
      <div className="month-cal-head">
        <IconButton icon="left" label="Previous month" disabled={back >= 2} onClick={() => setBack(back + 1)} />
        <strong role="status">{monthOf(first)}</strong>
        <IconButton icon="right" label="Next month" disabled={back <= -3} onClick={() => setBack(back - 1)} />
      </div>
      <div className="month-cal-days" aria-hidden="true">
        {[0, 1, 2, 3, 4, 5, 6].map((index) => (
          <span key={index}>{weekday(first - lead + index)}</span>
        ))}
      </div>
      <ol className="month-cal-weeks">
        {weeks.map((start) => {
          const inWeek = items.filter((one) => one.start < start + 7 && endOf(one) > start);
          return (
            <li key={start} className="month-week">
              <div className="month-week-dates">
                {[0, 1, 2, 3, 4, 5, 6].map((index) => {
                  const date = start + index;
                  const out = date < first || date >= last;
                  return (
                    <span key={index} className={`${out ? "is-out" : ""} ${date === 0 ? "is-today" : ""}`}>
                      {day(date).getDate()}
                    </span>
                  );
                })}
              </div>
              <div className="month-week-bars">
                {inWeek.map((one) => {
                  const from = Math.max(one.start, start) - start;
                  const to = Math.min(endOf(one), start + 7) - start;
                  return (
                    <button
                      key={one.ref}
                      type="button"
                      className={`month-bar is-${one.kind} ${one.start < start ? "is-cont" : ""}`}
                      style={{ gridColumn: `${from + 1} / ${to + 1}` }}
                      onClick={() => onPick?.(one)}
                      aria-label={`${one.label}, ${fullDay(one.start)} to ${fullDay(endOf(one))}, ${channels[one.kind].label}`}
                    >
                      {one.label}
                    </button>
                  );
                })}
              </div>
            </li>
          );
        })}
      </ol>
      <ul className="month-legend">
        {(["airbnb", "booking", "direct", "owner", "blocked"] as const).map((kind) => (
          <li key={kind}>
            <i className={`is-${kind}`} aria-hidden="true" />
            {channels[kind].label}
          </li>
        ))}
      </ul>
    </div>
  );
}

export function StayDialogs({ listing, open, onClose }: { listing: Listing; open: "" | "block" | "owner"; onClose: () => void }) {
  const { act, who } = useOwner();
  const { clash, showToast } = useHq();
  const [from, setFrom] = useState(14);
  const [nights, setNights] = useState(3);
  const [note, setNote] = useState("");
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

export function OwnerCalendar() {
  const { listings } = useOwner();
  const usable = listings.filter((one) => one.status !== "Draft");
  const [id, setId] = useState(usable[0]?.id ?? "");
  // The create menu in the top bar opens a panel here: ?new=block or ?new=owner.
  const [dialog, setDialog] = useState<"" | "block" | "owner">(() => {
    const asked = new URLSearchParams(window.location.search).get("new");
    return asked === "block" || asked === "owner" ? asked : "";
  });
  const [picked, setPicked] = useState<CalItem | null>(null);
  const listing = usable.find((one) => one.id === id) ?? usable[0];
  if (!listing) return <Page title="Calendar"><Empty title="Your calendar appears once a listing is sent for review." /></Page>;
  return (
    <Page
      title="Calendar"
      actions={
        <>
          <Button variant="secondary" onClick={() => setDialog("block")}>Block dates</Button>
          <Button onClick={() => setDialog("owner")}>Book an owner stay</Button>
        </>
      }
    >
      <Choose label="Property" value={listing.id} options={usable.map((one) => ({ value: one.id, label: one.content.title }))} onChange={setId} />
      <Card>
        <MonthCalendar key={listing.id} listing={listing} onPick={setPicked} />
      </Card>
      <p className="card-note">Guests show by first name and initial. Guest details are kept private.</p>
      <StayDialogs listing={listing} open={dialog} onClose={() => setDialog("")} />
      {picked?.booking && isSale(picked.booking) && <BookingPanel booking={picked.booking} onClose={() => setPicked(null)} />}
      {picked && !picked.booking?.ref.startsWith("TN") && (
        <PickedBlock item={picked} onClose={() => setPicked(null)} />
      )}
    </Page>
  );
}
function PickedBlock({ item, onClose }: { item: CalItem; onClose: () => void }) {
  const { act } = useOwner();
  const fromOwner = item.ref.startsWith("BL-b") || item.ref.startsWith("b");
  return (
    <Drawer
      title={item.label}
      icon="calendar"
      sub={plural(item.nights, "night")}
      onClose={onClose}
      footer={
        fromOwner ? (
          <div className="foot-actions">
            <Button variant="secondary" onClick={onClose}>Keep</Button>
            <Button onClick={() => act(() => (flow.removeBlock(item.ref.replace(/^BL-/, "")), onClose()))}>Open these dates</Button>
          </div>
        ) : undefined
      }
    >
      <Facts
        rows={[
          ["From", fullDay(item.start)],
          ["To", fullDay(item.start + item.nights)],
          ["Set by", fromOwner ? "You" : "The Nest"],
        ]}
      />
      {!fromOwner && <p className="card-note">Set by The Nest. Message the team to change it.</p>}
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
      <Facts
        rows={[
          ["Dates", `${fullDay(booking.start)} → ${fullDay(endOf(booking))}`],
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
export function OwnerBookings() {
  const { unitIds, state } = useOwner();
  const { bookings } = useHq();
  const [unit, setUnit] = useState("");
  const [month, setMonth] = useState("");
  // Search opens a stay here with ?selected=<ref>.
  const [open, setOpen] = useState<Booking | null>(() => {
    const ref = new URLSearchParams(window.location.search).get("selected");
    return bookings.find((one) => one.ref === ref && unitIds.includes(one.unit)) ?? null;
  });
  const months = [1, 0, -1].map((back) => ({ value: String(back), label: monthOf(monthStart(back)) }));
  const rows = bookings
    .filter((one) => unitIds.includes(one.unit) && isSale(one))
    .filter((one) => !unit || one.unit === unit)
    .filter((one) => !month || (one.start < monthStart(Number(month) - 1) && endOf(one) > monthStart(Number(month))))
    .sort((a, b) => (a.start >= 0) !== (b.start >= 0) ? (a.start >= 0 ? -1 : 1) : a.start >= 0 ? a.start - b.start : b.start - a.start);
  const title = (id: string) => state.listings.find(({ unitId }) => unitId === id)?.content.title ?? unitById(id).name;
  return (
    <Page title="Bookings" lead="Every stay in your homes. Amounts are what you earn after fees.">
      <div className="toolbar">
        <Choose label="Property" hidden value={unit} options={[{ value: "", label: "All properties" }, ...unitIds.map((id) => ({ value: id, label: title(id) }))]} onChange={setUnit} />
        <Choose label="Month" hidden value={month} options={[{ value: "", label: "Any month" }, ...months]} onChange={setMonth} />
      </div>
      <DataTable<Booking>
        caption="Your bookings"
        rows={rows}
        id={(one) => one.ref}
        selected={open?.ref}
        onOpen={setOpen}
        openLabel={(one) => `booking ${one.ref}`}
        empty="No bookings yet."
        columns={[
          { key: "property", label: "Property", cell: (one) => <span className="cell-two"><span>{title(one.unit)}</span><span>{unitById(one.unit).code}</span></span>, sort: (one) => one.unit },
          { key: "guest", label: "Guest", cell: (one) => privateGuest(one.guest) },
          { key: "dates", label: "Dates", cell: (one) => `${shortDay(one.start)} → ${shortDay(endOf(one))}`, sort: (one) => one.start },
          { key: "nights", label: "Nights", end: true, cell: (one) => one.nights },
          { key: "channel", label: "Channel", cell: (one) => <ChannelBadge channel={one.channel} /> },
          { key: "net", label: "Net to you", end: true, cell: (one) => <strong>{aed(one.state === "active" ? feeOf(one).net : 0)}</strong>, sort: (one) => feeOf(one).net },
          { key: "status", label: "Status", cell: (one) => <Chip tone={stageTone(ownerStage(one))} icon={ownerStage(one) === "Cancelled" ? "close" : "check"}>{ownerStage(one)}</Chip> },
        ]}
      />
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
export function Earnings() {
  const { legacy, me, act } = useOwner();
  const { bookings, expenses } = useHq();
  const months = [0, 1, 2, 3, 4, 5].map((back) => ownerMonth(bookings, legacy, back, expenses));
  const [openBack, setOpenBack] = useState(1);
  const [changing, setChanging] = useState(false);
  const picked = months.find(({ back }) => back === openBack)!;
  // Real statements for the months the sample bookings cover, estimates before that.
  const sheet = picked.back <= 2 ? statementFor(bookings, legacy, picked.back, expenses) : asStatement(picked);
  const payout = me.app.payout;
  return (
    <Page title="Earnings & payouts" lead={`Payouts go out by the 10th of each month. Next: ${nextPayout.date}.`}>
      {!legacy.units.length && <p className="inline-note tone-info"><Icon name="info" size={16} />Earnings show here once your first listing is live and booked.</p>}
      <ul className="month-cards">
        {months.map((one) => (
          <li key={one.back}>
            <button type="button" className={`month-card ${openBack === one.back ? "is-open" : ""}`} aria-pressed={openBack === one.back} onClick={() => setOpenBack(one.back)}>
              <span className="month-card-head">
                <strong>{one.month}</strong>
                <Chip tone={one.status === "Paid" ? "success" : one.status === "Approved" ? "info" : "neutral"} icon={one.status === "Draft" ? "edit" : "check"}>
                  {one.status === "Paid" ? `Paid on ${one.paidOn}` : one.status === "Approved" ? `Approved · pays ${nextPayout.date.replace(" 2027", "")}` : "Draft · month in progress"}
                </Chip>
              </span>
              <Waterfall gross={one.gross} fees={one.fees} expenses={one.expenses} net={one.net} />
              {one.sample && <small className="card-note">Sample estimate</small>}
            </button>
          </li>
        ))}
      </ul>
      <div className="hq-grid">
        <Card
          className="span-8"
          title={`Statement: ${picked.month}`}
          action={
            <Button variant="secondary" onClick={() => downloadStatement(legacy, sheet)}>
              <Icon name="download" size={16} />
              PDF
            </Button>
          }
        >
          <StatementSheet owner={legacy} statement={sheet} />
        </Card>
        <Card className="span-4" title="Payout details">
          {payout.later || !payout.iban ? (
            <p className="inline-note tone-warning"><Icon name="alert" size={16} />No bank details yet. We need them before your first payout.</p>
          ) : (
            <Facts rows={[["Bank", payout.bank], ["Account holder", payout.holder], ["IBAN", <span className="mono">{maskIban(payout.iban)}</span>], ["Currency", payout.currency]]} />
          )}
          <Button variant="secondary" onClick={() => act(() => setChanging(true))}>
            {payout.iban ? "Change bank details" : "Add bank details"}
          </Button>
          <p className="card-note">Changes are checked with a code and verified before the next payout.</p>
        </Card>
      </div>
      {changing && <BankPanel onClose={() => setChanging(false)} />}
    </Page>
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
      <Dialog title="Confirm it’s you" onClose={onClose}>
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
      </Dialog>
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
}: {
  ownerId: string;
  side: "owner" | "team";
  author: string;
  readOnly?: boolean;
  act?: (run: () => void) => void;
}) {
  const state = useFlow();
  const about = side === "owner" ? new URLSearchParams(window.location.search).get("about") ?? "" : "";
  const [text, setText] = useState(about ? `About booking ${about}: ` : "");
  const [file, setFile] = useState("");
  const picker = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLOListElement>(null);
  const thread = state.messages.filter((one) => one.ownerId === ownerId);
  useEffect(() => {
    if (!readOnly) flow.seeMessages(ownerId, side);
    list.current?.scrollTo({ top: list.current.scrollHeight });
  }, [thread.length]);
  return (
    <div className="thread">
      <ol className="thread-list" aria-label="Messages" ref={list} tabIndex={0}>
        {thread.map((one) => (
          <li key={one.id} className={one.from === side ? "is-mine" : ""}>
            <p className="thread-who">{one.who}</p>
            <div className="thread-bubble">
              <p>{one.text}</p>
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
    </div>
  );
}
export function Messages() {
  const { me, act, who, readOnly } = useOwner();
  return (
    <Page title="Messages" lead="Your line to The Nest team. We reply within a few hours, 9:00–21:00 Dubai time.">
      <Card>
        <Thread ownerId={me.id} side="owner" author={who} readOnly={readOnly} act={act} />
      </Card>
    </Page>
  );
}

/* ───────────── Documents ───────────── */
export function Documents() {
  const { me, listings } = useOwner();
  const { showToast } = useHq();
  const app = me.app;
  const row = (name: string, file: string, chip: ReactNode, action?: ReactNode) => (
    <li key={name + file}>
      <Icon name="document" size={18} />
      <span className="doc-main">
        <strong>{name}</strong>
        <small>{file || "Not uploaded"}</small>
      </span>
      {chip}
      {action}
    </li>
  );
  return (
    <Page title="Documents" lead="Everything we hold for you. IDs are encrypted and only the approvals team can open them.">
      <Card title="Agreement">
        <ul className="doc-list">
          {row(
            "Management agreement",
            app.agreement.signedOn !== undefined ? `Signed by ${app.agreement.name} on ${fullDay(app.agreement.signedOn)}` : "",
            app.agreement.agreed ? <Chip tone="success" icon="check">Signed</Chip> : <Chip tone="warning" icon="alert">Not signed</Chip>,
            <Button variant="secondary" onClick={() => showToast({ message: "Agreement PDF downloaded (sample)." })}><Icon name="download" size={16} />PDF</Button>,
          )}
        </ul>
      </Card>
      <Card title="Identity">
        <ul className="doc-list">
          {app.identity.kind === "Emirates ID" ? (
            <>
              {row("Emirates ID, front", app.identity.front, app.identity.front ? <Chip tone="success" icon="check">Verified</Chip> : <Chip tone="warning" icon="alert">Missing</Chip>)}
              {row("Emirates ID, back", app.identity.back, app.identity.back ? <Chip tone="success" icon="check">Verified</Chip> : <Chip tone="warning" icon="alert">Missing</Chip>)}
            </>
          ) : (
            row("Passport", app.identity.passport, <Chip tone="success" icon="check">Verified</Chip>)
          )}
          {app.about.type === "Company" && row("Trade licence", app.about.licence, <Chip tone="info" icon="clock">Expires Mar 2027</Chip>)}
        </ul>
      </Card>
      {listings
        .filter(({ status }) => status !== "Draft")
        .map((one) => (
          <Card key={one.id} title={one.content.title} action={<Link className="hq-link" to={`/owner/properties/${one.id}/documents`}>Manage</Link>}>
            <ul className="doc-list">
              {row(`DET permit ${one.content.permitNumber}`, one.content.permitFile, permitChip(one.content))}
              {row("Title deed or tenancy + NOC", one.content.deedFile, one.content.deedFile ? <Chip tone="success" icon="check">On file</Chip> : <Chip tone="warning" icon="alert">Missing</Chip>)}
            </ul>
          </Card>
        ))}
    </Page>
  );
}

