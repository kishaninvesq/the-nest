import { useRef, useState, type KeyboardEvent } from "react";
import { Header, SearchBar } from "../controls";
import { Lines } from "../motion";
import { buildings, Icon, Kicker, Photo, studios, tonight, type BuildingFilter } from "../nest";
import { navigate } from "../router";
import {
  ConciergeStrip,
  Ledger,
  Owners,
  PropertyCard,
  Reviews,
  TonightChip,
  WhyBook,
} from "../sections";
import { Footer } from "../site";
import { useSite } from "../store";

const filters = ["All · 8", "Stonehenge II", "Vitality Residence"];
const mapUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent("Jumeirah Village Circle, Dubai")}`;
export default function Landing() {
  const { range, setRange, guests, setGuests, setOwnerOpen } = useSite();
  const [where, setWhere] = useState<BuildingFilter>(buildings[0]);
  const [filter, setFilter] = useState<BuildingFilter>(buildings[0]);
  const [datesOpen, setDatesOpen] = useState(false);
  const stays = useRef<HTMLElement>(null);
  const filterTabs = useRef<HTMLDivElement>(null);
  const properties =
    filter === buildings[0] ? studios : studios.filter((studio) => studio.building === filter);
  function goToStays(value: BuildingFilter) {
    setWhere(value);
    setFilter(value);
    stays.current?.focus({ preventScroll: true });
    stays.current?.scrollIntoView({ block: "start" });
  }
  function changeFilter(value: BuildingFilter) {
    setFilter(value);
    setWhere(value);
  }
  function tabKeys(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    const keys = ["ArrowLeft", "ArrowRight", "Home", "End"];
    if (!keys.includes(event.key)) return;
    event.preventDefault();
    const dir = getComputedStyle(event.currentTarget).direction === "rtl" ? -1 : 1;
    const next =
      event.key === "Home"
        ? 0
        : event.key === "End"
          ? 2
          : (index + (event.key === "ArrowRight" ? dir : -dir) + 3) % 3;
    changeFilter(buildings[next]);
    filterTabs.current?.querySelectorAll("button")[next]?.focus();
  }
  const filtered = filter !== buildings[0];
  return (
    <>
      <span id="home" className="home-anchor" aria-hidden="true" />
      <Header onStays={goToStays} />
      <main id="main" tabIndex={-1}>
        <section className="hero-wrap" aria-labelledby="hero-title">
          <div className="hero dark pattern">
            <Photo
              name="dubai-dusk"
              className="hero-image"
              alt="Balcony lounge overlooking the Dubai skyline at dusk"
              position="center 52%"
              loading="eager"
              fetchPriority="high"
            />
            <div className="hero-shade" aria-hidden="true" />
            <p className="hero-edge" aria-hidden="true">
              25.06° N · 55.21° E — Jumeirah Village Circle
            </p>
            {tonight && <TonightChip data={tonight} />}
            <div className="shell hero-content">
              <Kicker>Curated holiday homes · Dubai</Kicker>
              <h1 id="hero-title">
                <Lines
                  lines={[
                    "Your holiday home stay,",
                    <strong>
                      <span className="swash">
                        curated
                        <svg viewBox="0 0 140 10" aria-hidden="true">
                          <path d="M1 7.5C24 3 49 1.5 72 3.2 91 4.6 113 8.6 139 2.5" />
                        </svg>
                      </span>{" "}
                      by The Nest
                    </strong>,
                  ]}
                />
              </h1>
              <p className="hero-description">
                Handpicked studio apartments in JVC, managed to hotel standards.
              </p>
            </div>
          </div>
          <div className="hero-dock">
            <SearchBar
              building={where}
              setBuilding={setWhere}
              range={range}
              setRange={setRange}
              guests={guests}
              setGuests={setGuests}
              onSearch={() =>
                navigate(
                  where === buildings[0]
                    ? "/stays"
                    : `/stays?building=${encodeURIComponent(where)}`,
                )
              }
              datesOpen={datesOpen}
              setDatesOpen={setDatesOpen}
            />
          </div>
        </section>
        <Ledger />
        <section
          id="stays"
          className="shell stays-section section-gap"
          ref={stays}
          tabIndex={-1}
          aria-labelledby="stays-title"
        >
          <div className="stays-heading">
            <div>
              <Kicker index="01">Jumeirah Village Circle</Kicker>
              <h2 id="stays-title">
                <Lines
                  lines={[
                    <>
                      Staycations in <strong>JVC</strong>
                    </>,
                  ]}
                />
              </h2>
            </div>
            <div className="stays-controls">
              <div
                className="filter-tabs"
                ref={filterTabs}
                role="tablist"
                aria-label="Filter by building"
              >
                {filters.map((label, index) => (
                  <button
                    id={`filter-${index}`}
                    key={label}
                    role="tab"
                    tabIndex={filter === buildings[index] ? 0 : -1}
                    aria-selected={filter === buildings[index]}
                    aria-controls="property-results"
                    type="button"
                    onClick={() => changeFilter(buildings[index])}
                    onKeyDown={(event) => tabKeys(event, index)}
                  >
                    {label}
                  </button>
                ))}
              </div>
              <a className="text-link" href={mapUrl} target="_blank" rel="noreferrer">
                <Icon name="pin" size={16} />
                View on map
              </a>
            </div>
            <p className="stays-intro">
              Eight designer-furnished studios across Stonehenge II and Vitality Residence, ready
              for effortless short stays.
            </p>
          </div>
          <div
            className="property-grid"
            role="tabpanel"
            id="property-results"
            aria-labelledby={`filter-${buildings.indexOf(filter)}`}
          >
            {properties.map((studio, index) => (
              <PropertyCard
                key={studio.id}
                studio={studio}
                // A single building has four studios, so a second wide card closes the last row.
                wide={index === 0 || (filtered && index === 3)}
                lead={index === 0}
              />
            ))}
          </div>
          <p className="rate-note">
            Nightly rates exclude cleaning and Tourism Dirham, which are added at checkout.
          </p>
          <ConciergeStrip />
        </section>
        <WhyBook />
        <Reviews />
        <Owners index="04" onEstimate={() => setOwnerOpen(true)} />
      </main>
      <Footer />
    </>
  );
}
