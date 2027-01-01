import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { Button, Icon, type IconName } from "../nest";
import { navigate } from "../router";
import { CopyButton } from "../ui";
import { fromInput, fullDay } from "./data";
import {
  blankApp,
  firstName,
  flow,
  inviteLink,
  isInvited,
  paperBy,
  paperGaps,
  paperName,
  papersOf,
  viaWord,
  type Application,
  type OwnerAccount,
  type OwnerInvite,
  type PaperBy,
  type PaperKey,
} from "./flow";
import { FileField, HintPill, IbanField } from "./flowUi";
import { useHq } from "./store";
import { Avatar, Card, Chip, Confirm, Drawer, Facts, Input, Split, Tabs, useGuard, type Tone } from "./ui";

/*
 * Inviting an owner. The team says which papers the owner brings, adds the ones it already has, and
 * leaves the rest for later. The owner finds all of it in their application after signing up.
 */

type Via = OwnerInvite["via"];
type Draft = { name: string; via: Via; contact: string; app: Application };

const sides: Record<PaperBy, string> = { owner: "They add it", team: "I have it", later: "Later" };
const start = (): Draft => ({
  name: "",
  via: "WhatsApp",
  contact: "",
  app: { ...blankApp(), papers: { identity: "owner", licence: "owner", bank: "owner", deed: "later", permit: "later" } },
});
/** What is sent: only the papers the team chose to add, never ones it started on and then left to the owner. */
function prepared({ name, app }: Draft): Application {
  const fresh = blankApp(name.trim());
  const ours = (key: PaperKey) => papersOf(app).some((one) => one.key === key) && paperBy(app, key) === "team";
  const { type, company, licence } = app.about;
  return {
    ...fresh,
    about: { ...fresh.about, type, company: type === "Company" ? company.trim() : "", licence: ours("licence") ? licence : "" },
    identity: ours("identity") ? app.identity : fresh.identity,
    property: { ...fresh.property, deed: ours("deed") ? app.property.deed : "", permit: ours("permit") ? app.property.permit : "" },
    payout: ours("bank") ? { ...app.payout, later: false } : { ...fresh.payout, later: paperBy(app, "bank") === "later" },
    papers: app.papers,
  };
}

function Pick<T extends string>({ label, options, value, onChange }: { label: string; options: [T, IconName][]; value: T; onChange: (value: T) => void }) {
  const name = useId();
  return (
    <fieldset className="choice-row">
      <legend>{label}</legend>
      {options.map(([one, icon]) => (
        <label key={one} className={`choice ${one === value ? "is-on" : ""}`}>
          <input type="radio" name={name} checked={one === value} onChange={() => onChange(one)} />
          <Icon name={icon} size={16} />
          {one}
        </label>
      ))}
    </fieldset>
  );
}

const PaperName = ({ icon, on, name, about }: { icon: IconName; on: boolean; name: string; about: string }) => (
  <span className="screen-name">
    <span className={`permission-icon is-${on ? "full" : "none"}`} aria-hidden="true">
      <Icon name={icon} size={17} />
    </span>
    <span className="cell-two">
      <span>{name}</span>
      <span>{about}</span>
    </span>
  </span>
);

/** The message as it arrives, so the team sees what it is asking for. */
function Preview({ draft }: { draft: Draft }) {
  const { name, via, app } = draft;
  const first = firstName(name.trim());
  const from = (side: PaperBy) => papersOf(app).filter(({ key }) => paperBy(app, key) === side).map(({ key }) => paperName(app, key));
  const asked = from("owner");
  const added = from("team");
  return (
    <figure className="invite-preview">
      <figcaption>
        What {first || "the owner"} gets by {viaWord(via)}
      </figcaption>
      <div className="invite-sky">
        <div className="invite-bubble">
          <p>Hi {first || "there"}, The Nest invites you to join as an owner. Open your link to sign up.</p>
          {asked.length > 0 && (
            <>
              <p>Please have ready:</p>
              <ul>
                {asked.map((one) => (
                  <li key={one}>{one}</li>
                ))}
              </ul>
            </>
          )}
          {added.length > 0 && <p>We already have: {added.join(", ")}.</p>}
          <span>Open my invite</span>
        </div>
      </div>
    </figure>
  );
}

