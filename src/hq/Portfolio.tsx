import { useState } from "react";
import { Button, Icon, IconButton, Photo } from "../nest";
import { navigate } from "../router";
import { PermitChip } from "./Compliance";
import {
  aed,
  channels,
  day,
  endOf,
  fullDay,
  inputDay,
  isSale,
  monthOf,
  monthStart,
  percent,
  performance,
  shortDay,
  terms,
  TODAY,
  unitById,
  units,
  type Channel,
  type SyncEvent,
  type Unit,
} from "./data";
import { ListingPill } from "./flowUi";
import { rateFor } from "./rates";
import { canOpen, useHq } from "./store";
import {
  Card,
  ChannelBadge,
  Avatar,
  ChannelMark,
  Chip,
  Choose,
  DataTable,
  Empty,
  Facts,
  Input,
  PageActions,
  Ring,
  Switch,
  Tabs,
  UnitThumb,
} from "./ui";

const StatusChip = ({ unit }: { unit: Unit }) => (
  <Chip
    tone={unit.status === "Live" ? "success" : unit.status === "Blocked" ? "error" : "neutral"}
    icon={unit.status === "Live" ? "check" : "close"}
  >
    {unit.status}
  </Chip>
);

const tabs = ["Overview", "Listing", "Photos", "Amenities", "Check-in", "Fees", "Owner"] as const;
const amenityGroups: Record<string, string[]> = {
  "Bedroom & linen": ["King bed", "Cotton bed linen", "Blackout curtains"],
  Kitchen: ["Induction hob", "Fridge with freezer", "Microwave", "Kettle"],
  Bathroom: ["Walk-in shower", "Bath towels", "Hairdryer"],
  Building: ["Pool", "Gym", "Covered parking"],
  Safety: ["Smoke alarm", "Fire extinguisher", "First aid kit"],
};

