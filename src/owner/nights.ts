import { channels, day, endOf, fullDay, monthOf, shortDay, type Booking, type Channel } from "../hq/data";
import { permitDays, stepsDone, type Listing, type Mode, type OwnerBlock } from "../hq/flow";
import { privateGuest } from "../hq/flowUi";
import { ownerStays } from "./context";

/*
 * What happens in a home each night. Every picture of a home in the owner portal is drawn from
 * this: the buildings on Home, the calendar, and the small rows of windows beside a stay.
 */

/** Dates the owner blocked themselves carry the owner portal's own reference. */
const blockedLabel = ({ ref, guest }: Booking) =>
  ref.startsWith("BL-b") ? "Blocked by you" : guest === "Permit expired" ? "Blocked: permit" : guest ? `Blocked: ${guest}` : "Blocked";
/** One stay, owner stay or blocked run of dates, as the owner may see it. */
export type CalItem = { ref: string; start: number; nights: number; label: string; kind: Channel; booking?: Booking };
export function itemsFor(listing: Listing, bookings: Booking[], blocks: OwnerBlock[]): CalItem[] {
  if (listing.unitId)
    return ownerStays(bookings, [listing.unitId])
      // The team sorts out a double booking before the owner needs to hear about it.
      .filter((one) => !one.conflict)
      .map((one) => ({
        ref: one.ref,
        start: one.start,
        nights: one.nights,
        kind: one.channel,
        booking: one,
        label:
          one.channel === "owner"
            ? "Owner stay"
            : one.channel === "blocked"
              ? blockedLabel(one)
              : privateGuest(one.guest),
      }));
  return blocks
    .filter((one) => one.listingId === listing.id)
    .map((one) => ({
      ref: one.id,
      start: one.start,
      nights: one.nights,
      kind: one.kind === "owner" ? "owner" : "blocked",
      label: one.kind === "owner" ? "Owner stay" : "Blocked by you",
    }));
}

export type NightKind = "guest" | "you" | "blocked" | "open";
export type Night = { on: number; kind: NightKind; item?: CalItem };
export const kindOf = (item?: CalItem): NightKind =>
  !item ? "open" : item.kind === "owner" ? "you" : item.kind === "blocked" ? "blocked" : "guest";
/** Every night in [from, to), with whoever has it. */
export const nightsOf = (items: CalItem[], from: number, to: number): Night[] =>
  Array.from({ length: Math.max(0, to - from) }, (_, index) => {
    const on = from + index;
    const item = items.find((one) => one.start <= on && endOf(one) > on);
    return { on, item, kind: kindOf(item) };
  });
/** Two nights in a row belong to one stay, so their windows are drawn as panes of one window. */
export const sameStay = (a?: Night, b?: Night) => !!a?.item && a.item === b?.item;

/** "Thu 24 Dec: Tunde B., Airbnb, night 2 of 2". */
export const describeNight = ({ on, item, kind }: Night) => {
  if (!item) return `${fullDay(on)}: free`;
  if (kind !== "guest") return `${fullDay(on)}: ${item.label.toLowerCase()}`;
  return `${fullDay(on)}: ${item.label}, ${channels[item.kind].label}, night ${on - item.start + 1} of ${item.nights}`;
};

const longWeekday = (on: number) => day(on).toLocaleDateString("en-GB", { weekday: "long" });
export const monthName = (on: number) => monthOf(on).split(" ")[0];
/** "today", "tomorrow", "Saturday", or "26 Dec" once it's a week away. */
export const soonDay = (on: number) =>
  on === 0 ? "today" : on === 1 ? "tomorrow" : on > 1 && on < 7 ? longWeekday(on) : shortDay(on);

/** Who has a home tonight, in a few words for a label and in a sentence. */
export type Tonight = { kind: NightKind | "waiting" | "building"; alert: boolean; short: string; long: string };
export function tonightAt(listing: Listing, items: CalItem[], mode?: Mode): Tonight {
  const title = listing.content.title || "Your new listing";
  const { status } = listing;
  if (status === "Draft") {
    const done = stepsDone(listing, mode);
    return { kind: "building", alert: false, short: `Draft, ${done} of 9 steps done`, long: "" };
  }
  if (status === "Changes requested") return { kind: "waiting", alert: true, short: "Needs a few changes", long: `${title} needs a few changes before it can go live.` };
  if (status === "Submitted" || status === "In review") return { kind: "waiting", alert: false, short: "With our team for review", long: `${title} is with our team for review.` };
  const item = items.find((one) => one.start <= 0 && endOf(one) > 0);
  const kind = kindOf(item);
  const until = item ? soonDay(endOf(item)) : "";
  if (item && kind === "guest")
    return item.start === 0
      ? { kind, alert: false, short: `${item.label} arrives today`, long: `${item.label} arrives at ${title} today.` }
      : { kind, alert: false, short: `${item.label} until ${until}`, long: `${item.label} is at ${title} until ${until}.` };
  if (item && kind === "you") return { kind, alert: false, short: `You, until ${until}`, long: `You’re at ${title} until ${until}.` };
  if (status === "Blocked") {
    const expired = (permitDays(listing.content) ?? 0) < 0;
    return {
      kind: "blocked",
      alert: true,
      short: expired ? "Off sale: permit expired" : "Off sale",
      long: `${title} is off sale${expired ? " until its permit is renewed" : ""}.`,
    };
  }
  if (status === "Paused") return { kind: "blocked", alert: false, short: "Paused by you", long: `${title} is paused.` };
  if (item) return { kind, alert: false, short: `Blocked until ${until}`, long: `${title} is blocked until ${until}.` };
  const next = items.find((one) => one.start > 0);
  return {
    kind: "open",
    alert: false,
    short: next ? `Free until ${soonDay(next.start)}` : "Free, nothing booked yet",
    long: next ? `${title} is free until ${soonDay(next.start)}.` : `${title} is free, with nothing booked yet.`,
  };
}

/** The price of one night: the owner's own price for it, the weekend rate (Fri, Sat) or the usual one. */
export function rateOn({ overrides, content }: Listing, on: number) {
  const own = overrides[String(on)];
  if (own) return { rate: own, own: true };
  const weekend = [5, 6].includes(day(on).getDay());
  return { rate: weekend && content.weekend ? content.weekend : content.base, own: false };
}
