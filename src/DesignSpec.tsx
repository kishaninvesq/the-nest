import { useState } from "react";
import { OwnerForm, SearchBar } from "./controls";
import { journeyToConfirm, oneAdult, slugOf, type DateRange } from "./booking";
import { HoldChip, Notice, PolicyBox, PriceBreakdown, StatusBadge } from "./journey";
import { Link } from "./router";
import { useSite } from "./store";
import { contactToConfirm } from "./contact";
import { pagesToConfirm } from "./content";
import { ConciergeStrip, Ledger, PropertyCard, RatingRow, TonightChip } from "./sections";
import {
  buildings,
  Button,
  Icon,
  IconButton,
  Kicker,
  LinkButton,
  photo,
  Seal,
  studios,
  toConfirm,
  Wordmark,
  type BuildingFilter,
} from "./nest";

const tokens = [
  "bg-canvas",
  "bg-surface",
  "bg-subtle",
  "bg-inverse",
  "bg-inverse-raised",
  "bg-brand",
  "bg-brand-soft",
  "text-primary",
  "text-secondary",
  "text-tertiary",
  "text-brand",
  "text-on-brand",
  "text-inverse",
  "text-inverse-secondary",
  "text-inverse-brand",
  "border-default",
  "border-focus",
];
const rules = [
  [
    "Type",
    "Manrope 300 headlines at 84 / 56 (44 / 34 mobile) with one phrase in 600–700. Weights 200–300 are only used at 28 and above. Kickers and labels: Plus Jakarta Sans 600, 11, +18%.",
  ],
  [
    "Hero",
    "1392 wide, up to 760 tall, 24 inset, radius 16. Copy sits 200 above the bottom edge. The edge text appears from 1380 up.",
  ],
  [
    "Booking console",
    "1200 × 80 pill centred on the hero’s bottom edge. The open segment lifts to white while the bar tints. Guest panel 460 wide, radius 28, opening upwards when there is no room below. Stacked card below 760.",
  ],
  ["Ledger", "Four 136-high columns split by hairlines; 2 × 2 on mobile. Figures 64 / 44."],
  [
    "Studios",
    "Split header. First studio spans two columns at 792 × 520, then standard 384 × 288 covers, radius 4, no borders. Concierge strip 1200 × 120.",
  ],
  [
    "Why book",
    "Sticky 480 × 640 image left, three 160-high hairline rows right. Numerals 120 / 72. The image follows the active step; reduced motion rests on step 2.",
  ],
  ["Reviews", "One centred quote, 960 wide, 36 / 24. Manual controls only, never auto-rotates."],
  [
    "Owners",
    "Contained 1200 card, radius 16, at least 560 tall. Arch photo 400 × 480 with an outline offset 10. 160 of white canvas above and below.",
  ],
  [
    "Footer",
    "Newsletter spans 1–6 and 8–12; links start on columns 6, 8 and 10. The wordmark spans the container and crops at 62% of cap height.",
  ],
];

