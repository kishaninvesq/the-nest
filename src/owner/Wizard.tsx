import { useEffect, useState, type ReactNode } from "react";
import { buildings, fullDay, fromInput, inputDay, plural } from "../hq/data";
import {
  amenityGroups,
  bedKinds,
  blankContent,
  checkInMethods,
  flow,
  jvcAverage,
  listingById,
  listingGaps,
  propertyTypes,
  samplePhotos,
  wizardSteps,
  type ListingContent,
  type WizardStep,
} from "../hq/flow";
import { CheckLine, FileField, ListingPreview, PhotoManager, SavedNote, Stepper } from "../hq/flowUi";
import { Card, Choose, Drawer, Input, Switch, Tabs, useRoomy, useTabInView } from "../hq/ui";
import { Button, Icon, IconButton, imageAlts } from "../nest";
import { navigate } from "../router";
import { StepErrors } from "./Apply";
import { useOwner } from "./context";

let lastCreated = 0;
/** "+ Add property": starts a draft and opens its first step. */
export function NewListing({ onClose }: { onClose: () => void }) {
  const { me, who, act, readOnly, listings } = useOwner();
  useEffect(() => {
    if (readOnly) {
      act(() => {}); // Says that this view is read-only.
      onClose();
      return;
    }
    // React's development double-run would otherwise start two drafts.
    if (Date.now() - lastCreated < 1500) return;
    lastCreated = Date.now();
    act(() => {
      // A draft nobody has filled in yet is used again, so opening this twice leaves one.
      const blank = JSON.stringify(blankContent());
      const unused = listings.find((one) => one.status === "Draft" && JSON.stringify(one.content) === blank);
      const id = unused?.id ?? flow.createListing(me.id, who);
      navigate(`/owner/properties/${id}/edit/basics`, { replace: true });
    });
  }, []);
  return null;
}

/** Which step a reviewer's comment belongs to. */
export const stepForField = (field: string): WizardStep =>
  /photo/i.test(field)
    ? "photos"
    : /title|description|highlight/i.test(field)
      ? "title"
      : /permit|deed|document/i.test(field)
        ? "permits"
        : /price|rate|stay/i.test(field)
          ? "pricing"
          : /rule|check-in|access/i.test(field)
            ? "rules"
            : /amenit/i.test(field)
              ? "amenities"
              : /guest|bed|bath/i.test(field)
                ? "rooms"
                : "basics";

const times = ["12:00", "13:00", "14:00", "15:00", "16:00", "17:00"];
const outTimes = ["10:00", "11:00", "12:00"];

/** Things a widened panel shows elsewhere. */
const WhenNarrow = ({ children }: { children: ReactNode }) => (useRoomy() ? null : children);
/**
 * The form of one step. With the panel widened it has all the steps on its left, and on its right
 * what guests will see, which follows the form as you type.
 */
function WizardColumns({ steps, preview, children }: { steps: ReactNode; preview: ReactNode; children: ReactNode }) {
  const roomy = useRoomy();
  return (
    <div className={`wizard-columns ${preview ? "" : "is-two"}`}>
      {roomy && <div className="wizard-side">{steps}</div>}
      <div className="wizard-form">{children}</div>
      {roomy && preview}
    </div>
  );
}

