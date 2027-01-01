import { useSyncExternalStore } from "react";
import { imageAlts, photo, studios } from "../nest";
import type { IconName } from "../nest";
import { buildings, fromInput, inputDay, owners as legacyOwners, unitById, units, type Unit } from "./data";
import type { Notify } from "./notify";
import type { Tone } from "./ui";

/*
 * The owner journey: applications, owner accounts and property listings. Both the owner portal
 * (/owner) and HQ (/hq) read this one store, and it is kept in the browser's storage, so an
 * application sent in one tab shows up for the admin in the other. Nothing leaves the device.
 */

/* ───────────── Status models (the same names on every pill, filter and email) ───────────── */
export const ownerStatuses = [
  "Applied",
  "In review",
  "Info requested",
  "Approved",
  "Suspended",
  "Closed",
  "Rejected",
] as const;
export type OwnerStatus = (typeof ownerStatuses)[number];
export const listingStatuses = [
  "Draft",
  "Submitted",
  "In review",
  "Changes requested",
  "Live",
  "Paused",
  "Blocked",
  "Archived",
] as const;
export type ListingStatus = (typeof listingStatuses)[number];

type Look = { tone: Tone; icon: IconName; owner: string; admin: string };
/** Each status says what it means, in the owner's words and in the team's. */
export const ownerLook: Record<OwnerStatus, Look> = {
  Applied: {
    tone: "info",
    icon: "document",
    owner: "Applied: we’ve got your application and will start checking it soon.",
    admin: "Applied: waiting for someone to start the review.",
  },
  "In review": {
    tone: "info",
    icon: "clock",
    owner: "In review: our team is checking your documents. Usually 1–2 working days.",
    admin: "In review: a reviewer has opened the application.",
  },
  "Info requested": {
    tone: "warning",
    icon: "alert",
    owner: "Info requested: we need one more thing from you before we can decide.",
    admin: "Info requested: waiting for the owner to send what was asked for.",
  },
  Approved: {
    tone: "success",
    icon: "check",
    owner: "Approved: you can add and manage your properties.",
    admin: "Approved: an active owner who can add and manage listings.",
  },
  Suspended: {
    tone: "error",
    icon: "lock",
    owner: "Suspended: your listings are hidden for now. Message the team to find out more.",
    admin: "Suspended: the owner can sign in but listings are hidden and payouts are held.",
  },
  Closed: {
    tone: "neutral",
    icon: "close",
    owner: "Closed: this owner account has ended.",
    admin: "Closed: the agreement has ended. Records are kept.",
  },
  Rejected: {
    tone: "error",
    icon: "close",
    owner: "Not approved: we couldn’t accept this application.",
    admin: "Rejected: the application was declined with a reason.",
  },
};
export const listingLook: Record<ListingStatus, Look> = {
  Draft: {
    tone: "neutral",
    icon: "edit",
    owner: "Draft: only you can see it. Finish the steps and send it for review.",
    admin: "Draft: the owner is still filling it in.",
  },
  Submitted: {
    tone: "info",
    icon: "document",
    owner: "Submitted: it’s with our team. We reply within 2 working days.",
    admin: "Submitted: waiting for a reviewer.",
  },
  "In review": {
    tone: "info",
    icon: "clock",
    owner: "In review: we’re checking the details, photos and permit.",
    admin: "In review: a reviewer has opened it.",
  },
  "Changes requested": {
    tone: "warning",
    icon: "alert",
    owner: "Changes requested: open it to see what we asked for, then send it again.",
    admin: "Changes requested: waiting for the owner to fix the comments.",
  },
  Live: {
    tone: "success",
    icon: "check",
    owner: "Live: guests can find and book it on the website and channels.",
    admin: "Live: on sale on the website and every linked channel.",
  },
  Paused: {
    tone: "neutral",
    icon: "clock",
    owner: "Paused: hidden from guests until you resume it. Existing bookings stay.",
    admin: "Paused by the owner. Existing bookings stay.",
  },
  Blocked: {
    tone: "error",
    icon: "lock",
    owner: "Blocked: off sale until the issue is fixed, often an expired permit.",
    admin: "Blocked by the team or by an expired permit.",
  },
  Archived: {
    tone: "neutral",
    icon: "close",
    owner: "Archived: no longer listed.",
    admin: "Archived: kept for records only.",
  },
};

/* ───────────── Types ───────────── */
export type Mode = "Fully managed" | "Self-managed";
export const modeHint: Record<Mode, string> = {
  "Fully managed": "The Nest sets prices and availability. The owner mostly views.",
  "Self-managed": "The owner sets prices, minimum stays and blocks dates.",
};
export type StepKey = "about" | "identity" | "property" | "payout" | "agreement" | "review";
/** The papers an invite can ask for. */
export type PaperKey = "identity" | "licence" | "bank" | "deed" | "permit";
/** Who adds one: the owner before they apply, the team with the invite, or nobody yet. */
export type PaperBy = "owner" | "team" | "later";
export type Application = {
  about: {
    type: "Individual" | "Company";
    legalName: string;
    nationality: string;
    language: string;
    company: string;
    licence: string;
  };
  identity: { kind: "Emirates ID" | "Passport"; front: string; back: string; passport: string };
  /** The deed and the permit are only here when an invite asked for them. They move on to the first listing. */
  property: { units: string; areas: string; rented: string; furnished: string; deed?: string; permit?: string };
  payout: { bank: string; holder: string; iban: string; currency: string; later: boolean };
  agreement: { name: string; agreed: boolean; signedOn?: number };
  /** What the team settled in the invite. Missing for owners who signed up by themselves. */
  papers?: Partial<Record<PaperKey, PaperBy>>;
};
export type OwnerInvite = {
  token: string;
  via: "Email" | "WhatsApp";
  by: string;
  /** The date it was sent, as a date field has it. */
  on: string;
  /** They opened the link and have an account now. */
  joined?: boolean;
};
export type InfoRequest = { items: string[]; message: string; step: StepKey; day: number; done?: boolean };
export type OwnerAccount = {
  id: string;
  name: string;
  email: string;
  phone: string;
  country: string;
  status: OwnerStatus;
  /** False while the owner is still filling in the application. Admin lists skip these. */
  submitted: boolean;
  mode: Mode;
  /** Days from today, like everything else in the sample data. */
  appliedOn?: number;
  approvedOn?: number;
  since?: string;
  app: Application;
  request?: InfoRequest;
  decision?: { reason: string; message: string };
  review: { checks: Record<string, boolean>; notes: string };
  twoStep: boolean;
  /** What the owner chose in Notification settings. Missing until they change something. */
  notify?: Notify;
  coOwners: { name: string; email: string }[];
  invite?: OwnerInvite;
};
export type ListingPhoto = { id: string; src: string; caption: string; alt: string; hint?: string };
export type ListingContent = {
  building: string;
  address: string;
  unitNumber: string;
  floor: string;
  type: string;
  size: string;
  guests: number;
  beds: { kind: string; count: number }[];
  bathrooms: number;
  amenities: string[];
  photos: ListingPhoto[];
  title: string;
  description: string;
  highlights: string[];
  checkIn: string;
  checkOut: string;
  parties: boolean;
  smoking: boolean;
  pets: boolean;
  method: string;
  access: string;
  houseRules: string;
  base: number;
  weekend: number;
  minStay: number;
  cleaningFee: number;
  openFrom: string;
  permitNumber: string;
  permitExpiry: string;
  permitFile: string;
  deedFile: string;
  approvalFile: string;
};
export type ReviewComment = { id: string; field: string; text: string };
export type Pending = {
  content: ListingContent;
  fields: string[];
  state: "Submitted" | "In review" | "Changes requested";
  day: number;
};
export type Listing = {
  id: string;
  ownerId: string;
  /** The HQ unit this listing sells, once it has one. Bookings hang off the unit. */
  unitId?: string;
  status: ListingStatus;
  content: ListingContent;
  pending?: Pending;
  comments: ReviewComment[];
  /** A reason when the team blocks, archives or turns it down. */
  reason?: string;
  submittedOn?: number;
  savedAt: number;
  /** Per-night prices the owner set by hand, keyed by day offset. */
  overrides: Record<string, number>;
};
export type FlowNote = {
  id: string;
  to: "owner" | "admin";
  ownerId: string;
  title: string;
  body: string;
  link?: string;
  via: ("Email" | "WhatsApp" | "In-app")[];
  when: string;
  read: boolean;
};
export type FlowMessage = {
  id: string;
  ownerId: string;
  from: "owner" | "team";
  who: string;
  text: string;
  when: string;
  file?: string;
  about?: string;
  seen: boolean;
};
export type FlowActivity = { id: string; ownerId: string; who: string; what: string; when: string };
export type OwnerBlock = {
  id: string;
  listingId: string;
  start: number;
  nights: number;
  kind: "blocked" | "owner";
  note: string;
};
export type FlowState = {
  v: 4;
  accounts: OwnerAccount[];
  listings: Listing[];
  notes: FlowNote[];
  messages: FlowMessage[];
  activity: FlowActivity[];
  blocks: OwnerBlock[];
  /** The owner signed in to the portal on this device. */
  session: string | null;
};

