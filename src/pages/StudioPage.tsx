import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import {
  cancellation,
  count,
  emptyRange,
  guestSummary,
  isFree,
  isStay,
  nextFree,
  nightsIn,
  quote,
  sampleRating,
  shortDate,
  stayDates,
  stayRules,
  studioNumber,
  today,
  type Stay,
} from "../booking";
import { DatesDialog, Dialog, GuestRows, RangeCalendar } from "../controls";
import {
  BrowsePage,
  InfoTip,
  Notice,
  PolicyBox,
  Popover,
  PriceBreakdown,
  RatingLine,
  StudioMap,
  TrustRow,
} from "../journey";
import {
  Button,
  Icon,
  IconButton,
  Photo,
  price,
  SmallSeal,
  studios,
  whatsapp,
  type IconName,
  type Studio,
} from "../nest";
import { Link, navigate, previewState } from "../router";
import { PropertyCard, studioPhotos } from "../sections";
import { useSite } from "../store";

const included: [IconName, string][] = [
  ["wifi", "Fast Wi-Fi, 300 Mbps"],
  ["cool", "Air conditioning"],
  ["bed", "King bed with hotel-grade linen"],
  ["kitchen", "Kitchenette with hob and fridge"],
  ["balcony", "Private balcony"],
  ["tv", "Smart TV"],
  ["desk", "Desk or dining table"],
  ["washer", "Washing machine"],
  ["pool", "Shared pool"],
  ["gym", "Building gym"],
];
const allAmenities: Record<string, string[]> = {
  "Bedroom & linen": ["King bed", "Cotton bed linen", "Blackout curtains", "Wardrobe and hangers"],
  Kitchen: ["Induction hob", "Fridge with freezer", "Microwave", "Kettle", "Cookware and plates"],
  Bathroom: ["Walk-in shower", "Bath towels", "Hairdryer", "Shampoo and body wash"],
  Building: ["Pool", "Gym", "Covered parking", "Lift", "24-hour security"],
  Safety: ["Smoke alarm", "Fire extinguisher", "First aid kit"],
};
const notIncluded = ["Iron", "Oven"];
const driveTimes = [
  ["Dubai Marina", 15],
  ["Mall of the Emirates", 15],
  ["Downtown Dubai", 25],
  ["DXB Airport", 35],
];
const scores = [
  ["Cleanliness", 4.9],
  ["Location", 4.7],
  ["Check-in", 5],
  ["Value", 4.8],
] as const;
const sampleReviews = [
  ["Sarah M.", "Mar 2026", "Spotless, stylish, and the WhatsApp team answered within minutes."],
  ["Daniel K.", "Feb 2026", "High-speed Wi-Fi, pool access and a seamless check-in."],
  [
    "Sample guest",
    "Jan 2026",
    "A longer sample review, here to show how the text folds after four lines. The balcony was the best part of the stay, with a coffee in the morning and the skyline at night. The bed was comfortable, the kitchen had what we needed for simple meals, and the building staff knew our names by the second day. We would stay again.",
  ],
  ["Sample guest", "Dec 2025", "Quiet building, easy parking and clear instructions on arrival."],
  ["Sample guest", "Nov 2025", "Great value for a long weekend. The gym was a bonus."],
  ["Sample guest", "Oct 2025", "The check-in guide made a midnight arrival simple."],
].map(([name, month, text]) => ({ name, month, text }));

