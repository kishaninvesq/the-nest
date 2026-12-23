import type { ReactNode } from "react";
import { fees, stayRules } from "./booking";
import type { IconName } from "./nest";
import { Link } from "./router";
import { Supply, type Question } from "./ui";

const q = (id: string, question: string, answer: ReactNode): Question => ({ id, question, answer });

/* Help center */
export const guestHelp: Record<string, Question[]> = {
  "Booking & payment": [
    q(
      "how-to-book",
      "How do I book a studio?",
      <>
        Choose your dates on <Link to="/stays">All stays</Link>, pick a studio and select Reserve.
        We hold your dates for 15 minutes while you fill in your details and pay.
      </>,
    ),
    q(
      "whats-in-the-price",
      "What’s included in the price?",
      `Your total covers the nightly rate, one cleaning fee of AED ${fees.cleaning} and the Tourism Dirham of AED ${fees.tourismPerNight} a night. You see every fee before you pay.`,
    ),
    q(
      "deposit",
      "How does the security deposit work?",
      `We place a temporary hold of AED ${fees.deposit.toLocaleString("en")} on your card at check-in. It isn’t a charge, and it’s released within ${fees.depositReleaseDays} days after checkout if there’s no damage.`,
    ),
    q(
      "minimum-stay",
      "Is there a minimum stay?",
      `Yes, ${stayRules.minNights} nights. For a month or longer, ask us on WhatsApp.`,
    ),
  ],
  "Check-in & check-out": [
    q(
      "check-in-time",
      "What time can I check in and check out?",
      `Check in from ${stayRules.checkInFrom} and check out by ${stayRules.checkOutBy}. You can add early check-in or late checkout when you book.`,
    ),
    q(
      "late-arrival",
      "Can I arrive late at night?",
      `Standard check-in runs until ${stayRules.checkInUntil}. If you’ll land later than that, tell us your arrival time when you book and we’ll confirm it on WhatsApp.`,
    ),
    q(
      "parking",
      "Is there parking?",
      <>
        Both buildings have covered parking. How to get a space: <Supply />
      </>,
    ),
  ],
  "During your stay": [
    q(
      "wifi",
      "Where do I find the Wi-Fi details?",
      "They’re in the check-in guide we send on WhatsApp on the day you arrive.",
    ),
    q(
      "something-broken",
      "What if something isn’t working?",
      "Message us on WhatsApp with a photo if you can. Our team in Dubai will arrange the repair.",
    ),
    q(
      "visitors",
      "Can I have visitors?",
      <>
        Studios sleep {stayRules.sleeps}, and only registered guests can stay overnight. See the{" "}
        <Link to="/house-rules">house rules</Link>.
      </>,
    ),
  ],
  "Cancellations & refunds": [
    q(
      "cancel",
      "How do I cancel?",
      <>
        Open <Link to="/manage-booking">Manage my booking</Link> and choose Cancel booking. You’ll
        see your refund before you confirm.
      </>,
    ),
    q(
      "refunds",
      "How long do refunds take?",
      `${stayRules.refundWorkingDays} working days, back to the card you paid with.`,
    ),
    q(
      "change-dates",
      "Can I change my dates?",
      <>
        Yes, if your studio is free. Request it in{" "}
        <Link to="/manage-booking">Manage my booking</Link> and you’ll see any price difference
        first.
      </>,
    ),
  ],
  "ID & registration": [
    q(
      "why-id",
      "Why do you need my ID?",
      "Dubai DET and the building both require every guest to be registered before arrival.",
    ),
    q(
      "id-deadline",
      "When do I need to upload it?",
      `At least ${stayRules.idDeadlineHours} hours before you arrive. The link is in your confirmation and on your booking page.`,
    ),
    q(
      "id-safety",
      "Is my ID safe?",
      <>
        It’s used only for registration and deleted after {stayRules.idRetentionDays} days. Read the{" "}
        <Link to="/privacy">privacy policy</Link>.
      </>,
    ),
  ],
};
const permitAnswer =
  "Yes. Every holiday home in Dubai needs a DET permit. We prepare the application and handle renewals for you.";
