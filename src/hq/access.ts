import { useSyncExternalStore } from "react";
import type { IconName } from "../nest";
import { inputDay } from "./data";

/*
 * Who may do what in Nest HQ. A role opens screens, and every screen has its own actions. All
 * checks in the admin read from here, so a change shows at once and everywhere.
 *
 * Only super admins change roles and people. The screen is theirs alone, and the functions at the
 * end of this file refuse anyone else.
 */

/* ───────────── Screens, and what can be done on them ───────────── */
/** What can be done almost everywhere. These are the columns of a role’s table. */
export const columns = ["view", "add", "edit", "delete"] as const;
export type Column = (typeof columns)[number];
type ActInfo = { key: string; label: string; about: string };
/** With `as` it is the tick in that column. Without, it is something only its screen has. */
type ScreenAct = ActInfo & { as?: Exclude<Column, "view"> };
export type Area = {
  path: string;
  name: string;
  /** Its heading in the menu. In a role’s building, each heading is a floor. */
  group: string;
  icon: IconName;
  about: string;
  acts: readonly ScreenAct[];
};
const catalogue = [
  { path: "", name: "Dashboard", group: "Overview", icon: "home", about: "Arrivals, departures and what needs attention.", acts: [] },
  {
    path: "calendar",
    name: "Calendar",
    group: "Overview",
    icon: "calendar",
    about: "Every stay on one timeline.",
    acts: [
      { key: "calendar.block", as: "add", label: "Block dates", about: "Close nights, or keep them for the owner." },
      { key: "calendar.unblock", as: "delete", label: "Open blocked dates", about: "Take a block or an owner stay off again." },
    ],
  },
  {
    path: "bookings",
    name: "Bookings",
    group: "Overview",
    icon: "list",
    about: "Each stay with its guest, dates and price.",
    acts: [
      { key: "bookings.add", as: "add", label: "Add bookings", about: "Create a booking for a guest." },
      { key: "bookings.edit", as: "edit", label: "Change bookings", about: "Move dates or homes, and check guests in and out." },
      { key: "bookings.cancel", as: "delete", label: "Cancel bookings", about: "Cancel a stay and choose the refund." },
      { key: "bookings.pay", label: "Take payments", about: "Send payment links and mark stays as paid." },
      { key: "bookings.deposits", label: "Hold and release deposits", about: "On a booking and on the Payments screen." },
      { key: "bookings.capture", label: "Keep part of a deposit", about: "Charge a guest for damage." },
    ],
  },
  {
    path: "inbox",
    name: "Inbox",
    group: "Overview",
    icon: "inbox",
    about: "Conversations with guests.",
    acts: [{ key: "inbox.reply", label: "Message guests", about: "Reply, ask for IDs and send the check-in guide, here and from a booking." }],
  },
  { path: "guests", name: "Guests", group: "Guests & compliance", icon: "users", about: "Everyone who has stayed, and how often.", acts: [] },
  {
    path: "compliance",
    name: "Compliance (DET)",
    group: "Guests & compliance",
    icon: "shield",
    about: "Guest IDs, registrations and permits.",
    acts: [
      { key: "compliance.approve", label: "Approve guest IDs", about: "Accept an ID, or ask for a new one. Needs IDs and passports too." },
      { key: "compliance.register", label: "Register stays", about: "Submit stays to the building and follow up permits." },
    ],
  },
  {
    path: "reviews",
    name: "Reviews",
    group: "Guests & compliance",
    icon: "star",
    about: "What guests wrote about their stay.",
    acts: [
      { key: "reviews.reply", label: "Reply to reviews", about: "Everyone can read the reply." },
      { key: "reviews.publish", label: "Show on the website", about: "Choose which reviews visitors see." },
    ],
  },
  {
    path: "owners",
    name: "Owners",
    group: "Portfolio",
    icon: "users",
    about: "Owners, their homes and their payouts.",
    acts: [
      { key: "owners.invite", as: "add", label: "Invite owners", about: "Send a link, and add documents for them." },
      { key: "owners.manage", as: "edit", label: "Change owners", about: "Suspend, reinstate, and set who runs the home." },
      { key: "owners.close", as: "delete", label: "Close accounts", about: "End the agreement. Their records are kept." },
      { key: "owners.approve", label: "Decide on applications", about: "Approve, reject or ask for more." },
      { key: "owners.message", label: "Message owners", about: "Write in the owner’s conversation." },
      { key: "owners.as", label: "View as owner", about: "See their portal. Read-only, and logged." },
    ],
  },
  {
    path: "properties",
    name: "Properties",
    group: "Portfolio",
    icon: "building",
    about: "Homes, listings and their status.",
    acts: [
      { key: "properties.add", as: "add", label: "Add homes", about: "Start a listing for an owner." },
      { key: "properties.edit", as: "edit", label: "Edit homes", about: "Text, photos, amenities and check-in details." },
      { key: "properties.delete", as: "delete", label: "Remove homes", about: "Take a home off for good. Its records are kept." },
      { key: "properties.approve", label: "Publish listings", about: "Approve, reject or ask the owner for changes." },
      { key: "properties.block", label: "Block listings", about: "Take a home off sale, and put it back." },
    ],
  },
  {
    path: "rates",
    name: "Rates & availability",
    group: "Portfolio",
    icon: "tag",
    about: "Nightly prices and minimum stays.",
    acts: [
      { key: "rates.edit", as: "edit", label: "Change prices", about: "Set a price, a minimum stay or closed nights by hand." },
      { key: "rates.rules", label: "Switch price rules", about: "Season, weekend and last-minute rules." },
    ],
  },
  {
    path: "channels",
    name: "Channel manager",
    group: "Portfolio",
    icon: "link",
    about: "Airbnb, Booking.com and the website.",
    acts: [{ key: "channels.sync", label: "Sync and link", about: "Retry a failed sync and link rooms." }],
  },
  { path: "payments", name: "Payments", group: "Money", icon: "wallet", about: "Charges, refunds and deposit holds.", acts: [] },
  {
    path: "payouts",
    name: "Payouts",
    group: "Money",
    icon: "key",
    about: "Monthly statements and transfers to owners.",
    acts: [
      { key: "payouts.approve", label: "Approve statements", about: "Check a statement and send it to the owner." },
      { key: "payouts.pay", label: "Run payouts", about: "Send the money, confirmed with a code." },
    ],
  },
  { path: "reports", name: "Reports", group: "Money", icon: "chart", about: "Revenue, occupancy and trends.", acts: [] },
  {
    path: "leads",
    name: "Leads",
    group: "Growth",
    icon: "sparkle",
    about: "Owners who may join us.",
    acts: [
      { key: "leads.add", as: "add", label: "Add leads", about: "Someone who called, wrote or was referred." },
      { key: "leads.edit", as: "edit", label: "Work on leads", about: "Move stages, add notes and send estimates." },
      { key: "leads.delete", as: "delete", label: "Delete leads", about: "Spam, and people who are in twice." },
      { key: "leads.convert", label: "Convert to owner", about: "Turn a lead into an owner." },
    ],
  },
  {
    path: "website",
    name: "Website",
    group: "Growth",
    icon: "globe",
    about: "The blog, the homepage and photos.",
    acts: [
      { key: "website.add", as: "add", label: "New articles", about: "Start a draft for the blog." },
      { key: "website.edit", as: "edit", label: "Edit articles", about: "Drafts, and descriptions of photos." },
      { key: "website.delete", as: "delete", label: "Delete articles", about: "Take an article off the blog for good." },
      { key: "website.publish", label: "Publish", about: "Put articles and the homepage live." },
    ],
  },
  {
    path: "operations",
    name: "Housekeeping",
    group: "Operations",
    icon: "broom",
    about: "Cleaning, repairs and supplies.",
    acts: [
      { key: "operations.add", as: "add", label: "Add tasks", about: "A clean, a repair or a restock." },
      { key: "operations.update", as: "edit", label: "Update tasks", about: "Tick the checklist, add photos and change the status." },
      { key: "operations.delete", as: "delete", label: "Delete tasks", about: "When one isn’t needed any more." },
      { key: "operations.assign", label: "Assign people", about: "Choose who does a task." },
      { key: "operations.costs", label: "Approve repair costs", about: "Puts the cost on the owner’s statement." },
    ],
  },
  {
    path: "settings",
    name: "Settings",
    group: "Operations",
    icon: "gear",
    about: "Company, fees, messages and the audit log.",
    acts: [{ key: "settings.edit", as: "edit", label: "Change settings", about: "Without it, settings can be read but not changed." }],
  },
] as const satisfies readonly Area[];
/** Things that show up on more than one screen, and that not everyone should see. */
const vault = [
  { key: "money", label: "Business results", about: "Revenue, nightly rate and RevPAR on the dashboard and in the app.", icon: "chart" },
  { key: "ids", label: "IDs and passports", about: "Guests’ and owners’ documents. Each view needs a reason and is logged.", icon: "document" },
  { key: "contacts", label: "Owners’ phone and email", about: "Masked until revealed. Each reveal is logged.", icon: "phone" },
  { key: "download", label: "Downloads", about: "CSV and PDF copies of lists, statements and reports.", icon: "download" },
] as const satisfies readonly (ActInfo & { icon: IconName })[];

