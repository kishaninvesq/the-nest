import { useEffect, useState } from "react";
import { aed, day, fromInput, fullDay, inputDay, monthStart, percent, performance, plural, shortDay, weekday } from "../hq/data";
import {
  bedKinds,
  changedGroups,
  checkInMethods,
  flow,
  listingById,
  permitDays,
  photoSrc,
  type ListingContent,
} from "../hq/flow";
import { FileField, ListingPill, ListingPreview, PhotoManager, Stepper } from "../hq/flowUi";
import { useHq } from "../hq/store";
import { Card, Choose, Empty, Facts, FormPanel, Input, Ring, Split, Switch, useRoomy, useTabInView, type Tone } from "../hq/ui";
import { Button, Icon, IconButton, type IconName } from "../nest";
import { Link, navigate } from "../router";
import { feeOf, upcomingSales, useOwner } from "./context";
import { itemsFor, monthName, rateOn, type CalItem } from "./nights";
import { averageOf, Fortnight, Says, Stays } from "./parts";
import { MonthCalendar, permitChip, Picked, StayDialogs } from "./Screens";
import { WindowKey } from "./Street";
import { stepForField } from "./Wizard";

const tabs = [
  ["", "Overview"],
  ["calendar", "Calendar"],
  ["rates", "Rates"],
  ["listing", "Listing"],
  ["photos", "Photos"],
  ["rules", "Rules & check-in"],
  ["documents", "Documents"],
  ["reviews", "Reviews"],
] as const;

