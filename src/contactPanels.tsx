import { useEffect, useRef, useState, type FormEvent, type ReactNode, type RefObject } from "react";
import {
  addDays,
  count,
  dayAndDate,
  isStay,
  nightsIn,
  shortDate,
  spokenDate,
  stayDates,
  stayRules,
  today,
  type DateRange,
} from "./booking";
import {
  askConcierge,
  fullNumber,
  nightLine,
  phoneLink,
  sendMessage,
  type SiteMessage,
  type Team,
} from "./contact";
import { DatesDialog, Dialog } from "./controls";
import { ErrorSummary, Field, Notice, SelectField, TextField, type Errors } from "./journey";
import { Button, Icon, LinkButton, price, studios, type IconName } from "./nest";
import { areas, units } from "./pages/ListYourProperty";
import { Link, navigate, previewState } from "./router";
import { useSaved, useSite } from "./store";
import { Segmented } from "./ui";

export const newTab = { target: "_blank", rel: "noreferrer" } as const;
const param = (name: string) => new URLSearchParams(window.location.search).get(name);

/* Panel A: staying now */
type Fix = {
  id: string;
  icon: IconName;
  question: string;
  answer?: string;
  steps?: string[];
  about: string;
};
const fixes: Fix[] = [
  {
    id: "door",
    icon: "key",
    question: "The door code isn’t working",
    steps: [
      "Open the check-in guide we sent on WhatsApp and check you’re using the studio code, not the lobby one.",
      "Enter it slowly, one digit at a time, and wait for the light or the click before you push the door.",
      "Wait 30 seconds and try once more. Several quick tries can lock the keypad for a moment.",
    ],
    about: "my door code isn’t working.",
  },
  {
    id: "wifi",
    icon: "wifi",
    question: "How do I connect to Wi-Fi?",
    answer:
      "The network name and password are in your check-in guide on WhatsApp. If you’re connected but nothing loads, unplug the router for 10 seconds and give it two minutes to start.",
    about: "I need help with the Wi-Fi.",
  },
  {
    id: "cooling",
    icon: "cool",
    question: "The AC or hot water isn’t working",
    steps: [
      "AC: close the balcony door fully, then set the wall control to Cool and 22°.",
      "Hot water: switch on the water heater, usually by the bathroom door, and wait 20 minutes.",
      "Check that no switch has tripped in the electrical panel by the entrance.",
    ],
    about: "the AC or hot water isn’t working.",
  },
  {
    id: "cards",
    icon: "car",
    question: "Where do I get the lift or parking card?",
    answer:
      "Your check-in guide says where your cards are waiting. Parking has to be arranged first, so send us your plate number if you haven’t yet.",
    about: "I need a lift or parking card.",
  },
  {
    id: "checkout",
    icon: "clock",
    question: "What time is checkout?",
    answer: `By ${stayRules.checkOutBy}. Need longer? Ask us, and if nobody arrives that day we’ll offer a late checkout.`,
    about: "I’d like to ask about a late checkout.",
  },
  {
    id: "left",
    icon: "search",
    question: "I left something behind",
    answer:
      "Tell us what it is and where you last had it. We’ll ask the housekeeping team and let you know what they find.",
    about: "I left something in the studio.",
  },
];

export function StayingPanel({ heading }: { heading: RefObject<HTMLHeadingElement | null> }) {
  const [open, setOpen] = useState(() => param("fix") ?? "");
  return (
    <div className="staying-panel">
      <div>
        <h3 ref={heading} tabIndex={-1}>
          Let’s <strong>fix it.</strong>
        </h3>
        <p>Have your booking reference or studio number ready.</p>
        <div className="staying-actions">
          <LinkButton
            variant="primary"
            href={askConcierge("I’m staying with you now and need help.")}
            {...newTab}
          >
            <Icon name="whatsapp" />
            Message the concierge
          </LinkButton>
          <LinkButton variant="dark" href={phoneLink}>
            <Icon name="phone" size={18} />
            {nightLine ? "Call the night line" : "Call us"}
          </LinkButton>
        </div>
      </div>
      <div>
        <h4 id="fixes-title">Quick fixes</h4>
        <ul className="fixes" aria-labelledby="fixes-title">
          {fixes.map(({ id, icon, question, answer, steps, about }) => {
            const shown = open === id;
            return (
              <li key={id}>
                <button
                  type="button"
                  id={`fix-${id}`}
                  aria-expanded={shown}
                  aria-controls={`fix-${id}-answer`}
                  onClick={() => setOpen(shown ? "" : id)}
                >
                  <Icon name={icon} />
                  <span>{question}</span>
                  <Icon name="chevron" size={18} />
                </button>
                <div id={`fix-${id}-answer`} hidden={!shown}>
                  {steps ? (
                    <ol>
                      {steps.map((step) => (
                        <li key={step}>{step}</li>
                      ))}
                    </ol>
                  ) : (
                    <p>{answer}</p>
                  )}
                  <p>
                    Still not working?{" "}
                    <a href={askConcierge(`I’m staying with you now and ${about}`)} {...newTab}>
                      Message us
                    </a>{" "}
                    and we’ll sort it.
                  </p>
                </div>
              </li>
            );
          })}
        </ul>
      </div>
      <p className="emergency-strip">
        <Icon name="alert" />
        <span>
          In an emergency call <a href="tel:999">999</a> (police), <a href="tel:998">998</a>{" "}
          (ambulance) or <a href="tel:997">997</a> (fire). Then let us know.
        </span>
      </p>
    </div>
  );
}