export default function InviteOwner({ onClose, onSent }: { onClose: () => void; onSent: (id: string) => void }) {
  const { flow: state, me, record, showToast } = useHq();
  const [draft, setDraft] = useState(start);
  const [attempt, setAttempt] = useState(0);
  const form = useId();
  const problems = useRef<HTMLDivElement>(null);
  const { guard, ask } = useGuard(JSON.stringify(draft) !== JSON.stringify(start()));
  useEffect(() => {
    if (attempt) problems.current?.focus();
  }, [attempt]);
  const { name, via, app } = draft;
  const contact = draft.contact.trim();
  const list = papersOf(app);
  const set = (patch: Partial<Draft>) => setDraft((now) => ({ ...now, ...patch }));
  const setApp = <K extends "about" | "identity" | "property" | "payout">(part: K, patch: Partial<Application[K]>) =>
    setDraft((now) => ({ ...now, app: { ...now.app, [part]: { ...now.app[part], ...patch } } }));
  const give = (key: PaperKey, side: PaperBy) =>
    setDraft((now) => {
      const next = { ...now.app, papers: { ...now.app.papers, [key]: side } };
      // The account has to be in the owner's name, so that is where it starts.
      if (key === "bank" && side === "team" && !next.payout.holder)
        next.payout = { ...next.payout, holder: (next.about.type === "Company" && next.about.company.trim()) || now.name.trim() };
      return { ...now, app: next };
    });
  const digits = (value: string) => value.replace(/\D/g, "");
  const known = state.accounts.find((one) =>
    via === "Email" ? !!contact && one.email.toLowerCase() === contact.toLowerCase() : digits(contact).length > 8 && digits(one.phone) === digits(contact),
  );
  const reachable = via === "Email" ? /^\S+@\S+\.\S+$/.test(contact) : digits(contact).length > 6;
  const gaps = [
    !name.trim() && "Add the owner’s name.",
    app.about.type === "Company" && !app.about.company.trim() && "Add the company name.",
    !reachable && (via === "Email" ? "Add an email address like name@example.com." : "Add their WhatsApp number."),
    known && `${known.name} already has an account or an invite with this ${via === "Email" ? "email" : "number"}.`,
    ...list
      .filter(({ key }) => paperBy(app, key) === "team" && paperGaps(app, key).length)
      .map((one) => `${one.name}: finish it here, or choose “${sides.owner}”.`),
  ].filter((one) => typeof one === "string");
  const first = firstName(name.trim()) || "The owner";
  const count = (side: PaperBy) => list.filter(({ key }) => paperBy(app, key) === side).length;
  const sum = [
    count("owner") > 0 && `${first} adds ${count("owner")}`,
    count("team") > 0 && `you add ${count("team")}`,
    count("later") > 0 && `${count("later")} can wait`,
  ].filter(Boolean);
  function send() {
    if (gaps.length) return setAttempt(attempt + 1);
    const id = flow.invite({ name: name.trim(), via, contact, app: prepared(draft) }, me);
    record(`Invited the owner ${name.trim()}`);
    showToast({ message: `Invite sent to ${name.trim()}` });
    onSent(id);
  }

  const fields: Record<PaperKey, () => ReactNode> = {
    identity: () => (
      <>
        <Pick
          label="Which document?"
          options={[["Emirates ID", "pass"], ["Passport", "globe"]]}
          value={app.identity.kind}
          onChange={(kind) => setApp("identity", { kind })}
        />
        {app.identity.kind === "Emirates ID" ? (
          <>
            <FileField label="Emirates ID, front" value={app.identity.front} onChange={(front) => setApp("identity", { front })} hint="All four corners in view, no glare" />
            <FileField label="Emirates ID, back" value={app.identity.back} onChange={(back) => setApp("identity", { back })} hint="All four corners in view, no glare" />
          </>
        ) : (
          <FileField label="Passport photo page" value={app.identity.passport} onChange={(passport) => setApp("identity", { passport })} />
        )}
      </>
    ),
    licence: () => <FileField label="Trade licence" value={app.about.licence} onChange={(licence) => setApp("about", { licence })} />,
    bank: () => (
      <>
        <div className="form-grid">
          <Input label="Bank name">
            {(id) => <input id={id} autoComplete="off" placeholder="e.g. Emirates NBD" value={app.payout.bank} onChange={(event) => setApp("payout", { bank: event.target.value })} />}
          </Input>
          <Input label="Account holder" hint="Must match the owner’s name or company.">
            {(id) => <input id={id} autoComplete="off" value={app.payout.holder} onChange={(event) => setApp("payout", { holder: event.target.value })} />}
          </Input>
        </div>
        <IbanField value={app.payout.iban} onChange={(iban) => setApp("payout", { iban })} />
      </>
    ),
    deed: () => <FileField label="Title deed" value={app.property.deed ?? ""} onChange={(deed) => setApp("property", { deed })} />,
    permit: () => <FileField label="DET permit" value={app.property.permit ?? ""} onChange={(permit) => setApp("property", { permit })} />,
  };
  const rows = (keys: PaperKey[]) =>
    list
      .filter(({ key }) => keys.includes(key))
      .map(({ key, name, about, icon, later }) => {
        const side = paperBy(app, key);
        const options = (["owner", "team", "later"] as const).filter((one) => one !== "later" || later);
        return (
          <li key={key} className="paper-row">
            <div className="paper-head">
              <PaperName icon={icon} on={side !== "later"} name={name} about={side === "later" && later ? later : about} />
              <Tabs
                label={`${name}: who adds it?`}
                tabs={options.map((one) => sides[one])}
                value={sides[side]}
                onChange={(label) => give(key, options.find((one) => sides[one] === label)!)}
              />
            </div>
            {side === "team" && <div className="paper-fields">{fields[key]()}</div>}
          </li>
        );
      });

  return (
    <Drawer
      title="Invite an owner"
      icon="plus"
      sub="They get a link to sign up. Choose which documents they bring."
      page
      className="is-invite"
      onClose={() => guard(onClose)}
      footer={
        <div className="foot-actions">
          <Button variant="secondary" onClick={() => guard(onClose)}>
            Cancel
          </Button>
          <Button type="submit" form={form}>
            Send invite
          </Button>
        </div>
      }
    >
      <form
        id={form}
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          send();
        }}
      >
        <Split
          side={
            <>
              <div className="panel-form">
                {attempt > 0 && gaps.length > 0 && (
                  <div ref={problems} tabIndex={-1} className="request-card tone-error" role="alert">
                    <Icon name="alert" size={18} />
                    <div>
                      <strong>{gaps.length === 1 ? "One thing to fix first" : `${gaps.length} things to fix first`}</strong>
                      <ul>
                        {gaps.map((gap) => (
                          <li key={gap}>{gap}</li>
                        ))}
                      </ul>
                    </div>
                  </div>
                )}
                <Input label="Owner’s name" hint="As on their ID.">
                  {(id) => <input id={id} autoComplete="off" placeholder="e.g. Sara Al Marri" value={name} onChange={(event) => set({ name: event.target.value })} />}
                </Input>
                <Pick
                  label="Who owns the home?"
                  options={[["Individual", "users"], ["Company", "building"]]}
                  value={app.about.type}
                  onChange={(type) => setApp("about", { type })}
                />
                {app.about.type === "Company" && (
                  <Input label="Company name" hint="As on the trade licence.">
                    {(id) => <input id={id} autoComplete="off" placeholder="e.g. Marri Holdings LLC" value={app.about.company} onChange={(event) => setApp("about", { company: event.target.value })} />}
                  </Input>
                )}
                <Pick label="Send by" options={[["WhatsApp", "chat"], ["Email", "mail"]]} value={via} onChange={(via) => set({ via, contact: "" })} />
                <Input
                  label={via === "Email" ? "Email" : "WhatsApp number"}
                  hint={known ? <span className="tone-error">{known.name} already has an account or an invite with this {via === "Email" ? "email" : "number"}.</span> : undefined}
                >
                  {(id) => (
                    <input
                      id={id}
                      type={via === "Email" ? "email" : "tel"}
                      autoComplete="off"
                      placeholder={via === "Email" ? "name@example.com" : "+971 50 000 0000"}
                      aria-invalid={!!known || undefined}
                      value={draft.contact}
                      onChange={(event) => set({ contact: event.target.value })}
                    />
                  )}
                </Input>
              </div>
              <Preview draft={draft} />
            </>
          }
        >
          <div className="paper-sum">
            <h3>Documents</h3>
            <p role="status">{sum.join(" · ")}</p>
          </div>
          <div className="paper-cards">
            <div className="paper-stack">
              <Card title="Who they are">
                <ul>{rows(["identity", "licence"])}</ul>
              </Card>
            </div>
            <div className="paper-stack">
              <Card title="Payouts">
                <ul>{rows(["bank"])}</ul>
              </Card>
              <Card title="Home and agreement">
                <ul>
                  {rows(["deed", "permit"])}
                  <li className="paper-row">
                    <div className="paper-head">
                      <PaperName icon="edit" on name="Management agreement" about="They read it and sign online before they apply." />
                      <span className="paper-fixed">Always the owner</span>
                    </div>
                  </li>
                </ul>
              </Card>
              {count("team") > 0 && (
                <p className="privacy-note">
                  <Icon name="lock" size={16} />
                  Only add what the owner sent you. They see it in their application and can change it. If you cancel the invite, it’s removed.
                </p>
              )}
            </div>
          </div>
        </Split>
      </form>
      {ask}
    </Drawer>
  );
}