export type Act = (typeof catalogue)[number]["acts"][number]["key"] | (typeof vault)[number]["key"];
export const areas: readonly Area[] = catalogue;
export const secrets: readonly (ActInfo & { icon: IconName })[] = vault;
/** The floors of a role’s building, from the top. Settings shares the ground floor. */
export const floors = [...new Set(areas.map(({ group }) => group))].map((group) => ({
  key: group.toLowerCase().replace(/[^a-z]+/g, "-"),
  name: group === "Operations" ? "Operations & settings" : group,
  areas: areas.filter((one) => one.group === group),
}));
/** What a column stands for on this screen, if the screen has it. */
export const actIn = ({ acts }: Area, column: Column) => acts.find(({ as }) => as === column);
/** What only this screen has, such as taking payments. */
export const extrasOf = ({ acts }: Area) => acts.filter(({ as }) => !as);

/* ───────────── Roles and people ───────────── */
export type Role = string;
/** The one role that can’t be changed, and the only one that opens Roles & permissions. */
export const SUPER: Role = "admin";
export type RoleInfo = {
  id: Role;
  name: string;
  about: string;
  /** One of ours, which can go back to how it started. The others were added by people. */
  standard: boolean;
  /** Paths of the screens it opens. The dashboard is always open. */
  open: string[];
  can: string[];
};
export type Person = {
  id: string;
  name: string;
  email: string;
  phone: string;
  role: Role;
  status: "Active" | "Invited" | "Suspended";
  twoStep: boolean;
  /** When they joined or were invited, and their last day if there is one: 2026-12-17. */
  since: string;
  until: string;
  seen: string;
};
export type Change = {
  id: string;
  who: string;
  when: string;
  what: string;
  /** The role it is about. */
  role?: Role;
  added?: string[];
  removed?: string[];
};