/* ───────────── Field groups ───────────── */
/** Edits to these on a live listing wait for the team. Everything else goes live at once. */
export const importantFields: Record<string, (keyof ListingContent)[]> = {
  Title: ["title"],
  Description: ["description", "highlights"],
  Photos: ["photos"],
  Address: ["building", "address", "unitNumber", "floor"],
  Capacity: ["guests", "beds", "bathrooms", "type", "size"],
  Permit: ["permitNumber", "permitExpiry", "permitFile"],
};
export const changedGroups = (a: ListingContent, b: ListingContent) =>
  Object.entries(importantFields)
    .filter(([, keys]) => keys.some((key) => JSON.stringify(a[key]) !== JSON.stringify(b[key])))
    .map(([name]) => name);
export const isImportant = (key: keyof ListingContent) =>
  Object.values(importantFields).some((keys) => keys.includes(key));

export const amenityGroups: [string, IconName, string[]][] = [
  ["Bedroom & linen", "bed", ["King bed", "Cotton bed linen", "Blackout curtains", "Wardrobe"]],
  ["Kitchen", "kitchen", ["Induction hob", "Fridge with freezer", "Microwave", "Kettle", "Coffee machine"]],
  ["Bathroom", "bath", ["Walk-in shower", "Bath towels", "Hairdryer", "Toiletries"]],
  ["Building", "building", ["Pool", "Gym", "Covered parking", "24-hour security"]],
  ["Work & play", "wifi", ["Fast wifi", "Smart TV", "Desk", "Washing machine"]],
  ["Safety", "shield", ["Smoke alarm", "Fire extinguisher", "First aid kit"]],
];
export const propertyTypes = ["Studio", "1 bedroom", "2 bedrooms", "3 bedrooms"];
export const bedKinds = ["King", "Queen", "Double", "Single", "Sofa bed"];
export const checkInMethods = ["Smart lock", "Key box", "Lobby"];
export const samplePhotos = ["sunlit", "sage", "ivory", "terrace", "linen", "owner", "pool", "welcome", "dubai-dusk"];
export const photoSrc = (src: string) => (src.startsWith("data:") || src.startsWith("blob:") ? src : photo(src));
/** JVC's usual nightly rate, worked out from the live studios. */
export const jvcAverage = Math.round(units.reduce((sum, { rate }) => sum + rate, 0) / units.length);

export const wizardSteps = [
  ["basics", "Basics"],
  ["rooms", "Rooms & guests"],
  ["amenities", "Amenities"],
  ["photos", "Photos"],
  ["title", "Title & description"],
  ["rules", "House rules & check-in"],
  ["pricing", "Pricing & availability"],
  ["permits", "Permits & documents"],
  ["review", "Review & submit"],
] as const;
export type WizardStep = (typeof wizardSteps)[number][0];
/** What each step still needs. Empty means the step is done. */
export function listingGaps(content: ListingContent, mode: Mode = "Self-managed"): Record<WizardStep, string[]> {
  const c = content;
  const gaps = (list: [boolean, string][]) => list.filter(([ok]) => !ok).map(([, what]) => what);
  return {
    basics: gaps([
      [!!c.building, "Choose the building"],
      [c.building !== "Other" || !!c.address.trim(), "Add the address"],
      [!!c.unitNumber.trim(), "Add the unit number"],
      [!!c.type, "Choose the property type"],
      [Number(c.size) > 0, "Add the size in m²"],
    ]),
    rooms: gaps([
      [c.guests > 0, "Set the number of guests"],
      [c.beds.length > 0, "Add at least one bed"],
      [c.bathrooms > 0, "Set the number of bathrooms"],
    ]),
    amenities: gaps([[c.amenities.length >= 3, "Pick at least 3 amenities"]]),
    photos: gaps([
      [c.photos.length >= 8, `Add at least 8 photos (${c.photos.length} so far)`],
      [c.photos.every(({ alt }) => alt.trim()), "Describe every photo (alt text)"],
    ]),
    title: gaps([
      [c.title.trim().length > 0 && c.title.length <= 50, "Add a title of up to 50 characters"],
      [c.description.trim().length >= 80, "Write a description of at least 80 characters"],
      [c.highlights.filter((one) => one.trim()).length === 3, "Add 3 highlights"],
    ]),
    rules: gaps([
      [!!c.checkIn && !!c.checkOut, "Set check-in and checkout times"],
      [!!c.method, "Choose how guests get in"],
      [c.access.trim().length > 0, "Write the access instructions"],
    ]),
    pricing:
      mode === "Fully managed"
        ? []
        : gaps([
            [c.base > 0, "Set a base nightly rate"],
            [c.minStay >= 1, "Set a minimum stay"],
          ]),
    permits: gaps([
      [!!c.permitNumber.trim(), "Add the DET permit number"],
      [!!c.permitExpiry, "Add the permit expiry date"],
      [!!c.permitFile, "Upload the DET permit"],
      [!!c.deedFile, "Upload the title deed, or tenancy contract and NOC"],
    ]),
    review: [],
  };
}
export const stepsDone = (listing: Listing, mode?: Mode) => {
  const gaps = listingGaps(listing.content, mode);
  const done = wizardSteps.filter(([key]) => key !== "review" && !gaps[key].length).length;
  return done + (listing.status !== "Draft" ? 1 : 0);
};

export const appSteps: [StepKey, string][] = [
  ["about", "About you"],
  ["identity", "Identity"],
  ["property", "Your property"],
  ["payout", "Payout details"],
  ["agreement", "Agreement"],
  ["review", "Review & submit"],
];
/** The papers, in the order an invite lists them. */
export const papers: {
  key: PaperKey;
  name: string;
  about: string;
  icon: IconName;
  step: StepKey;
  /** Until when it can wait. Papers without this are always needed to apply. */
  later?: string;
}[] = [
  { key: "identity", name: "Emirates ID or passport", about: "Front and back, or the passport photo page.", icon: "pass", step: "identity" },
  { key: "licence", name: "Trade licence", about: "Shows that the company can own and let the home.", icon: "document", step: "about" },
  { key: "bank", name: "Bank details and IBAN", about: "Where their monthly payout goes.", icon: "wallet", step: "payout", later: "Can wait until their first payout." },
  { key: "deed", name: "Title deed", about: "Or the tenancy contract with the landlord’s NOC.", icon: "home", step: "property", later: "Can wait until they list the home." },
  { key: "permit", name: "DET permit", about: "The holiday home permit, if the home already has one.", icon: "shield", step: "property", later: "Can wait until they list the home." },
];
/** A trade licence only makes sense for a company. */
export const papersOf = ({ about }: Application) => papers.filter(({ key }) => key !== "licence" || about.type === "Company");
export const paperBy = ({ papers: chosen }: Application, key: PaperKey): PaperBy =>
  chosen?.[key] ?? (key === "deed" || key === "permit" ? "later" : "owner");
/** Once the team has added an ID, it is one or the other. */
export const paperName = (app: Application, key: PaperKey) =>
  key === "identity" && paperBy(app, key) === "team" ? app.identity.kind : papers.find((one) => one.key === key)!.name;
