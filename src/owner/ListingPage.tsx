import { aed } from "../hq/data";
import { listingById, photoSrc, useFlow } from "../hq/flow";
import { BrowsePage } from "../journey";
import { Icon, LinkButton, whatsapp } from "../nest";
import { Link } from "../router";

/** A listing an owner added, as guests see it once the team has published it. */
export default function ListingPage({ id }: { id: string }) {
  const state = useFlow();
  const listing = listingById(state, id);
  if (!listing || listing.status !== "Live")
    return (
      <BrowsePage>
        <section className="listing-page is-missing">
          <h1>This home isn’t available</h1>
          <p>It may be paused or still in review.</p>
          <Link to="/stays">See all stays in JVC</Link>
        </section>
      </BrowsePage>
    );
  const c = listing.content;
  const beds = c.beds.map(({ count, kind }) => `${count} ${kind.toLowerCase()}`).join(" + ");
  return (
    <BrowsePage>
      <article className="listing-page">
        <p className="listing-kicker">
          {c.type} · {c.building === "Other" ? "JVC" : c.building}
        </p>
        <h1>{c.title}</h1>
        <p className="listing-facts">
          {c.guests} guests · {beds} · {c.bathrooms} bath · {c.size} m²
        </p>
        <div className="listing-gallery">
          {c.photos.slice(0, 5).map((photo, index) => (
            <figure key={photo.id} className={index ? "" : "is-cover"}>
              <img src={photoSrc(photo.src)} alt={photo.alt} loading={index ? "lazy" : "eager"} />
              {photo.caption && <figcaption>{photo.caption}</figcaption>}
            </figure>
          ))}
        </div>
        <div className="listing-columns">
          <div>
            <ul className="listing-highlights">
              {c.highlights.filter(Boolean).map((one) => (
                <li key={one}>
                  <Icon name="check" size={16} />
                  {one}
                </li>
              ))}
            </ul>
            <p className="listing-about">{c.description}</p>
            <h2>What’s there</h2>
            <ul className="listing-amenities">
              {c.amenities.map((one) => (
                <li key={one}>{one}</li>
              ))}
            </ul>
            <h2>House rules</h2>
            <p>
              Check-in from {c.checkIn}, checkout by {c.checkOut}. {c.parties ? "" : "No parties. "}
              {c.smoking ? "" : "No smoking. "}
              {c.pets ? "Pets welcome. " : "No pets. "}
              {c.houseRules}
            </p>
            <p className="listing-permit">DET holiday home permit {c.permitNumber}</p>
          </div>
          <aside className="listing-book">
            <p>
              <strong>{aed(c.base)}</strong> / night
            </p>
            <p>Minimum {c.minStay} nights · cleaning {aed(c.cleaningFee)}</p>
            <LinkButton variant="primary" href={whatsapp(`Hello The Nest, I’d like to book ${c.title}.`)}>
              Ask about dates on WhatsApp
            </LinkButton>
            <small>Newly listed. Online booking opens once it’s linked to the calendar.</small>
          </aside>
        </div>
      </article>
    </BrowsePage>
  );
}