function UnitDetail({ unit }: { unit: Unit }) {
  const { bookings, role, showToast, flow } = useHq();
  const listing = flow.listings.find((one) => one.unitId === unit.id);
  const [tab, setTab] = useState<(typeof tabs)[number]>("Overview");
  const [title, setTitle] = useState(unit.name);
  const [about, setAbout] = useState(
    `A designer-furnished studio in ${unit.building}, set up for two, with its own balcony.`,
  );
  const [photos, setPhotos] = useState(
    [
      { name: unit.img, alt: unit.alt },
      { name: "pool", alt: "Outdoor pool lined with parasols" },
      { name: "welcome", alt: "" },
    ].filter((photo, index) => !index || photo.name !== unit.img),
  );
  const now = performance(bookings, monthStart(0), 1, (one) => one.unit === unit.id, 1);
  const saved = () => showToast({ message: `${unit.code} saved` });
  const move = (index: number, by: number) => {
    const next = [...photos];
    [next[index], next[index + by]] = [next[index + by], next[index]];
    setPhotos(next);
  };
  return (
    <div className="hq-stack">
      <div className="detail-head">
        <Photo name={unit.img} position={unit.position} alt="" />
        <div>
          <h2>{unit.code}</h2>
          <p>
            {unit.name}, {unit.building}
          </p>
          <p className="chips">
            {listing ? <ListingPill status={listing.status} pending={listing.pending?.state} /> : <StatusChip unit={unit} />}
            <PermitChip unit={unit} />
          </p>
        </div>
        {listing && (
          <Button variant="secondary" onClick={() => navigate(`/hq/properties/l/${listing.id}`)}>
            Listing review
          </Button>
        )}
        <Button variant="secondary" onClick={() => navigate("/hq/properties")}>
          All properties
        </Button>
      </div>
      <Tabs
        label="Property sections"
        tabs={tabs.filter((one) => one !== "Owner" || canOpen(role, "owners"))}
        value={tab}
        onChange={setTab}
      />
      {tab === "Overview" && (
        <div className="hq-grid">
          <Card className="span-6" title="Details">
            <Facts
              rows={[
                ["Building", unit.building],
                ["Floor", unit.floor],
                ["Unit number", `${unit.id} (sample)`],
                ["Size", `${unit.size} m²`],
                ["Sleeps", "2"],
                ["Permit", `${unit.permit.number}, expires ${fullDay(unit.permit.expires)}`],
              ]}
            />
          </Card>
          <Card className="span-6" title={`${monthOf(0)} so far`}>
            <Facts
              rows={[
                ["Occupancy", percent(now.occupancy)],
                ["Nights sold", now.nights],
                ["Average nightly rate", aed(now.adr)],
                ["Guest rating", `${unit.rating} out of 5`],
              ]}
            />
          </Card>
        </div>
      )}
      {tab === "Listing" && (
        <div className="hq-grid">
          <Card className="span-8" title="Listing content">
            <Input label="Title" hint={`${title.length}/50 characters`}>
              {(id) => (
                <input
                  id={id}
                  maxLength={50}
                  value={title}
                  onChange={(event) => setTitle(event.target.value)}
                />
              )}
            </Input>
            <Input label="Description" hint={`${about.length}/400 characters`}>
              {(id) => (
                <textarea
                  id={id}
                  maxLength={400}
                  value={about}
                  onChange={(event) => setAbout(event.target.value)}
                />
              )}
            </Input>
            <Button variant="dark" onClick={saved}>
              Save changes
            </Button>
          </Card>
          <Card className="span-4 website-card" title="On the website">
            <Photo name={unit.img} position={unit.position} alt="" />
            <small>{unit.building}</small>
            <strong>{title || "Untitled"}</strong>
            <p>{about}</p>
            <p>{aed(unit.rate)} / night</p>
          </Card>
        </div>
      )}
      {tab === "Photos" && (
        <Card title="Photos">
          <ul className="photo-edit">
            {photos.map((photo, index) => (
              <li key={photo.name}>
                <Photo name={photo.name} alt="" />
                <div>
                  {index === 0 && (
                    <Chip tone="info" icon="star">
                      Cover
                    </Chip>
                  )}
                  <Input
                    label="Alt text (required)"
                    hint={photo.alt ? undefined : "Describe the photo before it can be published"}
                  >
                    {(id) => (
                      <input
                        id={id}
                        aria-invalid={!photo.alt || undefined}
                        value={photo.alt}
                        onChange={(event) =>
                          setPhotos(
                            photos.map((one, i) =>
                              i === index ? { ...one, alt: event.target.value } : one,
                            ),
                          )
                        }
                      />
                    )}
                  </Input>
                </div>
                <IconButton
                  icon="up"
                  label={`Move photo ${index + 1} up`}
                  disabled={!index}
                  onClick={() => move(index, -1)}
                />
                <IconButton
                  icon="down"
                  label={`Move photo ${index + 1} down`}
                  disabled={index === photos.length - 1}
                  onClick={() => move(index, 1)}
                />
              </li>
            ))}
          </ul>
          <Button variant="dark" disabled={photos.some(({ alt }) => !alt.trim())} onClick={saved}>
            Save photos
          </Button>
        </Card>
      )}
      {tab === "Amenities" && (
        <Card title="Amenities">
          <div className="amenity-edit">
            {Object.entries(amenityGroups).map(([group, items]) => (
              <fieldset key={group}>
                <legend>{group}</legend>
                {items.map((item) => (
                  <label className="tick" key={item}>
                    <input type="checkbox" defaultChecked />
                    {item}
                  </label>
                ))}
              </fieldset>
            ))}
          </div>
          <Button variant="dark" onClick={saved}>
            Save amenities
          </Button>
        </Card>
      )}
      {tab === "Check-in" && (
        <Card title="Check-in details">
          <p className="inline-note">
            <Icon name="lock" size={16} />
            Guests only see the door code and Wi-Fi after their ID is approved.
          </p>
          <div className="form-grid">
            <Input label="Check-in from">
              {(id) => <input id={id} type="time" defaultValue="15:00" />}
            </Input>
            <Input label="Checkout by">
              {(id) => <input id={id} type="time" defaultValue="11:00" />}
            </Input>
            <Input label="Door code">
              {(id) => <input id={id} placeholder="Client to supply" />}
            </Input>
            <Input label="Wi-Fi name">
              {(id) => <input id={id} placeholder="Client to supply" />}
            </Input>
          </div>
          <Button variant="dark" onClick={saved}>
            Save check-in details
          </Button>
        </Card>
      )}
      {tab === "Fees" && (
        <Card title="Fees for this unit">
          <Facts
            rows={[
              ["Cleaning fee", aed(terms.cleaning)],
              ["Tourism Dirham", `${aed(terms.tourism)} a night`],
              ["Security deposit", `${aed(terms.deposit)} hold`],
            ]}
          />
          <p className="card-note">Change these for every unit in Settings.</p>
        </Card>
      )}
      {tab === "Owner" && (
        <Card title={unit.owner.name}>
          <Facts
            rows={[
              ["With us since", unit.owner.since],
              ["Units", unit.owner.units.map((id) => unitById(id).code).join(", ")],
            ]}
          />
          <Button variant="secondary" onClick={() => navigate(`/hq/owners/${unit.owner.id}`)}>
            Open owner
          </Button>
        </Card>
      )}
    </div>
  );
}