const everyScreen = areas.map(({ path }) => path);
const everyAct = [...areas.flatMap(({ acts }) => acts.map(({ key }) => key)), ...secrets.map(({ key }) => key)];
const role = (id: Role, name: string, about: string, open: string[], can: Act[], standard = true): RoleInfo => ({
  id,
  name,
  about,
  standard,
  open: ["", ...open],
  can,
});
const superRole: RoleInfo = {
  ...role(SUPER, "Super admin", "Everything, and the only one who can change roles.", [], []),
  open: everyScreen,
  can: everyAct,
};
const standard: RoleInfo[] = [
  superRole,
  { ...role("manager", "Manager", "Runs the business day to day. Everything except roles.", [], []), open: everyScreen, can: everyAct },
  role(
    "agent",
    "Reservations agent",
    "Bookings, guests, messages and ID checks.",
    ["calendar", "bookings", "inbox", "guests", "compliance", "reviews", "properties", "rates"],
    [
      "calendar.block",
      "calendar.unblock",
      "bookings.add",
      "bookings.edit",
      "bookings.cancel",
      "bookings.pay",
      "bookings.deposits",
      "bookings.capture",
      "inbox.reply",
      "compliance.approve",
      "compliance.register",
      "reviews.reply",
      "reviews.publish",
      "rates.edit",
      "rates.rules",
      "ids",
      "download",
    ],
  ),
  role(
    "ops",
    "Housekeeping",
    "Plans the cleaning and gets homes ready.",
    ["calendar", "properties", "operations"],
    ["operations.add", "operations.update", "operations.delete", "operations.assign"],
  ),
  role(
    "finance",
    "Finance",
    "Payments, statements and payouts to owners.",
    ["bookings", "owners", "payments", "payouts", "reports"],
    [
      "bookings.pay",
      "bookings.deposits",
      "bookings.capture",
      "owners.message",
      "owners.as",
      "payouts.approve",
      "payouts.pay",
      "money",
      "contacts",
      "download",
    ],
  ),
  role("sales", "Owner sales", "Finds new owners and sends estimates.", ["properties", "leads"], ["leads.add", "leads.edit", "leads.convert", "download"]),
  role(
    "content",
    "Content editor",
    "The website, listing texts and reviews.",
    ["reviews", "properties", "website"],
    ["reviews.publish", "properties.edit", "website.add", "website.edit", "website.delete", "website.publish"],
  ),
];
const samples: RoleInfo[] = [
  ...standard,
  role("r-cleaner", "Cleaner", "Ticks off cleaning tasks and reports repairs.", ["operations"], ["operations.add", "operations.update"], false),
];