export const isIban = (iban: string) => /^AE\d{21}$/.test(iban.replace(/\s/g, ""));
const unmet = (list: [boolean, string][]) => list.filter(([ok]) => !ok).map(([, what]) => what);
/** What is still missing from one paper, whoever adds it. */
export function paperGaps({ about, identity, property, payout }: Application, key: PaperKey): string[] {
  if (key === "licence") return unmet([[!!about.licence, "Trade licence"]]);
  if (key === "deed") return unmet([[!!property.deed, "Title deed, or tenancy contract and NOC"]]);
  if (key === "permit") return unmet([[!!property.permit, "DET permit"]]);
  if (key === "bank")
    return unmet([
      [!!payout.bank.trim(), "Bank name"],
      [!!payout.holder.trim(), "Account holder"],
      [isIban(payout.iban), "A UAE IBAN (AE + 21 digits)"],
    ]);
  return unmet(
    identity.kind === "Emirates ID"
      ? [
          [!!identity.front, "Front of your Emirates ID"],
          [!!identity.back, "Back of your Emirates ID"],
        ]
      : [[!!identity.passport, "Passport photo page"]],
  );
}
export function appGaps(app: Application): Record<StepKey, string[]> {
  const { about, property, payout, agreement } = app;
  return {
    about: [
      ...unmet([
        [!!about.legalName.trim(), "Your name as on your ID"],
        [!!about.nationality, "Nationality"],
        [about.type === "Individual" || !!about.company.trim(), "Company name"],
      ]),
      ...(about.type === "Company" ? paperGaps(app, "licence") : []),
    ],
    identity: paperGaps(app, "identity"),
    property: [
      ...unmet([
        [!!property.units, "How many units"],
        [!!property.areas.trim(), "Buildings or areas"],
      ]),
      ...(["deed", "permit"] as const).flatMap((key) => (paperBy(app, key) === "later" ? [] : paperGaps(app, key))),
    ],
    payout: payout.later ? [] : paperGaps(app, "bank"),
    agreement: unmet([
      [agreement.agreed, "Tick to agree"],
      [!!agreement.name.trim(), "Type your name to sign"],
    ]),
    review: [],
  };
}
/** What the team can ask an applicant for, and the step that fixes it. */
export const infoItems: [string, StepKey][] = [
  ["The back of your Emirates ID", "identity"],
  ["A clearer photo of the front of your Emirates ID", "identity"],
  ["Your passport photo page", "identity"],
  ["Your trade licence", "about"],
  ["Bank details in the owner’s name", "payout"],
  ["More detail about your property", "property"],
  ["Your signature on the agreement", "agreement"],
];
export const reviewChecks = [
  ["identity", "Identity matches the name on the application"],
  ["readable", "Documents are readable and valid"],
  ["agreement", "Agreement is signed"],
  ["duplicate", "No duplicate account"],
  ["bank", "Bank account holder matches the owner"],
] as const;
export const rejectReasons = [
  "Documents could not be verified",
  "Property is outside our area",
  "Duplicate account",
  "Property not suitable for holiday letting",
  "Other",
];
export const maskIban = (iban: string) => {
  const clean = iban.replace(/\s/g, "");
  return clean ? `${clean.slice(0, 2)}•• •••• •••• •••• ${clean.slice(-4)}` : "Not added";
};
export const firstName = (name: string) => name.split(" ")[0];

/* ───────────── Seed ───────────── */
const countries: Record<string, string> = {
  o1: "AE",
  o2: "JO",
  o3: "GB",
  o4: "BD",
  o5: "IN",
};
const legacyMode: Record<string, Mode> = {
  o1: "Fully managed",
  o2: "Self-managed",
  o3: "Fully managed",
  o4: "Fully managed",
  o5: "Self-managed",
};
const ibans: Record<string, string> = {
  o1: "AE070331234567892214",
  o2: "AE460260001015678838830",
  o3: "AE120350000000123454471",
  o4: "AE980400000887766559052",
  o5: "AE330230000001122331368",
};
export const blankApp = (name = ""): Application => ({
  about: { type: "Individual", legalName: name, nationality: "", language: "English", company: "", licence: "" },
  identity: { kind: "Emirates ID", front: "", back: "", passport: "" },
  property: { units: "", areas: "", rented: "No", furnished: "Yes" },
  payout: { bank: "", holder: "", iban: "", currency: "AED", later: false },
  agreement: { name: "", agreed: false },
});
const fullApp = (
  name: string,
  nationality: string,
  extra: { company?: string; units?: string; areas?: string; bank?: string; iban?: string; back?: boolean } = {},
): Application => ({
  about: {
    type: extra.company ? "Company" : "Individual",
    legalName: name,
    nationality,
    language: "English",
    company: extra.company ?? "",
    licence: extra.company ? "trade-licence.pdf" : "",
  },
  identity: {
    kind: "Emirates ID",
    front: "emirates-id-front.jpg",
    back: extra.back === false ? "" : "emirates-id-back.jpg",
    passport: "",
  },
  property: { units: extra.units ?? "1", areas: extra.areas ?? "Stonehenge II, JVC", rented: "No", furnished: "Yes" },
  payout: {
    bank: extra.bank ?? "Emirates NBD",
    holder: extra.company ?? name,
    iban: extra.iban ?? "AE070331234567890123456",
    currency: "AED",
    later: false,
  },
  agreement: { name, agreed: true, signedOn: -3 },
});
const account = (patch: Partial<OwnerAccount> & Pick<OwnerAccount, "id" | "name" | "status" | "app">): OwnerAccount => ({
  email: `${patch.name.split(" ")[0].toLowerCase()}@sample.nest`,
  phone: "+971 50 ••• ••12",
  country: "AE",
  submitted: true,
  mode: "Fully managed",
  review: { checks: {}, notes: "" },
  twoStep: false,
  coOwners: [],
  ...patch,
});
const sinceDay: Record<string, number> = { o1: -1000, o2: -910, o3: -820, o4: -700, o5: -580 };
function seedAccounts(): OwnerAccount[] {
  const approved = legacyOwners.map((owner) =>
    account({
      id: owner.id,
      name: owner.name,
      status: "Approved",
      country: countries[owner.id],
      mode: legacyMode[owner.id],
      since: owner.since,
      appliedOn: sinceDay[owner.id] - 2,
      approvedOn: sinceDay[owner.id],
      email: owner.id === "o2" ? "omar@sample.nest" : `${owner.name.split(" ")[0].toLowerCase()}@sample.nest`,
      twoStep: owner.id === "o2",
      app: {
        ...fullApp(owner.name, countries[owner.id], {
          company: owner.id === "o5" ? "Menon Holdings FZE" : undefined,
          units: String(owner.units.length),
          iban: ibans[owner.id],
        }),
        agreement: { name: owner.name, agreed: true, signedOn: sinceDay[owner.id] - 2 },
      },
      review: { checks: Object.fromEntries(reviewChecks.map(([key]) => [key, true])), notes: "" },
      coOwners: owner.id === "o2" ? [{ name: "Rania Haddad", email: "rania@sample.nest" }] : [],
    }),
  );
  return [
    ...approved,
    account({
      id: "a1",
      name: "Yousef Karim",
      status: "Applied",
      country: "EG",
      appliedOn: 0,
      app: fullApp("Yousef Karim", "EG", { units: "2", areas: "Bloom Towers and Belgravia, JVC District 12" }),
    }),
    account({
      id: "a6",
      name: "Hamdan Al Mazrouei",
      status: "Applied",
      country: "AE",
      appliedOn: -1,
      app: fullApp("Hamdan Al Mazrouei", "AE", { units: "1", areas: "Vitality Residence, JVC" }),
    }),
    account({
      id: "a2",
      name: "Anika Shah",
      status: "In review",
      country: "GB",
      appliedOn: -2,
      app: fullApp("Anika Shah", "GB", {
        company: "Shah Living LLC",
        units: "4",
        areas: "Stonehenge II and Vitality Residence",
        bank: "Mashreq",
      }),
      review: { checks: { identity: true, readable: true, agreement: true }, notes: "Company documents look fine." },
    }),
    account({
      id: "a3",
      name: "Mei Lin Tan",
      status: "Info requested",
      country: "SG",
      appliedOn: -4,
      email: "meilin@sample.nest",
      app: fullApp("Mei Lin Tan", "SG", { back: false, areas: "Stonehenge II, JVC" }),
      request: {
        items: ["The back of your Emirates ID"],
        message: "Please upload the back of your Emirates ID. The front is perfect.",
        step: "identity",
        day: -2,
      },
    }),
    account({
      id: "a4",
      name: "Karl Becker",
      status: "Suspended",
      country: "DE",
      appliedOn: -300,
      approvedOn: -298,
      since: "Feb 2026",
      app: fullApp("Karl Becker", "DE"),
      decision: { reason: "Agreement under review", message: "Listings are hidden while we review the agreement." },
    }),
    account({
      id: "a5",
      name: "Victor Sava",
      status: "Rejected",
      country: "RO",
      appliedOn: -9,
      app: fullApp("Victor Sava", "RO", { areas: "Al Barsha" }),
      decision: {
        reason: "Property is outside our area",
        message: "We only manage homes in JVC for now. We’ll be in touch if that changes.",
      },
    }),
  ];
}

