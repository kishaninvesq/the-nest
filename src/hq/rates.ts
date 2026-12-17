import { day, type Unit } from "./data";
import type { useHq } from "./store";

/** The price for one night: a hand-set rate wins, otherwise the active rules apply in order. */
export function rateFor(
  { rates, rules }: Pick<ReturnType<typeof useHq>, "rates" | "rules">,
  unit: Unit,
  date: number,
) {
  const own = rates[`${unit.id}:${date}`] ?? {};
  const on = (id: string) => rules.find((rule) => rule.id === id)?.on;
  const weekdayIndex = day(date).getDay();
  let rate = unit.rate;
  // 20 December to 5 January is 3 to 19 days from the sample "today".
  if (on("season") && date >= 3 && date <= 19) rate *= 1.2;
  if (on("weekend") && (weekdayIndex === 5 || weekdayIndex === 6)) rate *= 1.1;
  if (on("last") && date >= 0 && date < 3) rate *= 0.9;
  return {
    rate: own.rate ?? Math.round(rate / 5) * 5,
    min: own.min ?? 2,
    closed: own.closed ?? false,
    edited: own.rate !== undefined || own.min !== undefined || own.closed !== undefined,
  };
}