const person = (
  id: string,
  name: string,
  roleId: Role,
  since: string,
  seen: string,
  more: Partial<Person> = {},
): Person => ({
  id,
  name,
  email: `${name.split(" ")[0].toLowerCase()}@thenest.ae`,
  phone: "+971 50 000 0000",
  role: roleId,
  status: "Active",
  twoStep: true,
  since,
  until: "",
  seen,
  ...more,
});
const samplePeople: Person[] = [
  person("rohail", "Rohail A.", SUPER, "2024-01-15", "Online now"),
  person("layla", "Layla S.", "manager", "2024-03-04", "12 min ago"),
  person("sana", "Sana Q.", "agent", "2024-06-10", "5 min ago"),
  person("imran", "Imran D.", "agent", "2025-09-01", "Yesterday 23:40"),
  person("aisha", "Aisha R.", "agent", "2026-12-15", "Not yet", { status: "Invited", twoStep: false }),
  person("grace", "Grace M.", "ops", "2024-05-20", "Today 10:05"),
  person("maria", "Maria S.", "r-cleaner", "2025-02-17", "Today 11:20"),
  person("joseph", "Joseph T.", "r-cleaner", "2025-07-08", "Today 09:05", { twoStep: false }),
  person("peter", "Peter L.", "r-cleaner", "2026-10-01", "30 Nov", { until: "2026-11-30" }),
  person("hassan", "Hassan R.", "finance", "2024-08-26", "Today 09:42"),
  person("nadia", "Nadia K.", "sales", "2025-01-13", "Today 08:30"),
  person("theo", "Theo B.", "content", "2025-04-02", "15 Dec 16:20"),
];
const sampleLog: Change[] = [
  { id: "s6", who: "Rohail A.", when: "15 Dec 10:12", what: "Invited Aisha R. as Reservations agent", role: "agent" },
  { id: "s5", who: "Nest HQ", when: "1 Dec 00:00", what: "Ended the access of Peter L., as planned", role: "r-cleaner" },
  {
    id: "s4",
    who: "Rohail A.",
    when: "24 Nov 15:31",
    what: "Changed Finance",
    role: "finance",
    added: ["Business results", "Keep part of a deposit"],
    removed: ["IDs and passports"],
  },
  { id: "s3", who: "Rohail A.", when: "18 Nov 09:26", what: "Moved Maria S. and Joseph T. to Cleaner", role: "r-cleaner" },
  {
    id: "s2",
    who: "Rohail A.",
    when: "18 Nov 09:20",
    what: "Created the role Cleaner",
    role: "r-cleaner",
    added: ["View Housekeeping", "Add tasks", "Update tasks"],
  },
  { id: "s1", who: "Rohail A.", when: "4 Mar 11:00", what: "Made Layla S. a Manager", role: "manager" },
];

/* ───────────── Kept in this browser, like the rest of the preview ───────────── */
type State = { v: 2; roles: RoleInfo[]; people: Person[]; log: Change[] };
const KEY = "nest-hq:roles";
const seed = (): State => ({ v: 2, roles: samples, people: samplePeople, log: sampleLog });
/**
 * Version 1 had no Delete column. Whoever had one of these actions keeps the part that was split
 * from it, and our own roles get the rest as they are meant to have it.
 */
const splitFrom: Partial<Record<Act, Act>> = {
  "calendar.unblock": "calendar.block",
  "owners.close": "owners.manage",
  "website.add": "website.edit",
};
const newInTwo: Act[] = ["calendar.unblock", "owners.close", "properties.delete", "leads.delete", "website.add", "website.delete", "operations.delete"];
function upgrade(one: RoleInfo): RoleInfo {
  const ours = standard.find(({ id }) => id === one.id)?.can ?? [];
  return { ...one, can: [...one.can, ...newInTwo.filter((key) => one.can.includes(splitFrom[key] ?? "") || ours.includes(key))] };
}
function load(): State {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? "null") as (Omit<State, "v"> & { v: number }) | null;
    if (saved?.v === 1 || saved?.v === 2) {
      const roles = saved.v === 1 ? saved.roles.map(upgrade) : saved.roles;
      // The super admin always comes from the code, so nothing saved can lock everyone out.
      return { ...saved, v: 2, roles: [superRole, ...roles.filter(({ id }) => id !== SUPER)] };
    }
  } catch {
    // Unreadable or blocked storage: start from the sample.
  }
  return seed();
}
let state = load();
const listeners = new Set<() => void>();
function commit(next: State) {
  state = next;
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    // Storage full or blocked. The change lasts until the page is reloaded.
  }
  listeners.forEach((listener) => listener());
}
window.addEventListener("storage", (event) => {
  if (event.key !== KEY) return;
  state = load();
  listeners.forEach((listener) => listener());
});
export function useRoles() {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
    () => state,
  );
}