const amenitiesFor = ["King bed", "Cotton bed linen", "Blackout curtains", "Induction hob", "Fridge with freezer", "Kettle", "Walk-in shower", "Bath towels", "Hairdryer", "Pool", "Gym", "Covered parking", "Fast wifi", "Smart TV", "Smoke alarm", "Fire extinguisher"];
let photoCount = 0;
const pics = (first: string, count: number): ListingPhoto[] => {
  const order = [first, ...samplePhotos.filter((one) => one !== first)];
  return Array.from({ length: count }, (_, index) => {
    const src = order[index % order.length];
    return {
      id: `p${++photoCount}`,
      src,
      caption: index ? "" : "The view from the bed",
      alt: imageAlts[src] ?? "Studio interior",
    };
  });
};
export const blankContent = (): ListingContent => ({
  building: "",
  address: "",
  unitNumber: "",
  floor: "",
  type: "Studio",
  size: "",
  guests: 2,
  beds: [{ kind: "King", count: 1 }],
  bathrooms: 1,
  amenities: [],
  photos: [],
  title: "",
  description: "",
  highlights: ["", "", ""],
  checkIn: "15:00",
  checkOut: "11:00",
  parties: false,
  smoking: false,
  pets: false,
  method: "Smart lock",
  access: "",
  houseRules: "Quiet hours from 22:00. Please take shoes off inside.",
  base: 0,
  weekend: 0,
  minStay: 2,
  cleaningFee: 150,
  openFrom: inputDay(1),
  permitNumber: "",
  permitExpiry: "",
  permitFile: "",
  deedFile: "",
  approvalFile: "",
});
const contentForUnit = (unit: Unit): ListingContent => {
  const studio = studios.find(({ name }) => name === unit.name)!;
  return {
    ...blankContent(),
    building: unit.building,
    unitNumber: unit.id,
    floor: String(unit.floor),
    size: String(unit.size),
    amenities: amenitiesFor,
    photos: pics(unit.img, 10),
    title: unit.name,
    description: `A designer-furnished studio in ${unit.building}, set up for two, with its own balcony. A king bed with cotton linen, a full kitchen for longer stays and fast wifi. The pool and gym are a lift ride away.`,
    highlights: [...studio.features, "Self check-in with a smart lock"].slice(0, 3),
    access: "The smart lock code arrives on WhatsApp on the morning of arrival.",
    base: unit.rate,
    weekend: unit.rate + 40,
    permitNumber: unit.permit.number,
    permitExpiry: inputDay(unit.permit.expires),
    permitFile: `DET-permit-${unit.id}.pdf`,
    deedFile: `title-deed-${unit.id}.pdf`,
  };
};
function seedListings(): Listing[] {
  const live: Listing[] = units.map((unit) => ({
    id: `u-${unit.id}`,
    ownerId: unit.owner.id,
    unitId: unit.id,
    status: unit.permit.expires < 0 ? "Blocked" : "Live",
    reason: unit.permit.expires < 0 ? "The DET permit expired. It goes back on sale once a valid permit is uploaded." : undefined,
    content: contentForUnit(unit),
    comments: [],
    savedAt: 0,
    overrides: {},
  }));
  const sage = live.find(({ id }) => id === "u-311")!;
  sage.pending = {
    content: {
      ...sage.content,
      title: "Sage & Sand Studio with Balcony",
      guests: 3,
      beds: [...sage.content.beds, { kind: "Sofa bed", count: 1 }],
      photos: [
        { id: "p-new1", src: "terrace", caption: "New balcony furniture", alt: imageAlts.terrace },
        ...sage.content.photos.slice(0, 9),
      ],
    },
    fields: ["Title", "Photos", "Capacity"],
    state: "Submitted",
    day: 0,
  };
  const olive: Listing = {
    id: "l-olive",
    ownerId: "o4",
    status: "Submitted",
    submittedOn: -1,
    content: {
      ...blankContent(),
      building: buildings[1] ?? "Vitality Residence",
      unitNumber: "1207",
      floor: "12",
      type: "1 bedroom",
      size: "64",
      guests: 3,
      beds: [
        { kind: "Queen", count: 1 },
        { kind: "Sofa bed", count: 1 },
      ],
      amenities: amenitiesFor,
      photos: pics("ivory", 9),
      title: "Olive Grove One-Bedroom",
      description:
        "A calm one-bedroom on the 12th floor with olive-green accents, a separate living room and a long balcony facing the community park. Sleeps three with the sofa bed.",
      highlights: ["Park-facing balcony", "Separate living room", "Washer and dryer"],
      access: "Collect the key fob from the concierge desk in the lobby with your ID.",
      method: "Lobby",
      base: 650,
      weekend: 720,
      permitNumber: "SAMPLE-01207",
      permitExpiry: "2027-07-14",
      permitFile: "DET-permit-1207.pdf",
      deedFile: "title-deed-1207.pdf",
    },
    comments: [],
    savedAt: 0,
    overrides: {},
  };
  const cedar: Listing = {
    id: "l-cedar",
    ownerId: "o5",
    status: "Changes requested",
    submittedOn: -5,
    content: {
      ...blankContent(),
      building: buildings[0] ?? "Stonehenge II",
      unitNumber: "905",
      floor: "9",
      size: "40",
      amenities: amenitiesFor.slice(0, 12),
      photos: pics("linen", 9).map((one, index) =>
        index === 2 ? { ...one, src: "dubai-dusk", alt: imageAlts["dubai-dusk"], hint: "Too dark" } : index === 4 ? { ...one, hint: "Low resolution" } : one,
      ),
      title: "Cedar & Stone Studio",
      description:
        "A warm studio with cedar wood details and stone-grey textiles, set up for two. Big windows, a king bed and a kitchen with everything for a longer stay.",
      highlights: ["Cedar wood details", "King bed", "Smart lock"],
      access: "The smart lock code arrives on WhatsApp on the morning of arrival.",
      base: 335,
      weekend: 375,
      permitNumber: "SAMPLE-0905",
      permitExpiry: "2027-03-02",
      permitFile: "DET-permit-905.pdf",
      deedFile: "title-deed-905.pdf",
    },
    comments: [
      { id: "c1", field: "Photo 3", text: "Photo 3 is too dark. Please replace it with a daylight photo of the bedroom." },
      { id: "c2", field: "Photo 5", text: "Photo 5 is blurry. Please retake it with the camera held steady." },
    ],
    savedAt: 0,
    overrides: {},
  };
  const palm: Listing = {
    id: "l-palm",
    ownerId: "o2",
    status: "Draft",
    content: {
      ...blankContent(),
      building: buildings[0] ?? "Stonehenge II",
      unitNumber: "1402",
      floor: "14",
      type: "1 bedroom",
      size: "62",
      guests: 3,
      amenities: amenitiesFor.slice(0, 10),
      photos: pics("sunlit", 3),
      title: "Palm Garden One-Bedroom",
      description:
        "A bright one-bedroom on the 14th floor with views over the palm gardens, a dining table for four and a balcony big enough for breakfast.",
      highlights: ["Palm garden view", "Dining for four", "Breakfast balcony"],
      access: "The smart lock code arrives on WhatsApp on the morning of arrival.",
      base: 480,
      weekend: 540,
    },
    comments: [],
    savedAt: Date.now() - 1000 * 60 * 60 * 26,
    overrides: {},
  };
  return [...live, olive, cedar, palm];
}
let ids = 0;
const uid = (prefix: string) => `${prefix}-${Date.now().toString(36)}-${++ids}`;
const clock = () => `Today ${new Date().toTimeString().slice(0, 5)}`;
function seed(): FlowState {
  photoCount = 0;
  return {
    v: 4,
    accounts: seedAccounts(),
    listings: seedListings(),
    notes: [
      {
        id: "n1",
        to: "admin",
        ownerId: "a1",
        title: "New owner application: Yousef Karim",
        body: "2 units in Bloom Towers and Belgravia.",
        link: "/hq/owners/a1/review",
        via: ["Email", "In-app"],
        when: "Today 08:40",
        read: false,
      },
      {
        id: "n2",
        to: "admin",
        ownerId: "o4",
        title: "Listing to review: Olive Grove One-Bedroom (Lina Rahman)",
        body: "New listing in Vitality Residence.",
        link: "/hq/properties/l/l-olive",
        via: ["Email", "In-app"],
        when: "16 Dec 17:05",
        read: false,
      },
      {
        id: "n3",
        to: "owner",
        ownerId: "o2",
        title: "New booking: 20–23 Dec · AED 990 gross",
        body: "Studio 204, booked on Airbnb.",
        link: "/owner/bookings",
        via: ["Email", "WhatsApp", "In-app"],
        when: "Today 07:55",
        read: false,
      },
      {
        id: "n4",
        to: "owner",
        ownerId: "o2",
        title: "Your November statement is ready",
        body: "Open Earnings to see it and download the PDF.",
        link: "/owner/earnings",
        via: ["Email", "In-app"],
        when: "5 Dec 10:00",
        read: true,
      },
      {
        id: "n5",
        to: "owner",
        ownerId: "o5",
        title: "Changes requested: Cedar & Stone Studio",
        body: "2 comments on your photos.",
        link: "/owner/properties/l-cedar/edit/photos",
        via: ["Email", "WhatsApp", "In-app"],
        when: "13 Dec 11:20",
        read: false,
      },
      {
        id: "n6",
        to: "owner",
        ownerId: "a3",
        title: "We need one more thing",
        body: "Please upload the back of your Emirates ID.",
        link: "/owner/apply/identity",
        via: ["Email", "WhatsApp", "In-app"],
        when: "15 Dec 09:12",
        read: false,
      },
      {
        id: "n7",
        to: "owner",
        ownerId: "o1",
        title: "New booking: 3–5 Jan · AED 680 gross",
        body: "Pool View Studio, booked on Booking.com.",
        link: "/owner/bookings",
        via: ["Email", "WhatsApp", "In-app"],
        when: "Today 08:12",
        read: false,
      },
      {
        id: "n8",
        to: "owner",
        ownerId: "o1",
        title: "New 5-star review: Pool View Studio",
        body: "Daan: “Just like the photos.”",
        link: "/owner/properties/u-309/reviews",
        via: ["In-app"],
        when: "14 Dec 12:26",
        read: false,
      },
      {
        id: "n9",
        to: "owner",
        ownerId: "o1",
        title: "The permit for Sundown Studio has run out",
        body: "New bookings are paused until we have the renewed one.",
        link: "/owner/properties/u-610/documents",
        via: ["Email", "WhatsApp", "In-app"],
        when: "12 Dec 09:30",
        read: true,
      },
      {
        id: "n10",
        to: "owner",
        ownerId: "o1",
        title: "New booking: 13–19 Jan · AED 2,100 gross",
        body: "Sundown Studio, booked on Booking.com.",
        link: "/owner/bookings",
        via: ["Email", "WhatsApp", "In-app"],
        when: "10 Dec 18:32",
        read: true,
      },
      {
        id: "n11",
        to: "owner",
        ownerId: "o1",
        title: "Your November statement is ready",
        body: "Open Earnings to see it and download the PDF.",
        link: "/owner/earnings",
        via: ["Email", "In-app"],
        when: "5 Dec 10:00",
        read: true,
      },
      {
        id: "n12",
        to: "owner",
        ownerId: "o3",
        title: "New 5-star review: Ivory Balcony Studio",
        body: "Lucía: “Small, but so well thought out.”",
        link: "/owner/properties/u-508/reviews",
        via: ["In-app"],
        when: "13 Dec 10:41",
        read: false,
      },
      {
        id: "n13",
        to: "owner",
        ownerId: "o4",
        title: "Olive Grove One-Bedroom is with our team",
        body: "We reply within 2 working days.",
        link: "/owner/properties/l-olive",
        via: ["Email", "In-app"],
        when: "16 Dec 17:05",
        read: true,
      },
    ],
    messages: [
      { id: "m1", ownerId: "o2", from: "team", who: "Rohail A.", text: "Hi Omar, the deep clean in Studio 204 is booked for Saturday morning. No action needed.", when: "12 Dec 10:14", seen: true },
      { id: "m2", ownerId: "o2", from: "owner", who: "Omar Haddad", text: "Thanks. Could you also check the balcony door seal in 311?", when: "12 Dec 10:40", seen: true },
      { id: "m3", ownerId: "o2", from: "team", who: "Grace M.", text: "Done: the seal was replaced. Photo attached.", when: "14 Dec 16:02", file: "balcony-seal-311.jpg", seen: true },
      { id: "m4", ownerId: "o2", from: "team", who: "Rohail A.", text: "Your edits to Sage & Sand are with us. The live listing stays as it is until we approve them.", when: "Today 09:05", seen: false },
      { id: "m5", ownerId: "a3", from: "team", who: "Rohail A.", text: "Hi Mei Lin, thanks for applying. We just need the back of your Emirates ID.", when: "15 Dec 09:12", seen: false },
      { id: "m6", ownerId: "o5", from: "team", who: "Theo B.", text: "Two photos need replacing before Cedar & Stone can go live. Details are in the listing.", when: "13 Dec 11:20", seen: true },
      { id: "m7", ownerId: "o1", from: "team", who: "Rohail A.", text: "Hi Fatima, the permit for Sundown Studio ran out today, so we’ve paused new bookings. Send us the renewed one and it’s back on sale the same day.", when: "12 Dec 09:34", seen: true },
      { id: "m8", ownerId: "o1", from: "owner", who: "Fatima Al Suwaidi", text: "Thank you. I’ve paid for the renewal and I’ll send the PDF as soon as it arrives.", when: "12 Dec 11:02", seen: true },
      { id: "m9", ownerId: "o1", from: "team", who: "Grace M.", text: "Pool View is ready for you. Coffee, dates and fresh towels are on the tray. Enjoy your stay.", when: "14 Dec 14:41", file: "welcome-tray-309.jpg", seen: true },
      { id: "m10", ownerId: "o1", from: "owner", who: "Fatima Al Suwaidi", text: "It looks lovely. Thank you, Grace.", when: "14 Dec 19:20", seen: true },
      { id: "m11", ownerId: "o1", from: "team", who: "Hassan R.", text: "Your November statement is approved. AED 12,765 will be in your account by 10 January.", when: "Today 09:10", seen: false },
      { id: "m12", ownerId: "o3", from: "team", who: "Grace M.", text: "The deep clean at Ivory Balcony is done. AED 350 will show on your November statement.", when: "28 Nov 15:10", seen: true },
      { id: "m13", ownerId: "o3", from: "owner", who: "James Whitfield", text: "Thanks, Grace. How is the sofa holding up?", when: "28 Nov 17:45", seen: true },
      { id: "m14", ownerId: "o3", from: "team", who: "Grace M.", text: "Like new. We’ve turned it to face the balcony, and guests love it there.", when: "28 Nov 17:58", seen: true },
      { id: "m15", ownerId: "o3", from: "team", who: "Rohail A.", text: "A quick update: December is 81% booked, and New Year’s Eve is taken.", when: "Today 10:05", seen: false },
      { id: "m16", ownerId: "o4", from: "team", who: "Hassan R.", text: "Your November statement is approved. AED 12,557 will be in your account by 10 January.", when: "15 Dec 10:20", seen: true },
      { id: "m17", ownerId: "o4", from: "team", who: "Grace M.", text: "The balcony light at Oak House is fixed. It was a loose fitting.", when: "16 Dec 15:25", seen: true },
      { id: "m18", ownerId: "o4", from: "owner", who: "Lina Rahman", text: "That was quick. Thank you!", when: "16 Dec 15:40", seen: true },
      { id: "m19", ownerId: "o4", from: "team", who: "Rohail A.", text: "We have Olive Grove One-Bedroom. We’ll check the details and photos and reply within 2 working days.", when: "16 Dec 17:20", seen: false },
      { id: "m20", ownerId: "o5", from: "owner", who: "Rajesh Menon", text: "Understood. The photographer is coming back on the 19th.", when: "13 Dec 12:05", seen: true },
      { id: "m21", ownerId: "o5", from: "team", who: "Theo B.", text: "Good. Daylight with the lamps off works best for the bedroom.", when: "13 Dec 12:20", seen: true },
      { id: "m22", ownerId: "o5", from: "team", who: "Grace M.", text: "Soft Linen is being cleaned now. Chloe arrives tomorrow for 3 nights.", when: "Today 11:15", seen: false },
    ],
    activity: [
      { id: "v1", ownerId: "o2", who: "Omar Haddad", what: "Sent edits to Sage & Sand Studio for review", when: "Today 08:58" },
      { id: "v2", ownerId: "o2", who: "Omar Haddad", what: "Signed in with a one-time code", when: "Today 08:51" },
      { id: "v3", ownerId: "o2", who: "Omar Haddad", what: "Saved a draft: Palm Garden One-Bedroom", when: "16 Dec 19:20" },
      { id: "v4", ownerId: "o2", who: "Hassan R.", what: "Sent the November statement", when: "5 Dec 10:00" },
      { id: "v5", ownerId: "o5", who: "Theo B.", what: "Requested changes on Cedar & Stone Studio (2 comments)", when: "13 Dec 11:20" },
      { id: "v6", ownerId: "a3", who: "Rohail A.", what: "Requested info: the back of the Emirates ID", when: "15 Dec 09:12" },
      { id: "v7", ownerId: "o4", who: "Lina Rahman", what: "Submitted Olive Grove One-Bedroom for review", when: "16 Dec 17:05" },
      { id: "v8", ownerId: "o1", who: "Hassan R.", what: "Approved the November statement", when: "Today 09:08" },
      { id: "v9", ownerId: "o1", who: "Theo B.", what: "Added new balcony photos to Sundown Studio", when: "10 Dec 17:45" },
      { id: "v10", ownerId: "o1", who: "Fatima Al Suwaidi", what: "Booked an owner stay in Pool View Studio, 14–19 Dec", when: "2 Dec 20:16" },
      { id: "v11", ownerId: "o3", who: "Hassan R.", what: "Sent the November statement", when: "5 Dec 10:00" },
      { id: "v12", ownerId: "o4", who: "Grace M.", what: "Fixed the balcony light at Oak House Studio", when: "16 Dec 15:10" },
    ],
    blocks: [{ id: "b1", listingId: "u-204", start: 26, nights: 3, kind: "owner", note: "Family visit" }],
    session: null,
  };
}

