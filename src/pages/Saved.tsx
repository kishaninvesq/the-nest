import { useState } from "react";
import { isFree, isStay, nightsIn, quote, sampleRating, studioPath } from "../booking";
import { SearchBar } from "../controls";
import { BrowsePage } from "../journey";
import { buildings, Button, Icon, price, studios, type BuildingFilter } from "../nest";
import { Link, navigate } from "../router";
import { PropertyCard } from "../sections";
import { useSite } from "../store";
import { PageHead } from "../ui";

export default function Saved() {
  const { saved, range, setRange, guests, setGuests, currency, account, setSignInOpen, reserve } =
    useSite();
  const [where, setWhere] = useState<BuildingFilter>(buildings[0]);
  const [datesOpen, setDatesOpen] = useState(false);
  const [comparing, setComparing] = useState(false);
  const [picked, setPicked] = useState<string[]>([]);
  const list = studios.filter(({ id }) => saved.includes(id));
  const stay = isStay(range) ? range : null;
  const chosen = list.filter(({ id }) => picked.includes(id));
  const toggle = (id: string) =>
    setPicked((ids) =>
      ids.includes(id) ? ids.filter((one) => one !== id) : [...ids, id].slice(0, 3),
    );
  const rows: [string, (studio: (typeof list)[number]) => string][] = [
    ["Building", (studio) => studio.building],
    ["Size", () => "38 m²"],
    ["View", (studio) => studio.features.find((one) => one.includes("view")) ?? "Community"],
    ["Balcony", (studio) => (studio.features.includes("Balcony") ? "Yes" : "No")],
    [
      stay ? "Price for your dates" : "Price a night",
      (studio) =>
        !stay
          ? price(studio.aed, currency)
          : isFree(studio, stay)
            ? `${price(quote(studio, nightsIn(stay)).total, currency)} total`
            : "Not available",
    ],
    ["Rating", () => `${sampleRating.average} (${sampleRating.count})`],
  ];
  return (
    <BrowsePage className="shell saved-page">
      <PageHead
        intro={
          account ? (
            `Signed in with ${account}.`
          ) : (
            <>
              Saved on this device.{" "}
              <button type="button" onClick={() => setSignInOpen(true)}>
                Sign in
              </button>{" "}
              to keep them across devices.
            </>
          )
        }
      >
        Saved <strong>studios</strong>
      </PageHead>
      {list.length ? (
        <>
          <p className="section-note">
            {stay ? "Prices below are for your dates." : "Add dates to see prices for your stay."}
          </p>
          <SearchBar
            compact
            building={where}
            setBuilding={setWhere}
            range={range}
            setRange={setRange}
            guests={guests}
            setGuests={setGuests}
            datesOpen={datesOpen}
            setDatesOpen={setDatesOpen}
            onSearch={() =>
              navigate(
                where === buildings[0] ? "/stays" : `/stays?building=${encodeURIComponent(where)}`,
              )
            }
          />
          {list.length > 1 && (
            <div className="compare-bar">
              <Button
                variant={comparing ? "dark" : "secondary"}
                className="btn-md"
                aria-pressed={comparing}
                onClick={() => {
                  setComparing(!comparing);
                  setPicked(list.slice(0, 3).map(({ id }) => id));
                }}
              >
                {comparing ? "Stop comparing" : "Compare"}
              </Button>
              {comparing && (
                <p role="status">
                  {chosen.length < 2
                    ? "Choose at least 2 studios below."
                    : `Comparing ${chosen.length} of up to 3.`}
                </p>
              )}
            </div>
          )}
          {comparing && chosen.length > 1 && (
            <div className="table-scroll" tabIndex={0} role="region" aria-label="Comparison">
              <table className="compare-table">
                <thead>
                  <tr>
                    <td />
                    {chosen.map((studio) => (
                      <th scope="col" key={studio.id}>
                        {studio.name}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {rows.map(([label, value]) => (
                    <tr key={label}>
                      <th scope="row">{label}</th>
                      {chosen.map((studio) => (
                        <td key={studio.id}>{value(studio)}</td>
                      ))}
                    </tr>
                  ))}
                  <tr>
                    <td />
                    {chosen.map((studio) => (
                      <td key={studio.id}>
                        <Button
                          className="btn-md"
                          onClick={() =>
                            stay && isFree(studio, stay)
                              ? reserve(studio)
                              : navigate(studioPath(studio))
                          }
                        >
                          {stay && isFree(studio, stay) ? "Reserve" : "See dates"}
                          <span className="sr-only">: {studio.name}</span>
                        </Button>
                      </td>
                    ))}
                  </tr>
                </tbody>
              </table>
            </div>
          )}
          <div className="property-grid">
            {list.map((studio) => (
              <div key={studio.id}>
                {comparing && (
                  <label className="check-row">
                    <input
                      type="checkbox"
                      checked={picked.includes(studio.id)}
                      disabled={!picked.includes(studio.id) && picked.length >= 3}
                      onChange={() => toggle(studio.id)}
                    />
                    Compare {studio.name}
                  </label>
                )}
                <PropertyCard studio={studio} soldOut={!!stay && !isFree(studio, stay)} />
              </div>
            ))}
          </div>
        </>
      ) : (
        <div className="saved-empty">
          <span aria-hidden="true">
            <Icon name="heart" size={36} />
          </span>
          <p>No saved studios yet. Tap the heart on any studio to save it here.</p>
          <Link to="/stays" className="btn btn-primary">
            Browse studios
          </Link>
        </div>
      )}
    </BrowsePage>
  );
}
