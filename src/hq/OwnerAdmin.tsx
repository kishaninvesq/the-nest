import { useEffect, useState, type ReactNode } from "react";
import { Menu } from "../controls";
import { Button, Icon, IconButton } from "../nest";
import { navigate, useQuery } from "../router";
import { CopyButton } from "../ui";
import { Timeline } from "./Timeline";
import { Thread } from "../owner/Screens";
import {
  aed,
  aed2,
  channels,
  endOf,
  fullDay,
  isSale,
  monthStart,
  percent,
  performance,
  plural,
  shortDay,
  statementFor,
  totalOf,
  unitById,
  type Booking,
  type Owner,
} from "./data";
import {
  accountById,
  appGaps,
  appSteps,
  changedGroups,
  flow,
  importantFields,
  infoItems,
  isPendingApp,
  jvcAverage,
  listingById,
  listingGaps,
  listingsOf,
  maskIban,
  modeHint,
  permitDays,
  photoSrc,
  rejectReasons,
  reviewChecks,
  toReview,
  unitsOf,
  type Listing,
  type ListingContent,
  type Mode,
  type OwnerAccount,
} from "./flow";
import { CheckLine, ListingPill, ListingPreview, OwnerIdViewer, OwnerPill } from "./flowUi";
import { StatementSheet } from "./Money";
import { useHq, useSelected } from "./store";
import { Kpi } from "./Today";
import {
  Avatar,
  Card,
  ChannelBadge,
  Chip,
  Choose,
  Confirm,
  DataTable,
  Drawer,
  Empty,
  Facts,
  FormPanel,
  Flag,
  Input,
  PageActions,
  Split,
  StageChip,
  Tabs,
  useRoomy,
  useTabInView,
} from "./ui";

/* ───────────── Shared bits ───────────── */
export const legacyOf = (state: ReturnType<typeof useHq>["flow"], one: OwnerAccount): Owner => ({
  id: one.id,
  name: one.name,
  since: one.since ?? "",
  bank: maskIban(one.app.payout.iban),
  units: unitsOf(state, one.id),
});
const joined = (one: OwnerAccount) =>
  one.since ?? (one.appliedOn !== undefined ? fullDay(one.appliedOn).replace(/^\w+ /, "") : "—");
const segments = ["All", "Pending approval", "Info requested", "Active", "Suspended", "Rejected"] as const;
type Segment = (typeof segments)[number];
const inSegment: Record<Segment, (one: OwnerAccount) => boolean> = {
  All: () => true,
  "Pending approval": isPendingApp,
  "Info requested": (one) => one.status === "Info requested",
  Active: (one) => one.status === "Approved",
  Suspended: (one) => one.status === "Suspended",
  Rejected: (one) => one.status === "Rejected",
};
const viewAs = (one: OwnerAccount, who: string) => {
  flow.log(one.id, who, "Opened “View as owner” (read-only)");
  navigate(`/owner?as=${one.id}`);
};
function Thumbs({ listings }: { listings: Listing[] }) {
  return (
    <span className="thumb-stack" aria-hidden="true">
      {listings.slice(0, 3).map((one) =>
        one.content.photos[0] ? <img key={one.id} src={photoSrc(one.content.photos[0].src)} alt="" /> : <span key={one.id} />,
      )}
      {listings.length > 3 && <b>+{listings.length - 3}</b>}
    </span>
  );
}

/** Contact details stay masked until someone gives a reason. Each reveal is logged. */
function MaskedContact({ owner }: { owner: OwnerAccount }) {
  const { me, record, may } = useHq();
  const [shown, setShown] = useState(false);
  const [asking, setAsking] = useState(false);
  const [reason, setReason] = useState("");
  const maskEmail = (email: string) => email.replace(/^(.).*(@.*)$/, "$1•••$2");
  return (
    <span className="masked-contact">
      <span>{shown ? owner.email : maskEmail(owner.email)}</span>
      <span>{shown ? owner.phone.replace(/•/g, "4") : owner.phone.replace(/\d(?=.{4})/g, (digit, at) => (at > 4 ? "•" : digit))}</span>
      {!shown && may("contacts") && (
        <button type="button" className="hq-link" onClick={() => setAsking(true)}>
          Reveal
        </button>
      )}
      {asking && (
        <FormPanel
          title="Reveal contact details"
          icon="eye"
          submit="Reveal"
          disabled={!reason}
          onClose={() => setAsking(false)}
          onSubmit={() => {
            flow.log(owner.id, me, `Revealed the contact details. Reason: ${reason.toLowerCase()}`);
            record(`Revealed ${owner.name}’s contact details`);
            setShown(true);
            setAsking(false);
          }}
        >
          <Choose label="Why do you need them?" value={reason} options={[{ value: "", label: "Choose a reason" }, "Calling about the application", "Urgent issue at the property", "Owner asked for a call back"]} onChange={setReason} />
          <p className="card-note">Your name and reason are written to the owner’s activity log.</p>
        </FormPanel>
      )}
    </span>
  );
}

function InviteOwner({ onClose }: { onClose: () => void }) {
  const { me, showToast } = useHq();
  const [name, setName] = useState("");
  const [via, setVia] = useState<"Email" | "WhatsApp">("WhatsApp");
  const [contact, setContact] = useState("");
  const [link, setLink] = useState("");
  const full = link ? new URL(link, window.location.origin).href : "";
  return (
    <FormPanel
      title="Invite an owner"
      sub="They get a link to sign up. Their name is filled in for them."
      submit="Send invite"
      disabled={!name.trim() || contact.trim().length < 5}
      onSubmit={() => {
        setLink(flow.invite(name.trim(), via, me));
        showToast({ message: `Invite sent to ${name.trim()}` });
      }}
      onClose={onClose}
      footer={
        link ? (
          <div className="foot-actions">
            <Button variant="secondary" onClick={() => navigate(link)}>
              Open the sign-up
            </Button>
            <Button onClick={onClose}>Done</Button>
          </div>
        ) : undefined
      }
    >
      {link ? (
        <>
          <p className="inline-note tone-success" role="status">
            <Icon name="check" size={16} />
            Invite sent to {name} by {via.toLowerCase()}. Their name is filled in when they open it.
          </p>
          <div className="copy-row">
            <code>{full}</code>
            <CopyButton value={full} label="Copy the invite link" announce="Link copied" />
          </div>
        </>
      ) : (
        <>
          <Input label="Owner’s name">
            {(id) => <input id={id} placeholder="e.g. Sara Al Marri" value={name} onChange={(event) => setName(event.target.value)} />}
          </Input>
          <Tabs label="Send by" tabs={["WhatsApp", "Email"] as const} value={via} onChange={setVia} />
          <Input label={via === "Email" ? "Email" : "WhatsApp number"}>
            {(id) => (
              <input
                id={id}
                type={via === "Email" ? "email" : "tel"}
                placeholder={via === "Email" ? "name@example.com" : "+971 50 000 0000"}
                value={contact}
                onChange={(event) => setContact(event.target.value)}
              />
            )}
          </Input>
        </>
      )}
    </FormPanel>
  );
}

/* ───────────── Owners list ───────────── */
export function OwnersScreen({ rest }: { rest: string[] }) {
  const [id, tab] = rest;
  if (!id) return <OwnersList />;
  if (tab === "review") return <ApplicationReview key={id} id={id} />;
  return <OwnerDetail key={id} id={id} tab={tab ?? ""} />;
}