/* ───────────── Store ───────────── */
const KEY = "nest-owner-flow";
/** Version 4 only added to the samples. Everything done on this device since is kept. */
function withNewSamples(saved: FlowState): FlowState {
  const fresh = seed();
  const kept = <T extends { id: string }>(samples: T[], mine: T[]) => ({
    samples: samples.map((one) => mine.find(({ id }) => id === one.id) ?? one),
    added: mine.filter(({ id }) => !samples.some((one) => one.id === id)),
  });
  const notes = kept(fresh.notes, saved.notes);
  const messages = kept(fresh.messages, saved.messages);
  const activity = kept(fresh.activity, saved.activity);
  return {
    ...saved,
    v: 4,
    // Long-standing owners signed when they joined, not this week.
    accounts: saved.accounts.map((one) => {
      const sample = fresh.accounts.find(({ id, status }) => id === one.id && status === "Approved");
      return sample ? { ...one, app: { ...one.app, agreement: sample.app.agreement } } : one;
    }),
    // Alerts and history run newest first, messages oldest first.
    notes: [...notes.added, ...notes.samples],
    messages: [...messages.samples, ...messages.added],
    activity: [...activity.added, ...activity.samples],
  };
}
function load(): FlowState {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? "null") as (Omit<FlowState, "v"> & { v: number }) | null;
    if (saved?.v === 4) return saved as FlowState;
    if (saved?.v === 3) return withNewSamples(saved as FlowState);
  } catch {
    // Unreadable or blocked storage: start from the sample.
  }
  return seed();
}
let state = load();
const listeners = new Set<() => void>();
function commit(next: FlowState) {
  state = next;
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    // Storage full or blocked. The change lasts until the page is reloaded.
  }
  listeners.forEach((listener) => listener());
}
const set = (change: (now: FlowState) => Partial<FlowState>) => commit({ ...state, ...change(state) });
window.addEventListener("storage", (event) => {
  if (event.key !== KEY) return;
  state = load();
  listeners.forEach((listener) => listener());
});
export function useFlow() {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
    () => state,
  );
}
export const readFlow = () => state;