/** Where someone is between the invite and their application. */
export function InvitePill({ owner }: { owner: OwnerAccount }) {
  return isInvited(owner) ? (
    <HintPill tone="info" icon="mail" label="Invited" hint="Invited: they have the link and haven’t signed up yet." />
  ) : (
    <HintPill tone="info" icon="edit" label="Applying" hint="Applying: they have an account and are filling in the application." />
  );
}

/** An invite after it was sent: the link, and how far the papers are. */
export function InvitedPanel({ owner, contact, onClose }: { owner: OwnerAccount; contact: ReactNode; onClose: () => void }) {
  const { me, may, record, showToast } = useHq();
  const [cancelling, setCancelling] = useState(false);
  const { app } = owner;
  const invite = owner.invite!;
  const waiting = isInvited(owner);
  const link = inviteLink(owner);
  const full = new URL(link, window.location.origin).href;
  const stateOf = (key: PaperKey): [Tone, IconName, string] => {
    if (!paperGaps(app, key).length) return ["success", "check", waiting || paperBy(app, key) === "team" ? "Added by us" : "Added"];
    const later = key === "bank" ? app.payout.later : paperBy(app, key) === "later";
    return later ? ["neutral", "clock", "Can wait"] : ["warning", "clock", "Waiting for them"];
  };
  return (
    <Drawer
      lead={<Avatar name={owner.name} size={40} />}
      title={owner.name}
      sub={app.about.type === "Company" ? `Company · ${app.about.company}` : "Individual"}
      status={<InvitePill owner={owner} />}
      wide
      onClose={onClose}
      footer={
        <>
          {waiting && may("owners.invite") && (
            <Button variant="danger" onClick={() => setCancelling(true)}>
              Cancel invite
            </Button>
          )}
          <div className="foot-actions">
            {waiting && may("owners.invite") && (
              <Button
                variant="secondary"
                onClick={() => {
                  flow.log(owner.id, me, `Sent the invite again by ${viaWord(invite.via)}`);
                  showToast({ message: `Invite sent again to ${owner.name}` });
                }}
              >
                Send again
              </Button>
            )}
            <Button onClick={onClose}>Done</Button>
          </div>
        </>
      }
    >
      <Facts
        rows={[
          ["Invited by", invite.by],
          ["Sent", `${fullDay(fromInput(invite.on))}, by ${viaWord(invite.via)}`],
          ["Sent to", contact],
        ]}
      />
      {waiting && (
        <section>
          <h3 className="drawer-sub">Their link</h3>
          <div className="copy-row">
            <code>{full}</code>
            <CopyButton value={full} label="Copy the invite link" announce="Link copied" />
          </div>
          <button type="button" className="hq-link" onClick={() => navigate(link)}>
            Open the sign-up as {firstName(owner.name)} sees it
          </button>
        </section>
      )}
      <section>
        <h3 className="drawer-sub">Documents</h3>
        <ul className="doc-list">
          {papersOf(app).map(({ key, icon }) => {
            const [tone, mark, text] = stateOf(key);
            return (
              <li key={key}>
                <Icon name={icon} size={18} />
                <span className="doc-main">
                  <strong>{paperName(app, key)}</strong>
                </span>
                <Chip tone={tone} icon={mark}>
                  {text}
                </Chip>
              </li>
            );
          })}
          <li>
            <Icon name="edit" size={18} />
            <span className="doc-main">
              <strong>Management agreement</strong>
            </span>
            <Chip tone={app.agreement.agreed ? "success" : "warning"} icon={app.agreement.agreed ? "check" : "clock"}>
              {app.agreement.agreed ? "Signed" : "Waiting for them"}
            </Chip>
          </li>
        </ul>
      </section>
      {cancelling && (
        <Confirm
          title={`Cancel the invite for ${owner.name}?`}
          action="Cancel the invite"
          keep="Keep it"
          danger
          onClose={() => setCancelling(false)}
          onConfirm={() => {
            const undo = flow.cancelInvite(owner.id, me);
            record(`Cancelled the invite for ${owner.name}`);
            showToast({ message: `Invite for ${owner.name} cancelled`, action: { label: "Undo", run: undo } });
            onClose();
          }}
        >
          <p>Their link stops working, and the documents you added with it are removed.</p>
        </Confirm>
      )}
    </Drawer>
  );
}