export function ManageProperty({ id, tab }: { id: string; tab: string }) {
  const { state, me, act, who } = useOwner();
  const { bookings, reviews, showToast } = useHq();
  const listing = listingById(state, id);
  const [back, setBack] = useState(0);
  const [dialog, setDialog] = useState<{ kind: "block" | "owner"; on?: number } | null>(null);
  const plan = (kind: "block" | "owner", on?: number) => act(() => setDialog({ kind, on }));
  const [picked, setPicked] = useState<CalItem | null>(null);
  const nav = useTabInView<HTMLElement>(tab);
  useEffect(() => {
    if (listing && (listing.status === "Draft" || listing.status === "Changes requested"))
      navigate(`/owner/properties/${id}/edit/${listing.status === "Draft" ? "basics" : stepForField(listing.comments[0]?.field ?? "")}`, { replace: true });
  }, [listing?.status]);
  if (!listing || listing.ownerId !== me.id) return <Empty title="This property isn’t in your account." />;
  const c = listing.content;
  const live = listing.status === "Live";
  const current = tabs.find(([key]) => key === tab) ?? tabs[0];
  const unitIds = listing.unitId ? [listing.unitId] : [];
  const upcoming = upcomingSales(bookings, unitIds);
  const now = performance(bookings, monthStart(0), monthStart(-1), (one) => unitIds.includes(one.unit), 1);
  const earned = upcoming.filter((one) => one.start < 31).reduce((sum, one) => sum + feeOf(one).net, 0);
  const mine = reviews.filter((one) => one.unit === listing.unitId);
  const days = permitDays(c);
  const inReview = listing.status === "Submitted" || listing.status === "In review";
  const todo: { tone: Tone; icon: IconName; text: string; action: string; to: string }[] = [];
  if (days !== null && days <= 60)
    todo.push({
      tone: days < 30 ? "error" : "warning",
      icon: "alert",
      text: `${days < 0 ? "The permit has run out." : `The permit ends in ${plural(days, "day")}.`} Send us the renewed one.`,
      action: "Upload permit",
      to: "documents",
    });
  if (listing.pending?.state === "Changes requested") todo.push({ tone: "warning", icon: "chat", text: "Our team asked for changes to your edits.", action: "Open", to: "listing" });
  if (c.photos.length < 15) todo.push({ tone: "info", icon: "camera", text: `Homes with 15 photos get more bookings. This one has ${c.photos.length}.`, action: "Add photos", to: "photos" });
  return (
    <Split
      className="manage"
      side={
        <>
      <div className="manage-head">
        <div className="manage-cover">{c.photos[0] && <img src={photoSrc(c.photos[0].src)} alt="" />}</div>
        <div className="manage-title">
          <h3>{c.title}</h3>
          <p>
            {c.building}
            {c.unitNumber && ` · Unit ${c.unitNumber}`} · {c.type} · {c.guests} guests
          </p>
          <ListingPill status={listing.status} side="owner" pending={listing.pending?.state} />
        </div>
        <div className="manage-actions">
          {live && (
            <Button variant="secondary" onClick={() => navigate(`/listing/${listing.id}`)}>
              <Icon name="globe" size={16} />
              View on website
            </Button>
          )}
          {(live || listing.status === "Paused") && (
            <Button
              variant="secondary"
              onClick={() =>
                act(() => {
                  flow.setListingStatus(id, who, live ? "Paused" : "Live");
                  showToast({ message: live ? "Listing paused. It’s hidden from guests, and booked stays go ahead." : "Listing resumed. Guests can book it again." });
                })
              }
            >
              <Icon name={live ? "clock" : "check"} size={16} />
              {live ? "Pause listing" : "Resume listing"}
            </Button>
          )}
        </div>
      </div>
      {listing.status === "Blocked" && (
        <p className="inline-note tone-error">
          <Icon name="lock" size={16} />
          Blocked: {listing.reason ?? "Message the team to find out why."}{" "}
          {days !== null && days < 0 && <Link to={`/owner/properties/${id}/documents`}>Upload the new permit</Link>}
        </p>
      )}
      {inReview && (
        <p className="inline-note tone-info">
          <Icon name="clock" size={16} />
          With our team for review. We reply within 2 working days, and you can’t edit it until then.
        </p>
      )}
      <nav ref={nav} className="hq-tabs" aria-label="Property sections">
        {tabs.map(([key, label]) => (
          <Link key={key} to={`/owner/properties/${id}${key && `/${key}`}`} aria-current={current[0] === key ? "page" : undefined}>
            {label}
          </Link>
        ))}
      </nav>
        </>
      }
    >
      {current[0] === "" && (
        <>
          {listing.unitId && (
            <>
              <dl className="figures">
                <div>
                  <dt>Booked in {monthName(0)}</dt>
                  <dd>{percent(now.occupancy)}</dd>
                </div>
                <div>
                  <dt>Your next 30 days</dt>
                  <dd>{aed(earned)}</dd>
                </div>
                <div>
                  <dt>Nightly rate</dt>
                  <dd>{aed(c.base)}</dd>
                </div>
                <div>
                  <dt>{mine.length ? `Rating, ${plural(mine.length, "review")}` : "No reviews yet"}</dt>
                  <dd>{mine.length ? averageOf(mine).toFixed(1) : "—"}</dd>
                </div>
              </dl>
              <section className="home-part" aria-labelledby="fortnight-title">
                <header>
                  <h3 id="fortnight-title">The next two weeks</h3>
                  <WindowKey />
                </header>
                <Fortnight items={itemsFor(listing, bookings, state.blocks)} />
                <small className="home-card-dates">
                  <span>Tonight</span>
                  <span>{shortDay(13)}</span>
                </small>
              </section>
            </>
          )}
          <div className="manage-pair">
          {todo.length > 0 && (
            <section className="home-part" aria-labelledby="todo-title">
              <header>
                <h3 id="todo-title">To do</h3>
              </header>
              <ul className="todo-list">
                {todo.map(({ tone, icon, text, action, to }) => (
                  <li key={text} className={`tone-${tone}`}>
                    <Icon name={icon} size={18} />
                    <p>{text}</p>
                    <Button variant="secondary" onClick={() => navigate(`/owner/properties/${id}/${to}`)}>
                      {action}
                    </Button>
                  </li>
                ))}
              </ul>
            </section>
          )}
          <section className="home-part" aria-labelledby="upcoming-title">
            <header>
              <h3 id="upcoming-title">Next at your door</h3>
            </header>
            {upcoming.length ? <Stays oneHome rows={upcoming.slice(0, 5)} onOpen={(one) => setPicked({ ref: one.ref, start: one.start, nights: one.nights, kind: one.channel, label: "", booking: one })} /> : <p className="home-quiet">No stays booked yet.</p>}
          </section>
          </div>
        </>
      )}
      {current[0] === "calendar" && (
        <section className="home-part" aria-labelledby="calendar-title">
          <header>
            <h3 id="calendar-title">Calendar</h3>
            <span className="card-actions">
              <Button variant="secondary" onClick={() => plan("block")}>Block dates</Button>
              <Button onClick={() => plan("owner")}>Book an owner stay</Button>
            </span>
          </header>
          <MonthCalendar listing={listing} back={back} onBack={setBack} onPick={setPicked} onFree={(on) => plan("owner", on)} />
          <WindowKey />
        </section>
      )}
      {current[0] === "rates" && <RatesTab id={id} />}
      {current[0] === "listing" && <ListingTab id={id} />}
      {current[0] === "photos" && <PhotosTab id={id} />}
      {current[0] === "rules" && <RulesTab id={id} />}
      {current[0] === "documents" && <DocumentsTab id={id} />}
      {current[0] === "reviews" && (
        <section className="home-part" aria-labelledby="reviews-title">
          <header>
            <h3 id="reviews-title">What guests say</h3>
            {mine.length > 0 && (
              <p className="says-score">
                <strong>{averageOf(mine).toFixed(1)}</strong> out of 5, from {plural(mine.length, "review")}
              </p>
            )}
          </header>
          {mine.length ? <Says rows={mine} /> : <p className="home-quiet">No reviews yet. They show here after guests check out.</p>}
        </section>
      )}
      {dialog && <StayDialogs listing={listing} open={dialog.kind} start={dialog.on} onClose={() => setDialog(null)} />}
      {picked && <Picked item={picked} onClose={() => setPicked(null)} />}
    </Split>
  );
}

