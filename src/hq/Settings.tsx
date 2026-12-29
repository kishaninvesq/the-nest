import { useEffect, useState, type ReactNode } from "react";
import { Button, Icon } from "../nest";
import { navigate } from "../router";
import { messages, tags } from "../templates";
import { percent, terms, toConfirm, type LogEntry } from "./data";
import {
  AppearanceSection,
  PrefFoot,
  PrefRow,
  PrefTitle,
  NotifyPanel,
  SettingsPanel,
  useDraft,
  type PrefSection,
} from "./prefs";
import { hqTopics, notifyFrom, type Notify } from "./notify";
import { SUPER } from "./access";
import { useHq } from "./store";
import { Avatar, Chip, Choose, DataTable, Input, LookOnly, Switch } from "./ui";

/*
 * Nest HQ settings: the whole business. The owner portal has its own settings with the
 * owner’s fields (src/owner/OwnerSettings.tsx), on the same parts.
 */
const sections: PrefSection[] = [
  { group: "Workspace", key: "company", label: "Company", icon: "building", note: "Legal name, licence, address and how guests reach you." },
  { group: "Workspace", key: "branding", label: "Branding", icon: "sparkle", note: "The logo and colours on emails, statements and the website." },
  { group: "Workspace", key: "fees", label: "Fees & policies", icon: "tag", note: "Cleaning, deposit, management fee and cancellation." },
  { group: "People & access", key: "team", label: "Roles & permissions", icon: "pass", note: "Who works here, and what each role can see and do.", opens: "/hq/roles" },
  { group: "People & access", key: "security", label: "Login security", icon: "lock", note: "2-step sign-in, sign-out time and how long IDs are kept." },
  { group: "People & access", key: "audit", label: "Audit log", icon: "list", note: "Every change, with who made it and when." },
  { group: "Owners", key: "owner-portal", label: "Owner portal", icon: "home", note: "What owners change themselves, and what our team reviews first." },
  { group: "Communication", key: "messages", label: "Message templates", icon: "chat", note: "What guests get from us, and when." },
  { group: "Communication", key: "alerts", label: "Notifications", icon: "bell", note: "What reaches you, how often, where, and quiet hours.", opens: true },
  { group: "Connections", key: "integrations", label: "Integrations", icon: "link", note: "Channels, payments, WhatsApp and smart locks." },
  { group: "Preferences", key: "appearance", label: "Appearance", icon: "eye", note: "Theme and table rows on this device." },
  { group: "Launch", key: "confirm", label: "To confirm", icon: "check", note: "Values we use as placeholders until the client confirms them.", count: toConfirm.length },
];

/** The settings panel. onClose goes back to the page under it. */
export function Settings({ section, onClose }: { section?: string; onClose: () => void }) {
  const { role } = useHq();
  const boss = role === SUPER;
  // The team and its roles used to be a section here.
  useEffect(() => {
    if (section === "team" && boss) navigate("/hq/roles", { replace: true });
  }, [section, boss]);
  if (section === "alerts") return <Alerts onClose={onClose} />;
  return (
    <SettingsPanel
      sections={sections.filter(({ key }) => key !== "team" || boss)}
      base="/hq/settings"
      section={section}
      sub="The whole business, in one place."
      onClose={onClose}
      views={{
        company: () => <Kept><Company /></Kept>,
        branding: () => <Kept><Branding /></Kept>,
        fees: () => <Kept><Fees /></Kept>,
        security: () => <Kept><Security /></Kept>,
        audit: () => <Audit />,
        "owner-portal": () => <Kept><OwnerPortal /></Kept>,
        messages: () => <Kept><Templates /></Kept>,
        integrations: () => <Kept><Integrations /></Kept>,
        appearance: () => <AppearanceSection who="team" />,
        confirm: () => <Kept><ToConfirm /></Kept>,
      }}
    />
  );
}

/** Without the permission to change settings, everything can be read and nothing changed. */
function Kept({ children }: { children: ReactNode }) {
  const { may } = useHq();
  if (may("settings.edit")) return children;
  return <LookOnly note="Your role can read these settings, but not change them.">{children}</LookOnly>;
}

