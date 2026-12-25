import { useState, type ReactNode } from "react";
import { fullDay, percent, terms } from "../hq/data";
import { flow, maskIban, modeHint, notePrefs } from "../hq/flow";
import {
  AppearanceSection,
  PrefFoot,
  PrefRow,
  PrefTitle,
  SettingsFrame,
  SettingsHome,
  useDraft,
  type PrefSection,
} from "../hq/prefs";
import { useHq } from "../hq/store";
import { Chip, Choose, Facts, FormPanel, Input, Switch } from "../hq/ui";
import { Button, Icon } from "../nest";
import { navigate } from "../router";
import { useOwner } from "./context";
import { BankPanel, Page } from "./Screens";
import { isOpen } from "./Shell";

/*
 * The owner’s settings. The same parts as Nest HQ’s settings, with the owner’s own fields:
 * their profile, sign-in, payouts, statements, notifications, co-owners and agreement.
 * Business rules such as fees and what needs review live in HQ only.
 */
const all: (PrefSection & { approved?: boolean })[] = [
  { group: "Account", key: "profile", label: "Profile", icon: "users", tone: "info", note: "Your name, how we reach you and your language." },
  { group: "Account", key: "security", label: "Sign-in & security", icon: "lock", tone: "warning", note: "2-step verification, password and devices." },
  { group: "Money", key: "payouts", label: "Payout details", icon: "wallet", tone: "success", note: "The bank account your earnings go to.", approved: true },
  { group: "Money", key: "statements", label: "Statements & tax", icon: "document", tone: "neutral", note: "Where statements go, and your tax number.", approved: true },
  { group: "Notifications", key: "notifications", label: "Notification channels", icon: "bell", tone: "warning", note: "What we tell you, by email and WhatsApp." },
  { group: "Access", key: "co-owners", label: "Co-owner access", icon: "users", tone: "gold", note: "Family or partners who can view your homes.", approved: true },
  { group: "Preferences", key: "appearance", label: "Appearance", icon: "eye", tone: "neutral", note: "Theme and table rows on this device." },
  { group: "Legal", key: "agreement", label: "Agreement", icon: "shield", tone: "info", note: "Your management agreement and closing the account.", approved: true },
];
const forOwner = (approved: boolean) => all.filter((one) => approved || !one.approved);
export const settingsSection = (key = "") => all.find((one) => one.key === key)?.label ?? "";

export function OwnerSettings({ section }: { section?: string }) {
  const { me } = useOwner();
  const sections = forOwner(isOpen(me));
  const current = sections.find((one) => one.key === section);
  const views: Record<string, () => ReactNode> = {
    profile: () => <Profile />,
    security: () => <Security />,
    payouts: () => <Payouts />,
    statements: () => <Statements />,
    notifications: () => <Notifications />,
    "co-owners": () => <CoOwners />,
    appearance: () => <AppearanceSection who="owner" />,
    agreement: () => <Agreement />,
  };
  return (
    <Page title="Settings" lead={current ? undefined : "Your account, payouts and how we keep in touch."}>
      {current ? (
        <SettingsFrame sections={sections} base="/owner/settings" current={current}>
          {views[current.key]()}
        </SettingsFrame>
      ) : (
        <SettingsHome sections={sections} base="/owner/settings" />
      )}
    </Page>
  );
}

/** A section’s Save: goes through act(), so “View as owner” stays read-only. */
function useOwnerDraft<T>(saved: T, save: (draft: T) => void, done: string) {
  const { act } = useOwner();
  const { showToast } = useHq();
  const draft = useDraft(saved);
  const foot = (
    <PrefFoot
      dirty={draft.dirty}
      onCancel={draft.reset}
      onSave={() =>
        act(() => {
          save(draft.draft);
          draft.commit();
          showToast({ message: done });
        })
      }
    />
  );
  return { ...draft, foot };
}

