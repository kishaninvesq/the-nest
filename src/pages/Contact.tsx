import { useEffect, useRef, useState, type CSSProperties, type RefObject } from "react";
import { directions, driveTimes } from "../booking";
import {
  askConcierge,
  clock,
  contactEmail,
  contactPhone,
  deskAt,
  hours,
  languages,
  nightLine,
  partnerEmail,
  phoneLink,
  replyMinutes,
  sampleTeam,
  team,
  type Person,
  type Team,
} from "../contact";
import { newTab, OwnerPanel, PlanningPanel, StayingPanel, WriteForm } from "../contactPanels";
import { answerTopics, readyAnswers, searchHelp, topAnswers } from "../content";
import { BrowsePage } from "../journey";
import { Lines } from "../motion";
import { Icon, Kicker, LinkButton, photo, Photo, type IconName } from "../nest";
import { Link, previewState } from "../router";
import { Accordion, CopyButton } from "../ui";

/* The desk */
function useDesk() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 10_000);
    return () => clearInterval(timer);
  }, []);
  const state = previewState();
  if (state === "open") return { time: "21:42", open: true };
  if (state === "closed") return { time: "02:14", open: false };
  return deskAt(now);
}

function Avatar({ person }: { person: Person }) {
  return person.photo ? (
    <img src={photo(person.photo)} alt="" />
  ) : (
    <span className="initial">{person.name[0]}</span>
  );
}
const names = (people: Person[]) =>
  new Intl.ListFormat("en-GB").format(people.map(({ name }) => name));

function MessageButton() {
  return (
    <LinkButton variant="primary" href={askConcierge()} {...newTab}>
      <Icon name="whatsapp" />
      Message the concierge
    </LinkButton>
  );
}

function DeskCard({ people }: { people: Team | null }) {
  const { time, open } = useDesk();
  return (
    <div className="desk-card">
      <div className="desk-status">
        <p className={open ? "is-open" : ""}>
          <i aria-hidden="true" />
          {open ? "At the desk now" : `Back at ${clock(hours.from)} (Dubai time)`}
        </p>
        <p>
          <time>{time}</time> in Dubai
        </p>
      </div>
      {people && (
        <div className="desk-team">
          <span aria-hidden="true">
            {people.onToday.map((person) => (
              <Avatar key={person.name} person={person} />
            ))}
          </span>
          <p>{names(people.onToday)} are on today</p>
        </div>
      )}
      <MessageButton />
      <div className="desk-actions">
        <LinkButton href={phoneLink} aria-label={`Call ${contactPhone}`}>
          <Icon name="phone" size={17} />
          Call
        </LinkButton>
        <LinkButton href={`mailto:${contactEmail}`} aria-label={`Email ${contactEmail}`}>
          <Icon name="mail" size={18} />
          Email
        </LinkButton>
        <CopyButton value={contactEmail} label="Copy our email address" announce="Email copied" />
      </div>
      <p className="desk-promise">
        {!open && nightLine ? (
          <>
            Staying with us tonight? <a href={phoneLink}>Call the night line</a>, we’re awake.
          </>
        ) : replyMinutes ? (
          `Typical reply: under ${replyMinutes} minutes`
        ) : (
          "We reply within one working day."
        )}
      </p>
    </div>
  );
}

function Hero({ people, ref }: { people: Team | null; ref: RefObject<HTMLElement | null> }) {
  return (
    <section className="concierge-hero" ref={ref}>
      <div className="concierge-scene dark">
        <Photo name="welcome" position="60% 50%" alt="" loading="eager" fetchPriority="high" />
        <div>
          <Kicker>Concierge · JVC, Dubai</Kicker>
          <h1>
            <Lines
              lines={
                nightLine
                  ? ["We’re here,", <strong>day and night.</strong>]
                  : ["Your concierge", <strong>in JVC.</strong>]
              }
            />
          </h1>
          <p>
            One local team for bookings, stays and owners. Message us on WhatsApp and a real person
            replies.
          </p>
          <p className="hero-languages">
            <span className="sr-only">We speak </span>
            {languages.map((language) => (
              <span key={language}>
                <bdi lang={language === "العربية" ? "ar" : undefined}>{language}</bdi>
              </span>
            ))}
          </p>
        </div>
      </div>
      <DeskCard people={people} />
    </section>
  );
}