/** The frames of the Stays menu: name, address and the width to show it at. */
const staysFrames: [string, string, number][] = [
  ["Closed", "/", 1440],
  ["Open", "/?state=menu-live", 1440],
  ["Hovering Stonehenge II", "/?state=menu-stonehenge", 1440],
  ["Keyboard focus on a card", "/?state=menu-focus", 1440],
  ["No live data", "/?state=menu", 1440],
  ["1280", "/?state=menu-live", 1280],
  ["Below 1280", "/?state=menu-live", 1180],
  ["Tablet 768", "/?state=menu-live", 768],
  ["Mobile accordion", "/?state=menu-mobile", 402],
];
const bookSunlit = `/book/${slugOf(studios[0])}`;
const otherPages: [string, [string, string][]][] = [
  [
    "Owners",
    [
      ["List your property", "/list-your-property"],
      ["Calculator with data", "/list-your-property?state=data#calculator"],
      ["Portal login", "/owner-login"],
      ["One-time code", "/owner-login?state=code"],
      ["Too many attempts", "/owner-login?state=locked"],
      ["Forgot password", "/owner-login/forgot"],
      ["Reset email sent", "/owner-login/forgot?state=sent"],
      ["Set a new password", "/owner-login/reset?token=sample"],
      ["Reset link expired", "/owner-login/reset?state=expired"],
      ["Password changed", "/owner-login/reset?state=done"],
      ["Signed in after a reset", "/owner-login?state=reset"],
    ],
  ],
  [
    "Buildings",
    [
      ["Stonehenge II", "/stays/stonehenge-ii"],
      ["Vitality Residence", "/stays/vitality-residence"],
    ],
  ],
  [
    "Journal",
    [
      ["Index", "/blog"],
      ["Full article", "/blog/a-first-timers-guide-to-jvc"],
    ],
  ],
  [
    "Help and rules",
    [
      ["Help center", "/help"],
      ["No results", "/help?q=yacht"],
      ["One question open", "/help#parking"],
      ["House rules", "/house-rules"],
      ["Cancellation policy", "/cancellation-policy"],
    ],
  ],
  [
    "Contact",
    [
      ["Page", "/contact"],
      ["Desk open", "/contact?state=open"],
      ["After hours", "/contact?state=closed"],
      ["With a team (sample)", "/contact?state=team"],
    ],
  ],
  [
    "Contact: staying now",
    [
      ["Panel", "/contact?topic=now#help"],
      ["One fix open", "/contact?topic=now&fix=door#help"],
    ],
  ],
  [
    "Contact: planning a stay",
    [
      ["Empty", "/contact?topic=stay#help"],
      ["Filled", "/contact?topic=stay&state=filled#help"],
      ["Errors", "/contact?topic=stay&state=errors#help"],
      ["Didn’t send", "/contact?topic=stay&state=offline#help"],
      ["Sent", "/contact?topic=stay&state=sent#help"],
      ["Standard form", "/contact?topic=stay&form=standard#help"],
      ["Phone, step 1", "/contact?topic=stay&step=1#help"],
      ["Phone, step 5", "/contact?topic=stay&state=filled&step=5#help"],
    ],
  ],
  [
    "Contact: owners",
    [
      ["Panel", "/contact?topic=owner#help"],
      ["With an owner lead (sample)", "/contact?topic=owner&state=team#help"],
      ["Booking a call", "/contact?topic=owner&state=call#help"],
      ["Sent", "/contact?topic=owner&state=sent#help"],
    ],
  ],
  [
    "Contact: general form",
    [
      ["Empty", "/contact#write"],
      ["Filled", "/contact?topic=write&state=filled#write"],
      ["Errors", "/contact?topic=write&state=errors#write"],
      ["Didn’t send", "/contact?topic=write&state=offline#write"],
      ["Sent", "/contact?topic=write&state=sent#write"],
    ],
  ],
  [
    "Company and legal",
    [
      ["About", "/about"],
      ["Terms", "/terms"],
      ["Privacy", "/privacy"],
      ["Cookies", "/cookies"],
    ],
  ],
  [
    "Nest HQ (admin)",
    [
      ["Dashboard", "/hq"],
      ["Calendar", "/hq/calendar"],
      ["Bookings", "/hq/bookings"],
      ["ID review", "/hq/compliance"],
      ["Payouts", "/hq/owners"],
      ["Invite an owner", "/hq/owners?new=1"],
      ["Reports", "/hq/reports"],
      ["Phone app", "/hq/app"],
      ["Sign in", "/hq/sign-in"],
      ["Waiting on the client", "/hq/settings"],
    ],
  ],
  [
    "Emails and WhatsApp",
    [
      ["With sample data", "/templates"],
      ["With merge tags", "/templates?state=tags"],
      ["WhatsApp messages", "/templates#wa-confirmed"],
    ],
  ],
  [
    "Saved and system",
    [
      ["Saved studios", "/saved"],
      ["404", "/nowhere"],
      ["Error", "/error"],
      ["Maintenance", "/maintenance"],
    ],
  ],
];
/** Every page of the booking journey, with links that open the states that are hard to reach. */
const journey: [string, [string, string][]][] = [
  [
    "All stays",
    [
      ["Default", "/stays"],
      ["No matches", "/stays?state=empty"],
      ["Loading", "/stays?state=loading"],
    ],
  ],
  [
    "Studio",
    [
      ["Default", `/stays/${slugOf(studios[0])}`],
      ["Loading prices", `/stays/${slugOf(studios[0])}?state=loading`],
      ["Dates just booked (choose dates first)", `/stays/${slugOf(studios[0])}?state=unavailable`],
      ["Studio removed", "/stays/old-studio"],
    ],
  ],
  [
    "1 · Your stay",
    [
      ["Default", `${bookSunlit}?state=sample`],
      ["Dates just booked", `${bookSunlit}?state=taken`],
      ["Price changed", `${bookSunlit}?state=price-changed`],
      ["Loading summary", `${bookSunlit}?state=loading`],
    ],
  ],
  [
    "2 · Guest details",
    [
      ["Default", `${bookSunlit}/details?state=sample`],
      ["Network error", `${bookSunlit}/details?state=error`],
      ["Two minutes left", `${bookSunlit}/details?state=timer`],
      ["Hold ran out", `${bookSunlit}/details?state=expired`],
      ["Hold ran out, dates gone", `${bookSunlit}/details?state=expired-gone`],
    ],
  ],
  [
    "3 · Payment",
    [
      ["Default", `${bookSunlit}/payment?state=sample`],
      ["Processing", `${bookSunlit}/payment?state=processing`],
      ["3-D Secure", `${bookSunlit}/payment?state=bank`],
      ["Declined", `${bookSunlit}/payment?state=declined`],
    ],
  ],
  ["Confirmed", [["Default", "/booking/TN-48213/confirmed"]]],
  [
    "Pre-arrival check-in",
    [
      ["Default", "/booking/TN-48213/check-in"],
      ["Network error", "/booking/TN-48213/check-in?state=error"],
    ],
  ],
  [
    "Manage booking",
    [
      ["Find a booking", "/manage-booking"],
      ["Dashboard", "/manage-booking?state=sample"],
      ["Change dates", "/manage-booking?state=change"],
      ["Cancel", "/manage-booking?state=cancel"],
    ],
  ],
];

