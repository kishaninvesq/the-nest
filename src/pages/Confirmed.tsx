import { useState } from "react";
import {
  addDays,
  bookingStay,
  cancellationLine,
  count,
  fees,
  fromKey,
  fullDate,
  guestDetail,
  longStay,
  nightsIn,
  shortDate,
  stayRules,
  studioBySlug,
} from "../booking";
import { downloadCalendar, downloadReceipt } from "../downloads";
import { BrowsePage } from "../journey";
import { Button, Icon, IconButton, Kicker, LinkButton, price, SmallSeal } from "../nest";
import { Link, navigate } from "../router";
import { useSite } from "../store";
import { MissingBooking } from "./ManageBooking";

const directions = (building: string) =>
  `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(`${building}, Jumeirah Village Circle, Dubai`)}`;

export default function Confirmed({ reference }: { reference: string }) {
  const { findBooking, currency, setManaging } = useSite();
  const [copied, setCopied] = useState(false);
  const [later, setLater] = useState(false);
  const booking = findBooking(reference);
  if (!booking) return <MissingBooking />;
  const studio = studioBySlug(booking.slug)!;
  const stay = bookingStay(booking);
  const idBy = addDays(stay.start, -stayRules.idDeadlineHours / 24);
  const digits = booking.phone.replace(/\D/g, "");
  const hiddenPhone = `${booking.phone.split(" ").slice(0, 2).join(" ").slice(0, 8)} ••• ${digits.slice(-4)}`;
  const checkIn = `/booking/${booking.ref}/check-in`;
  return (
    <BrowsePage className="confirmed">
      <section className="shell confirmed-head">
        <span className="seal-ring" aria-hidden="true">
          <svg viewBox="0 0 88 88">
            <circle cx="44" cy="44" r="42" />
          </svg>
          <SmallSeal />
        </span>
        <div className="confirmed-ref">
          <Kicker>Booking confirmed · Ref {booking.ref}</Kicker>
          <IconButton
            icon={copied ? "check" : "copy"}
            label="Copy booking reference"
            onClick={() => {
              void navigator.clipboard?.writeText(booking.ref).then(() => setCopied(true));
            }}
          />
          <span className="sr-only" role="status">
            {copied ? "Reference copied" : ""}
          </span>
        </div>
        <h1>
          You’re staying at <strong>{studio.name}</strong>
        </h1>
        <p>
          We’ve sent the details to <strong>{booking.email}</strong> and WhatsApp{" "}
          <strong>{hiddenPhone}</strong>.
        </p>
        <small>Preview: no message was actually sent.</small>
      </section>

      {!booking.idsReceived && (
        <section className="shell" aria-labelledby="next-title">
          <div className="next-step dark grain">
            <div>
              <Kicker>One step left</Kicker>
              <h2 id="next-title">Upload your ID for building registration</h2>
              <p>
                Dubai DET and the building need a passport or Emirates ID copy for each guest, at
                least {stayRules.idDeadlineHours} hours before arrival.
              </p>
            </div>
            <div>
              <Button onClick={() => navigate(checkIn)}>Upload ID now</Button>
              <Button variant="ghost" aria-pressed={later} onClick={() => setLater(true)}>
                {later ? "No problem" : "I’ll do it later"}
              </Button>
              <p role="status">
                {later
                  ? `Please upload it by ${shortDate(idBy)}. The link is on your booking page.`
                  : "We’ll remind you on WhatsApp."}
              </p>
            </div>
          </div>
        </section>
      )}

      <section className="shell" aria-label="What happens next">
        <ol className="trip-timeline">
          {[
            ["Booked", shortDate(fromKey(booking.bookedOn)), true],
            [
              booking.idsReceived ? "ID received" : "ID upload",
              `By ${shortDate(idBy)}`,
              booking.idsReceived,
            ],
            ["Check-in guide on WhatsApp", `${shortDate(stay.start)}, ${stayRules.guideSentAt}`],
            ["Arrival", `${shortDate(stay.start)}, from ${stayRules.checkInFrom}`],
          ].map(([title, when, done]) => (
            <li key={String(title)} className={done ? "is-done" : ""}>
              <strong>
                {title}
                {done && <Icon name="check" size={14} />}
                {done && <span className="sr-only"> (done)</span>}
              </strong>
              <span>{when}</span>
            </li>
          ))}
        </ol>
      </section>

      <section className="shell" aria-labelledby="summary-title">
        <h2 id="summary-title">Your booking</h2>
        <dl className="summary-grid">
          {[
            ["Dates", `${longStay(stay)} · ${count(nightsIn(stay), "night")}`],
            ["Guests", guestDetail(booking.guests)],
            ["Address", `${studio.building}, JVC (unit number shared after ID check)`],
            ["Paid", `${price(booking.paid, currency)} · ${booking.method}`],
            ["Deposit", `${price(fees.deposit, currency)} hold at check-in, not charged`],
            ["Cancellation", cancellationLine(stay.start)],
          ].map(([label, value]) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
        <div className="confirmed-actions">
          <Button
            variant="secondary"
            className="btn-md"
            onClick={() => downloadCalendar(booking)}
            title={`${fullDate(stay.start)} to ${fullDate(stay.end)}`}
          >
            <Icon name="calendar" size={17} />
            Add to calendar
          </Button>
          <Button variant="secondary" className="btn-md" onClick={() => downloadReceipt(booking)}>
            <Icon name="download" size={17} />
            Download receipt (PDF)
          </Button>
          <LinkButton
            className="btn-md"
            href={directions(studio.building)}
            target="_blank"
            rel="noreferrer"
          >
            <Icon name="pin" size={17} />
            Get directions
          </LinkButton>
          <Link
            to="/manage-booking"
            className="btn btn-secondary btn-md"
            onClick={() => setManaging(booking.ref)}
          >
            <Icon name="edit" size={17} />
            Manage booking
          </Link>
        </div>
      </section>
    </BrowsePage>
  );
}
