import { day, type Unit } from "./data";
import type { Rule, useHq } from "./store";

const isWeekend = (date: number) => [5, 6].includes(day(date).getDay());
/** Whether a rule changes the price of one night. Weekly discounts apply to a stay, not a night. */
export const ruleApplies = ({ kind, from = 0, to = 0 }: Rule, date: number) =>
  kind === "dates"
    ? date >= from && date <= to
    : kind === "weekend"
      ? isWeekend(date)
      : kind === "soon" && date >= 0 && date < 3;

/** The price for one night: a hand-set rate wins, otherwise the active rules apply in order. */
export function rateFor(
  { rates, rules }: Pick<ReturnType<typeof useHq>, "rates" | "rules">,
  unit: Unit,
  date: number,
) {
  const own = rates[`${unit.id}:${date}`] ?? {};
  const active = rules.filter((rule) => rule.on && ruleApplies(rule, date));
  const rate = active.reduce((price, { change }) => price * (1 + change / 100), unit.rate);
  return {
    rate: own.rate ?? Math.round(rate / 5) * 5,
    /** Nights a rule puts the price up are the ones in demand. */
    busy: active.some(({ change }) => change > 0),
    min: own.min ?? 2,
    closed: own.closed ?? false,
    edited: own.rate !== undefined || own.min !== undefined || own.closed !== undefined,
  };
}
