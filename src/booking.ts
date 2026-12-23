import { exactPrice, studios, type Currency, type Studio } from "./nest";

/*
 * Every figure the booking journey shows comes from here. All of it is sample data until the
 * client confirms it; the full list is `journeyToConfirm` at the end of this file.
 */
export const fees = {
  cleaning: 150,
  tourismPerNight: 10,
  deposit: 1000,
  depositReleaseDays: 7,
};
export const stayRules = {
  sleeps: 2,
  minNights: 2,
  checkInFrom: "15:00",
  checkInUntil: "23:00",
  checkOutBy: "11:00",
  guideSentAt: "10:00",
  idDeadlineHours: 48,
  idRetentionDays: 30,
  fullRefundDays: 7,
  halfRefundDays: 2,
  refundWorkingDays: "5–10",
};
export const hold = { minutes: 15, extendMinutes: 10, warnSeconds: 120 };
export const gateway = "our payment partner";
export const sampleRating = { average: "4.9", count: 32 };
export const extras = [
  {
    id: "early",
    title: "Early check-in",
    copy: "Arrive from 12:00 instead of 15:00.",
    price: 75,
    img: "sunlit",
    position: "62% 50%",
  },
  {
    id: "late",
    title: "Late checkout",
    copy: "Keep the studio until 14:00 on your last day.",
    price: 75,
    img: "linen",
    position: "90% 50%",
  },
  {
    id: "transfer",
    title: "Airport transfer",
    copy: "A driver meets you at DXB arrivals. One way, up to 2 guests.",
    price: 180,
    img: "dubai-dusk",
    position: "20% 50%",
  },
  {
    id: "grocery",
    title: "Welcome grocery pack",
    copy: "Coffee, milk, bread, eggs, fruit and water, ready when you arrive.",
    price: 95,
    img: "welcome",
    position: "30% 50%",
  },
];

/** Opens directions to a building in Google Maps. */
export const directions = (building: string) =>
  `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(`${building}, Jumeirah Village Circle, Dubai`)}`;

export const driveTimes: [string, number][] = [
  ["Dubai Marina", 15],
  ["Mall of the Emirates", 15],
  ["Downtown Dubai", 25],
  ["DXB Airport", 35],
];

/* Dates */
export type DateRange = { start: Date | null; end: Date | null };
export type Stay = { start: Date; end: Date };
export const emptyRange: DateRange = { start: null, end: null };
export const addDays = (d: Date, offset: number) =>
  new Date(d.getFullYear(), d.getMonth(), d.getDate() + offset);
export const startOfMonth = (d: Date, offset = 0) =>
  new Date(d.getFullYear(), d.getMonth() + offset, 1);
export const today = () => addDays(new Date(), 0);
const dayNumber = (d: Date) => Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000;
export const dayKey = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
export const fromKey = (key: string) => {
  const [year, month, day] = key.split("-").map(Number);
  return new Date(year, month - 1, day);
};
export const nightsIn = ({ start, end }: DateRange) =>
  start && end ? dayNumber(end) - dayNumber(start) : 0;
const formatter = (options: Intl.DateTimeFormatOptions) => {
  const format = new Intl.DateTimeFormat("en-GB", options);
  return (d: Date) => format.format(d).replace(",", "");
};
export const shortDate = formatter({ day: "numeric", month: "short" });
export const spokenDate = formatter({ day: "numeric", month: "long", year: "numeric" });
export const monthName = formatter({ month: "long", year: "numeric" });
export const dayAndDate = formatter({ weekday: "short", day: "numeric", month: "short" });
export const fullDate = formatter({
  weekday: "short",
  day: "numeric",
  month: "short",
  year: "numeric",
});
/** "12–15 Mar", or "30 Mar – 2 Apr" across months. */
export const stayDates = ({ start, end }: Stay) =>
  start.getMonth() === end.getMonth()
    ? `${start.getDate()}–${shortDate(end)}`
    : `${shortDate(start)} – ${shortDate(end)}`;
export const longStay = ({ start, end }: Stay) => `${dayAndDate(start)} → ${fullDate(end)}`;
export const isStay = (range: DateRange): range is Stay => !!range.start && !!range.end;

