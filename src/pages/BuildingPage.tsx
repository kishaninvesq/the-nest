import { useRef, useState } from "react";
import { buildingPages, facilities, nearby, type Building } from "../content";
import { SearchBar } from "../controls";
import { BrowsePage, StudioMap } from "../journey";
import { Icon, IconButton, imageAlts, Kicker, Photo, studios } from "../nest";
import { Link, navigate } from "../router";
import { PropertyCard } from "../sections";
import { useSite } from "../store";
import { Accordion, Supply } from "../ui";

const strip = ["pool", "dubai-dusk", "owner", "terrace", "sage", "welcome"];

/** Tells search engines about the answers that are final. Open ones are left out. */
function FaqData({ building }: { building: Building }) {
  const ready = building.questions.filter(({ answer }) => typeof answer === "string");
  const data = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: ready.map(({ question, answer }) => ({
      "@type": "Question",
      name: question,
      acceptedAnswer: { "@type": "Answer", text: answer },
    })),
  };
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }}
    />
  );
}

export default function BuildingPage({ building }: { building: Building }) {
  const { range, setRange, guests, setGuests } = useSite();
  const [datesOpen, setDatesOpen] = useState(false);
  const track = useRef<HTMLUListElement>(null);
  const here = studios.filter((studio) => studio.building === building.name);
  const other = buildingPages.find(({ slug }) => slug !== building.slug)!;
  const name = here[0].building;
  const move = (direction: number) => {
    const rtl = getComputedStyle(track.current!).direction === "rtl" ? -1 : 1;
    track.current?.scrollBy({ left: direction * rtl * 408, behavior: "smooth" });
  };
  return (
    <BrowsePage className="building-page">
      <FaqData building={building} />
      <section className="hero-wrap" aria-labelledby="building-title">
        <div className="building-hero dark">
          <Photo
            name={building.hero}
            className="hero-image"
            position="50% 60%"
            alt={imageAlts[building.hero]}
            loading="eager"
          />
          <div className="hero-shade" aria-hidden="true" />
          <div className="shell">
            <Kicker>JVC · Dubai</Kicker>
            <h1 id="building-title">
              <strong>{building.name}</strong>
            </h1>
            <p>{here.length} designer studios · pool · gym · 15 min to Dubai Marina</p>
          </div>
        </div>
        <div className="hero-dock">
          <SearchBar
            compact
            fixed
            building={name}
            setBuilding={() => {}}
            range={range}
            setRange={setRange}
            guests={guests}
            setGuests={setGuests}
            datesOpen={datesOpen}
            setDatesOpen={setDatesOpen}
            onSearch={() => navigate(`/stays?building=${encodeURIComponent(name)}`)}
          />
        </div>
      </section>

      <section className="shell fee-split section-gap" aria-labelledby="about-title">
        <div>
          <h2 id="about-title">
            About the <strong>building</strong>
          </h2>
          {building.about.map((paragraph) => (
            <p key={paragraph}>{paragraph}</p>
          ))}
        </div>
        <ul className="facilities">
          {facilities.map(([icon, label]) => (
            <li key={label}>
              <Icon name={icon} />
              {label}
            </li>
          ))}
        </ul>
      </section>

      <section className="shell section-gap more-studios" aria-labelledby="studios-title">
        <div>
          <h2 id="studios-title">
            Studios in <strong>{building.name}</strong>
          </h2>
          <Link to={`/stays/${other.slug}`} className="text-link">
            Studios in {other.name} <Icon name="arrow" size={16} />
          </Link>
        </div>
        <div className="property-grid">
          {here.map((studio, index) => (
            <PropertyCard
              key={studio.id}
              studio={studio}
              wide={index === 0 || index === 3}
              lead={index === 0}
            />
          ))}
        </div>
      </section>

      <section className="shell section-gap photo-strip" aria-labelledby="photos-title">
        <div>
          <h2 id="photos-title">
            Around the <strong>building</strong>
          </h2>
          <p>
            <IconButton icon="left" label="Scroll photos back" onClick={() => move(-1)} />
            <IconButton icon="right" label="Scroll photos forward" onClick={() => move(1)} />
          </p>
        </div>
        <ul ref={track} tabIndex={0} aria-label="Photos">
          {strip.map((photo) => (
            <li key={photo}>
              <Photo name={photo} alt={imageAlts[photo]} />
            </li>
          ))}
        </ul>
      </section>

      <section className="shell section-gap neighbourhood" aria-labelledby="near-title">
        <h2 id="near-title">
          The <strong>neighbourhood</strong>
        </h2>
        <StudioMap building={building.name} />
        <dl className="drive-times">
          {[
            ["Dubai Marina", "15 min drive"],
            ["Mall of the Emirates", "15 min drive"],
            ["Downtown Dubai", "25 min drive"],
            ["DXB Airport", "35 min drive"],
          ].map(([place, time]) => (
            <div key={place}>
              <dt>{place}</dt>
              <dd>{time}</dd>
            </div>
          ))}
        </dl>
        <h3>Nearby</h3>
        <dl className="drive-times">
          {nearby.map((place) => (
            <div key={place}>
              <dt>{place}</dt>
              <dd>
                <Supply>[X] min walk</Supply>
              </dd>
            </div>
          ))}
        </dl>
      </section>

      <section className="shell section-gap quote-block" aria-label="Guest review">
        <blockquote>
          {building.slug === "stonehenge-ii"
            ? "Incredible stay at Stonehenge II. Spotless, stylish, and the WhatsApp team answered within minutes."
            : "A perfect staycation at Vitality Residence. High-speed Wi-Fi, pool access, and seamless check-in."}
        </blockquote>
        <p>{building.slug === "stonehenge-ii" ? "Sarah M." : "Daniel K."} · Sample review</p>
      </section>

      <section className="shell narrow section-gap" aria-labelledby="questions-title">
        <h2 id="questions-title">
          Good to <strong>know</strong>
        </h2>
        <Accordion items={building.questions} />
      </section>
    </BrowsePage>
  );
}