/** Adding or fixing a listing, step by step, in the side panel. Every change saves itself. */
export function ListingWizard({ id, step: asked, onClose }: { id: string; step?: string; onClose: () => void }) {
  const { me, state, act, who } = useOwner();
  const listing = listingById(state, id);
  const keys = wizardSteps.map(([key]) => key) as string[];
  const step = (keys.includes(asked ?? "") ? asked : "basics") as WizardStep;
  const [tried, setTried] = useState(false);
  const [preview, setPreview] = useState(false);
  const [device, setDevice] = useState<"Desktop" | "Mobile">("Desktop");
  useEffect(() => setTried(false), [step]);
  // A home that is already listed is changed on its own page.
  const listed = !!listing && ["Live", "Paused", "Blocked"].includes(listing.status);
  useEffect(() => {
    if (listed) navigate(`/owner/properties/${id}/listing`, { replace: true });
  }, [listed]);
  if (!listing || listing.ownerId !== me.id)
    return <p className="hq-empty">This listing isn’t in your account.</p>;
  if (listed) return null;
  const c = listing.content;
  const managed = me.mode === "Fully managed";
  const gaps = listingGaps(c, me.mode);
  const at = keys.indexOf(step);
  const locked = listing.status === "Submitted" || listing.status === "In review";
  const set = (patch: Partial<ListingContent>) => act(() => flow.saveListing(id, (now) => ({ ...now, ...patch })));
  const go = (key: string) => navigate(`/owner/properties/${id}/edit/${key}`, { replace: true });
  const left = wizardSteps.filter(([key]) => key !== "review" && gaps[key].length);
  const comments = listing.comments.filter(({ field }) => stepForField(field) === step);
  const average = jvcAverage;
  const blocks = state.blocks.filter((one) => one.listingId === id);
  const title = c.title || "New listing";
  const num = (label: string, value: number, onValue: (value: number) => void, extra: { prefix?: string; hint?: string; min?: number } = {}) => (
    <Input label={label} hint={extra.hint}>
      {(fieldId) => (
        <span className="affix-field">
          {extra.prefix && <span aria-hidden="true">{extra.prefix}</span>}
          <input
            id={fieldId}
            type="number"
            inputMode="numeric"
            min={extra.min ?? 0}
            value={value || ""}
            disabled={locked || managed}
            onChange={(event) => onValue(Math.max(0, Number(event.target.value)))}
          />
        </span>
      )}
    </Input>
  );
  const previewPane = (
    <div className="wizard-preview">
      <div className="wizard-preview-head">
        <p>Guests will see</p>
        <Tabs label="Preview size" tabs={["Desktop", "Mobile"] as const} value={device} onChange={setDevice} />
      </div>
      <ListingPreview content={c} device={device === "Desktop" ? "desktop" : "mobile"} />
      <p className="card-note">Unit number and access instructions stay private.</p>
    </div>
  );
  const steps = (
    <ListingSteps
      current={step}
      gaps={gaps}
      commentSteps={listing.comments.map(({ field }) => stepForField(field))}
      onPick={go}
    />
  );
  return (
    <Drawer
      title={listing.status === "Draft" ? "Add a property" : title}
      icon={listing.status === "Draft" ? "plus" : "edit"}
      sub={listing.status === "Draft" && c.title ? c.title : "Saved as you go. Close it and come back at any time."}
      status={<SavedNote at={listing.savedAt} />}
      page
      at={step}
      className="is-steps"
      onClose={onClose}
      bar={<WhenNarrow>{steps}</WhenNarrow>}
      footer={
        <>
          <WhenNarrow>
            <Button variant="secondary" onClick={() => setPreview(true)}>
              <Icon name="eye" size={16} />
              Preview
            </Button>
          </WhenNarrow>
          <div className="foot-actions">
            {at > 0 && (
              <Button variant="secondary" onClick={() => go(keys[at - 1])}>
                Back
              </Button>
            )}
            {step !== "review" ? (
              <Button
                onClick={() => {
                  if (gaps[step].length && !locked) return setTried(true);
                  go(keys[at + 1]);
                }}
              >
                Continue
                <Icon name="right" size={16} />
              </Button>
            ) : (
              <Button
                disabled={left.length > 0 || locked}
                onClick={() =>
                  act(() => {
                    flow.submitListing(id, who);
                    navigate(`/owner/properties/${id}/submitted`, { replace: true });
                  })
                }
              >
                {listing.status === "Changes requested" ? "Send for review again" : "Submit for review"}
              </Button>
            )}
          </div>
        </>
      }
    >
      <WizardColumns
        steps={steps}
        preview={
          step !== "review" && (
            <aside className="wizard-aside" aria-label="Guests will see">
              <p aria-hidden="true">Guests will see</p>
              <ListingPreview content={c} device="mobile" />
              <p className="card-note">Unit number and access instructions stay private.</p>
            </aside>
          )
        }
      >
      <div className="wizard-heading">
        <p role="status">
          Step {at + 1} of {keys.length}
        </p>
        <h3>{wizardSteps[at][1]}</h3>
      </div>
      {locked && (
        <p className="inline-note tone-info">
          <Icon name="clock" size={16} />
          It’s with our team for review, so it can’t be edited right now. We’ll tell you if anything needs changing.
        </p>
      )}
      {comments.length > 0 && (
        <div className="request-card tone-warning">
          <Icon name="chat" size={18} />
          <div>
            <strong>From our review team</strong>
            <ul>
              {comments.map((one) => (
                <li key={one.id}>{one.text}</li>
              ))}
            </ul>
          </div>
        </div>
      )}
      <StepErrors gaps={gaps[step]} shown={tried} />
      <fieldset className="wizard-fields plain-fieldset" disabled={locked}>
        {step === "basics" && (
          <>
            <Choose
              label="Building"
              value={c.building}
              options={[{ value: "", label: "Choose a building" }, ...buildings, { value: "Other", label: "Other building in JVC" }]}
              onChange={(building) => set({ building })}
            />
            {c.building === "Other" && (
              <Input label="Address" hint="Building name, street and district">
                {(fieldId) => <textarea id={fieldId} rows={2} value={c.address} onChange={(event) => set({ address: event.target.value })} />}
              </Input>
            )}
            <div className="form-grid">
              <Input label="Unit number" hint="Private. Only our team sees it.">
                {(fieldId) => <input id={fieldId} value={c.unitNumber} onChange={(event) => set({ unitNumber: event.target.value })} />}
              </Input>
              <Input label="Floor">
                {(fieldId) => <input id={fieldId} inputMode="numeric" value={c.floor} onChange={(event) => set({ floor: event.target.value })} />}
              </Input>
            </div>
            <fieldset className="choice-row">
              <legend>Property type</legend>
              {propertyTypes.map((type) => (
                <label key={type} className={`choice ${c.type === type ? "is-on" : ""}`}>
                  <input type="radio" name="type" checked={c.type === type} onChange={() => set({ type })} />
                  {type}
                </label>
              ))}
            </fieldset>
            <Input label="Size (m²)">
              {(fieldId) => <input id={fieldId} type="number" inputMode="numeric" min={10} value={c.size} onChange={(event) => set({ size: event.target.value })} />}
            </Input>
          </>
        )}
        {step === "rooms" && (
          <>
            <Stepper label="Maximum guests" value={c.guests} min={1} max={10} disabled={locked} onChange={(guests) => set({ guests })} />
            <div className="bed-list">
              <p className="field-title">Beds</p>
              {c.beds.map((bed, index) => (
                <div key={index} className="bed-row">
                  <Choose
                    label={`Bed ${index + 1} type`}
                    hidden
                    value={bed.kind}
                    options={bedKinds}
                    onChange={(kind) => set({ beds: c.beds.map((one, at) => (at === index ? { ...one, kind } : one)) })}
                  />
                  <Stepper
                    label={`${bed.kind} beds`}
                    value={bed.count}
                    min={1}
                    max={4}
                    disabled={locked}
                    onChange={(count) => set({ beds: c.beds.map((one, at) => (at === index ? { ...one, count } : one)) })}
                  />
                  <IconButton icon="close" label={`Remove bed ${index + 1}`} disabled={locked} onClick={() => set({ beds: c.beds.filter((_, at) => at !== index) })} />
                </div>
              ))}
              <Button variant="ghost" onClick={() => set({ beds: [...c.beds, { kind: "Single", count: 1 }] })}>
                <Icon name="plus" size={14} />
                Add a bed
              </Button>
            </div>
            <Stepper label="Bathrooms" value={c.bathrooms} min={1} max={5} disabled={locked} onChange={(bathrooms) => set({ bathrooms })} />
          </>
        )}
        {step === "amenities" && (
          <div className="amenity-groups">
            {amenityGroups.map(([group, icon, items]) => (
              <fieldset key={group} className="amenity-group">
                <legend>
                  <Icon name={icon} size={16} />
                  {group}
                </legend>
                {items.map((item) => (
                  <label key={item} className="check-field">
                    <input
                      type="checkbox"
                      checked={c.amenities.includes(item)}
                      onChange={(event) =>
                        set({ amenities: event.target.checked ? [...c.amenities, item] : c.amenities.filter((one) => one !== item) })
                      }
                    />
                    {item}
                  </label>
                ))}
              </fieldset>
            ))}
          </div>
        )}
        {step === "photos" && (
          <PhotoManager
            photos={c.photos}
            disabled={locked}
            comments={listing.comments}
            onChange={(photos) => set({ photos })}
            samples={() =>
              samplePhotos.map((src, index) => ({
                id: `s-${Date.now()}-${index}`,
                src,
                caption: "",
                alt: imageAlts[src] ?? "",
                hint: src === "dubai-dusk" ? "Too dark" : undefined,
              }))
            }
          />
        )}
        {step === "title" && (
          <>
            <Input label="Title" hint={`${c.title.length} of 50 characters`}>
              {(fieldId) => (
                <input id={fieldId} maxLength={50} value={c.title} placeholder="Sunlit studio with a skyline balcony" onChange={(event) => set({ title: event.target.value })} />
              )}
            </Input>
            <Input label="Description" hint={`${c.description.length} of 1,000 characters`}>
              {(fieldId) => (
                <textarea id={fieldId} rows={7} maxLength={1000} value={c.description} onChange={(event) => set({ description: event.target.value })} />
              )}
            </Input>
            <div className="highlights">
              <p className="field-title">Three highlights</p>
              {[0, 1, 2].map((index) => (
                <Input key={index} label={`Highlight ${index + 1}`}>
                  {(fieldId) => (
                    <input
                      id={fieldId}
                      maxLength={40}
                      value={c.highlights[index] ?? ""}
                      onChange={(event) => set({ highlights: c.highlights.map((one, at) => (at === index ? event.target.value : one)) })}
                    />
                  )}
                </Input>
              ))}
            </div>
            <aside className="tips">
              <p>
                <Icon name="sparkle" size={16} />
                <strong>What works</strong>
              </p>
              <ul>
                <li>Lead with the view or the light: “Sunlit studio with a skyline balcony”.</li>
                <li>Say who it suits: “Set up for two, with a desk for remote work”.</li>
                <li>Name the building perks guests ask about: pool, gym, parking.</li>
                <li>Skip capitals and emoji. “LUXURY!!!” reads as an advert, not a home.</li>
              </ul>
            </aside>
          </>
        )}
        {step === "rules" && (
          <>
            <div className="form-grid">
              <Choose label="Check-in from" value={c.checkIn} options={times} onChange={(checkIn) => set({ checkIn })} />
              <Choose label="Checkout by" value={c.checkOut} options={outTimes} onChange={(checkOut) => set({ checkOut })} />
            </div>
            <div className="rule-toggles">
              {([
                ["parties", "Parties and events allowed"],
                ["smoking", "Smoking allowed"],
                ["pets", "Pets allowed"],
              ] as const).map(([key, label]) => (
                <label key={key} className="switch-label">
                  <Switch label={label} on={c[key]} onChange={(on) => set({ [key]: on })} />
                  {label}
                </label>
              ))}
            </div>
            <Input label="House rules" hint="Shown on the listing">
              {(fieldId) => <textarea id={fieldId} rows={3} value={c.houseRules} onChange={(event) => set({ houseRules: event.target.value })} />}
            </Input>
            <fieldset className="choice-row">
              <legend>How guests get in</legend>
              {checkInMethods.map((method) => (
                <label key={method} className={`choice ${c.method === method ? "is-on" : ""}`}>
                  <input type="radio" name="method" checked={c.method === method} onChange={() => set({ method })} />
                  <Icon name={method === "Smart lock" ? "lock" : method === "Key box" ? "key" : "building"} size={16} />
                  {method}
                </label>
              ))}
            </fieldset>
            <Input label="Private access instructions" hint="Shown to guests only after their ID is approved.">
              {(fieldId) => (
                <textarea
                  id={fieldId}
                  rows={4}
                  value={c.access}
                  placeholder="Parking level, lift, door code timing, where the key box is…"
                  onChange={(event) => set({ access: event.target.value })}
                />
              )}
            </Input>
          </>
        )}
        {step === "pricing" && (
          <>
            {managed && (
              <p className="inline-note tone-info">
                <Icon name="lock" size={16} />
                Managed by The Nest. Your home is fully managed, so our revenue team sets the prices and minimum stays.
              </p>
            )}
            <div className="form-grid">
              {num("Base nightly rate", c.base, (base) => set({ base }), { prefix: "AED", hint: `JVC studios average AED ${average}` })}
              {num("Weekend rate (Fri, Sat)", c.weekend, (weekend) => set({ weekend }), { prefix: "AED" })}
              {num("Minimum stay (nights)", c.minStay, (minStay) => set({ minStay }), { min: 1 })}
              {num("Cleaning fee", c.cleaningFee, (cleaningFee) => set({ cleaningFee }), { prefix: "AED" })}
            </div>
            {c.base > average * 1.6 && (
              <p className="inline-note tone-warning">
                <Icon name="alert" size={16} />
                AED {c.base} is well above the JVC average of AED {average}. Our team may suggest a lower starting price.
              </p>
            )}
            <Input label="Open for bookings from">
              {(fieldId) => <input id={fieldId} type="date" min={inputDay(0)} value={c.openFrom} onChange={(event) => set({ openFrom: event.target.value })} />}
            </Input>
            <BlockDates listingId={id} blocks={blocks} />
          </>
        )}
        {step === "permits" && (
          <>
            <p className="wizard-lead">
              Dubai requires a DET holiday home permit for every home we list. We check it before the listing goes live.
            </p>
            <div className="form-grid">
              <Input label="DET permit number">
                {(fieldId) => <input id={fieldId} value={c.permitNumber} onChange={(event) => set({ permitNumber: event.target.value })} />}
              </Input>
              <Input label="Permit expiry date">
                {(fieldId) => <input id={fieldId} type="date" min={inputDay(1)} value={c.permitExpiry} onChange={(event) => set({ permitExpiry: event.target.value })} />}
              </Input>
            </div>
            <FileField label="DET holiday home permit" required value={c.permitFile} disabled={locked} onChange={(permitFile) => set({ permitFile })} />
            <FileField label="Title deed, or tenancy contract with landlord NOC" required value={c.deedFile} disabled={locked} onChange={(deedFile) => set({ deedFile })} />
            <FileField label="Building approval (if your building needs one)" value={c.approvalFile} disabled={locked} onChange={(approvalFile) => set({ approvalFile })} />
            <p className="card-note">Client to confirm the exact documents each building needs.</p>
          </>
        )}
        {step === "review" && (
          <div className="review-pair">
            <Card title="Everything we need">
              <ul className="check-list">
                {wizardSteps
                  .filter(([key]) => key !== "review")
                  .map(([key, label]) => (
                    <CheckLine key={key} ok={!gaps[key].length}>
                      {gaps[key].length ? (
                        <>
                          {label}: {gaps[key].join("; ")}.{" "}
                          <button type="button" className="hq-link" onClick={() => go(key)}>
                            Fix it
                          </button>
                        </>
                      ) : (
                        label
                      )}
                    </CheckLine>
                  ))}
              </ul>
            </Card>
            <Card title="The full listing">
              <ListingPreview content={c} device="desktop" />
              <dl className="facts">
                <div>
                  <dt>Check-in</dt>
                  <dd>
                    From {c.checkIn}, checkout by {c.checkOut} · {c.method}
                  </dd>
                </div>
                <div>
                  <dt>Amenities</dt>
                  <dd>{plural(c.amenities.length, "amenity", "amenities")}</dd>
                </div>
                <div>
                  <dt>Permit</dt>
                  <dd>{c.permitNumber ? `${c.permitNumber}, valid until ${c.permitExpiry ? fullDay(fromInput(c.permitExpiry)) : "—"}` : "Missing"}</dd>
                </div>
              </dl>
            </Card>
          </div>
        )}
      </fieldset>
      {step === "photos" && c.photos.some(({ hint }) => hint) && (
        <p className="card-note">
          Photos marked “Too dark” or “Low resolution” can still be sent, but our team may ask you to replace them.
        </p>
      )}
      </WizardColumns>
      {preview && (
        <Drawer title="Listing preview" icon="eye" onBack={() => setPreview(false)} onClose={() => setPreview(false)}>
          {previewPane}
        </Drawer>
      )}
    </Drawer>
  );
}