/* Guests */
export type Guests = { adults: number; children: number; infants: number; pets: boolean };
export const oneAdult: Guests = { adults: 1, children: 0, infants: 0, pets: false };
export const count = (value: number, one: string, many = `${one}s`) =>
  `${value} ${value === 1 ? one : many}`;
export function guestSummary({ adults, children, infants, pets }: Guests) {
  return [count(adults + children, "guest"), infants > 0 && count(infants, "infant"), pets && "pet"]
    .filter(Boolean)
    .join(", ");
}
/** Written out in full, e.g. "1 adult, 1 child and a pet". */
export function guestDetail({ adults, children, infants, pets }: Guests) {
  const parts = [count(adults, "adult")];
  if (children) parts.push(count(children, "child", "children"));
  if (infants) parts.push(count(infants, "infant"));
  if (pets) parts.push("a pet");
  return new Intl.ListFormat("en-GB").format(parts);
}

/* Studios */
export const studioNumber = (studio: Studio) =>
  `No. ${String(studios.findIndex(({ id }) => id === studio.id) + 1).padStart(2, "0")}`;
export const slugOf = (studio: Studio) =>
  studio.name
    .toLowerCase()
    .replace(/&/g, "and")
    .replace(/[^a-z]+/g, "-");
export const studioBySlug = (slug: string) => studios.find((studio) => slugOf(studio) === slug);
export const studioPath = (studio: Studio) => `/stays/${slugOf(studio)}`;

export const buildingPath = (building: string) =>
  `/stays/${building.toLowerCase().replace(/ /g, "-")}`;

/** Sample availability: each studio is booked for four nights in every nineteen. */
export const isBooked = (studio: Studio, night: Date) =>
  (dayNumber(night) + studios.findIndex(({ id }) => id === studio.id) * 5) % 19 < 4;
export function isFree(studio: Studio, { start, end }: Stay) {
  for (let night = start; night < end; night = addDays(night, 1))
    if (isBooked(studio, night)) return false;
  return true;
}
export function nextFree(studio: Studio, from: Date, nights: number): Stay {
  const length = Math.max(stayRules.minNights, nights);
  for (let start = from; ; start = addDays(start, 1)) {
    const stay = { start, end: addDays(start, length) };
    // A longer stay than any gap falls back to the first free short one.
    if (isFree(studio, stay)) return stay;
    if (nightsIn({ start: from, end: start }) > 60) return nextFree(studio, from, 2);
  }
}

/* Prices */
export type PriceRow = { label: string; amount: number; help: string };
export function quote(
  studio: Studio,
  nights: number,
  extraIds: string[] = [],
  currency: Currency = "AED",
) {
  const rows: PriceRow[] = [
    {
      label: `${exactPrice(studio.aed, currency)} × ${count(nights, "night")}`,
      amount: studio.aed * nights,
      help: "The nightly rate for this studio, for every night of your stay.",
    },
    {
      label: "Cleaning fee",
      amount: fees.cleaning,
      help: "Charged once per stay. Covers housekeeping, fresh linen and towels.",
    },
    {
      label: `Tourism Dirham (AED ${fees.tourismPerNight} × ${nights})`,
      amount: fees.tourismPerNight * nights,
      help: "A Dubai government fee, charged per studio per night. We pass it on in full.",
    },
    ...extras
      .filter(({ id }) => extraIds.includes(id))
      .map((extra) => ({ label: extra.title, amount: extra.price, help: extra.copy })),
  ];
  return { rows, total: rows.reduce((sum, { amount }) => sum + amount, 0) };
}

/* Cancellation */
export const cancellation = (start: Date) => ({
  freeUntil: addDays(start, -stayRules.fullRefundDays),
  halfUntil: addDays(start, -stayRules.halfRefundDays),
});
export function refundFor(paid: number, start: Date) {
  const { freeUntil, halfUntil } = cancellation(start);
  const now = today();
  if (now <= freeUntil) return paid;
  return now <= halfUntil ? Math.round(paid / 2) : 0;
}
export function cancellationLine(start: Date) {
  const { freeUntil, halfUntil } = cancellation(start);
  const now = today();
  if (now <= freeUntil) return `Free cancellation until ${shortDate(freeUntil)}`;
  if (now <= halfUntil) return `50% refund until ${shortDate(halfUntil)}`;
  return "No refund this close to arrival";
}