function Profile() {
  const { me, who } = useOwner();
  const draft = useOwnerDraft(
    { name: me.name, email: me.email, phone: me.phone, language: me.app.about.language || "English" },
    (next) => {
      flow.updateAccount(me.id, { name: next.name, email: next.email, phone: next.phone });
      flow.updateApp(me.id, (app) => ({ ...app, about: { ...app.about, language: next.language } }));
      flow.log(me.id, who, "Updated the profile");
    },
    "Profile saved",
  );
  const field = (name: "name" | "email" | "phone", type = "text") => (id: string) => (
    <input id={id} type={type} value={draft.draft[name]} onChange={(event) => draft.set({ [name]: event.target.value })} />
  );
  return (
    <>
      <PrefRow label="Full name" hint="As on your Emirates ID or passport. It goes on your statements.">
        <Input label="Full name">{field("name")}</Input>
      </PrefRow>
      <PrefRow label="Contact" hint="Booking alerts and payout updates come here.">
        <div className="form-grid">
          <Input label="Email">{field("email", "email")}</Input>
          <Input label="WhatsApp">{field("phone", "tel")}</Input>
        </div>
      </PrefRow>
      <PrefRow label="Language" hint="For messages and statements from us.">
        <Choose
          label="Language"
          value={draft.draft.language}
          options={["English", "Arabic", "Russian", "Hindi", "Chinese"] as const}
          onChange={(language) => draft.set({ language })}
        />
      </PrefRow>
      <PrefRow label="Owner type" hint="Set when you applied. Message the team to change it.">
        <Facts
          rows={[
            ["Type", me.app.about.type],
            ...(me.app.about.company ? ([["Company", me.app.about.company]] as [string, string][]) : []),
            ...(me.since ? ([["Owner since", me.since]] as [string, string][]) : []),
          ]}
        />
      </PrefRow>
      {draft.foot}
    </>
  );
}

function Security() {
  const { me, act } = useOwner();
  const { showToast } = useHq();
  return (
    <>
      <PrefRow label="2-step verification" hint="A code by WhatsApp each time you sign in on a new device. Needed to change bank details.">
        <label className="switch-label">
          <Switch label="2-step verification" on={me.twoStep} onChange={(twoStep) => act(() => flow.updateAccount(me.id, { twoStep }))} />
          {me.twoStep ? "On" : "Off"}
        </label>
      </PrefRow>
      <PrefRow label="Password" hint="At least 10 characters. We’ll send a link to your email.">
        <Button variant="secondary" onClick={() => act(() => showToast({ message: "We sent a link to change your password." }))}>
          Change password
        </Button>
      </PrefRow>
      <PrefRow label="Devices" hint="Where you’re signed in.">
        <ul className="device-list">
          <li>
            <Icon name="desk" size={18} />
            <span className="cell-two">
              <span>This browser</span>
              <span>Dubai · now</span>
            </span>
            <Chip tone="success" icon="check">
              This device
            </Chip>
          </li>
        </ul>
        <Button variant="secondary" onClick={() => act(() => showToast({ message: "Signed out of every other device" }))}>
          Sign out other devices
        </Button>
      </PrefRow>
      {isOpen(me) && (
        <PrefRow label="Management" hint="Agreed with our team. Ask us if you’d like to change it.">
          <Facts rows={[["Mode", me.mode], ["What that means", modeHint[me.mode]]]} />
        </PrefRow>
      )}
    </>
  );
}

function Payouts() {
  const { me, act } = useOwner();
  const [changing, setChanging] = useState(false);
  const payout = me.app.payout;
  return (
    <>
      <PrefRow label="Bank account" hint="Changes are confirmed with a code and checked before the next payout.">
        {payout.later || !payout.iban ? (
          <p className="inline-note tone-warning">
            <Icon name="alert" size={16} />
            No bank details yet. We need them before your first payout.
          </p>
        ) : (
          <Facts
            rows={[
              ["Bank", payout.bank],
              ["Account holder", payout.holder],
              ["IBAN", <span className="mono">{maskIban(payout.iban)}</span>],
            ]}
          />
        )}
        <Button variant="secondary" onClick={() => act(() => setChanging(true))}>
          {payout.iban ? "Change bank details" : "Add bank details"}
        </Button>
      </PrefRow>
      <PrefRow label="Currency" hint="Payouts are in dirhams. Other currencies are to be confirmed.">
        <Facts rows={[["Paid in", payout.currency || "AED"]]} />
      </PrefRow>
      <PrefRow label="Schedule" hint="Set by The Nest for every owner.">
        <Facts rows={[["Paid", "By the 10th, for the month before"], ["Statement", "The same day, in Earnings & payouts"]]} />
      </PrefRow>
      {changing && <BankPanel onClose={() => setChanging(false)} />}
    </>
  );
}