/* Gallery */
function Lightbox({
  studio,
  start,
  onClose,
}: {
  studio: Studio;
  start: number;
  onClose: () => void;
}) {
  const photos = studioPhotos(studio);
  const [index, setIndex] = useState(start);
  const ref = useRef<HTMLDialogElement>(null);
  const move = (offset: number) =>
    setIndex((current) => (current + offset + photos.length) % photos.length);
  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    const dialog = ref.current!;
    dialog.showModal();
    return () => {
      // Close first: the page behind can't take focus while the viewer is still modal.
      dialog.close();
      opener?.focus();
    };
  }, []);
  function keys(event: KeyboardEvent) {
    const forward = getComputedStyle(event.currentTarget).direction === "rtl" ? -1 : 1;
    if (event.key === "ArrowRight") move(forward);
    if (event.key === "ArrowLeft") move(-forward);
  }
  return (
    <dialog
      ref={ref}
      className="lightbox dark"
      aria-label={`Photos of ${studio.name}`}
      onKeyDown={keys}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
    >
      <header>
        <p aria-live="polite">
          {index + 1} / {photos.length}
          <span className="sr-only">: {photos[index].alt}</span>
        </p>
        <IconButton icon="close" label="Close photos" onClick={onClose} />
      </header>
      <IconButton icon="left" label="Previous photo" onClick={() => move(-1)} />
      <figure>
        <Photo name={photos[index].name} alt="" loading="eager" />
        <figcaption>{photos[index].alt}</figcaption>
      </figure>
      <IconButton icon="right" label="Next photo" onClick={() => move(1)} />
      <div className="lightbox-strip">
        {photos.map((photo, one) => (
          <button
            key={photo.name}
            type="button"
            aria-label={`Photo ${one + 1}: ${photo.alt}`}
            aria-current={one === index}
            onClick={() => setIndex(one)}
          >
            <Photo name={photo.name} alt="" />
          </button>
        ))}
      </div>
    </dialog>
  );
}

function Gallery({ studio, onOpen }: { studio: Studio; onOpen: (index: number) => void }) {
  const { saved, toggleSaved } = useSite();
  const photos = studioPhotos(studio);
  const [seen, setSeen] = useState(0);
  return (
    <div className="gallery">
      <div
        className="gallery-photos"
        onScroll={({ currentTarget: track }) =>
          setSeen(Math.round(Math.abs(track.scrollLeft) / track.clientWidth))
        }
      >
        {photos.map((photo, index) => (
          <button
            key={photo.name}
            type="button"
            aria-label={`Open photo ${index + 1} of ${photos.length}: ${photo.alt}`}
            onClick={() => onOpen(index)}
          >
            <Photo
              name={photo.name}
              position={photo.position}
              alt=""
              loading={index ? "lazy" : "eager"}
            />
          </button>
        ))}
      </div>
      <Button variant="secondary" className="btn-md gallery-all" onClick={() => onOpen(0)}>
        <Icon name="grid" size={16} />
        View all {photos.length} photos
      </Button>
      <div className="gallery-mobile">
        <IconButton icon="left" label="Back to all stays" onClick={() => navigate("/stays")} />
        <IconButton
          icon="heart"
          className={saved.includes(studio.id) ? "saved" : ""}
          label={`Save ${studio.name} to wishlist`}
          aria-pressed={saved.includes(studio.id)}
          onClick={() => toggleSaved(studio.id)}
        />
        <span aria-hidden="true">
          {seen + 1} / {photos.length}
        </span>
      </div>
    </div>
  );
}

/* Booking widget */
const wide = () => window.matchMedia("(min-width: 1051px)").matches;

