import { useEffect, useRef, useState, type ReactNode, type TouchEvent } from "react";
import { studioNumber, studioPath } from "./booking";
import {
  Button,
  Icon,
  IconButton,
  imageAlts,
  Kicker,
  ledger,
  LinkButton,
  Photo,
  price,
  rating,
  whatsapp,
  type Rating,
  type Studio,
  type Tonight,
} from "./nest";
import { CountUp, Lines, useReducedMotion } from "./motion";
import { Link } from "./router";
import { useSite } from "./store";

export function TonightChip({ data }: { data: Tonight }) {
  return (
    <p className="tonight-chip">
      <span className="tonight-dot" aria-hidden="true" />
      {data.free} {data.free === 1 ? "studio" : "studios"} free tonight · from AED {data.from}
    </p>
  );
}

export function Ledger() {
  return (
    <section className="shell ledger" aria-label="The Nest booking benefits">
      {ledger.map((item) => (
        <div className="ledger-item" key={item.label}>
          <p className="ledger-figure">
            {item.count !== undefined && <CountUp to={item.count} />}
            {item.figure}
          </p>
          <h2>{item.label}</h2>
          <p className="ledger-line">{item.line}</p>
        </div>
      ))}
    </section>
  );
}

const galleryExtras = ["ivory", "owner", "pool", "sunlit", "linen"];
/** The studio's cover first, then shared photos of the buildings and other rooms. */
export const studioPhotos = (studio: Studio) => [
  { name: studio.img, position: studio.position, alt: studio.alt },
  ...galleryExtras
    .filter((name) => name !== studio.img)
    .slice(0, 4)
    .map((name) => ({ name, position: "50% 50%", alt: imageAlts[name] })),
];
/** Which photo a card shows, with touch handlers for swiping anywhere on the card. */
export function useSlides(length: number) {
  const [slide, setSlide] = useState(0);
  const touch = useRef<{ x: number; y: number } | null>(null);
  const change = (offset: number) => setSlide((current) => (current + offset + length) % length);
  return {
    slide,
    change,
    swipe: {
      onTouchStart: (event: TouchEvent<HTMLElement>) => {
        touch.current = { x: event.touches[0].clientX, y: event.touches[0].clientY };
      },
      onTouchEnd: (event: TouchEvent<HTMLElement>) => {
        if (!touch.current) return;
        const x = event.changedTouches[0].clientX - touch.current.x;
        const y = event.changedTouches[0].clientY - touch.current.y;
        touch.current = null;
        if (Math.abs(x) < 40 || Math.abs(x) < Math.abs(y)) return;
        const rtl = getComputedStyle(event.currentTarget).direction === "rtl";
        change(x < 0 !== rtl ? 1 : -1);
      },
    },
  };
}

export function StudioMedia({
  studio,
  slide,
  change,
  children,
}: {
  studio: Studio;
  slide: number;
  change: (offset: number) => void;
  children?: ReactNode;
}) {
  const { saved, toggleSaved } = useSite();
  const images = studioPhotos(studio);
  const image = images[slide];
  const isSaved = saved.includes(studio.id);
  return (
    <div className="property-media">
      <Photo name={image.name} position={image.position} alt={image.alt} />
      <IconButton
        className={`heart ${isSaved ? "saved" : ""}`}
        icon="heart"
        label={`Save ${studio.name} to wishlist`}
        aria-pressed={isSaved}
        onClick={() => toggleSaved(studio.id)}
      />
      <div className="gallery-arrows">
        <IconButton
          icon="left"
          label={`Previous photo of ${studio.name}`}
          onClick={() => change(-1)}
        />
        <IconButton icon="right" label={`Next photo of ${studio.name}`} onClick={() => change(1)} />
      </div>
      {children}
      <div className="gallery-dots" aria-hidden="true">
        {images.map((item, index) => (
          <span key={item.name} className={index === slide ? "active" : ""} />
        ))}
      </div>
      <span className="sr-only" aria-live="polite">
        Photo {slide + 1} of {images.length}: {image.alt}
      </span>
    </div>
  );
}