/* Sending, shared by both forms */
function useSending(topic: SiteMessage["topic"], state = previewState()) {
  const [status, setStatus] = useState<"idle" | "sending" | "failed">(
    state === "offline" ? "failed" : "idle",
  );
  const trap = useRef<HTMLInputElement>(null);
  async function send(message: Omit<SiteMessage, "ref" | "topic"> & Partial<SiteMessage>) {
    if (status === "sending") return null;
    setStatus("sending");
    try {
      const full = { topic, ...message };
      // Only software fills in the hidden field. It sees a normal confirmation and nothing is sent.
      const sent = trap.current?.value ? { ...full, ref: "C-1000" } : await sendMessage(full);
      setStatus("idle");
      return sent;
    } catch {
      setStatus("failed");
      return null;
    }
  }
  const trapField = (
    <span className="form-trap" aria-hidden="true">
      <label htmlFor={`fax-${topic}`}>Leave this empty</label>
      <input id={`fax-${topic}`} name="fax" ref={trap} tabIndex={-1} autoComplete="off" />
    </span>
  );
  return { status, send, trapField };
}
function SendButton({ sending, children }: { sending: boolean; children: ReactNode }) {
  // aria-disabled rather than disabled, so focus stays here while the message goes.
  return (
    <Button type="submit" className="send-button" aria-disabled={sending || undefined}>
      {sending && <span className="spinner" aria-hidden="true" />}
      {sending ? "Sending…" : children}
    </Button>
  );
}
function NotSent({ about }: { about: string }) {
  return (
    <Notice
      tone="error"
      title="Your message didn’t send."
      action={
        <LinkButton className="btn-md" href={askConcierge(about)} {...newTab}>
          <Icon name="whatsapp" size={18} />
          Message us on WhatsApp
        </LinkButton>
      }
    >
      It’s still here. Try again, or message us on WhatsApp.
    </Notice>
  );
}
function Thanks({
  message,
  children,
  action,
}: {
  message: SiteMessage;
  children: ReactNode;
  action?: ReactNode;
}) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => heading.current?.focus(), []);
  return (
    <div className="contact-thanks">
      <span className="seal-ring" aria-hidden="true">
        <svg viewBox="0 0 88 88">
          <circle cx="44" cy="44" r="42" />
        </svg>
        <Icon name="check" size={36} />
      </span>
      <h3 ref={heading} tabIndex={-1}>
        <strong>Thanks, {message.name.split(" ")[0]}.</strong>
      </h3>
      <p>{children}</p>
      {action}
      <small>
        Message #{message.ref}. Preview: the form isn’t connected yet, so nothing left this browser.
      </small>
    </div>
  );
}

const nameError = "Add your name so we know who to reply to.";
const phoneError = "Enter your WhatsApp number with country code, e.g. +971 50 123 4567.";

/** Who is writing, and where the reply goes. */
type Sender = Pick<SiteMessage, "name" | "reply" | "phone" | "email">;
function checkSender(form: Sender, prefix: string) {
  const found: Errors = {};
  if (!form.name.trim()) found[`${prefix}-name`] = nameError;
  if (form.reply === "WhatsApp" && !fullNumber(form.phone))
    found[`${prefix}-reply-to`] = phoneError;
  if (form.reply === "Email" && !/^\S+@\S+\.\S{2,}$/.test(form.email.trim()))
    found[`${prefix}-reply-to`] = "Enter an email like name@example.com.";
  return found;
}
/** The sender, tidied for sending: only the way they chose to hear back. */
const senderOf = ({ name, reply, phone, email }: Sender): Sender => ({
  name: name.trim(),
  reply,
  phone: reply === "WhatsApp" ? fullNumber(phone) : "",
  email: reply === "Email" ? email.trim() : "",
});

/* Panel B: planning a stay */
const anyBuilding = "any building";
const buildingChoices = [anyBuilding, "Stonehenge II", "Vitality Residence"];
const blankRequest = {
  name: "",
  guests: 0,
  building: anyBuilding,
  reply: "WhatsApp" as SiteMessage["reply"],
  phone: "",
  email: "",
  message: "",
};
type Request = typeof blankRequest;

function checkRequest(form: Request, range: DateRange) {
  const { "plan-name": name, ...rest } = checkSender(form, "plan");
  // In the order the sentence asks for them.
  const found: Errors = name ? { "plan-name": name } : {};
  if (!range.start) found["plan-start"] = "Choose your check-in date.";
  if (!range.end) found["plan-end"] = "Choose a check-out date after your check-in.";
  return { ...found, ...rest };
}

