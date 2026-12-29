import { addDays, nightsIn } from "../booking";
import { studios } from "../nest";

/*
 * Sample data for the admin. Bookings are the single source: revenue, occupancy, payments,
 * deposits, statements and reports are all worked out from them, so the screens always agree.
 * Everything is fixed to one "today" so the designs stay consistent.
 */
export const TODAY = new Date(2026, 11, 17);
export const day = (offset: number) => addDays(TODAY, offset);
export const offsetOf = (date: Date) => nightsIn({ start: TODAY, end: date });

/* Formats */
const dated = (options: Intl.DateTimeFormatOptions) => {
  const format = new Intl.DateTimeFormat("en-GB", options);
  return (value: Date | number) =>
    format.format(typeof value === "number" ? day(value) : value).replace(",", "");
};
export const fullDay = dated({
  weekday: "short",
  day: "numeric",
  month: "short",
  year: "numeric",
});
export const shortDay = dated({ day: "numeric", month: "short" });
export const weekday = dated({ weekday: "short" });
export const monthOf = dated({ month: "long", year: "numeric" });
export const inputDay = (offset: number) => {
  const date = day(offset);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
};
export const fromInput = (value: string) => {
  const [year, month, date] = value.split("-").map(Number);
  return offsetOf(new Date(year, month - 1, date));
};
/** Whole dirhams for overviews. */
export const aed = (amount: number) =>
  `${amount < 0 ? "−" : ""}AED ${Math.abs(Math.round(amount)).toLocaleString("en")}`;
