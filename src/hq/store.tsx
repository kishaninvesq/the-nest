import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { siteMessages, topicNames, type SiteMessage } from "../contact";
import { posts, type Post } from "../content";
import { navigate } from "../router";
import type { Toast } from "../store";
import {
  channels,
  endOf,
  initialAudit,
  initialBookings,
  initialExpenses,
  initialLeads,
  initialReviews,
  initialStock,
  initialSync,
  initialTasks,
  initialThreads,
  unitById,
  units,
  type Booking,
  type Lead,
  type LogEntry,
  type Message,
  type Review,
  type Task,
  type Thread,
} from "./data";
import { accountById, flow, isPendingApp, listingById, toReview, useFlow, type FlowState } from "./flow";
import { canOpen, may, personFor, roleBy, SUPER, useRoles, type Act, type Role } from "./access";

export type Rule = {
  id: string;
  name: string;
  detail: string;
  on: boolean;
  /** Percent on top of the base rate. Negative is a discount. */
  change: number;
  kind: "dates" | "weekend" | "soon" | "long";
  /** First and last night, for rules that run between dates. */
  from?: number;
  to?: number;
};
export type Step = "Draft" | "Approved" | "Sent" | "Paid";
/** An article on the website's blog, as the team works on it. */
export type Article = Pick<Post, "slug" | "title" | "category" | "excerpt" | "image"> & {
  status: "Draft" | "Scheduled" | "Published";
  body: string;
  alt: string;
  when: string;
};
const initialArticles = posts.map(
  (post, index): Article => ({
    ...post,
    status: index === 2 ? "Scheduled" : index > 9 ? "Draft" : "Published",
    body: index ? "" : "Jumeirah Village Circle is laid out in rings, with homes, small parks and shops between them.\n",
    alt: index ? "" : "Balcony lounge above the city at dusk",
    when: "",
  }),
);
export type DayRate = { rate?: number; min?: number; closed?: boolean };
export type NewStay = { unit: string; start: number; nights: number };

function usePreference<T extends string>(name: string, initial: T) {
  const key = `nest-hq:${name}`;
  const [value, setValue] = useState<T>(() => {
    try {
      return (localStorage.getItem(key) as T | null) ?? initial;
    } catch {
      return initial;
    }
  });
  useEffect(() => {
    try {
      localStorage.setItem(key, value);
    } catch {
      // Storage can be blocked. The choice then lasts until the page is reloaded.
    }
  }, [key, value]);
  return [value, setValue] as const;
}

function useMediaQuery(query: string) {
  const [match, setMatch] = useState(() => typeof matchMedia !== "undefined" && matchMedia(query).matches);
  useEffect(() => {
    const list = matchMedia(query);
    const sync = () => setMatch(list.matches);
    list.addEventListener("change", sync);
    return () => list.removeEventListener("change", sync);
  }, [query]);
  return match;
}

/* The website’s contact form. Owners become leads and everyone else a conversation. */
const reach = ({ email, phone }: SiteMessage) => [phone, email].filter(Boolean).join(" · ");
const asText = ({ details, message }: SiteMessage) =>
  [...details.map(([label, value]) => `${label}: ${value}`), message].filter(Boolean).join(" · ");
