import { useState, type FormEvent } from "react";
import {
  bookingStay,
  cancellationLine,
  count,
  dayKey,
  fees,
  fromKey,
  guestDetail,
  isStay,
  longStay,
  nightsIn,
  personName,
  quote,
  refundFor,
  shortDate,
  stayDates,
  stayRules,
  studioBySlug,
  type Booking,
  type DateRange,
} from "../booking";
import { Dialog, RangeCalendar } from "../controls";
import { downloadReceipt } from "../downloads";
import {
  BrowsePage,
  ErrorSummary,
  Notice,
  SelectField,
  StatusBadge,
  TextField,
  type Errors,
} from "../journey";
import { Button, Icon, LinkButton, Photo, price, whatsapp } from "../nest";
import { Link, previewState } from "../router";
import { useSite } from "../store";

export function MissingBooking() {
  return (
    <BrowsePage className="shell not-found">
      <h1>We can’t find that booking.</h1>
      <p>
        Bookings made in this preview are kept in one browser tab. Look yours up on the{" "}
        <Link to="/manage-booking">manage my booking</Link> page.
      </p>
    </BrowsePage>
  );
}

function FindBooking() {
  const { findBooking, setManaging } = useSite();
  const [reference, setReference] = useState("");
  const [contact, setContact] = useState("");
  const [errors, setErrors] = useState<Errors>({});
  const [attempt, setAttempt] = useState(0);
  function submit(event: FormEvent) {
    event.preventDefault();
    const found: Errors = {};
    if (!reference.trim()) found["find-ref"] = "Enter your booking reference, e.g. TN-48213.";
    if (!contact.trim())
      found["find-contact"] = "Enter the email or WhatsApp number you booked with.";
    if (!Object.keys(found).length) {
      const booking = findBooking(reference.trim().toUpperCase());
      const digits = contact.replace(/\D/g, "");
      const matches =
        booking &&
        (booking.email.toLowerCase() === contact.trim().toLowerCase() ||
          (digits.length > 5 &&
            booking.phone.replace(/\D/g, "").endsWith(digits.replace(/^0+/, ""))));
      if (matches) return setManaging(booking.ref);
      found["find-ref"] =
        "We couldn’t find a booking with those details. Check the reference in your confirmation email.";
    }
    setErrors(found);
    setAttempt(attempt + 1);
  }
  return (
    <form className="find-booking" noValidate onSubmit={submit}>
      <h1>Find your booking</h1>
      <ErrorSummary errors={errors} attempt={attempt} />
      <TextField
        id="find-ref"
        label="Booking reference"
        required
        placeholder="e.g. TN-48213"
        autoComplete="off"
        value={reference}
        error={errors["find-ref"]}
        onValue={setReference}
      />
      <TextField
        id="find-contact"
        label="Email or WhatsApp number"
        required
        autoComplete="email"
        value={contact}
        error={errors["find-contact"]}
        onValue={setContact}
      />
      <Button type="submit" className="btn-wide">
        Find booking
      </Button>
      <p>
        Can’t find your reference?{" "}
        <a
          href={whatsapp("Hello The Nest, I can’t find my booking reference.")}
          target="_blank"
          rel="noreferrer"
        >
          Ask on WhatsApp
        </a>
      </p>
      <p className="section-note">Preview: try TN-48213 with sarah@email.com.</p>
    </form>
  );
}

function CancelDialog({ booking, onClose }: { booking: Booking; onClose: () => void }) {
  const { saveBooking } = useSite();
  const [reason, setReason] = useState("");
  const studio = studioBySlug(booking.slug)!;
  const refund = refundFor(booking.paid, bookingStay(booking).start);
  return (
    <Dialog title={`Cancel your stay at ${studio.name}?`} onClose={onClose}>
      <p className="dialog-intro">
        {refund ? "You’ll get back" : "This stay is past its refund date"}
      </p>
      <p className="refund-amount">{price(refund, "AED")}</p>
      {refund > 0 && (
        <p className="section-note">
          Refunded to your {booking.method} within {stayRules.refundWorkingDays} working days.
        </p>
      )}
      <SelectField
        id="cancel-reason"
        label="Why are you cancelling?"
        hint="Optional"
        placeholder="Choose a reason"
        options={["My plans changed", "I found another place", "I booked the wrong dates", "Other"]}
        value={reason}
        onValue={setReason}
      />
      <div className="dialog-actions">
        <Button
          variant="dark"
          onClick={() => {
            saveBooking({ ...booking, cancelled: { refund }, changeRequest: undefined });
            onClose();
          }}
        >
          Cancel booking
        </Button>
        <Button onClick={onClose}>Keep my booking</Button>
      </div>
    </Dialog>
  );
}

function ChangeDialog({ booking, onClose }: { booking: Booking; onClose: () => void }) {
  const { saveBooking } = useSite();
  const studio = studioBySlug(booking.slug)!;
  const current = bookingStay(booking);
  const [range, setRange] = useState<DateRange>(current);
  const stay = isStay(range) ? range : null;
  const same = stay && dayKey(stay.start) === booking.start && dayKey(stay.end) === booking.end;
  const difference = stay ? quote(studio, nightsIn(stay), booking.extras).total - booking.paid : 0;
  return (
    <Dialog title="Request a date change" className="wide-dialog" onClose={onClose}>
      <RangeCalendar range={range} onChange={setRange} studio={studio} />
      <div className="change-foot">
        <p role="status">
          {!stay || same ? (
            "Choose your new check-in and check-out."
          ) : (
            <>
              <strong>{longStay(stay)}</strong>
              {difference > 0 && `${price(difference, "AED")} more to pay`}
              {difference < 0 && `${price(-difference, "AED")} back to you`}
              {difference === 0 && "No change in price"}
            </>
          )}
        </p>
        <Button
          disabled={!stay || !!same}
          onClick={() => {
            if (!stay) return;
            saveBooking({
              ...booking,
              changeRequest: { start: dayKey(stay.start), end: dayKey(stay.end), difference },
            });
            onClose();
          }}
        >
          Request these dates
        </Button>
      </div>
    </Dialog>
  );
}