/* What's happening? */
type Panel = "now" | "stay" | "owner";
const situations: {
  id: Panel;
  title: string;
  line: string;
  image: string;
  position: string;
  urgent?: boolean;
}[] = [
  {
    id: "now",
    title: "I’m staying with you now",
    line: nightLine
      ? "Help right away, day or night."
      : `Help right away, ${clock(hours.from)}–${clock(hours.until)}.`,
    image: "terrace",
    position: "17% 50%",
    urgent: true,
  },
  {
    id: "stay",
    title: "I’m planning a stay",
    line: "Dates, studios, long stays.",
    image: "dubai-dusk",
    position: "88% 50%",
  },
  {
    id: "owner",
    title: "I own a property in Dubai",
    line: "Management, fees, your income.",
    image: "owner",
    position: "52% 50%",
  },
];

function WhatsHappening({ people }: { people: Team | null }) {
  const [open, setOpen] = useState<Panel | "">(() => {
    const asked = new URLSearchParams(window.location.search).get("topic");
    return situations.find(({ id }) => id === asked)?.id ?? "";
  });
  const chosen = useRef(false);
  const panel = useRef<HTMLDivElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (!open || !chosen.current) return;
    heading.current?.focus({ preventScroll: true });
    panel.current?.scrollIntoView({ block: "start" });
  }, [open]);
  return (
    <section className="shell happening" id="help" tabIndex={-1} aria-labelledby="happening-title">
      <h2 id="happening-title">
        What’s <strong>happening?</strong>
      </h2>
      <p>Pick one and we’ll show you the fastest way.</p>
      <div className="situations">
        {situations.map(({ id, title, line, image, position, urgent }) => (
          <button
            key={id}
            type="button"
            className="situation"
            aria-expanded={open === id}
            aria-controls="situation-panel"
            onClick={() => {
              chosen.current = true;
              setOpen(open === id ? "" : id);
            }}
          >
            <span className="situation-photo">
              <Photo name={image} position={position} alt="" />
            </span>
            <span className="situation-copy">
              {urgent && <span className="urgent-chip">Urgent help</span>}
              <strong>{title}</strong>
              <span>{line}</span>
            </span>
            <Icon name="chevron" size={20} />
          </button>
        ))}
      </div>
      <div
        className="situation-panel"
        id="situation-panel"
        data-panel={open}
        ref={panel}
        hidden={!open}
      >
        <div key={open}>
          {open === "now" && <StayingPanel heading={heading} />}
          {open === "stay" && <PlanningPanel heading={heading} />}
          {open === "owner" && <OwnerPanel heading={heading} people={people} />}
        </div>
      </div>
      <p className="something-else">
        Partnerships, press or something else? <Link to="/contact#write">Write to us</Link> or{" "}
        <a href={`mailto:${partnerEmail}`}>email {partnerEmail}</a>
      </p>
    </section>
  );
}

/* The people */
function MeetTheConcierge({ people }: { people: Team | null }) {
  const promise = replyMinutes
    ? `We reply on WhatsApp within ${replyMinutes} minutes from ${clock(hours.from)} to ${clock(hours.until)}, and within one working day by email.`
    : `The desk is open every day from ${clock(hours.from)} to ${clock(hours.until)}, Dubai time. Emails get a reply within one working day.`;
  return (
    <section className={`shell meet ${people ? "has-team" : ""}`} aria-labelledby="meet-title">
      <div>
        <h2 id="meet-title">
          The people <strong>answering you.</strong>
        </h2>
        <p>
          One licensed team in Dubai looks after every studio, every day. The person who helps you
          book is on the same team that prepares your room, registers your ID with the building and
          answers when something needs fixing.
        </p>
        <p className="meet-promise">{promise}</p>
      </div>
      {people ? (
        <ul>
          {people.onToday.map((person) => (
            <li key={person.name}>
              <Avatar person={person} />
              <h3>{person.name}</h3>
              <p>{person.role}</p>
              <p className="speaks">
                <span className="sr-only">Speaks </span>
                {person.speaks.map((language) => (
                  <span key={language}>{language}</span>
                ))}
              </p>
            </li>
          ))}
        </ul>
      ) : (
        <Photo
          name="linen"
          position="50% 50%"
          alt="A studio made up for the next guest, with fresh linen and the balcony doors open to the skyline"
        />
      )}
    </section>
  );
}

