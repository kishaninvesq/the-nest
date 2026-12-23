import { whatsapp } from "./nest";

/*
 * Everything factual on the Contact page comes from here. Hours, people, languages and answers
 * need the client's confirmation; the full list is `contactToConfirm` at the end of this file.
 */
export const contactPhone = "+971 50 269 6659";
export const phoneLink = `tel:${contactPhone.replace(/\s/g, "")}`;
export const contactEmail = "stay@thenest.ae";
export const partnerEmail = "stay@thenest.ae";
export const hours = { from: 8, until: 23 };
export const clock = (hour: number) => `${String(hour).padStart(2, "0")}:00`;
export const languages = ["English", "العربية", "Hindi"];
/**
 * True while someone answers the phone after the desk closes. Turning it off changes the headline
 * to "Your concierge in JVC." and takes away every promise of help at night.
 */
export const nightLine = true;
/** The measured WhatsApp reply time. The page promises one working day while this is null. */
export const replyMinutes = null as number | null;

export type Person = { name: string; role: string; speaks: string[]; photo?: string };
export type Team = { onToday: Person[]; ownerLead: Person };
/** Real people who agreed to be shown. The page works without them while this is null. */
export const team = null as Team | null;
const rohail = { name: "Rohail", role: "Owner lead", speaks: ["English", "Hindi"] };
/** Stands in for the team at ?state=team, so the design can be reviewed. Never shown otherwise. */
export const sampleTeam: Team = {
  onToday: [
    { name: "Sana", role: "Guest concierge", speaks: ["English", "العربية"] },
    rohail,
    { name: "Nikhil", role: "Studios and repairs", speaks: ["English", "Hindi"] },
  ],
  ownerLead: rohail,
};

/** What the desk's status shows at a given moment, always in Dubai time. */
export function deskAt(now: Date) {
  const time = new Intl.DateTimeFormat("en-GB", {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Asia/Dubai",
  }).format(now);
  const hour = Number(time.slice(0, 2));
  return { time, open: hour >= hours.from && hour < hours.until };
}

export const askConcierge = (about = "") =>
  whatsapp(`Hi The Nest, ${about || "I have a question about…"}`);

/* Sending */
export type TopicId = "stay" | "owner" | "general";
export const topicNames: Record<TopicId, string> = {
  stay: "Planning a stay",
  owner: "Owns a property",
  general: "General message",
};
export type SiteMessage = {
  ref: string;
  topic: TopicId;
  name: string;
  email: string;
  phone: string;
  reply: "WhatsApp" | "Email";
  /** The topic's own answers, as label and value. */
  details: [string, string][];
  message: string;
};
const key = "nest:messages";
/** Messages sent from this browser tab. Nest HQ shows them in the Inbox and in Leads. */
export function siteMessages(): SiteMessage[] {
  try {
    return JSON.parse(sessionStorage.getItem(key) ?? "[]") as SiteMessage[];
  } catch {
    return [];
  }
}
/**
 * At launch this posts to the server, which runs the background spam check and files the message
 * under Inbox (guests) or Leads (owners). Until then it stays in this tab. Throws when offline.
 */
export async function sendMessage(message: Omit<SiteMessage, "ref">): Promise<SiteMessage> {
  await new Promise((resolve) => setTimeout(resolve, 900));
  if (!navigator.onLine) throw new Error("offline");
  const sent = siteMessages();
  const filed = { ...message, ref: `C-${1042 + sent.length}` };
  try {
    sessionStorage.setItem(key, JSON.stringify([...sent, filed]));
  } catch {
    // Private browsing can refuse storage. The confirmation still works without it.
  }
  return filed;
}

/** Turns "050 123 4567" or "+971 050 123 4567" into its international form, and gives "" if the number can't be right. */
export function fullNumber(typed: string) {
  const digits = typed.replace(/[\s().-]/g, "").replace(/^00/, "+").replace(/^\+9710/, "+971");
  const number = /^0?5\d{8}$/.test(digits) ? `+971${digits.replace(/^0/, "")}` : digits;
  return /^\+[1-9]\d{7,14}$/.test(number) ? number : "";
}

/** Shown on ?view=spec for the client to sign off. */
export const contactToConfirm = [
  ["Night line", "Whether someone answers calls after 23:00. The headline and card 1 depend on it"],
  ["Phone number", "Calls and WhatsApp use the same number. Confirm that’s intended"],
  ["Desk hours", "08:00–23:00 every day. Elsewhere the site says the concierge is there 24/7"],
  ["Reply time", "The measured WhatsApp average. The page says one working day until then"],
  [
    "Team",
    "Names, roles, languages, photos and written consent. Hidden until supplied; see ?state=team",
  ],
  ["Manager’s quote", "A line in their own words for “The people answering you”, if wanted"],
  ["Languages", "English, Arabic and Hindi, shown on the hero"],
  ["Partnership email", "Press and partners write to stay@thenest.ae for now"],
  ["Quick fixes", "All six answers, checked against the real locks, water heaters and lift cards"],
  ["Emergency numbers", "Police 999, ambulance 998, fire 997, checked before launch"],
  ["Owner calls", "Who takes the 15-minute calls, and when. Slots are 10:00–18:00 as a sample"],
  ["Office", "An address and whether visits are welcome. Left off the map until then"],
  ["Contact photos", "A concierge scene at least 2800 px wide. The current tray photo is 636 px"],
  [
    "Contact forms",
    "Not connected yet. Messages stay in the browser tab and show in Nest HQ there",
  ],
];