function usePlanner(onSent: (message: SiteMessage) => void) {
  const site = useSite();
  const state = previewState();
  const [saved, setForm] = useSaved<Request>(
    state ? `contact-${state}` : "contact-stay",
    state === "filled" || state === "offline"
      ? {
          ...blankRequest,
          name: "Sarah Miller",
          guests: 2,
          phone: "+971 50 123 4567",
          message: "A quiet studio with a balcony would be lovely.",
        }
      : blankRequest,
  );
  // The guests and dates already chosen elsewhere on the site carry over.
  const form = {
    ...saved,
    guests: saved.guests || Math.min(stayRules.sleeps, site.guests.adults + site.guests.children),
  };
  const sampled = (state === "filled" || state === "offline") && !site.range.start;
  const range = sampled ? { start: addDays(today(), 14), end: addDays(today(), 17) } : site.range;
  const [errors, setErrors] = useState<Errors>(() =>
    state === "errors" ? checkRequest(blankRequest, { start: null, end: null }) : {},
  );
  const [attempt, setAttempt] = useState(state === "errors" ? 1 : 0);
  const [picking, setPicking] = useState(false);
  const { status, send, trapField } = useSending("stay");
  const clear = (...ids: string[]) =>
    setErrors((all) => Object.fromEntries(Object.entries(all).filter(([id]) => !ids.includes(id))));
  /** True when nothing is wrong, or nothing among the fields named. */
  function check(...only: string[]) {
    const all = Object.entries(checkRequest(form, range));
    const found = all.filter(([id]) => !only.length || only.includes(id));
    setErrors(Object.fromEntries(found));
    setAttempt((times) => times + 1);
    return !found.length;
  }
  async function submit(event: FormEvent) {
    event.preventDefault();
    if (status === "sending" || !check() || !isStay(range)) return;
    const sent = await send({
      ...senderOf(form),
      details: [
        ["Dates", `${stayDates(range)}, ${count(nightsIn(range), "night")}`],
        ["Guests", String(form.guests)],
        ["Building", form.building],
      ],
      message: form.message.trim(),
    });
    if (!sent) return;
    setForm(blankRequest);
    onSent(sent);
  }
  return {
    form,
    range,
    errors,
    attempt,
    status,
    trapField,
    check,
    submit,
    set: (patch: Partial<Request>, ...fixed: string[]) => {
      clear(...fixed);
      setForm((current) => ({ ...current, ...patch }));
    },
    openDates: () => setPicking(true),
    datesDialog: picking && (
      <DatesDialog
        range={range}
        onClose={() => setPicking(false)}
        onApply={(value) => {
          site.setRange(value);
          if (value.end) clear("plan-start", "plan-end");
          setPicking(false);
        }}
      />
    ),
  };
}
type Planner = ReturnType<typeof usePlanner>;

const guestChoices = Array.from({ length: stayRules.sleeps }, (_, index) => index + 1);

/** One gap in the sentence: a hidden label, the control, and its error for screen readers. */
function Gap({
  id,
  label,
  error,
  chevron = false,
  children,
}: {
  id: string;
  label: string;
  error?: string;
  chevron?: boolean;
  children: ReactNode;
}) {
  return (
    <span className={`gap ${error ? "has-error" : ""}`}>
      <label className="sr-only" htmlFor={id}>
        {label}
      </label>
      {children}
      {chevron && <Icon name="chevron" size={18} />}
      {error && (
        <span className="sr-only" id={`${id}-error`}>
          {error}
        </span>
      )}
    </span>
  );
}
/** Wide enough for what is typed, or for the prompt while it is empty. */
const widthOf = (value: string, prompt: string) => ({
  width: `${Math.max(prompt.length, value.length) * 0.92 + 1}ch`,
});

function SentenceForm({ plan }: { plan: Planner }) {
  const { form, range, errors, set, openDates } = plan;
  const problem = (id: string) => ({
    id,
    "aria-invalid": errors[id] ? true : undefined,
    "aria-describedby": errors[id] ? `${id}-error` : undefined,
  });
  const byWhatsapp = form.reply === "WhatsApp";
  const day = (id: "plan-start" | "plan-end", label: string, prompt: string, date: Date | null) => (
    <span className={`gap ${errors[id] ? "has-error" : ""}`}>
      <button
        type="button"
        id={id}
        className={date ? "" : "is-empty"}
        aria-haspopup="dialog"
        aria-label={`${label}: ${date ? spokenDate(date) : "not chosen"}${errors[id] ? `. ${errors[id]}` : ""}`}
        onClick={openDates}
      >
        {date ? shortDate(date) : prompt}
      </button>
    </span>
  );
  return (
    <>
      <p className="sr-only">
        This form reads as one sentence with gaps to fill in: your name, check-in and check-out
        dates, number of guests, building, and how we should reply.
      </p>
      <div className="sentence">
        Hi, I’m{" "}
        <Gap id="plan-name" label="Your name (required)" error={errors["plan-name"]}>
          <input
            {...problem("plan-name")}
            required
            autoComplete="name"
            placeholder="your name"
            style={widthOf(form.name, "your name")}
            value={form.name}
            onChange={(event) => set({ name: event.target.value }, "plan-name")}
          />
        </Gap>
        . I’d like to stay from {day("plan-start", "Check-in date", "check-in", range.start)} to{" "}
        {day("plan-end", "Check-out date", "check-out", range.end)} for{" "}
        <Gap id="plan-guests" label="Number of guests" chevron>
          <select
            id="plan-guests"
            value={form.guests}
            onChange={(event) => set({ guests: Number(event.target.value) })}
          >
            {guestChoices.map((guests) => (
              <option key={guests} value={guests}>
                {count(guests, "guest")}
              </option>
            ))}
          </select>
        </Gap>
        , ideally in{" "}
        <Gap id="plan-building" label="Building" chevron>
          <select
            id="plan-building"
            value={form.building}
            onChange={(event) => set({ building: event.target.value })}
          >
            {buildingChoices.map((name) => (
              <option key={name}>{name}</option>
            ))}
          </select>
        </Gap>
        . Reply to me {byWhatsapp ? "on" : "by"}{" "}
        <Gap id="plan-reply" label="How we should reply" chevron>
          <select
            id="plan-reply"
            value={form.reply}
            onChange={(event) =>
              set({ reply: event.target.value as Request["reply"] }, "plan-reply-to")
            }
          >
            <option>WhatsApp</option>
            <option value="Email">email</option>
          </select>
        </Gap>{" "}
        at{" "}
        <Gap
          id="plan-reply-to"
          label={byWhatsapp ? "WhatsApp number with country code (required)" : "Email (required)"}
          error={errors["plan-reply-to"]}
        >
          <input
            key={form.reply}
            {...problem("plan-reply-to")}
            dir="ltr"
            required
            type={byWhatsapp ? "tel" : "email"}
            autoComplete={byWhatsapp ? "tel" : "email"}
            placeholder={byWhatsapp ? "+971 50 123 4567" : "you@example.com"}
            style={widthOf(byWhatsapp ? form.phone : form.email, "+971 50 123 4567")}
            value={byWhatsapp ? form.phone : form.email}
            onChange={(event) =>
              set({ [byWhatsapp ? "phone" : "email"]: event.target.value }, "plan-reply-to")
            }
          />
        </Gap>
        .
      </div>
    </>
  );
}

