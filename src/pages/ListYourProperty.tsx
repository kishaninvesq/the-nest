import { useEffect, useRef, useState, type CSSProperties, type FormEvent } from "react";
import { landlordQuestions } from "../content";
import { openInNewTab, OwnerSent } from "../controls";
import { BrowsePage, ErrorSummary, SelectField, TextField, type Errors } from "../journey";
import { Lines } from "../motion";
import { Button, Icon, Kicker, LinkButton, Photo, whatsapp } from "../nest";
import { Link, navigate, previewState } from "../router";
import { Owners } from "../sections";
import { useSite } from "../store";
import { Accordion, Segmented, Supply, useReading } from "../ui";

export const areas = ["Stonehenge II", "Vitality Residence", "Other JVC building", "Other Dubai area"];
export const units = ["Studio", "1 BR", "2 BR", "3 BR+"] as const;
export const furnishings = ["Furnished", "Partly", "Unfurnished"] as const;
const views = ["Community", "Pool", "Skyline", "Not sure"];
type Unit = {
  area: string;
  unit: (typeof units)[number];
  furnishing: (typeof furnishings)[number];
  view: string;
  rented: boolean;
};

const services = [
  ["DET licensing & permits", "We prepare the application, the inspection and the renewals."],
  ["Furnishing & styling", "A furnishing plan for your unit, then delivery and set-up."],
  ["Photography & listing", "Photos, copy and a listing on our own site and the main platforms."],
  ["Dynamic pricing", "Rates that move with the season, the weekday and demand."],
  [
    "Guest care & check-in",
    "Enquiries, ID registration, check-in guides and help during the stay.",
  ],
  ["Housekeeping & maintenance", "Cleaning and linen after every stay, and repairs when needed."],
];
const steps: [string, string, string][] = [
  ["Day 1", "Free estimate", "You send the basics. We come back with a range."],
  ["To confirm", "Walkthrough & agreement", "We see the unit and agree the terms."],
  ["To confirm", "Licensing & setup", "DET permit, furnishing and smart lock."],
  ["To confirm", "Photos & launch", "Your home goes live."],
  ["To confirm", "First guests", "You get your first monthly statement."],
];
const anchors: [string, string][] = [
  ["services", "Services"],
  ["fees", "How the fee works"],
  ["calculator", "Calculator"],
  ["faq", "FAQ"],
];
const page = "/list-your-property";

function StickyBar({ shown }: { shown: boolean }) {
  const current = useReading(anchors.map(([id]) => id));
  return (
    <div className={`owner-bar ${shown ? "is-shown" : ""}`} inert={!shown}>
      <nav className="shell" aria-label="On this page">
        {anchors.map(([id, label]) => (
          <Link
            key={id}
            to={`${page}#${id}`}
            aria-current={current === id ? "location" : undefined}
          >
            {label}
          </Link>
        ))}
        <Button className="btn-md" onClick={() => navigate(`${page}#estimate`)}>
          Get my free estimate
        </Button>
      </nav>
    </div>
  );
}

/** Drag, tap or use the arrow keys. The native range input does the work underneath. */
function BeforeAfter() {
  const [split, setSplit] = useState(50);
  const rtl = document.documentElement.dir === "rtl";
  return (
    <figure className="before-after" style={{ "--split": `${split}%` } as CSSProperties}>
      <div className="after">
        <Photo name="sage" alt="Placeholder for the finished unit" />
        <span>After</span>
      </div>
      <div className="before">
        <p>
          Before photo
          <Supply />
        </p>
        <span>Before</span>
      </div>
      <i aria-hidden="true">
        <Icon name="left" size={16} />
        <Icon name="right" size={16} />
      </i>
      <input
        type="range"
        min={0}
        max={100}
        value={split}
        dir={rtl ? "rtl" : "ltr"}
        aria-label="Compare before and after"
        aria-valuetext={`${split}% before, ${100 - split}% after`}
        onChange={(event) => setSplit(Number(event.target.value))}
      />
    </figure>
  );
}