/* ───────────── Actions ───────────── */
/** An owner who paused notifications, or turned email or WhatsApp off, only sees it in the portal. */
const sentBy = ({ to, ownerId, via }: Pick<FlowNote, "to" | "ownerId" | "via">) => {
  const chosen = to === "owner" ? accountOf(ownerId)?.notify : undefined;
  if (!chosen) return via;
  return via.filter((one) => one === "In-app" || (!chosen.paused && (one === "Email" ? chosen.email : chosen.whatsapp)));
};
const note = (n: Omit<FlowNote, "id" | "when" | "read">): FlowNote => ({ ...n, via: sentBy(n), id: uid("n"), when: clock(), read: false });
const log = (ownerId: string, who: string, what: string): FlowActivity => ({ id: uid("v"), ownerId, who, what, when: clock() });
const accountOf = (id: string) => state.accounts.find((one) => one.id === id);
const listingOf = (id: string) => state.listings.find((one) => one.id === id);
const patchAccount = (id: string, patch: Partial<OwnerAccount>) =>
  state.accounts.map((one) => (one.id === id ? { ...one, ...patch } : one));
const patchListing = (id: string, patch: Partial<Listing>) =>
  state.listings.map((one) => (one.id === id ? { ...one, ...patch } : one));
const titleOf = (listing: Listing) => listing.content.title || "Untitled listing";

