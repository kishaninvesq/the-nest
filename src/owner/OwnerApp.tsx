import { useEffect, useRef, type ReactNode } from "react";
import { HqToast } from "../hq/Hq";
import { accountById, flow, useFlow, type OwnerAccount } from "../hq/flow";
import { HqProvider, useHq } from "../hq/store";
import { Button, Icon } from "../nest";
import { navigate } from "../router";
import { ApplicationWizard, StatusHome } from "./Apply";
import { leaveViewAs, OwnerProvider, useOwnerValue } from "./context";
import { ManageProperty } from "./Manage";
import { OwnerSettings, settingsSection } from "./OwnerSettings";
import {
  Documents,
  Earnings,
  Home,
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
import "./owner.css";

/** The owner portal: Nest HQ’s shell and parts, with the owner’s own menu, fields and data. */
export default function OwnerApp({ path }: { path: string }) {
  return (
    <HqProvider>
      <Portal path={path} />
    </HqProvider>
  );
}

function Portal({ path }: { path: string }) {
  const state = useFlow();
  const [first = "", ...rest] = path.split("/").slice(2);
  // "View as owner" from HQ: read-only and logged. It lasts for this tab only.
  // With edit=1 (from "Add property for this owner") HQ can fill in a listing for them.
  const query = new URLSearchParams(window.location.search);
  const asked = query.get("as");
  if (asked) {
    sessionStorage.setItem("nest-view-as", asked);
    if (query.get("edit") === "1") sessionStorage.setItem("nest-view-as-mode", "edit");
    else sessionStorage.removeItem("nest-view-as-mode");
  }
  const viewAs = sessionStorage.getItem("nest-view-as");
  const editing = !!viewAs && sessionStorage.getItem("nest-view-as-mode") === "edit";
  const me = accountById(state, viewAs ?? state.session ?? "");
  const logged = useRef(false);
  useEffect(() => {
    if (viewAs && me && !logged.current) {
      logged.current = true;
      flow.log(me.id, "Rohail A.", editing ? "Opened the owner’s portal to add a property for them" : "Opened “View as owner” (read-only)");
    }
  }, [viewAs, me?.id]);
  if (first === "sign-up") return <SignUp />;
  if (!me) return <SignedOut />;
  return <Signed me={me} first={first} rest={rest} viewer={viewAs ? "Rohail A." : ""} editing={editing} />;
}

function SignedOut() {
  useEffect(() => {
    navigate("/owner-login", { replace: true });
  }, []);
  return null;
}

function Signed({
  me,
  first,
  rest,
  viewer,
  editing,
}: {
  me: OwnerAccount;
  first: string;
  rest: string[];
  viewer: string;
  editing: boolean;
}) {
  const state = useFlow();
  const value = useOwnerValue(state, me, viewer, editing);
  // The same theme and row density as Nest HQ: one product for owners and the team.
  const { theme, density } = useHq();
  // Wizards are full pages without the menu, so the form and the preview have room.
  const wizard =
    first === "apply" ||
    (first === "properties" && (rest[0] === "new" || rest[1] === "edit" || rest[1] === "submitted"));
  const section = first === "account" ? "settings" : first;
  let page: ReactNode;
  let crumbs: { label: string; to?: string }[] = [];
  const settings = () => {
    const label = settingsSection(rest[0]);
    crumbs = [{ label: "Settings", to: "/owner/settings" }, ...(rest[0] && label ? [{ label }] : [])];
    return <OwnerSettings section={rest[0]} />;
  };
  if (!isOpen(me)) {
    if (first === "apply") page = <ApplicationWizard step={rest[0]} />;
    else if (first === "messages") [crumbs, page] = [[{ label: "Messages" }], <Messages />];
    else if (section === "settings") page = settings();
    else [crumbs, page] = [[{ label: "Your application" }], <StatusHome />];
  } else if (first === "properties") {
    const [id, tab, step] = rest;
    if (id === "new") page = <NewListing />;
    else if (id && tab === "edit") page = <ListingWizard key={id} id={id} step={step} />;
    else if (id && tab === "submitted") page = <Submitted id={id} />;
    else if (id) {
      const title = state.listings.find((one) => one.id === id)?.content.title || "Property";
      crumbs = [{ label: "Properties", to: "/owner/properties" }, { label: title }];
      page = <ManageProperty key={id} id={id} tab={tab ?? ""} />;
    } else [crumbs, page] = [[{ label: "Properties" }], <Properties />];
  } else if (section === "settings") page = settings();
  else {
    const screens: Record<string, [string, () => ReactNode]> = {
      "": ["Home", () => <Home />],
      calendar: ["Calendar", () => <OwnerCalendar />],
      bookings: ["Bookings", () => <OwnerBookings />],
      earnings: ["Earnings & payouts", () => <Earnings />],
      documents: ["Documents", () => <Documents />],
      messages: ["Messages", () => <Messages />],
    };
    const [label, view] = screens[first] ?? screens[""];
    [crumbs, page] = [[{ label }], view()];
  }
  return (
    <OwnerProvider value={value}>
      <div className="hq owner-root" data-theme={theme} data-density={density}>
        {viewer && <ViewAsBanner me={me} editing={editing} />}
        {wizard ? (
          page
        ) : (
          <OwnerShell current={section} crumbs={crumbs}>
            {page}
          </OwnerShell>
        )}
        <HqToast />
      </div>
    </OwnerProvider>
  );
}

function ViewAsBanner({ me, editing }: { me: OwnerAccount; editing: boolean }) {
  return (
    <div className={editing ? "view-as is-editing" : "view-as"} role="region" aria-label="View as owner">
      <Icon name={editing ? "edit" : "eye"} size={16} />
      <p>
        {editing ? (
          <>
            You’re adding a property for <strong>{me.name}</strong> as Rohail A. Your changes are saved to their
            account and logged.
          </>
        ) : (
          <>
            You’re viewing <strong>{me.name}</strong>’s portal as Rohail A. Read-only, and this view is logged.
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