function DateFields({ plan }: { plan: Planner }) {
  const { range, errors, openDates } = plan;
  return (
    <>
      {(
        [
          ["plan-start", "Check-in", range.start],
          ["plan-end", "Check-out", range.end],
        ] as const
      ).map(([id, label, date]) => (
        <div className="field" key={id}>
          <span className="field-name" id={`${id}-label`}>
            {label} <span>(required)</span>
          </span>
          <button
            type="button"
            id={id}
            className={`date-button ${errors[id] ? "has-error" : ""}`}
            aria-haspopup="dialog"
            aria-labelledby={`${id}-label ${id}`}
            aria-describedby={errors[id] ? `${id}-error` : undefined}
            onClick={openDates}
          >
            <span className={date ? "" : "placeholder"}>
              {date ? dayAndDate(date) : "Add date"}
            </span>
            <Icon name="calendar" size={18} />
          </button>
          {errors[id] && (
            <p className="field-error" id={`${id}-error`}>
              <Icon name="alert" size={16} />
              {errors[id]}
            </p>
          )}
        </div>
      ))}
    </>
  );
}
function ReplyFields({
  prefix,
  form,
  errors,
  set,
}: {
  prefix: string;
  form: Sender;
  errors: Errors;
  set: (patch: Partial<Sender>, ...fixed: string[]) => void;
}) {
  const byWhatsapp = form.reply === "WhatsApp";
  return (
    <>
      <TextField
        id={`${prefix}-name`}
        label="Your name"
        required
        autoComplete="name"
        value={form.name}
        error={errors[`${prefix}-name`]}
        onValue={(name) => set({ name }, `${prefix}-name`)}
      />
      <Segmented
        showLabel
        label="Reply to me on"
        options={["WhatsApp", "Email"] as const}
        value={form.reply}
        onChange={(reply) => set({ reply }, `${prefix}-reply-to`)}
      />
      <TextField
        key={form.reply}
        id={`${prefix}-reply-to`}
        label={byWhatsapp ? "WhatsApp number" : "Email"}
        required
        type={byWhatsapp ? "tel" : "email"}
        autoComplete={byWhatsapp ? "tel" : "email"}
        hint={byWhatsapp ? "With country code, e.g. +971 50 123 4567" : undefined}
        value={byWhatsapp ? form.phone : form.email}
        error={errors[`${prefix}-reply-to`]}
        onValue={(value) => set({ [byWhatsapp ? "phone" : "email"]: value }, `${prefix}-reply-to`)}
      />
    </>
  );
}
function MoreField({ plan }: { plan: Planner }) {
  return (
    <div className="field more-field">
      <label htmlFor="plan-message">
        Anything else? <span>(optional)</span>
      </label>
      <textarea
        id="plan-message"
        maxLength={1000}
        placeholder="A late flight, a long stay, something to celebrate…"
        value={plan.form.message}
        onChange={(event) => plan.set({ message: event.target.value })}
      />
    </div>
  );
}
function StandardForm({ plan }: { plan: Planner }) {
  return (
    <div className="field-grid">
      <ReplyFields prefix="plan" {...plan} />
      <SelectField
        id="plan-building"
        label="Building"
        placeholder="Any building"
        options={buildingChoices.slice(1)}
        value={plan.form.building === anyBuilding ? "" : plan.form.building}
        onValue={(building) => plan.set({ building: building || anyBuilding })}
      />
      <DateFields plan={plan} />
      <Segmented
        showLabel
        label="Guests"
        options={guestChoices.map(String)}
        value={String(plan.form.guests)}
        onChange={(guests) => plan.set({ guests: Number(guests) })}
      />
    </div>
  );
}

