import { useEffect, useRef, type ReactNode } from "react";
import { may } from "../hq/access";
import { HqToast } from "../hq/Hq";
import { accountById, flow, useFlow, type OwnerAccount } from "../hq/flow";
import { HqProvider, useHq } from "../hq/store";
import { Drawer, usePageUnder } from "../hq/ui";
import { Button, Icon } from "../nest";
import { navigate } from "../router";
import { ApplicationWizard, StatusHome } from "./Apply";
import { leaveViewAs, OwnerProvider, useOwnerValue } from "./context";
import Home from "./Home";
import { ManageProperty } from "./Manage";
import { OwnerSettings } from "./OwnerSettings";
import {
  Documents,
  Earnings,
  Messages,
  OwnerBookings,
  OwnerCalendar,
  Properties,
  Submitted,
} from "./Screens";
import { isOpen, OwnerShell } from "./Shell";
import SignUp from "./SignUp";
import { ListingWizard, NewListing } from "./Wizard";
import "../hq/hq.css";
import "../hq/hq2026.css";
import "../hq/hq-responsive.css";
import "../hq/flow.css";
import "../hq/glass.css";
import "./owner.css";
import "./home.css";
import "./screens.css";

/** The owner portal: Nest HQ’s shell and parts, with the owner’s own menu, fields and data. */
export default function OwnerApp({ path }: { path: string }) {
  return (
    <HqProvider portal>
      <Portal path={path} />
    </HqProvider>
  );
}

function Portal({ path }: { path: string }) {
  const state = useFlow();
  const { role, me: staff } = useHq();
  const [first = ""] = path.split("/").slice(2);
  // "View as owner" from HQ: read-only and logged. It lasts for this tab only.
  // With edit=1 (from "Add property for this owner") HQ can fill in a listing for them.
  const query = new URLSearchParams(window.location.search);
  const asked = query.get("as");
  if (asked) {
    sessionStorage.setItem("nest-view-as", asked);
    if (query.get("edit") === "1") sessionStorage.setItem("nest-view-as-mode", "edit");
    else sessionStorage.removeItem("nest-view-as-mode");
  }
  const edits = sessionStorage.getItem("nest-view-as-mode") === "edit";
  // Both need the permission in HQ, also when someone comes in with the link.
  const viewAs = may(role, edits ? "properties.add" : "owners.as") ? sessionStorage.getItem("nest-view-as") : null;
  const editing = !!viewAs && edits;
  const me = accountById(state, viewAs ?? state.session ?? "");
  const logged = useRef(false);
  useEffect(() => {
    if (viewAs && me && !logged.current) {
      logged.current = true;
      flow.log(me.id, staff, editing ? "Opened the owner’s portal to add a property for them" : "Opened “View as owner” (read-only)");
    }
  }, [viewAs, me?.id]);
  if (first === "sign-up") return <SignUp />;
  if (!me) return <SignedOut />;
  return <Signed me={me} path={path} viewer={viewAs ? staff : ""} editing={editing} />;
}

function SignedOut() {
  useEffect(() => {
    navigate("/owner-login", { replace: true });
  }, []);
  return null;
}

function Signed({
  me,
  path: address,
  viewer,
  editing,
}: {
  me: OwnerAccount;
  path: string;
  viewer: string;
  editing: boolean;
}) {
  const state = useFlow();
  const value = useOwnerValue(state, me, viewer, editing);
  // The same theme and row density as Nest HQ: one product for owners and the team.
  const { theme, density } = useHq();
  const approved = isOpen(me);
  const [asked = "", ...rest] = address.split("/").slice(2);
  const settings = asked === "settings" || asked === "account";
  // One property, adding one and settings open in the side panel, over the page they came from.
  const panel = settings || (approved && asked === "properties" && !!rest[0]);
  const { path, close } = usePageUnder(address, panel, settings ? "/owner" : "/owner/properties");
  const [first = ""] = path.split("/").slice(2);
  // The application is a full page without the menu: there is nothing else to open until it's sent.
  const applying = !approved && first === "apply" && !panel;
  const screens: Record<string, [string, () => ReactNode]> = approved
    ? {
        "": ["Home", () => <Home />],
        calendar: ["Calendar", () => <OwnerCalendar />],
        bookings: ["Bookings", () => <OwnerBookings />],
        properties: ["Properties", () => <Properties />],
        earnings: ["Earnings & payouts", () => <Earnings />],
        documents: ["Documents", () => <Documents />],
        messages: ["Messages", () => <Messages />],
      }
    : {
        "": ["Your application", () => <StatusHome />],
        messages: ["Messages", () => <Messages />],
      };
  const [label, view] = screens[first] ?? screens[""];
  const panelView = () => {
    if (settings) return <OwnerSettings section={rest[0]} onClose={close} />;
    const [id, tab, step] = rest;
    if (id === "new") return <NewListing onClose={close} />;
    if (tab === "edit") return <ListingWizard key={id} id={id} step={step} onClose={close} />;
    const sent = tab === "submitted";
    return (
      <Drawer
        key={sent ? "sent" : "property"}
        title={sent ? "Add a property" : "Property"}
        icon="building"
        sub={sent ? undefined : "Calendar, rates, listing and documents."}
        page={!sent}
        at={address}
        onClose={close}
      >
        {sent ? <Submitted id={id} onClose={close} /> : <ManageProperty key={id} id={id} tab={tab ?? ""} />}
      </Drawer>
    );
  };
  return (
    <OwnerProvider value={value}>
      <div className="hq owner-root" data-theme={theme} data-density={density}>
        {viewer && <ViewAsBanner me={me} viewer={viewer} editing={editing} />}
        {applying ? (
          <ApplicationWizard step={rest[0]} />
        ) : (
          <OwnerShell current={first in screens ? first : ""} crumbs={[{ label }]}>
            {view()}
          </OwnerShell>
        )}
        {panel && panelView()}
        <HqToast />
      </div>
    </OwnerProvider>
  );
}

function ViewAsBanner({ me, viewer, editing }: { me: OwnerAccount; viewer: string; editing: boolean }) {
  // Names like “Sana Q.” bring their own full stop.
  const name = viewer.replace(/\.?$/, ".");
  return (
    <div className={editing ? "view-as is-editing" : "view-as"} role="region" aria-label="View as owner">
      <Icon name={editing ? "edit" : "eye"} size={16} />
      <p>
        {editing ? (
          <>
            You’re adding a property for <strong>{me.name}</strong> as {name} Your changes are saved to their
            account and logged.
          </>
        ) : (
          <>
            You’re viewing <strong>{me.name}</strong>’s portal as {name} Read-only, and this view is logged.
          </>
        )}
      </p>
      <Button
        variant="secondary"
        onClick={() => {
          leaveViewAs();
          navigate(`/hq/owners/${me.id}`);
        }}
      >
        Back to HQ
      </Button>
    </div>
  );
}