/** Saves edits the right way for the listing's state, and says what happened. */
function useSave(id: string) {
  const { state, act, who } = useOwner();
  const { showToast } = useHq();
  const listing = listingById(state, id)!;
  return (patch: Partial<ListingContent>) =>
    act(() => {
      if (listing.status === "Submitted" || listing.status === "In review") {
        showToast({ message: "It’s with our team for review. You can edit again after we reply." });
        return;
      }
      const { pending } = flow.editLive(id, who, patch);
      showToast({
        message: pending.length
          ? `Sent for review: ${pending.join(", ")}. Your live listing stays as it is until we approve.`
          : "Saved. Live on every channel now.",
      });
    });
}

function PendingBanner({ id }: { id: string }) {
  const { state, act, who } = useOwner();
  const listing = listingById(state, id)!;
  if (!listing.pending) return null;
  const asked = listing.pending.state === "Changes requested";
  return (
    <div className={`request-card tone-${asked ? "warning" : "info"}`}>
      <Icon name={asked ? "chat" : "clock"} size={18} />
      <div>
        <strong>{asked ? "Our team asked for changes" : "Changes need review"}</strong>
        <p>
          {asked ? "Fix the comments below and save again." : `Waiting for review: ${listing.pending.fields.join(", ")}.`} Your live listing stays as it is until we approve.
        </p>
        {listing.comments.length > 0 && (
          <ul>
            {listing.comments.map((one) => (
              <li key={one.id}>{one.text}</li>
            ))}
          </ul>
        )}
        <Button variant="ghost" onClick={() => act(() => flow.discardPending(id, who))}>
          Withdraw my edits
        </Button>
      </div>
    </div>
  );
}