export function PropertyCard({
  studio,
  soldOut = false,
  wide = false,
  lead = false,
}: {
  studio: Studio;
  soldOut?: boolean;
  /** Spans two columns with its details set over the photo. */
  wide?: boolean;
  /** The one studio that carries the section's gold button. */
  lead?: boolean;
}) {
  const { currency } = useSite();
  const { slide, change, swipe } = useSlides(studioPhotos(studio).length);
  const number = studioNumber(studio);
  const to = studioPath(studio);
  const specs = <p className="property-specs">Studio · Sleeps 2 · Balcony · Pool &amp; gym</p>;
  return (
    <article className={`property-card ${wide ? "property-wide dark" : ""}`} {...swipe}>
      <StudioMedia studio={studio} slide={slide} change={change}>
        <span className="building-tag">{studio.building}</span>
        {soldOut && <span className="sold-tag">Dates unavailable</span>}
        {!wide && !soldOut && (
          <p className={`quick-look ${studio.freeDates?.length ? "" : "is-fallback"}`}>
            <Icon name="calendar" size={16} />
            {studio.freeDates?.length
              ? `Free: ${studio.freeDates.slice(0, 3).join(" · ")}`
              : "See dates and prices"}
          </p>
        )}
      </StudioMedia>
      {wide ? (
        <div className="property-overlay">
          <p className="property-number">{number}</p>
          <h3>{studio.name}</h3>
          {specs}
          <div className="property-overlay-row">
            <p className="property-rate">
              <span>From</span> {price(studio.aed, currency)} <span>/ night</span>
            </p>
            <Link to={to} className={`btn ${lead ? "btn-primary" : "btn-ghost"} stretched`}>
              View studio<span className="sr-only">: {studio.name}</span>
            </Link>
          </div>
        </div>
      ) : (
        <div className="property-body">
          <p className="property-number">
            {number} — {studio.building}
          </p>
          <h3>
            <Link to={to} className="stretched">
              {studio.name}
              <span className="sr-only">: view studio</span>
            </Link>
          </h3>
          {specs}
          <div className="property-price">
            <p className="property-rate">
              {price(studio.aed, currency)} <span>/ night</span>
            </p>
            <span className="view-arrow" aria-hidden="true">
              <Icon name="arrow" />
            </span>
          </div>
        </div>
      )}
    </article>
  );
}

export function ConciergeStrip() {
  return (
    <aside className="concierge-strip dark grain" aria-label="Help choosing a studio">
      <div>
        <p className="concierge-question">Not sure which studio?</p>
        <p>Tell us your dates and we’ll pick the best fit.</p>
      </div>
      <LinkButton variant="ghost" href={whatsapp()} target="_blank" rel="noreferrer">
        <Icon name="whatsapp" />
        Ask our concierge
      </LinkButton>
    </aside>
  );
}

const steps = [
  {
    title: "Book direct in seconds",
    copy: "Check dates across Stonehenge II and Vitality Residence with our local team, without platform service fees.",
    image: { name: "ivory", position: "70% 50%" },
  },
  {
    title: "Check in from your phone",
    copy: "Verify your passport before you arrive. We register you with the building, and your self check-in guide arrives on WhatsApp.",
    image: { name: "welcome", position: "64% 50%" },
  },
  {
    title: "Stay like it’s a five-star",
    copy: "Hotel-grade linens, fast Wi-Fi and a local Dubai team on call for your whole stay.",
    image: { name: "linen", position: "90% 50%" },
  },
];