function withSiteThreads(threads: Thread[]) {
  return siteMessages()
    .filter(({ topic }) => topic !== "owner")
    .reduce((list, one) => {
      const known = list.find(({ ref }) => ref === one.name);
      const thread: Thread = {
        id: `m-${one.ref}`,
        ref: one.name,
        who: "Sana Q.",
        ...known,
        via: one.reply === "Email" ? "email" : "whatsapp",
        unread: true,
        topic: topicNames[one.topic],
        messages: [
          ...(known?.messages ?? []),
          { from: "event", text: `Website form ${one.ref} · ${reach(one)}`, at: "Today" },
          { from: "guest", text: asText(one), at: "Today" },
        ],
      };
      return [thread, ...list.filter((other) => other !== known)];
    }, threads);
}
function withSiteLeads(leads: Lead[]) {
  const answer = ({ details }: SiteMessage, label: string) =>
    details.find(([name]) => name === label)?.[1];
  const fresh = siteMessages()
    .filter(({ topic }) => topic === "owner")
    .map(
      (one): Lead => ({
        id: `L-${one.ref}`,
        name: one.name,
        area: answer(one, "Building or area") ?? "Area not given",
        unit: answer(one, "Unit type") ?? "Unit not given",
        source: "Website form",
        stage: "New",
        days: 0,
        who: "Nadia K.",
        notes: [asText(one), `Website form ${one.ref} · ${reach(one)}`],
        next: { what: "Reply to the website form", due: 0 },
      }),
    );
  return [...fresh.reverse(), ...leads];
}

/** Dates an owner blocked, or an owner stay they booked, in the owner portal. */
function blocksAsBookings(state: FlowState): Booking[] {
  return state.blocks.flatMap((block) => {
    const listing = listingById(state, block.listingId);
    if (!listing?.unitId) return [];
    const owner = accountById(state, listing.ownerId)?.name ?? "Owner";
    return [
      {
        ref: `BL-${block.id}`,
        unit: listing.unitId,
        guest: block.kind === "owner" ? owner : block.note || "Blocked by owner",
        country: "",
        channel: block.kind === "owner" ? "owner" : "blocked",
        start: block.start,
        nights: block.nights,
        guests: 0,
        rate: unitById(listing.unitId).rate,
        extras: [],
        paid: true,
        state: "active",
        in: false,
        out: false,
        id: "approved",
        reg: "confirmed",
        regRef: "",
        deposit: "none",
        arrival: "",
        note: block.note,
        created: 0,
        log: [{ who: owner, what: block.kind === "owner" ? "Booked an owner stay in the owner portal" : "Blocked dates in the owner portal", when: "Today" }],
      } satisfies Booking,
    ];
  });
}

/** Takes one thing out of a list. What comes back puts it in its old place again. */
function takeOut<T extends { id: string }>(list: T[], set: (change: (now: T[]) => T[]) => void, id: string) {
  const place = list.findIndex((one) => one.id === id);
  if (place < 0) return () => {};
  set((now) => now.filter((one) => one.id !== id));
  return () => set((now) => [...now.slice(0, place), list[place], ...now.slice(place)]);
}

