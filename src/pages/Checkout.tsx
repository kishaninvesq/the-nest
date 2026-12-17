import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import {
  count,
  dayKey,
  extras as allExtras,
  fees,
  gateway,
  guestDetail,
  hold,
  isFree,
  isStay,
  longStay,
  newDraft,
  nextFree,
  nightsIn,
  oneAdult,
  quote,
  sampleLead,
  sampleStay,
  slugOf,
  stayDates,
  studioPath,
  today,
  type Draft,
  type Person,
  type Stay,
} from "../booking";
import { Dialog, GuestRows, RangeCalendar } from "../controls";
import {
  ErrorSummary,
  Field,
  FocusedPage,
  HoldChip,
  LeaveDialog,
  Notice,
  PolicyBox,
  SelectField,
  StaySummary,
  StaySummaryBar,
  TextField,
  useSecondsLeft,
  type Errors,
} from "../journey";
import { Button, Icon, Photo, price, type Studio } from "../nest";
import { Link, navigate, previewState } from "../router";
import { useSite } from "../store";

const stepNames = ["Your stay", "Guest details", "Payment"];
const stepPaths = ["", "/details", "/payment"];
const arrivals = [
  "15:00–17:00",
  "17:00–19:00",
  "19:00–21:00",
  "21:00–23:00",
  "After 23:00",
  "I don’t know yet",
];
const countries = [
  "United Arab Emirates",
  "Saudi Arabia",
  "Qatar",
  "Kuwait",
  "Oman",
  "Bahrain",
  "India",
  "Pakistan",
  "United Kingdom",
  "Germany",
  "France",
  "Russia",
  "China",
  "United States",
  "Other",
];
const dialCodes = [
  "🇦🇪 +971",
  "🇸🇦 +966",
  "🇶🇦 +974",
  "🇰🇼 +965",
  "🇴🇲 +968",
  "🇧🇭 +973",
  "🇮🇳 +91",
  "🇵🇰 +92",
  "🇬🇧 +44",
  "🇩🇪 +49",
  "🇫🇷 +33",
  "🇷🇺 +7",
  "🇨🇳 +86",
  "🇺🇸 +1",
];