function BookingWidget({
  studio,
  taken,
  suggestion,
  onReserve,
  onDates,
}: {
  studio: Studio;
  taken: boolean;
  suggestion: Stay;
  onReserve: () => void;
  onDates: () => void;
}) {
  const { currency, range, setRange, guests, setGuests } = useSite();
  const [open, setOpen] = useState<"" | "dates" | "guests">("");
  const nights = nightsIn(range);
  const openDates = () => (wide() ? setOpen(open === "dates" ? "" : "dates") : onDates());
  return (
    <aside className="booking-widget" aria-label="Book this studio">
      <div className="widget-price">
        <p className="property-rate">
          {price(studio.aed, currency)} <span>/ night</span>
        </p>
        <RatingLine />
      </div>
      <div className="widget-fields">
        {(["Check in", "Check out"] as const).map((label) => {
          const date = label === "Check in" ? range.start : range.end;
          return (
            <button
              key={label}
              type="button"
              aria-haspopup="dialog"
              aria-expanded={open === "dates"}
              onClick={openDates}
            >
              <span className="field-label">{label}</span>
              <span className={`field-value ${date ? "" : "placeholder"}`}>
                {date ? shortDate(date) : "Add date"}
              </span>
            </button>
          );
        })}
        <button
          type="button"
          aria-haspopup="dialog"
          aria-expanded={open === "guests"}
          onClick={() => setOpen(open === "guests" ? "" : "guests")}
        >
          <span className="field-label">Guests</span>
          <span className="field-value">{guestSummary(guests)}</span>
        </button>
        {open === "dates" && (
          <Popover label="Choose dates" className="dates-popover" onClose={() => setOpen("")}>
            <RangeCalendar range={range} onChange={setRange} studio={studio} />
            <div className="popover-foot">
              <Button variant="secondary" className="btn-md" onClick={() => setRange(emptyRange)}>
                Clear dates
              </Button>
              <Button variant="dark" className="btn-md" onClick={() => setOpen("")}>
                Done
              </Button>
            </div>
          </Popover>
        )}
        {open === "guests" && (
          <Popover label="Guests" className="guests-popover" onClose={() => setOpen("")}>
            <GuestRows guests={guests} setGuests={setGuests} />
          </Popover>
        )}
      </div>
      {taken ? (
        <Notice
          tone="warning"
          title="These dates were just booked."
          action={
            <Button variant="dark" className="btn-md" onClick={() => setRange(suggestion)}>
              Use these dates
            </Button>
          }
        >
          Next free: {stayDates(suggestion)}.
        </Notice>
      ) : (
        <>
          <Button className="btn-wide" onClick={() => (nights ? onReserve() : openDates())}>
            Reserve
          </Button>
          <p className="widget-hint">You’ll review everything before paying.</p>
        </>
      )}
      {previewState() === "loading" ? (
        <div className="skeleton-rows" aria-busy="true" aria-label="Loading prices">
          <i />
          <i />
          <i />
          <i />
        </div>
      ) : (
        nights > 0 && !taken && <PriceBreakdown studio={studio} nights={nights} />
      )}
      <TrustRow />
      <p className="widget-help">
        Questions?{" "}
        <a
          href={whatsapp(`Hello The Nest, I have a question about ${studio.name}.`)}
          target="_blank"
          rel="noreferrer"
        >
          Ask on WhatsApp
        </a>
      </p>
    </aside>
  );
}

/* Page sections */
function Cancellation({ start }: { start: Date | null }) {
  const marks = start && cancellation(start);
  const segments = [
    {
      tone: "success",
      title: "Full refund",
      when: marks
        ? `Until ${shortDate(marks.freeUntil)}`
        : `Until ${stayRules.fullRefundDays} days before`,
    },
    {
      tone: "warning",
      title: "50% refund",
      when: marks
        ? `Until ${shortDate(marks.halfUntil)}`
        : `${stayRules.fullRefundDays}–${stayRules.halfRefundDays} days before`,
    },
    {
      tone: "none",
      title: "No refund",
      when: marks ? `After ${shortDate(marks.halfUntil)}` : "Within 48 hours of check-in",
    },
  ];
  return (
    <section className="studio-section" aria-labelledby="cancel-title">
      <h2 id="cancel-title">Cancellation</h2>
      <ol className="cancel-line">
        {segments.map(({ tone, title, when }) => (
          <li key={title} className={`tone-${tone}`}>
            <strong>{title}</strong>
            <span>{when}</span>
          </li>
        ))}
      </ol>
      <button type="button" className="edit-link" onClick={() => navigate("/cancellation-policy")}>
        Full cancellation policy
      </button>
    </section>
  );
}