function OwnersList() {
  const hq = useHq();
  const { flow: state, bookings, expenses, may, opens, me } = hq;
  const asked = new URLSearchParams(window.location.search).get("view");
  const [segment, setSegment] = useState<Segment>(asked === "pending" ? "Pending approval" : "All");
  const [selected, select] = useSelected();
  // The create menu opens the invite with ?new=1.
  const [inviting, setInviting] = useQuery("new");
  const [suspending, setSuspending] = useState<OwnerAccount | null>(null);
  const people = state.accounts.filter((one) => one.submitted);
  const rows = people
    .filter(inSegment[segment])
    .map((one) => {
      const units = unitsOf(state, one.id);
      return {
        one,
        listings: listingsOf(state, one.id).filter(({ status }) => status !== "Archived"),
        gross: performance(bookings, monthStart(0), monthStart(-1), (stay) => units.includes(stay.unit), Math.max(1, units.length)).revenue,
        payout: units.length ? statementFor(bookings, legacyOf(state, one), 1, expenses).net : 0,
      };
    })
    .sort((a, b) => Number(isPendingApp(b.one)) - Number(isPendingApp(a.one)));
  const open = state.accounts.find((one) => one.id === selected);
  return (
    <div className="hq-stack">
      {may("owners.invite") && (
        <PageActions>
          <Button onClick={() => setInviting("1")}>
            <Icon name="plus" size={16} />
            Invite owner
          </Button>
        </PageActions>
      )}
      <div className="kpi-row">
        <Kpi label="Active owners" value={String(people.filter((one) => one.status === "Approved").length)} note={`${people.filter((one) => one.approvedOn !== undefined && one.approvedOn > -30).length} new this month`} />
        <Kpi label="Properties live" value={String(state.listings.filter(({ status }) => status === "Live").length)} note={`${state.listings.filter(({ status }) => status === "Blocked").length} blocked`} />
        <Kpi label="Pending applications" value={String(people.filter(isPendingApp).length)} note={`${people.filter((one) => one.status === "Info requested").length} waiting on the owner`} onClick={() => setSegment("Pending approval")} />
        <Kpi label="Listings to review" value={String(toReview(state).length)} note="New listings and edits" onClick={opens("properties") ? () => navigate("/hq/properties?view=review") : undefined} />
      </div>
      <Tabs
        label="Owner status"
        tabs={segments}
        value={segment}
        onChange={setSegment}
        counts={Object.fromEntries(segments.map((one) => [one, people.filter(inSegment[one]).length]))}
      />
      <DataTable
        key={segment}
        caption="Owners"
        file="nest-owners"
        rows={rows}
        id={({ one }) => one.id}
        selected={selected}
        onOpen={({ one }) => (isPendingApp(one) || one.status === "Info requested" ? navigate(`/hq/owners/${one.id}/review`) : select(one.id))}
        openLabel={({ one }) => one.name}
        empty="No owners here."
        columns={[
          {
            key: "owner",
            label: "Owner",
            sort: ({ one }) => one.name,
            text: ({ one }) => one.name,
            cell: ({ one }) => (
              <span className="with-avatar">
                <Avatar name={one.name} />
                <span className="cell-two">
                  <span>
                    {one.name} <Flag code={one.country} />
                  </span>
                  <span>{one.app.about.type === "Company" ? `Company · ${one.app.about.company}` : "Individual"}</span>
                </span>
              </span>
            ),
          },
          {
            key: "properties",
            label: "Properties",
            sort: ({ listings }) => listings.length,
            text: ({ listings }) => listings.length,
            cell: ({ listings, one }) =>
              listings.length ? (
                <span className="with-thumbs">
                  <Thumbs listings={listings} />
                  {listings.length}
                </span>
              ) : (
                <small>{one.status === "Approved" ? "None yet" : `${one.app.property.units || "?"} declared`}</small>
              ),
          },
          { key: "status", label: "Status", sort: ({ one }) => one.status, text: ({ one }) => one.status, cell: ({ one }) => <OwnerPill status={one.status} /> },
          { key: "mode", label: "Management", text: ({ one }) => one.mode, cell: ({ one }) => (one.status === "Approved" || one.status === "Suspended" ? <small>{one.mode}</small> : <small>—</small>) },
          { key: "joined", label: "Joined", sort: ({ one }) => one.appliedOn ?? 0, text: ({ one }) => joined(one), cell: ({ one }) => joined(one) },
          { key: "gross", label: "This month", end: true, sort: ({ gross }) => gross, text: ({ gross }) => gross, cell: ({ gross }) => (gross ? aed(gross) : "—") },
          { key: "payout", label: "Next payout", end: true, text: ({ payout }) => payout, cell: ({ payout }) => (payout ? <span className="cell-two"><span>{aed(payout)}</span><span>10 Jan</span></span> : "—") },
          {
            key: "more",
            label: "",
            cell: ({ one }) => {
              const options = [
                ...(may("owners.as") ? [{ label: "View as owner", meta: "Read-only, logged", onSelect: () => viewAs(one, me) }] : []),
                ...(may("owners.message") ? [{ label: "Message", onSelect: () => navigate(`/hq/owners/${one.id}/messages`) }] : []),
                ...(may("owners.manage") && one.status === "Approved" ? [{ label: "Suspend…", onSelect: () => setSuspending(one) }] : []),
                ...(may("owners.manage") && one.status === "Suspended" ? [{ label: "Reinstate", onSelect: () => flow.setStatus(one.id, me, "Approved") }] : []),
              ];
              return (
                options.length > 0 && (
                  <Menu label={`More for ${one.name}`} triggerClass="icon-btn" options={options}>
                    <Icon name="dots" size={18} />
                  </Menu>
                )
              );
            },
          },
        ]}
      />
      {open && <OwnerInspector owner={open} onClose={() => select("")} />}
      {inviting && may("owners.invite") && <InviteOwner onClose={() => setInviting("")} />}
      {suspending && <SuspendDialog owner={suspending} onClose={() => setSuspending(null)} />}
    </div>
  );
}

function SuspendDialog({ owner, onClose }: { owner: OwnerAccount; onClose: () => void }) {
  const { me, showToast } = useHq();
  const [reason, setReason] = useState("");
  return (
    <FormPanel
      title={`Suspend ${owner.name}?`}
      icon="lock"
      submit="Suspend owner"
      cancel="Go back"
      danger
      disabled={!reason.trim()}
      onClose={onClose}
      onSubmit={() => {
        flow.setStatus(owner.id, me, "Suspended", reason.trim());
        showToast({ message: `${owner.name} suspended. Their listings are off sale.` });
        onClose();
      }}
    >
      <p>Their live listings come off sale and payouts are held. Booked guests keep their stays. You can reinstate them at any time.</p>
      <Input label="Reason (the owner sees this)">{(id) => <textarea id={id} rows={3} value={reason} onChange={(event) => setReason(event.target.value)} />}</Input>
        </FormPanel>
  );
}

/** An owner’s homes as short rows: photo, name and where the listing is. */
export function HomeRows({ listings, onGo = navigate }: { listings: Listing[]; onGo?: (to: string) => void }) {
  const { flow: state, opens } = useHq();
  if (!listings.length) return <p className="card-note">No properties yet.</p>;
  return (
    <ul className="mini-listings">
      {listings.map((one) => (
        <li key={one.id}>
          <button type="button" disabled={!opens("properties")} onClick={() => onGo(listingLink(one, state))}>
            {one.content.photos[0] && <img src={photoSrc(one.content.photos[0].src)} alt="" />}
            <span>
              <strong>{one.content.title || "Untitled"}</strong>
              <small>{one.unitId ? unitById(one.unitId).code : one.content.building}</small>
            </span>
            <ListingPill status={one.status} pending={one.pending?.state} />
          </button>
        </li>
      ))}
    </ul>
  );
}
/** A few stays as rows: who, which home, when, and what it comes to. */
export function StayRows({ stays, empty, withUnit = true }: { stays: Booking[]; empty: string; withUnit?: boolean }) {
  const { opens, setOpen } = useHq();
  if (!stays.length) return <p className="card-note">{empty}</p>;
  return (
    <ul className="recent-list">
      {stays.map((one) => (
        <li key={one.ref}>
          <button type="button" disabled={!opens("bookings")} onClick={() => setOpen({ ref: one.ref, list: stays.map(({ ref }) => ref) })}>
            <strong>{one.guest}</strong>
            <span>
              {withUnit && `${unitById(one.unit).code} · `}
              {shortDay(one.start)} → {shortDay(endOf(one))}
            </span>
          </button>
          <span className="end">{aed(totalOf(one))}</span>
        </li>
      ))}
    </ul>
  );
}
/** The next few guests, soonest first. */
export const nextStays = (bookings: Booking[], units: string[], count = 4) =>
  bookings
    .filter((one) => units.includes(one.unit) && isSale(one) && one.state === "active" && one.start >= 0)
    .sort((a, b) => a.start - b.start)
    .slice(0, count);

/** Asks first, then takes a home off for good. */
export function RemoveHomeForm({ listing, onClose }: { listing: Listing; onClose: () => void }) {
  const { me, bookings, showToast, record } = useHq();
  const name = listing.content.title || "Untitled listing";
  const due = listing.unitId ? nextStays(bookings, [listing.unitId], Infinity).length : 0;
  return (
    <Confirm
      title={`Remove ${name}?`}
      action="Remove home"
      panel="trash"
      danger
      onClose={onClose}
      onConfirm={() => {
        const undo = flow.removeListing(listing.id, me);
        record(`Removed ${name}`);
        showToast({ message: `${name} removed`, action: { label: "Undo", run: undo } });
        onClose();
      }}
    >
      <p>It comes off sale on every channel and leaves your lists. Its bookings, statements and documents are kept.</p>
      {due > 0 && (
        <p className="inline-note tone-warning">
          <Icon name="alert" size={16} />
          {plural(due, "booked stay")} {due === 1 ? "is" : "are"} still to come. {due === 1 ? "It goes" : "They go"} ahead unless you cancel {due === 1 ? "it" : "them"}.
        </p>
      )}
    </Confirm>
  );
}
/** The button that does it, or puts back a home that was removed. */
export function RemoveHome({ listing }: { listing: Listing }) {
  const { me, may, showToast, record } = useHq();
  const [asking, setAsking] = useState(false);
  if (!may("properties.delete")) return null;
  const name = listing.content.title || "Untitled listing";
  if (listing.status === "Archived")
    return (
      <Button
        variant="secondary"
        onClick={() => {
          flow.restoreListing(listing.id, me);
          record(`Put ${name} back`);
          showToast({ message: listing.unitId ? `${name} is back, and still off sale. Unblock it when it’s ready.` : `${name} is a draft again.` });
        }}
      >
        <Icon name="check" size={16} />
        Put it back
      </Button>
    );
  return (
    <>
      <Button variant="danger" onClick={() => setAsking(true)}>
        <Icon name="trash" size={16} />
        Remove home
      </Button>
      {asking && <RemoveHomeForm listing={listing} onClose={() => setAsking(false)} />}
    </>
  );
}