/** A text field that belongs to a draft. */
function text<T extends Record<string, string | number | boolean>>(
  draft: ReturnType<typeof useDraft<T>>,
  name: keyof T & string,
  extra: Record<string, string> = {},
) {
  return (id: string) => (
    <input
      id={id}
      value={String(draft.draft[name])}
      onChange={(event) => draft.set({ [name]: event.target.value } as Partial<T>)}
      {...extra}
    />
  );
}
function useSaved<T>(initial: T, done = "Settings saved") {
  const { showToast } = useHq();
  const draft = useDraft(initial);
  const foot = (
    <PrefFoot
      dirty={draft.dirty}
      onCancel={draft.reset}
      onSave={() => {
        draft.commit();
        showToast({ message: done });
      }}
    />
  );
  return { ...draft, foot };
}

function Company() {
  const { showToast } = useHq();
  const draft = useSaved({
    name: "THE NEST Vacation Homes Rental",
    arabic: "",
    licence: "4023647",
    address: "JVC, Dubai, UAE",
    whatsapp: "+971 50 000 0000",
    email: "stay@thenest.ae",
  });
  return (
    <>
      <PrefRow label="Legal name" hint="Shown on invoices, owner statements and the website footer.">
        <div className="form-grid">
          <Input label="English">{text(draft, "name")}</Input>
          <Input label="Arabic">{text(draft, "arabic", { dir: "rtl", placeholder: "Client to supply" })}</Input>
        </div>
      </PrefRow>
      <PrefRow label="DET licence" hint="The holiday home licence. We remind you 30 days before it expires.">
        <Input label="Licence number">{text(draft, "licence")}</Input>
        <div className="licence-row">
          <Icon name="document" size={20} />
          <span className="cell-two">
            <span>DET-licence-4023647.pdf</span>
            <span>Sample file · expires 31 Mar 2027</span>
          </span>
          <Chip tone="success" icon="check">
            Valid
          </Chip>
          <Button variant="secondary" onClick={() => showToast({ message: "Uploads open once storage is connected" })}>
            Upload new
          </Button>
        </div>
      </PrefRow>
      <PrefRow label="Address">
        <Input label="Business address">{text(draft, "address")}</Input>
      </PrefRow>
      <PrefRow label="Contact details" hint="Guests see these in every message and on the website.">
        <div className="form-grid">
          <Input label="WhatsApp">{text(draft, "whatsapp", { inputMode: "tel" })}</Input>
          <Input label="Email">{text(draft, "email", { type: "email" })}</Input>
        </div>
      </PrefRow>
      {draft.foot}
    </>
  );
}

function Branding() {
  const { showToast } = useHq();
  return (
    <>
      <PrefRow label="Company logo" hint="On guest emails, the check-in guide and owner statements.">
        <div className="logo-row">
          <span className="brand-logo" aria-hidden="true">
            <svg viewBox="0 0 40 40" fill="none" width="32" height="32">
              <path d="m20 2 18 18-18 18L2 20 20 2Z" />
              <path d="m9 22 11-11 11 11m-19 4 8-8 8 8m-11 3 3-3 3 3" />
            </svg>
          </span>
          <Button variant="secondary" onClick={() => showToast({ message: "Logo upload opens once storage is connected" })}>
            <Icon name="upload" size={16} />
            Replace logo
          </Button>
        </div>
      </PrefRow>
      <PrefRow label="Brand colours" hint="From the brand guide. They set the gold you see across HQ and the website.">
        <div className="swatches" aria-label="Brand colours">
          {[
            ["Gold", "#D4AE72"],
            ["Ink", "#1A1817"],
            ["Linen", "#F5F2EE"],
          ].map(([name, hex]) => (
            <span key={name}>
              <i style={{ background: hex }} />
              {name} <small>{hex}</small>
            </span>
          ))}
        </div>
      </PrefRow>
      <PrefRow label="Statement footer" hint="The line under every owner statement." alone>
        <p className="card-note">THE NEST Vacation Homes Rental · DET 4023647 · JVC, Dubai</p>
      </PrefRow>
    </>
  );
}