function ListingTab({ id }: { id: string }) {
  const { state } = useOwner();
  const listing = listingById(state, id)!;
  const base = listing.pending?.content ?? listing.content;
  const [draft, setDraft] = useState(base);
  const save = useSave(id);
  const changed = changedGroups(listing.pending?.content ?? listing.content, draft);
  const set = (patch: Partial<ListingContent>) => setDraft({ ...draft, ...patch });
  const roomy = useRoomy();
  return (
    <div className="hq-stack">
      <PendingBanner id={id} />
      <p className="inline-note tone-info">
        <Icon name="info" size={16} />
        Title, description, address and capacity changes need review. The live version stays until we approve them.
      </p>
      <div className="hq-grid">
        <div className={`${roomy ? "span-7" : "span-12"} hq-stack`}>
        <Card title="Title & description">
          <Input label="Title" hint={`${draft.title.length} of 50 characters`}>
            {(fieldId) => <input id={fieldId} maxLength={50} value={draft.title} onChange={(event) => set({ title: event.target.value })} />}
          </Input>
          <Input label="Description" hint={`${draft.description.length} of 1,000 characters`}>
            {(fieldId) => <textarea id={fieldId} rows={6} maxLength={1000} value={draft.description} onChange={(event) => set({ description: event.target.value })} />}
          </Input>
          {[0, 1, 2].map((index) => (
            <Input key={index} label={`Highlight ${index + 1}`}>
              {(fieldId) => (
                <input id={fieldId} maxLength={40} value={draft.highlights[index] ?? ""} onChange={(event) => set({ highlights: draft.highlights.map((one, at) => (at === index ? event.target.value : one)) })} />
              )}
            </Input>
          ))}
        </Card>
        <Card title="Rooms & guests">
          <Stepper label="Maximum guests" value={draft.guests} min={1} max={10} onChange={(guests) => set({ guests })} />
          {draft.beds.map((bed, index) => (
            <div key={index} className="bed-row">
              <Choose label={`Bed ${index + 1} type`} hidden value={bed.kind} options={bedKinds} onChange={(kind) => set({ beds: draft.beds.map((one, at) => (at === index ? { ...one, kind } : one)) })} />
              <Stepper label={`${bed.kind} beds`} value={bed.count} min={1} max={4} onChange={(count) => set({ beds: draft.beds.map((one, at) => (at === index ? { ...one, count } : one)) })} />
              <IconButton icon="close" label={`Remove bed ${index + 1}`} onClick={() => set({ beds: draft.beds.filter((_, at) => at !== index) })} />
            </div>
          ))}
          <Button variant="ghost" onClick={() => set({ beds: [...draft.beds, { kind: "Sofa bed", count: 1 }] })}>
            <Icon name="plus" size={14} /> Add a bed
          </Button>
          <Stepper label="Bathrooms" value={draft.bathrooms} min={1} max={5} onChange={(bathrooms) => set({ bathrooms })} />
        </Card>
        </div>
        {/* There is room to see it change while you type. */}
        {roomy && (
          <Card className="span-5" title="Guests will see">
            <ListingPreview content={draft} device="mobile" />
          </Card>
        )}
      </div>
      <div className="save-bar">
        <p role="status">{changed.length ? `Changed: ${changed.join(", ")}. These need review.` : "No changes yet."}</p>
        <Button variant="secondary" disabled={!changed.length} onClick={() => setDraft(base)}>Undo</Button>
        <Button disabled={!changed.length} onClick={() => save({ title: draft.title, description: draft.description, highlights: draft.highlights, guests: draft.guests, beds: draft.beds, bathrooms: draft.bathrooms })}>
          Send changes for review
        </Button>
      </div>
    </div>
  );
}

function PhotosTab({ id }: { id: string }) {
  const { state } = useOwner();
  const listing = listingById(state, id)!;
  const base = (listing.pending?.content ?? listing.content).photos;
  const [photos, setPhotos] = useState(base);
  const save = useSave(id);
  const changed = JSON.stringify(photos) !== JSON.stringify(base);
  const missing = photos.filter(({ alt }) => !alt.trim()).length;
  return (
    <div className="hq-stack">
      <PendingBanner id={id} />
      <Card title="Photos">
        <PhotoManager photos={photos} onChange={setPhotos} comments={listing.comments} />
      </Card>
      <div className="save-bar">
        <p role="status">
          {missing ? `Describe ${plural(missing, "photo")} before sending.` : photos.length < 8 ? "At least 8 photos are needed." : changed ? "Photo changes need review." : "No changes yet."}
        </p>
        <Button variant="secondary" disabled={!changed} onClick={() => setPhotos(base)}>Undo</Button>
        <Button disabled={!changed || !!missing || photos.length < 8} onClick={() => save({ photos })}>
          Send photos for review
        </Button>
      </div>
    </div>
  );
}