function Statements() {
  const { me, who } = useOwner();
  const draft = useOwnerDraft(
    { email: me.email, copy: "", trn: "", pdf: true },
    () => flow.log(me.id, who, "Changed where statements are sent"),
    "Statement settings saved",
  );
  return (
    <>
      <PrefRow label="Send statements to" hint="Each month, as a PDF. Add your accountant if you like.">
        <div className="form-grid">
          <Input label="Email">
            {(id) => <input id={id} type="email" value={draft.draft.email} onChange={(event) => draft.set({ email: event.target.value })} />}
          </Input>
          <Input label="Copy to (optional)">
            {(id) => <input id={id} type="email" placeholder="accountant@example.com" value={draft.draft.copy} onChange={(event) => draft.set({ copy: event.target.value })} />}
          </Input>
        </div>
        <label className="switch-label">
          <Switch label="Attach the PDF" on={draft.draft.pdf} onChange={(pdf) => draft.set({ pdf })} />
          Attach the PDF to the email
        </label>
      </PrefRow>
      <PrefRow label="Tax registration" hint={me.app.about.type === "Company" ? "Your company’s TRN, if it’s VAT registered." : "Only if you’re VAT registered in the UAE."}>
        <Input label="TRN (optional)">
          {(id) => <input id={id} inputMode="numeric" placeholder="15 digits" value={draft.draft.trn} onChange={(event) => draft.set({ trn: event.target.value.replace(/[^\d]/g, "").slice(0, 15) })} />}
        </Input>
      </PrefRow>
      <PrefRow label="Past statements" hint="Every month is in Earnings & payouts.">
        <Button variant="secondary" onClick={() => navigate("/owner/earnings")}>
          Open Earnings & payouts
        </Button>
      </PrefRow>
      {draft.foot}
    </>
  );
}

