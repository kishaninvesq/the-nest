import { useEffect, useRef, useState } from "react";
import {
  count,
  guestSummary,
  isFree,
  isStay,
  nextFree,
  nightsIn,
  quote,
  shortDate,
  stayDates,
  studioNumber,
  studioPath,
  type Stay,
} from "../booking";
import { Dialog, SearchBar } from "../controls";
import { BrowsePage, MapCard, RatingLine, StudioMap } from "../journey";
import { buildings, Button, Icon, Kicker, price, studios, type Studio } from "../nest";
import { Link, navigate, previewState } from "../router";
import { StudioMedia, studioPhotos, useSlides } from "../sections";
import { useSite } from "../store";

const featureFilters = ["Pool view", "Skyline view", "Balcony", "Workspace", "Free cancellation"];
const sorts = ["Recommended", "Price: low to high", "Price: high to low"];
const hasFeature = (studio: Studio, feature: string) =>
  feature === "Free cancellation" || studio.features.includes(feature);

function ResultCard({
  studio,
  stay,
  active,
  onActive,
}: {
  studio: Studio;
  stay: Stay | null;
  active: boolean;
  onActive: (id: string) => void;
}) {
  const { currency, setRange } = useSite();
  const { slide, change, swipe } = useSlides(studioPhotos(studio).length);
  const nights = stay ? nightsIn(stay) : 0;
  const next = stay && !isFree(studio, stay) ? nextFree(studio, stay.start, nights) : null;
  return (
    <li
      className={`result-card ${active ? "is-active" : ""} ${next ? "is-taken" : ""}`}
      onMouseEnter={() => onActive(studio.id)}
      onMouseLeave={() => onActive("")}
      onFocus={() => onActive(studio.id)}
      onBlur={() => onActive("")}
      {...swipe}
    >
      <StudioMedia studio={studio} slide={slide} change={change} />
      <div className="result-body">
        <p className="property-number">
          {studioNumber(studio)} — {studio.building}
        </p>
        <h2>
          <Link to={studioPath(studio)}>{studio.name}</Link>
        </h2>
        <p className="property-specs">Studio · Sleeps 2 · Balcony · Pool &amp; gym</p>
        <p className="result-tags">
          {studio.features.slice(0, 2).map((feature) => (
            <span key={feature}>{feature}</span>
          ))}
          <RatingLine />
        </p>
        {next && stay ? (
          <div className="result-foot">
            <p>
              <strong>Not available {stayDates(stay)}</strong>
              <span>Next free: {shortDate(next.start)}</span>
            </p>
            <button type="button" className="edit-link" onClick={() => setRange(next)}>
              Show these dates<span className="sr-only"> for {studio.name}</span>
            </button>
          </div>
        ) : (
          <div className="result-foot">
            <p>
              <strong>
                {stay
                  ? `${price(quote(studio, nights).total, currency)} total`
                  : `${price(studio.aed, currency)} / night`}
              </strong>
              <span>
                {stay
                  ? `${price(studio.aed, currency)} / night · ${count(nights, "night")}`
                  : "Add dates to see the total with all fees"}
              </span>
            </p>
            <Link to={studioPath(studio)} className="btn btn-secondary btn-md">
              View studio<span className="sr-only">: {studio.name}</span>
            </Link>
          </div>
        )}
      </div>
    </li>
  );
}

const Skeletons = () => (
  <ul className="result-list" aria-busy="true" aria-label="Loading studios">
    {[1, 2, 3, 4].map((key) => (
      <li className="result-card is-loading" key={key}>
        <div className="property-media" />
        <div className="result-body">
          <i />
          <i />
          <i />
          <i />
        </div>
      </li>
    ))}
  </ul>
);