/** The request as it stands, with the lowest nightly rate that fits it. */
function Summary({ plan, inSteps = false }: { plan: Planner; inSteps?: boolean }) {
  const { currency } = useSite();
  const { form, range } = plan;
  const fitting = studios.filter(
    ({ building }) => form.building === anyBuilding || building === form.building,
  );
  const lowest = Math.min(...fitting.map(({ aed }) => aed));
  const nights = nightsIn(range);
  const rows = [
    ["Dates", isStay(range) ? stayDates(range) : "Not chosen yet"],
    ["Nights", nights ? String(nights) : "–"],
    ["Guests", String(form.guests)],
    ["Building", form.building === anyBuilding ? "Any" : form.building],
  ];
  if (inSteps)
    rows.push(["Name", form.name], ["Reply", form.reply === "WhatsApp" ? form.phone : form.email]);
  return (
    <div className="request-summary">
      <h4>Your request</h4>
      <dl>
        {rows.map(([label, value]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
      <p>
        <strong>From {price(lowest, currency)}</strong> / night. You see the total before you pay.
      </p>
    </div>
  );
}

const stepTitles = [
  "When are you coming?",
  "How many of you?",
  "Which building?",
  "Who should we reply to?",
  "Ready to send?",
];
const stepFields = [["plan-start", "plan-end"], [], [], ["plan-name", "plan-reply-to"], []];
/** One question at a time, for phones. */
function StepForm({ plan }: { plan: Planner }) {
  const { form, check, submit, status, errors, attempt, set } = plan;
  const [step, setStep] = useState(() => Math.min(5, Math.max(1, Number(param("step")) || 1)) - 1);
  const title = useRef<HTMLHeadingElement>(null);
  const moved = useRef(false);
  const last = step === stepTitles.length - 1;
  useEffect(() => {
    if (moved.current) title.current?.focus();
  }, [step]);
  function go(to: number) {
    moved.current = true;
    setStep(to);
  }
  function next(event: FormEvent) {
    if (last) return void submit(event);
    event.preventDefault();
    if (!stepFields[step].length || check(...stepFields[step])) go(step + 1);
  }
  const choice = (name: string, value: string, label: string, on: boolean, pick: () => void) => (
    <label key={value} className="step-choice">
      <input type="radio" name={name} checked={on} onChange={pick} />
      {label}
      <i aria-hidden="true" />
    </label>
  );
  return (
    <form className="step-form" noValidate aria-label="Plan your stay" onSubmit={next}>
      <div className="step-head">
        {step > 0 && (
          <button type="button" onClick={() => go(step - 1)}>
            <Icon name="left" size={18} />
            Back
          </button>
        )}
        <span className="step-dots" aria-hidden="true">
          {stepTitles.map((name, index) => (
            <i key={name} className={index <= step ? "is-done" : ""} />
          ))}
        </span>
        <span>
          Step {step + 1} of {stepTitles.length}
        </span>
      </div>
      <h4 ref={title} tabIndex={-1}>
        {stepTitles[step]}
      </h4>
      <ErrorSummary errors={errors} attempt={attempt} />
      <div className="step-body" key={step}>
        {step === 0 && <DateFields plan={plan} />}
        {step === 1 && (
          <fieldset>
            <legend className="sr-only">Guests</legend>
            {guestChoices.map((guests) =>
              choice("guests", String(guests), count(guests, "guest"), form.guests === guests, () =>
                set({ guests }),
              ),
            )}
            <p className="field-hint">Studios sleep {stayRules.sleeps}, not counting infants.</p>
          </fieldset>
        )}
        {step === 2 && (
          <fieldset>
            <legend className="sr-only">Building</legend>
            {buildingChoices.map((building) =>
              choice(
                "building",
                building,
                building === anyBuilding ? "Any building" : building,
                form.building === building,
                () => set({ building }),
              ),
            )}
          </fieldset>
        )}
        {step === 3 && <ReplyFields prefix="plan" {...plan} />}
        {last && (
          <>
            <Summary plan={plan} inSteps />
            <MoreField plan={plan} />
          </>
        )}
      </div>
      {plan.trapField}
      {status === "failed" && <NotSent about={`I’d like to ask about a stay. ${form.message}`} />}
      <div className="step-foot">
        {last ? (
          <SendButton sending={status === "sending"}>Send my request</SendButton>
        ) : (
          <Button type="submit" className="send-button">
            Next
          </Button>
        )}
      </div>
    </form>
  );
}

function useNarrow() {
  const query = "(max-width: 760px)";
  const [narrow, setNarrow] = useState(() => window.matchMedia(query).matches);
  useEffect(() => {
    const media = window.matchMedia(query);
    const update = () => setNarrow(media.matches);
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);
  return narrow;
}

export function PlanningPanel({ heading }: { heading: RefObject<HTMLHeadingElement | null> }) {
  const narrow = useNarrow();
  const [standard, setStandard] = useState(() => param("form") === "standard");
  const [sent, setSent] = useState<{ message: SiteMessage; dates: string } | null>(() =>
    previewState() === "sent"
      ? {
          message: { ...sampleSent, name: "Sarah Miller", topic: "stay" },
          dates: stayDates({ start: addDays(today(), 14), end: addDays(today(), 17) }),
        }
      : null,
  );
  const plan = usePlanner((message) =>
    setSent({ message, dates: isStay(plan.range) ? stayDates(plan.range) : "your dates" }),
  );
  if (sent)
    return (
      <Thanks
        message={sent.message}
        action={<Button onClick={() => navigate("/stays")}>Back to studios</Button>}
      >
        We’re checking {sent.dates} for you and will reply{" "}
        {sent.message.reply === "WhatsApp" ? "on WhatsApp" : "by email"} shortly.
      </Thanks>
    );
  const swap = (
    <button type="button" className="edit-link" onClick={() => setStandard(!standard)}>
      {standard ? "Use the short version" : "Use a standard form instead"}
    </button>
  );
  const sending = plan.status === "sending";
  return (
    <div className="planning-panel">
      <div>
        <h3 ref={heading} tabIndex={-1}>
          Let’s plan <strong>your stay.</strong>
        </h3>
        {narrow && !standard ? (
          <StepForm plan={plan} />
        ) : (
          <form noValidate aria-label="Plan your stay" onSubmit={plan.submit}>
            <ErrorSummary errors={plan.errors} attempt={plan.attempt} />
            <fieldset disabled={sending}>
              <legend className="sr-only">Your request</legend>
              {standard ? <StandardForm plan={plan} /> : <SentenceForm plan={plan} />}
              <MoreField plan={plan} />
              {plan.trapField}
            </fieldset>
            {plan.status === "failed" && (
              <NotSent about={`I’d like to ask about a stay. ${plan.form.message}`} />
            )}
            <div className="planning-send">
              <SendButton sending={sending}>Send my request</SendButton>
              <p>
                We use your details only to reply to you. <Link to="/privacy">Privacy policy</Link>
              </p>
            </div>
          </form>
        )}
        {swap}
        <span className="sr-only" role="status">
          {sending ? "Sending your request" : ""}
        </span>
        {plan.datesDialog}
      </div>
      <aside aria-label="Your request">
        {!narrow && <Summary plan={plan} />}
        <p className="see-studios">
          Prefer to check live availability?{" "}
          <Link to="/stays">
            See studios
            <Icon name="arrow" size={16} />
          </Link>
        </p>
      </aside>
    </div>
  );
}

/* Panel C: owners */
const blankLead = { name: "", phone: "", area: "", unit: "" };
const sampleSent: Omit<SiteMessage, "name" | "topic"> = {
  ref: "C-1042",
  email: "",
  phone: "+971501234567",
  reply: "WhatsApp",
  details: [],
  message: "",
};
const slots = Array.from(
  { length: 16 },
  (_, index) => `${10 + Math.floor(index / 2)}:${index % 2 ? "30" : "00"}`,
);
type Lead = typeof blankLead;
const checkLead = (form: Lead, prefix: string) => {
  const found: Errors = {};
  if (!form.name.trim()) found[`${prefix}-name`] = nameError;
  if (!fullNumber(form.phone)) found[`${prefix}-phone`] = phoneError;
  return found;
};

/** Asks for a time. It's a request, because no calendar is connected to say what's free. */
function CallDialog({
  who,
  form,
  setForm,
  onClose,
}: {
  who: string;
  form: Lead;
  setForm: (form: Lead) => void;
  onClose: () => void;
}) {
  const [days] = useState(() =>
    Array.from({ length: 6 }, (_, index) => addDays(today(), index + 1)),
  );
  const [day, setDay] = useState(0);
  const [slot, setSlot] = useState("");
  const [errors, setErrors] = useState<Errors>({});
  const [attempt, setAttempt] = useState(0);
  const [sent, setSent] = useState<SiteMessage | null>(null);
  const { status, send } = useSending("owner");
  async function submit(event: FormEvent) {
    event.preventDefault();
    const found = checkLead(form, "call");
    if (!slot) found["call-slot-0"] = "Choose a time for the call.";
    setErrors(found);
    setAttempt(attempt + 1);
    if (Object.keys(found).length) return;
    const message = await send({
      name: form.name.trim(),
      phone: fullNumber(form.phone),
      email: "",
      reply: "WhatsApp",
      details: [
        ["Call requested", `${dayAndDate(days[day])}, ${slot} Dubai time`],
        ...(form.area ? [["Building or area", form.area] as [string, string]] : []),
        ...(form.unit ? [["Unit type", form.unit] as [string, string]] : []),
      ],
      message: "",
    });
    if (message) setSent(message);
  }
  return (
    <Dialog
      title={sent ? "Call requested" : "Book a 15-min call"}
      className="call-dialog"
      onClose={onClose}
    >
      {sent ? (
        <>
          <p className="dialog-intro" role="status">
            Thanks, {sent.name.split(" ")[0]}. {who} will confirm {dayAndDate(days[day])} at {slot}{" "}
            (Dubai time) on WhatsApp.
          </p>
          <p className="field-hint">
            Preview: the form isn’t connected yet, so nothing left this browser.
          </p>
          <Button className="btn-wide" onClick={onClose}>
            Done
          </Button>
        </>
      ) : (
        <form noValidate onSubmit={submit}>
          <p className="dialog-intro">Pick a time that suits you. All times are Dubai time.</p>
          <ErrorSummary errors={errors} attempt={attempt} />
          <fieldset className="call-choices is-days">
            <legend>Day</legend>
            {days.map((date, index) => (
              <label key={index}>
                <input
                  type="radio"
                  name="call-day"
                  checked={day === index}
                  onChange={() => setDay(index)}
                />
                <span>{dayAndDate(date)}</span>
              </label>
            ))}
          </fieldset>
          <fieldset className="call-choices">
            <legend>Time</legend>
            {slots.map((time, index) => (
              <label key={time}>
                <input
                  type="radio"
                  name="call-slot"
                  id={`call-slot-${index}`}
                  checked={slot === time}
                  onChange={() => {
                    setErrors(({ "call-slot-0": _, ...rest }) => rest);
                    setSlot(time);
                  }}
                />
                <span>{time}</span>
              </label>
            ))}
          </fieldset>
          <LeadFields
            prefix="call"
            form={form}
            setForm={setForm}
            errors={errors}
            setErrors={setErrors}
          />
          {status === "failed" && <NotSent about="I’d like to book a call about my property." />}
          <SendButton sending={status === "sending"}>Ask for this time</SendButton>
          <p className="field-hint">We’ll confirm it on WhatsApp.</p>
        </form>
      )}
    </Dialog>
  );
}

function LeadFields({
  prefix,
  form,
  setForm,
  errors,
  setErrors,
}: {
  prefix: string;
  form: Lead;
  setForm: (form: Lead) => void;
  errors: Errors;
  setErrors: (change: (errors: Errors) => Errors) => void;
}) {
  const set = (key: "name" | "phone") => (value: string) => {
    setErrors(({ [`${prefix}-${key}`]: _, ...rest }) => rest);
    setForm({ ...form, [key]: value });
  };
  return (
    <div className="field-grid">
      <TextField
        id={`${prefix}-name`}
        label="Your name"
        required
        autoComplete="name"
        value={form.name}
        error={errors[`${prefix}-name`]}
        onValue={set("name")}
      />
      <TextField
        id={`${prefix}-phone`}
        label="WhatsApp number"
        required
        type="tel"
        autoComplete="tel"
        placeholder="+971 50 123 4567"
        value={form.phone}
        error={errors[`${prefix}-phone`]}
        onValue={set("phone")}
      />
    </div>
  );
}

const promises: [IconName, string][] = [
  ["shield", "DET licensing handled"],
  ["wallet", "One clear fee"],
  ["document", "Monthly statements"],
];
export function OwnerPanel({
  heading,
  people,
}: {
  heading: RefObject<HTMLHeadingElement | null>;
  people: Team | null;
}) {
  const state = previewState();
  const lead = people?.ownerLead;
  const who = lead?.name ?? "Our owner team";
  const [calling, setCalling] = useState(state === "call");
  const [form, setForm] = useSaved<Lead>("contact-owner", blankLead);
  const [errors, setErrors] = useState<Errors>({});
  const [attempt, setAttempt] = useState(0);
  const [sent, setSent] = useState<SiteMessage | null>(
    state === "sent" ? { ...sampleSent, name: "Omar Haddad", topic: "owner" } : null,
  );
  const { status, send, trapField } = useSending("owner");
  async function submit(event: FormEvent) {
    event.preventDefault();
    const found = checkLead(form, "owner");
    setErrors(found);
    setAttempt(attempt + 1);
    if (Object.keys(found).length) return;
    const message = await send({
      name: form.name.trim(),
      phone: fullNumber(form.phone),
      email: "",
      reply: "WhatsApp",
      details: (
        [
          ["Building or area", form.area],
          ["Unit type", form.unit],
        ] as [string, string][]
      ).filter(([, value]) => value),
      message: "",
    });
    if (!message) return;
    setForm(blankLead);
    setSent(message);
  }
  if (sent)
    return (
      <Thanks
        message={sent}
        action={
          <Button onClick={() => navigate("/list-your-property#calculator")}>
            Estimate my income
          </Button>
        }
      >
        {who} will message you on WhatsApp within one working day.
      </Thanks>
    );
  return (
    <div className="owner-panel">
      <div>
        <h3 ref={heading} tabIndex={-1}>
          Let’s talk about <strong>your home.</strong>
        </h3>
        <ul className="owner-promises">
          {promises.map(([icon, label]) => (
            <li key={label}>
              <Icon name={icon} />
              {label}
            </li>
          ))}
        </ul>
        <div className="person-card">
          <span className="person-photo" aria-hidden="true">
            {lead ? lead.name[0] : <Icon name="home" size={26} />}
          </span>
          <p>
            <strong>
              {lead ? `Talk to ${lead.name}, our owner lead` : "Talk to our owner team"}
            </strong>
            <span>{lead ? lead.speaks.join(" · ") : "Licensing, fees and your income"}</span>
          </p>
          <div>
            <Button variant="dark" className="btn-md" onClick={() => setCalling(true)}>
              <Icon name="calendar" size={17} />
              Book a 15-min call
            </Button>
            <LinkButton
              className="btn-md"
              href={askConcierge("I’d like to talk about my property in Dubai.")}
              {...newTab}
            >
              <Icon name="whatsapp" size={18} />
              WhatsApp us
            </LinkButton>
          </div>
        </div>
      </div>
      <div className="owner-form-card">
        <form noValidate aria-label="Your property" onSubmit={submit}>
          <h4>Or leave your details</h4>
          <ErrorSummary errors={errors} attempt={attempt} />
          <fieldset disabled={status === "sending"}>
            <legend className="sr-only">Your details</legend>
            <LeadFields
              prefix="owner"
              form={form}
              setForm={setForm}
              errors={errors}
              setErrors={setErrors}
            />
            <div className="field-grid">
              <SelectField
                id="owner-area"
                label="Building or area"
                placeholder="Choose one"
                options={areas}
                value={form.area}
                onValue={(area) => setForm({ ...form, area })}
              />
              <SelectField
                id="owner-unit"
                label="Unit type"
                placeholder="Choose one"
                options={[...units]}
                value={form.unit}
                onValue={(unit) => setForm({ ...form, unit })}
              />
            </div>
            {trapField}
          </fieldset>
          {status === "failed" && <NotSent about="I’d like to talk about my property in Dubai." />}
          <SendButton sending={status === "sending"}>Send my details</SendButton>
          <p className="field-hint">
            We use your details only to reply to you. <Link to="/privacy">Privacy policy</Link>
          </p>
        </form>
        <Link to="/list-your-property#calculator" className="estimate-link">
          <span>
            Want numbers first? <strong>Estimate your income</strong>
          </span>
          <Icon name="arrow" size={18} />
        </Link>
      </div>
      {calling && (
        <CallDialog who={who} form={form} setForm={setForm} onClose={() => setCalling(false)} />
      )}
    </div>
  );
}

/* The general form, for everything the three panels don't cover */
const subjects = [
  "A booking I have",
  "A future stay",
  "My property",
  "Partnership or press",
  "Something else",
];
const blankNote = {
  name: "",
  reply: "WhatsApp" as Sender["reply"],
  phone: "",
  email: "",
  about: "",
  message: "",
};
type Note = typeof blankNote;
const sampleNote: Note = {
  ...blankNote,
  name: "Layla Rahman",
  reply: "Email",
  email: "layla@example.com",
  about: "Partnership or press",
  message: "We’re writing about design-led stays in Dubai and would love to photograph a studio.",
};
function checkNote(form: Note) {
  const found = checkSender(form, "write");
  if (!form.message.trim()) found["write-message"] = "Add a short message so we know how to help.";
  return found;
}

export function WriteForm() {
  // Its design states sit under ?topic=write, apart from the panels' own.
  const state = param("topic") === "write" ? previewState() : null;
  const [form, setForm] = useSaved<Note>(
    state ? `contact-write-${state}` : "contact-write",
    state === "filled" || state === "offline" ? sampleNote : blankNote,
  );
  const [errors, setErrors] = useState<Errors>(() =>
    state === "errors" ? checkNote(blankNote) : {},
  );
  const [attempt, setAttempt] = useState(state === "errors" ? 1 : 0);
  const [sent, setSent] = useState<SiteMessage | null>(
    state === "sent" ? { ...sampleSent, name: "Layla Rahman", topic: "general" } : null,
  );
  const { status, send, trapField } = useSending("general", state);
  const sending = status === "sending";
  const set = (patch: Partial<Note>, ...fixed: string[]) => {
    setErrors((all) =>
      Object.fromEntries(Object.entries(all).filter(([id]) => !fixed.includes(id))),
    );
    setForm((current) => ({ ...current, ...patch }));
  };
  async function submit(event: FormEvent) {
    event.preventDefault();
    const found = checkNote(form);
    setErrors(found);
    setAttempt(attempt + 1);
    if (Object.keys(found).length) return;
    const message = await send({
      ...senderOf(form),
      // Owners go to Leads in Nest HQ, everyone else to the Inbox.
      topic: form.about === "My property" ? "owner" : "general",
      details: form.about ? [["About", form.about]] : [],
      message: form.message.trim(),
    });
    if (!message) return;
    setForm(blankNote);
    setSent(message);
  }
  if (sent)
    return (
      <Thanks
        message={sent}
        action={
          <Button
            variant="secondary"
            onClick={() => {
              setSent(null);
              requestAnimationFrame(() => document.getElementById("write-name")?.focus());
            }}
          >
            Write another message
          </Button>
        }
      >
        We have your message and will reply {sent.reply === "WhatsApp" ? "on WhatsApp" : "by email"}{" "}
        within one working day.
      </Thanks>
    );
  return (
    <form noValidate aria-labelledby="write-title" onSubmit={submit}>
      <ErrorSummary errors={errors} attempt={attempt} />
      <fieldset disabled={sending}>
        <legend className="sr-only">Your message</legend>
        <div className="field-grid">
          <ReplyFields prefix="write" form={form} errors={errors} set={set} />
          <SelectField
            id="write-about"
            label="What’s it about?"
            placeholder="Choose one (optional)"
            options={subjects}
            value={form.about}
            onValue={(about) => set({ about })}
          />
        </div>
        <Field
          id="write-message"
          label="Your message"
          required
          className="more-field"
          hint={
            form.about === subjects[0] ? "Add your booking reference if you have it." : undefined
          }
          error={errors["write-message"]}
        >
          {(props) => (
            <textarea
              {...props}
              maxLength={2000}
              value={form.message}
              onChange={(event) => set({ message: event.target.value }, "write-message")}
            />
          )}
        </Field>
        {trapField}
      </fieldset>
      {status === "failed" && <NotSent about={form.message} />}
      <div className="planning-send">
        <SendButton sending={sending}>Send message</SendButton>
        <p>
          We use your details only to reply to you. <Link to="/privacy">Privacy policy</Link>
        </p>
      </div>
      <span className="sr-only" role="status">
        {sending ? "Sending your message" : ""}
      </span>
    </form>
  );
}