/* Bookings */
export type Person = { first: string; last: string };
export type Lead = Person & { email: string; dial: string; phone: string; country: string };
export type Draft = {
  slug: string;
  /** When the hold on the dates runs out, in epoch milliseconds. */
  holdUntil: number;
  extras: string[];
  arrival: string;
  lead: Lead;
  forOther: boolean;
  other: Person;
  second: Person;
  requests: string;
  offers: boolean;
  /** How far the guest has got: 1 stay, 2 details, 3 payment. */
  reached: 1 | 2 | 3;
};
export const nobody: Person = { first: "", last: "" };
export const newDraft = (slug: string): Draft => ({
  slug,
  holdUntil: Date.now() + hold.minutes * 60000,
  extras: [],
  arrival: "",
  lead: { ...nobody, email: "", dial: "+971", phone: "", country: "" },
  forOther: false,
  other: nobody,
  second: nobody,
  requests: "",
  offers: false,
  reached: 1,
});
export type Booking = {
  ref: string;
  slug: string;
  start: string;
  end: string;
  guests: Guests;
  extras: string[];
  people: Person[];
  email: string;
  phone: string;
  paid: number;
  method: string;
  bookedOn: string;
  idsReceived: boolean;
  cancelled?: { refund: number };
  changeRequest?: { start: string; end: string; difference: number };
};
export const bookingStay = (booking: Booking): Stay => ({
  start: fromKey(booking.start),
  end: fromKey(booking.end),
});
export const personName = ({ first, last }: Person, index: number) =>
  `${first} ${last}`.trim() || `Guest ${index + 1}`;

export const sampleLead: Lead = {
  first: "Sarah",
  last: "Miller",
  email: "sarah@email.com",
  dial: "+971",
  phone: "50 123 4567",
  country: "United Kingdom",
};
export const sampleStay = (studio: Studio) => nextFree(studio, addDays(today(), 45), 3);
/** Always findable, so the pages after payment can be opened without booking first. */
export function sampleBooking(): Booking {
  const studio = studios[0];
  const { start, end } = sampleStay(studio);
  return {
    ref: "TN-48213",
    slug: slugOf(studio),
    start: dayKey(start),
    end: dayKey(end),
    guests: { ...oneAdult, adults: 2 },
    extras: [],
    people: [
      { first: sampleLead.first, last: sampleLead.last },
      { first: "Daniel", last: "Khan" },
    ],
    email: sampleLead.email,
    phone: `${sampleLead.dial} ${sampleLead.phone}`,
    paid: quote(studio, nightsIn({ start, end })).total,
    method: "Visa ending 4242",
    bookedOn: dayKey(today()),
    idsReceived: false,
  };
}

/** Shown on ?view=spec for the client to sign off. */
export const journeyToConfirm = [
  ["Fees", "Cleaning AED 150 per stay and Tourism Dirham AED 10 per night"],
  ["VAT", "Not shown. Add a row to the price breakdown if it applies"],
  ["Security deposit", "AED 1,000 hold at check-in, released within 7 days after checkout"],
  ["Cancellation policy", "Full refund until 7 days before, 50% until 2 days before, then none"],
  ["Refund timing", "5–10 working days back to the original card"],
  ["Minimum stay", "2 nights, all year and for every studio"],
  ["Check-in and checkout", "15:00–23:00 and by 11:00; guide sent at 10:00 on arrival day"],
  ["ID upload", "Deadline 48 hours before arrival; files deleted after 30 days"],
  ["Legal wording", "The privacy text about UAE data protection law, checked by a lawyer"],
  ["Extras", "Which of the four are offered, and their prices"],
  ["Payment gateway", "Stripe, Telr or Network International"],
  ["Unit permits", "No numbers supplied yet, so each studio says “number pending”"],
  ["Studio facts", "38 m², 1 bath, 300 Mbps Wi-Fi, and the full list of amenities per studio"],
  ["House rules", "No parties, no smoking, two guests, and what happens with pets"],
  ["Drive times", "All four distances on the studio page"],
  ["Ratings", "4.9 from 32 reviews, the four category scores and all sample reviews"],
  ["Availability", "Booked nights are a repeating sample pattern"],
];