/* ───────────── Checks ───────────── */
/** The screens a role opens and what it can do on them. */
export type Reach = Pick<RoleInfo, "open" | "can">;
export const roleBy = (id: Role) => state.roles.find((one) => one.id === id);
export const roleName = (id: Role) => roleBy(id)?.name ?? "No role";
export const opens = ({ open }: Pick<Reach, "open">, path: string) => path === "" || open.includes(path);
/** Anything a role can’t open is hidden from it, not greyed out. */
export function canOpen(id: Role, screen: string) {
  if (id === SUPER) return true;
  const one = roleBy(id);
  return screen !== "roles" && !!one && opens(one, screen);
}
/** Whether a role has an action. It counts only while its screen is open. */
export const has = (one: Reach, key: string) => one.can.includes(key) && (!key.includes(".") || opens(one, key.split(".")[0]));
export function may(id: Role, act: Act) {
  const one = roleBy(id);
  return id === SUPER || (!!one && has(one, act));
}

/** Ticks or unticks one thing on a screen. Without a key, it is looking at the screen at all. */
export function grant(one: Reach, { path, acts }: Area, on: boolean, key = ""): Reach {
  const was = opens(one, path);
  if (!path || (!was && !on)) return one;
  const open = one.open.filter((had) => had !== path);
  if (!key) return { open: on ? [...open, path] : open, can: one.can };
  // Doing something on a screen needs the screen, so it opens. What was ticked before it was closed stays off.
  const can = one.can.filter((had) => had !== key && (was || !acts.some((act) => act.key === had)));
  return { open: [...open, path], can: on ? [...can, key] : can };
}
/** The same for a whole column, on every screen that has it. */
export const grantColumn = (one: Reach, column: Column, on: boolean) =>
  areas.reduce((now, area) => {
    const key = actIn(area, column)?.key;
    return key || column === "view" ? grant(now, area, on, key) : now;
  }, one);

/** How far a role gets on one screen: closed, look only, some of the actions, or all of them. */
export type Level = "none" | "view" | "part" | "full";
export function levelOf(one: Reach, { path, acts }: Area): Level {
  if (!opens(one, path)) return "none";
  const on = acts.filter(({ key }) => one.can.includes(key)).length;
  return on === acts.length ? "full" : on ? "part" : "view";
}

export type Standing = Person["status"] | "Ended";
export const standing = ({ status, until }: Person): Standing => (until && until < inputDay(0) ? "Ended" : status);
/** People with this role who can sign in, or soon will. */
export const peopleIn = (id: Role) =>
  state.people.filter((one) => one.role === id && ["Active", "Invited"].includes(standing(one)));
/** Who Nest HQ is shown for: the first person with the role, or a super admin if nobody has it. */
export const personFor = (id: Role) =>
  [id, SUPER].flatMap((wanted) => state.people.filter((one) => one.role === wanted && standing(one) === "Active"))[0];

/** Everything a role has, in words, to say what a change adds and takes away. */
const holds = (one: Reach) => [
  ...areas.flatMap(({ path, name, acts }) =>
    opens(one, path) ? [`View ${name}`, ...acts.filter(({ key }) => one.can.includes(key)).map(({ label }) => label)] : [],
  ),
  ...secrets.filter(({ key }) => one.can.includes(key)).map(({ label }) => label),
];
export function difference(before: Reach, after: Reach) {
  const [old, now] = [holds(before), holds(after)];
  return { added: now.filter((one) => !old.includes(one)), removed: old.filter((one) => !now.includes(one)) };
}
/** In a fixed order, and without actions on screens that are closed. */
const tidy = (one: RoleInfo): RoleInfo => ({
  ...one,
  name: one.name.trim(),
  about: one.about.trim(),
  open: everyScreen.filter((path) => opens(one, path)),
  can: everyAct.filter((key) => has(one, key)),
});
export const isSame = (a: RoleInfo, b: RoleInfo) => JSON.stringify(tidy(a)) === JSON.stringify(tidy(b));
/** Two roles can’t share a name. */
export const nameTaken = (name: string, except: Role) =>
  state.roles.some((one) => one.id !== except && one.name.toLowerCase() === name.trim().toLowerCase());