function RulesTab({ id }: { id: string }) {
  const { state } = useOwner();
  const listing = listingById(state, id)!;
  const [draft, setDraft] = useState(listing.content);
  const save = useSave(id);
  const set = (patch: Partial<ListingContent>) => setDraft({ ...draft, ...patch });
  return (
    <div className="hq-stack">
      <p className="inline-note tone-success">
        <Icon name="check" size={16} />
        Rule and check-in changes go live straight away.
      </p>
      <div className="hq-grid">
      <Card className="span-6" title="House rules">
        <div className="form-grid">
          <Choose label="Check-in from" value={draft.checkIn} options={["12:00", "13:00", "14:00", "15:00", "16:00", "17:00"]} onChange={(checkIn) => set({ checkIn })} />
          <Choose label="Checkout by" value={draft.checkOut} options={["10:00", "11:00", "12:00"]} onChange={(checkOut) => set({ checkOut })} />
        </div>
        <div className="rule-toggles">
          {([
            ["parties", "Parties and events allowed"],
            ["smoking", "Smoking allowed"],
            ["pets", "Pets allowed"],
          ] as const).map(([key, label]) => (
            <label key={key} className="switch-label">
              <Switch label={label} on={draft[key]} onChange={(on) => set({ [key]: on })} />
              {label}
            </label>
          ))}
        </div>
        <Input label="House rules">{(fieldId) => <textarea id={fieldId} rows={3} value={draft.houseRules} onChange={(event) => set({ houseRules: event.target.value })} />}</Input>
      </Card>
      <Card className="span-6" title="Check-in">
        <fieldset className="choice-row">
          <legend>How guests get in</legend>
          {checkInMethods.map((method) => (
            <label key={method} className={`choice ${draft.method === method ? "is-on" : ""}`}>
              <input type="radio" name="method" checked={draft.method === method} onChange={() => set({ method })} />
              {method}
            </label>
          ))}
        </fieldset>
        <Input label="Private access instructions" hint="Shown to guests only after their ID is approved.">
          {(fieldId) => <textarea id={fieldId} rows={4} value={draft.access} onChange={(event) => set({ access: event.target.value })} />}
        </Input>
      </Card>
      </div>
      <div className="save-bar">
        <p />
        <Button
          onClick={() =>
            save({ checkIn: draft.checkIn, checkOut: draft.checkOut, parties: draft.parties, smoking: draft.smoking, pets: draft.pets, houseRules: draft.houseRules, method: draft.method, access: draft.access })
          }
        >
          Save
        </Button>
      </div>
    </div>
  );
}

function RatesTab({ id }: { id: string }) {
  const { state, me, act } = useOwner();
  const listing = listingById(state, id)!;
  const [draft, setDraft] = useState(listing.content);
  const [editing, setEditing] = useState<number | null>(null);
  const [price, setPrice] = useState(0);
  const save = useSave(id);
  const managed = me.mode === "Fully managed";
  const dates = Array.from({ length: 35 }, (_, index) => index);
  const field = (label: string, key: "base" | "weekend" | "minStay" | "cleaningFee", prefix = "AED") => (
    <Input label={label}>
      {(fieldId) => (
        <span className="affix-field">
          {prefix && <span aria-hidden="true">{prefix}</span>}
          <input id={fieldId} type="number" min={key === "minStay" ? 1 : 0} disabled={managed} value={draft[key]} onChange={(event) => setDraft({ ...draft, [key]: Math.max(0, Number(event.target.value)) })} />
        </span>
      )}
    </Input>
  );
  return (
    <div className="hq-stack">
      {managed && (
        <p className="inline-note tone-info">
          <Icon name="lock" size={16} />
          Managed by The Nest. Our revenue team sets prices and minimum stays for your home. You can still block dates and book owner stays.
        </p>
      )}
      <Card title="Rules">
        <div className="form-grid">
          {field("Base nightly rate", "base")}
          {field("Weekend rate (Fri, Sat)", "weekend")}
          {field("Minimum stay (nights)", "minStay", "")}
          {field("Cleaning fee", "cleaningFee")}
        </div>
        {!managed && (
          <Button onClick={() => save({ base: draft.base, weekend: draft.weekend, minStay: draft.minStay, cleaningFee: draft.cleaningFee })}>Save rates</Button>
        )}
      </Card>
      <Card title="Rate calendar" action={<small>Next 5 weeks{managed ? " · read-only" : " · choose a night to change it"}</small>}>
        <div className="rate-cal">
          {dates.map((date) => {
            const { rate, own } = rateOn(listing, date);
            return (
              <button
                key={date}
                type="button"
                className={`rate-day ${own ? "is-own" : ""} ${[5, 6].includes(day(date).getDay()) ? "is-weekend" : ""}`}
                disabled={managed}
                onClick={() => {
                  setEditing(date);
                  setPrice(rate);
                }}
                aria-label={`${fullDay(date)}: ${aed(rate)}${own ? ", set by you" : ""}`}
              >
                <small>{weekday(date)}</small>
                <b>{day(date).getDate()}</b>
                <span>{rate}</span>
              </button>
            );
          })}
        </div>
      </Card>
      {editing !== null && (
        <FormPanel
          title={`Price for ${fullDay(editing)}`}
          icon="tag"
          sub={listing.content.title}
          submit="Set price"
          disabled={price < 100}
          onClose={() => setEditing(null)}
          onSubmit={() => act(() => (flow.setOverride(id, editing, price), setEditing(null)))}
          extra={
            listing.overrides[String(editing)] ? (
              <Button variant="ghost" onClick={() => act(() => (flow.setOverride(id, editing, null), setEditing(null)))}>
                Back to the usual rate
              </Button>
            ) : undefined
          }
        >
          <Input label="Nightly rate (AED)" hint="At least AED 100.">{(fieldId) => <input id={fieldId} type="number" min={100} value={price} onChange={(event) => setPrice(Number(event.target.value))} />}</Input>
        </FormPanel>
      )}
    </div>
  );
}