export function WhyBook() {
  const reduced = useReducedMotion();
  const [current, setCurrent] = useState<number | null>(null);
  const list = useRef<HTMLOListElement>(null);
  useEffect(() => {
    if (reduced || !list.current) return;
    const items = Array.from(list.current.children);
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries)
          if (entry.isIntersecting) setCurrent(items.indexOf(entry.target));
      },
      { rootMargin: "-48% 0px -48% 0px" },
    );
    items.forEach((item) => observer.observe(item));
    return () => observer.disconnect();
  }, [reduced]);
  // The check-in step is the resting image, and the only one shown with reduced motion.
  const active = reduced ? null : current;
  const shown = active ?? 1;
  return (
    <section className="why-section section-gap" aria-labelledby="why-title">
      <div className="shell why-grid">
        <div className="why-media" aria-hidden="true">
          <div className="why-photos">
            {steps.map(({ image }, index) => (
              <Photo
                key={image.name}
                name={image.name}
                position={image.position}
                alt=""
                className={index === shown ? "is-shown" : ""}
              />
            ))}
          </div>
          <div className={`checkin-note ${shown === 1 ? "is-shown" : ""}`}>
            <Icon name="check" size={18} />
            Check-in guide sent · 14:02
          </div>
        </div>
        <div className="why-copy">
          <Kicker index="02">Hospitality, managed by experts</Kicker>
          <h2 id="why-title">
            <Lines
              lines={[
                "Why book",
                <>
                  with <strong>The Nest</strong>
                </>,
              ]}
            />
          </h2>
          <ol className="steps" ref={list}>
            {steps.map((step, index) => (
              <li key={step.title} className={index === active ? "is-active" : ""}>
                <span className="step-number" aria-hidden="true">
                  0{index + 1}
                </span>
                <div>
                  <h3>{step.title}</h3>
                  <p>{step.copy}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </section>
  );
}

const reviews = [
  {
    name: "Sarah M.",
    stay: "Stayed at Stonehenge II, Mar 2026",
    quote:
      "Incredible stay at Stonehenge\u00a0II. Spotless, stylish, and the WhatsApp team answered within minutes.",
  },
  {
    name: "Daniel K.",
    stay: "Stayed at Vitality Residence",
    quote:
      "A perfect staycation at Vitality Residence. High-speed Wi-Fi, pool access, and seamless check-in.",
  },
];
const twoDigits = (value: number) => String(value).padStart(2, "0");

export function RatingRow({ data }: { data: Rating }) {
  return (
    <div className="rating-row">
      <p className="rating-average">{data.average} average</p>
      <p>from verified stays on {data.platforms}</p>
    </div>
  );
}

export function Reviews() {
  const [current, setCurrent] = useState(0);
  const move = (offset: number) =>
    setCurrent((index) => (index + offset + reviews.length) % reviews.length);
  return (
    <section id="reviews" className="reviews-section section-gap" aria-labelledby="reviews-title">
      <Kicker index="03">Guest experiences</Kicker>
      <h2 id="reviews-title" className="sr-only">
        What guests wrote after they left
      </h2>
      <span className="quote-mark" aria-hidden="true">
        “
      </span>
      <div className="review-stack" aria-live="polite">
        {reviews.map((review, index) => (
          <figure
            key={review.name}
            className={index === current ? "is-shown" : ""}
            aria-hidden={index !== current}
          >
            <blockquote>{review.quote}</blockquote>
            <figcaption>
              <span className="stars" aria-hidden="true">
                {[1, 2, 3, 4, 5].map((value) => (
                  <Icon key={value} name="star" size={16} />
                ))}
              </span>
              <span className="sr-only">Example rating: 5 out of 5. </span>
              <span>
                {review.name} — {review.stay}
              </span>
            </figcaption>
          </figure>
        ))}
      </div>
      <div className="review-controls">
        <IconButton icon="left" label="Previous review" onClick={() => move(-1)} />
        <span>
          {twoDigits(current + 1)} / {twoDigits(reviews.length)}
        </span>
        <IconButton icon="right" label="Next review" onClick={() => move(1)} />
      </div>
      {rating && <RatingRow data={rating} />}
      <p className="review-disclaimer">Sample excerpts · verified reviews pending</p>
    </section>
  );
}

const leases = [
  { name: "Long lease", detail: "Fixed yearly rent", bar: "bar-lease" },
  { name: "With The Nest", detail: "Nightly rates, seasonal pricing", bar: "bar-nest" },
];

export function Owners({ onEstimate, index }: { onEstimate: () => void; index?: string }) {
  return (
    <section
      id="owners"
      className="shell owners-section section-gap"
      aria-labelledby="owners-title"
    >
      <div className="owners-card dark grain pattern">
        <div className="owners-media">
          <div className="owners-arch">
            <Photo
              name="terrace"
              position="14% 50%"
              alt="Studio lounge at dusk with a leather sofa beneath a lit pendant lamp"
            />
            <div className="estimate-chip">
              <span className="estimate-icon">
                <Icon name="document" size={17} />
              </span>
              <p>
                <strong>Free income estimate</strong>
                <span>Ready within one working day</span>
              </p>
            </div>
          </div>
        </div>
        <div className="owners-copy">
          <Kicker index={index}>For property owners</Kicker>
          <h2 id="owners-title">
            <Lines
              lines={[
                "Your home, earning more",
                <>
                  than <strong>a long lease</strong>
                </>,
              ]}
            />
          </h2>
          <p className="owners-intro">
            Tell us about your apartment and get a free short-term rental income estimate within one
            working day.
          </p>
          <figure className="lease-bars">
            {leases.map(({ name, detail, bar }) => (
              <div key={name}>
                <p>
                  <strong>{name}</strong> <span>{detail}</span>
                </p>
                <i className={bar} aria-hidden="true" />
              </div>
            ))}
            <figcaption>
              Illustration only. Your estimate shows real figures for your unit.
            </figcaption>
          </figure>
          <ul>
            {[
              "DET licensing handled",
              "Furnishing & styling",
              "Dynamic pricing",
              "Housekeeping & guest care",
            ].map((item) => (
              <li key={item}>
                <Icon name="check" size={16} />
                {item}
              </li>
            ))}
          </ul>
          <div className="owners-actions">
            <Button onClick={onEstimate}>
              See what my home could earn <Icon name="arrow" size={17} />
            </Button>
            <LinkButton
              variant="ghost"
              href={whatsapp("Hello The Nest, I’d like to ask about listing my home.")}
              target="_blank"
              rel="noreferrer"
            >
              Talk to us
            </LinkButton>
          </div>
        </div>
      </div>
    </section>
  );
}