/** How one of our own roles started. */
export const standardOf = (id: Role) => standard.find((one) => one.id === id);
/** Our own roles that were deleted. A new role can start from them, which brings them back. */
export const goneRoles = () => standard.filter(({ id }) => !roleBy(id));

/* ───────────── Changes: super admins only ───────────── */
/** Who is making the change, and with which role. */
export type By = { id: Person["id"]; name: string; role: Role };
/** What was done, in words, and the way back. Nothing when it wasn’t allowed. */
export type Done = { what: string; undo: () => void } | undefined;
type Entry = Omit<Change, "id" | "who" | "when">;

function change(by: By, next: Partial<State>, entry: Entry): Done {
  // Someone must always be left who can open this screen again.
  const boss = (next.people ?? state.people).some((one) => one.role === SUPER && standing(one) === "Active");
  if (by.role !== SUPER || !boss) return;
  const before = state;
  const note = (one: Entry): Change => ({
    id: `c${Date.now().toString(36)}-${state.log.length}`,
    who: by.name,
    when: `Today ${new Date().toTimeString().slice(0, 5)}`,
    ...one,
  });
  const after: State = { ...state, ...next, log: [note(entry), ...state.log] };
  commit(after);
  return {
    what: entry.what,
    undo: () => {
      // Once something else has changed, going back would take that away too.
      if (state === after) commit({ ...before, log: [note({ what: `Undid: ${entry.what}`, role: entry.role }), ...after.log] });
    },
  };
}
const swap = <T extends { id: string }>(list: T[], next: T) => list.map((one) => (one.id === next.id ? next : one));

export const access = {
  /** Adds a role, or saves one that is there. */
  saveRole(by: By, draft: RoleInfo): Done {
    const next = tidy(draft);
    const now = roleBy(next.id);
    if (next.id === SUPER || !next.name) return;
    if (!now)
      return change(by, { roles: [...state.roles, next] }, { what: `Created the role ${next.name}`, role: next.id, added: difference({ open: [], can: [] }, next).added });
    const { added, removed } = difference(now, next);
    const what =
      now.name !== next.name
        ? `Renamed ${now.name} to ${next.name}`
        : added.length + removed.length
          ? `Changed ${next.name}`
          : `Changed the description of ${next.name}`;
    return change(by, { roles: swap(state.roles, next) }, { what, role: next.id, added, removed });
  },
  /** Every role can go except the super admin’s. Whoever has it moves to another one. */
  deleteRole(by: By, id: Role, moveTo: Role): Done {
    const now = roleBy(id);
    const moved = state.people.filter((one) => one.role === id).map(({ name }) => name);
    if (!now || id === SUPER || (moved.length > 0 && (moveTo === id || !roleBy(moveTo)))) return;
    return change(
      by,
      { roles: state.roles.filter((one) => one !== now), people: state.people.map((one) => (one.role === id ? { ...one, role: moveTo } : one)) },
      { what: `Deleted the role ${now.name}${moved.length ? ` and moved ${moved.join(", ")} to ${roleName(moveTo)}` : ""}` },
    );
  },
  invite(by: By, one: Pick<Person, "name" | "email" | "phone" | "role" | "until">): Done {
    const next: Person = { ...one, id: `p${Date.now().toString(36)}`, status: "Invited", twoStep: false, since: inputDay(0), seen: "Not yet" };
    return change(by, { people: [...state.people, next] }, { what: `Invited ${one.name} as ${roleName(one.role)}`, role: one.role });
  },
  /** People can’t change their own access: another super admin has to. */
  savePerson(by: By, id: string, patch: Partial<Person>, what: string): Done {
    const now = state.people.find((one) => one.id === id);
    if (!now || id === by.id) return;
    return change(by, { people: swap(state.people, { ...now, ...patch }) }, { what, role: patch.role ?? now.role });
  },
  removePerson(by: By, id: string): Done {
    const now = state.people.find((one) => one.id === id);
    if (!now || id === by.id) return;
    const what = now.status === "Invited" ? `Cancelled the invite for ${now.name}` : `Removed ${now.name} from the team`;
    return change(by, { people: state.people.filter((one) => one !== now) }, { what, role: now.role });
  },
};