function OwnerInspector({ owner, onClose }: { owner: OwnerAccount; onClose: () => void }) {
  const { flow: state, bookings, me, may } = useHq();
  const listings = listingsOf(state, owner.id);
  const units = unitsOf(state, owner.id);
  const last = bookings.filter((one) => units.includes(one.unit) && isSale(one) && one.start < 0).sort((a, b) => b.start - a.start).slice(0, 5);
  const gaps = appGaps(owner.app);
  const go = (to: string) => {
    onClose();
    navigate(to);
  };
  return (
    <Drawer
      lead={<Avatar name={owner.name} size={40} />}
      title={owner.name}
      sub={`${owner.app.about.type} · ${owner.mode} · since ${joined(owner)}`}
      status={<OwnerPill status={owner.status} />}
      onClose={onClose}
      onFull={() => go(`/hq/owners/${owner.id}`)}
      footer={
        <>
          {may("owners.as") && (
            <Button variant="secondary" onClick={() => viewAs(owner, me)}>
              <Icon name="eye" size={16} />
              View as owner
            </Button>
          )}
          <Button onClick={() => go(`/hq/owners/${owner.id}`)}>Open owner</Button>
        </>
      }
    >
      <ul className="doc-status">
        <CheckLine ok={!gaps.identity.length}>ID</CheckLine>
        <CheckLine ok={!gaps.agreement.length}>Agreement</CheckLine>
        <CheckLine ok={!owner.app.payout.later && !gaps.payout.length} warn>Bank</CheckLine>
      </ul>
      <h3 className="drawer-sub">Properties</h3>
      <HomeRows listings={listings} onGo={go} />
      <h3 className="drawer-sub">Last 5 bookings</h3>
      <StayRows stays={last} empty="No bookings yet." />
      <h3 className="drawer-sub">Payouts</h3>
      <Facts rows={[["Bank", owner.app.payout.later ? "Not added yet" : `${owner.app.payout.bank} · ${maskIban(owner.app.payout.iban)}`], ["Next payout", units.length ? "10 Jan 2027" : "—"]]} />
    </Drawer>
  );
}

/* ───────────── Application review ───────────── */
/** Moves to a part of a long panel. */
function goToPart(id: string) {
  const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  document.getElementById(id)?.scrollIntoView({ block: "start", behavior: calm ? "auto" : "smooth" });
}
function ApplicationReview({ id }: { id: string }) {
  const hq = useHq();
  const { flow: state, me, may, record, showToast } = hq;
  const can = may("owners.approve");
  const owner = accountById(state, id);
  const [dialog, setDialog] = useState<"" | "info" | "reject">("");
  const [done, setDone] = useState(false);
  const roomy = useRoomy();
  useEffect(() => {
    if (owner && can) flow.startReview(id, me);
  }, [id]);
  if (!owner) return <Empty title="There’s no owner with that number." />;
  const { app } = owner;
  const gaps = appGaps(app);
  const checks = owner.review.checks;
  const allChecked = reviewChecks.every(([key]) => checks[key]);
  const open = owner.status === "Applied" || owner.status === "In review" || owner.status === "Info requested";
  const section = (key: (typeof appSteps)[number][0], children: ReactNode) => {
    const label = appSteps.find(([step]) => step === key)![1];
    const ok = !gaps[key].length;
    return (
      <div id={`part-${key}`} className="review-part">
      <Card
        title={
          <>
            {label}{" "}
            <Chip tone={ok ? "success" : "warning"} icon={ok ? "check" : "alert"}>
              {ok ? "Complete" : "Missing"}
            </Chip>
          </>
        }
      >
        {!ok && (
          <ul className="check-list">
            {gaps[key].map((gap) => (
              <CheckLine key={gap} ok={false}>
                {gap}
              </CheckLine>
            ))}
          </ul>
        )}
        {children}
      </Card>
      </div>
    );
  };
  const activity = (
    <Card title="Activity">
      <ActivityList ownerId={owner.id} limit={roomy ? 3 : 6} />
    </Card>
  );
  const reveal = (side: string) => (reason: string) => {
    flow.log(owner.id, me, `Viewed the ${app.identity.kind} (${side.toLowerCase()}). Reason: ${reason.toLowerCase()}`);
    record(`Viewed ${owner.name}’s ID. Reason: ${reason.toLowerCase()}`);
  };
  return (
    <Split
      side={
        <>
          <div className="detail-head review-head">
            <Avatar name={owner.name} size={48} />
            <div>
              <h2>Application: {owner.name}</h2>
              <p>
                {app.about.type === "Company" ? `${app.about.company} · ` : ""}
                <Flag code={owner.country} /> Applied {owner.appliedOn !== undefined ? fullDay(owner.appliedOn) : "—"}
              </p>
            </div>
            <OwnerPill status={owner.status} />
          </div>
          {roomy && (
            <>
              <nav className="part-list" aria-label="Parts of the application">
                {appSteps
                  .filter(([key]) => key !== "review")
                  .map(([key, label]) => {
                    const ok = !gaps[key].length;
                    return (
                      <button key={key} type="button" onClick={() => goToPart(`part-${key}`)}>
                        {label}
                        <span className={ok ? "tone-success" : "tone-warning"}>
                          <Icon name={ok ? "check" : "alert"} size={15} />
                          <span className="sr-only">{ok ? "Complete" : "Something is missing"}</span>
                        </span>
                      </button>
                    );
                  })}
              </nav>
              {activity}
            </>
          )}
        </>
      }
    >
      {done && (
        <div className="request-card tone-success" role="status">
          <Icon name="check" size={18} />
          <div>
            <strong>{owner.name} is approved.</strong>
            <p>We’ve sent the welcome email and WhatsApp.{may("owners.manage") && " Set the management mode now, or later on the owner page."}</p>
            {may("owners.manage") && (
              <div className="mode-choice">
                {(["Fully managed", "Self-managed"] as Mode[]).map((mode) => (
                  <button key={mode} type="button" className={`choice ${owner.mode === mode ? "is-on" : ""}`} aria-pressed={owner.mode === mode} onClick={() => flow.setMode(owner.id, me, mode)}>
                    <strong>{mode}</strong>
                    <small>{modeHint[mode]}</small>
                  </button>
                ))}
              </div>
            )}
            <Button onClick={() => navigate(`/hq/owners/${owner.id}`)}>Open owner</Button>
          </div>
        </div>
      )}
      {owner.status === "Info requested" && owner.request && (
        <p className="inline-note tone-warning">
          <Icon name="clock" size={16} />
          Waiting for the owner since {fullDay(owner.request.day)}: {owner.request.items.join(", ").toLowerCase()}.
        </p>
      )}
      <div className="hq-grid review-split">
        <div className="span-7 hq-stack">
          {section(
            "about",
            <Facts
              rows={[
                ["Owner type", app.about.type],
                ["Name on ID", app.about.legalName],
                ["Nationality", app.about.nationality || "—"],
                ["Language", app.about.language],
                ...(app.about.type === "Company" ? ([["Company", app.about.company], ["Trade licence", app.about.licence || "Missing"]] as [string, ReactNode][]) : []),
              ]}
            />,
          )}
          {section(
            "identity",
            <div className="id-pair">
              {app.identity.kind === "Emirates ID" ? (
                <>
                  <OwnerIdViewer name={app.about.legalName} nationality={app.about.nationality} side="Front" missing={!app.identity.front} onReveal={reveal("Front")} />
                  <OwnerIdViewer name={app.about.legalName} nationality={app.about.nationality} side="Back" missing={!app.identity.back} onReveal={reveal("Back")} />
                </>
              ) : (
                <OwnerIdViewer name={app.about.legalName} nationality={app.about.nationality} kind="Passport" side="Photo page" missing={!app.identity.passport} onReveal={reveal("Photo page")} />
              )}
            </div>,
          )}
          {section("property", <Facts rows={[["Units", app.property.units || "—"], ["Buildings or areas", app.property.areas || "—"], ["Rented now", app.property.rented], ["Furnished", app.property.furnished]]} />)}
          {section(
            "payout",
            app.payout.later ? (
              <p className="card-note">The owner will add bank details before the first payout.</p>
            ) : (
              <Facts rows={[["Bank", app.payout.bank], ["Account holder", app.payout.holder], ["IBAN", <span className="mono">{maskIban(app.payout.iban)}</span>], ["Currency", app.payout.currency]]} />
            ),
          )}
          {section("agreement", <Facts rows={[["Signed by", app.agreement.name || "—"], ["Signed on", app.agreement.signedOn !== undefined ? fullDay(app.agreement.signedOn) : "—"], ["Version", "Management agreement, sample v1"]]} />)}
        </div>
        <aside className="span-5 review-panel">
          <Card title="Review checklist">
            <ul className="tick-list">
              {reviewChecks.map(([key, label]) => (
                <li key={key}>
                  <label className="check-field">
                    <input
                      type="checkbox"
                      disabled={!can || !open}
                      checked={!!checks[key]}
                      onChange={(event) => flow.saveReview(owner.id, { ...owner.review, checks: { ...checks, [key]: event.target.checked } })}
                    />
                    {label}
                  </label>
                </li>
              ))}
            </ul>
            <Input label="Internal notes" hint="Only the team sees these.">
              {(fieldId) => <textarea id={fieldId} rows={3} disabled={!can} value={owner.review.notes} onChange={(event) => flow.saveReview(owner.id, { ...owner.review, notes: event.target.value })} />}
            </Input>
            {can && open ? (
              <div className="decision-bar">
                <Button
                  disabled={!allChecked}
                  title={allChecked ? undefined : "Tick every check first"}
                  onClick={() => {
                    flow.approve(owner.id, me);
                    record(`Approved the owner ${owner.name}`);
                    showToast({ message: `${owner.name} approved`, action: { label: "Open owner", run: () => navigate(`/hq/owners/${owner.id}`) } });
                    setDone(true);
                  }}
                >
                  <Icon name="check" size={16} />
                  Approve owner
                </Button>
                <Button variant="secondary" onClick={() => setDialog("info")}>Request info…</Button>
                <Button variant="danger" onClick={() => setDialog("reject")}>Reject…</Button>
                {!allChecked && <small>Tick every check to approve.</small>}
              </div>
            ) : (
              <p className="card-note">{can ? `Decision made: ${owner.status}.` : "Your role can’t decide on applications."}</p>
            )}
          </Card>
          {!roomy && activity}
        </aside>
      </div>
      {dialog === "info" && <RequestInfo owner={owner} onClose={() => setDialog("")} />}
      {dialog === "reject" && <RejectOwner owner={owner} onClose={() => setDialog("")} />}
    </Split>
  );
}

