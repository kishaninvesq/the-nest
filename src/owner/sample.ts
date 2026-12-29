import type { IconName } from "../nest";

/*
 * Sample content for the owner portal: the work done in each home and what's planned next. It
 * agrees with the sample bookings, tasks, expenses and messages, and days count from today, so
 * nothing on one screen contradicts another. Replace it when the housekeeping app is connected.
 */
export type Care = {
  unit: string;
  /** Days from today. */
  on: number;
  time?: string;
  who: string;
  what: string;
  detail: string;
  icon: IconName;
  photo?: string;
};
export const care: Care[] = [
  // Pool View Studio
  { unit: "309", on: -22, who: "Joseph T.", what: "AC filter serviced", detail: "AED 250, on your November statement.", icon: "cool" },
  { unit: "309", on: -8, time: "12:40", who: "Grace M.", what: "Turnover clean", detail: "All 6 checks passed before Daan arrived.", icon: "broom", photo: "linen" },
  { unit: "309", on: -3, time: "14:30", who: "Grace M.", what: "Welcome tray for you", detail: "Coffee, dates and fresh towels, set before you came.", icon: "heart", photo: "welcome" },
  { unit: "309", on: 2, time: "10:00", who: "Grace M.", what: "Check after your stay", detail: "A walk-through and photos of each room.", icon: "eye" },
  { unit: "309", on: 3, who: "Maria S.", what: "Fresh linen for Hyun", detail: "Arrives at 16:30 for 3 nights.", icon: "bed" },
  // Sundown Studio
  { unit: "610", on: -7, time: "17:45", who: "Theo B.", what: "New balcony photos", detail: "Taken at sunset, now first on your listing.", icon: "camera", photo: "dubai-dusk" },
  { unit: "610", on: 0, time: "by 17:00", who: "Joseph T.", what: "AC check", detail: "A guest felt warm air at night. He’s testing the filter and gas.", icon: "wrench" },
  { unit: "610", on: 8, who: "Joseph T.", what: "Full AC service", detail: "Blocked for 2 nights so guests aren’t disturbed.", icon: "cool" },
  // Sunlit Designer Studio
  { unit: "204", on: -30, who: "Grace M.", what: "Deep clean", detail: "AED 350, on your November statement.", icon: "broom" },
  { unit: "204", on: -5, time: "09:00", who: "Grace M.", what: "Deep clean", detail: "Oven, grout and balcony glass included.", icon: "sparkle", photo: "sunlit" },
  { unit: "204", on: 0, time: "10:52", who: "Grace M.", what: "Ready for Alex", detail: "Cleaned and restocked. All 6 checks passed.", icon: "check" },
  { unit: "204", on: 3, who: "Maria S.", what: "Checkout clean", detail: "Alex leaves by 11:00.", icon: "broom" },
  // Sage & Sand Studio
  { unit: "311", on: -27, who: "Joseph T.", what: "Shower head replaced", detail: "AED 180, on your November statement.", icon: "wrench" },
  { unit: "311", on: -3, time: "16:02", who: "Grace M.", what: "Balcony seal replaced", detail: "No more draught. A photo is in your messages.", icon: "wrench", photo: "sage" },
  { unit: "311", on: 0, time: "12:15", who: "Maria S.", what: "Ready for Priya", detail: "Inspected. A quiet floor, and a card for the anniversary.", icon: "heart" },
  { unit: "311", on: 2, who: "Maria S.", what: "Fresh linen for Seán", detail: "Same-day turnover, 11:00 to 15:00.", icon: "bed" },
  // Ivory Balcony Studio
  { unit: "508", on: -19, who: "Grace M.", what: "Deep clean", detail: "AED 350, on your November statement.", icon: "sparkle", photo: "ivory" },
  { unit: "508", on: -2, time: "13:20", who: "Maria S.", what: "Ready for Marta", detail: "Cleaned, with the sofa turned to the balcony.", icon: "check" },
  { unit: "508", on: 0, time: "after 12:00", who: "Maria S.", what: "Coffee and water restocked", detail: "Coffee pods and 6 bottles of water.", icon: "kitchen", photo: "welcome" },
  { unit: "508", on: 3, who: "Grace M.", what: "Checkout clean", detail: "Marta leaves by 11:00.", icon: "broom" },
  // Oak House and The Terrace
  { unit: "712", on: -34, who: "Joseph T.", what: "Balcony lock replaced", detail: "AED 420, on your November statement.", icon: "lock" },
  { unit: "712", on: -1, time: "15:10", who: "Joseph T.", what: "Balcony light fixed", detail: "A guest told us, and we changed it the next day.", icon: "wrench", photo: "owner" },
  { unit: "712", on: 4, who: "Maria S.", what: "Checkout clean", detail: "Kenji leaves by 11:00.", icon: "broom" },
  { unit: "105", on: -4, time: "12:30", who: "Grace M.", what: "Ready for Lena", detail: "All 6 checks passed.", icon: "check", photo: "terrace" },
  { unit: "105", on: 0, time: "11:30", who: "Grace M.", what: "Turnover clean", detail: "Under way now. Tom arrives at 18:00.", icon: "broom" },
  // Soft Linen Studio
  { unit: "416", on: -40, who: "Joseph T.", what: "Curtain track repaired", detail: "AED 160, on your November statement.", icon: "wrench" },
  { unit: "416", on: -3, time: "13:05", who: "Joseph T.", what: "Ready for Omar", detail: "Cleaned and restocked.", icon: "check", photo: "linen" },
  { unit: "416", on: 0, time: "11:00", who: "Joseph T.", what: "Turnover clean", detail: "Chloe arrives tomorrow for 3 nights.", icon: "broom" },
  { unit: "416", on: 4, who: "Maria S.", what: "Fresh linen", detail: "Between two stays.", icon: "bed" },
];

/** The people an owner deals with, and what they look after. */
export const ownerTeam = [
  { name: "Rohail A.", role: "General manager", helps: "Bookings, prices and permits" },
  { name: "Grace M.", role: "Housekeeping", helps: "Cleaning, linen and repairs" },
  { name: "Hassan R.", role: "Finance", helps: "Statements and payouts" },
] as const;

/** Pictures behind the sample attachments, by file name. */
export const samplePictures: Record<string, string> = {
  "welcome-tray-309.jpg": "welcome",
  "balcony-seal-311.jpg": "sage",
};
/** What owners most often write about, and how each message starts. */
export const topics: [string, IconName, string][] = [
  ["A repair", "wrench", "Something needs fixing at "],
  ["My next stay", "bed", "I’d like to stay from "],
  ["A payout or statement", "wallet", "I have a question about my statement for "],
  ["Prices and dates", "tag", "Could you look at the price for "],
];