function DocumentsTab({ id }: { id: string }) {
  const { state } = useOwner();
  const listing = listingById(state, id)!;
  const c = listing.pending?.content ?? listing.content;
  const [permit, setPermit] = useState({ number: c.permitNumber, expiry: c.permitExpiry, file: c.permitFile });
  const save = useSave(id);
  const days = permitDays(listing.content);
  const share = days === null ? 0 : Math.max(0, Math.min(1, days / 365));
  const reminders = [60, 30, 7];
  const changed = permit.number !== c.permitNumber || permit.expiry !== c.permitExpiry || permit.file !== c.permitFile;
  return (
    <div className="hq-stack">
      <PendingBanner id={id} />
      <div className="hq-grid">
        <Card className="span-5" title="DET holiday home permit">
          <div className="permit-ring">
            <Ring value={share} size={88} tone={days === null || days < 0 ? "error" : days <= 60 ? "warning" : "success"} label={days === null ? "No permit" : days < 0 ? "Expired" : `${days} days left`}>
              <strong>{days === null ? "—" : days < 0 ? "0" : days}</strong>
              <small>days</small>
            </Ring>
            <div>
              {permitChip(listing.content)}
              <Facts rows={[["Number", listing.content.permitNumber || "—"], ["Valid until", listing.content.permitExpiry ? fullDay(fromInput(listing.content.permitExpiry)) : "—"]]} />
            </div>
          </div>
          <p className="field-title">Reminders</p>
          <ul className="plain-list">
            {reminders.map((left) => (
              <li key={left}>
                <span>{left} days before expiry · email and WhatsApp</span>
                {days !== null && days <= left ? <small>Sent</small> : <small>Scheduled</small>}
              </li>
            ))}
          </ul>
        </Card>
        <Card className="span-7" title="Upload a renewed permit">
          <div className="form-grid">
            <Input label="Permit number">{(fieldId) => <input id={fieldId} value={permit.number} onChange={(event) => setPermit({ ...permit, number: event.target.value })} />}</Input>
            <Input label="New expiry date">{(fieldId) => <input id={fieldId} type="date" min={inputDay(1)} value={permit.expiry} onChange={(event) => setPermit({ ...permit, expiry: event.target.value })} />}</Input>
          </div>
          <FileField label="DET permit" required value={permit.file} onChange={(file) => setPermit({ ...permit, file })} />
          <Button disabled={!changed || !permit.file || !permit.expiry} onClick={() => save({ permitNumber: permit.number, permitExpiry: permit.expiry, permitFile: permit.file })}>
            Send for review
          </Button>
          <p className="card-note">We check every permit before it counts. Your listing stays as it is meanwhile.</p>
          <ul className="doc-list">
            <li>
              <Icon name="document" size={18} />
              <span className="doc-main">
                <strong>Title deed or tenancy + NOC</strong>
                <small>{listing.content.deedFile || "Not uploaded"}</small>
              </span>
            </li>
            {listing.content.approvalFile && (
              <li>
                <Icon name="document" size={18} />
                <span className="doc-main">
                  <strong>Building approval</strong>
                  <small>{listing.content.approvalFile}</small>
                </span>
              </li>
            )}
          </ul>
        </Card>
      </div>
    </div>
  );
}