function RequestInfo({ owner, onClose }: { owner: OwnerAccount; onClose: () => void }) {
  const { me, showToast } = useHq();
  const gaps = appGaps(owner.app);
  const [items, setItems] = useState<string[]>(() => (gaps.identity.length && owner.app.identity.kind === "Emirates ID" && !owner.app.identity.back ? [infoItems[0][0]] : []));
  const [message, setMessage] = useState("");
  const text = message || (items.length ? `Please send us ${items.map((one) => one.replace(/^Your /, "your ").replace(/^The /, "the ").replace(/^A /, "a ")).join(" and ")}.` : "");
  return (
    <FormPanel
      title="Request more information"
      icon="chat"
      sub={owner.name}
      submit="Send request"
      disabled={!items.length || !text.trim()}
      onClose={onClose}
      onSubmit={() => {
        flow.requestInfo(owner.id, me, items, text.trim());
        showToast({ message: `Asked ${owner.name} for more information` });
        onClose();
      }}
    >
      <fieldset className="tick-list">
        <legend>What’s needed?</legend>
        {infoItems.map(([label]) => (
          <label key={label} className="check-field">
            <input type="checkbox" checked={items.includes(label)} onChange={(event) => setItems(event.target.checked ? [...items, label] : items.filter((one) => one !== label))} />
            {label}
          </label>
        ))}
      </fieldset>
      <Input label="Message to the owner" hint="Be specific and kind. They get it by email and WhatsApp, with a link to the right step.">
        {(id) => <textarea id={id} rows={3} value={text} onChange={(event) => setMessage(event.target.value)} />}
      </Input>
        </FormPanel>
  );
}

function RejectOwner({ owner, onClose }: { owner: OwnerAccount; onClose: () => void }) {
  const { me, showToast } = useHq();
  const [reason, setReason] = useState("");
  const [message, setMessage] = useState("");
  return (
    <FormPanel
      title="Reject this application?"
      icon="close"
      sub={owner.name}
      submit="Reject application"
      cancel="Go back"
      danger
      disabled={!reason || !message.trim()}
      onClose={onClose}
      onSubmit={() => {
        flow.reject(owner.id, me, reason, message.trim());
        showToast({ message: `${owner.name}’s application rejected` });
        onClose();
        navigate("/hq/owners");
      }}
    >
      <Choose label="Reason" value={reason} options={[{ value: "", label: "Choose a reason" }, ...rejectReasons]} onChange={setReason} />
      <Input label="Message to the owner" hint="In plain words. They can reply through their portal.">
        {(id) => <textarea id={id} rows={3} value={message} onChange={(event) => setMessage(event.target.value)} />}
      </Input>
        </FormPanel>
  );
}

