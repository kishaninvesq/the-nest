import { useEffect, useRef, useState, type ReactNode } from "react";
import { appGaps, appSteps, firstName, flow, maskIban, paperBy, paperGaps, paperName, papersOf, type Application, type StepKey } from "../hq/flow";
import { CheckLine, FileField, IbanField, OwnerPill, SavedNote, StepRail } from "../hq/flowUi";
import { lens } from "../hq/glass";
import { Card, Choose, Input } from "../hq/ui";
import { Button, Icon } from "../nest";
import { Link, navigate } from "../router";
import { useOwner } from "./context";
import { greeting, Steps, Tonight } from "./parts";
import { Evening, SiteBody } from "./Street";

const nationalities = ["AE", "SA", "GB", "IN", "JO", "LB", "EG", "PK", "DE", "FR", "US", "SG", "Other"];
const languages = ["English", "العربية Arabic", "हिन्दी Hindi", "Русский Russian", "Français French"];

/** The light shell around both wizards: brand, where you are, autosave and a way out. */
export function WizardFrame({
  title,
  progress,
  saved,
  exit,
  aside,
  rail,
  children,
  footer,
}: {
  title: string;
  progress: { at: number; of: number; label: string };
  saved: number;
  exit: { label: string; to: string };
  aside?: ReactNode;
  rail: ReactNode;
  children: ReactNode;
  footer: ReactNode;
}) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    heading.current?.focus({ preventScroll: true });
    window.scrollTo({ top: 0 });
    document.querySelector(".wizard-main")?.scrollTo({ top: 0 });
  }, [progress.label]);
  return (
    <div className={`wizard ${aside ? "has-aside" : ""}`}>
      <header className="wizard-top glass" ref={lens}>
        <Link to="/owner" className="wizard-brand" aria-label="The Nest owner portal, home">
          <svg aria-hidden="true" viewBox="0 0 40 40" fill="none" width="22" height="22">
            <path d="m20 2 18 18-18 18L2 20 20 2Z" />
            <path d="m9 22 11-11 11 11m-19 4 8-8 8 8m-11 3 3-3 3 3" />
          </svg>
          <span>
            THE NEST <b>Owners</b>
          </span>
        </Link>
        <p className="wizard-name">{title}</p>
        <SavedNote at={saved} />
        <Button variant="secondary" onClick={() => navigate(exit.to)}>
          {exit.label}
        </Button>
      </header>
      <div className="wizard-progress" aria-hidden="true">
        <i style={{ width: `${(progress.at / progress.of) * 100}%` }} />
      </div>
      <div className="wizard-body">
        <aside className="wizard-rail">{rail}</aside>
        <main id="main" tabIndex={-1} className="wizard-main">
          <p className="wizard-step" role="status">
            Step {progress.at} of {progress.of}: {progress.label}
          </p>
          <h1 ref={heading} tabIndex={-1}>
            {progress.label}
          </h1>
          {children}
          <div className="wizard-foot">{footer}</div>
        </main>
        {aside && <aside className="wizard-aside">{aside}</aside>}
      </div>
    </div>
  );
}

/** Problems on this step, each a link to its field. Shown when Continue is pressed too early. */
export function StepErrors({ gaps, shown }: { gaps: string[]; shown: boolean }) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (shown && gaps.length) box.current?.focus();
  }, [shown]);
  if (!shown || !gaps.length) return null;
  return (
    <div className="step-errors" ref={box} tabIndex={-1} role="alert">
      <p>
        <Icon name="alert" size={16} />
        <strong>{gaps.length === 1 ? "One thing left on this step" : `${gaps.length} things left on this step`}</strong>
      </p>
      <ul>
        {gaps.map((gap) => (
          <li key={gap}>{gap}</li>
        ))}
      </ul>
    </div>
  );
}

