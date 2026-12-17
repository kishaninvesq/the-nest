import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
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
  roles,
  unitById,
  units,
  type Booking,
  type Lead,
  type LogEntry,
  type Message,
  type Review,
  type Role,
  type Task,
} from "./data";

/** Which parts of the admin each role can open. Anything missing is hidden, not greyed out. */
export const access: Record<Exclude<Role, "owner">, string[]> = {
  admin: ["*"],
  agent: ["", "calendar", "bookings", "inbox", "guests", "compliance", "reviews", "properties"],
  ops: ["", "calendar", "operations", "properties"],
  finance: ["", "bookings", "payments", "owners", "reports"],
  sales: ["", "leads", "properties"],
  content: ["", "reviews", "website", "properties"],
};
/** Revenue and money figures are only for the people who work with them. */
export const seesMoney = (role: Role) => role === "admin" || role === "finance";

export type Rule = { id: string; name: string; detail: string; on: boolean };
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

function useHqState() {
  const [role, setRole] = usePreference<Role>("role", "admin");
  const [density, setDensity] = usePreference<"comfortable" | "compact">("density", "comfortable");
  const [theme, setTheme] = usePreference<"light" | "dark">("theme", "light");
  const [bookings, setBookings] = useState(initialBookings);
  const [tasks, setTasks] = useState(initialTasks);
  const [threads, setThreads] = useState(initialThreads);
  const [leads, setLeads] = useState(initialLeads);
  const [reviews, setReviews] = useState(initialReviews);
  const [sync, setSync] = useState(initialSync);
  const [expenses, setExpenses] = useState(initialExpenses);
  const [stock] = useState(initialStock);
  const [audit, setAudit] = useState(initialAudit);
  const [open, setOpen] = useState<{ ref: string; tab?: string } | null>(null);
  const [preset, setPreset] = useState<NewStay | null>(null);
  const [toast, showToast] = useState<Toast | null>(null);
  const [rates, setRates] = useState<Record<string, DayRate>>({});
  const [rules, setRules] = useState<Rule[]>([
    { id: "season", name: "Winter season", detail: "20 Dec – 5 Jan · +20%", on: true },
    { id: "weekend", name: "Weekend uplift", detail: "Fri and Sat · +10%", on: true },
    { id: "last", name: "Last-minute discount", detail: "Within 3 days · −10%", on: false },
    { id: "long", name: "Weekly stay", detail: "7 nights or more · −8%", on: false },
  ]);
  const me: string = roles[role].person;

  const record = (what: string) => setAudit((list) => [{ who: me, what, when: "Today" }, ...list]);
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
        one.ref === guest ? { ...one, messages: [...one.messages, message] } : one,
      );
    });
  }
  return {
    role,
    setRole,
    me,
    density,
    setDensity,
    theme,
    setTheme,
    bookings,
    update,
    record,
    audit,
    booking: (ref: string) => bookings.find((one) => one.ref === ref),
    addBooking: (booking: Booking) => setBookings((list) => [...list, booking]),
    removeBooking: (ref: string) => setBookings((list) => list.filter((one) => one.ref !== ref)),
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
      setTasks((list) => list.map((one) => (one.id === id ? { ...one, ...patch } : one))),
    addTask: (task: Task) => setTasks((list) => [task, ...list]),
    threads,
    say,
    readThread: (id: string) =>
      setThreads((list) => list.map((one) => (one.id === id ? { ...one, unread: false } : one))),
    leads,
    updateLead: (id: string, patch: Partial<Lead>) =>
      setLeads((list) => list.map((one) => (one.id === id ? { ...one, ...patch } : one))),
    reviews,
    updateReview: (id: string, patch: Partial<Review>) =>
      setReviews((list) => list.map((one) => (one.id === id ? { ...one, ...patch } : one))),
    sync,
    retrySync: (id: string) => {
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
    units,
  };
}

const HqContext = createContext<ReturnType<typeof useHqState> | null>(null);
export function HqProvider({ children }: { children: ReactNode }) {
  return <HqContext value={useHqState()}>{children}</HqContext>;
}
export function useHq() {
  const hq = useContext(HqContext);
  if (!hq) throw new Error("useHq needs an HqProvider above it");
  return hq;
}
export const canOpen = (role: Role, screen: string) =>
  role !== "owner" && (access[role].includes("*") || access[role].includes(screen));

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
export function alertsFor({ bookings, sync, leads, role }: ReturnType<typeof useHqState>): Alert[] {
  const list: (Alert | false | undefined)[] = [];
  const active = bookings.filter((one) => one.state === "active");
  for (const one of active) {
    const unit = unitById(one.unit).code;
    if (one.conflict)
      list.push({
        id: `c-${one.ref}`,
        tone: "error",
        text: `Overbooking in ${unit}: ${one.guest} overlaps another stay`,
        action: "Resolve",
        ref: one.ref,
      });
    if (one.start === 0 && one.id === "missing")
      list.push({
        id: `i-${one.ref}`,
        tone: "error",
        text: `ID missing for ${one.guest}, arriving today in ${unit}`,
        action: "Open",
        ref: one.ref,
        tab: "Guests & ID",
      });
    if (one.start <= 3 && one.id === "uploaded")
      list.push({
        id: `u-${one.ref}`,
        tone: "warning",
        text: `Review the ID for ${one.guest}`,
        action: "Review",
        ref: one.ref,
        tab: "Guests & ID",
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
      action: "Retry",
      sync: one.id,
      to: "/hq/channels",
    });
  for (const unit of units)
    if (unit.permit.expires < 30)
      list.push({
        id: `permit-${unit.id}`,
        tone: unit.permit.expires < 0 ? "error" : "warning",
        text:
          unit.permit.expires < 0
            ? `DET permit for ${unit.code} has expired. It’s blocked from sale`
            : `DET permit for ${unit.code} expires in ${unit.permit.expires} days`,
        action: "View",
        to: "/hq/compliance/permits",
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
    .filter((one): one is Alert => !!one)
    .filter(({ ref, tab, to, sync }) => {
      if (tab === "Payments") return canOpen(role, "payments") || canOpen(role, "bookings");
      if (ref) return canOpen(role, "bookings");
      return sync ? canOpen(role, "channels") : canOpen(role, to!.split("/")[2]);
    })
    .sort((a, b) => order[a.tone] - order[b.tone]);
}