export const flow = {
  reset: () => commit(seed()),
  signIn: (id: string | null) => set(() => ({ session: id })),
  /** With an invite, the account the team prepared becomes theirs, papers and all. */
  signUp(details: { name: string; email: string; phone: string }, token = "") {
    const invited = state.accounts.find((one) => isInvited(one) && one.invite?.token === token);
    const id = invited?.id ?? uid("ow");
    const fresh: OwnerAccount = invited
      ? {
          ...invited,
          ...details,
          app: { ...invited.app, about: { ...invited.app.about, legalName: details.name } },
          invite: { ...invited.invite!, joined: true },
        }
      : account({ id, ...details, status: "Applied", submitted: false, country: "", app: blankApp(details.name) });
    set((now) => ({
      accounts: invited ? patchAccount(id, fresh) : [...now.accounts, fresh],
      session: id,
      activity: [log(id, details.name, invited ? "Accepted the invite and created an owner account" : "Created an owner account"), ...now.activity],
    }));
    return id;
  },
  updateApp(id: string, change: (app: Application) => Application) {
    const one = accountOf(id);
    if (one) set(() => ({ accounts: patchAccount(id, { app: change(one.app) }) }));
  },
  updateAccount: (id: string, patch: Partial<OwnerAccount>) => set(() => ({ accounts: patchAccount(id, patch) })),
  submitApp(id: string) {
    const one = accountOf(id);
    if (!one) return;
    const again = one.status === "Info requested";
    set((now) => ({
      accounts: patchAccount(id, {
        submitted: true,
        status: again ? "In review" : "Applied",
        appliedOn: one.appliedOn ?? 0,
        request: one.request && { ...one.request, done: again || one.request.done },
        country: one.country || one.app.about.nationality,
        app: { ...one.app, agreement: { ...one.app.agreement, signedOn: one.app.agreement.signedOn ?? 0 } },
      }),
      notes: [
        note({
          to: "owner",
          ownerId: id,
          title: again ? "Thanks, we’ve got it" : "We’ve got your application",
          body: "We usually reply within 1–2 working days.",
          link: "/owner",
          via: ["Email", "WhatsApp", "In-app"],
        }),
        note({
          to: "admin",
          ownerId: id,
          title: again ? `${one.name} sent the missing information` : `New owner application: ${one.name}`,
          body: again ? one.request?.items.join(", ") ?? "" : `${one.app.property.units || "?"} unit(s) in ${one.app.property.areas || "JVC"}.`,
          link: `/hq/owners/${id}/review`,
          via: ["Email", "In-app"],
        }),
        ...now.notes,
      ],
      activity: [log(id, one.name, again ? "Sent the requested information" : "Submitted the application"), ...now.activity],
    }));
  },
  startReview(id: string, who: string) {
    const one = accountOf(id);
    if (one?.status !== "Applied") return;
    set((now) => ({
      accounts: patchAccount(id, { status: "In review" }),
      activity: [log(id, who, "Started the review"), ...now.activity],
    }));
  },
  saveReview: (id: string, review: OwnerAccount["review"]) => set(() => ({ accounts: patchAccount(id, { review }) })),
  requestInfo(id: string, who: string, items: string[], message: string) {
    const step = infoItems.find(([label]) => label === items[0])?.[1] ?? "identity";
    set((now) => ({
      accounts: patchAccount(id, { status: "Info requested", request: { items, message, step, day: 0 } }),
      notes: [
        note({
          to: "owner",
          ownerId: id,
          title: "We need one more thing",
          body: message,
          link: `/owner/apply/${step}`,
          via: ["Email", "WhatsApp", "In-app"],
        }),
        ...now.notes,
      ],
      messages: [
        ...now.messages,
        { id: uid("m"), ownerId: id, from: "team", who, text: message, when: clock(), seen: false },
      ],
      activity: [log(id, who, `Requested info: ${items.join(", ").toLowerCase()}`), ...now.activity],
    }));
  },
  approve(id: string, who: string) {
    const one = accountOf(id);
    if (!one) return;
    set((now) => ({
      accounts: patchAccount(id, { status: "Approved", approvedOn: 0, since: "Dec 2026", request: undefined }),
      notes: [
        note({
          to: "owner",
          ownerId: id,
          title: `Welcome to The Nest, ${firstName(one.name)}`,
          body: "You’re approved. Add your first property.",
          link: "/owner/properties/new",
          via: ["Email", "WhatsApp", "In-app"],
        }),
        ...now.notes,
      ],
      activity: [log(id, who, "Approved the owner"), ...now.activity],
    }));
  },
  reject(id: string, who: string, reason: string, message: string) {
    set((now) => ({
      accounts: patchAccount(id, { status: "Rejected", decision: { reason, message } }),
      notes: [
        note({ to: "owner", ownerId: id, title: "About your application", body: message, link: "/owner", via: ["Email", "In-app"] }),
        ...now.notes,
      ],
      activity: [log(id, who, `Rejected the application. Reason: ${reason.toLowerCase()}`), ...now.activity],
    }));
  },
  setStatus(id: string, who: string, status: OwnerStatus, reason = "") {
    set((now) => ({
      accounts: patchAccount(id, { status, decision: reason ? { reason, message: reason } : accountOf(id)?.decision }),
      // Suspending an owner takes their homes off sale; reinstating them puts them back.
      listings: now.listings.map((one) =>
        one.ownerId !== id
          ? one
          : status === "Suspended" && one.status === "Live"
            ? { ...one, status: "Blocked", reason: "Owner account suspended" }
            : status === "Approved" && one.status === "Blocked" && one.reason === "Owner account suspended"
              ? { ...one, status: "Live", reason: undefined }
              : one,
      ),
      activity: [log(id, who, `Set the owner to ${status}${reason ? `. Reason: ${reason}` : ""}`), ...now.activity],
    }));
  },
  /** Ends the agreement and takes the homes off sale. What comes back undoes it. */
  closeAccount(id: string, who: string) {
    const one = accountOf(id);
    if (!one) return () => {};
    const homes = state.listings.filter(({ ownerId, status }) => ownerId === id && status !== "Archived");
    set((now) => ({
      accounts: patchAccount(id, { status: "Closed" }),
      listings: now.listings.map((home) => (homes.includes(home) ? { ...home, status: "Archived", reason: "Owner account closed" } : home)),
      activity: [log(id, who, "Closed the account"), ...now.activity],
    }));
    return () =>
      set((now) => ({
        accounts: patchAccount(id, { status: one.status }),
        listings: now.listings.map((home) => homes.find((before) => before.id === home.id) ?? home),
        activity: [log(id, who, "Opened the account again"), ...now.activity],
      }));
  },
  setMode(id: string, who: string, mode: Mode) {
    set((now) => ({
      accounts: patchAccount(id, { mode }),
      activity: [log(id, who, `Set management mode to ${mode.toLowerCase()}`), ...now.activity],
    }));
  },
  createListing(ownerId: string, who: string) {
    const id = uid("l");
    // A deed or permit sent with the application belongs to their first home, so nobody uploads it twice.
    const sent = state.listings.some((one) => one.ownerId === ownerId) ? undefined : accountOf(ownerId)?.app.property;
    const content = { ...blankContent(), deedFile: sent?.deed ?? "", permitFile: sent?.permit ?? "" };
    set((now) => ({
      listings: [
        ...now.listings,
        { id, ownerId, status: "Draft", content, comments: [], savedAt: Date.now(), overrides: {} },
      ],
      activity: [log(ownerId, who, "Started a new listing"), ...now.activity],
    }));
    return id;
  },
  /** Draft and returned listings change in place. */
  saveListing(id: string, change: (content: ListingContent) => ListingContent) {
    const one = listingOf(id);
    if (!one) return;
    set(() => ({ listings: patchListing(id, { content: change(one.content), savedAt: Date.now() }) }));
  },
  /**
   * An edit to a listing guests can already book. Small fields go live at once; important ones
   * collect in a pending change for the team, and the live version stays until it's approved.
   */
  editLive(id: string, who: string, patch: Partial<ListingContent>) {
    const one = listingOf(id);
    if (!one) return { pending: [] as string[] };
    const small = Object.fromEntries(Object.entries(patch).filter(([key]) => !isImportant(key as keyof ListingContent)));
    const big = Object.fromEntries(Object.entries(patch).filter(([key]) => isImportant(key as keyof ListingContent)));
    const content = { ...one.content, ...small };
    const draft = { ...(one.pending?.content ?? one.content), ...small, ...big };
    const fields = changedGroups(content, draft);
    const pending: Pending | undefined = fields.length
      ? { content: draft, fields, state: "Submitted", day: 0 }
      : undefined;
    const hadBig = Object.keys(big).length > 0;
    set((now) => ({
      listings: patchListing(id, { content, pending, savedAt: Date.now(), comments: hadBig ? [] : one.comments }),
      notes:
        hadBig && pending
          ? [
              note({
                to: "admin",
                ownerId: one.ownerId,
                title: `Listing to review: ${titleOf(one)} (${accountOf(one.ownerId)?.name ?? "Owner"})`,
                body: `Changed: ${fields.join(", ")}.`,
                link: `/hq/properties/l/${id}`,
                via: ["Email", "In-app"],
              }),
              ...now.notes,
            ]
          : now.notes,
      activity: [
        log(one.ownerId, who, hadBig && pending ? `Sent edits to ${titleOf(one)} for review (${fields.join(", ")})` : `Updated ${titleOf(one)}`),
        ...now.activity,
      ],
    }));
    return { pending: hadBig ? fields : [] };
  },
  discardPending(id: string, who: string) {
    const one = listingOf(id);
    if (!one) return;
    set((now) => ({
      listings: patchListing(id, { pending: undefined, comments: [] }),
      activity: [log(one.ownerId, who, `Withdrew the edits to ${titleOf(one)}`), ...now.activity],
    }));
  },
  submitListing(id: string, who: string) {
    const one = listingOf(id);
    if (!one) return;
    const owner = accountOf(one.ownerId);
    set((now) => ({
      listings: patchListing(id, { status: "Submitted", submittedOn: 0, comments: [], savedAt: Date.now() }),
      notes: [
        note({
          to: "owner",
          ownerId: one.ownerId,
          title: "Sent for review",
          body: `${titleOf(one)}: we’ll check the details and photos and reply within 2 working days.`,
          link: `/owner/properties/${id}`,
          via: ["Email", "In-app"],
        }),
        note({
          to: "admin",
          ownerId: one.ownerId,
          title: `Listing to review: ${titleOf(one)} (${owner?.name ?? "Owner"})`,
          body: one.status === "Changes requested" ? "Sent again after changes." : "New listing.",
          link: `/hq/properties/l/${id}`,
          via: ["Email", "In-app"],
        }),
        ...now.notes,
      ],
      activity: [log(one.ownerId, who, `Submitted ${titleOf(one)} for review`), ...now.activity],
    }));
  },
  startListingReview(id: string, who: string) {
    const one = listingOf(id);
    if (!one) return;
    if (one.status === "Submitted")
      set((now) => ({ listings: patchListing(id, { status: "In review" }), activity: [log(one.ownerId, who, `Opened ${titleOf(one)} for review`), ...now.activity] }));
    else if (one.pending?.state === "Submitted")
      set(() => ({ listings: patchListing(id, { pending: { ...one.pending!, state: "In review" } }) }));
  },
  addComment(id: string, field: string, text: string) {
    const one = listingOf(id);
    if (one) set(() => ({ listings: patchListing(id, { comments: [...one.comments, { id: uid("c"), field, text }] }) }));
  },
  removeComment(id: string, comment: string) {
    const one = listingOf(id);
    if (one) set(() => ({ listings: patchListing(id, { comments: one.comments.filter(({ id }) => id !== comment) }) }));
  },
  requestChanges(id: string, who: string) {
    const one = listingOf(id);
    if (!one) return;
    const onPending = !!one.pending && (one.status === "Live" || one.status === "Paused");
    const first = one.comments[0]?.field ?? "";
    const step = /photo/i.test(first) ? "photos" : /title|description/i.test(first) ? "title" : /permit/i.test(first) ? "permits" : "basics";
    set((now) => ({
      listings: patchListing(
        id,
        onPending ? { pending: { ...one.pending!, state: "Changes requested" } } : { status: "Changes requested" },
      ),
      notes: [
        note({
          to: "owner",
          ownerId: one.ownerId,
          title: `Changes requested: ${titleOf(one)}`,
          body: one.comments.map(({ text }) => text).join(" ") || "Open the listing to see what to change.",
          link: onPending ? `/owner/properties/${id}/listing` : `/owner/properties/${id}/edit/${step}`,
          via: ["Email", "WhatsApp", "In-app"],
        }),
        ...now.notes,
      ],
      activity: [log(one.ownerId, who, `Requested changes on ${titleOf(one)} (${one.comments.length} comment${one.comments.length === 1 ? "" : "s"})`), ...now.activity],
    }));
  },
  publish(id: string, who: string) {
    const one = listingOf(id);
    if (!one) return;
    const content = one.pending?.content ?? one.content;
    set((now) => ({
      listings: patchListing(id, { status: "Live", content, pending: undefined, comments: [], reason: undefined }),
      notes: [
        note({
          to: "owner",
          ownerId: one.ownerId,
          title: one.pending ? `Your changes are live: ${content.title}` : `Your listing is live: ${content.title}`,
          body: "Guests can find and book it now.",
          link: `/listing/${id}`,
          via: ["Email", "WhatsApp", "In-app"],
        }),
        ...now.notes,
      ],
      activity: [log(one.ownerId, who, one.pending ? `Approved the edits to ${content.title}` : `Approved and published ${content.title}`), ...now.activity],
    }));
  },
  rejectListing(id: string, who: string, reason: string) {
    const one = listingOf(id);
    if (!one) return;
    const onPending = !!one.pending && one.status === "Live";
    set((now) => ({
      listings: patchListing(id, onPending ? { pending: undefined, comments: [] } : { status: "Archived", reason }),
      notes: [
        note({
          to: "owner",
          ownerId: one.ownerId,
          title: onPending ? `We couldn’t accept the edits to ${titleOf(one)}` : `We couldn’t list ${titleOf(one)}`,
          body: reason,
          link: `/owner/properties/${id}`,
          via: ["Email", "In-app"],
        }),
        ...now.notes,
      ],
      activity: [log(one.ownerId, who, `Rejected ${onPending ? "the edits to " : ""}${titleOf(one)}. Reason: ${reason}`), ...now.activity],
    }));
  },
  /** Takes a home off for good. Its records stay. What comes back undoes it. */
  removeListing(id: string, who: string) {
    const one = listingOf(id);
    if (!one) return () => {};
    set((now) => ({
      listings: patchListing(id, { status: "Archived", reason: "Removed by The Nest", pending: undefined }),
      activity: [log(one.ownerId, who, `Removed ${titleOf(one)}`), ...now.activity],
    }));
    return () =>
      set((now) => ({
        listings: patchListing(id, { status: one.status, reason: one.reason, pending: one.pending }),
        activity: [log(one.ownerId, who, `Put ${titleOf(one)} back`), ...now.activity],
      }));
  },
  /** A removed home comes back off sale, so someone looks at it before guests can book it. */
  restoreListing(id: string, who: string) {
    const one = listingOf(id);
    if (!one) return;
    set((now) => ({
      listings: patchListing(id, one.unitId ? { status: "Blocked", reason: "Put back. Check it, then unblock it." } : { status: "Draft", reason: undefined }),
      activity: [log(one.ownerId, who, `Put ${titleOf(one)} back`), ...now.activity],
    }));
  },
  setListingStatus(id: string, who: string, status: ListingStatus, reason?: string) {
    const one = listingOf(id);
    if (!one) return;
    set((now) => ({
      listings: patchListing(id, { status, reason }),
      activity: [log(one.ownerId, who, `Set ${titleOf(one)} to ${status}${reason ? `. Reason: ${reason}` : ""}`), ...now.activity],
    }));
  },
  setOverride(id: string, dayOffset: number, rate: number | null) {
    const one = listingOf(id);
    if (!one) return;
    const overrides = { ...one.overrides };
    if (rate === null) delete overrides[dayOffset];
    else overrides[dayOffset] = rate;
    set(() => ({ listings: patchListing(id, { overrides }) }));
  },
  addBlock(block: Omit<OwnerBlock, "id">, who: string) {
    const one = listingOf(block.listingId);
    set((now) => ({
      blocks: [...now.blocks, { ...block, id: uid("b") }],
      notes:
        block.kind === "owner" && one
          ? [
              note({
                to: "admin",
                ownerId: one.ownerId,
                title: `Owner stay booked: ${titleOf(one)}`,
                body: `${block.nights} nights. Housekeeping will plan around it.`,
                link: "/hq/calendar",
                via: ["In-app"],
              }),
              ...now.notes,
            ]
          : now.notes,
      activity: one ? [log(one.ownerId, who, `${block.kind === "owner" ? "Booked an owner stay" : "Blocked dates"} in ${titleOf(one)}`), ...now.activity] : now.activity,
    }));
  },
  removeBlock: (id: string) => set((now) => ({ blocks: now.blocks.filter((one) => one.id !== id) })),
  send(ownerId: string, from: "owner" | "team", who: string, text: string, extra: { file?: string; about?: string } = {}) {
    set((now) => ({
      messages: [...now.messages, { id: uid("m"), ownerId, from, who, text, when: clock(), seen: false, ...extra }],
      notes:
        from === "team"
          ? [note({ to: "owner", ownerId, title: `Message from ${who}`, body: text, link: "/owner/messages", via: ["WhatsApp", "In-app"] }), ...now.notes]
          : [note({ to: "admin", ownerId, title: `Message from ${who}`, body: text, link: `/hq/owners/${ownerId}/messages`, via: ["In-app"] }), ...now.notes],
    }));
  },
  /** Marks the other side's messages as seen, which is what shows the read receipts. */
  seeMessages: (ownerId: string, reader: "owner" | "team") => {
    if (!state.messages.some((one) => one.ownerId === ownerId && one.from !== reader && !one.seen)) return;
    set((now) => ({
      messages: now.messages.map((one) => (one.ownerId === ownerId && one.from !== reader ? { ...one, seen: true } : one)),
    }));
  },
  readNotes: (to: "owner" | "admin", ownerId?: string) => {
    if (!state.notes.some((one) => one.to === to && (!ownerId || one.ownerId === ownerId) && !one.read)) return;
    set((now) => ({
      notes: now.notes.map((one) => (one.to === to && (!ownerId || one.ownerId === ownerId) ? { ...one, read: true } : one)),
    }));
  },
  log: (ownerId: string, who: string, what: string) => set((now) => ({ activity: [log(ownerId, who, what), ...now.activity] })),
  /** Prepares an account with what the team already has. It waits until the owner opens the link. */
  invite({ name, via, contact, app }: { name: string; via: OwnerInvite["via"]; contact: string; app: Application }, who: string) {
    const id = uid("ow");
    const token = [...crypto.getRandomValues(new Uint8Array(8))].map((byte) => byte.toString(16).padStart(2, "0")).join("");
    const added = papersOf(app).filter(({ key }) => paperBy(app, key) === "team");
    const invited = account({
      id,
      name,
      email: via === "Email" ? contact : "",
      phone: via === "WhatsApp" ? contact : "",
      status: "Applied",
      submitted: false,
      country: "",
      app,
      invite: { token, via, by: who, on: inputDay(0) },
    });
    set((now) => ({
      accounts: [...now.accounts, invited],
      activity: [
        log(id, who, `Invited ${name} by ${viaWord(via)}${added.length ? `. Added for them: ${added.map(({ key }) => paperName(app, key)).join(", ")}` : ""}`),
        ...now.activity,
      ],
    }));
    return id;
  },
  /** Stops the link and removes what was added with it. What comes back undoes it. */
  cancelInvite(id: string, who: string) {
    const one = accountOf(id);
    if (!one || !isInvited(one)) return () => {};
    set((now) => ({
      accounts: now.accounts.filter((other) => other.id !== id),
      activity: [log(id, who, `Cancelled the invite for ${one.name}`), ...now.activity],
    }));
    return () =>
      set((now) => ({
        accounts: [...now.accounts, one],
        activity: [log(id, who, `Restored the invite for ${one.name}`), ...now.activity],
      }));
  },
};