function Dashboard({ booking }: { booking: Booking }) {
  const { setManaging } = useSite();
  const [modal, setModal] = useState(() => {
    const asked = previewState();
    return asked === "cancel" || asked === "change" ? asked : "";
  });
  const studio = studioBySlug(booking.slug)!;
  const stay = bookingStay(booking);
  const { cancelled, changeRequest, idsReceived } = booking;
  return (
    <div className="shell dashboard">
      <header>
        <Photo name={studio.img} position={studio.position} alt="" />
        <div>
          <p className="property-number">
            Ref {booking.ref} · {stayDates(stay)}
          </p>
          <h1>{studio.name}</h1>
          <StatusBadge status={cancelled ? "cancelled" : idsReceived ? "confirmed" : "awaiting"} />
        </div>
        <button type="button" className="edit-link" onClick={() => setManaging("")}>
          Find another booking
        </button>
      </header>
      {cancelled && (
        <Notice tone="success" title="Your booking is cancelled.">
          {cancelled.refund
            ? `Refund of ${price(cancelled.refund, "AED")} is on its way.`
            : "No refund was due under the cancellation policy."}
        </Notice>
      )}
      {changeRequest && (
        <Notice tone="info" title="Date change requested">
          {longStay({ start: fromKey(changeRequest.start), end: fromKey(changeRequest.end) })}.
          We’ll confirm it on WhatsApp. Until then, your current dates stand.
        </Notice>
      )}
      <div className="dashboard-grid">
        <div>
          <section aria-labelledby="stay-title">
            <h2 id="stay-title">Your stay</h2>
            <dl className="summary-grid">
              {[
                ["Dates", `${longStay(stay)} · ${count(nightsIn(stay), "night")}`],
                ["Guests", guestDetail(booking.guests)],
                [
                  "Address",
                  `${studio.building}, JVC${idsReceived ? "" : " (unit number shared after ID check)"}`,
                ],
                [
                  "Check-in",
                  `Your guide arrives on WhatsApp on ${shortDate(stay.start)} at ${stayRules.guideSentAt}`,
                ],
              ].map(([label, value]) => (
                <div key={label}>
                  <dt>{label}</dt>
                  <dd>{value}</dd>
                </div>
              ))}
            </dl>
          </section>
          {!cancelled && (
            <section aria-labelledby="ids-title">
              <h2 id="ids-title">Pre-arrival check-in</h2>
              <ul className="id-list">
                {booking.people.map((person, index) => (
                  <li key={index}>
                    {personName(person, index)}
                    <StatusBadge status={idsReceived ? "received" : "awaiting"} />
                  </li>
                ))}
              </ul>
              <Link
                to={`/booking/${booking.ref}/check-in`}
                className={`btn ${idsReceived ? "btn-secondary" : "btn-primary"}`}
              >
                {idsReceived ? "View" : "Upload ID"}
              </Link>
            </section>
          )}
          <section aria-labelledby="payment-title">
            <h2 id="payment-title">Payment</h2>
            <dl className="summary-grid">
              <div>
                <dt>Paid</dt>
                <dd>
                  {price(booking.paid, "AED")} · {booking.method}
                </dd>
              </div>
              <div>
                <dt>Security deposit</dt>
                <dd>
                  {cancelled
                    ? "No hold will be placed"
                    : `${price(fees.deposit, "AED")} hold, placed on ${shortDate(stay.start)}`}
                </dd>
              </div>
            </dl>
            <Button variant="secondary" className="btn-md" onClick={() => downloadReceipt(booking)}>
              <Icon name="download" size={17} />
              Download receipt (PDF)
            </Button>
          </section>
          {!cancelled && (
            <section aria-labelledby="change-title">
              <h2 id="change-title">Need to change something?</h2>
              <p className="section-note">{cancellationLine(stay.start)}.</p>
              <div className="confirmed-actions">
                <Button variant="secondary" onClick={() => setModal("change")}>
                  Request date change
                </Button>
                <Button variant="secondary" onClick={() => setModal("cancel")}>
                  Cancel booking
                </Button>
              </div>
            </section>
          )}
        </div>
        <aside className="concierge-card" aria-labelledby="concierge-title">
          <h2 id="concierge-title">Your concierge</h2>
          <LinkButton
            href={whatsapp(`Hello The Nest, I have a question about booking ${booking.ref}.`)}
            target="_blank"
            rel="noreferrer"
          >
            <Icon name="whatsapp" />
            Chat on WhatsApp
          </LinkButton>
          <a href="mailto:stay@thenest.ae">
            <Icon name="mail" size={17} />
            stay@thenest.ae
          </a>
          <p>Replies in minutes, any hour</p>
        </aside>
      </div>
      {modal === "cancel" && <CancelDialog booking={booking} onClose={() => setModal("")} />}
      {modal === "change" && <ChangeDialog booking={booking} onClose={() => setModal("")} />}
    </div>
  );
}

export default function ManageBooking() {
  const { managing, findBooking } = useSite();
  const booking = findBooking(previewState() ? "TN-48213" : managing);
  return (
    <BrowsePage className="manage">
      {booking ? <Dashboard key={booking.ref} booking={booking} /> : <FindBooking />}
    </BrowsePage>
  );
}