function useHqState(portal: boolean) {
  const flowState = useFlow();
  // A change to a role shows on every screen at once.
  useRoles();
  const [asked, setRole] = usePreference<Role>("role", SUPER);
  /** The role the screens are shown for. One that was deleted since falls back to super admin. */
  const role = roleBy(asked) ? asked : SUPER;
  const [density, setDensity] = usePreference<"comfortable" | "compact">("density", "comfortable");
  // Dark first. A new key, so earlier light-theme choices from the old design don't carry over.
  // "system" follows the device, and changes with it.
  const [themeChoice, setTheme] = usePreference<"light" | "dark" | "system">("theme-2026", "dark");
  const prefersDark = useMediaQuery("(prefers-color-scheme: dark)");
  const theme: "light" | "dark" = themeChoice === "system" ? (prefersDark ? "dark" : "light") : themeChoice;
  const [ownBookings, setBookings] = useState(initialBookings);
  const fromOwners = useMemo(() => blocksAsBookings(flowState), [flowState.blocks, flowState.listings]);
  const bookings = useMemo(() => [...ownBookings, ...fromOwners], [ownBookings, fromOwners]);
  const [tasks, setTasks] = useState(initialTasks);
  const [threads, setThreads] = useState(() => withSiteThreads(initialThreads));
  const [leads, setLeads] = useState(() => withSiteLeads(initialLeads));
  const [reviews, setReviews] = useState(initialReviews);
  const [articles, setArticles] = useState(initialArticles);
  const [sync, setSync] = useState(initialSync);
  const [expenses, setExpenses] = useState(initialExpenses);
  const [stock] = useState(initialStock);
  const [audit, setAudit] = useState(initialAudit);
  /** The booking in the inspector, and the list it was opened from so ↑ and ↓ can move along it. */
  const [open, setOpenState] = useState<{ ref: string; tab?: string; list?: string[] } | null>(null);
  /** The last few bookings opened, for the command bar. */
  const [recent, setRecent] = useState<string[]>([]);
  const setOpen = (next: { ref: string; tab?: string; list?: string[] } | null) => {
    setOpenState(next);
    if (next) setRecent((list) => [next.ref, ...list.filter((one) => one !== next.ref)].slice(0, 4));
  };
  /** Units a channel has no listing for yet, as "channel:unit". */
  const [unlinked, setUnlinked] = useState(["booking:610"]);
  /** Where each owner statement is, as "owner-monthsBack". Anything missing is a draft. */
  const [statementSteps, setStatementSteps] = useState<Record<string, Step>>({});
  const [preset, setPreset] = useState<NewStay | null>(null);
  const [toast, showToast] = useState<Toast | null>(null);
  const [rates, setRates] = useState<Record<string, DayRate>>({});
  const [rules, setRules] = useState<Rule[]>([
    { id: "season", name: "Winter season", detail: "20 Dec – 5 Jan · +20%", on: true, change: 20, kind: "dates", from: 3, to: 19 },
    { id: "weekend", name: "Weekend uplift", detail: "Fri and Sat · +10%", on: true, change: 10, kind: "weekend" },
    { id: "last", name: "Last-minute discount", detail: "Within 3 days · −10%", on: false, change: -10, kind: "soon" },
    { id: "long", name: "Weekly stay", detail: "7 nights or more · −8%", on: false, change: -8, kind: "long" },
  ]);
  const me = personFor(role)?.name ?? "Super admin";

  const record = (what: string) => setAudit((list) => [{ who: me, what, when: "Today" }, ...list]);
  /** Says what was deleted, writes it down, and offers a way back. */
  function deleted(what: string, undo: () => void) {
    record(`Deleted ${what}`);
    showToast({
      message: `Deleted ${what}`,
      action: {
        label: "Undo",
        run: () => {
          undo();
          record(`Brought back ${what}`);
        },
      },
    });
  }
  /** Changes a booking and writes the change to its history and the audit log. */
  function update(ref: string, patch: Partial<Booking>, what?: string, who = me) {
    const entry: LogEntry | null = what ? { who, what, when: "Today" } : null;
    setBookings((list) =>
      list.map((one) =>
        one.ref === ref ? { ...one, ...patch, log: entry ? [entry, ...one.log] : one.log } : one,
      ),
    );
    if (entry) setAudit((list) => [{ ...entry, what: `${what} (${ref})` }, ...list]);
  }
  function say(guest: string, message: Message) {
    setThreads((list) => {
      const known = list.some((one) => one.ref === guest);
      const all = known
        ? list
        : [
            {
              id: `m-${guest}`,
              ref: guest,
              via: "whatsapp" as const,
              unread: false,
              who: me,
              messages: [],
            },
            ...list,
          ];
      return all.map((one) =>
        one.ref === guest
          ? {
              ...one,
              done: message.from === "guest" ? false : one.done,
              messages: [...one.messages, message],
            }
          : one,
      );
    });
  }
  return {
    role,
    setRole,
    me,
    /**
     * Whether the role can open a screen, and whether it can do something on it. The owner portal
     * has its own rules, so staff permissions don't hide anything there.
     */
    opens: (screen: string) => portal || canOpen(role, screen),
    may: (act: Act) => portal || may(role, act),
    density,
    setDensity,
    theme,
    themeChoice,
    setTheme,
    bookings,
    update,
    record,
    deleted,
    audit,
    booking: (ref: string) => bookings.find((one) => one.ref === ref),
    addBooking: (booking: Booking) => setBookings((list) => [...list, booking]),
    removeBooking: (ref: string) => {
      if (ref.startsWith("BL-b")) flow.removeBlock(ref.slice(3));
      setBookings((list) => list.filter((one) => one.ref !== ref));
    },
    /** Another stay in the same studio on any of these nights. */
    clash: (unit: string, start: number, nights: number, except = "") =>
      bookings.find(
        (one) =>
          one.unit === unit &&
          one.ref !== except &&
          one.state === "active" &&
          one.start < start + nights &&
          endOf(one) > start,
      ),
    /** Sends the reminder, then plays the guest's part a few seconds later so the flow can be tried. */
    remind: (booking: Booking) => {
      update(booking.ref, {}, "Sent an ID reminder");
      say(booking.guest, {
        from: "team",
        text: "A quick reminder: we still need an ID for each guest before you arrive. It takes about 2 minutes.",
        at: "Now",
      });
      showToast({ message: `Reminder sent to ${booking.guest}` });
      setTimeout(() => {
        update(booking.ref, { id: "uploaded" }, "Uploaded an ID", booking.guest);
        say(booking.guest, { from: "event", text: "ID uploaded", at: "Now" });
        showToast({
          message: `${booking.guest} uploaded an ID`,
          action: { label: "Review", run: () => setOpen({ ref: booking.ref, tab: "Guests & ID" }) },
        });
      }, 4000);
    },
    tasks,
    updateTask: (id: string, patch: Partial<Task>) =>
      setTasks((list) =>
        list.map((one) => {
          if (one.id !== id) return one;
          const moved = patch.status && patch.status !== one.status;
          const time = new Date().toTimeString().slice(0, 5);
          return {
            ...one,
            ...patch,
            log: moved ? [{ what: `${me}: ${patch.status}`, at: time }, ...(one.log ?? [])] : one.log,
          };
        }),
      ),
    addTask: (task: Task) => setTasks((list) => [task, ...list]),
    removeTask: (id: string) => takeOut(tasks, setTasks, id),
    threads,
    say,
    readThread: (id: string) =>
      setThreads((list) => list.map((one) => (one.id === id ? { ...one, unread: false } : one))),
    closeThread: (id: string, done: boolean) =>
      setThreads((list) => list.map((one) => (one.id === id ? { ...one, done, unread: false } : one))),
    leads,
    addLead: (lead: Lead) => setLeads((list) => [lead, ...list]),
    removeLead: (id: string) => takeOut(leads, setLeads, id),
    updateLead: (id: string, patch: Partial<Lead>) =>
      setLeads((list) => list.map((one) => (one.id === id ? { ...one, ...patch } : one))),
    articles,
    setArticles,
    reviews,
    updateReview: (id: string, patch: Partial<Review>) =>
      setReviews((list) => list.map((one) => (one.id === id ? { ...one, ...patch } : one))),
    sync,
    recent,
    unlinked,
    linkUnit: (channel: string, unit: string) => {
      setUnlinked((list) => list.filter((one) => one !== `${channel}:${unit}`));
      setAudit((list) => [
        { who: me, what: `Linked ${unitById(unit).code} to a Booking.com room`, when: "Today" },
        ...list,
      ]);
    },
    statementSteps,
    setStatementStep: (key: string, step: Step) =>
      setStatementSteps((all) => ({ ...all, [key]: step })),
    retrySync: (id: string) => {
      // Trying again can't work while the room is still unlinked, so say what to do instead.
      const failed = sync.find((one) => one.id === id)!;
      const gap = unlinked.find((one) => one.startsWith(`${failed.channel}:`));
      if (gap) {
        showToast({
          message: `${channels[failed.channel].label} still can’t accept the update because ${unitById(gap.split(":")[1]).code} isn’t linked. Link it in Channel manager, then retry.`,
          action: { label: "Link it", run: () => navigate("/hq/channels?link=610") },
        });
        return;
      }
      setSync((list) => [
        {
          id: `${id}-r`,
          at: "Today, now",
          channel: list.find((one) => one.id === id)!.channel,
          event: "Availability pushed",
          ok: true,
          detail: "Retried",
        },
        ...list.map((one) =>
          one.id === id ? { ...one, event: `${one.event}, retried`, ok: true } : one,
        ),
      ]);
      showToast({ message: "Sync worked. All studios are up to date." });
    },
    expenses,
    approveExpense: (task: Task) =>
      setExpenses((list) => [
        ...list,
        { unit: task.unit, on: 0, label: task.title, amount: task.cost ?? 0, approved: true },
      ]),
    stock,
    open,
    setOpen,
    preset,
    setPreset,
    toast,
    showToast,
    rates,
    setRates,
    rules,
    toggleRule: (id: string) =>
      setRules((list) => list.map((one) => (one.id === id ? { ...one, on: !one.on } : one))),
    addRule: (rule: Rule) => setRules((list) => [...list, rule]),
    /** Moves a rule to a new place in the order. */
    moveRule: (id: string, to: number) =>
      setRules((list) => {
        const rule = list.find((one) => one.id === id);
        if (!rule) return list;
        const rest = list.filter((one) => one.id !== id);
        const place = Math.max(0, Math.min(rest.length, to));
        return [...rest.slice(0, place), rule, ...rest.slice(place)];
      }),
    units,
    flow: flowState,
  };
}