/* Find us */
/** Pixels from the middle of jvc-map.svg, measured from each building's OpenStreetMap outline. */
const places = [
  { name: "Stonehenge II", x: -171, y: 111, image: "dubai-dusk", position: "20% 80%" },
  { name: "Vitality Residence", x: 211, y: -127, image: "pool", position: "30% 50%" },
];
const driveIcons: Record<string, IconName> = {
  "Dubai Marina": "pool",
  "Mall of the Emirates": "tag",
  "Downtown Dubai": "building",
  "DXB Airport": "plane",
};
function FindUs() {
  return (
    <section className="shell find-us" aria-labelledby="find-title">
      <h2 id="find-title">
        Two buildings, <strong>one neighbourhood.</strong>
      </h2>
      <div className="jvc">
        <div className="jvc-map">
          <img
            src={`${import.meta.env.BASE_URL}nest/jvc-map.svg`}
            width={1700}
            height={900}
            loading="lazy"
            alt="Street map of Jumeirah Village Circle. Stonehenge II and Vitality Residence are a few streets apart."
          />
          {places.map(({ name, x, y }) => (
            <span
              key={name}
              className="jvc-pin"
              aria-hidden="true"
              style={{ "--x": `${x}px`, "--y": `${y}px` } as CSSProperties}
            >
              <Icon name="pin" />
              <b>{name}</b>
            </span>
          ))}
          <small>
            ©{" "}
            <a href="https://www.openstreetmap.org/copyright" {...newTab}>
              OpenStreetMap contributors
            </a>
          </small>
        </div>
        <ul className="jvc-cards">
          {places.map(({ name, image, position }) => (
            <li key={name}>
              <Photo name={image} position={position} alt="" />
              <div>
                <h3>{name}</h3>
                <p>Jumeirah Village Circle</p>
                <a href={directions(name)} {...newTab}>
                  Directions<span className="sr-only"> to {name}</span>
                  <Icon name="arrow" size={15} />
                </a>
              </div>
            </li>
          ))}
        </ul>
      </div>
      <div className="getting-here">
        <div>
          <h3>Getting here</h3>
          <p>
            In a taxi or Careem, give the building’s name and say Jumeirah Village Circle. “JVC” on
            its own covers a lot of streets.
          </p>
        </div>
        <dl>
          {driveTimes.map(([place, minutes]) => (
            <div key={place}>
              <dt>
                <Icon name={driveIcons[place]} />
                {place}
              </dt>
              <dd>{minutes} min</dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}

/* Answers */
function Answers() {
  const [term, setTerm] = useState("");
  const [topic, setTopic] = useState("");
  const searching = term.trim() !== "";
  const items = searching
    ? searchHelp(term, readyAnswers).slice(0, 6)
    : topic
      ? answerTopics[topic]
      : topAnswers;
  return (
    <section className="contact-answers" aria-labelledby="answers-title">
      <div className="shell">
        <div>
          <h2 id="answers-title">
            Answers before <strong>you write</strong>
          </h2>
          <form role="search" onSubmit={(event) => event.preventDefault()}>
            <label className="sr-only" htmlFor="answers-search">
              Search answers
            </label>
            <Icon name="search" />
            <input
              id="answers-search"
              type="search"
              autoComplete="off"
              placeholder="Search answers…"
              value={term}
              onChange={(event) => {
                setTerm(event.target.value);
                setTopic("");
              }}
            />
          </form>
          <div className="filter-chips" role="group" aria-label="Answers about">
            {Object.keys(answerTopics).map((name) => (
              <button
                key={name}
                type="button"
                aria-pressed={topic === name}
                onClick={() => {
                  setTerm("");
                  setTopic(topic === name ? "" : name);
                }}
              >
                {name}
              </button>
            ))}
          </div>
          <Link to="/help" className="text-arrow">
            All answers in the Help Center
            <Icon name="arrow" size={17} />
          </Link>
        </div>
        <div>
          <p className="sr-only" role="status">
            {searching ? `${items.length} answers found` : ""}
          </p>
          {items.length ? (
            // A new list starts fresh, with its first answer open.
            <Accordion key={searching ? "search" : topic} items={items} startOpen={!searching} />
          ) : (
            <p className="no-answers">
              Nothing found for “{term.trim()}”.{" "}
              <a href={askConcierge(`I have a question about: ${term.trim()}`)} {...newTab}>
                Ask the concierge
              </a>{" "}
              instead.
            </p>
          )}
        </div>
      </div>
    </section>
  );
}

/* The general form */
function WriteToUs() {
  return (
    <section className="shell contact-write" id="write" tabIndex={-1} aria-labelledby="write-title">
      <div>
        <h2 id="write-title">
          Didn’t find it? <strong>Write to us.</strong>
        </h2>
        <p>
          Questions, partnerships, press or anything else. Your message goes to our team in Dubai,
          and we reply within one working day.
        </p>
        <p>
          Need an answer sooner?{" "}
          <a href={askConcierge()} {...newTab}>
            Message us on WhatsApp
          </a>
        </p>
      </div>
      <div className="write-card">
        <WriteForm />
      </div>
    </section>
  );
}

/** On phones, the message button follows along wherever the page doesn't already offer one. */
function MessageBar({ hero }: { hero: RefObject<HTMLElement | null> }) {
  const [shown, setShown] = useState(false);
  useEffect(() => {
    const covered = new Set<Element>();
    const watched = [
      hero.current,
      document.querySelector(".situation-panel"),
      document.querySelector(".contact-write"),
      document.querySelector(".contact-closing"),
    ];
    const observer = new IntersectionObserver((entries) => {
      for (const { target, isIntersecting } of entries)
        covered[isIntersecting ? "add" : "delete"](target);
      setShown(!covered.size);
    });
    for (const one of watched) if (one) observer.observe(one);
    return () => observer.disconnect();
  }, [hero]);
  return (
    <div className={`message-bar ${shown ? "is-shown" : ""}`}>
      <MessageButton />
    </div>
  );
}

/* For search engines */
const description =
  "Message The Nest’s local concierge in JVC, Dubai on WhatsApp, +971 50 269 6659. Help with bookings, stays and owners. DET Permit No. 4023647.";
/** Add `openingHoursSpecification` and the office's street address once the client confirms them. */
const structuredData = {
  "@context": "https://schema.org",
  "@type": "ContactPage",
  name: "Contact The Nest",
  description,
  mainEntity: {
    "@type": "LocalBusiness",
    name: "THE NEST Vacation Homes Rental",
    url: "https://thenest.ae",
    telephone: contactPhone.replace(/\s/g, ""),
    email: contactEmail,
    address: {
      "@type": "PostalAddress",
      addressLocality: "Jumeirah Village Circle",
      addressRegion: "Dubai",
      addressCountry: "AE",
    },
    identifier: {
      "@type": "PropertyValue",
      name: "DET Licensed Holiday Home Operator permit",
      value: "4023647",
    },
  },
};
function useDescription(text: string) {
  useEffect(() => {
    const tag = document.querySelector<HTMLMetaElement>('meta[name="description"]');
    if (!tag) return;
    const before = tag.content;
    tag.content = text;
    return () => void (tag.content = before);
  }, [text]);
}

export default function Contact() {
  const people = previewState() === "team" ? sampleTeam : team;
  const hero = useRef<HTMLElement>(null);
  useDescription(description);
  return (
    <BrowsePage className="contact-page">
      <script type="application/ld+json">{JSON.stringify(structuredData)}</script>
      <Hero people={people} ref={hero} />
      <nav className="shell already-booked" aria-label="Your booking">
        <p>Already booked?</p>
        {[
          ["Manage your booking", "/manage-booking"],
          ["Upload your ID", "/manage-booking"],
          ["Check-in guide", "/house-rules#check-in"],
        ].map(([label, to]) => (
          <Link key={label} to={to}>
            {label}
          </Link>
        ))}
      </nav>
      <WhatsHappening people={people} />
      <MeetTheConcierge people={people} />
      <FindUs />
      <Answers />
      <WriteToUs />
      <section className="contact-closing dark" aria-labelledby="closing-title">
        <Photo name="dubai-dusk" position="50% 62%" alt="" />
        <div>
          <h2 id="closing-title">
            Wherever you are in your stay, <strong>we’re one message away.</strong>
          </h2>
          <MessageButton />
        </div>
      </section>
      <MessageBar hero={hero} />
    </BrowsePage>
  );
}