export const ownerHelp: Record<string, Question[]> = {
  "Getting started": [
    q(
      "estimate",
      "How do I get an estimate?",
      <>
        Send us a few details on the{" "}
        <Link to="/list-your-property#estimate">list your property</Link> page. We reply within one
        working day.
      </>,
    ),
    q(
      "which-areas",
      "Which areas do you cover?",
      "We’re based in JVC. Ask us about other Dubai areas.",
    ),
  ],
  "Fees & payouts": [
    q(
      "management-fee",
      "What does The Nest charge?",
      <>
        One percentage of booking revenue: <Supply>[XX]%</Supply>.{" "}
        <Link to="/list-your-property#fees">See what it includes</Link>.
      </>,
    ),
    q(
      "payout-dates",
      "When are payouts made?",
      <>
        Monthly, by bank transfer. Exact day: <Supply />
      </>,
    ),
  ],
  Licensing: [q("owner-permit", "Do I need a DET permit?", permitAnswer)],
  "Managing my unit": [
    q(
      "owner-stays",
      "Can I block dates for myself?",
      <>
        Yes. How far ahead, and any limits: <Supply />
      </>,
    ),
  ],
};
export const landlordQuestions: Question[] = [
  q("landlord-permit", "Do I need a DET permit?", permitAnswer),
  q(
    "own-use",
    "Can I still use my apartment?",
    <>
      Yes, you can block dates. Notice needed: <Supply />
    </>,
  ),
  q(
    "damage",
    "What if a guest damages something?",
    <>
      Every guest leaves a security deposit hold of AED {fees.deposit.toLocaleString("en")}. How
      larger claims are handled: <Supply />
    </>,
  ),
  q(
    "paid-when",
    "How often am I paid?",
    <>
      Monthly, with a statement. Exact day: <Supply />
    </>,
  ),
  q("contract", "Is there a minimum contract?", <Supply />),
  q(
    "furnishing-cost",
    "What does furnishing cost?",
    <>
      It depends on the unit. Typical range: <Supply />
    </>,
  ),
  q("who-pays", "Who pays the service charge and utilities?", <Supply />),
];

/** The words of an answer, including any inside links, so search can look through them. */
function words(node: ReactNode): string {
  if (typeof node === "string" || typeof node === "number") return String(node);
  if (Array.isArray(node)) return node.map(words).join(" ");
  if (node && typeof node === "object" && "props" in node)
    return words((node.props as { children?: ReactNode }).children);
  return "";
}
const everything = [...Object.values(guestHelp), ...Object.values(ownerHelp)].flat();
/** Every help answer that contains all the words typed. */
export function searchHelp(term: string, pool = everything) {
  const wanted = term.trim().toLowerCase().split(/\s+/).filter(Boolean);
  if (!wanted.length) return [];
  return pool.filter(({ question, answer }) => {
    const text = `${question} ${words(answer)}`.toLowerCase();
    return wanted.every((word) => text.includes(word));
  });
}
/** False while part of the answer is still waiting for the client. */
function isAnswered(node: ReactNode): boolean {
  if (Array.isArray(node)) return node.every(isAnswered);
  if (!node || typeof node !== "object" || !("props" in node)) return true;
  return node.type !== Supply && isAnswered((node.props as { children?: ReactNode }).children);
}
const pick = (...ids: string[]) => ids.map((id) => everything.find((one) => one.id === id)!);