/** The steps, each with its state as an icon and words: along the top of the panel, or down its side. */
function ListingSteps({
  current,
  gaps,
  commentSteps,
  onPick,
}: {
  current: string;
  gaps: Record<WizardStep, string[]>;
  commentSteps: WizardStep[];
  onPick: (key: string) => void;
}) {
  const icons = { done: "check", error: "alert" } as const;
  const words = { done: "done", error: "has comments", todo: "to do" } as const;
  const left = wizardSteps.some(([key]) => key !== "review" && gaps[key].length);
  const list = useTabInView<HTMLOListElement>(current);
  return (
    <nav className={useRoomy() ? "step-rail" : "step-row"} aria-label="Listing steps">
      <ol ref={list}>
        {wizardSteps.map(([key, label], index) => {
          const state = commentSteps.includes(key) ? "error" : key === "review" ? (left ? "todo" : "done") : gaps[key].length ? "todo" : "done";
          return (
            <li key={key} className={`is-${state}`}>
              <button type="button" aria-current={current === key ? "step" : undefined} onClick={() => onPick(key)}>
                <span className="step-mark" aria-hidden="true">
                  {state === "todo" ? index + 1 : <Icon name={icons[state]} size={12} />}
                </span>
                {label}
                <span className="sr-only">, {words[state]}</span>
              </button>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

/** Dates the owner keeps closed. Stored with the listing and sent to the channels once it's live. */
export function BlockDates({ listingId, blocks }: { listingId: string; blocks: { id: string; start: number; nights: number; kind: string; note: string }[] }) {
  const { act, who } = useOwner();
  const [from, setFrom] = useState(inputDay(14));
  const [nights, setNights] = useState(2);
  return (
    <div className="block-dates">
      <p className="field-title">Blocked dates</p>
      <div className="form-grid block-form">
        <Input label="From">
          {(fieldId) => <input id={fieldId} type="date" min={inputDay(0)} value={from} onChange={(event) => setFrom(event.target.value)} />}
        </Input>
        <Input label="Nights">
          {(fieldId) => <input id={fieldId} type="number" min={1} max={60} value={nights} onChange={(event) => setNights(Math.max(1, Number(event.target.value)))} />}
        </Input>
        <Button
          variant="secondary"
          onClick={() => act(() => flow.addBlock({ listingId, start: fromInput(from), nights, kind: "blocked", note: "Blocked by owner" }, who))}
        >
          Block these dates
        </Button>
      </div>
      {blocks.length > 0 && (
        <ul className="plain-list">
          {blocks.map((one) => (
            <li key={one.id}>
              <span>
                {fullDay(one.start)} · {plural(one.nights, "night")} {one.kind === "owner" && "· Owner stay"}
              </span>
              <Button variant="ghost" onClick={() => act(() => flow.removeBlock(one.id))}>
                Open again
              </Button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