const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const sampleShape = [92, 90, 86, 72, 56, 44, 40, 42, 54, 74, 88, 100];
function Calculator({ unit, setUnit }: { unit: Unit; setUnit: (unit: Unit) => void }) {
  // Set this from the client's rate data. The design for it opens with ?state=data.
  const hasData = previewState() === "data";
  const set = <K extends keyof Unit>(key: K, value: Unit[K]) => setUnit({ ...unit, [key]: value });
  return (
    <div className="calculator dark grain">
      <div className="calculator-inputs">
        <SelectField
          id="calc-area"
          label="Building or area"
          placeholder="Choose one"
          options={areas}
          value={unit.area}
          onValue={(value) => set("area", value)}
        />
        <Segmented
          showLabel
          label="Unit type"
          options={units}
          value={unit.unit}
          onChange={(value) => set("unit", value)}
        />
        <Segmented
          showLabel
          label="Furnishing"
          options={furnishings}
          value={unit.furnishing}
          onChange={(value) => set("furnishing", value)}
        />
        <div className="calculator-row">
          <SelectField
            id="calc-view"
            label="View"
            placeholder="Choose one"
            options={views}
            value={unit.view}
            onValue={(value) => set("view", value)}
          />
          <p>
            Currently rented?
            <button
              type="button"
              role="switch"
              className="switch"
              aria-checked={unit.rented}
              aria-label="Currently rented"
              onClick={() => set("rented", !unit.rented)}
            />
          </p>
        </div>
      </div>
      <div className="calculator-output" aria-live="polite">
        <p className="kicker">Estimated monthly income</p>
        {hasData ? (
          <>
            <p className="calculator-range">AED [X] – [Y]</p>
            <div className="season-chart" aria-hidden="true">
              {months.map((month, index) => (
                <span key={month}>
                  <i style={{ height: `${sampleShape[index]}%` }} />
                  {month[0]}
                </span>
              ))}
            </div>
            <table className="sr-only">
              <caption>Estimated income by month</caption>
              <tbody>
                {months.map((month) => (
                  <tr key={month}>
                    <th scope="row">{month}</th>
                    <td>Client to supply</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p>vs. typical long lease ≈ AED [Z] / month</p>
            <Supply>Sample shape only. Client to supply the data</Supply>
          </>
        ) : (
          <>
            <p className="calculator-range is-text">Let’s work out your exact number.</p>
            <p>
              Every unit is different, so we don’t guess. We’ll look at your building, view and
              furnishing, and send a range within one working day.
            </p>
          </>
        )}
        <Button onClick={() => navigate(`${page}#estimate`)}>
          Get my exact estimate <Icon name="arrow" size={17} />
        </Button>
        <small>
          {hasData
            ? "Estimates use recent JVC short-stay data and are not a guarantee of income."
            : "An estimate is not a guarantee of income."}
        </small>
      </div>
    </div>
  );
}

function LeadForm({ unit, setUnit }: { unit: Unit; setUnit: (unit: Unit) => void }) {
  const blank = { name: "", phone: "+971 ", email: "", number: "", from: "", message: "" };
  const [form, setForm] = useState(blank);
  const [agreed, setAgreed] = useState(false);
  const [errors, setErrors] = useState<Errors>({});
  const [attempt, setAttempt] = useState(0);
  const [sent, setSent] = useState<{ name: string; url: string } | null>(null);
  const set = (key: keyof typeof form) => (value: string) => {
    setErrors(({ [`lead-${key}`]: _, ...rest }) => rest);
    setForm({ ...form, [key]: value });
  };
  function submit(event: FormEvent) {
    event.preventDefault();
    const found: Errors = {};
    const number = form.phone.replace(/[\s().-]/g, "");
    if (!form.name.trim()) found["lead-name"] = "Enter your name.";
    if (!/^\+[1-9]\d{7,14}$/.test(number))
      found["lead-phone"] = "Enter a WhatsApp number with country code, e.g. +971 50 123 4567.";
    if (form.email && !/^\S+@\S+\.\S{2,}$/.test(form.email.trim()))
      found["lead-email"] = "Check your email address, or leave it empty.";
    if (!unit.area) found["lead-area"] = "Choose your building or area.";
    if (!agreed) found["lead-agree"] = "Tick the box so we can contact you.";
    setErrors(found);
    setAttempt(attempt + 1);
    if (Object.keys(found).length) return;
    // At launch this posts to the CRM's Leads module. Until then WhatsApp carries the details.
    const details = [
      ["Name", form.name.trim()],
      ["WhatsApp", number],
      ["Email", form.email.trim()],
      ["Building or area", unit.area],
      ["Unit number", form.number],
      ["Unit type", unit.unit],
      ["Furnishing", unit.furnishing],
      ["View", unit.view],
      ["Currently rented", unit.rented ? "Yes" : "No"],
      ["Available from", form.from],
      ["Message", form.message],
    ].filter(([, value]) => value);
    const url = whatsapp(
      `Hello The Nest, I’d like a free income estimate.\n${details.map(([label, value]) => `${label}: ${value}`).join("\n")}`,
    );
    openInNewTab(url);
    setSent({ name: form.name.trim(), url });
  }
  if (sent)
    return (
      <OwnerSent
        {...sent}
        onDone={() => {
          setSent(null);
          setForm(blank);
          setAgreed(false);
        }}
      />
    );
  return (
    <form noValidate onSubmit={submit}>
      <ErrorSummary errors={errors} attempt={attempt} />
      <div className="field-grid">
        <TextField
          id="lead-name"
          label="Name"
          required
          autoComplete="name"
          value={form.name}
          error={errors["lead-name"]}
          onValue={set("name")}
        />
        <TextField
          id="lead-phone"
          label="WhatsApp number"
          required
          type="tel"
          autoComplete="tel"
          value={form.phone}
          error={errors["lead-phone"]}
          onValue={set("phone")}
        />
        <TextField
          id="lead-email"
          label="Email (optional)"
          type="email"
          autoComplete="email"
          value={form.email}
          error={errors["lead-email"]}
          onValue={set("email")}
        />
        <SelectField
          id="lead-area"
          label="Building"
          required
          placeholder="Choose one"
          options={areas}
          value={unit.area}
          error={errors["lead-area"]}
          onValue={(area) => {
            setErrors(({ "lead-area": _, ...rest }) => rest);
            setUnit({ ...unit, area });
          }}
        />
        <TextField
          id="lead-number"
          label="Unit number (optional)"
          value={form.number}
          onValue={set("number")}
        />
        <SelectField
          id="lead-unit"
          label="Unit type"
          placeholder="Choose one"
          options={[...units]}
          value={unit.unit}
          onValue={(value) => setUnit({ ...unit, unit: value as Unit["unit"] })}
        />
        <SelectField
          id="lead-furnishing"
          label="Furnishing"
          placeholder="Choose one"
          options={[...furnishings]}
          value={unit.furnishing}
          onValue={(value) => setUnit({ ...unit, furnishing: value as Unit["furnishing"] })}
        />
        <TextField
          id="lead-from"
          label="Available from"
          type="date"
          value={form.from}
          onValue={set("from")}
        />
        <div className="field is-full">
          <label htmlFor="lead-message">Message</label>
          <textarea
            id="lead-message"
            maxLength={500}
            value={form.message}
            onChange={(event) => set("message")(event.target.value)}
          />
        </div>
      </div>
      <label className="check-row">
        <input
          id="lead-agree"
          type="checkbox"
          checked={agreed}
          aria-describedby={errors["lead-agree"] ? "lead-agree-error" : undefined}
          onChange={(event) => {
            setErrors(({ "lead-agree": _, ...rest }) => rest);
            setAgreed(event.target.checked);
          }}
        />
        The Nest can contact me about my apartment (required)
      </label>
      {errors["lead-agree"] && (
        <p className="field-error" id="lead-agree-error">
          <Icon name="alert" size={16} />
          {errors["lead-agree"]}
        </p>
      )}
      <Button type="submit" className="btn-wide">
        Send my details
      </Button>
      <p className="form-privacy">Opens WhatsApp with your details filled in, ready to send.</p>
    </form>
  );
}

export default function ListYourProperty() {
  const { setOwnerOpen } = useSite();
  const hero = useRef<HTMLElement>(null);
  const [past, setPast] = useState(false);
  const [unit, setUnit] = useState<Unit>({
    area: "",
    unit: "Studio",
    furnishing: "Furnished",
    view: "",
    rented: false,
  });
  useEffect(() => {
    const observer = new IntersectionObserver(([entry]) => setPast(!entry.isIntersecting), {
      rootMargin: "-80px 0px 0px 0px",
    });
    observer.observe(hero.current!);
    return () => observer.disconnect();
  }, []);
  const toForm = () => navigate(`${page}#estimate`);
  return (
    <BrowsePage className="owners-page">
      <StickyBar shown={past} />
      <section className="owner-hero dark grain pattern" ref={hero}>
        <div className="shell">
          <div>
            <Kicker>For property owners · JVC &amp; Dubai</Kicker>
            <h1>
              <Lines
                lines={[
                  "Your home,",
                  "earning more than",
                  <strong key="lease">a long lease</strong>,
                ]}
              />
            </h1>
            <p>
              We furnish, license, price, clean and host. You get a monthly statement and your
              income.
            </p>
            <div className="owners-actions">
              <Button onClick={toForm}>Get my free estimate</Button>
              <Button variant="secondary" onClick={() => navigate("/owner/sign-up")}>
                Apply as an owner
              </Button>
              <Button variant="ghost" onClick={() => navigate(`${page}#fees`)}>
                See how the fee works
              </Button>
            </div>
            <p className="owners-signin">
              Already with us? <a href="/owner-login" onClick={(event) => (event.preventDefault(), navigate("/owner-login"))}>Owner login</a>
            </p>
          </div>
          <div className="owners-arch">
            <Photo
              name="terrace"
              position="14% 50%"
              alt="Styled studio lounge with a leather sofa beneath a lit pendant lamp"
              loading="eager"
            />
            <div className="estimate-chip">
              <span className="estimate-icon">
                <Icon name="document" size={17} />
              </span>
              <p>
                <strong>Owner statement · March</strong>
                <span>Sample · Paid on the 10th</span>
              </p>
            </div>
          </div>
        </div>
      </section>
      <section className="shell ledger" aria-label="The Nest at a glance">
        {[
          ["8", "Studios managed", "Across two JVC buildings"],
          ["DET", "Licensing handled", "Permits and renewals"],
          ["24/7", "Guest care", "A local team in Dubai"],
          ["1 day", "Estimate turnaround", "One working day"],
        ].map(([figure, label, line]) => (
          <div className="ledger-item" key={label}>
            <p className="ledger-figure">{figure}</p>
            <h2>{label}</h2>
            <p className="ledger-line">{line}</p>
          </div>
        ))}
      </section>

      <section className="shell section-gap" id="services" aria-labelledby="services-title">
        <Kicker index="01">What we do</Kicker>
        <h2 id="services-title">
          We handle <strong>everything</strong>
        </h2>
        <ol className="service-grid">
          {services.map(([title, copy], index) => (
            <li key={title}>
              <span aria-hidden="true">0{index + 1}</span>
              <h3>{title}</h3>
              <p>{copy}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="owner-steps section-gap" aria-labelledby="steps-title">
        <div className="shell">
          <Kicker index="02">From call to first guest</Kicker>
          <h2 id="steps-title">
            How it <strong>works</strong>
          </h2>
          <ol className="trip-timeline">
            {steps.map(([when, title, copy]) => (
              <li key={title}>
                <span className="kicker">{when}</span>
                <strong>{title}</strong>
                <span>{copy}</span>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="shell fee-split section-gap" id="fees" aria-labelledby="fees-title">
        <div>
          <Kicker index="03">Transparent fees</Kicker>
          <h2 id="fees-title">
            One simple fee. <strong>No surprises.</strong>
          </h2>
          <p>
            We take one percentage of what your home earns from bookings. If it doesn’t earn, we
            don’t either.
          </p>
          <p>Statements and payouts monthly, by bank transfer.</p>
        </div>
        <div className="fee-card">
          <p className="fee-figure">
            [XX]% <span>of booking revenue</span>
          </p>
          <Supply>Client to supply the real fee</Supply>
          <div className="fee-lists">
            <div>
              <h3>Included</h3>
              <ul>
                {[
                  "Licensing admin",
                  "Pricing",
                  "Guest care",
                  "Cleaning coordination",
                  "Monthly statement",
                ].map((item) => (
                  <li key={item}>
                    <Icon name="check" size={16} />
                    {item}
                  </li>
                ))}
              </ul>
            </div>
            <div>
              <h3>Paid separately</h3>
              <ul>
                {["Furnishing, if needed", "DET permit fees", "Utilities", "Maintenance parts"].map(
                  (item) => (
                    <li key={item}>
                      <Icon name="minus" size={16} />
                      {item}
                    </li>
                  ),
                )}
              </ul>
            </div>
          </div>
          <table>
            <caption>Illustrative example. Your estimate uses your unit’s real data.</caption>
            <tbody>
              {[
                ["Monthly booking revenue", "AED [X]"],
                ["Platform & payment fees", "− [X]"],
                ["Management fee", "− [X]"],
                ["Paid to you", "AED [X]"],
              ].map(([label, value]) => (
                <tr key={label}>
                  <th scope="row">{label}</th>
                  <td>{value}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="shell section-gap" id="calculator" aria-labelledby="calculator-title">
        <Kicker index="04">Estimate your income</Kicker>
        <h2 id="calculator-title">
          What could your home <strong>earn?</strong>
        </h2>
        <Calculator unit={unit} setUnit={setUnit} />
      </section>

      <section className="shell section-gap" aria-labelledby="proof-title">
        <Kicker index="05">Owners on The Nest</Kicker>
        <h2 id="proof-title">
          Your unit, <strong>before and after</strong>
        </h2>
        <BeforeAfter />
      </section>

      <section
        className="shell fee-split section-gap"
        id="estimate"
        tabIndex={-1}
        aria-labelledby="estimate-title"
      >
        <div>
          <Kicker index="06">Get your free estimate</Kicker>
          <h2 id="estimate-title">
            Tell us about <strong>your home</strong>
          </h2>
          <h3>What happens next</h3>
          <ol className="next-list">
            {[
              "We review your details",
              "We call you on WhatsApp",
              "You get your estimate within one working day",
            ].map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ol>
          <LinkButton
            href={whatsapp("Hello The Nest, I’d like to ask about listing my home.")}
            target="_blank"
            rel="noreferrer"
          >
            <Icon name="whatsapp" />
            Ask on WhatsApp first
          </LinkButton>
        </div>
        <LeadForm unit={unit} setUnit={setUnit} />
      </section>

      <section className="shell narrow section-gap" id="faq" aria-labelledby="faq-title">
        <h2 id="faq-title">
          Landlord <strong>questions</strong>
        </h2>
        <Accordion items={landlordQuestions} />
      </section>
      <Owners onEstimate={() => setOwnerOpen(true)} />
    </BrowsePage>
  );
}