/** With fils, for finance screens. */
export const aed2 = (amount: number) =>
  `${amount < 0 ? "−" : ""}AED ${Math.abs(amount).toLocaleString("en", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
export const percent = (share: number) => `${Math.round(share * 100)}%`;
export const plural = (value: number, one: string, many = `${one}s`) =>
  `${value} ${value === 1 ? one : many}`;

/* Settings the client still has to confirm. Each one is listed on the Settings screen. */
export const terms = {
  cleaning: 150,
  tourism: 10,
  deposit: 1000,
  releaseDays: 7,
  managementFee: 0.15,
  channelFee: { airbnb: 0.15, booking: 0.15, direct: 0, manual: 0 } as Record<string, number>,
  paymentFee: 0.025,
  idRetentionDays: 30,
  registrationSystem: "building registration system",
};

/* People who can be given a task. Who can sign in, and what they may do, is in access.ts. */
export const cleaners = ["Grace M.", "Maria S.", "Joseph T."];

/* Portfolio */
export type Owner = {
  id: string;
  name: string;
  since: string;
  bank: string;
  units: string[];
};
export const owners: Owner[] = [
  {
    id: "o1",
    name: "Fatima Al Suwaidi",
    since: "Mar 2024",
    bank: "•••• 2214",
    units: ["309", "610"],
  },
  { id: "o2", name: "Omar Haddad", since: "Jun 2024", bank: "•••• 8830", units: ["204", "311"] },
  { id: "o3", name: "James Whitfield", since: "Sep 2024", bank: "•••• 4471", units: ["508"] },
  { id: "o4", name: "Lina Rahman", since: "Jan 2025", bank: "•••• 9052", units: ["712", "105"] },
  { id: "o5", name: "Rajesh Menon", since: "May 2025", bank: "•••• 1368", units: ["416"] },
];
export type Unit = {
  id: string;
  code: string;
  name: string;
  building: string;
  img: string;
  position: string;
  alt: string;
  rate: number;
  floor: number;
  size: number;
  owner: Owner;
  rating: number;
  status: "Live" | "Hidden" | "Blocked";
  permit: { number: string; issued: number; expires: number };
};
// Website studios in order, with a sample unit number and permit for each.
const unitFacts: [string, string, number, number][] = [
  ["204", "sunlit", 4.9, 214],
  ["311", "sage", 4.8, 14],
  ["508", "ivory", 4.9, 160],
  ["712", "oak", 4.7, 301],
  ["105", "terrace", 4.8, 96],
  ["309", "pool", 4.9, 250],
  ["416", "linen", 5, 182],
  ["610", "sundown", 4.8, -5],
];
export const units: Unit[] = unitFacts.map(([id, studioId, rating, expires]) => {
  const studio = studios.find((one) => one.id === studioId)!;
  return {
    id,
    code: `Studio ${id}`,
    name: studio.name,
    building: studio.building,
    img: studio.img,
    position: studio.position,
    alt: studio.alt,
    rate: studio.aed,
    floor: Number(id[0]),
    size: 38,
    owner: owners.find((owner) => owner.units.includes(id))!,
    rating,
    status: expires < 0 ? "Blocked" : "Live",
    permit: { number: `SAMPLE-0${id}`, issued: expires - 365, expires },
  };
});
export const unitById = (id: string) => units.find((unit) => unit.id === id)!;
export const buildings = [...new Set(units.map(({ building }) => building))];
export const permitState = ({ permit }: Unit) =>
  permit.expires < 0 ? "Expired" : permit.expires < 30 ? "Expires soon" : "Valid";

/* Channels */
export const channels = {
  airbnb: { label: "Airbnb", mark: "A" },
  booking: { label: "Booking.com", mark: "B." },
  direct: { label: "Website", mark: "N" },
  manual: { label: "Manual", mark: "" },
  owner: { label: "Owner stay", mark: "" },
  blocked: { label: "Blocked", mark: "" },
} as const;
export type Channel = keyof typeof channels;
export const sellingChannels = ["airbnb", "booking", "direct", "manual"] as const;
export const isSale = ({ channel }: { channel: Channel }) =>
  channel !== "owner" && channel !== "blocked";

/* Bookings */
export type IdState = "missing" | "uploaded" | "approved" | "rejected";
export type Registration = "todo" | "submitted" | "confirmed" | "rejected";
export type Deposit = "none" | "held" | "released" | "partly";
export type LogEntry = { who: string; what: string; when: string };
export type Booking = {
  ref: string;
  unit: string;
  guest: string;
  country: string;
  channel: Channel;
  /** Days from today, so 0 arrives today. */
  start: number;
  nights: number;
  guests: number;
  rate: number;
  extras: { label: string; amount: number }[];
  paid: boolean;
  state: "active" | "cancelled" | "noshow";
  in: boolean;
  out: boolean;
  id: IdState;
  idReason?: string;
  reg: Registration;
  regRef: string;
  deposit: Deposit;
  captured?: number;
  arrival: string;
  note: string;
  created: number;
  conflict?: boolean;
  log: LogEntry[];
};
export const endOf = (booking: Pick<Booking, "start" | "nights">) => booking.start + booking.nights;
export const priceRows = (booking: Booking) => [
  {
    label: `${aed(booking.rate)} × ${plural(booking.nights, "night")}`,
    amount: booking.rate * booking.nights,
  },
  { label: "Cleaning fee", amount: terms.cleaning },
  {
    label: `Tourism Dirham (AED ${terms.tourism} × ${booking.nights})`,
    amount: terms.tourism * booking.nights,
  },
  ...booking.extras,
];
export const totalOf = (booking: Booking) =>
  isSale(booking) ? priceRows(booking).reduce((sum, { amount }) => sum + amount, 0) : 0;
export const refundIfCancelled = (booking: Booking) =>
  !booking.paid
    ? 0
    : booking.start >= 7
      ? totalOf(booking)
      : booking.start >= 2
        ? Math.round(totalOf(booking) / 2)
        : 0;

export const stages = {
  pending: "Pending payment",
  awaiting: "Awaiting ID",
  confirmed: "Confirmed",
  in: "Checked in",
  out: "Checked out",
  cancelled: "Cancelled",
  noshow: "No-show",
} as const;
export type Stage = keyof typeof stages;
export function stageOf(booking: Booking): Stage {
  if (booking.state !== "active") return booking.state;
  if (booking.out) return "out";
  if (booking.in) return "in";
  if (!booking.paid) return "pending";
  return booking.id === "approved" ? "confirmed" : "awaiting";
}

/* A small seeded generator, so the same bookings appear on every load. */
let seed = 20261217;
const random = () => {
  seed = (seed * 1103515245 + 12345) % 2147483648;
  return seed / 2147483648;
};
const pick = <T>(list: readonly T[]) => list[Math.floor(random() * list.length)];
/** First names and surnames from the same place, so every guest reads like a real person. */
const people: [string, string[], string[]][] = [
  ["GB", ["Amelia", "Harry", "Charlotte", "James", "Imogen"], ["Clarke", "Turner", "Hughes", "Fletcher", "Walsh"]],
  ["DE", ["Noah", "Lena", "Felix", "Hannah", "Moritz"], ["Fischer", "Schmidt", "Krüger", "Wagner", "Becker"]],
  ["FR", ["Inès", "Hugo", "Camille", "Louis", "Manon"], ["Moreau", "Laurent", "Girard", "Dubois", "Faure"]],
  ["IN", ["Arjun", "Ananya", "Rohan", "Kavya", "Vikram"], ["Patel", "Iyer", "Mehta", "Reddy", "Kapoor"]],
  ["IT", ["Sofia", "Marco", "Giulia", "Luca", "Chiara"], ["Rossi", "Bianchi", "Ferrari", "Romano", "Conti"]],
  ["IE", ["Liam", "Aoife", "Cian", "Niamh", "Seán"], ["O’Brien", "Murphy", "Byrne", "Kelly", "Doyle"]],
  ["JP", ["Hana", "Ren", "Yui", "Haruto", "Aoi"], ["Suzuki", "Tanaka", "Watanabe", "Ito", "Nakamura"]],
  ["ES", ["Mateo", "Lucía", "Pablo", "Carmen", "Diego"], ["García", "Fernández", "López", "Martín", "Ruiz"]],
  ["SA", ["Layla", "Faisal", "Noura", "Khalid", "Reem"], ["Al Qahtani", "Al Harbi", "Al Otaibi", "Al Ghamdi", "Al Zahrani"]],
  ["DK", ["Oliver", "Freja", "Magnus", "Ida", "Emil"], ["Jensen", "Nielsen", "Hansen", "Larsen", "Madsen"]],
  ["US", ["Ethan", "Madison", "Tyler", "Brooke", "Jordan"], ["Brooks", "Carter", "Reynolds", "Hayes", "Bennett"]],
  ["SG", ["Grace", "Marcus", "Chloe", "Ryan", "Joanne"], ["Wong", "Tan", "Lim", "Ng", "Goh"]],
  ["BR", ["Lucas", "Beatriz", "Gabriel", "Larissa", "Thiago"], ["Silva", "Souza", "Oliveira", "Costa", "Almeida"]],
  ["SE", ["Nora", "Axel", "Elsa", "Viktor", "Astrid"], ["Lindqvist", "Johansson", "Berg", "Holm", "Sandberg"]],
  ["EG", ["Ahmed", "Yasmin", "Omar", "Salma", "Karim"], ["Farouk", "Mansour", "Hassan", "Ezzat", "Shalaby"]],
  ["AU", ["Emily", "Jack", "Ruby", "Cooper", "Isla"], ["Scott", "Mitchell", "Kennedy", "Walker", "Harris"]],
  ["PL", ["Jakub", "Zofia", "Kacper", "Maja", "Antoni"], ["Wozniak", "Nowak", "Lewandowski", "Zielinska", "Kaminski"]],
  ["PK", ["Zara", "Bilal", "Ayesha", "Hamza", "Mahnoor"], ["Ahmed", "Qureshi", "Malik", "Siddiqui", "Butt"]],
  ["NL", ["Pieter", "Sanne", "Daan", "Femke", "Joost"], ["de Vries", "Bakker", "Visser", "Smit", "Mulder"]],
  ["KR", ["Minji", "Jisoo", "Hyun", "Seo-yeon", "Dong-hyun"], ["Kim", "Park", "Choi", "Jung", "Kang"]],
  ["NG", ["Chidi", "Amara", "Tunde", "Ifeoma", "Emeka"], ["Okafor", "Adeyemi", "Balogun", "Eze", "Nwosu"]],
  ["CH", ["Luca", "Lea", "Nico", "Mia", "Jonas"], ["Meier", "Keller", "Brunner", "Frei", "Baumann"]],
];
let nextRef = 48300;
let nextPerson = 0;
const usedNames = new Set<string>();
/** Walks the countries in turn and never repeats a name, so no guest is in two places at once. */
function nextGuest(): [string, string] {
  for (;;) {
    const index = nextPerson++;
    const [country, firsts, lasts] = people[index % people.length];
    const round = Math.floor(index / people.length);
    // Over 25 rounds this visits every first name with every surname once.
    const name = `${firsts[round % 5]} ${lasts[(round + Math.floor(round / 5)) % 5]}`;
    if (usedNames.has(name) && round < 25) continue;
    usedNames.add(name);
    return [name, country];
  }
}
function make(
  unit: string,
  start: number,
  nights: number,
  channel: Channel,
  guest?: [string, string],
  patch: Partial<Booking> = {},
): Booking {
  const end = start + nights;
  const [name, country] = guest ?? nextGuest();
  const sale = channel !== "owner" && channel !== "blocked";
  // Guests upload about a week ahead, so anything closer is normally done.
  const ready = start < 6;
  return {
    ref: sale ? `TN-${nextRef++}` : `BL-${nextRef++}`,
    unit,
    guest: name,
    country,
    channel,
    start,
    nights,
    guests: sale ? (random() > 0.35 ? 2 : 1) : 0,
    rate: unitById(unit).rate,
    extras: [],
    paid: true,
    state: "active",
    in: start < 0 && end > 0,
    out: end <= 0 && end < 0,
    id: ready || !sale ? "approved" : "missing",
    reg: start < 1 ? "confirmed" : "todo",
    regRef: start < 1 && sale ? `BR-${unit}-${1000 + start + 60}` : "",
    deposit: !sale || start > 0 ? "none" : end <= -terms.releaseDays ? "released" : "held",
    arrival: pick(["15:00", "16:30", "18:00", "20:00"]),
    note: "",
    created: start - 8 - Math.floor(random() * 24),
    log: [],
    ...patch,
  };
}

/** Bookings around today, written by hand so each state in the design appears. */
const anchors: Record<string, Booking[]> = {
  "204": [
    make("204", -9, 3, "direct", ["Sarah Miller", "GB"], { ref: "TN-48213", deposit: "held" }),
    make("204", -5, 4, "airbnb"),
    make("204", 0, 3, "airbnb", ["Alex Gordon", "US"], {
      arrival: "16:00",
      id: "approved",
      reg: "confirmed",
      deposit: "none",
    }),
  ],
  "311": [
    make("311", -5, 4, "booking"),
    make("311", 0, 2, "direct", ["Priya Nair", "IN"], {
      arrival: "15:30",
      id: "missing",
      reg: "todo",
      regRef: "",
      deposit: "none",
      guests: 2,
      extras: [{ label: "Early check-in", amount: 75 }],
      note: "Celebrating an anniversary. Asked for a quiet floor.",
    }),
  ],
  "508": [make("508", -2, 5, "booking", ["Marta Kowalska", "PL"], { guests: 2 })],
  "712": [
    make("712", -1, 5, "airbnb", ["Kenji Mori", "JP"]),
    make("712", 11, 4, "airbnb", ["Elena Petrova", "BG"], { id: "missing" }),
    make("712", 12, 3, "booking", ["Jonas Weber", "DE"], { conflict: true, paid: false }),
  ],
  "105": [
    make("105", -4, 4, "airbnb", ["Lena Hoffmann", "DE"], { in: true, out: false }),
    make("105", 0, 4, "booking", ["Tom Becker", "AT"], {
      arrival: "18:00",
      paid: false,
      id: "approved",
      reg: "submitted",
      deposit: "none",
    }),
  ],
  "309": [make("309", -3, 5, "owner", ["Fatima Al Suwaidi", "AE"])],
  "416": [
    make("416", -3, 3, "manual", ["Omar Saleh", "JO"], { in: true, out: false }),
    make("416", 1, 3, "airbnb", ["Chloe Martin", "CA"], { id: "uploaded", reg: "todo" }),
  ],
  "610": [
    make("610", -5, 8, "blocked", ["Permit expired", ""]),
    make("610", 3, 3, "direct", ["Daniel Khan", "GB"], { id: "uploaded", reg: "todo" }),
    make("610", 8, 2, "blocked", ["AC service", ""]),
  ],
};
const shares: Channel[] = [
  "airbnb",
  "airbnb",
  "airbnb",
  "airbnb",
  "booking",
  "booking",
  "booking",
  "direct",
  "direct",
  "manual",
];
function fill(unit: string, from: number, to: number) {
  const list: Booking[] = [];
  let cursor = from + Math.floor(random() * 2);
  while (cursor < to) {
    const nights = Math.min(2 + Math.floor(random() * 5), to - cursor);
    if (nights < 2) break;
    const unpaid = cursor > 20 && random() > 0.75;
    list.push(make(unit, cursor, nights, pick(shares), undefined, unpaid ? { paid: false } : {}));
    cursor += nights + (random() > 0.45 ? 0 : 1 + Math.floor(random() * (cursor > 12 ? 5 : 2)));
  }
  return list;
}
/**
 * About one stay in six goes to a guest who stayed before, at least two weeks earlier and never
 * overlapping, so the guest list has real returning guests rather than "1 stay" on every row.
 */
function withReturning(list: Booking[]) {
  const sales = list
    .filter((one) => isSale(one) && one.state === "active" && usedNames.has(one.guest))
    .sort((a, b) => a.start - b.start);
  const busy = (guest: string, stay: Booking) =>
    list.some(
      (one) => one !== stay && one.guest === guest && one.start <= endOf(stay) && endOf(one) >= stay.start,
    );
  sales.forEach((stay, index) => {
    if (index % 6 !== 5) return;
    const earlier = sales.slice(0, index).filter((one) => endOf(one) + 14 <= stay.start);
    const before = earlier[(index * 7) % Math.max(1, earlier.length)];
    if (!before || busy(before.guest, stay)) return;
    stay.guest = before.guest;
    stay.country = before.country;
  });
  return list;
}
export const initialBookings: Booking[] = withReturning(Object.entries(anchors)
  .flatMap(([unit, fixed]) => {
    const first = fixed[0].start;
    const last = fixed.reduce((latest, one) => Math.max(latest, endOf(one)), 0);
    // 1 October is 77 days back: enough for two full months to compare.
    return [...fill(unit, -77, first), ...fixed, ...fill(unit, last, 44)];
  })
  .concat([
    make("508", 16, 3, "airbnb", ["Mila Horvat", "HR"], { state: "cancelled", created: -20 }),
    make("204", 25, 4, "booking", ["Samir Aziz", "LB"], { state: "cancelled", created: -12 }),
    make("311", -13, 2, "booking", ["Igor Pavlov", "RU"], { state: "noshow", id: "missing" }),
  ]))
  .map((booking) => ({
    ...booking,
    log: [
      {
        who: isSale(booking) ? channels[booking.channel].label : "Rohail A.",
        what: isSale(booking) ? "Booking created" : "Dates blocked",
        when: fullDay(booking.created),
      },
    ],
  }));

/* Figures */
const overlap = (booking: Booking, from: number, to: number) =>
  Math.max(0, Math.min(endOf(booking), to) - Math.max(booking.start, from));
/** Performance for the nights in [from, to). Revenue is room revenue, so it matches ADR. */
export function performance(
  bookings: Booking[],
  from: number,
  to: number,
  inScope: (booking: Booking) => boolean = () => true,
  unitCount = units.length,
) {
  const sold = bookings.filter(
    (one) => one.state === "active" && isSale(one) && !one.conflict && inScope(one),
  );
  const nights = sold.reduce((sum, one) => sum + overlap(one, from, to), 0);
  const revenue = sold.reduce((sum, one) => sum + overlap(one, from, to) * one.rate, 0);
  const available = unitCount * (to - from);
  return {
    nights,
    revenue,
    occupancy: nights / available,
    adr: nights ? revenue / nights : 0,
    revpar: revenue / available,
  };
}
export const monthStart = (back = 0) =>
  offsetOf(new Date(TODAY.getFullYear(), TODAY.getMonth() - back, 1));

/** One owner's month. Each line is rounded first, so the column always adds up. */
export function statementFor(
  bookings: Booking[],
  owner: Owner,
  monthsBack: number,
  costs: Expense[],
) {
  const from = monthStart(monthsBack);
  const to = monthStart(monthsBack - 1);
  const mine = bookings.filter(
    (one) =>
      owner.units.includes(one.unit) && one.state === "active" && isSale(one) && !one.conflict,
  );
  const part = (one: Booking) => overlap(one, from, to) * one.rate;
  const revenue = mine.reduce((sum, one) => sum + part(one), 0);
  const channelFees = Math.round(
    mine.reduce((sum, one) => sum + part(one) * terms.channelFee[one.channel], 0),
  );
  const paymentFees = Math.round(
    mine
      .filter(({ channel }) => channel === "direct" || channel === "manual")
      .reduce((sum, one) => sum + part(one) * terms.paymentFee, 0),
  );
  const managementFee = Math.round(revenue * terms.managementFee);
  const expenses = costs.filter(
    ({ unit, on, approved }) => owner.units.includes(unit) && approved && on >= from && on < to,
  );
  const expenseTotal = expenses.reduce((sum, { amount }) => sum + amount, 0);
  return {
    month: monthOf(from),
    revenue,
    channelFees,
    paymentFees,
    managementFee,
    expenses,
    expenseTotal,
    net: revenue - channelFees - paymentFees - managementFee - expenseTotal,
    nights: mine.reduce((sum, one) => sum + overlap(one, from, to), 0),
  };
}

/* Money in and out, worked out from the bookings */
export type Transaction = {
  id: string;
  on: number;
  ref: string;
  guest: string;
  type: "Charge" | "Refund" | "Hold" | "Release" | "Capture";
  method: string;
  gateway: string;
  amount: number;
  status: "Paid" | "Due" | "Held" | "Done";
};
const methods = ["Visa •••• 4242", "Mastercard •••• 5100", "Apple Pay", "Visa •••• 1881"];
export function transactionsOf(bookings: Booking[]): Transaction[] {
  return bookings
    .filter(isSale)
    .flatMap((one) => {
      const viaChannel = one.channel === "airbnb" || one.channel === "booking";
      const base = {
        ref: one.ref,
        guest: one.guest,
        method: viaChannel ? channels[one.channel].label : methods[Number(one.ref.slice(-1)) % 4],
        gateway: viaChannel ? "Channel" : "Card gateway",
      };
      const list: Transaction[] = [
        {
          ...base,
          id: `${one.ref}-1`,
          on: one.created,
          type: "Charge",
          amount: totalOf(one),
          status: one.paid ? "Paid" : "Due",
        },
      ];
      if (one.state === "cancelled")
        list.push({
          ...base,
          id: `${one.ref}-2`,
          on: one.created + 3,
          type: "Refund",
          amount: -totalOf(one),
          status: "Done",
        });
      if (one.deposit !== "none")
        list.push({
          ...base,
          id: `${one.ref}-3`,
          on: one.start,
          type: "Hold",
          amount: terms.deposit,
          status: one.deposit === "held" ? "Held" : "Done",
        });
      if (one.deposit === "released")
        list.push({
          ...base,
          id: `${one.ref}-4`,
          on: Math.min(0, endOf(one) + terms.releaseDays),
          type: "Release",
          amount: -terms.deposit,
          status: "Done",
        });
      if (one.deposit === "partly")
        list.push({
          ...base,
          id: `${one.ref}-5`,
          on: 0,
          type: "Capture",
          amount: one.captured ?? 0,
          status: "Done",
        });
      return list;
    })
    .filter(({ on }) => on <= 0)
    .sort((a, b) => b.on - a.on);
}

/* Operations */
export type Expense = {
  unit: string;
  on: number;
  label: string;
  amount: number;
  approved: boolean;
};
export const initialExpenses: Expense[] = [
  { unit: "204", on: -30, label: "Deep clean", amount: 350, approved: true },
  { unit: "311", on: -27, label: "Shower head replaced", amount: 180, approved: true },
  { unit: "712", on: -34, label: "Balcony door lock", amount: 420, approved: true },
  { unit: "309", on: -22, label: "AC filter service", amount: 250, approved: true },
  { unit: "416", on: -40, label: "Curtain track repair", amount: 160, approved: true },
  { unit: "508", on: -19, label: "Deep clean", amount: 350, approved: true },
];
export const cleaningStates = ["Dirty", "In progress", "Cleaned", "Inspected", "Ready"] as const;
export type Cleaning = (typeof cleaningStates)[number];
export type Task = {
  id: string;
  type: "Cleaning" | "Inspection" | "Maintenance" | "Restock";
  unit: string;
  title: string;
  window: string;
  who: string;
  status: Cleaning | "To do" | "In progress" | "Waiting parts" | "Done";
  due: number;
  /** When each step happened, newest first. */
  log?: { what: string; at: string }[];
  items: { label: string; done: boolean; photo?: boolean }[];
  priority?: "High" | "Normal";
  cost?: number;
  note?: string;
  booking?: string;
};
const cleanList = [
  "Strip and make the bed",
  "Bathroom and fresh towels",
  "Kitchenette and dishes",
  "Floors and balcony",
  "Restock coffee, water and toiletries",
  "Check lights, AC and Wi-Fi",
];
const clean = (
  id: string,
  unit: string,
  window: string,
  who: string,
  status: Cleaning,
  done: number,
  due = 0,
): Task => ({
  id,
  unit,
  window,
  who,
  status,
  due,
  type: "Cleaning",
  title: "Turnover clean",
  items: cleanList.map((label, index) => ({ label, done: index < done, photo: index < done - 1 })),
  log: [
    ...(done === cleanList.length ? [{ what: "Checklist finished", at: "10:52" }] : []),
    ...(done ? [{ what: `${who} started`, at: window.slice(0, 5) }] : []),
    { what: `Assigned to ${who}`, at: "Yesterday 17:30" },
  ],
});
export const initialTasks: Task[] = [
  clean("T-301", "204", "11:00–15:00", "Grace M.", "Ready", 6),
  clean("T-302", "311", "11:00–15:00", "Maria S.", "Inspected", 6),
  clean("T-303", "105", "11:30–17:00", "Grace M.", "In progress", 2),
  clean("T-304", "416", "11:00–15:00", "Joseph T.", "Dirty", 0),
  {
    id: "T-305",
    type: "Maintenance",
    unit: "610",
    title: "AC not cooling well",
    window: "By 17:00",
    who: "Joseph T.",
    status: "To do",
    due: 0,
    priority: "High",
    cost: 280,
    note: "Guest reported warm air at night. Check the filter and gas.",
    items: [
      { label: "Test cooling", done: false },
      { label: "Clean the filter", done: false },
      { label: "Photo of the thermostat", done: false },
    ],
  },
  {
    id: "T-306",
    type: "Restock",
    unit: "508",
    title: "Coffee and water",
    window: "After 12:00",
    who: "Maria S.",
    status: "To do",
    due: 0,
    items: [
      { label: "Coffee pods", done: false },
      { label: "Water, 6 bottles", done: false },
    ],
  },
  {
    id: "T-307",
    type: "Inspection",
    unit: "309",
    title: "Inspect after owner stay",
    window: "10:00–11:00",
    who: "Grace M.",
    status: "To do",
    due: 2,
    items: [
      { label: "Walk through", done: false },
      { label: "Photos of each room", done: false },
    ],
  },
  {
    id: "T-308",
    type: "Maintenance",
    unit: "712",
    title: "Balcony light out",
    window: "Any time",
    who: "Joseph T.",
    status: "Done",
    due: -1,
    priority: "Normal",
    cost: 60,
    items: [{ label: "Replace the bulb", done: true }],
  },
];
export const initialStock = [
  { item: "Bed linen sets", have: 22, need: 16 },
  { item: "Bath towels", have: 31, need: 32 },
  { item: "Coffee pods", have: 48, need: 80 },
  { item: "Toiletry kits", have: 40, need: 24 },
];

/* Messages */
export type Message = { from: "guest" | "team" | "event" | "note"; text: string; at: string };
export type Thread = {
  id: string;
  ref: string;
  via: "whatsapp" | "email" | "airbnb" | "booking";
  unread: boolean;
  who: string;
  /** What a message from the website’s contact form is about. */
  topic?: string;
  /** Closed by the team. A new message from the guest opens it again. */
  done?: boolean;
  messages: Message[];
};
export const initialThreads: Thread[] = [
  {
    id: "m1",
    ref: "Priya Nair",
    via: "whatsapp",
    unread: true,
    who: "Sana Q.",
    messages: [
      { from: "event", text: "Booking confirmed", at: "2 Dec" },
      {
        from: "team",
        text: "Hi Priya, you’re booked for 17 Dec. Please upload an ID for each guest before you arrive.",
        at: "2 Dec 10:12",
      },
      { from: "guest", text: "Hi! We land at 13:00. Could we drop our bags early?", at: "09:24" },
    ],
  },
  {
    id: "m2",
    ref: "Tom Becker",
    via: "booking",
    unread: true,
    who: "Sana Q.",
    messages: [{ from: "guest", text: "Can I pay when I arrive instead of online?", at: "08:50" }],
  },
  {
    id: "m3",
    ref: "Kenji Mori",
    via: "airbnb",
    unread: false,
    who: "Rohail A.",
    messages: [
      { from: "event", text: "Check-in guide sent", at: "Yesterday 10:00" },
      {
        from: "guest",
        text: "The studio is lovely, thank you. Is the gym open late?",
        at: "Yesterday 21:15",
      },
      {
        from: "team",
        text: "Glad to hear it. I’ll check tonight’s gym hours with the building and come back to you.",
        at: "Yesterday 21:19",
      },
      {
        from: "note",
        text: "Ask the lobby to confirm gym hours in December.",
        at: "Yesterday 21:20",
      },
    ],
  },
  {
    id: "m4",
    ref: "Chloe Martin",
    via: "airbnb",
    unread: false,
    who: "Rohail A.",
    messages: [
      { from: "event", text: "ID uploaded", at: "Yesterday 18:02" },
      {
        from: "guest",
        text: "I’ve just sent my passport. Do you need anything else?",
        at: "Yesterday 18:04",
      },
    ],
  },
  {
    id: "m5",
    ref: "Sarah Miller",
    via: "email",
    unread: false,
    who: "Hassan R.",
    messages: [
      { from: "guest", text: "When will my deposit be released?", at: "15 Dec" },
      {
        from: "team",
        text: "Hi Sarah, it releases on 18 December. There’s nothing you need to do.",
        at: "15 Dec",
      },
    ],
  },
];
export const savedReplies = [
  [
    "Check-in guide",
    "Here’s your check-in guide: the way in, your door code and the Wi-Fi. Reply here if you need anything.",
  ],
  [
    "ID reminder",
    "A quick reminder: we still need an ID for each guest before you arrive. It takes about 2 minutes.",
  ],
  ["Payment link", "Here’s your secure payment link. Your dates are held for 24 hours."],
  [
    "Early bags",
    "You’re welcome to drop your bags from 11:00. The studio itself is ready from 15:00.",
  ],
];

/* Owner leads */
export const leadStages = [
  "New",
  "Contacted",
  "Estimate sent",
  "Viewing",
  "Contract sent",
  "Onboarded",
  "Lost",
] as const;
export type Lead = {
  id: string;
  name: string;
  area: string;
  unit: string;
  source: "Website form" | "WhatsApp" | "Referral";
  stage: (typeof leadStages)[number];
  days: number;
  who: string;
  notes: string[];
  /** What happens next, and when it's due in days from today. */
  next?: { what: string; due: number; at?: string };
};
const nextSteps: Partial<Record<Lead["stage"], Lead["next"]>> = {
  New: { what: "Call back", due: 0, at: "16:00" },
  Contacted: { what: "Build an income estimate", due: 1 },
  "Estimate sent": { what: "Ask what they think of the estimate", due: 0, at: "17:30" },
  Viewing: { what: "Confirm the visit result and send the contract", due: -2 },
  "Contract sent": { what: "Chase the signed contract", due: 1 },
};
export const initialLeads: Lead[] = (
  [
    ["Huda Mansour", "Stonehenge II", "1 BR", "Website form", "New", 0],
    ["Peter Lang", "Other JVC building", "Studio", "WhatsApp", "New", 1],
    ["Aisha Karim", "Vitality Residence", "Studio", "Website form", "Contacted", 2],
    ["David Osei", "Other JVC building", "2 BR", "Referral", "Contacted", 4],
    ["Mei Lin Tan", "Stonehenge II", "Studio", "Website form", "Estimate sent", 3],
    ["Khalid Bin Saeed", "Vitality Residence", "1 BR", "Referral", "Viewing", 9],
    ["Claire Bennett", "Stonehenge II", "Studio", "WhatsApp", "Contract sent", 2],
    ["Rajesh Menon", "Vitality Residence", "Studio", "Referral", "Onboarded", 12],
    ["Ivan Kolar", "Other Dubai area", "3 BR+", "Website form", "Lost", 9],
  ] as const
).map(([name, area, unit, source, stage, days], index) => ({
  id: `L-${210 + index}`,
  name,
  area,
  unit,
  source,
  stage,
  days,
  who: index % 2 ? "Rohail A." : "Nadia K.",
  notes: [
    `Came in through ${source === "Website form" ? "the website form" : source === "Referral" ? "a referral" : source}.`,
  ],
  next: nextSteps[stage],
}));

/** Sample contact details. The numbers are placeholders and the addresses can't receive mail. */
export function contactOf(name: string) {
  const code = [...name].reduce((sum, letter) => (sum * 31 + letter.charCodeAt(0)) % 1000, 7);
  const plain = name
    .normalize("NFD")
    .replace(/[^a-zA-Z ]/g, "")
    .toLowerCase()
    .trim()
    .replace(/ +/g, ".");
  return { phone: `+971 50 000 0${String(code).padStart(3, "0")}`, email: `${plain}@example.com` };
}

/* Reviews, channels and history */
export const reviewParts = ["Cleanliness", "Location", "Check-in", "Value"] as const;
export type Review = {
  /** Out of 5, in the order of reviewParts. */
  parts: readonly number[];
  id: string;
  /** The stay it came from. */
  ref: string;
  guest: string;
  unit: string;
  channel: Channel;
  stars: number;
  on: number;
  text: string;
  reply: string;
  shown: boolean;
};
/** Each review belongs to a real stay in the data, so guest, unit, channel and date agree. */
export const initialReviews: Review[] = (
  [
    ["204", -6, 5, "Spotless, stylish, and the WhatsApp team answered within minutes.", true, true, [5, 5, 5, 5]],
    ["508", -9, 5, "Quiet building and a very comfortable bed. Check-in was simple.", false, false, [5, 4, 5, 5]],
    ["712", -14, 4, "Good location. The balcony light was not working.", true, false, [4, 5, 4, 4]],
    ["416", -20, 5, "Felt like a hotel, with more space.", false, true, [5, 5, 5, 4]],
    ["105", -26, 4, "Very clean. Wi-Fi dropped once in the evening.", false, false, [5, 4, 5, 4]],
    ["309", -31, 5, "The pool view in the morning is worth it.", true, false, [5, 5, 4, 5]],
    ["309", -4, 5, "Just like the photos. The pool was quiet in the mornings and check-in took a minute.", true, false, [5, 5, 5, 5]],
    ["309", -8, 4, "Comfortable and very clean. A second mirror would help.", true, false, [5, 4, 5, 4]],
    ["309", -16, 5, "Our second stay here this autumn, and we’ve already asked about spring.", false, false, [5, 5, 5, 5]],
    ["610", -7, 5, "We watched the sunset from the balcony every evening.", true, false, [5, 5, 5, 5]],
    ["610", -12, 4, "Lovely studio. The AC struggled a little at night.", true, false, [5, 5, 4, 4]],
    ["610", -18, 5, "Close to everything, and the team found us a late checkout.", false, false, [5, 5, 5, 5]],
    ["204", -1, 5, "The chair by the window became our favourite spot in Dubai.", false, false, [5, 4, 5, 5]],
    ["204", -13, 4, "Stylish and easy. The street is a little noisy at weekends.", true, false, [5, 3, 5, 4]],
    ["311", -1, 5, "Calm, warm and quiet. We slept better than at home.", false, false, [5, 5, 5, 5]],
    ["311", -6, 5, "We mentioned a draught by the balcony door and had a reply within minutes.", true, false, [5, 5, 5, 4]],
    ["508", -5, 5, "Small, but so well thought out. The balcony gets the sun until late.", true, false, [5, 5, 5, 5]],
    ["508", -19, 4, "Six good nights. A bigger wardrobe would make it perfect.", false, false, [5, 4, 5, 4]],
    ["712", -1, 5, "Cosy and spotless, with a proper desk for working.", false, false, [5, 4, 5, 5]],
    ["712", -8, 5, "Everything we needed was already there, down to the coffee.", true, false, [5, 4, 5, 5]],
    ["105", -4, 5, "The terrace at night is the reason to book.", false, false, [5, 5, 5, 5]],
    ["105", -6, 5, "Good kitchen, good coffee, good location.", true, false, [5, 5, 5, 5]],
    ["416", -4, 5, "The bed linen is lovely and the whole place smells fresh.", false, false, [5, 5, 5, 5]],
    ["416", -7, 4, "Comfortable for two. We’d have liked a bigger table.", true, false, [5, 4, 5, 4]],
  ] as const
).map(([unit, before, stars, text, replied, shown, parts], index) => {
  const stay = initialBookings
    .filter(
      (one) => one.unit === unit && isSale(one) && one.state === "active" && endOf(one) <= before,
    )
    .sort((a, b) => b.start - a.start)[0];
  return {
    id: `R-${index}`,
    parts,
    ref: stay.ref,
    guest: stay.guest,
    unit,
    channel: stay.channel,
    stars,
    on: endOf(stay) + 1,
    text,
    reply: replied ? `Thank you, ${stay.guest.split(" ")[0]}. We’re glad you stayed with us.` : "",
    shown,
  };
}).sort((a, b) => b.on - a.on);
export type SyncEvent = {
  id: string;
  at: string;
  channel: Channel;
  event: string;
  ok: boolean;
  detail?: string;
};
export const initialSync: SyncEvent[] = [
  {
    id: "s1",
    at: "Today 07:02",
    channel: "booking",
    event: "Rates pushed",
    ok: false,
    detail: "Booking.com rejected the rate update for Studio 610: “Room not mapped”.",
  },
  {
    id: "s2",
    at: "Today 06:58",
    channel: "airbnb",
    event: "Availability pushed",
    ok: true,
    detail: "8 listings, next 365 days.",
  },
  {
    id: "s3",
    at: "Today 06:57",
    channel: "direct",
    event: "Rates updated",
    ok: true,
    detail: "8 studios. Winter season and weekend uplift applied.",
  },
  {
    id: "s4",
    at: "Yesterday 22:41",
    channel: "booking",
    event: "Booking imported",
    ok: true,
    detail: "Jonas Weber, Studio 712. Overlaps an Airbnb booking.",
  },
  {
    id: "s5",
    at: "Yesterday 22:40",
    channel: "airbnb",
    event: "Booking imported",
    ok: true,
    detail: "Elena Petrova, Studio 712, 28 Dec, 4 nights.",
  },
  {
    id: "s6",
    at: "Yesterday 18:00",
    channel: "booking",
    event: "Rates updated",
    ok: true,
    detail: "7 of 8 rooms. Studio 610 skipped because it isn’t linked.",
  },
];
export const initialAudit: LogEntry[] = [
  { who: "Sana Q.", what: "Sent the check-in guide to Alex Gordon", when: "Today 08:15" },
  { who: "Rohail A.", what: "Blocked Studio 610: permit expired", when: "12 Dec 09:30" },
  {
    who: "Hassan R.",
    what: "Released the deposit hold for Ahmed Farouk",
    when: "12 Dec 14:02",
  },
  {
    who: "Sana Q.",
    what: "Viewed the ID of Alex Gordon. Reason: checking before approval",
    when: "15 Dec 11:47",
  },
];
export const toConfirm = [
  ["Building registration system", "The exact name, before it appears on any screen"],
  ["Management fee", "15% is a sample"],
  ["Channel and payment fees", "15% and 2.5% are samples"],
  ["VAT", "Whether it applies, and to which lines"],
  ["Security deposit", "AED 1,000, released 7 days after checkout"],
  ["ID retention", "30 days after checkout, checked by a lawyer"],
  ["Tourism Dirham filing", "The format DET expects"],
  ["Cancellation tiers", "Full refund to 7 days, 50% to 2 days, then none"],
  ["Channels", "Airbnb, Booking.com and the website"],
  ["Roles", "Who sees what, and who approves payouts"],
  ["Permit and unit numbers", "All eight are samples"],
];