function ReviewItem({
  review,
  building,
  full = false,
}: {
  review: (typeof sampleReviews)[number];
  building: string;
  /** Shows the whole text, for the window that lists every review. */
  full?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const long = !full && review.text.length > 180;
  return (
    <li>
      <p>
        <strong>{review.name}</strong> {review.month} · {building}
      </p>
      <blockquote className={long && !open ? "is-folded" : ""}>{review.text}</blockquote>
      {long && (
        <button
          type="button"
          className="edit-link"
          aria-expanded={open}
          onClick={() => setOpen(!open)}
        >
          {open ? "Read less" : "Read more"}
        </button>
      )}
    </li>
  );
}

function AllReviews({ building, onClose }: { building: string; onClose: () => void }) {
  const [term, setTerm] = useState("");
  const [newest, setNewest] = useState(true);
  const found = sampleReviews.filter(({ text, name }) =>
    `${text} ${name}`.toLowerCase().includes(term.trim().toLowerCase()),
  );
  return (
    <Dialog title="Guest reviews" className="wide-dialog" onClose={onClose}>
      <div className="review-tools">
        <label>
          Search reviews
          <input type="search" value={term} onChange={(event) => setTerm(event.target.value)} />
        </label>
        <label>
          Sort by
          <select
            value={newest ? "Newest" : "Oldest"}
            onChange={(event) => setNewest(event.target.value === "Newest")}
          >
            <option>Newest</option>
            <option>Oldest</option>
          </select>
        </label>
      </div>
      <p className="dialog-intro" role="status">
        {found.length} of {sampleReviews.length} sample reviews
      </p>
      <ul className="review-list is-single">
        {(newest ? found : [...found].reverse()).map((review) => (
          <ReviewItem full key={review.month} review={review} building={building} />
        ))}
      </ul>
    </Dialog>
  );
}

export default function StudioPage({ studio }: { studio: Studio }) {
  const { currency, range, setRange, saved, toggleSaved, reserve } = useSite();
  const [photo, setPhoto] = useState<number | null>(null);
  const [modal, setModal] = useState<"" | "amenities" | "reviews" | "dates">("");
  const [reserveNext, setReserveNext] = useState(false);
  const [more, setMore] = useState(false);
  const [shared, setShared] = useState(false);
  const nights = nightsIn(range);
  const taken = isStay(range) && (!isFree(studio, range) || previewState() === "unavailable");
  const suggestion = nextFree(
    studio,
    previewState() === "unavailable" && range.end ? range.end : (range.start ?? today()),
    nights,
  );
  const isSaved = saved.includes(studio.id);
  const siblings = studios.filter(
    (one) => one.building === studio.building && one.id !== studio.id,
  );

  async function share() {
    const url = window.location.href;
    try {
      if (navigator.share) await navigator.share({ title: studio.name, url });
      else {
        await navigator.clipboard.writeText(url);
        setShared(true);
      }
    } catch {
      // Closing the share sheet lands here too, and needs no message.
    }
  }
  function openDates(thenReserve: boolean) {
    setReserveNext(thenReserve);
    setModal("dates");
  }

  return (
    <BrowsePage className="studio-page">
      <div className="shell studio-top">
        <nav aria-label="Breadcrumb">
          <ol>
            <li>
              <Link to="/stays">Stays</Link>
            </li>
            <li>
              <Link to={`/stays?building=${encodeURIComponent(studio.building)}`}>
                {studio.building}
              </Link>
            </li>
            <li aria-current="page">{studio.name}</li>
          </ol>
        </nav>
        <div>
          <button type="button" onClick={share}>
            <Icon name="share" size={18} />
            <span role="status">{shared ? "Link copied" : "Share"}</span>
          </button>
          <button
            type="button"
            className={isSaved ? "saved" : ""}
            aria-pressed={isSaved}
            onClick={() => toggleSaved(studio.id)}
          >
            <Icon name="heart" size={18} />
            {isSaved ? "Saved" : "Save"}
          </button>
        </div>
      </div>
      <div className="gallery-shell">
        <Gallery studio={studio} onOpen={setPhoto} />
      </div>
      <div className="shell studio-columns">
        <div className="studio-main">
          <section className="studio-title">
            <p className="property-number">
              {studioNumber(studio)} — {studio.building} · JVC, Dubai
            </p>
            <h1>{studio.name}</h1>
            <p className="studio-meta">
              <a href="#reviews-title">
                <Icon name="star" size={14} /> {sampleRating.average} · {sampleRating.count} reviews
              </a>
              <span>Studio</span>
              <span>Sleeps 2</span>
              <span>1 bath</span>
              <span>38 m²</span>
            </p>
            <p className="permit-chip">
              <SmallSeal />
              <span>
                DET Unit Permit <strong>number pending</strong>
              </span>
              <InfoTip about="the DET permit">
                Every Nest home is licensed by Dubai’s Department of Economy and Tourism.
              </InfoTip>
            </p>
          </section>
          <dl className="studio-ledger">
            {[
              [stayRules.checkInFrom, "Check-in"],
              ["Self", "Check-in via WhatsApp"],
              ["300", "Mbps Wi-Fi"],
              ["Pool", "& gym access"],
            ].map(([figure, label]) => (
              <div key={label}>
                <dd>{figure}</dd>
                <dt>{label}</dt>
              </div>
            ))}
          </dl>

          <section className="studio-section" aria-labelledby="about-title">
            <h2 id="about-title">The studio</h2>
            <p>
              A designer-furnished studio in {studio.building}, with a proper bed, a place to sit
              and a balcony of its own. It’s set up for two, and cleaned and inspected before you
              arrive.
            </p>
            <p>
              The kitchenette covers breakfast and simple dinners, and the pool and gym are
              downstairs.
            </p>
            {more && (
              <p>
                Your self check-in guide arrives on WhatsApp on the morning of your stay, with the
                way in, the Wi-Fi details and how everything works. Our team in Dubai is on the same
                number if anything isn’t right.
              </p>
            )}
            <Button
              variant="secondary"
              className="btn-md"
              aria-expanded={more}
              onClick={() => setMore(!more)}
            >
              {more ? "Read less" : "Read more"}
            </Button>
            <h3>The space</h3>
            <ul className="space-photos">
              {[
                ["Bedroom", "linen", "90% 50%"],
                ["Kitchenette", "ivory", "100% 50%"],
                ["Balcony", "dubai-dusk", "100% 50%"],
              ].map(([label, name, position]) => (
                <li key={label}>
                  <Photo name={name} position={position} alt="" />
                  {label}
                </li>
              ))}
            </ul>
          </section>

          <section className="studio-section" aria-labelledby="amenities-title">
            <h2 id="amenities-title">What’s included</h2>
            <ul className="amenities">
              {included.map(([icon, label]) => (
                <li key={label}>
                  <Icon name={icon} />
                  {label}
                </li>
              ))}
            </ul>
            <Button variant="secondary" onClick={() => setModal("amenities")}>
              Show all {Object.values(allAmenities).flat().length} amenities
            </Button>
          </section>

          <section className="studio-section" id="dates" aria-labelledby="dates-title">
            <h2 id="dates-title">Choose your dates</h2>
            <RangeCalendar range={range} onChange={setRange} studio={studio} />
            <div className="dates-foot">
              <button
                type="button"
                className="edit-link"
                disabled={!range.start}
                onClick={() => setRange(emptyRange)}
              >
                Clear dates
              </button>
              {isStay(range) && (
                <p>
                  {shortDate(range.start)} → {shortDate(range.end)} · {count(nights, "night")}
                </p>
              )}
            </div>
          </section>

          <section className="studio-section" aria-labelledby="where-title">
            <h2 id="where-title">{studio.building}, JVC</h2>
            <StudioMap building={studio.building} />
            <dl className="drive-times">
              {driveTimes.map(([place, minutes]) => (
                <div key={place}>
                  <dt>{place}</dt>
                  <dd>{minutes} min drive</dd>
                </div>
              ))}
            </dl>
            <p className="section-note">
              Exact apartment number is shared after your ID is verified.
            </p>
          </section>

          <section className="studio-section" aria-labelledby="rules-title">
            <h2 id="rules-title">House rules &amp; check-in</h2>
            <ul className="house-rules">
              <li>
                <Icon name="clock" />
                Check-in {stayRules.checkInFrom}–{stayRules.checkInUntil}
                <span>Self check-in, any time in between</span>
              </li>
              <li>
                <Icon name="calendar" />
                Checkout by {stayRules.checkOutBy}
                <span>Late checkout can be added when you book</span>
              </li>
              <li>
                <Icon name="users" />
                Max 2 guests
                <span>No parties, events or smoking</span>
              </li>
            </ul>
            <PolicyBox title="Building registration">
              Every guest must upload a passport or Emirates ID before arrival. It’s a Dubai DET and
              building security requirement.
            </PolicyBox>
          </section>

          <Cancellation start={isStay(range) ? range.start : null} />

          <section className="studio-section" aria-labelledby="reviews-title">
            <h2 id="reviews-title" tabIndex={-1}>
              <Icon name="star" size={24} /> {sampleRating.average} · {sampleRating.count} reviews
            </h2>
            <dl className="scores">
              {scores.map(([label, score]) => (
                <div key={label}>
                  <dt>{label}</dt>
                  <dd>{score.toFixed(1)}</dd>
                  <i style={{ inlineSize: `${score * 20}%` }} aria-hidden="true" />
                </div>
              ))}
            </dl>
            <ul className="review-list">
              {sampleReviews.slice(0, 4).map((review) => (
                <ReviewItem key={review.month} review={review} building={studio.building} />
              ))}
            </ul>
            <Button variant="secondary" onClick={() => setModal("reviews")}>
              Show all {sampleRating.count} reviews
            </Button>
          </section>
        </div>
        <BookingWidget
          studio={studio}
          taken={taken}
          suggestion={suggestion}
          onReserve={() => reserve(studio)}
          onDates={() => openDates(false)}
        />
      </div>

      <section className="shell more-studios" aria-labelledby="more-title">
        <div>
          <h2 id="more-title">
            More studios in <strong>{studio.building}</strong>
          </h2>
          <Link to="/stays" className="text-link">
            View all 8 studios
          </Link>
        </div>
        <div className="property-grid">
          {siblings.map((one) => (
            <PropertyCard key={one.id} studio={one} />
          ))}
        </div>
      </section>

      <div className="booking-bar">
        <div>
          <strong>
            {nights && !taken
              ? `${price(quote(studio, nights).total, currency)} total`
              : `${price(studio.aed, currency)} / night`}
          </strong>
          <button type="button" onClick={() => openDates(false)}>
            {taken ? "Dates just booked" : isStay(range) ? stayDates(range) : "Add dates"}
          </button>
        </div>
        <Button onClick={() => (nights && !taken ? reserve(studio) : openDates(true))}>
          Reserve
        </Button>
      </div>

      {photo !== null && <Lightbox studio={studio} start={photo} onClose={() => setPhoto(null)} />}
      {modal === "dates" && (
        <DatesDialog
          range={taken ? emptyRange : range}
          studio={studio}
          onClose={() => setModal("")}
          onApply={(value) => {
            setRange(value);
            setModal("");
            if (reserveNext && isStay(value)) reserve(studio);
          }}
        />
      )}
      {modal === "amenities" && (
        <Dialog title="What’s included" className="wide-dialog" onClose={() => setModal("")}>
          <div className="amenity-groups">
            {Object.entries(allAmenities).map(([group, items]) => (
              <section key={group}>
                <h3>{group}</h3>
                <ul>
                  {items.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </section>
            ))}
            <section>
              <h3>Not included</h3>
              <ul>
                {notIncluded.map((item) => (
                  <li key={item}>
                    <s>{item}</s>
                  </li>
                ))}
              </ul>
            </section>
          </div>
        </Dialog>
      )}
      {modal === "reviews" && (
        <AllReviews building={studio.building} onClose={() => setModal("")} />
      )}
    </BrowsePage>
  );
}