/**
 * The item open in a screen's own side panel. It lives in the address as `?selected=`, so the
 * view can be shared. Only one panel shows at a time, so it closes when a booking opens.
 */
export function useSelected() {
  const { open, setOpen } = useHq();
  const [id, setId] = useState(() => {
    const asked = new URLSearchParams(window.location.search).get("selected") ?? "";
    return isBookingRef(asked) ? "" : asked;
  });
  useEffect(() => {
    if (open) setId("");
  }, [open?.ref]);
  useEffect(() => {
    const url = new URL(window.location.href);
    const now = url.searchParams.get("selected");
    if (id) url.searchParams.set("selected", id);
    else if (now && !isBookingRef(now)) url.searchParams.delete("selected");
    if (url.href !== window.location.href) window.history.replaceState(null, "", url);
  }, [id]);
  const select = (next: string) => {
    if (next && open) setOpen(null);
    setId(next);
  };
  return [id, select] as const;
}
export const isBookingRef = (value: string) => /^(TN|BL)-/.test(value);

const HqContext = createContext<ReturnType<typeof useHqState> | null>(null);
export function HqProvider({ portal = false, children }: { portal?: boolean; children: ReactNode }) {
  return <HqContext value={useHqState(portal)}>{children}</HqContext>;
}
export function useHq() {
  const hq = useContext(HqContext);
  if (!hq) throw new Error("useHq needs an HqProvider above it");
  return hq;
}