function Notifications() {
  const { me } = useOwner();
  const draft = useOwnerDraft(
    me.prefs,
    (prefs) => flow.updateAccount(me.id, { prefs }),
    "Notification settings saved",
  );
  return (
    <>
      <PrefRow label="Tell me about" hint="Notifications in the portal are always on." wide>
        <div className="table-wrap" tabIndex={0} role="region" aria-label="Notification preferences">
          <table className="hq-table is-small prefs-table">
            <thead>
              <tr>
                <th scope="col">What</th>
                <th scope="col">Email</th>
                <th scope="col">WhatsApp</th>
              </tr>
            </thead>
            <tbody>
              {notePrefs.map(([key, label]) => (
                <tr key={key}>
                  <th scope="row">{label}</th>
                  {(["email", "whatsapp"] as const).map((via) => (
                    <td key={via}>
                      <Switch
                        label={`${label} by ${via === "email" ? "email" : "WhatsApp"}`}
                        on={draft.draft[key]?.[via] ?? false}
                        onChange={(on) => draft.set({ [key]: { ...draft.draft[key], [via]: on } })}
                      />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </PrefRow>
      {draft.foot}
    </>
  );
}

function CoOwners() {
  const { me, act, who } = useOwner();
  const [inviting, setInviting] = useState(false);
  return (
    <>
      <PrefRow
        label={
          <>
            People with access <Chip tone="neutral" icon="info">To confirm</Chip>
          </>
        }
        hint="They see your homes, bookings and statements. They can’t change anything or see bank details."
        wide
      >
        <div className="pref-table-head">
          <p>{me.coOwners.length ? `${me.coOwners.length} with view-only access` : "Only you, for now."}</p>
          <Button onClick={() => act(() => setInviting(true))}>
            <Icon name="plus" size={16} />
            Invite co-owner
          </Button>
        </div>
        {me.coOwners.length > 0 && (
          <ul className="member-list">
            {me.coOwners.map((one) => (
              <li key={one.email}>
                <span className="cell-two">
                  <span>{one.name}</span>
                  <span>{one.email}</span>
                </span>
                <Chip tone="info" icon="eye">
                  View only
                </Chip>
                <Button
                  variant="ghost"
                  onClick={() =>
                    act(() => {
                      flow.updateAccount(me.id, { coOwners: me.coOwners.filter(({ email }) => email !== one.email) });
                      flow.log(me.id, who, `Removed ${one.name}’s view-only access`);
                    })
                  }
                >
                  Remove
                </Button>
              </li>
            ))}
          </ul>
        )}
      </PrefRow>
      {inviting && <InviteCoOwner onClose={() => setInviting(false)} />}
    </>
  );
}

function InviteCoOwner({ onClose }: { onClose: () => void }) {
  const { me, act, who } = useOwner();
  const { showToast } = useHq();
  const [invite, setInvite] = useState({ name: "", email: "", relation: "Family" });
  return (
    <FormPanel
      title="Invite co-owner"
      sub="View-only: homes, bookings and statements."
      submit="Send invite"
      disabled={!invite.name.trim() || !invite.email.includes("@")}
      onClose={onClose}
      onSubmit={() =>
        act(() => {
          flow.updateAccount(me.id, { coOwners: [...me.coOwners, { name: invite.name.trim(), email: invite.email.trim() }] });
          flow.log(me.id, who, `Invited ${invite.name.trim()} as a view-only co-owner`);
          showToast({ message: `Invite sent to ${invite.name.trim()}` });
          onClose();
        })
      }
    >
      <Input label="Name">
        {(id) => <input id={id} placeholder="e.g. Rania Haddad" value={invite.name} onChange={(event) => setInvite({ ...invite, name: event.target.value })} />}
      </Input>
      <Input label="Email">
        {(id) => <input id={id} type="email" placeholder="name@example.com" value={invite.email} onChange={(event) => setInvite({ ...invite, email: event.target.value })} />}
      </Input>
      <Choose
        label="Relationship"
        value={invite.relation}
        options={["Family", "Business partner", "Accountant", "Other"] as const}
        onChange={(relation) => setInvite({ ...invite, relation })}
      />
      <ul className="access-list" aria-label="What they can do">
        {[
          ["Homes and calendar", "View"],
          ["Bookings", "View"],
          ["Statements", "View"],
          ["Bank details", "None"],
          ["Prices and listing", "None"],
        ].map(([what, can]) => (
          <li key={what} className={`can-${can.toLowerCase()}`}>
            <span>{what}</span>
            <span>{can}</span>
          </li>
        ))}
      </ul>
    </FormPanel>
  );
}

function Agreement() {
  const { me } = useOwner();
  const { showToast } = useHq();
  const signed = me.app.agreement.signedOn;
  return (
    <>
      <PrefRow label="Management agreement" hint="What you agreed when you applied.">
        <Facts
          rows={[
            ["Signed by", me.app.agreement.name || me.name],
            ["Signed on", signed !== undefined ? fullDay(signed) : me.since ?? "On file"],
            ["Management fee", `${percent(terms.managementFee)} of net (sample)`],
            ["Notice period", "30 days, either side"],
          ]}
        />
        <Button variant="secondary" onClick={() => showToast({ message: "The signed agreement downloads once storage is connected" })}>
          <Icon name="download" size={16} />
          Download PDF
        </Button>
      </PrefRow>
      <PrefTitle>Leaving</PrefTitle>
      <PrefRow label="Close my account" hint="Upcoming stays are honoured, then your listings come down and we send a final statement.">
        <Button variant="secondary" onClick={() => navigate("/owner/messages")}>
          Talk to the team
        </Button>
      </PrefRow>
    </>
  );
}