/** The answers people ask for most, on the Contact page. */
export const topAnswers: Question[] = [
  q(
    "contact-times",
    "What time is check-in and checkout?",
    `Check in from ${stayRules.checkInFrom} and check out by ${stayRules.checkOutBy}. You can add early check-in or late checkout when you book.`,
  ),
  q(
    "contact-entry",
    "How do I get into the building?",
    `Your ID is registered with the building before you arrive. On the day, at ${stayRules.guideSentAt}, we send a check-in guide on WhatsApp that explains the way in, step by step.`,
  ),
  ...pick("change-dates", "why-id"),
  q(
    "contact-parking",
    "Is there parking?",
    "Both buildings have covered parking. Send us your plate number before you arrive and we’ll explain how to get a space.",
  ),
  q(
    "contact-listing",
    "How do I list my apartment with The Nest?",
    <>
      Send us a few details on the{" "}
      <Link to="/list-your-property#estimate">list your property</Link> page. We reply with an
      income estimate within one working day.
    </>,
  ),
];
/** What the Contact page searches: every finished answer, and nothing with a gap in it. */
export const readyAnswers = [
  ...everything.filter(({ answer }) => isAnswered(answer)),
  ...topAnswers.filter(({ id }) => id === "contact-parking"),
];
export const answerTopics: Record<string, Question[]> = {
  Booking: pick("how-to-book", "minimum-stay", "change-dates", "cancel"),
  "Check-in": pick("check-in-time", "late-arrival", "why-id", "id-deadline", "wifi"),
  Payments: pick("whats-in-the-price", "deposit", "refunds"),
  Owners: pick("estimate", "which-areas", "owner-permit"),
};

/* Buildings */
export type Building = {
  name: string;
  slug: string;
  hero: string;
  about: string[];
  questions: Question[];
};
const buildingQuestions = (key: string): Question[] => [
  q(
    `${key}-parking`,
    "Is there parking for guests?",
    <>
      Covered parking is in the building. Guest spaces: <Supply />
    </>,
  ),
  q(
    `${key}-pool`,
    "When is the pool open?",
    <>
      Pool hours follow the building’s rules: <Supply />
    </>,
  ),
  q(
    `${key}-lobby`,
    "How do I check in at the lobby?",
    "Your ID is registered before you arrive. The guide we send on WhatsApp explains the way in, step by step.",
  ),
  q(
    `${key}-gym`,
    "Can I use the gym?",
    "Yes. Pool and gym access is included with every studio in the building.",
  ),
];
export const buildingPages: Building[] = [
  {
    name: "Stonehenge II",
    slug: "stonehenge-ii",
    hero: "dubai-dusk",
    about: [
      "Stonehenge II is a residential building in Jumeirah Village Circle, with four Nest studios. Each one has its own balcony, a kitchenette and a proper place to sit.",
      "The pool and gym are downstairs, and the rest of JVC’s cafés, shops and parks are in the streets around it.",
    ],
    questions: buildingQuestions("stonehenge"),
  },
  {
    name: "Vitality Residence",
    slug: "vitality-residence",
    hero: "pool",
    about: [
      "Vitality Residence is a residential building in Jumeirah Village Circle, with four Nest studios. They range from a dark, lamp-lit lounge to a bright room over the pool.",
      "The pool and gym are downstairs, and the rest of JVC’s cafés, shops and parks are in the streets around it.",
    ],
    questions: buildingQuestions("vitality"),
  },
];
export const facilities: [IconName, string][] = [
  ["pool", "Pool"],
  ["gym", "Gym"],
  ["car", "Covered parking"],
  ["shield", "24-hour security"],
  ["users", "Kids’ play area"],
];
export const nearby = ["Cafés", "Supermarket", "Circle Mall", "Community parks"];

/* House rules */
export const houseRules: [IconName, string, ReactNode][] = [
  ["users", "No parties or events", "These are homes, with neighbours on every side."],
  ["clock", "Quiet hours, 22:00–08:00", "Keep music and voices low, on the balcony too."],
  ["close", "No smoking", "Indoors or on the balcony."],
  ["bed", `Max ${stayRules.sleeps} guests`, "Registered guests only. It’s a DET requirement."],
  [
    "heart",
    "Pets",
    <>
      Ask us before you book. Policy: <Supply />
    </>,
  ],
  ["pool", "Pool and gym", "Each building’s own rules and hours apply."],
];

