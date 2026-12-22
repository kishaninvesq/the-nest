import { useState, type ReactNode } from "react";
import { Button, Icon, type IconName } from "../nest";
import { messages, tags } from "../templates";
import { aed, percent, plural, roles, team, terms, toConfirm, type LogEntry, type Role } from "./data";
import { access, useHq } from "./store";
import { Avatar, Card, Chip, DataTable, Facts, Input, Switch, Tabs } from "./ui";

const tabs = [
  "Company",
  "Team & roles",
  "Fees & policies",
  "Messages",
  "Alerts",
  "Integrations",
  "Security",
  "Audit log",
  "To confirm",
] as const;
const modules: [string, string][] = [
  ["", "Dashboard"],
  ["calendar", "Calendar"],
  ["bookings", "Bookings"],
  ["inbox", "Inbox"],
  ["guests", "Guests"],
  ["compliance", "Compliance"],
  ["reviews", "Reviews"],
  ["properties", "Properties"],
  ["rates", "Rates"],
  ["channels", "Channels"],
  ["payments", "Payments"],
  ["owners", "Owners & payouts"],
  ["reports", "Reports"],
  ["leads", "Leads"],
  ["website", "Website"],
  ["operations", "Housekeeping"],
  ["settings", "Settings"],
];
/** What each role can do once it can open a screen. Screens a role can't open are hidden from it. */
function level(role: Exclude<Role, "owner">, path: string) {
  if (role === "admin") return "Approve";
  if (!access[role].includes(path)) return "None";
  const views: Partial<Record<Role, string[]>> = {
    ops: ["", "calendar", "properties"],
    finance: ["", "bookings"],
    sales: ["", "properties"],
    agent: ["", "properties"],
    content: ["", "properties"],
  };
  if (views[role]?.includes(path)) return "View";
  return role === "agent" && path === "compliance" ? "Approve" : "Edit";
}