/** Everything that needs a person today. One list feeds the dashboard, the KPI and the app. */
export type Alert = {
  id: string;
  tone: "error" | "warning" | "info";
  text: string;
  action: string;
  to?: string;
  ref?: string;
  tab?: string;
  sync?: string;
};
export function alertsFor({ bookings, sync, leads, opens, may, flow: owned }: ReturnType<typeof useHqState>): Alert[] {
  const list: Alert[] = [];
  /** Where an ID is handled: in the booking, or in Compliance for roles without Bookings. */
  const idAt = (ref: string, page: string) =>
    opens("bookings") ? { ref, tab: "Guests & ID" } : { to: `/hq/compliance${page}` };
  const active = bookings.filter((one) => one.state === "active");
  for (const one of active) {
    const unit = unitById(one.unit).code;
    if (one.conflict)
      list.push({
        id: `c-${one.ref}`,
        tone: "error",
        text: `Overbooking in ${unit}: ${one.guest} overlaps another stay`,
        action: may("bookings.edit") ? "Resolve" : "Open",
        ref: one.ref,
      });
    if (one.start === 0 && one.id === "missing" && opens("compliance"))
      list.push({
        id: `i-${one.ref}`,
        tone: "error",
        text: `ID missing for ${one.guest}, arriving today in ${unit}`,
        action: "Open",
        ...idAt(one.ref, "/registrations"),
      });
    if (one.start <= 3 && one.id === "uploaded" && may("compliance.approve"))
      list.push({
        id: `u-${one.ref}`,
        tone: "warning",
        text: `Review the ID for ${one.guest}`,
        action: "Review",
        ...idAt(one.ref, ""),
      });
    if (one.start >= 0 && one.start <= 1 && !one.paid && !one.conflict)
      list.push({
        id: `p-${one.ref}`,
        tone: "warning",
        text: `Payment due from ${one.guest} in ${unit}`,
        action: "Open",
        ref: one.ref,
        tab: "Payments",
      });
    if (one.deposit === "held" && endOf(one) + 7 === 1)
      list.push({
        id: `d-${one.ref}`,
        tone: "info",
        text: `Deposit hold for ${one.ref} releases tomorrow`,
        action: "View",
        ref: one.ref,
        tab: "Payments",
      });
  }
  for (const one of sync.filter(({ ok }) => !ok))
    list.push({
      id: one.id,
      tone: "error",
      text: `${channels[one.channel].label} sync failed at ${one.at.replace("Today ", "")}`,
      ...(may("channels.sync") ? { action: "Retry", sync: one.id } : { action: "View" }),
      to: "/hq/channels",
    });
  for (const unit of units)
    if (unit.permit.expires < 30)
      list.push({
        id: `permit-${unit.id}`,
        tone: unit.permit.expires < 0 ? "error" : "warning",
        text:
          unit.permit.expires < 0
            ? `Permit for ${unit.code} (Owner: ${unit.owner.name}) expired. It’s blocked from sale`
            : `DET permit for ${unit.code} (Owner: ${unit.owner.name}) expires in ${unit.permit.expires} days`,
        action: "View",
        to: "/hq/compliance/permits",
      });
  const waiting = may("owners.approve") ? owned.accounts.filter(isPendingApp) : [];
  if (waiting.length)
    list.push({
      id: "owner-apps",
      tone: "warning",
      text:
        waiting.length === 1
          ? `1 owner application waiting: ${waiting[0].name}`
          : `${waiting.length} owner applications waiting`,
      action: "Review",
      to: waiting.length === 1 ? `/hq/owners/${waiting[0].id}/review` : "/hq/owners?view=pending",
    });
  const queue = may("properties.approve") ? toReview(owned) : [];
  if (queue.length)
    list.push({
      id: "listing-queue",
      tone: "warning",
      text: queue.length === 1 ? `1 listing to review: ${queue[0].content.title}` : `${queue.length} listings to review`,
      action: "Review",
      to: queue.length === 1 ? `/hq/properties/l/${queue[0].id}` : "/hq/properties?view=review",
    });
  const fresh = leads.filter(({ stage }) => stage === "New");
  if (fresh.length)
    list.push({
      id: "leads",
      tone: "info",
      text: `New owner lead: ${fresh[0].area}, ${fresh[0].unit}`,
      action: "Open",
      to: "/hq/leads",
    });
  const order = { error: 0, warning: 1, info: 2 };
  return list
    .filter(({ ref, tab, to }) =>
      tab === "Payments"
        ? opens("payments") || opens("bookings")
        : ref
          ? opens("bookings")
          : opens(to!.split("/")[2].split("?")[0]),
    )
    .sort((a, b) => order[a.tone] - order[b.tone]);
}