export function Properties({ id }: { id?: string }) {
  const { bookings } = useHq();
  const unit = units.find((one) => one.id === id);
  if (id)
    return unit ? <UnitDetail unit={unit} /> : <Empty title="There’s no unit with that number." />;
  return (
    <ul className="unit-cards">
      {units.map((one) => {
        const { occupancy } = performance(
          bookings,
          monthStart(0),
          1,
          (booking) => booking.unit === one.id,
          1,
        );
        const next = bookings
          .filter(
            (booking) =>
              booking.unit === one.id &&
              booking.state === "active" &&
              isSale(booking) &&
              booking.start >= 0,
          )
          .sort((a, b) => a.start - b.start)[0];
        return (
          <li key={one.id}>
            <button type="button" onClick={() => navigate(`/hq/properties/${one.id}`)}>
              <span className="unit-photo">
                <Photo name={one.img} position={one.position} alt="" />
                <span className="unit-photo-text">
                  <strong>{one.code}</strong>
                  <span>
                    {one.name} · {one.building}
                  </span>
                </span>
                <span className="chips">
                  <StatusChip unit={one} />
                  <PermitChip unit={one} />
                </span>
              </span>
              <dl>
                <div>
                  <dt>Occupancy</dt>
                  <dd>{percent(occupancy)}</dd>
                </div>
                <div>
                  <dt>Rating</dt>
                  <dd>{one.rating}</dd>
                </div>
                <div>
                  <dt>Next arrival</dt>
                  <dd>{next ? (next.start === 0 ? "Today" : shortDay(next.start)) : "None"}</dd>
                </div>
              </dl>
              <span className="unit-owner">
                <Avatar name={one.owner.name} size={22} />
                Owner: {one.owner.name}
              </span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}

/* Rates */
export function Rates() {
  const hq = useHq();
  const { bookings, rules, toggleRule, setRates, showToast } = hq;
  const [unitId, setUnit] = useState(units[0].id);
  const [month, setMonth] = useState(0);
  const [picked, setPicked] = useState<number[]>([]);
  const [anchor, setAnchor] = useState<number | null>(null);
  const [rate, setRate] = useState("");
  const [min, setMin] = useState("");
  const [closed, setClosed] = useState(false);
  const unit = unitById(unitId);
  const first = monthStart(-month);
  const length = monthStart(-month - 1) - first;
  const blanks = (day(first).getDay() + 6) % 7;
  const bookingOn = (date: number) =>
    bookings.find(
      (one) =>
        one.unit === unitId && one.state === "active" && one.start <= date && endOf(one) > date,
    );
  /** Click picks one day. Shift-click, or dragging, picks every free day up to it. */
  function choose(date: number, extend: boolean) {
    if (extend && anchor !== null) {
      const [a, b] = [Math.min(anchor, date), Math.max(anchor, date)];
      setPicked(
        Array.from({ length: b - a + 1 }, (_, index) => a + index).filter(
          (one) => one >= 0 && !bookingOn(one),
        ),
      );
    } else {
      setAnchor(date);
      setPicked(picked.length === 1 && picked[0] === date ? [] : [date]);
    }
  }
  return (
    <div className="hq-stack">
      <div className="toolbar">
        <Choose
          hidden
          label="Unit"
          value={unitId}
          options={units.map(({ id, code }) => ({ value: id, label: code }))}
          onChange={(value) => {
            setUnit(value);
            setPicked([]);
          }}
        />
        <IconButton
          icon="left"
          label="Previous month"
          disabled={!month}
          onClick={() => {
            setMonth(month - 1);
            setPicked([]);
          }}
        />
        <strong role="status">{monthOf(first)}</strong>
        <IconButton
          icon="right"
          label="Next month"
          disabled={month > 10}
          onClick={() => {
            setMonth(month + 1);
            setPicked([]);
          }}
        />
        <span className="card-note">Base rate {aed(unit.rate)}</span>
      </div>
      <div className="hq-grid">
        <div className="span-8 card rate-grid" onPointerUp={() => {}}>
          {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((name) => (
            <b key={name}>{name}</b>
          ))}
          {Array.from({ length: blanks }, (_, index) => (
            <span key={`blank-${index}`} />
          ))}
          {Array.from({ length }, (_, index) => {
            const date = first + index;
            const stay = bookingOn(date);
            const { rate, min, closed, edited } = rateFor(hq, unit, date);
            const past = date < 0;
            return (
              <button
                key={date}
                type="button"
                disabled={past || !!stay}
                aria-pressed={picked.includes(date)}
                className={`${stay ? `is-booked is-${stay.channel}` : ""} ${closed ? "is-closed" : ""} ${edited ? "is-edited" : ""}`}
                aria-label={`${fullDay(date)}: ${stay ? (isSale(stay) ? "booked" : channels[stay.channel].label) : closed ? "closed" : `${aed(rate)}, ${min}-night minimum`}${edited ? ", changed by hand" : ""}`}
                onClick={(event) => choose(date, event.shiftKey)}
                onPointerEnter={(event) => event.buttons === 1 && choose(date, true)}
                onPointerDown={() => setAnchor(date)}
              >
                <i>{day(date).getDate()}</i>
                {stay ? (
                  <>
                    <small className="rate-muted">{isSale(stay) ? aed(rate) : ""}</small>
                    <span
                      className={`rate-stay is-${stay.channel} ${stay.start === date || day(date).getDay() === 1 || date === first ? "is-start" : ""} ${endOf(stay) - 1 === date || day(date).getDay() === 0 || date === first + length - 1 ? "is-end" : ""}`}
                    >
                      {(stay.start === date || day(date).getDay() === 1 || date === first) &&
                        (isSale(stay)
                          ? `${stay.guest.split(" ")[0]} ${stay.guest.split(" ").at(-1)![0]}.`
                          : channels[stay.channel].label)}
                    </span>
                  </>
                ) : closed ? (
                  <small>Closed</small>
                ) : (
                  <>
                    <strong>{rate}</strong>
                    <small>{min}+ nights</small>
                  </>
                )}
              </button>
            );
          })}
        </div>
        <div className="span-4 hq-stack">
          <Card
            title={
              picked.length
                ? `${picked.length} ${picked.length === 1 ? "day" : "days"} selected`
                : "Change rates"
            }
          >
            {picked.length ? (
              <form
                className="hq-stack"
                onSubmit={(event) => {
                  event.preventDefault();
                  setRates((all) => {
                    const next = { ...all };
                    for (const date of picked)
                      next[`${unitId}:${date}`] = {
                        ...next[`${unitId}:${date}`],
                        ...(rate ? { rate: Number(rate) } : {}),
                        ...(min ? { min: Number(min) } : {}),
                        closed,
                      };
                    return next;
                  });
                  showToast({ message: `Rates updated for ${unit.code}` });
                  setPicked([]);
                  setRate("");
                  setMin("");
                  setClosed(false);
                }}
              >
                <p className="card-note">
                  {shortDay(Math.min(...picked))} – {shortDay(Math.max(...picked))}
                </p>
                <Input label="Nightly rate (AED)">
                  {(id) => (
                    <input
                      id={id}
                      type="number"
                      min={1}
                      placeholder="Keep as it is"
                      value={rate}
                      onChange={(event) => setRate(event.target.value)}
                    />
                  )}
                </Input>
                <Input label="Minimum nights">
                  {(id) => (
                    <input
                      id={id}
                      type="number"
                      min={1}
                      max={30}
                      placeholder="Keep as it is"
                      value={min}
                      onChange={(event) => setMin(event.target.value)}
                    />
                  )}
                </Input>
                <label className="switch-label">
                  <Switch label="Close these dates" on={closed} onChange={setClosed} />
                  Close these dates
                </label>
                <Button type="submit">Save rates</Button>
                <Button variant="secondary" onClick={() => setPicked([])}>
                  Clear selection
                </Button>
              </form>
            ) : (
              <p className="card-note">
                Select a day, then hold Shift and select another to pick everything between them.
                You can also drag.
              </p>
            )}
          </Card>
          <Card title="Rules">
            <ol className="rule-rows">
              {rules.map(({ id, name, detail, on }, index) => (
                <li key={id}>
                  <span>{index + 1}</span>
                  <p>
                    <strong>{name}</strong>
                    {detail}
                  </p>
                  <Switch label={name} on={on} onChange={() => toggleRule(id)} />
                </li>
              ))}
            </ol>
            <p className="card-note">
              Rules apply in this order. A rate you set by hand always wins.
            </p>
          </Card>
        </div>
      </div>
    </div>
  );
}

/* Channels */
export function Channels() {
  const { sync, retrySync, showToast } = useHq();
  const connected = ["airbnb", "booking", "direct"] as const;
  const failing = (channel: Channel) => sync.find((one) => one.channel === channel && !one.ok);
  return (
    <div className="hq-stack">
      <div className="channel-cards-2026">
        {connected.map((channel) => {
          const failed = failing(channel);
          const last = sync.find((one) => one.channel === channel && one.ok);
          const linked = channel === "booking" ? 7 : 8;
          return (
            <section key={channel} className={`card channel-card ${failed ? "is-error" : ""}`}>
              <div className="channel-card-top">
                <Ring
                  value={linked / 8}
                  size={56}
                  tone={linked === 8 ? "success" : "warning"}
                  label={`${linked} of 8 units mapped`}
                >
                  {Math.round((linked / 8) * 100)}%
                </Ring>
                <div>
                  <h2>
                    <ChannelMark channel={channel} />
                    {channels[channel].label}
                  </h2>
                  <Chip tone={failed ? "error" : "success"} icon={failed ? "alert" : "check"}>
                    {failed ? "Sync failed" : "Connected"}
                  </Chip>
                </div>
              </div>
              {failed && (
                <p className="channel-error" role="alert">
                  {channels[channel].label} didn’t accept the last update ({failed.at.replace("Today ", "today at ")}).
                  {channel === "booking"
                    ? " Studio 610 isn’t linked to a Booking.com room. Link it, then retry."
                    : ` ${failed.detail ?? ""} Retry, and if it fails again, check the connection.`}
                </p>
              )}
              <Facts
                rows={[
                  ["Last good sync", last?.at ?? "None today"],
                  ["Next sync", "In 12 min, every 15 min"],
                  ["Units mapped", `${linked} of 8`],
                ]}
              />
              <div className="card-actions">
                {failed && channel === "booking" ? (
                  <>
                    <Button
                      onClick={() =>
                        document.getElementById("mapping")?.scrollIntoView({ behavior: "smooth", block: "center" })
                      }
                    >
                      Fix mapping
                    </Button>
                    <Button variant="secondary" onClick={() => retrySync(failed.id)}>
                      <Icon name="refresh" size={16} />
                      Retry
                    </Button>
                  </>
                ) : (
                  <Button
                    variant="secondary"
                    onClick={() =>
                      failed
                        ? retrySync(failed.id)
                        : showToast({ message: `${channels[channel].label} is up to date` })
                    }
                  >
                    <Icon name="refresh" size={16} />
                    {failed ? "Retry" : "Sync now"}
                  </Button>
                )}
              </div>
            </section>
          );
        })}
      </div>
      <div id="mapping">
      <DataTable<Unit>
        caption="Linked listings"
        rows={units}
        id={(unit) => unit.id}
        columns={[
          {
            key: "unit",
            label: "Unit",
            cell: (unit) => (
              <span className="unit-cell">
                <UnitThumb unit={unit} square />
                <strong>{unit.code}</strong>
              </span>
            ),
            sort: (unit) => unit.code,
          },
          {
            key: "airbnb",
            label: "Airbnb listing",
            cell: (unit) => (
              <span className="link-chip">
                <Icon name="check" size={12} />
                {`5${unit.id}0${unit.id.slice(-2)}18`}
              </span>
            ),
          },
          {
            key: "booking",
            label: "Booking.com room",
            cell: (unit) =>
              unit.id === "610" ? (
                <button
                  type="button"
                  className="link-chip is-missing"
                  onClick={() => showToast({ message: "Linking opens once Booking.com is connected for real" })}
                >
                  <Icon name="alert" size={12} />
                  Unmapped · Link
                </button>
              ) : (
                <span className="link-chip">
                  <Icon name="check" size={12} />
                  {`88${unit.id}21`}
                </span>
              ),
          },
          {
            key: "site",
            label: "Website",
            cell: (unit) => (
              <span className="link-chip">
                <Icon name="check" size={12} />
                {unit.name}
              </span>
            ),
          },
        ]}
      />
      </div>
      <DataTable<SyncEvent>
        caption="Sync history"
        rows={sync}
        id={(one) => one.id}
        columns={[
          { key: "at", label: "Time", cell: (one) => one.at },
          {
            key: "channel",
            label: "Channel",
            cell: (one) => <ChannelBadge channel={one.channel} />,
          },
          {
            key: "event",
            label: "Event",
            cell: (one) => (
              <span>
                <strong>{one.event}</strong>
                {one.detail && <small>{one.detail}</small>}
              </span>
            ),
          },
          {
            key: "ok",
            label: "Result",
            cell: (one) =>
              one.ok ? (
                <Chip tone="success" icon="check">
                  Done
                </Chip>
              ) : (
                <Chip tone="error" icon="alert">
                  Failed
                </Chip>
              ),
          },
          {
            key: "retry",
            label: "",
            cell: (one) =>
              !one.ok && (
                <Button variant="secondary" onClick={() => retrySync(one.id)}>
                  Retry
                </Button>
              ),
          },
        ]}
      />
      <p className="card-note">
        Shown for {fullDay(TODAY)} ({inputDay(0)}). Listing IDs are samples.
      </p>
    </div>
  );
}