export function ApplicationWizard({ step: asked }: { step?: string }) {
  const { me, act } = useOwner();
  const steps = appSteps.map(([key]) => key);
  const step: StepKey = (steps as string[]).includes(asked ?? "") ? (asked as StepKey) : "about";
  const [saved, setSaved] = useState(0);
  const [tried, setTried] = useState(false);
  const app = me.app;
  const gaps = appGaps(app);
  const at = steps.indexOf(step);
  const request = me.status === "Info requested" ? me.request : undefined;
  useEffect(() => setTried(false), [step]);
  // Every field saves as it changes.
  const change = (patch: (app: Application) => Application) =>
    act(() => {
      flow.updateApp(me.id, patch);
      setSaved(Date.now());
    });
  const go = (key: StepKey) => navigate(`/owner/apply/${key}`);
  const next = () => {
    if (gaps[step].length) return setTried(true);
    go(steps[at + 1]);
  };
  const left = steps.filter((key) => key !== "review" && gaps[key].length);
  const added = papersOf(app)
    .filter((one) => one.step === step && paperBy(app, one.key) === "team" && !paperGaps(app, one.key).length)
    .map(({ key }) => paperName(app, key));
  /** The team can ask for bank details with the application. Otherwise they can wait. */
  const bankCanWait = !app.papers?.bank || app.papers.bank === "later";
  const about = app.about;
  const set = <K extends keyof Application>(part: K, patch: Partial<Application[K]>) =>
    change((now) => ({ ...now, [part]: { ...now[part], ...patch } }));
  const field = (label: string, value: string, onValue: (value: string) => void, extra: { hint?: string; type?: string; auto?: string } = {}) => (
    <Input label={label} hint={extra.hint}>
      {(id) => (
        <input
          id={id}
          type={extra.type ?? "text"}
          autoComplete={extra.auto}
          value={value}
          onChange={(event) => onValue(event.target.value)}
        />
      )}
    </Input>
  );
  return (
    <WizardFrame
      title="Owner application"
      progress={{ at: at + 1, of: steps.length, label: appSteps[at][1] }}
      saved={saved}
      exit={{ label: "Save and continue later", to: "/owner" }}
      rail={
        <StepRail
          label="Application steps"
          current={step}
          onPick={(key) => go(key as StepKey)}
          steps={appSteps.map(([key, label]) => ({
            key,
            label,
            state:
              request?.step === key
                ? "error"
                : key === "review"
                  ? left.length
                    ? "todo"
                    : "done"
                  : gaps[key].length
                    ? "todo"
                    : "done",
          }))}
        />
      }
      footer={
        <>
          {at > 0 && (
            <Button variant="secondary" onClick={() => go(steps[at - 1])}>
              <Icon name="left" size={16} />
              Back
            </Button>
          )}
          {step === "payout" && !app.payout.later && bankCanWait && (
            <Button variant="ghost" onClick={() => (set("payout", { later: true }), go("agreement"))}>
              Add later
            </Button>
          )}
          {step !== "review" ? (
            <Button onClick={next}>
              Continue
              <Icon name="right" size={16} />
            </Button>
          ) : (
            <Button
              disabled={left.length > 0}
              onClick={() =>
                act(() => {
                  flow.submitApp(me.id);
                  navigate("/owner");
                })
              }
            >
              {request ? "Send to the team" : "Submit application"}
            </Button>
          )}
        </>
      }
    >
      {request && request.step === step && (
        <div className="request-card tone-warning">
          <Icon name="alert" size={18} />
          <div>
            <strong>We need one more thing</strong>
            <p>{request.message}</p>
          </div>
        </div>
      )}
      {added.length > 0 && (
        <p className="inline-note tone-info">
          <Icon name="info" size={16} />
          We added {added.length > 1 ? "these" : "this"} for you: {added.join(", ")}. Check {added.length > 1 ? "they’re" : "it’s"} right before you go on.
        </p>
      )}
      <StepErrors gaps={gaps[step]} shown={tried} />
      {step === "about" && (
        <div className="wizard-fields">
          <fieldset className="choice-row">
            <legend>Who owns the property?</legend>
            {(["Individual", "Company"] as const).map((type) => (
              <label key={type} className={`choice ${about.type === type ? "is-on" : ""}`}>
                <input type="radio" name="owner-type" checked={about.type === type} onChange={() => set("about", { type })} />
                <Icon name={type === "Individual" ? "users" : "building"} size={18} />
                {type}
              </label>
            ))}
          </fieldset>
          {field("Full name as on your ID", about.legalName, (legalName) => set("about", { legalName }), { auto: "name" })}
          <div className="form-grid">
            <Choose
              label="Nationality"
              value={about.nationality}
              options={[{ value: "", label: "Choose" }, ...nationalities.map((code) => ({ value: code, label: code }))]}
              onChange={(nationality) => set("about", { nationality })}
            />
            <Choose label="Preferred language" value={about.language} options={languages} onChange={(language) => set("about", { language })} />
          </div>
          {about.type === "Company" && (
            <>
              {field("Company name", about.company, (company) => set("about", { company }))}
              <FileField label="Trade licence" required value={about.licence} onChange={(licence) => set("about", { licence })} />
            </>
          )}
        </div>
      )}
      {step === "identity" && (
        <div className="wizard-fields">
          <fieldset className="choice-row">
            <legend>Which document?</legend>
            {(["Emirates ID", "Passport"] as const).map((kind) => (
              <label key={kind} className={`choice ${app.identity.kind === kind ? "is-on" : ""}`}>
                <input type="radio" name="id-kind" checked={app.identity.kind === kind} onChange={() => set("identity", { kind })} />
                <Icon name={kind === "Passport" ? "plane" : "document"} size={18} />
                {kind}
              </label>
            ))}
          </fieldset>
          {app.identity.kind === "Emirates ID" ? (
            <>
              <FileField label="Front of your Emirates ID" required value={app.identity.front} onChange={(front) => set("identity", { front })} hint="All four corners in view, no glare" />
              <FileField label="Back of your Emirates ID" required value={app.identity.back} onChange={(back) => set("identity", { back })} hint="All four corners in view, no glare" />
            </>
          ) : (
            <FileField label="Passport photo page" required value={app.identity.passport} onChange={(passport) => set("identity", { passport })} />
          )}
          <p className="privacy-note">
            <Icon name="lock" size={16} />
            We use your ID only to confirm who you are, under the UAE data protection law (PDPL). It’s
            stored encrypted, only the approvals team can open it, and every view is logged.
          </p>
        </div>
      )}
      {step === "property" && (
        <div className="wizard-fields">
          <p className="wizard-lead">Just enough for our review. You’ll add full listings once you’re approved.</p>
          <Choose
            label="How many units?"
            value={app.property.units}
            options={[{ value: "", label: "Choose" }, "1", "2", "3", "4", "5–9", "10 or more"]}
            onChange={(units) => set("property", { units })}
          />
          {field("Buildings or areas", app.property.areas, (areas) => set("property", { areas }), { hint: "For example: Stonehenge II, JVC District 12" })}
          <div className="form-grid">
            <Choose label="Is it rented out now?" value={app.property.rented} options={["No", "Yes, long lease", "Yes, holiday let"]} onChange={(rented) => set("property", { rented })} />
            <Choose label="Is it furnished?" value={app.property.furnished} options={["Yes", "Partly", "No"]} onChange={(furnished) => set("property", { furnished })} />
          </div>
          {paperBy(app, "deed") !== "later" && (
            <FileField label="Title deed" required value={app.property.deed ?? ""} onChange={(deed) => set("property", { deed })} hint="Or your tenancy contract with the landlord’s NOC" />
          )}
          {paperBy(app, "permit") !== "later" && <FileField label="DET permit" required value={app.property.permit ?? ""} onChange={(permit) => set("property", { permit })} />}
        </div>
      )}
      {step === "payout" && (
        <div className="wizard-fields">
          {app.payout.later ? (
            <div className="request-card tone-info">
              <Icon name="info" size={18} />
              <div>
                <strong>{app.papers?.bank === "later" ? "You can add these later." : "You chose to add these later."}</strong>
                <p>We need them before your first payout.</p>
                <Button variant="secondary" onClick={() => set("payout", { later: false })}>
                  Add them now
                </Button>
              </div>
            </div>
          ) : (
            <>
              {field("Bank name", app.payout.bank, (bank) => set("payout", { bank }))}
              {field("Account holder", app.payout.holder, (holder) => set("payout", { holder }), { hint: "Must match the owner’s name or company" })}
              <IbanField value={app.payout.iban} onChange={(iban) => set("payout", { iban })} />
              <Choose label="Currency" value={app.payout.currency} options={["AED", "USD", "GBP", "EUR"]} onChange={(currency) => set("payout", { currency })} />
            </>
          )}
        </div>
      )}
      {step === "agreement" && (
        <div className="wizard-fields">
          <div className="terms-summary">
            {[
              ["Management fee", "15% of room revenue", "Sample, client to confirm"],
              ["Payouts", "Monthly, by the 10th", "With a statement for each month"],
              ["Notice period", "60 days", "Either side, in writing"],
            ].map(([label, value, note]) => (
              <div key={label}>
                <span>{label}</span>
                <strong>{value}</strong>
                <small>{note}</small>
              </div>
            ))}
          </div>
          <div className="agreement-text" tabIndex={0} role="region" aria-label="Management agreement">
            <h2>Holiday home management agreement (sample)</h2>
            <p>1. The Nest manages your home as a licensed holiday home in Dubai: listing, pricing, guest communication, check-in, cleaning and maintenance.</p>
            <p>2. You keep the DET holiday home permit valid and send us any renewal before it expires. We pause sales when a permit lapses.</p>
            <p>3. We collect guest payments, pay channel and payment fees, deduct our management fee and approved expenses, and pay the rest to you monthly with a statement.</p>
            <p>4. Expenses over AED 500 need your approval first, except urgent repairs for guest safety.</p>
            <p>5. You can book owner stays in your own home when it’s free. Guests already booked keep their stay.</p>
            <p>6. Either side can end this agreement with 60 days’ notice in writing. Bookings already made are honoured or moved with the guest’s agreement.</p>
            <p>7. We keep guest details private and never share them with you, as the UAE data protection law (PDPL) requires.</p>
          </div>
          {field("Type your full name to sign", app.agreement.name, (name) => set("agreement", { name }), { auto: "name" })}
          <label className="check-field">
            <input type="checkbox" checked={app.agreement.agreed} onChange={(event) => set("agreement", { agreed: event.target.checked })} />
            I’ve read the agreement and agree to it. Typing my name counts as my signature.
          </label>
        </div>
      )}
      {step === "review" && (
        <div className="review-cards">
          {appSteps
            .filter(([key]) => key !== "review")
            .map(([key, label]) => (
              <Card
                key={key}
                title={label}
                action={
                  <Button variant="ghost" onClick={() => go(key)}>
                    <Icon name="edit" size={14} />
                    Edit
                  </Button>
                }
              >
                <ul className="check-list">
                  {gaps[key].length ? (
                    gaps[key].map((gap) => (
                      <CheckLine key={gap} ok={false}>
                        {gap}
                      </CheckLine>
                    ))
                  ) : (
                    <CheckLine ok>{summaryOf(app, key)}</CheckLine>
                  )}
                </ul>
              </Card>
            ))}
          {left.length > 0 && (
            <p className="inline-note tone-warning">
              <Icon name="alert" size={16} />
              Finish {left.length === 1 ? "one step" : `${left.length} steps`} to submit.
            </p>
          )}
        </div>
      )}
    </WizardFrame>
  );
}
const summaryOf = (app: Application, key: StepKey) =>
  ({
    about: `${app.about.legalName}${app.about.type === "Company" ? `, ${app.about.company}` : ""} · ${app.about.nationality} · ${app.about.language}`,
    identity: app.identity.kind === "Emirates ID" ? "Emirates ID, front and back" : "Passport photo page",
    property: [`${app.property.units} unit(s) in ${app.property.areas}`, app.property.deed && "title deed", app.property.permit && "DET permit"].filter(Boolean).join(" · "),
    payout: app.payout.later ? "To add before the first payout" : `${app.payout.bank} · ${maskIban(app.payout.iban)}`,
    agreement: `Signed by ${app.agreement.name}`,
    review: "",
  })[key];