function Fees() {
  const draft = useSaved({
    cleaning: String(terms.cleaning),
    tourism: String(terms.tourism),
    deposit: String(terms.deposit),
    release: String(terms.releaseDays),
    management: String(Math.round(terms.managementFee * 100)),
    vat: false,
  });
  const number = (name: "cleaning" | "tourism" | "deposit" | "release" | "management", unit: string) => (id: string) => (
    <span className="affix-field">
      <input id={id} inputMode="numeric" value={draft.draft[name]} onChange={(event) => draft.set({ [name]: event.target.value.replace(/[^\d]/g, "") })} />
      <span>{unit}</span>
    </span>
  );
  return (
    <>
      <PrefTitle>Fees and taxes</PrefTitle>
      <PrefRow label="Cleaning fee" hint="Added to every stay.">
        <Input label="Cleaning fee">{number("cleaning", "AED")}</Input>
      </PrefRow>
      <PrefRow label="Tourism Dirham" hint="Collected for Dubai, per night.">
        <Input label="Tourism Dirham">{number("tourism", "AED a night")}</Input>
      </PrefRow>
      <PrefRow label="Security deposit" hint="Held on the card and released after checkout.">
        <div className="form-grid">
          <Input label="Amount">{number("deposit", "AED")}</Input>
          <Input label="Released after">{number("release", "days")}</Input>
        </div>
      </PrefRow>
      <PrefRow label="Management fee" hint="The default for new owners. Each owner’s agreement can differ.">
        <Input label="Management fee">{number("management", "% of net")}</Input>
      </PrefRow>
      <PrefRow label="VAT" hint="To be confirmed with the accountant." alone>
        <label className="switch-label">
          <Switch label="Charge VAT" on={draft.draft.vat} onChange={(vat) => draft.set({ vat })} />
          Charge VAT on stays
        </label>
      </PrefRow>
      <PrefTitle>Cancellation</PrefTitle>
      <PrefRow label="Refunds" hint={`Currently ${percent(terms.managementFee)} management on what’s kept.`} wide>
        <ul className="tier-list">
          {[
            ["7 days or more", "Full refund", "success"],
            ["2 to 7 days", "50% refund", "warning"],
            ["Less than 2 days", "No refund", "error"],
          ].map(([when, what, tone]) => (
            <li key={when}>
              <span>{when} before arrival</span>
              <Chip tone={tone as "success"} icon={tone === "error" ? "close" : "check"}>
                {what}
              </Chip>
            </li>
          ))}
        </ul>
      </PrefRow>
      {draft.foot}
    </>
  );
}

function Security() {
  const { showToast } = useHq();
  const draft = useSaved({ twoStep: true, timeout: "30", ids: String(terms.idRetentionDays), owners2fa: true });
  return (
    <>
      <PrefTitle>Sign-in</PrefTitle>
      <PrefRow label="2-step sign-in" hint="A code by WhatsApp or an app each time someone signs in on a new device.">
        <label className="switch-label">
          <Switch label="Require 2-step sign-in for the team" on={draft.draft.twoStep} onChange={(twoStep) => draft.set({ twoStep })} />
          Required for everyone on the team
        </label>
        <label className="switch-label">
          <Switch label="Require 2-step sign-in for owners" on={draft.draft.owners2fa} onChange={(owners2fa) => draft.set({ owners2fa })} />
          Required for owners who see payouts
        </label>
      </PrefRow>
      <PrefRow label="Sign out after" hint="Without activity. Shorter is safer on shared computers.">
        <Choose
          label="Sign out after"
          value={draft.draft.timeout}
          options={[
            { value: "15", label: "15 minutes" },
            { value: "30", label: "30 minutes" },
            { value: "60", label: "1 hour" },
            { value: "240", label: "4 hours" },
          ]}
          onChange={(timeout) => draft.set({ timeout })}
        />
      </PrefRow>
      <PrefTitle>Data</PrefTitle>
      <PrefRow label="Guest IDs" hint="Deleted automatically after checkout, as the privacy policy says.">
        <Input label="Delete after">
          {(id) => (
            <span className="affix-field">
              <input id={id} inputMode="numeric" value={draft.draft.ids} onChange={(event) => draft.set({ ids: event.target.value.replace(/[^\d]/g, "") })} />
              <span>days</span>
            </span>
          )}
        </Input>
      </PrefRow>
      <PrefRow label="This device" hint="Signed in now, in Dubai.">
        <Button variant="secondary" onClick={() => showToast({ message: "Signed out of every other device" })}>
          Sign out other devices
        </Button>
      </PrefRow>
      {draft.foot}
    </>
  );
}