function Steps({ step, reached, base }: { step: number; reached: number; base: string }) {
  return (
    <nav aria-label="Checkout steps" className="checkout-steps">
      <ol>
        {stepNames.map((name, index) => {
          const number = index + 1;
          const done = number < step;
          const label = (
            <>
              {done ? <Icon name="check" size={14} /> : <span>0{number}</span>}
              {name}
            </>
          );
          return (
            <li key={name} aria-current={number === step ? "step" : undefined}>
              {number !== step && number <= reached ? (
                <Link to={base + stepPaths[index]}>
                  {label}
                  {done && <span className="sr-only"> (done)</span>}
                </Link>
              ) : (
                <span>{label}</span>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

function StepActions({ back, children }: { back: string; children: ReactNode }) {
  return (
    <div className="step-actions">
      <Link to={back} className="btn btn-secondary">
        Back
      </Link>
      {children}
    </div>
  );
}

type StepProps = {
  studio: Studio;
  stay: Stay;
  draft: Draft;
  total: number;
  base: string;
};

/* Step 1 */
function YourStay({ studio, stay, draft, total, base }: StepProps) {
  const { currency, guests, setGuests, setRange, updateDraft } = useSite();
  const [open, setOpen] = useState<"" | "dates" | "guests">("");
  const [picking, setPicking] = useState<{ start: Date | null; end: Date | null }>(stay);
  const [taken, setTaken] = useState(previewState() === "taken");
  const [changed, setChanged] = useState(previewState() === "price-changed");
  const suggestion = nextFree(studio, taken ? stay.end : stay.start, nightsIn(stay));
  const unavailable = taken || !isFree(studio, stay);
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        if (unavailable || changed) return;
        updateDraft({ reached: draft.reached > 2 ? draft.reached : 2 });
        navigate(`${base}/details`);
      }}
    >
      <h1>Review your stay</h1>
      <p className="step-lead">
        Check your dates and add anything that would make your stay easier.
      </p>
      {unavailable && (
        <Notice
          tone="warning"
          title="These dates were just booked."
          action={
            <Button
              variant="dark"
              className="btn-md"
              onClick={() => {
                setRange(suggestion);
                setPicking(suggestion);
                setTaken(false);
              }}
            >
              Use these dates
            </Button>
          }
        >
          Next free: {stayDates(suggestion)}.
        </Notice>
      )}
      {changed && (
        <Notice
          tone="info"
          title="The price for these dates changed"
          action={
            <Button variant="dark" className="btn-md" onClick={() => setChanged(false)}>
              Accept new price
            </Button>
          }
        >
          It went from {price(total - 60, "AED")} to {price(total, "AED")} because the cleaning fee
          was updated.
        </Notice>
      )}
      <section aria-labelledby="when-title">
        <h2 id="when-title">Your dates &amp; guests</h2>
        <div className="stay-row">
          <div>
            <span className="field-label">Dates</span>
            <span>
              {longStay(stay)} · {count(nightsIn(stay), "night")}
            </span>
          </div>
          <Button
            variant="secondary"
            className="btn-md"
            aria-expanded={open === "dates"}
            onClick={() => {
              setPicking(stay);
              setOpen(open === "dates" ? "" : "dates");
            }}
          >
            {open === "dates" ? "Close" : "Change"}
            <span className="sr-only"> dates</span>
          </Button>
        </div>
        {open === "dates" && (
          <div className="stay-editor">
            <RangeCalendar
              studio={studio}
              range={picking}
              onChange={(value) => {
                setPicking(value);
                // The booking keeps its old dates until a full new stay is chosen.
                if (!isStay(value)) return;
                setRange(value);
                setTaken(false);
              }}
            />
          </div>
        )}
        <div className="stay-row">
          <div>
            <span className="field-label">Guests</span>
            <span>{guestDetail(guests)}</span>
          </div>
          <Button
            variant="secondary"
            className="btn-md"
            aria-expanded={open === "guests"}
            onClick={() => setOpen(open === "guests" ? "" : "guests")}
          >
            {open === "guests" ? "Done" : "Change"}
            <span className="sr-only"> guests</span>
          </Button>
        </div>
        {open === "guests" && (
          <div className="stay-editor">
            <GuestRows guests={guests} setGuests={setGuests} />
          </div>
        )}
      </section>
      <section aria-labelledby="extras-title">
        <h2 id="extras-title">Add to your stay</h2>
        <ul className="extras">
          {allExtras.map((extra) => {
            const added = draft.extras.includes(extra.id);
            return (
              <li key={extra.id}>
                <Photo name={extra.img} position={extra.position} alt="" />
                <div>
                  <strong>{extra.title}</strong>
                  <p>{extra.copy}</p>
                </div>
                <span className="extra-price">{price(extra.price, currency)}</span>
                <Button
                  variant={added ? "dark" : "secondary"}
                  className="btn-md"
                  aria-pressed={added}
                  onClick={() =>
                    updateDraft({
                      extras: added
                        ? draft.extras.filter((id) => id !== extra.id)
                        : [...draft.extras, extra.id],
                    })
                  }
                >
                  {added ? "Added" : "Add"}
                  {added && <Icon name="check" size={15} />}
                  <span className="sr-only"> {extra.title}</span>
                </Button>
              </li>
            );
          })}
        </ul>
      </section>
      <section aria-labelledby="arrival-title">
        <h2 id="arrival-title">Arrival time</h2>
        <SelectField
          id="arrival"
          label="Roughly when will you arrive?"
          hint="Optional. It helps our concierge plan, and you can change it later."
          placeholder="Choose a time"
          options={arrivals}
          value={draft.arrival}
          onValue={(arrival) => updateDraft({ arrival })}
        />
      </section>
      <StepActions back={studioPath(studio)}>
        <Button type="submit" disabled={unavailable || changed}>
          Continue to guest details
        </Button>
      </StepActions>
    </form>
  );
}

/* Step 2 */
function GuestDetails({ draft, base }: StepProps) {
  const { guests, updateDraft, account, setSignInOpen } = useSite();
  const [errors, setErrors] = useState<Errors>({});
  const [attempt, setAttempt] = useState(0);
  const [failed, setFailed] = useState(previewState() === "error");
  const { lead, other, second } = draft;
  const clear = (id: string) => setErrors(({ [id]: _, ...rest }) => rest);
  const setLead = (key: keyof typeof lead) => (value: string) => {
    clear(`lead-${key}`);
    updateDraft({ lead: { ...lead, [key]: value } });
  };
  const person = (group: "other" | "second", key: keyof Person) => (value: string) => {
    clear(`${group}-${key}`);
    updateDraft({ [group]: { ...draft[group], [key]: value } });
  };
  function submit(event: FormEvent) {
    event.preventDefault();
    const found: Errors = {};
    if (!lead.first.trim()) found["lead-first"] = "Enter your first name.";
    if (!lead.last.trim()) found["lead-last"] = "Enter your last name, as on your passport.";
    if (!/^\S+@\S+\.\S{2,}$/.test(lead.email.trim()))
      found["lead-email"] = "Enter your email address, e.g. sarah@email.com.";
    const digits = lead.phone.replace(/\D/g, "").replace(/^0+/, "");
    if (digits.length < 6 || digits.length > 12)
      found["lead-phone"] = "Enter your WhatsApp number with country code, e.g. +971 50 123 4567.";
    if (!lead.country) found["lead-country"] = "Choose your country of residence.";
    if (draft.forOther && !other.first.trim())
      found["other-first"] = "Enter the first name of the guest who’s staying.";
    if (draft.forOther && !other.last.trim())
      found["other-last"] = "Enter the last name of the guest who’s staying.";
    setErrors(found);
    setAttempt(attempt + 1);
    if (Object.keys(found).length) return;
    updateDraft({ reached: 3 });
    navigate(`${base}/payment`);
  }
  return (
    <form noValidate onSubmit={submit}>
      <h1>Who’s staying?</h1>
      <p className="step-lead">We’ll send your booking and check-in guide to these details.</p>
      <ErrorSummary errors={errors} attempt={attempt} />
      {failed && (
        <Notice
          tone="error"
          title="Something went wrong on our side."
          action={
            <Button variant="dark" className="btn-md" onClick={() => setFailed(false)}>
              Retry
            </Button>
          }
        >
          Your details are saved. Try again.
        </Notice>
      )}
      <div className="sign-in-row">
        {account ? (
          <p>Signed in with {account}</p>
        ) : (
          <p>
            Booked with us before?{" "}
            <button type="button" onClick={() => setSignInOpen(true)}>
              Sign in
            </button>{" "}
            to fill this in
          </p>
        )}
        <span>
          <Icon name="check" size={14} />
          {account ? "Signed in" : "Continuing as guest"}
        </span>
      </div>
      <section aria-labelledby="lead-title">
        <h2 id="lead-title">Main guest</h2>
        <div className="field-grid">
          <TextField
            id="lead-first"
            label="First name"
            required
            autoComplete="given-name"
            value={lead.first}
            error={errors["lead-first"]}
            onValue={setLead("first")}
          />
          <TextField
            id="lead-last"
            label="Last name"
            required
            autoComplete="family-name"
            hint="As on your passport"
            value={lead.last}
            error={errors["lead-last"]}
            onValue={setLead("last")}
          />
          <TextField
            id="lead-email"
            label="Email"
            required
            type="email"
            autoComplete="email"
            value={lead.email}
            error={errors["lead-email"]}
            onValue={setLead("email")}
          />
          <Field
            id="lead-phone"
            label="WhatsApp number"
            required
            hint="Your check-in guide arrives here."
            error={errors["lead-phone"]}
          >
            {(props) => (
              <span className="phone-field">
                <select
                  aria-label="Country code"
                  value={dialCodes.find((code) => code.endsWith(` ${lead.dial}`))}
                  onChange={(event) => setLead("dial")(event.target.value.split(" ")[1])}
                >
                  {dialCodes.map((code) => (
                    <option key={code}>{code}</option>
                  ))}
                </select>
                <input
                  {...props}
                  type="tel"
                  autoComplete="tel-national"
                  value={lead.phone}
                  onChange={(event) => setLead("phone")(event.target.value)}
                />
              </span>
            )}
          </Field>
          <SelectField
            id="lead-country"
            label="Country of residence"
            required
            placeholder="Choose a country"
            options={countries}
            value={lead.country}
            error={errors["lead-country"]}
            onValue={setLead("country")}
          />
        </div>
        <label className="check-row">
          <input
            type="checkbox"
            checked={draft.forOther}
            onChange={(event) => updateDraft({ forOther: event.target.checked })}
          />
          I’m booking for someone else
        </label>
        {draft.forOther && (
          <div className="field-grid">
            <TextField
              id="other-first"
              label="Staying guest’s first name"
              required
              value={other.first}
              error={errors["other-first"]}
              onValue={person("other", "first")}
            />
            <TextField
              id="other-last"
              label="Staying guest’s last name"
              required
              value={other.last}
              error={errors["other-last"]}
              onValue={person("other", "last")}
            />
          </div>
        )}
      </section>
      {guests.adults + guests.children > 1 && (
        <section aria-labelledby="second-title">
          <h2 id="second-title">Second guest</h2>
          <p className="section-note">Needed for building registration. You can add this later.</p>
          <div className="field-grid">
            <TextField
              id="second-first"
              label="First name"
              value={second.first}
              onValue={person("second", "first")}
            />
            <TextField
              id="second-last"
              label="Last name"
              value={second.last}
              onValue={person("second", "last")}
            />
          </div>
        </section>
      )}
      <section aria-labelledby="requests-title">
        <h2 id="requests-title">Special requests</h2>
        <Field
          id="requests"
          label="Celebrating something? Need a cot? Tell us."
          hint={`${draft.requests.length}/500 characters`}
        >
          {(props) => (
            <textarea
              {...props}
              maxLength={500}
              value={draft.requests}
              onChange={(event) => updateDraft({ requests: event.target.value })}
            />
          )}
        </Field>
        <label className="check-row">
          <input
            type="checkbox"
            checked={draft.offers}
            onChange={(event) => updateDraft({ offers: event.target.checked })}
          />
          Send me Dubai stay offers on WhatsApp or email. You can unsubscribe anytime.
        </label>
      </section>
      <StepActions back={base}>
        <Button type="submit">Continue to payment</Button>
      </StepActions>
    </form>
  );
}

/* Step 3 */
const testCards = {
  approved: "4242 4242 4242 4242",
  declined: "4000 0000 0000 0002",
  bankCheck: "4000 0027 6000 3184",
};
type PayState = "ready" | "processing" | "declined" | "bank";

function Payment({ studio, stay, draft, total, base }: StepProps) {
  const { guests, saveBooking, setDraft, setManaging, openInfo } = useSite();
  const asked = previewState();
  const [state, setState] = useState<PayState>(
    asked === "declined" || asked === "processing" || asked === "bank" ? asked : "ready",
  );
  // Card details live in this component only. They are never saved or sent.
  const [card, setCard] = useState({ number: "", expiry: "", cvc: "", name: "", country: "" });
  const [agreed, setAgreed] = useState(false);
  const [errors, setErrors] = useState<Errors>({});
  const [attempt, setAttempt] = useState(0);
  const locked = state === "processing" || state === "bank";
  const set = (key: keyof typeof card) => (value: string) => {
    setErrors(({ [`card-${key}`]: _, ...rest }) => rest);
    setCard({ ...card, [key]: value });
  };

  function finish(method: string) {
    const main = draft.forOther ? draft.other : draft.lead;
    const ref = `TN-${10000 + Math.floor(Math.random() * 90000)}`;
    saveBooking({
      ref,
      slug: slugOf(studio),
      start: dayKey(stay.start),
      end: dayKey(stay.end),
      guests,
      extras: draft.extras,
      people: [
        { first: main.first, last: main.last },
        ...(guests.adults + guests.children > 1 ? [draft.second] : []),
      ],
      email: draft.lead.email,
      phone: `${draft.lead.dial} ${draft.lead.phone}`,
      paid: total,
      method,
      bookedOn: dayKey(today()),
      idsReceived: false,
    });
    setManaging(ref);
    navigate(`/booking/${ref}/confirmed`, { replace: true });
    setDraft(null);
  }
  function pay(method: "card" | "apple") {
    const found: Errors = {};
    if (method === "card") {
      const known = Object.values(testCards).includes(card.number);
      if (!card.number) found["card-number"] = "Enter a card number.";
      else if (!known)
        found["card-number"] = `This preview only accepts the test card ${testCards.approved}.`;
      const [month, year] = card.expiry.split("/").map(Number);
      const expired = !month || month > 12 || new Date(2000 + (year || 0), month) <= new Date();
      if (expired) found["card-expiry"] = "Enter an expiry date in the future, e.g. 08/29.";
      if (!/^\d{3,4}$/.test(card.cvc)) found["card-cvc"] = "Enter the 3 digits on the back.";
      if (!card.name.trim()) found["card-name"] = "Enter the name on the card.";
      if (!card.country) found["card-country"] = "Choose the billing country.";
    }
    if (!agreed) found["card-agree"] = "Agree to the rules and policies to continue.";
    setErrors(found);
    setAttempt(attempt + 1);
    if (Object.keys(found).length) return;
    setState("processing");
    setTimeout(() => {
      if (method === "apple") finish("Apple Pay");
      else if (card.number === testCards.declined) setState("declined");
      else if (card.number === testCards.bankCheck) setState("bank");
      else finish("Visa ending 4242");
    }, 1600);
  }
  const policy = (label: string, title: string) => (
    <button type="button" onClick={() => openInfo(title)}>
      {label}
    </button>
  );
  return (
    <form
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        pay("card");
      }}
    >
      <h1>Pay securely</h1>
      <p className="step-lead">
        Your card is processed by {gateway}. We never see your full card number.
      </p>
      <ErrorSummary errors={errors} attempt={attempt} />
      <Notice
        tone="info"
        title="Preview: no payment is taken"
        action={
          <Button
            variant="secondary"
            className="btn-md"
            disabled={locked}
            onClick={() => {
              setErrors({});
              setCard({
                number: testCards.approved,
                expiry: "08/29",
                cvc: "123",
                name: `${draft.lead.first} ${draft.lead.last}`,
                country: draft.lead.country,
              });
            }}
          >
            Fill test card
          </Button>
        }
      >
        Please don’t enter a real card.
      </Notice>
      <fieldset disabled={locked}>
        <legend className="sr-only">Payment details</legend>
        <button
          type="button"
          className="apple-pay"
          aria-label="Pay with Apple Pay"
          onClick={() => pay("apple")}
        >
          <svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor" aria-hidden="true">
            <path d="M12.152 6.896c-.948 0-2.415-1.078-3.96-1.04-2.04.027-3.91 1.183-4.961 3.014-2.117 3.675-.546 9.103 1.519 12.09 1.013 1.454 2.208 3.09 3.792 3.039 1.52-.065 2.09-.987 3.935-.987 1.831 0 2.35.987 3.96.948 1.637-.026 2.676-1.48 3.676-2.948 1.156-1.688 1.636-3.325 1.662-3.415-.039-.013-3.182-1.221-3.22-4.857-.026-3.04 2.48-4.494 2.597-4.559-1.429-2.09-3.623-2.324-4.39-2.376-2-.156-3.675 1.09-4.61 1.09zM15.53 3.83c.843-1.012 1.4-2.427 1.245-3.83-1.207.052-2.662.805-3.532 1.818-.78.896-1.454 2.338-1.273 3.714 1.338.104 2.715-.688 3.559-1.701" />
          </svg>
          Pay
        </button>
        <p className="or-line">or pay by card</p>
        {/* Swap these for the gateway's hosted fields, which keep card data off this site. */}
        <div className="field-grid card-grid" data-private>
          <TextField
            id="card-number"
            className="is-full"
            label="Card number"
            required
            inputMode="numeric"
            autoComplete="off"
            placeholder={testCards.approved}
            value={card.number}
            error={errors["card-number"]}
            onValue={(value) =>
              set("number")(
                value
                  .replace(/\D/g, "")
                  .slice(0, 16)
                  .replace(/(\d{4})(?=\d)/g, "$1 "),
              )
            }
          />
          <TextField
            id="card-expiry"
            label="Expiry (MM/YY)"
            required
            inputMode="numeric"
            autoComplete="off"
            value={card.expiry}
            error={errors["card-expiry"]}
            onValue={(value) =>
              set("expiry")(
                value
                  .replace(/\D/g, "")
                  .slice(0, 4)
                  .replace(/^(\d{2})(?=\d)/, "$1/"),
              )
            }
          />
          <TextField
            id="card-cvc"
            label="CVC"
            required
            hint="3 digits on the back"
            inputMode="numeric"
            autoComplete="off"
            value={card.cvc}
            error={errors["card-cvc"]}
            onValue={(value) => set("cvc")(value.replace(/\D/g, "").slice(0, 4))}
          />
          <TextField
            id="card-name"
            label="Name on card"
            required
            autoComplete="off"
            value={card.name}
            error={errors["card-name"]}
            onValue={set("name")}
          />
          <SelectField
            id="card-country"
            label="Billing country"
            required
            placeholder="Choose a country"
            options={countries}
            value={card.country}
            error={errors["card-country"]}
            onValue={set("country")}
          />
        </div>
        <PolicyBox title="About the security deposit">
          We’ll hold {price(fees.deposit, "AED")} on this card at check-in. It’s not a charge, and
          it’s released within {fees.depositReleaseDays} days after checkout.
        </PolicyBox>
        <div className={`agree-row ${errors["card-agree"] ? "has-error" : ""}`}>
          <input
            id="card-agree"
            type="checkbox"
            required
            checked={agreed}
            aria-describedby={errors["card-agree"] ? "card-agree-error" : undefined}
            onChange={(event) => {
              setErrors(({ "card-agree": _, ...rest }) => rest);
              setAgreed(event.target.checked);
            }}
          />
          <p>
            <label htmlFor="card-agree">I agree to the house rules and terms (required)</label> Read
            the {policy("House rules", "House Rules & Check-In")},{" "}
            {policy("Cancellation policy", "Cancellation Policy")} and{" "}
            {policy("Terms", "Terms & Conditions")}.
          </p>
        </div>
        {errors["card-agree"] && (
          <p className="field-error" id="card-agree-error">
            <Icon name="alert" size={16} />
            {errors["card-agree"]}
          </p>
        )}
      </fieldset>
      {state === "declined" && (
        <Notice tone="error" title="Payment declined.">
          Your bank didn’t approve this payment. Try another card, use Apple Pay, or contact your
          bank.
        </Notice>
      )}
      <Button type="submit" className="pay-button" disabled={locked}>
        {locked ? (
          <>
            <i className="spinner" aria-hidden="true" />
            Processing payment…
          </>
        ) : (
          <>
            <Icon name="lock" size={18} />
            Pay {price(total, "AED")}
          </>
        )}
      </Button>
      <p className="pay-hint" role="status">
        {locked
          ? "Don’t close this page."
          : "You’ll get confirmation instantly by email and WhatsApp."}
      </p>
      {!locked && (
        <Link to={`${base}/details`} className="text-link">
          Back to guest details
        </Link>
      )}
      {state === "bank" && (
        <Dialog title="Confirm it’s you" onClose={() => setState("declined")}>
          <p className="dialog-intro">
            Your bank’s own check (3-D Secure) opens here. This is a stand-in, so nothing is sent to
            a bank.
          </p>
          <dl className="bank-check">
            <div>
              <dt>Merchant</dt>
              <dd>THE NEST</dd>
            </div>
            <div>
              <dt>Amount</dt>
              <dd>{price(total, "AED")}</dd>
            </div>
          </dl>
          <div className="dialog-actions">
            <Button variant="secondary" onClick={() => setState("declined")}>
              Decline
            </Button>
            <Button variant="dark" onClick={() => finish("Visa ending 3184")}>
              Approve payment
            </Button>
          </div>
        </Dialog>
      )}
    </form>
  );
}

/* Frame shared by the three steps */
function Expired({ studio, stay, gone }: { studio: Studio; stay: Stay; gone: boolean }) {
  const { updateDraft } = useSite();
  const again = () => updateDraft({ holdUntil: Date.now() + hold.minutes * 60000 });
  return (
    <Dialog title="Your dates are no longer held" onClose={() => navigate(studioPath(studio))}>
      {gone ? (
        <>
          <p className="dialog-intro">These dates were just booked.</p>
          <Button onClick={() => navigate("/stays")}>
            See other studios for {stayDates(stay)}
          </Button>
        </>
      ) : (
        <>
          <p className="dialog-intro">
            <strong>Good news: they’re still free.</strong> Hold them again for {hold.minutes}{" "}
            minutes?
          </p>
          <Button onClick={again}>Hold my dates</Button>
        </>
      )}
    </Dialog>
  );
}

function Frame({ studio, stay, draft, step }: StepProps & { step: 1 | 2 | 3 }) {
  const { guests, updateDraft } = useSite();
  const left = useSecondsLeft(draft.holdUntil);
  const [leaving, setLeaving] = useState(false);
  const base = `/book/${slugOf(studio)}`;
  const { total } = quote(studio, nightsIn(stay), draft.extras);
  const props = { studio, stay, draft, total, base };
  const summary = {
    studio,
    stay,
    guests,
    extras: draft.extras,
    onEdit: () =>
      step === 1
        ? document.getElementById("when-title")?.scrollIntoView({ block: "center" })
        : navigate(base),
  };
  return (
    <FocusedPage
      className="checkout"
      onLeave={() => setLeaving(true)}
      centre={<Steps step={step} reached={draft.reached} base={base} />}
      aside={
        <span className="secure-note">
          <Icon name="lock" size={16} />
          Secure checkout
        </span>
      }
    >
      <StaySummaryBar {...summary} />
      <div className="shell checkout-grid">
        <div className="checkout-form">
          <HoldChip
            left={left}
            onExtend={() =>
              updateDraft({ holdUntil: draft.holdUntil + hold.extendMinutes * 60000 })
            }
          />
          {step === 1 && <YourStay {...props} />}
          {step === 2 && <GuestDetails {...props} />}
          {step === 3 && <Payment {...props} />}
        </div>
        {previewState() === "loading" ? (
          <aside className="stay-summary skeleton-rows" aria-busy="true" aria-label="Loading">
            <i />
            <i />
            <i />
            <i />
            <i />
          </aside>
        ) : (
          <StaySummary {...summary} />
        )}
      </div>
      {left === 0 && (
        <Expired
          studio={studio}
          stay={stay}
          gone={!isFree(studio, stay) || previewState() === "expired-gone"}
        />
      )}
      {leaving && left > 0 && <LeaveDialog left={left} onStay={() => setLeaving(false)} />}
    </FocusedPage>
  );
}

export default function Checkout({ studio, step }: { studio: Studio; step: 1 | 2 | 3 }) {
  const { range, setRange, setGuests, draft, setDraft } = useSite();
  const slug = slugOf(studio);
  const asked = previewState();
  const ready = isStay(range) && draft?.slug === slug && step <= draft.reached;
  // `?state=` links open a step directly, so they bring a sample stay with them.
  useEffect(() => {
    if (!asked) return;
    const left = asked.startsWith("expired") ? 0 : asked === "timer" ? 115 : hold.minutes * 60;
    setRange(sampleStay(studio));
    setGuests({ ...oneAdult, adults: 2 });
    setDraft({
      ...newDraft(slug),
      reached: step,
      lead: sampleLead,
      holdUntil: Date.now() + left * 1000,
    });
    // Runs once per link, not whenever the sample values it sets change.
  }, [asked, slug, step]);
  // Arriving without dates, or ahead of the steps already done, goes back to where it makes sense.
  useEffect(() => {
    if (ready || asked) return;
    const started = isStay(range) && draft?.slug === slug;
    navigate(started ? `/book/${slug}${stepPaths[draft.reached - 1]}` : studioPath(studio), {
      replace: true,
    });
  }, [ready, asked]);
  if (!ready) return null;
  return <Frame {...{ studio, draft, step }} stay={range} total={0} base="" />;
}