export function DesignSpec() {
  const { setConsent, setCookiesOpen, setSignInOpen } = useSite();
  const [dir, setDir] = useState<"ltr" | "rtl">("ltr");
  const [width, setWidth] = useState(402);
  const [frame, setFrame] = useState(1);
  const [frameName, framePath, frameWidth] = staysFrames[frame];
  const [owner, setOwner] = useState<null | "form" | "error" | "loading" | "success">(null);
  const [dateOpen, setDateOpen] = useState(false);
  const [building, setBuilding] = useState<BuildingFilter>(buildings[0]);
  const [range, setRange] = useState<DateRange>({ start: null, end: null });
  const [guests, setGuests] = useState(oneAdult);
  const [chip, setChip] = useState(0);
  return (
    <main className="shell spec-page" dir={dir}>
      <header className="spec-top">
        <Wordmark />
        <div>
          <LinkButton className="btn-md" href="./">
            View landing page
          </LinkButton>
          <Button
            variant="secondary"
            className="btn-md"
            aria-pressed={dir === "rtl"}
            onClick={() => setDir(dir === "ltr" ? "rtl" : "ltr")}
          >
            {dir === "ltr" ? "Check RTL layout" : "Return to LTR"}
          </Button>
        </div>
      </header>
      <div className="spec-intro" id="home">
        <Kicker>The Nest · Design system</Kicker>
        <h1>Landing page handoff</h1>
        <p>
          Responsive frames, reusable components and interaction states for The Nest. This companion
          view is separate from the booking experience.
        </p>
      </div>
      <section className="spec-section">
        <h2>Responsive frames</h2>
        <div className="spec-components">
          {[1440, 768, 402, 320].map((size) => (
            <Button
              key={size}
              className="btn-md"
              variant={width === size ? "dark" : "secondary"}
              aria-pressed={size === width}
              onClick={() => setWidth(size)}
            >
              {size} px
            </Button>
          ))}
        </div>
        <div className="spec-overflow">
          <iframe
            className="spec-frame"
            width={width}
            src={dir === "rtl" ? "./?direction=rtl" : "./"}
            title={`${width} pixel ${dir.toUpperCase()} landing page preview`}
            loading="lazy"
          />
        </div>
      </section>
      <section className="spec-section" id="stays-menu">
        <h2>Stays menu</h2>
        <p>
          Every frame is the working menu, so you can hover, tab and press Escape in it. The number
          of studios free tonight is an example. It stays hidden on the site until live
          availability is connected.
        </p>
        <div className="spec-components">
          {staysFrames.map(([name], index) => (
            <Button
              key={name}
              className="btn-md"
              variant={frame === index ? "dark" : "secondary"}
              aria-pressed={frame === index}
              onClick={() => setFrame(index)}
            >
              {name}
            </Button>
          ))}
        </div>
        <div className="spec-overflow">
          <iframe
            key={frameName}
            className="spec-frame"
            width={frameWidth}
            src={`.${framePath}${dir === "rtl" ? `${framePath.includes("?") ? "&" : "?"}direction=rtl` : ""}`}
            title={`Stays menu: ${frameName}`}
            loading="lazy"
          />
        </div>
      </section>
      <section className="spec-section">
        <h2>Booking journey</h2>
        <p>
          Links marked with a state open the page with sample dates and guests. Test cards at
          payment: 4242 4242 4242 4242 is approved, 4000 0000 0000 0002 is declined and 4000 0027
          6000 3184 asks for a bank check.
        </p>
        <dl className="spec-rules">
          {journey.map(([page, states]) => (
            <div key={page}>
              <dt>{page}</dt>
              <dd className="spec-components">
                {states.map(([name, to]) => (
                  <Link key={to} to={to} className="btn btn-secondary btn-md">
                    {name}
                  </Link>
                ))}
              </dd>
            </div>
          ))}
        </dl>
        <h3>Everything else</h3>
        <dl className="spec-rules">
          {otherPages.map(([page, states]) => (
            <div key={page}>
              <dt>{page}</dt>
              <dd className="spec-components">
                {states.map(([name, to]) => (
                  <Link key={to} to={to} className="btn btn-secondary btn-md">
                    {name}
                  </Link>
                ))}
              </dd>
            </div>
          ))}
        </dl>
        <h3>Overlays</h3>
        <div className="spec-components">
          <Button variant="secondary" className="btn-md" onClick={() => setConsent(null)}>
            Cookie banner
          </Button>
          <Button variant="secondary" className="btn-md" onClick={() => setCookiesOpen(true)}>
            Cookie preferences
          </Button>
          <Button variant="secondary" className="btn-md" onClick={() => setSignInOpen(true)}>
            Guest sign-in
          </Button>
        </div>
        <h3>Journey components</h3>
        <div className="spec-components">
          <StatusBadge status="confirmed" />
          <StatusBadge status="awaiting" />
          <StatusBadge status="received" />
          <StatusBadge status="cancelled" />
          <HoldChip left={872} onExtend={() => {}} />
          <HoldChip left={118} onExtend={() => {}} />
        </div>
        <div className="spec-cards">
          <div className="spec-block">
            <PriceBreakdown studio={studios[0]} nights={3} extras={["late"]} />
          </div>
          <div>
            <PolicyBox title="Building registration">
              Every guest must upload a passport or Emirates ID before arrival.
            </PolicyBox>
            <Notice tone="info" title="Date change requested">
              We’ll confirm it on WhatsApp.
            </Notice>
            <Notice tone="error" title="Payment declined.">
              Your bank didn’t approve this payment.
            </Notice>
          </div>
        </div>
      </section>
      <section className="spec-section">
        <h2>Colour tokens</h2>
        <div className="spec-colors">
          {tokens.map((token) => (
            <div key={token}>
              <span style={{ backgroundColor: `var(--${token})` }} />
              <small>{token.replace("-", "/")}</small>
            </div>
          ))}
        </div>
      </section>
      <section className="spec-section">
        <h2>Components and states</h2>
        <h3>Buttons, icon buttons and filter chips</h3>
        <div className="spec-components">
          <Button>Check availability</Button>
          <Button variant="secondary">Secondary</Button>
          <Button variant="dark">Dark</Button>
          <div className="spec-ghost dark">
            <Button variant="ghost">Ghost inverse</Button>
          </div>
          <LinkButton href="https://wa.me/971502696659">
            <Icon name="whatsapp" />
            WhatsApp
          </LinkButton>
          <Button className="spec-component-focus" variant="secondary">
            Focus
          </Button>
          <Button className="spec-component-pressed" variant="secondary">
            Pressed
          </Button>
          <Button disabled>Disabled</Button>
          <Button disabled aria-busy="true">
            Sending…
          </Button>
        </div>
        <div className="spec-components">
          <IconButton className="spec-component-focus" icon="heart" label="Focused heart example" />
          <IconButton icon="heart" label="Wishlist icon example" disabled />
          <div className="filter-tabs" role="group" aria-label="Filter chips">
            {["All studios · 8", "Stonehenge II", "Vitality Residence"].map((label, index) => (
              <button
                type="button"
                aria-pressed={chip === index}
                key={label}
                onClick={() => setChip(index)}
              >
                {label}
              </button>
            ))}
          </div>
          <div className="spec-block">
            <span className="building-tag spec-tag">Stonehenge II</span>
          </div>
        </div>
        <h3>Inputs and forms</h3>
        <div className="spec-cards">
          <div className="spec-block">
            <label>
              Name
              <input className="component-input" placeholder="Your name" />
            </label>
            <label>
              Filled
              <input className="component-input" defaultValue="Sam" />
            </label>
          </div>
          <div className="spec-block">
            <label>
              Building
              <select className="component-input">
                <option>Stonehenge II</option>
                <option>Vitality Residence</option>
              </select>
            </label>
            <label>
              Phone
              <input
                className="component-input"
                defaultValue="+971"
                aria-invalid="true"
                aria-describedby="example-error"
              />
            </label>
            <p id="example-error" className="form-error">
              Enter a complete number.
            </p>
          </div>
          <div className="spec-block">
            <label>
              Disabled
              <input className="component-input" disabled defaultValue="Not available" />
            </label>
            <Button variant="secondary" onClick={() => setDateOpen(true)}>
              <Icon name="calendar" />
              Date picker
            </Button>
          </div>
        </div>
        <h3>Property cards</h3>
        <div className="spec-cards">
          <PropertyCard studio={studios[0]} />
          <PropertyCard studio={studios[1]} soldOut />
        </div>
        <Ledger />
        <ConciergeStrip />
        <h3>Waiting on live data</h3>
        <p>
          These stay hidden on the landing page until real figures exist. The values here are
          examples only.
        </p>
        <div className="spec-live dark">
          <TonightChip data={{ free: 3, from: 320 }} />
        </div>
        <RatingRow data={{ average: "0.0", platforms: "[platform names]" }} />
      </section>
      <section className="spec-section">
        <h2>Interaction states</h2>
        <p>
          Use the navigation, currency menu and footer accordions in the frames above. The controls
          below demonstrate dates, guests and enquiry states.
        </p>
        <SearchBar
          building={building}
          setBuilding={setBuilding}
          range={range}
          setRange={setRange}
          guests={guests}
          setGuests={setGuests}
          onSearch={() => setDateOpen(true)}
          datesOpen={dateOpen}
          setDatesOpen={setDateOpen}
        />
        <div className="spec-components">
          {(["form", "error", "loading", "success"] as const).map((state) => (
            <Button key={state} variant="secondary" onClick={() => setOwner(state)}>
              Owner modal · {state}
            </Button>
          ))}
        </div>
      </section>
      <section className="spec-section">
        <h2>Decoration library</h2>
        <div className="spec-decoration dark pattern grain corners">
          <Kicker>Hairline &amp; diamond</Kicker>
          <Seal />
          <span className="step-number" aria-hidden="true">
            01
          </span>
          <div className="arch spec-arch">
            <img src={photo("welcome")} alt="Welcome tray illustrating the arch crop" />
          </div>
        </div>
      </section>
      <section className="spec-section">
        <h2>Section redlines</h2>
        <p>
          Content width: 1200 desktop, 688 tablet, 362 mobile. Main gutters: 24 / 24 / 16. Section
          rhythm: 160 / 120 / 88.
        </p>
        <dl className="spec-rules">
          {rules.map(([name, detail]) => (
            <div key={name}>
              <dt>{name}</dt>
              <dd>{detail}</dd>
            </div>
          ))}
        </dl>
      </section>
      <section className="spec-section">
        <h2>For client confirmation</h2>
        <p>Every number, claim and coordinate on the page that needs sign-off before launch.</p>
        <dl className="spec-rules">
          {[...new Map([...toConfirm, ...journeyToConfirm, ...pagesToConfirm, ...contactToConfirm] as [string, string][])].map(([name, detail]) => (
            <div key={name}>
              <dt>{name}</dt>
              <dd>{detail}</dd>
            </div>
          ))}
        </dl>
      </section>
      {owner && (
        <OwnerForm
          onClose={() => setOwner(null)}
          previewState={owner === "form" ? undefined : owner}
        />
      )}
    </main>
  );
}
