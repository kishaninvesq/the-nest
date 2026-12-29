import type { IconName } from "../nest";

/*
 * Notification settings, for Nest HQ and the owner portal. Both use the same panel
 * (NotifyPanel in prefs.tsx). What each side can be told about is listed here.
 */
export const frequencies = ["Straight away", "Daily summary", "Weekly summary"] as const;
export type Frequency = (typeof frequencies)[number];
export type NotifyTopic = {
  key: string;
  label: string;
  icon: IconName;
  note: string;
  every?: Frequency;
  items: { key: string; label: string; icon: IconName; off?: boolean }[];
};
export type Notify = {
  paused: boolean;
  topics: Record<string, { on: string[]; every: Frequency }>;
  email: boolean;
  whatsapp: boolean;
  quiet: { on: boolean; from: string; to: string };
};

/** Saved choices over the defaults, so a topic added later starts with sensible ones. */
export function notifyFrom(topics: NotifyTopic[], saved?: Partial<Notify>): Notify {
  return {
    paused: false,
    email: true,
    whatsapp: true,
    quiet: { on: true, from: "22:00", to: "08:00" },
    ...saved,
    topics: {
      ...Object.fromEntries(
        topics.map(({ key, items, every }) => [
          key,
          { on: items.filter(({ off }) => !off).map((one) => one.key), every: every ?? frequencies[0] },
        ]),
      ),
      ...saved?.topics,
    },
  };
}

export const ownerTopics: NotifyTopic[] = [
  {
    key: "bookings",
    label: "Bookings",
    icon: "calendar",
    note: "New stays, changes and reviews in your homes.",
    items: [
      { key: "new", label: "New booking", icon: "plus" },
      { key: "changed", label: "Booking changed or cancelled", icon: "refresh" },
      { key: "arrival", label: "Guest checked in or out", icon: "key", off: true },
      { key: "review", label: "New guest review", icon: "star" },
    ],
  },
  {
    key: "homes",
    label: "Listings & permits",
    icon: "building",
    note: "Reviews of your listings, and permits about to expire.",
    items: [
      { key: "approved", label: "Listing approved", icon: "check" },
      { key: "changes", label: "Our team asked for changes", icon: "edit" },
      { key: "permit", label: "Permit about to expire", icon: "document" },
    ],
  },
  {
    key: "money",
    label: "Payouts & statements",
    icon: "wallet",
    note: "When you’re paid, and what each month came to.",
    items: [
      { key: "statement", label: "Monthly statement ready", icon: "document" },
      { key: "paid", label: "Payout sent", icon: "wallet" },
      { key: "bank", label: "Bank details changed", icon: "lock" },
    ],
  },
  {
    key: "team",
    label: "Messages & upkeep",
    icon: "chat",
    note: "Messages from The Nest, and work done in your homes.",
    every: "Daily summary",
    items: [
      { key: "message", label: "Message from the team", icon: "chat" },
      { key: "repair", label: "Repair started or finished", icon: "wrench" },
      { key: "clean", label: "Deep clean booked", icon: "broom", off: true },
    ],
  },
];

export const hqTopics: NotifyTopic[] = [
  {
    key: "guests",
    label: "Bookings & guests",
    icon: "calendar",
    note: "New stays, cancellations, messages and reviews.",
    items: [
      { key: "new", label: "New booking", icon: "plus" },
      { key: "cancelled", label: "Booking cancelled", icon: "close" },
      { key: "message", label: "New guest message", icon: "chat" },
      { key: "review", label: "Review received", icon: "star", off: true },
    ],
  },
  {
    key: "compliance",
    label: "Compliance (DET)",
    icon: "shield",
    note: "Guest IDs, building registration and unit permits.",
    items: [
      { key: "uploaded", label: "ID uploaded, ready to check", icon: "eye" },
      { key: "missing", label: "ID missing on arrival day", icon: "alert" },
      { key: "register", label: "Registration due", icon: "building" },
      { key: "permit", label: "Unit permit about to expire", icon: "document" },
    ],
  },
  {
    key: "money",
    label: "Payments & payouts",
    icon: "wallet",
    note: "Failed payments, refunds, deposits and owner payouts.",
    items: [
      { key: "failed", label: "Payment failed", icon: "alert" },
      { key: "refund", label: "Refund requested", icon: "refresh" },
      { key: "deposit", label: "Deposit due for release", icon: "lock", off: true },
      { key: "payout", label: "Owner payouts ready to approve", icon: "key" },
    ],
  },
  {
    key: "channels",
    label: "Channels & system",
    icon: "link",
    note: "Sync errors, double bookings and rate updates.",
    items: [
      { key: "sync", label: "Channel sync error", icon: "refresh" },
      { key: "double", label: "Double booking", icon: "alert" },
      { key: "rates", label: "Rates not updated", icon: "tag" },
    ],
  },
  {
    key: "owners",
    label: "Owners & listings",
    icon: "users",
    note: "Applications, listings to review and owner messages.",
    every: "Daily summary",
    items: [
      { key: "application", label: "New owner application", icon: "users" },
      { key: "listing", label: "Listing sent for review", icon: "building" },
      { key: "message", label: "Message from an owner", icon: "chat" },
      { key: "lead", label: "New owner lead", icon: "sparkle" },
    ],
  },
  {
    key: "upkeep",
    label: "Housekeeping",
    icon: "broom",
    note: "Late turnovers, repairs and supplies.",
    items: [
      { key: "late", label: "Turnover running late", icon: "clock" },
      { key: "repair", label: "Repair reported", icon: "wrench" },
      { key: "stock", label: "Supplies running low", icon: "list", off: true },
    ],
  },
];