export default function Stays() {
  const { range, setRange, guests, setGuests } = useSite();
  const asked = new URLSearchParams(window.location.search).get("building");
  const building = buildings.find((name) => name === asked) ?? buildings[0];
  const [features, setFeatures] = useState<string[]>(
    previewState() === "empty" ? ["Pool view", "Skyline view"] : [],
  );
  const [sort, setSort] = useState(sorts[0]);
  const [mapShown, setMapShown] = useState(true);
  const [active, setActive] = useState("");
  const [selected, setSelected] = useState("");
  const [datesOpen, setDatesOpen] = useState(false);
  const [sheet, setSheet] = useState<"" | "search" | "map">("");
  const heading = useRef<HTMLHeadingElement>(null);
  const stay = isStay(range) ? range : null;
  // "View all on map" in the Stays menu. On small screens the map opens as a sheet.
  const wantsMap = new URLSearchParams(window.location.search).has("map");
  useEffect(() => {
    if (!wantsMap) return;
    setMapShown(true);
    if (window.matchMedia("(max-width: 1050px)").matches) setSheet("map");
  }, [wantsMap]);

  const setBuilding = (value: string) =>
    navigate(value === buildings[0] ? "/stays" : `/stays?building=${encodeURIComponent(value)}`, {
      replace: true,
    });
  const matches = studios.filter(
    (studio) =>
      (building === buildings[0] || studio.building === building) &&
      features.every((feature) => hasFeature(studio, feature)),
  );
  const taken = (studio: Studio) => !!stay && !isFree(studio, stay);
  const byPrice = sort === sorts[0] ? 0 : sort === sorts[1] ? 1 : -1;
  const sorted = [...matches].sort(
    (a, b) => Number(taken(a)) - Number(taken(b)) || (a.aed - b.aed) * byPrice,
  );
  const selectedStudio = sorted.find(({ id }) => id === selected);
  const toggle = (feature: string) =>
    setFeatures((list) =>
      list.includes(feature) ? list.filter((one) => one !== feature) : [...list, feature],
    );
  const search = (
    <SearchBar
      compact
      building={building}
      setBuilding={setBuilding}
      range={range}
      setRange={setRange}
      guests={guests}
      setGuests={setGuests}
      onSearch={() => {
        setSheet("");
        heading.current?.focus();
      }}
      datesOpen={datesOpen}
      setDatesOpen={setDatesOpen}
    />
  );
  return (
    <BrowsePage className="stays-page">
      <div className="stays-search">
        <div className="shell">
          {search}
          <button type="button" className="search-pill" onClick={() => setSheet("search")}>
            <span>
              {building === buildings[0] ? "JVC" : building} ·{" "}
              {stay ? stayDates(stay) : "Add dates"} · {guestSummary(guests)}
            </span>
            <Icon name="edit" size={18} />
            <span className="sr-only">Edit search</span>
          </button>
        </div>
      </div>
      <div className={`stays-split ${mapShown ? "" : "no-map"}`}>
        <div className="stays-results">
          <div className="results-heading">
            <div>
              <Kicker>Jumeirah Village Circle</Kicker>
              <h1 ref={heading} tabIndex={-1}>
                {count(matches.length, "studio")} in {building === buildings[0] ? "JVC" : building}
              </h1>
              <p aria-live="polite">
                {stay
                  ? `${stayDates(stay)} · ${guestSummary(guests)} · prices include all fees`
                  : `${guestSummary(guests)} · add dates to see totals with all fees`}
              </p>
            </div>
            <div className="results-controls">
              <label>
                <span className="sr-only">Sort studios</span>
                <select value={sort} onChange={(event) => setSort(event.target.value)}>
                  {sorts.map((option) => (
                    <option key={option}>{option}</option>
                  ))}
                </select>
              </label>
              <Button
                variant="secondary"
                className="btn-md map-toggle"
                aria-pressed={!mapShown}
                onClick={() => setMapShown(!mapShown)}
              >
                {mapShown ? "Hide map" : "Show map"}
              </Button>
            </div>
          </div>
          <div className="filter-chips" role="group" aria-label="Filters">
            {buildings.map((name, index) => (
              <button
                key={name}
                type="button"
                aria-pressed={building === name}
                onClick={() => setBuilding(name)}
              >
                {index ? name : "All"}
              </button>
            ))}
            {featureFilters.map((feature) => (
              <button
                key={feature}
                type="button"
                aria-pressed={features.includes(feature)}
                onClick={() => toggle(feature)}
              >
                {feature}
              </button>
            ))}
          </div>
          {previewState() === "loading" ? (
            <Skeletons />
          ) : sorted.length ? (
            <ul className="result-list">
              {sorted.map((studio) => (
                <ResultCard
                  key={studio.id}
                  studio={studio}
                  stay={stay}
                  active={active === studio.id || selected === studio.id}
                  onActive={setActive}
                />
              ))}
            </ul>
          ) : (
            <div className="empty-results" role="status">
              <h2>No studios match all your filters.</h2>
              <p>Try removing “{features.at(-1)}” or changing your dates.</p>
              <Button onClick={() => setFeatures([])}>Clear filters</Button>
            </div>
          )}
        </div>
        {mapShown && (
          <div className="stays-map">
            <StudioMap
              studios={sorted}
              active={active}
              onActive={setActive}
              selected={selected}
              onSelect={setSelected}
              nightsStay={selectedStudio && <MapCard studio={selectedStudio} />}
            />
          </div>
        )}
      </div>
      <Button variant="dark" className="map-float" onClick={() => setSheet("map")}>
        <Icon name="map" />
        Map
      </Button>
      {sheet === "search" && (
        <Dialog title="Edit your search" className="full-sheet" onClose={() => setSheet("")}>
          {search}
        </Dialog>
      )}
      {sheet === "map" && (
        <Dialog
          title={`${count(sorted.length, "studio")} on the map`}
          className="full-sheet map-sheet"
          onClose={() => setSheet("")}
        >
          <StudioMap
            studios={sorted}
            selected={selected}
            onSelect={(id) => {
              setSelected(id);
              document.getElementById(`map-${id}`)?.scrollIntoView({ inline: "center" });
            }}
          />
          <ul className="map-cards">
            {sorted.map((studio) => (
              <li key={studio.id} id={`map-${studio.id}`}>
                <MapCard studio={studio}>
                  {stay && !taken(studio)
                    ? `${price(quote(studio, nightsIn(stay)).total, "AED")} total`
                    : taken(studio)
                      ? "Not available for your dates"
                      : undefined}
                </MapCard>
              </li>
            ))}
          </ul>
        </Dialog>
      )}
    </BrowsePage>
  );
}
