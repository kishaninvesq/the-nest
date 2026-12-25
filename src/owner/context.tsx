import { createContext, useContext, type ReactNode } from "react";
import { aed, endOf, isSale, monthOf, monthStart, statementFor, terms, unitById, type Booking, type Owner } from "../hq/data";
import { flow, listingsOf, maskIban, unitsOf, type FlowState, type Listing, type OwnerAccount } from "../hq/flow";
import { useHq } from "../hq/store";

export type OwnerCtx = {
  me: OwnerAccount;
  state: FlowState;
  listings: Listing[];
  /** HQ units this owner's live listings sell. Bookings and money come from these. */
  unitIds: string[];
  /** The same owner in the shape HQ's statements use. */
  legacy: Owner;
  /** An admin looking through "View as owner". Nothing can be changed. */
  readOnly: boolean;
  viewer: string;
  /** Runs a change, or explains why it can't in a read-only view. */
  act: (run: () => void) => void;
  who: string;
};
const Ctx = createContext<OwnerCtx | null>(null);
export function OwnerProvider({ value, children }: { value: OwnerCtx; children: ReactNode }) {
  return <Ctx value={value}>{children}</Ctx>;
}
export function useOwner() {
  const value = useContext(Ctx);
  if (!value) throw new Error("useOwner needs an OwnerProvider");
  return value;
}
/** viewer: the HQ person looking in. editing: they came to fill in a property for the owner. */
export function useOwnerValue(state: FlowState, me: OwnerAccount, viewer: string, editing = false): OwnerCtx {
  const { showToast } = useHq();
  const unitIds = unitsOf(state, me.id);
  const readOnly = !!viewer && !editing;
  return {
    me,
    state,
    listings: listingsOf(state, me.id).filter(({ status }) => status !== "Archived"),
    unitIds,
    legacy: { id: me.id, name: me.name, since: me.since ?? "", bank: maskIban(me.app.payout.iban), units: unitIds },
    readOnly,
    viewer,
    who: viewer || me.name,
    act: (run) =>
      readOnly ? showToast({ message: "This is a read-only view of the owner’s portal. Nothing was changed." }) : run(),
  };
}

/* Money as the owner sees it */
export const feeOf = (booking: Pick<Booking, "rate" | "nights" | "channel">) => {
  const gross = booking.rate * booking.nights;
  const channel = Math.round(gross * (terms.channelFee[booking.channel] ?? 0));
  const payment = booking.channel === "direct" || booking.channel === "manual" ? Math.round(gross * terms.paymentFee) : 0;
  const management = Math.round(gross * terms.managementFee);
  return { gross, channel, payment, management, net: gross - channel - payment - management };
};
export type OwnerMonth = {
  back: number;
  month: string;
  gross: number;
  fees: number;
  expenses: number;
  net: number;
  nights: number;
  status: "Draft" | "Approved" | "Paid";
  paidOn?: string;
  sample: boolean;
};
const paidOn = (back: number) => {
  const date = new Date(2026, 11 - back + 1, 10);
  return date.toLocaleDateString("en-GB", { day: "numeric", month: "short" });
};
/**
 * One month for the owner. Bookings in the sample start on 1 October, so earlier months are a
 * steady estimate from the nightly rates, marked as samples.
 */
export function ownerMonth(bookings: Booking[], legacy: Owner, back: number, expenses: Parameters<typeof statementFor>[3]): OwnerMonth {
  const status = back === 0 ? "Draft" : back === 1 ? "Approved" : "Paid";
  if (back <= 2) {
    const one = statementFor(bookings, legacy, back, expenses);
    return {
      back,
      month: one.month,
      gross: one.revenue,
      fees: one.channelFees + one.paymentFees + one.managementFee,
      expenses: one.expenseTotal,
      net: one.net,
      nights: one.nights,
      status,
      paidOn: status === "Paid" ? paidOn(back) : undefined,
      sample: false,
    };
  }
  const gross = legacy.units.reduce((sum, id, index) => sum + unitById(id).rate * (17 + ((back * 7 + index * 5) % 8)), 0);
  const fees = Math.round(gross * (terms.managementFee + 0.11));
  const spent = legacy.units.length * (back % 2 ? 180 : 95);
  return {
    back,
    month: monthOf(monthStart(back)),
    gross,
    fees,
    expenses: spent,
    net: gross - fees - spent,
    nights: legacy.units.reduce((sum, _, index) => sum + 17 + ((back * 7 + index * 5) % 8), 0),
    status: "Paid",
    paidOn: paidOn(back),
    sample: true,
  };
}
/** Stays the owner can see: sales and owner stays on their units, never anyone's details. */
export const ownerStays = (bookings: Booking[], unitIds: string[]) =>
  bookings.filter((one) => unitIds.includes(one.unit) && one.state === "active").sort((a, b) => a.start - b.start);
export const upcomingSales = (bookings: Booking[], unitIds: string[]) =>
  ownerStays(bookings, unitIds).filter((one) => isSale(one) && endOf(one) > 0 && !one.conflict);
export const nextPayout = { date: "10 Jan 2027", label: (amount: number) => aed(amount) };
export const leaveViewAs = () => {
  sessionStorage.removeItem("nest-view-as");
  sessionStorage.removeItem("nest-view-as-mode");
};
export const signOut = () => {
  leaveViewAs();
  flow.signIn(null);
};