function Audit() {
  const { audit } = useHq();
  const [term, setTerm] = useState("");
  const log = audit.filter(({ who, what }) => `${who} ${what}`.toLowerCase().includes(term.toLowerCase()));
  return (
    <PrefRow label="Changes" hint="Kept for 2 years. Exports include everything shown." wide>
      <div className="toolbar">
        <label className="search-box">
          <span className="sr-only">Search the audit log</span>
          <Icon name="search" size={16} />
          <input type="search" placeholder="Person or action" value={term} onChange={(event) => setTerm(event.target.value)} />
        </label>
      </div>
      <DataTable<LogEntry>
        caption="Audit log"
        file="nest-audit-log"
        rows={log}
        id={(one) => `${log.indexOf(one)}`}
        columns={[
          { key: "when", label: "When", cell: (one) => one.when, text: (one) => one.when },
          { key: "who", label: "Who", cell: (one) => <strong>{one.who}</strong>, sort: (one) => one.who, text: (one) => one.who },
          { key: "what", label: "What", cell: (one) => one.what, text: (one) => one.what },
        ]}
      />
    </PrefRow>
  );
}

/** The rules of the owner portal. Only HQ sets these; owners see their effect. */
function OwnerPortal() {
  const draft = useSaved({
    mode: "Fully managed",
    payoutDay: "10",
    statements: true,
    rates: true,
    rules: true,
    availability: true,
    applications: true,
  });
  const reviewed = ["Title", "Photos", "Address", "Capacity", "Permit"];
  return (
    <>
      <PrefTitle>Applications</PrefTitle>
      <PrefRow label="New owners" hint="Who can apply, and how a new owner starts." alone>
        <label className="switch-label">
          <Switch label="Accept applications from the website" on={draft.draft.applications} onChange={(applications) => draft.set({ applications })} />
          Accept applications from the website
        </label>
        <Choose
          label="Default management"
          value={draft.draft.mode}
          options={["Fully managed", "Self-managed"] as const}
          onChange={(mode) => draft.set({ mode })}
        />
      </PrefRow>
      <PrefTitle>Live listings</PrefTitle>
      <PrefRow label="Reviewed first" hint="Changes to these wait for our team. The live listing stays as it is until then.">
        <ul className="chip-row">
          {reviewed.map((one) => (
            <li key={one}>
              <Chip tone="warning" icon="eye">
                {one}
              </Chip>
            </li>
          ))}
        </ul>
      </PrefRow>
      <PrefRow label="Live at once" hint="Self-managed owners change these without review. Fully managed owners see them read-only.">
        <label className="switch-label">
          <Switch label="Prices and minimum stays" on={draft.draft.rates} onChange={(rates) => draft.set({ rates })} />
          Prices and minimum stays
        </label>
        <label className="switch-label">
          <Switch label="Blocked dates and owner stays" on={draft.draft.availability} onChange={(availability) => draft.set({ availability })} />
          Blocked dates and owner stays
        </label>
        <label className="switch-label">
          <Switch label="House rules and check-in" on={draft.draft.rules} onChange={(rules) => draft.set({ rules })} />
          House rules and check-in
        </label>
      </PrefRow>
      <PrefTitle>Payouts</PrefTitle>
      <PrefRow label="Payout day" hint="For the month before. Statements go out the same day.">
        <Choose
          label="Payout day"
          value={draft.draft.payoutDay}
          options={[
            { value: "5", label: "5th of the month" },
            { value: "10", label: "10th of the month" },
            { value: "15", label: "15th of the month" },
          ]}
          onChange={(payoutDay) => draft.set({ payoutDay })}
        />
        <label className="switch-label">
          <Switch label="Email statements to owners" on={draft.draft.statements} onChange={(statements) => draft.set({ statements })} />
          Email each statement as a PDF
        </label>
      </PrefRow>
      <PrefRow label="Guest privacy" hint="Owners never see guests’ contact details or IDs.">
        <p className="inline-note">
          <Icon name="lock" size={16} />
          Owners see a first name and initial, such as “Priya N.”. This can’t be turned off.
        </p>
      </PrefRow>
      <PrefRow label="Owners" hint="Statuses, applications and listings." alone>
        <Button variant="secondary" onClick={() => navigate("/hq/owners")}>
          Open Owners
        </Button>
      </PrefRow>
      {draft.foot}
    </>
  );
}