/* ───────────── Reading helpers ───────────── */
/** Sent a link and not opened it yet, so there is nobody to sign in as. */
export const isInvited = (one: OwnerAccount) => !!one.invite && !one.invite.joined;
/** Invited by the team and not applied yet, whether or not they have started. */
export const isJoining = (one: OwnerAccount) => !!one.invite && !one.submitted;
export const viaWord = (via: OwnerInvite["via"]) => (via === "Email" ? "email" : via);
/** The name rides along, so the page can greet them on a device that doesn't have this sample data. */
export const inviteLink = (one: OwnerAccount) => `/owner/sign-up?invite=${one.invite?.token}&name=${encodeURIComponent(one.name)}`;
export const listingsOf = (s: FlowState, ownerId: string) => s.listings.filter((one) => one.ownerId === ownerId);
export const accountById = (s: FlowState, id: string) => s.accounts.find((one) => one.id === id);
export const listingById = (s: FlowState, id: string) => s.listings.find((one) => one.id === id);
/** Applications the team hasn't decided yet. */
export const isPendingApp = (one: OwnerAccount) => one.submitted && (one.status === "Applied" || one.status === "In review");
/** New listings and edits to live ones that wait for a reviewer. */
export const toReview = (s: FlowState) =>
  s.listings.filter(
    (one) =>
      one.status === "Submitted" ||
      one.status === "In review" ||
      (!!one.pending && one.pending.state !== "Changes requested"),
  );
/** The units HQ already sells for this owner. */
export const unitsOf = (s: FlowState, ownerId: string) =>
  s.listings.filter((one) => one.ownerId === ownerId && one.unitId).map((one) => one.unitId!);
export const listingForUnit = (s: FlowState, unitId: string) => s.listings.find((one) => one.unitId === unitId);
export const unitOf = (listing: Listing) => (listing.unitId ? unitById(listing.unitId) : undefined);
export const permitDays = (content: ListingContent) => {
  if (!content.permitExpiry) return null;
  return fromInput(content.permitExpiry);
};
/** "Live" and the rest, with any pending edit said too. */
export const listingSummary = (listing: Listing) =>
  listing.pending ? `${listing.status} · edits ${listing.pending.state.toLowerCase()}` : listing.status;