/** Home before approval: where the application is, and the one thing to do next. */
export function StatusHome() {
  const { me, state } = useOwner();
  const gaps = appGaps(me.app);
  const done = appSteps.filter(([key]) => key !== "review" && !gaps[key].length).length;
  const asked = me.status === "Info requested" ? me.request : undefined;
  const ended = me.status === "Closed";
  const closed = me.status === "Rejected" || ended;
  const message = (
    <Button variant="secondary" onClick={() => navigate("/owner/messages")}>
      <Icon name="chat" size={16} />
      Message the team
    </Button>
  );
  // The application goes up like a home does, floor by floor.
  const [say, now, floors] = !me.submitted
    ? [`Your application is ${done} of 5 steps done. It takes about 10 minutes, and everything you type is saved.`, `${done} of 5 steps done`, 1 + done]
    : asked
      ? ["We need one more thing before we can approve your application.", "Waiting for you", 6]
      : closed
        ? [ended ? "This account is closed. We keep your statements and documents, so message us if you need one." : "We can’t accept this application.", "Closed", 0]
        : me.status === "Applied"
          ? ["We have your application. We usually reply within 1 to 2 working days, by email and WhatsApp.", "Sent, next in line", 5]
          : ["Our team is checking your application. We usually reply within 1 to 2 working days, by email and WhatsApp.", "With our team now", 7];
  return (
    <div className="home">
      <Evening
        className="is-quiet"
        count={1}
        words={
          <>
            <Tonight />
            <h1>
              {greeting()}, <strong>{firstName(me.name)}</strong>
            </h1>
            <p className="street-tonight">{say}</p>
            {!me.submitted && (
              <Button onClick={() => navigate(`/owner/apply/${appSteps.find(([key]) => key !== "review" && gaps[key].length)?.[0] ?? "review"}`)}>Continue application</Button>
            )}
            {asked && <Button onClick={() => navigate(`/owner/apply/${asked.step}`)}>Open that step</Button>}
            {me.submitted && !asked && !closed && (
              <Button variant="secondary" onClick={() => navigate("/owner/apply/review")}>
                See what you sent
              </Button>
            )}
          </>
        }
      >
        {!closed && (
          <li className="tower is-building">
            <div className="site">
              <SiteBody done={floors} />
              <p className="tower-name">
                <strong>Your application</strong>
                <span>{now}</span>
              </p>
            </div>
          </li>
        )}
      </Evening>
      <div className="home-pair">
        {(asked || closed) && (
          <section className="home-part" aria-labelledby="ask-title">
            <header>
              <h2 id="ask-title">{asked ? "We need one more thing" : ended ? "About your account" : "About your application"}</h2>
              <OwnerPill status={me.status} side="owner" />
            </header>
            <p className="ask">{asked ? asked.message : ended ? "Thank you for hosting with us. Your homes are off sale, and guests who already booked keep their stays." : me.decision?.message || "Thank you for applying."}</p>
            {asked && <Steps rows={asked.items.map((label) => ({ label, to: `/owner/apply/${asked.step}` }))} />}
            {closed && !ended && <p className="home-note">Reason: {me.decision?.reason ?? "Not given"}</p>}
            <div className="ask-actions">{message}</div>
          </section>
        )}
        {!closed && <section className="home-part" aria-labelledby="next-title">
          <header>
            <h2 id="next-title">What happens next</h2>
            {!asked && <OwnerPill status={me.status} submitted={me.submitted} side="owner" />}
          </header>
          <Steps
            rows={[
              { label: "We check your ID, the agreement and the bank details." },
              { label: "Once you’re approved, you add your homes with photos and the DET permit." },
              { label: "We review each listing. Then it goes live on our website, Airbnb and Booking.com." },
            ]}
          />
          {!asked && (
            <div className="ask-actions">
              {message}
              {state.messages.some((one) => one.ownerId === me.id && one.from === "team" && !one.seen) && <p className="home-note">You have a new message.</p>}
            </div>
          )}
        </section>}
      </div>
    </div>
  );
}