export function Settings() {
  const { audit, showToast } = useHq();
  const [tab, setTab] = useState<(typeof tabs)[number]>("Company");
  const [term, setTerm] = useState("");
  const [alerts, setAlerts] = useState<Record<string, boolean>>({
    "New booking": true,
    "ID uploaded": true,
    "Sync error": true,
    "Payment failed": true,
    "Review received": false,
  });
  const [dirty, setDirty] = useState<string[]>([]);
  const [form, setForm] = useState(0);
  const touch = (name: string) => setDirty((list) => (list.includes(name) ? list : [...list, name]));
  const saved = () => {
    showToast({ message: "Settings saved" });
    setDirty([]);
  };
  const field = (name: string, value: string, extra: Record<string, string> = {}) => (id: string) => (
    <input id={id} defaultValue={value} onChange={() => touch(name)} {...extra} />
  );
  const log = audit.filter(({ who, what }) =>
    `${who} ${what}`.toLowerCase().includes(term.toLowerCase()),
  );
  return (
    <div className="settings-layout">
      <nav className="settings-nav" aria-label="Settings sections">
        <ul>
          {tabs.map((one) => (
            <li key={one}>
              <button
                type="button"
                aria-current={one === tab ? "page" : undefined}
                onClick={() => {
                  if (dirty.length) setDirty([]);
                  setTab(one);
                }}
              >
                <Icon name={navIcons[one]} size={16} />
                {one}
                {one === "To confirm" && <span className="count">{toConfirm.length}</span>}
              </button>
            </li>
          ))}
        </ul>
      </nav>
      <div className="settings-body hq-stack" key={`${tab}-${form}`}>
      {tab === "Company" && (
        <>
          <SettingsCard title="Legal identity" note="Shown on invoices, owner statements and the website footer.">
            <div className="form-grid">
              <Input label="Legal name (English)">{field("name", "THE NEST Vacation Homes Rental")}</Input>
              <Input label="Legal name (Arabic)">
                {(id) => <input id={id} dir="rtl" placeholder="Client to supply" onChange={() => touch("arabic")} />}
              </Input>
              <Input label="DET licence number">{field("licence", "4023647")}</Input>
              <Input label="Address">{field("address", "JVC, Dubai, UAE")}</Input>
            </div>
          </SettingsCard>
          <SettingsCard title="Branding" note="Used in guest emails, the check-in guide and owner statements.">
            <div className="brand-row">
              <span className="brand-logo" aria-hidden="true">
                <svg viewBox="0 0 40 40" fill="none" width="32" height="32">
                  <path d="m20 2 18 18-18 18L2 20 20 2Z" />
                  <path d="m9 22 11-11 11 11m-19 4 8-8 8 8m-11 3 3-3 3 3" />
                </svg>
              </span>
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
              <Button variant="secondary" onClick={() => showToast({ message: "Logo upload opens once storage is connected" })}>
                <Icon name="upload" size={16} />
                Replace logo
              </Button>
            </div>
          </SettingsCard>
          <SettingsCard title="Contact details" note="Guests see these in every message and on the website.">
            <div className="form-grid">
              <Input label="WhatsApp">{field("whatsapp", "+971 50 000 0000", { inputMode: "tel" })}</Input>
              <Input label="Email">{field("email", "stay@thenest.ae", { type: "email" })}</Input>
            </div>
          </SettingsCard>
          <SettingsCard title="Licence document" note="DET holiday home licence. We remind you 30 days before it expires.">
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
          </SettingsCard>
        </>
      )}
      {tab === "Team & roles" && (
        <>
          <Card
            title="Team"
            action={
              <Button
                variant="secondary"
                onClick={() =>
                  showToast({ message: "Invitations open here once accounts are connected" })
                }
              >
                <Icon name="plus" size={16} />
                Invite
              </Button>
            }
          >
            <ul className="recent-list">
              {team.map(({ key, label, person }) => (
                <li key={key}>
                  <span className="with-avatar">
                    <Avatar name={person} />
                    <span>
                      <strong>{person}</strong>
                      <small>{label}</small>
                    </span>
                  </span>
                  <Chip tone="success" icon="lock">
                    2-step on
                  </Chip>
                </li>
              ))}
            </ul>
          </Card>
          <Card title="Who can do what">
            <div className="table-wrap" tabIndex={0} role="region" aria-label="Permissions">
              <table className="hq-table is-small permissions">
                <thead>
                  <tr>
                    <th scope="col">Screen</th>
                    {team.map(({ key }) => (
                      <th key={key} scope="col">
                        {roles[key].label}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {modules.map(([path, name]) => (
                    <tr key={name}>
                      <th scope="row">{name}</th>
                      {team.map(({ key }) => {
                        const can = level(key as Exclude<Role, "owner">, path);
                        return (
                          <td key={key} className={`can-${can.toLowerCase()}`}>
                            {can}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="card-note">
              Approve includes Edit, and Edit includes View. “None” hides the screen completely.
            </p>
          </Card>
        </>
      )}
      {tab === "Fees & policies" && (
        <div className="hq-grid">
          <Card className="span-6" title="Fees and taxes">
            <Facts
              rows={[
                ["Cleaning fee", aed(terms.cleaning)],
                ["Tourism Dirham", `${aed(terms.tourism)} a night`],
                ["Security deposit", aed(terms.deposit)],
                ["Release", `${terms.releaseDays} days after checkout`],
                ["Management fee", `${percent(terms.managementFee)} (sample)`],
                ["VAT", "Off, to be confirmed"],
              ]}
            />
          </Card>
          <Card className="span-6" title="Cancellation">
            <Facts
              rows={[
                ["7 days or more", "Full refund"],
                ["2 to 7 days", "50% refund"],
                ["Less than 2 days", "No refund"],
              ]}
            />
          </Card>
        </div>
      )}
      {tab === "Messages" && (
        <div className="hq-grid">
          {messages.map(({ id, name, when, text }) => (
            <Card key={id} className="span-4" title={name}>
              <p className="card-note">{when}</p>
              <Input label="Message">
                {(field) => (
                  <textarea id={field} className="template-input" defaultValue={text(tags)} />
                )}
              </Input>
              <Button variant="secondary" onClick={saved}>
                Save template
              </Button>
            </Card>
          ))}
        </div>
      )}
      {tab === "Alerts" && (
        <Card title="Tell me about">
          <ul className="rule-rows">
            {Object.entries(alerts).map(([name, on]) => (
              <li key={name}>
                <p>
                  <strong>{name}</strong>
                </p>
                <Switch
                  label={name}
                  on={on}
                  onChange={(value) => setAlerts({ ...alerts, [name]: value })}
                />
              </li>
            ))}
          </ul>
        </Card>
      )}
      {tab === "Integrations" && (
        <Card title="Integrations">
          <ul className="recent-list">
            {[
              ["Airbnb", "Bookings and rates"],
              ["Booking.com", "Bookings and rates"],
              ["Payment gateway", "To be chosen"],
              ["WhatsApp Business", "Guest messages"],
              ["Building registration", "Name to be confirmed"],
              ["Smart locks", "Door codes"],
            ].map(([name, use]) => (
              <li key={name}>
                <span>
                  <strong>{name}</strong>
                  <small>{use}</small>
                </span>
                <Chip tone="neutral" icon="link">
                  Not connected
                </Chip>
              </li>
            ))}
          </ul>
          <p className="card-note">
            Nothing is connected in this preview. The channel screens use sample syncs.
          </p>
        </Card>
      )}
      {tab === "Security" && (
        <Card title="Security">
          <Facts
            rows={[
              ["2-step sign-in", "Required for everyone"],
              ["Sign out after", "30 minutes without activity"],
              ["ID documents", `Deleted ${terms.idRetentionDays} days after checkout`],
              ["This device", "Signed in now"],
            ]}
          />
        </Card>
      )}
      {tab === "Audit log" && (
        <>
          <div className="toolbar">
            <label className="search-box">
              <span className="sr-only">Search the audit log</span>
              <Icon name="search" size={16} />
              <input
                type="search"
                placeholder="Person or action"
                value={term}
                onChange={(event) => setTerm(event.target.value)}
              />
            </label>
          </div>
          <DataTable<LogEntry>
            caption="Audit log"
            file="nest-audit-log"
            rows={log}
            id={(one) => `${log.indexOf(one)}`}
            columns={[
              { key: "when", label: "When", cell: (one) => one.when, text: (one) => one.when },
              {
                key: "who",
                label: "Who",
                cell: (one) => <strong>{one.who}</strong>,
                sort: (one) => one.who,
                text: (one) => one.who,
              },
              { key: "what", label: "What", cell: (one) => one.what, text: (one) => one.what },
            ]}
          />
        </>
      )}
      {tab === "To confirm" && (
        <SettingsCard
          title={`To confirm (${toConfirm.length})`}
          note="Every value the build uses as a placeholder until the client confirms it."
        >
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
        </SettingsCard>
      )}
      </div>
      {dirty.length > 0 && (
        <div className="save-bar" role="region" aria-label="Unsaved changes">
          <p role="status">{plural(dirty.length, "unsaved change")}</p>
          <Button
            variant="ghost"
            onClick={() => {
              setDirty([]);
              setForm(form + 1);
            }}
          >
            Discard
          </Button>
          <Button onClick={saved}>Save changes</Button>
        </div>
      )}
    </div>
  );
}

function SettingsCard({ title, note, children }: { title: string; note?: string; children: ReactNode }) {
  return (
    <section className="card settings-card">
      <header>
        <div>
          <h2>{title}</h2>
          {note && <p className="card-note">{note}</p>}
        </div>
      </header>
      {children}
    </section>
  );
}
const navIcons: Record<(typeof tabs)[number], IconName> = {
  Company: "building",
  "Team & roles": "users",
  "Fees & policies": "tag",
  Messages: "chat",
  Alerts: "bell",
  Integrations: "link",
  Security: "lock",
  "Audit log": "list",
  "To confirm": "check",
};