/* ───────────── Owner detail ───────────── */
const detailTabs = [
  ["", "Overview"],
  ["properties", "Properties"],
  ["bookings", "Bookings"],
  ["calendar", "Calendar"],
  ["payouts", "Payouts & statements"],
  ["documents", "Documents"],
  ["messages", "Messages"],
  ["activity", "Activity"],
] as const;
function OwnerDetail({ id, tab }: { id: string; tab: string }) {
  const hq = useHq();
  const { flow: state, bookings, expenses, me, may, opens, setOpen, open, record, statementSteps, showToast } = hq;
  const start = useStartListing();
  const owner = accountById(state, id);
  const [suspending, setSuspending] = useState(false);
  const [closing, setClosing] = useState(false);
  const nav = useTabInView<HTMLElement>(tab);
  if (!owner) return <Empty title="There’s no owner with that number." />;
  const current = detailTabs.find(([key]) => key === tab) ?? detailTabs[0];
  const listings = listingsOf(state, owner.id);
  const units = unitsOf(state, owner.id);
  const legacy = legacyOf(state, owner);
  const month = statementFor(bookings, legacy, 0, expenses);
  const adds = may("properties.add") && owner.status === "Approved";
  const kept = listings.filter(({ status }) => status !== "Archived");
  const ytd = [1, 2].reduce((sum, back) => sum + statementFor(bookings, legacy, back, expenses).net, 0);
  const now = performance(bookings, monthStart(0), monthStart(-1), (one) => units.includes(one.unit), Math.max(1, units.length));
  const rating = units.length ? units.reduce((sum, unit) => sum + unitById(unit).rating, 0) / units.length : 0;
  const stays = bookings.filter((one) => units.includes(one.unit) && isSale(one)).sort((a, b) => a.start - b.start);
  const unread = state.messages.filter((one) => one.ownerId === owner.id && one.from === "owner" && !one.seen).length;
  const homes = opens("properties") ? listings : [];
  const todo: [string, string][] = [
    ...homes.filter((one) => toReview(state).includes(one)).map((one): [string, string] => [`Review ${one.content.title}`, `/hq/properties/l/${one.id}`]),
    ...homes
      .filter((one) => (permitDays(one.content) ?? 99) < 60 && one.status !== "Draft")
      .map((one): [string, string] => [`Permit for ${one.content.title} ${(permitDays(one.content) ?? 0) < 0 ? "has expired" : `expires in ${permitDays(one.content)} days`}`, `/hq/properties/l/${one.id}`]),
    ...(owner.app.payout.later ? [["Bank details missing before the first payout", `/hq/owners/${owner.id}/payouts`] as [string, string]] : []),
    ...(unread ? [[`${plural(unread, "unread message")}`, `/hq/owners/${owner.id}/messages`] as [string, string]] : []),
  ];
  const active = owner.status === "Approved" || owner.status === "Suspended";
  const more = [
    ...(may("owners.manage")
      ? [
          ...(["Fully managed", "Self-managed"] as Mode[])
            .filter((mode) => mode !== owner.mode)
            .map((mode) => ({ label: `Switch to ${mode.toLowerCase()}`, meta: modeHint[mode], onSelect: () => (flow.setMode(owner.id, me, mode), showToast({ message: `${owner.name} is now ${mode.toLowerCase()}` })) })),
          ...(owner.status === "Approved" ? [{ label: "Suspend…", onSelect: () => setSuspending(true) }] : []),
          ...(owner.status === "Suspended" ? [{ label: "Reinstate", onSelect: () => flow.setStatus(owner.id, me, "Approved") }] : []),
          ...(isPendingApp(owner) || owner.status === "Info requested" ? [{ label: "Open the application", onSelect: () => navigate(`/hq/owners/${owner.id}/review`) }] : []),
        ]
      : []),
    ...(may("owners.close") && active ? [{ label: "Close account…", meta: "Ends the agreement, keeps records", onSelect: () => setClosing(true) }] : []),
  ];
  const go = (key: string) => navigate(`/hq/owners/${owner.id}${key && `/${key}`}`);
  const showAll = (key: string, label: string) => (
    <button type="button" className="hq-link" onClick={() => go(key)}>
      {label}
    </button>
  );
  return (
    <Split
      side={
        <>
      <div className="detail-head owner-detail-head">
        <Avatar name={owner.name} size={56} />
        <div>
          <h2>{owner.name}</h2>
          <p className="chips">
            <OwnerPill status={owner.status} />
            <Chip tone="neutral" icon="key">{owner.mode}</Chip>
            <span>Owner since {joined(owner)}</span>
          </p>
          <MaskedContact owner={owner} />
        </div>
        <div className="detail-actions">
          {may("owners.message") && (
            <Button variant="secondary" onClick={() => navigate(`/hq/owners/${owner.id}/messages`)}>
              <Icon name="chat" size={16} />
              Message
            </Button>
          )}
          {may("owners.as") && (
            <Button variant="secondary" onClick={() => viewAs(owner, me)}>
              <Icon name="eye" size={16} />
              View as owner
            </Button>
          )}
          {more.length > 0 && (
            <Menu label={`More for ${owner.name}`} triggerClass="icon-btn" options={more}>
              <Icon name="dots" size={18} />
            </Menu>
          )}
        </div>
      </div>
      <nav ref={nav} className="hq-tabs" aria-label="Owner sections">
        {detailTabs.map(([key, label]) => (
          <a
            key={key}
            href={`/hq/owners/${owner.id}${key && `/${key}`}`}
            aria-current={current[0] === key ? "page" : undefined}
            onClick={(event) => {
              event.preventDefault();
              go(key);
            }}
          >
            {label}
            {key === "messages" && unread > 0 && <span className="count">{unread}</span>}
          </a>
        ))}
      </nav>
        </>
      }
    >
      {current[0] === "" && (
        <>
          <div className="kpi-row">
            <Kpi label="Gross this month" value={aed(month.revenue)} note={plural(month.nights, "night")} />
            <Kpi label="Net paid, Oct–Nov" value={aed(ytd)} note="Year to date in the sample" />
            <Kpi label="Occupancy, their units" value={percent(now.occupancy)} note={plural(units.length, "unit")} />
            <Kpi label="Rating" value={rating ? rating.toFixed(1) : "—"} note="Across their units" />
          </div>
          <div className="hq-grid">
            <div className="span-7 hq-stack">
              <Card title={<>To do <span className="count">{todo.length}</span></>}>
                {todo.length ? (
                  <ul className="todo-list">
                    {todo.map(([text, to]) => (
                      <li key={text} className="tone-warning">
                        <Icon name="alert" size={16} />
                        <p>{text}</p>
                        <Button variant="secondary" onClick={() => navigate(to)}>Open</Button>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="card-note">Nothing waiting for this owner.</p>
                )}
              </Card>
              <Card title="Next stays" action={stays.length > 0 && showAll("bookings", "All bookings")}>
                <StayRows stays={nextStays(bookings, units)} empty="Nobody is booked to arrive yet." />
              </Card>
            </div>
            <div className="span-5 hq-stack">
              <Card title={<>Homes <span className="count">{listings.length}</span></>} action={listings.length > 0 && showAll("properties", "All homes")}>
                <HomeRows listings={listings.slice(0, 4)} />
              </Card>
              <Card title="Recent activity" action={showAll("activity", "All activity")}>
                <ActivityList ownerId={owner.id} limit={4} />
              </Card>
            </div>
          </div>
        </>
      )}
      {current[0] === "properties" && (
        <>
          {listings.length > 0 || adds ? <ListingGrid listings={listings} onAdd={adds ? () => start(owner) : undefined} /> : <Empty title="No properties yet." />}
        </>
      )}
      {current[0] === "bookings" && (
        <DataTable<Booking>
          caption={`Bookings for ${owner.name}`}
          file={`nest-bookings-${owner.id}`}
          rows={stays}
          id={(one) => one.ref}
          selected={open?.ref}
          onOpen={(one) => setOpen({ ref: one.ref, list: stays.map(({ ref }) => ref) })}
          openLabel={(one) => `booking ${one.ref}`}
          empty="No bookings on this owner’s properties yet."
          columns={[
            { key: "guest", label: "Guest", cell: (one) => <span className="cell-two"><span>{one.guest} <Flag code={one.country} /></span><span className="mono">{one.ref}</span></span>, sort: (one) => one.guest, text: (one) => one.guest },
            { key: "unit", label: "Unit", cell: (one) => unitById(one.unit).code, sort: (one) => one.unit, text: (one) => unitById(one.unit).code },
            { key: "stay", label: "Stay", cell: (one) => `${shortDay(one.start)} → ${shortDay(endOf(one))}`, sort: (one) => one.start, text: (one) => fullDay(one.start) },
            { key: "channel", label: "Channel", cell: (one) => <ChannelBadge channel={one.channel} />, text: (one) => channels[one.channel].label },
            { key: "total", label: "Total", end: true, cell: (one) => aed(totalOf(one)), sort: totalOf, text: totalOf },
            { key: "stage", label: "Status", cell: (one) => <StageChip booking={one} /> },
          ]}
        />
      )}
      {current[0] === "calendar" && (units.length ? <Card title="Timeline" action={<small>Their units only</small>}><Timeline from={-2} days={28} width={40} owner={owner.id} /></Card> : <Empty title="No units on sale yet, so there’s nothing on the calendar." />)}
      {current[0] === "payouts" && (
        <div className="hq-grid">
          <Card className="span-8" title={`Current draft: ${month.month}`}>
            <StatementSheet owner={legacy} statement={month} />
          </Card>
          <div className="span-4 hq-stack">
            <Card title="Statement history">
              <ul className="recent-list">
                {[1, 2].map((back) => {
                  const one = statementFor(bookings, legacy, back, expenses);
                  const step = statementSteps[`${owner.id}-${back}`] ?? (back === 2 ? "Paid" : "Approved");
                  return (
                    <li key={back}>
                      <span>
                        <strong>{one.month}</strong>
                        <small>{step}</small>
                      </span>
                      <span className="end">{aed2(one.net)}</span>
                    </li>
                  );
                })}
              </ul>
              {opens("payouts") && <Button variant="secondary" onClick={() => navigate("/hq/payouts")}>Open payouts</Button>}
            </Card>
            <Card title="Bank details">
              <Facts rows={[["Bank", owner.app.payout.bank || "—"], ["Holder", owner.app.payout.holder || "—"], ["IBAN", <span className="mono">{maskIban(owner.app.payout.iban)}</span>]]} />
              <p className="card-note">Masked for everyone. Changes need the owner to confirm with a code.</p>
            </Card>
          </div>
        </div>
      )}
      {current[0] === "documents" && (
        <div className="hq-grid">
          <Card className="span-6" title="Identity">
            <OwnerIdViewer
              name={owner.app.about.legalName}
              nationality={owner.app.about.nationality}
              kind={owner.app.identity.kind}
              side={owner.app.identity.kind === "Passport" ? "Photo page" : "Front"}
              missing={owner.app.identity.kind === "Passport" ? !owner.app.identity.passport : !owner.app.identity.front}
              onReveal={(reason) => {
                flow.log(owner.id, me, `Viewed the ID. Reason: ${reason.toLowerCase()}`);
                record(`Viewed ${owner.name}’s ID. Reason: ${reason.toLowerCase()}`);
              }}
            />
          </Card>
          <Card className="span-6" title="Documents on file">
            <ul className="doc-list">
              <li>
                <Icon name="document" size={18} />
                <span className="doc-main"><strong>Management agreement</strong><small>Signed by {owner.app.agreement.name || "—"}</small></span>
                <Chip tone={owner.app.agreement.agreed ? "success" : "warning"} icon={owner.app.agreement.agreed ? "check" : "alert"}>{owner.app.agreement.agreed ? "Signed" : "Missing"}</Chip>
              </li>
              {owner.app.about.type === "Company" && (
                <li>
                  <Icon name="document" size={18} />
                  <span className="doc-main"><strong>Trade licence</strong><small>{owner.app.about.licence || "Missing"}</small></span>
                </li>
              )}
              {listings.filter(({ status }) => status !== "Draft").map((one) => {
                const days = permitDays(one.content);
                return (
                  <li key={one.id}>
                    <Icon name="shield" size={18} />
                    <span className="doc-main"><strong>Permit {one.content.permitNumber || "—"}</strong><small>{one.content.title} · title deed {one.content.deedFile ? "on file" : "missing"}</small></span>
                    <Chip tone={days === null ? "warning" : days < 0 ? "error" : days < 60 ? "warning" : "success"} icon={days !== null && days >= 60 ? "check" : "alert"}>
                      {days === null ? "No permit" : days < 0 ? "Expired" : `${plural(days, "day")} left`}
                    </Chip>
                  </li>
                );
              })}
            </ul>
          </Card>
        </div>
      )}
      {current[0] === "messages" && (
        <div className="hq-grid">
          <Card className="span-8" title={`Messages with ${owner.name}`}>
            <Thread ownerId={owner.id} side="team" author={me} readOnly={!may("owners.message")} />
          </Card>
          <div className="span-4 hq-stack">
            <Card title="Their homes">
              <HomeRows listings={listings} />
            </Card>
            <Card title="Next stays">
              <StayRows stays={nextStays(bookings, units, 3)} empty="Nobody is booked to arrive yet." />
            </Card>
          </div>
        </div>
      )}
      {current[0] === "activity" && (
        <Card title="Audit log" className="is-log">
          <ActivityList ownerId={owner.id} limit={50} />
        </Card>
      )}
      {suspending && <SuspendDialog owner={owner} onClose={() => setSuspending(false)} />}
      {closing && (
        <Confirm
          title={`Close ${owner.name}’s account?`}
          action="Close account"
          panel="trash"
          danger
          onClose={() => setClosing(false)}
          onConfirm={() => {
            const undo = flow.closeAccount(owner.id, me);
            record(`Closed the owner account of ${owner.name}`);
            showToast({ message: `${owner.name}’s account is closed`, action: { label: "Undo", run: undo } });
            setClosing(false);
          }}
        >
          <p>
            This ends the agreement. {kept.length > 0 && `${plural(kept.length, "home")} ${kept.length === 1 ? "comes" : "come"} off sale. `}
            Booked guests keep their stays, and statements and documents are kept.
          </p>
        </Confirm>
      )}
    </Split>
  );
}
function ActivityList({ ownerId, limit }: { ownerId: string; limit: number }) {
  const { flow: state } = useHq();
  const list = state.activity.filter((one) => one.ownerId === ownerId).slice(0, limit);
  if (!list.length) return <p className="hq-empty">No activity yet.</p>;
  return (
    <ul className="activity-list">
      {list.map((one) => (
        <li key={one.id}>
          <strong>{one.who}</strong> {one.what}
          <small>{one.when}</small>
        </li>
      ))}
    </ul>
  );
}

/* ───────────── All properties, every owner ───────────── */
const propertyViews = ["All", "Live", "To review", "Changes requested", "Paused", "Blocked", "Drafts", "Archived"] as const;
type PropertyView = (typeof propertyViews)[number];
const inPropertyView = (state: ReturnType<typeof useHq>["flow"]): Record<PropertyView, (one: Listing) => boolean> => ({
  All: (one) => one.status !== "Archived",
  Live: (one) => one.status === "Live",
  "To review": (one) => toReview(state).includes(one),
  "Changes requested": (one) => one.status === "Changes requested" || one.pending?.state === "Changes requested",
  Paused: (one) => one.status === "Paused",
  Blocked: (one) => one.status === "Blocked",
  Drafts: (one) => one.status === "Draft",
  // Homes that were removed. Each can be put back from its panel.
  Archived: (one) => one.status === "Archived",
});
export const listingLink = (one: Listing, state: ReturnType<typeof useHq>["flow"]) =>
  one.unitId && !toReview(state).includes(one) && one.status !== "Changes requested" && !one.pending ? `/hq/properties/${one.unitId}` : `/hq/properties/l/${one.id}`;

function ListingGrid({ listings, onAdd }: { listings: Listing[]; onAdd?: () => void }) {
  const { flow: state, bookings, opens } = useHq();
  return (
    <ul className="unit-cards listing-cards">
      {listings.map((one) => {
        const owner = accountById(state, one.ownerId);
        const occupancy = one.unitId ? performance(bookings, monthStart(0), 1, (stay) => stay.unit === one.unitId, 1).occupancy : 0;
        const days = permitDays(one.content);
        return (
          <li key={one.id}>
            <button type="button" disabled={!opens("properties")} onClick={() => navigate(listingLink(one, state))}>
              <span className="unit-photo">
                {one.content.photos[0] ? <img src={photoSrc(one.content.photos[0].src)} alt="" /> : <span className="unit-photo-empty" />}
                <span className="unit-photo-text">
                  <strong>{one.unitId ? unitById(one.unitId).code : one.content.unitNumber ? `Unit ${one.content.unitNumber}` : "New"}</strong>
                  <span>
                    {one.content.title || "Untitled"} · {one.content.building || "—"}
                  </span>
                </span>
                <span className="chips">
                  <ListingPill status={one.status} pending={one.pending?.state} />
                </span>
              </span>
              <dl>
                <div>
                  <dt>Occupancy</dt>
                  <dd>{one.unitId ? percent(occupancy) : "—"}</dd>
                </div>
                <div>
                  <dt>Nightly</dt>
                  <dd>{one.content.base ? aed(one.content.base) : "—"}</dd>
                </div>
                <div>
                  <dt>Permit</dt>
                  <dd className={days === null || days < 30 ? "tone-error" : days < 60 ? "tone-warning" : ""}>
                    {days === null ? "Missing" : days < 0 ? "Expired" : days < 60 ? `${days} days` : "Valid"}
                  </dd>
                </div>
              </dl>
              {owner && (
                <span className="unit-owner">
                  <Avatar name={owner.name} size={22} />
                  Owner: {owner.name}
                </span>
              )}
            </button>
          </li>
        );
      })}
      {onAdd && (
        <li className="is-new">
          <button type="button" onClick={onAdd}>
            <Icon name="plus" size={22} />
            <strong>Add property</strong>
            <span>Start a listing for this owner.</span>
          </button>
        </li>
      )}
    </ul>
  );
}

/** Starts a home for an owner. The listing is filled in on their side, step by step. */
function useStartListing() {
  const { me, showToast } = useHq();
  return (owner: OwnerAccount) => {
    const draft = flow.createListing(owner.id, me);
    showToast({ message: `Draft started for ${owner.name}. Fill it in from their portal.` });
    navigate(`/owner/properties/${draft}/edit/basics?as=${owner.id}&edit=1`);
  };
}
function AddProperty({ onClose }: { onClose: () => void }) {
  const { flow: state } = useHq();
  const start = useStartListing();
  const owners = state.accounts.filter(({ status }) => status === "Approved");
  const [id, setId] = useState("");
  const chosen = owners.find((one) => one.id === id);
  return (
    <FormPanel title="Add property" sub="First, whose home is it?" submit="Start the listing" disabled={!chosen} onClose={onClose} onSubmit={() => chosen && start(chosen)}>
      <fieldset className="owner-choice">
        <legend className="sr-only">Owner</legend>
        {owners.map((one) => (
          <label key={one.id} className={`choice ${one.id === id ? "is-on" : ""}`}>
            <input type="radio" name="property-owner" checked={one.id === id} onChange={() => setId(one.id)} />
            <Avatar name={one.name} size={32} />
            <span className="cell-two">
              <span>{one.name}</span>
              <span>
                {plural(listingsOf(state, one.id).filter(({ status }) => status !== "Archived").length, "home")} · {one.mode}
              </span>
            </span>
          </label>
        ))}
      </fieldset>
      <p className="card-note">Next come nine short steps: the basics, photos, price, permit and so on. The owner sees the draft too.</p>
    </FormPanel>
  );
}

export function AllProperties() {
  const { flow: state, bookings, may } = useHq();
  const asked = new URLSearchParams(window.location.search).get("view");
  const [view, setView] = useState<PropertyView>(asked === "review" ? "To review" : "All");
  const [layout, setLayout] = useState<"grid" | "list">("grid");
  /** One owner’s homes, every owner under their own heading, or simply all of them. */
  const [owner, setOwner] = useState<"" | "each" | OwnerAccount["id"]>("");
  const [term, setTerm] = useState("");
  // The create menu opens the form with ?new=1.
  const [adding, setAdding] = useQuery("new");
  const tests = inPropertyView(state);
  const nameOf = (one: Listing) => accountById(state, one.ownerId)?.name ?? "";
  const wanted = term.trim().toLowerCase();
  const rows = state.listings
    .filter(tests[view])
    .filter((one) => !owner || owner === "each" || one.ownerId === owner)
    .filter((one) =>
      [one.content.title, one.content.building, one.content.unitNumber, one.unitId && unitById(one.unitId).code, nameOf(one)].join(" ").toLowerCase().includes(wanted),
    );
  const count = (one: PropertyView) => state.listings.filter(tests[one]).length;
  const owners = state.accounts.filter((one) => state.listings.some((listing) => listing.ownerId === one.id));
  const groups = owner === "each"
    ? owners.filter((one) => rows.some(({ ownerId }) => ownerId === one.id)).map((one) => [one.name, rows.filter(({ ownerId }) => ownerId === one.id)] as const)
    : ([["", rows]] as const);
  return (
    <div className="hq-stack">
      <PageActions>
        <label className="search-box view-search">
          <span className="sr-only">Find a home by name, building, unit or owner</span>
          <Icon name="search" size={15} />
          <input type="search" placeholder="Find a home" value={term} onChange={(event) => setTerm(event.target.value)} />
        </label>
        {may("properties.add") && (
          <Button onClick={() => setAdding("1")}>
            <Icon name="plus" size={16} />
            Add property
          </Button>
        )}
      </PageActions>
      <div className="view-row is-line">
        {/* A status nobody has right now would only be in the way. */}
        <Tabs
          label="Listing status"
          tabs={propertyViews.filter((one) => one === "All" || one === view || count(one) > 0)}
          value={view}
          onChange={setView}
          counts={Object.fromEntries(propertyViews.map((one) => [one, count(one)]))}
        />
        <div className="view-tools">
          <Menu
            className="owner-menu"
            triggerClass={`filter-toggle ${owner ? "is-active" : ""}`}
            label={`Owner: ${owner === "each" ? "sorted by owner" : accountById(state, owner)?.name ?? "all owners"}. Change`}
            options={[
              { label: "All owners", meta: owner ? "" : "✓", onSelect: () => setOwner("") },
              { label: "Sort by owner", meta: owner === "each" ? "✓" : "", onSelect: () => setOwner("each") },
              ...owners.map((one) => ({ label: one.name, meta: owner === one.id ? "✓" : "", onSelect: () => setOwner(one.id) })),
            ]}
          >
            <span>{owner === "each" ? "By owner" : accountById(state, owner)?.name ?? "All owners"}</span>
            <Icon name="chevron" size={12} />
          </Menu>
          <div className="hq-tabs is-icons" role="group" aria-label="Layout">
            {(["grid", "list"] as const).map((one) => (
              <button key={one} type="button" aria-pressed={layout === one} aria-label={one === "grid" ? "Pictures" : "List"} title={one === "grid" ? "Pictures" : "List"} onClick={() => setLayout(one)}>
                <Icon name={one} size={16} />
              </button>
            ))}
          </div>
        </div>
      </div>
      {view === "To review" && (
        <p className="inline-note tone-info">
          <Icon name="info" size={16} />
          New listings and important edits to live ones. The live version stays on sale until you approve an edit.
        </p>
      )}
      {!rows.length && <Empty title={wanted ? `No home matches “${term.trim()}”.` : "No listings here."} />}
      {groups.map(([name, list]) => (
        <section key={name || "all"} className="listing-group" aria-label={name || "Listings"}>
          {name && (
            <h2 className="group-title">
              <Avatar name={name} size={24} />
              {name} <small>{plural(list.length, "listing")}</small>
            </h2>
          )}
          {layout === "grid" ? (
            <ListingGrid listings={[...list]} />
          ) : (
            <DataTable<Listing>
              caption="Listings"
              rows={[...list]}
              id={(one) => one.id}
              onOpen={(one) => navigate(listingLink(one, state))}
              openLabel={(one) => one.content.title}
              columns={[
                { key: "title", label: "Listing", cell: (one) => <span className="cell-two"><span>{one.content.title || "Untitled"}</span><span>{one.unitId ? unitById(one.unitId).code : one.content.building}</span></span>, sort: (one) => one.content.title },
                { key: "owner", label: "Owner", cell: (one) => <span className="with-avatar"><Avatar name={accountById(state, one.ownerId)?.name ?? "?"} size={24} />{accountById(state, one.ownerId)?.name}</span>, sort: (one) => accountById(state, one.ownerId)?.name ?? "" },
                { key: "status", label: "Status", cell: (one) => <ListingPill status={one.status} pending={one.pending?.state} />, sort: (one) => one.status },
                { key: "rate", label: "Nightly", end: true, cell: (one) => (one.content.base ? aed(one.content.base) : "—"), sort: (one) => one.content.base },
                {
                  key: "permit",
                  label: "Permit",
                  cell: (one) => {
                    const days = permitDays(one.content);
                    return <Chip tone={days === null ? "warning" : days < 0 ? "error" : days < 60 ? "warning" : "success"} icon={days !== null && days >= 60 ? "check" : "alert"}>{days === null ? "Missing" : days < 0 ? "Expired" : days < 60 ? `${days} days` : "Valid"}</Chip>;
                  },
                },
                { key: "next", label: "Next arrival", cell: (one) => { const next = one.unitId ? bookings.filter((stay) => stay.unit === one.unitId && isSale(stay) && stay.state === "active" && stay.start >= 0).sort((a, b) => a.start - b.start)[0] : undefined; return next ? shortDay(next.start) : "—"; } },
              ]}
            />
          )}
        </section>
      ))}
      {adding && may("properties.add") && <AddProperty onClose={() => setAdding("")} />}
    </div>
  );
}

/* ───────────── One listing: review, diff, comments, decision ───────────── */
const fieldLabel = (key: keyof ListingContent) =>
  ({ title: "Title", description: "Description", highlights: "Highlights", photos: "Photos", building: "Building", address: "Address", unitNumber: "Unit number", floor: "Floor", guests: "Max guests", beds: "Beds", bathrooms: "Bathrooms", type: "Type", size: "Size", permitNumber: "Permit number", permitExpiry: "Permit expiry", permitFile: "Permit file" } as Partial<Record<keyof ListingContent, string>>)[key] ?? key;
const show = (key: keyof ListingContent, value: unknown) =>
  key === "beds"
    ? (value as ListingContent["beds"]).map(({ count, kind }) => `${count} ${kind.toLowerCase()}`).join(" + ")
    : key === "highlights"
      ? (value as string[]).filter(Boolean).join(" · ")
      : String(value || "—");

export function ListingReview({ id }: { id: string }) {
  const hq = useHq();
  const { flow: state, me, may, opens, showToast, record } = hq;
  const can = may("properties.approve");
  const listing = listingById(state, id);
  const [device, setDevice] = useState<"Desktop" | "Mobile">("Desktop");
  const [field, setField] = useState("Photo 1");
  const [comment, setComment] = useState("");
  const [manual, setManual] = useState<Record<string, boolean>>({});
  const [rejecting, setRejecting] = useState(false);
  const [blocking, setBlocking] = useState(false);
  const [reason, setReason] = useState("");
  const roomy = useRoomy();
  useEffect(() => {
    if (listing && can) flow.startListingReview(id, me);
  }, [id]);
  if (!listing) return <Empty title="There’s no listing with that number." />;
  const owner = accountById(state, listing.ownerId);
  const content = listing.pending?.content ?? listing.content;
  const reviewing = toReview(state).includes(listing);
  const gaps = listingGaps(content, owner?.mode);
  const days = permitDays(content);
  const ratio = content.base / jvcAverage;
  const knownBuilding = content.building && content.building !== "Other";
  const autos: [boolean, boolean, string][] = [
    [content.photos.length >= 8, false, `Photos: ${content.photos.length} (8 or more)`],
    [content.photos.every(({ alt }) => alt.trim()), false, content.photos.every(({ alt }) => alt.trim()) ? "Alt text on every photo" : `${content.photos.filter(({ alt }) => !alt.trim()).length} photos without alt text`],
    [!content.photos.some(({ hint }) => hint), true, content.photos.some(({ hint }) => hint) ? `Quality: ${content.photos.map(({ hint }, index) => (hint ? `photo ${index + 1} ${hint.toLowerCase()}` : "")).filter(Boolean).join(", ")}` : "No photo quality warnings"],
    [days !== null && days > 0, false, days === null ? "No DET permit" : days < 0 ? "DET permit expired" : `DET permit valid until ${new Date(`${content.permitExpiry}T00:00`).toLocaleDateString("en-GB", { month: "short", year: "numeric" })}`],
    [!!content.deedFile, false, content.deedFile ? "Title deed or tenancy + NOC uploaded" : "Title deed missing"],
    [!!knownBuilding, true, knownBuilding ? `Address in a known building (${content.building})` : "Address isn’t one of our buildings: check it"],
    [!content.base || (ratio < 1.6 && ratio > 0.6), true, !content.base ? "Price set by The Nest" : ratio >= 1.6 ? `AED ${content.base} is ${ratio.toFixed(1).replace(".0", "")}× the JVC average` : ratio <= 0.6 ? `AED ${content.base} is well below the JVC average` : `Price within the usual range (JVC average AED ${jvcAverage})`],
  ];
  const manuals = ["Photos match the description", "Title and description are clear and honest", "House rules meet building rules", "Permit details match the uploaded document"];
  const changes = listing.pending ? changedGroups(listing.content, listing.pending.content) : [];
  const fields = [...content.photos.map((_, index) => `Photo ${index + 1}`), "Title", "Description", "Highlights", "Price", "Amenities", "House rules", "Permit", "Address"];
  const blockers = autos.filter(([ok, warn]) => !ok && !warn).length;
  // Beside the home when there is room, so it is always in reach. Otherwise after the checks.
  const decision = (
    <Card title="Decision">
      {reviewing && can ? (
        <div className="decision-bar">
          <Button
            disabled={blockers > 0}
            title={blockers ? "Fix the failed checks first" : undefined}
            onClick={() => {
              flow.publish(id, me);
              record(`Published ${content.title}`);
              showToast({ message: listing.pending ? `Edits to ${content.title} are live` : `${content.title} is live on the website`, action: { label: "View", run: () => navigate(`/listing/${id}`) } });
            }}
          >
            <Icon name="check" size={16} />
            Approve and publish
          </Button>
          <Button
            variant="secondary"
            disabled={!listing.comments.length}
            title={listing.comments.length ? undefined : "Add at least one comment"}
            onClick={() => {
              flow.requestChanges(id, me);
              showToast({ message: `Changes requested. ${owner?.name ?? "The owner"} has your comments.` });
            }}
          >
            Request changes
          </Button>
          <Button variant="danger" onClick={() => setRejecting(true)}>Reject…</Button>
          {blockers > 0 && <small>{plural(blockers, "check")} must pass before publishing.</small>}
        </div>
      ) : (
        <div className="hq-stack">
          <p className="card-note">
            {reviewing ? "Waiting for someone who can publish listings. Your role can’t." : listing.status === "Live" ? "Live and on sale." : listing.status === "Changes requested" ? "Waiting for the owner to make the changes." : listing.status === "Draft" ? "Nothing to decide until the owner submits it." : listing.reason ?? listing.status}
          </p>
          {may("properties.block") && (listing.status === "Live" || listing.status === "Paused") && (
            <Button variant="danger" onClick={() => setBlocking(true)}>Block listing…</Button>
          )}
          {may("properties.block") && listing.status === "Blocked" && (
            <Button onClick={() => (flow.setListingStatus(id, me, "Live"), showToast({ message: `${content.title} is back on sale` }))} disabled={days !== null && days < 0}>
              Unblock
            </Button>
          )}
          {listing.status === "Live" && (
            <Button variant="secondary" onClick={() => navigate(listing.unitId ? `/stays` : `/listing/${id}`)}>
              <Icon name="globe" size={16} />
              View on the website
            </Button>
          )}
          {listing.unitId && (
            <Button variant="secondary" onClick={() => navigate(`/hq/properties/${listing.unitId}`)}>Open the unit</Button>
          )}
          <RemoveHome listing={listing} />
        </div>
      )}
    </Card>
  );
  return (
    <Split
      side={
        <>
          <div className="detail-head review-head">
            {content.photos[0] && <img className="review-thumb" src={photoSrc(content.photos[0].src)} alt="" />}
            <div>
              <h2>{content.title || "Untitled listing"}</h2>
              <p className="chips">
                <ListingPill status={listing.status} pending={listing.pending?.state} />
                {owner && (
                  <button type="button" className="hq-link" disabled={!opens("owners")} onClick={() => navigate(`/hq/owners/${owner.id}`)}>
                    {owner.name} · {owner.mode}
                  </button>
                )}
              </p>
            </div>
          </div>
          {roomy && decision}
        </>
      }
    >
      {listing.status === "Draft" && (
        <p className="inline-note tone-info">
          <Icon name="edit" size={16} />
          The owner is still filling this in: {9 - wizardDone(gaps)} steps left.
        </p>
      )}
      <div className="hq-grid review-split">
        <section className="span-7 hq-stack review-preview" aria-label="Website preview">
          <div className="toolbar">
            <strong>Website preview</strong>
            <Tabs label="Preview size" tabs={["Desktop", "Mobile"] as const} value={device} onChange={setDevice} />
          </div>
          <div className={`preview-frame is-${device.toLowerCase()}`}>
            <ListingPreview content={content} device={device === "Desktop" ? "desktop" : "mobile"} />
          </div>
          <Card title={`All photos (${content.photos.length})`}>
            <ol className="review-photos">
              {content.photos.map((one, index) => (
                <li key={one.id}>
                  <img src={photoSrc(one.src)} alt={one.alt || `Photo ${index + 1}, no description`} />
                  <span>
                    {index + 1}
                    {one.hint && <b> · {one.hint}</b>}
                  </span>
                  {!one.alt.trim() && <small className="tone-error">No alt text</small>}
                </li>
              ))}
            </ol>
          </Card>
          {listing.pending && (
            <Card title={<>What changed <Chip tone="info" icon="edit">{changes.join(", ")}</Chip></>}>
              <div className="diff">
                {Object.entries(importantFields)
                  .filter(([group]) => changes.includes(group))
                  .flatMap(([, keys]) => keys)
                  .filter((key) => JSON.stringify(listing.content[key]) !== JSON.stringify(listing.pending!.content[key]))
                  .map((key) =>
                    key === "photos" ? (
                      <div key={key} className="diff-row is-photos">
                        <p className="diff-label">Photos</p>
                        <div>
                          <p className="diff-side">Live now ({listing.content.photos.length})</p>
                          <div className="diff-photos">{listing.content.photos.slice(0, 6).map((one) => <img key={one.id} src={photoSrc(one.src)} alt="" />)}</div>
                        </div>
                        <div>
                          <p className="diff-side">Proposed ({listing.pending!.content.photos.length})</p>
                          <div className="diff-photos">
                            {listing.pending!.content.photos.slice(0, 6).map((one) => (
                              <img key={one.id} src={photoSrc(one.src)} alt="" className={listing.content.photos.some(({ id }) => id === one.id) ? "" : "is-new"} />
                            ))}
                          </div>
                        </div>
                      </div>
                    ) : (
                      <div key={key} className="diff-row">
                        <p className="diff-label">{fieldLabel(key)}</p>
                        <del>{show(key, listing.content[key])}</del>
                        <ins>{show(key, listing.pending!.content[key])}</ins>
                      </div>
                    ),
                  )}
              </div>
              <p className="card-note">New photos are outlined. Guests keep seeing the live version until you approve.</p>
            </Card>
          )}
        </section>
        <aside className="span-5 review-panel">
          <Card title="Automatic checks">
            <ul className="check-list">
              {autos.map(([ok, warn, text]) => (
                <CheckLine key={text} ok={ok} warn={warn}>
                  {text}
                </CheckLine>
              ))}
            </ul>
          </Card>
          {reviewing && (
            <Card title="Manual checks">
              <ul className="tick-list">
                {manuals.map((label) => (
                  <li key={label}>
                    <label className="check-field">
                      <input type="checkbox" disabled={!can} checked={!!manual[label]} onChange={(event) => setManual({ ...manual, [label]: event.target.checked })} />
                      {label}
                    </label>
                  </li>
                ))}
              </ul>
            </Card>
          )}
          {(reviewing || listing.status === "Changes requested") && (
            <Card title={<>Comments for the owner <span className="count">{listing.comments.length}</span></>}>
              {listing.comments.length > 0 && (
                <ul className="comment-list">
                  {listing.comments.map((one) => (
                    <li key={one.id}>
                      <strong>{one.field}</strong>
                      <p>{one.text}</p>
                      {can && reviewing && <IconButton icon="close" label={`Remove the comment on ${one.field}`} onClick={() => flow.removeComment(id, one.id)} />}
                    </li>
                  ))}
                </ul>
              )}
              {can && reviewing && (
                <form
                  className="comment-form"
                  onSubmit={(event) => {
                    event.preventDefault();
                    if (!comment.trim()) return;
                    flow.addComment(id, field, comment.trim());
                    setComment("");
                  }}
                >
                  <Choose label="About" value={field} options={fields} onChange={setField} />
                  <Input label="Comment" hint="Specific and kind: say what to change and how.">
                    {(fieldId) => (
                      <textarea
                        id={fieldId}
                        rows={2}
                        value={comment}
                        placeholder={/Photo/.test(field) ? `${field} is too dark. Please replace it with a daylight photo of the bedroom.` : ""}
                        onChange={(event) => setComment(event.target.value)}
                      />
                    )}
                  </Input>
                  <Button type="submit" variant="secondary" disabled={!comment.trim()}>Add comment</Button>
                </form>
              )}
              {listing.status === "Changes requested" && <p className="card-note">Sent to the owner. They see each comment on the right step.</p>}
            </Card>
          )}
          {!roomy && decision}
        </aside>
      </div>
      {rejecting && (
        <FormPanel
          title={listing.pending ? "Reject these edits?" : "Reject this listing?"}
          icon="close"
          sub={content.title}
          submit="Reject"
          cancel="Go back"
          danger
          disabled={!reason.trim()}
          onClose={() => setRejecting(false)}
          onSubmit={() => {
            flow.rejectListing(id, me, reason.trim());
            setRejecting(false);
            showToast({ message: "Rejected. The owner has the reason." });
          }}
        >
          <p>{listing.pending ? "The live version stays as it is." : "The listing is archived. The owner can start a new one."}</p>
          <Input label="Reason (the owner sees this)">{(fieldId) => <textarea id={fieldId} rows={3} value={reason} onChange={(event) => setReason(event.target.value)} />}</Input>
        </FormPanel>
      )}
      {blocking && (
        <FormPanel
          title="Block this listing?"
          icon="lock"
          sub={content.title}
          submit="Block listing"
          cancel="Go back"
          danger
          disabled={!reason.trim()}
          onClose={() => setBlocking(false)}
          onSubmit={() => {
            flow.setListingStatus(id, me, "Blocked", reason.trim());
            setBlocking(false);
          }}
        >
          <p>It comes off sale on every channel. Booked guests keep their stays.</p>
          <Input label="Reason (the owner sees this)">{(fieldId) => <textarea id={fieldId} rows={3} value={reason} onChange={(event) => setReason(event.target.value)} />}</Input>
        </FormPanel>
      )}
    </Split>
  );
}
const wizardDone = (gaps: ReturnType<typeof listingGaps>) => Object.entries(gaps).filter(([key, list]) => key !== "review" && !list.length).length;

/** The owner card in the booking inspector. */
export function BookingOwnerCard({ unit }: { unit: string }) {
  const { flow: state } = useHq();
  const listing = state.listings.find((one) => one.unitId === unit);
  const owner = listing && accountById(state, listing.ownerId);
  if (!owner) return null;
  return (
    <div className="owner-card-mini">
      <Avatar name={owner.name} size={32} />
      <span>
        <strong>{owner.name}</strong>
        <small>
          Owner · {owner.mode}
        </small>
      </span>
      <button type="button" className="hq-link" onClick={() => navigate(`/hq/owners/${owner.id}`)}>
        Open owner
      </button>
    </div>
  );
}

/** Owner totals for the dashboard. */
export function OwnersCard() {
  const { flow: state } = useHq();
  const people = state.accounts.filter((one) => one.submitted);
  const approved = people.filter((one) => one.approvedOn !== undefined && one.appliedOn !== undefined);
  const average = approved.length ? approved.reduce((sum, one) => sum + (one.approvedOn! - one.appliedOn!), 0) / approved.length : 0;
  return (
    <Card className="span-4" title="Owners" action={<button type="button" className="hq-link" onClick={() => navigate("/hq/owners")}>All owners</button>}>
      <dl className="owners-stats">
        <div>
          <dt>Active owners</dt>
          <dd>{people.filter((one) => one.status === "Approved").length}</dd>
        </div>
        <div>
          <dt>New this month</dt>
          <dd>{people.filter((one) => one.approvedOn !== undefined && one.approvedOn > -17).length}</dd>
        </div>
        <div>
          <dt>Applications pending</dt>
          <dd>{people.filter(isPendingApp).length}</dd>
        </div>
        <div>
          <dt>Average time to approve</dt>
          <dd>{average ? `${average.toFixed(1)} days` : "—"}</dd>
        </div>
      </dl>
    </Card>
  );
}