function Templates() {
  const draft = useSaved(Object.fromEntries(messages.map(({ id, text: body }) => [id, body(tags)])), "Templates saved");
  return (
    <>
      {messages.map(({ id, name, when }) => (
        <PrefRow key={id} label={name} hint={when}>
          <Input label="Message">
            {(field) => (
              <textarea
                id={field}
                className="template-input"
                value={draft.draft[id]}
                onChange={(event) => draft.set({ [id]: event.target.value })}
              />
            )}
          </Input>
        </PrefRow>
      ))}
      {draft.foot}
    </>
  );
}

const NOTIFY = "nest-hq-notify";
/** For whoever is signed in on this device. Each teammate sets their own. */
function Alerts({ onClose }: { onClose: () => void }) {
  const [value, setValue] = useState(() =>
    notifyFrom(hqTopics, JSON.parse(localStorage.getItem(NOTIFY) ?? "null") ?? undefined),
  );
  const save = (next: Notify) => {
    setValue(next);
    localStorage.setItem(NOTIFY, JSON.stringify(next));
  };
  return (
    <NotifyPanel
      topics={hqTopics}
      value={value}
      place="Nest HQ"
      email="Your work email"
      whatsapp="Your WhatsApp number"
      urgent="Double bookings and an ID missing on arrival day still come through."
      onChange={save}
      onBack={() => navigate("/hq/settings", { replace: true })}
      onClose={onClose}
    />
  );
}

function Integrations() {
  const { showToast } = useHq();
  return (
    <>
      {[
        ["Airbnb", "Bookings, rates and messages", "Channel"],
        ["Booking.com", "Bookings and rates", "Channel"],
        ["Payment gateway", "To be chosen", "Payments"],
        ["WhatsApp Business", "Guest and owner messages", "Messages"],
        ["Building registration", "Name to be confirmed", "Compliance"],
        ["Smart locks", "Door codes for each stay", "Access"],
      ].map(([name, use, kind]) => (
        <PrefRow key={name} label={name} hint={use}>
          <div className="integration-row">
            <Chip tone="neutral" icon="link">
              Not connected
            </Chip>
            <small>{kind}</small>
            <Button variant="secondary" onClick={() => showToast({ message: `${name} connects once the client shares access` })}>
              Connect
            </Button>
          </div>
        </PrefRow>
      ))}
      <p className="card-note">Nothing is connected in this preview. The channel screens use sample syncs.</p>
    </>
  );
}

function ToConfirm() {
  return (
    <PrefRow label={`Waiting on the client (${toConfirm.length})`} hint="Every value the build uses as a placeholder until the client confirms it." wide>
      <ul className="confirm-list">
        {(toConfirm as [string, string][]).map(([what, value]) => (
          <li key={what}>
            <span className="cell-two">
              <span>{what}</span>
              <span>{value}</span>
            </span>
            <span className="turnover-who">
              <Avatar name="Client" size={24} />
              Client
            </span>
            <Chip tone="warning" icon="clock">
              Waiting
            </Chip>
          </li>
        ))}
      </ul>
    </PrefRow>
  );
}