/* Journal */
export type Post = {
  slug: string;
  category: string;
  title: string;
  excerpt: string;
  image: string;
  position?: string;
  minutes: number;
  date: string;
};
export const categories = ["JVC guides", "Dubai things to do", "Travel tips", "For owners"];
const post = (
  category: string,
  title: string,
  excerpt: string,
  image: string,
  minutes: number,
  date: string,
  position?: string,
): Post => ({
  slug: title
    .toLowerCase()
    .replace(/[’']/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, ""),
  category,
  title,
  excerpt,
  image,
  position,
  minutes,
  date,
});
const [jvc, todo, tips, owners] = categories;
/** Sample articles. The first is written in full to show every block an article can use. */
export const posts: Post[] = [
  post(
    jvc,
    "A first-timer’s guide to JVC",
    "What Jumeirah Village Circle is like to stay in, and how to settle in on your first day.",
    "dubai-dusk",
    8,
    "12 Mar 2026",
  ),
  post(
    jvc,
    "Where to find a good breakfast in JVC",
    "Slow mornings close to home, from quick coffee to a long table.",
    "welcome",
    5,
    "8 Mar 2026",
    "30% 50%",
  ),
  post(
    todo,
    "An easy evening at Dubai Marina",
    "A waterside walk, dinner, and the simple way back to JVC.",
    "dubai-dusk",
    6,
    "4 Mar 2026",
    "20% 50%",
  ),
  post(
    tips,
    "What to pack for Dubai, month by month",
    "Light layers, good shoes, and the one thing most people forget.",
    "linen",
    7,
    "27 Feb 2026",
  ),
  post(
    owners,
    "Holiday home or long lease?",
    "The questions to ask before you decide what to do with your apartment.",
    "owner",
    9,
    "20 Feb 2026",
  ),
  post(
    jvc,
    "The parks of JVC, and when to go",
    "Green corners for a run, a picnic or an hour with a book.",
    "pool",
    4,
    "14 Feb 2026",
  ),
  post(
    tips,
    "Your first hour in a self check-in studio",
    "From the lobby to the kettle: what happens when you arrive.",
    "ivory",
    4,
    "9 Feb 2026",
    "70% 50%",
  ),
  post(
    todo,
    "A calm day in old Dubai",
    "Creekside lanes, an abra ride and where to rest in the shade.",
    "sunlit",
    8,
    "2 Feb 2026",
  ),
  post(
    owners,
    "What a DET holiday home permit covers",
    "A plain-English look at the permit every Dubai holiday home needs.",
    "terrace",
    6,
    "26 Jan 2026",
  ),
  post(
    tips,
    "Working from a studio without losing your weekend",
    "Set up a desk, find your hours, and close the laptop on time.",
    "sage",
    5,
    "19 Jan 2026",
  ),
  post(
    todo,
    "Beach mornings within reach of JVC",
    "How to choose a beach, and why to go early.",
    "pool",
    5,
    "12 Jan 2026",
  ),
  post(
    jvc,
    "Groceries, laundry and the everyday things",
    "The practical side of staying in a neighbourhood, not a hotel.",
    "welcome",
    4,
    "5 Jan 2026",
    "64% 50%",
  ),
  post(
    owners,
    "Furnishing a studio that photographs well",
    "Where to spend, where to save, and what guests notice first.",
    "linen",
    7,
    "22 Dec 2025",
    "90% 50%",
  ),
];

/* Legal */
export type LegalPage = {
  title: string;
  short: ReactNode[];
  sections: [string, ReactNode][];
};
const draft = (covers: string) => (
  <p>
    {covers} <Supply>Full text from the client’s lawyer</Supply>
  </p>
);
export const legal: Record<"terms" | "privacy" | "cookies", LegalPage> = {
  terms: {
    title: "Terms & conditions",
    short: [
      "You book directly with The Nest, a DET-licensed holiday home operator.",
      "You see the full price, with every fee, before you pay.",
      `Studios sleep ${stayRules.sleeps}, and every guest must be registered.`,
      "Changes and refunds follow the cancellation policy.",
    ],
    sections: [
      ["Who we are", draft("The company behind the site, its licence and how to reach it.")],
      [
        "Booking and payment",
        draft("How a booking becomes confirmed, what the price includes and how payment is taken."),
      ],
      [
        "Security deposit",
        draft("When the hold is placed, what it can be used for and when it’s released."),
      ],
      ["Your stay", draft("Registration, house rules, number of guests and care of the studio.")],
      [
        "Changes and cancellations",
        <p>
          See the <Link to="/cancellation-policy">cancellation policy</Link>.
        </p>,
      ],
      [
        "Responsibility",
        draft(
          "What each side is responsible for, including damage and events outside anyone’s control.",
        ),
      ],
      ["Law and disputes", draft("Which law applies and how a disagreement is settled.")],
    ],
  },
  privacy: {
    title: "Privacy policy",
    short: [
      "We collect what we need to run your booking, and nothing for sale to others.",
      "Your ID copy is used only for DET and building registration.",
      "Card details go to the payment gateway. We never see the full number.",
      "You can ask for a copy of your data, or for it to be deleted.",
    ],
    sections: [
      [
        "What we collect",
        <ul>
          <li>Booking details: your name, contact details, dates and guests.</li>
          <li>ID copies: a passport or Emirates ID for each guest.</li>
          <li>Payment: handled by the gateway. We keep the last four digits and the amount.</li>
        </ul>,
      ],
      [
        "Why we collect it",
        draft("To run your booking, and to register guests with Dubai DET and the building."),
      ],
      [
        "Who we share it with",
        draft("DET, the building, the payment gateway and the tools that run the site."),
      ],
      [
        "How long we keep it",
        draft(
          `ID copies are deleted after ${stayRules.idRetentionDays} days. Other periods to be confirmed.`,
        ),
      ],
      [
        "Your rights",
        draft(
          "Your rights under the UAE Federal Personal Data Protection Law, such as access, correction and deletion.",
        ),
      ],
      [
        "Contact",
        <p>
          Email <a href="mailto:stay@thenest.ae">stay@thenest.ae</a> about anything on this page.
        </p>,
      ],
    ],
  },
  cookies: {
    title: "Cookie policy",
    short: [
      "Essential storage keeps your search, saved studios and booking working.",
      "Analytics and marketing cookies are off unless you turn them on.",
      "You can change your mind at any time.",
    ],
    sections: [],
  },
};

/** Shown on ?view=spec, alongside the lists for the landing page and the booking journey. */
export const pagesToConfirm = [
  ["Management fee", "The percentage, what it includes and what owners pay separately"],
  ["Worked fee example", "Real revenue, platform fee, management fee and payout figures"],
  ["Payouts", "Day of the month and method. The hero chip says “Paid on the 10th” as a sample"],
  ["Calculator data", "A formula or rate table. Until then it offers an exact estimate instead"],
  ["Owner testimonials", "None supplied, so a before-and-after slider stands in"],
  ["Before-and-after project", "Two real photos of the same unit"],
  ["Owner timeline", "How long each of the five steps takes"],
  ["Landlord answers", "Contract length, furnishing cost, utilities, owner use and damage claims"],
  ["Building facts", "Facilities, pool hours, guest parking and drive times for both buildings"],
  ["Building exteriors", "A dusk photo of each building; the current heroes are stand-ins"],
  ["Nearby places", "Names and walking times"],
  ["Check-in process", "Lobby registration and smart lock steps for each building"],
  ["House rules in detail", "Quiet hours, pets and any fines"],
  ["Emergency numbers", "Police 999, ambulance 998, fire 997, checked before launch"],
  ["Legal texts", "Terms, privacy, cookies and the full cancellation policy from a lawyer"],
  ["Arabic legal name", "The text, and the font to set it in"],
  ["About page", "The real story, team photos if wanted, and the number of guests hosted"],
  ["Journal", "Thirteen sample titles, one sample article, the author and the headline"],
  [
    "Message templates",
    "Unit numbers, door codes, Wi-Fi, the review link, and the sending service’s tag format",
  ],
  ["Owner portal", "The login page is a design only. The portal belongs to the CRM"],
];
