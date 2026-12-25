import { useEffect, useId, useRef, useState, type DragEvent, type ReactNode } from "react";
import { Button, Icon, IconButton, type IconName } from "../nest";
import { aed } from "./data";
import {
  firstName,
  listingLook,
  ownerLook,
  photoSrc,
  type ListingContent,
  type ListingPhoto,
  type ListingStatus,
  type OwnerStatus,
} from "./flow";
import { Choose, type Tone } from "./ui";

/* ───────────── Status pills, with what each one means in a tooltip ───────────── */
export function HintPill({
  tone,
  icon,
  label,
  hint,
  small = false,
}: {
  tone: Tone;
  icon: IconName;
  label: string;
  hint: string;
  small?: boolean;
}) {
  const id = useId();
  return (
    <span className={`hint-pill ${small ? "is-small" : ""}`}>
      <span className={`status-pill tone-${tone}`} tabIndex={0} aria-describedby={id}>
        <Icon name={icon} size={14} />
        {label}
      </span>
      <span role="tooltip" id={id} className="hint-tip">
        {hint}
      </span>
    </span>
  );
}
export function OwnerPill({
  status,
  side = "admin",
  submitted = true,
}: {
  status: OwnerStatus;
  side?: "owner" | "admin";
  submitted?: boolean;
}) {
  if (!submitted)
    return (
      <HintPill
        tone="neutral"
        icon="edit"
        label="Not sent yet"
        hint="Not sent yet: finish the steps and send your application."
      />
    );
  const look = ownerLook[status];
  return <HintPill tone={look.tone} icon={look.icon} label={status} hint={look[side]} />;
}
export function ListingPill({
  status,
  side = "admin",
  pending,
}: {
  status: ListingStatus;
  side?: "owner" | "admin";
  pending?: string;
}) {
  const look = listingLook[status];
  return (
    <span className="pill-pair">
      <HintPill tone={look.tone} icon={look.icon} label={status} hint={look[side]} />
      {pending && (
        <HintPill
          tone={pending === "Changes requested" ? "warning" : "info"}
          icon="edit"
          label={pending === "Changes requested" ? "Edits need changes" : "Edits in review"}
          hint={
            side === "owner"
              ? "Your edits are with our team. The live version stays as it is until we approve them."
              : "The owner changed important fields. The live version stays until you approve."
          }
        />
      )}
    </span>
  );
}

/* ───────────── The website card, exactly as guests will see it ───────────── */
export function ListingPreview({
  content,
  device = "desktop",
  compact = false,
}: {
  content: ListingContent;
  device?: "desktop" | "mobile";
  compact?: boolean;
}) {
  const cover = content.photos[0];
  const beds = content.beds.map(({ count, kind }) => `${count} ${kind.toLowerCase()}`).join(" + ");
  return (
    <article className={`guest-card is-${device} ${compact ? "is-compact" : ""}`} aria-label="Listing preview">
      <div className="guest-card-media">
        {cover ? <img src={photoSrc(cover.src)} alt={cover.alt} /> : <span>Cover photo</span>}
        <span className="guest-card-heart" aria-hidden="true">
          <Icon name="heart" size={16} />
        </span>
        {content.photos.length > 1 && (
          <span className="guest-card-count" aria-hidden="true">
            1 / {content.photos.length}
          </span>
        )}
      </div>
      <p className="guest-card-kicker">
        {[content.type, content.building === "Other" ? "JVC" : content.building].filter(Boolean).join(" — ") || "Building"}
      </p>
      <h3 className="guest-card-title">{content.title || "Your listing title"}</h3>
      <p className="guest-card-facts">
        {content.guests} guests · {beds || "beds"} · {content.bathrooms} bath
        {content.size && ` · ${content.size} m²`}
      </p>
      <p className="guest-card-price">
        <span>
          <strong>{content.base ? aed(content.base) : "AED —"}</strong> / night
        </span>
        <span>New</span>
      </p>
      {!compact && (
        <>
          {content.highlights.some((one) => one.trim()) && (
            <ul className="guest-card-highlights">
              {content.highlights
                .filter((one) => one.trim())
                .map((one) => (
                  <li key={one}>
                    <Icon name="check" size={14} />
                    {one}
                  </li>
                ))}
            </ul>
          )}
          <p className="guest-card-about">{content.description || "Your description shows here."}</p>
          {content.photos.length > 1 && (
            <div className="guest-card-strip" aria-hidden="true">
              {content.photos.slice(1, 5).map((one) => (
                <img key={one.id} src={photoSrc(one.src)} alt="" />
              ))}
            </div>
          )}
        </>
      )}
    </article>
  );
}

/* ───────────── Gross → fees → expenses → net ───────────── */
export function Waterfall({
  gross,
  fees,
  expenses,
  net,
}: {
  gross: number;
  fees: number;
  expenses: number;
  net: number;
}) {
  const max = Math.max(gross, 1);
  const steps: [string, number, number, string][] = [
    ["Gross", 0, gross, "is-gross"],
    ["Fees", gross - fees, fees, "is-cut"],
    ["Expenses", gross - fees - expenses, expenses, "is-cut"],
    ["Net", 0, net, "is-net"],
  ];
  return (
    <div className="waterfall">
      <div className="waterfall-bars" aria-hidden="true">
        {steps.map(([label, from, size, tone]) => (
          <span key={label} className="waterfall-col">
            <i
              className={tone}
              style={{ bottom: `${(Math.max(0, from) / max) * 100}%`, height: `${Math.max(1.5, (size / max) * 100)}%` }}
            />
          </span>
        ))}
      </div>
      <dl className="waterfall-legend">
        {steps.map(([label, , size]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{label === "Fees" || label === "Expenses" ? aed(-size) : aed(size)}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

/* ───────────── One document slot: browse, drop or take a photo ───────────── */
export function FileField({
  label,
  value,
  onChange,
  hint,
  required = false,
  disabled = false,
}: {
  label: string;
  value: string;
  onChange: (name: string) => void;
  hint?: string;
  required?: boolean;
  disabled?: boolean;
}) {
  const picker = useRef<HTMLInputElement>(null);
  const camera = useRef<HTMLInputElement>(null);
  const [over, setOver] = useState(false);
  const [busy, setBusy] = useState(false);
  const take = (file?: File) => {
    if (!file) return;
    setBusy(true);
    // Read on the device only. The preview keeps the file name, never the file.
    setTimeout(() => {
      setBusy(false);
      onChange(file.name);
    }, 500);
  };
  return (
    <div
      className={`file-field ${over ? "is-over" : ""} ${value ? "is-done" : ""}`}
      onDragOver={(event) => {
        event.preventDefault();
        setOver(true);
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(event: DragEvent) => {
        event.preventDefault();
        setOver(false);
        if (!disabled) take(event.dataTransfer.files[0]);
      }}
    >
      <Icon name={value ? "check" : "upload"} size={18} />
      <div className="file-field-text">
        <strong>
          {label}
          {required && <span className="req"> (required)</span>}
        </strong>
        <span role="status">
          {busy ? "Uploading…" : value ? value : hint ?? "JPG, PNG or PDF, up to 10 MB"}
        </span>
      </div>
      <div className="file-field-actions">
        {[picker, camera].map((ref, index) => (
          <input
            key={index}
            ref={ref}
            type="file"
            hidden
            accept={index ? "image/*" : "image/jpeg,image/png,application/pdf"}
            capture={index ? "environment" : undefined}
            onChange={(event) => {
              take(event.target.files?.[0]);
              event.target.value = "";
            }}
          />
        ))}
        {value ? (
          <>
            <Button variant="ghost" disabled={disabled} onClick={() => picker.current?.click()}>
              Replace
            </Button>
            <IconButton icon="close" label={`Remove ${label}`} disabled={disabled} onClick={() => onChange("")} />
          </>
        ) : (
          <>
            <Button variant="secondary" disabled={disabled} onClick={() => picker.current?.click()}>
              Choose file
            </Button>
            <Button variant="ghost" className="camera-only" disabled={disabled} onClick={() => camera.current?.click()}>
              <Icon name="camera" size={16} />
              Camera
            </Button>
            <Button variant="ghost" disabled={disabled} onClick={() => onChange(`${label.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-sample.pdf`)}>
              Use a sample
            </Button>
          </>
        )}
      </div>
    </div>
  );
}

export function Stepper({
  label,
  value,
  min = 0,
  max = 20,
  onChange,
  disabled = false,
}: {
  label: string;
  value: number;
  min?: number;
  max?: number;
  onChange: (value: number) => void;
  disabled?: boolean;
}) {
  const id = useId();
  return (
    <div className="stepper" role="group" aria-labelledby={id}>
      <span id={id}>{label}</span>
      <IconButton icon="minus" label={`Fewer: ${label}`} disabled={disabled || value <= min} onClick={() => onChange(value - 1)} />
      <output aria-live="polite">{value}</output>
      <IconButton icon="plus" label={`More: ${label}`} disabled={disabled || value >= max} onClick={() => onChange(value + 1)} />
    </div>
  );
}

/** "Saved 2 s ago". Announced politely, once per save. */
export function SavedNote({ at }: { at: number }) {
  const [, tick] = useState(0);
  useEffect(() => {
    const timer = setInterval(() => tick((n) => n + 1), 1000);
    return () => clearInterval(timer);
  }, []);
  const seconds = Math.max(0, Math.round((Date.now() - at) / 1000));
  const text =
    !at
      ? "Not saved yet"
      : seconds < 60
        ? `Saved ${seconds} s ago`
        : seconds < 3600
          ? `Saved ${Math.round(seconds / 60)} min ago`
          : seconds < 86400
            ? `Saved ${Math.round(seconds / 3600)} h ago`
            : "Saved earlier";
  return (
    <span className="saved-note">
      <Icon name="check" size={14} />
      <span aria-hidden="true">{text}</span>
      <span className="sr-only" role="status" aria-live="polite">
        {at ? "All changes saved" : ""}
      </span>
    </span>
  );
}

/** Steps on the side of a wizard, each with its state as an icon and words. */
export function StepRail({
  steps,
  current,
  onPick,
  label,
}: {
  steps: { key: string; label: string; state: "done" | "todo" | "error" | "locked" }[];
  current: string;
  onPick: (key: string) => void;
  label: string;
}) {
  const icons = { done: "check", todo: "edit", error: "alert", locked: "lock" } as const;
  const words = { done: "done", todo: "to do", error: "needs attention", locked: "not yet" };
  return (
    <nav className="step-rail" aria-label={label}>
      <ol>
        {steps.map((step, index) => (
          <li key={step.key} className={`is-${step.state}`}>
            <button
              type="button"
              aria-current={current === step.key ? "step" : undefined}
              disabled={step.state === "locked"}
              onClick={() => onPick(step.key)}
            >
              <span className="step-mark" aria-hidden="true">
                {step.state === "done" || step.state === "error" ? <Icon name={icons[step.state]} size={14} /> : index + 1}
              </span>
              <span>
                {step.label}
                <span className="sr-only">, {words[step.state]}</span>
              </span>
            </button>
          </li>
        ))}
      </ol>
    </nav>
  );
}

/* ───────────── Photos: upload, reorder by drag or buttons, cover, captions and alt text ───────────── */
/** Shrinks an upload so it fits in the browser's storage, and checks light and size on the way. */
async function readPhoto(file: File): Promise<{ src: string; hint?: string }> {
  const url = URL.createObjectURL(file);
  const image = new Image();
  await new Promise((resolve, reject) => {
    image.onload = resolve;
    image.onerror = reject;
    image.src = url;
  });
  const scale = Math.min(1, 640 / image.width);
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(image.width * scale);
  canvas.height = Math.round(image.height * scale);
  const context = canvas.getContext("2d")!;
  context.drawImage(image, 0, 0, canvas.width, canvas.height);
  const { data } = context.getImageData(0, 0, canvas.width, canvas.height);
  let light = 0;
  for (let index = 0; index < data.length; index += 64)
    light += 0.2126 * data[index] + 0.7152 * data[index + 1] + 0.0722 * data[index + 2];
  light /= data.length / 64;
  URL.revokeObjectURL(url);
  return {
    src: canvas.toDataURL("image/jpeg", 0.72),
    hint: image.width < 1024 ? "Low resolution" : light < 70 ? "Too dark" : undefined,
  };
}
export function PhotoManager({
  photos,
  onChange,
  comments = [],
  samples,
  disabled = false,
}: {
  photos: ListingPhoto[];
  onChange: (photos: ListingPhoto[]) => void;
  comments?: { field: string; text: string }[];
  /** Adds the sample set, for trying the flow without real photos. */
  samples?: () => ListingPhoto[];
  disabled?: boolean;
}) {
  const picker = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState<number | null>(null);
  const [busy, setBusy] = useState(0);
  const [said, setSaid] = useState("");
  const move = (from: number, to: number) => {
    if (to < 0 || to >= photos.length) return;
    const next = [...photos];
    const [one] = next.splice(from, 1);
    next.splice(to, 0, one);
    onChange(next);
    setSaid(`Photo moved to position ${to + 1} of ${photos.length}${to === 0 ? ", now the cover" : ""}.`);
  };
  const edit = (index: number, patch: Partial<ListingPhoto>) =>
    onChange(photos.map((one, at) => (at === index ? { ...one, ...patch } : one)));
  async function add(files: FileList | null) {
    if (!files?.length) return;
    const list = [...files].filter((file) => file.type.startsWith("image/")).slice(0, 25);
    setBusy(list.length);
    const added: ListingPhoto[] = [];
    for (const file of list) {
      try {
        const read = await readPhoto(file);
        added.push({ id: `p-${Date.now()}-${added.length}`, caption: "", alt: "", ...read });
      } catch {
        setSaid(`We couldn’t read ${file.name}. Try a JPG or PNG.`);
      }
    }
    setBusy(0);
    onChange([...photos, ...added]);
    setSaid(`${added.length} photo${added.length === 1 ? "" : "s"} added. Describe each one for guests who use a screen reader.`);
  }
  return (
    <div className="photo-manager">
      <div
        className="photo-drop"
        onDragOver={(event) => {
          if (dragging === null) event.preventDefault();
        }}
        onDrop={(event) => {
          if (dragging !== null) return;
          event.preventDefault();
          void add(event.dataTransfer.files);
        }}
      >
        <Icon name="camera" size={22} />
        <p>
          <strong>Drag photos here</strong> or choose them. At least 8, 15 is best: every room, the
          view, the bathroom and the building.
        </p>
        <input ref={picker} type="file" hidden multiple accept="image/*" onChange={(event) => void add(event.target.files)} />
        <div className="photo-drop-actions">
          <Button variant="secondary" disabled={disabled || busy > 0} onClick={() => picker.current?.click()}>
            <Icon name="upload" size={16} />
            {busy ? `Adding ${busy}…` : "Choose photos"}
          </Button>
          {samples && (
            <Button variant="ghost" disabled={disabled} onClick={() => onChange([...photos, ...samples()])}>
              Add sample photos
            </Button>
          )}
        </div>
      </div>
      <p className="sr-only" role="status" aria-live="polite">
        {said}
      </p>
      <p className="photo-count">
        <span className={photos.length >= 8 ? "tone-success" : "tone-warning"}>
          <Icon name={photos.length >= 8 ? "check" : "alert"} size={14} />
          {photos.length} of 8 minimum
        </span>
        {photos.length < 15 && <span>{15 - Math.max(photos.length, 0)} more for the recommended 15</span>}
      </p>
      <ol className="photo-list">
        {photos.map((one, index) => {
          const said = comments.filter(({ field }) => field === `Photo ${index + 1}`);
          return (
            <li
              key={one.id}
              className={`${dragging === index ? "is-dragging" : ""} ${said.length ? "has-comment" : ""}`}
              draggable={!disabled}
              onDragStart={() => setDragging(index)}
              onDragEnd={() => setDragging(null)}
              onDragOver={(event) => {
                if (dragging === null || dragging === index) return;
                event.preventDefault();
              }}
              onDrop={(event) => {
                event.preventDefault();
                if (dragging !== null) move(dragging, index);
                setDragging(null);
              }}
            >
              <div className="photo-thumb">
                <img src={photoSrc(one.src)} alt="" />
                <span className="photo-index">{index === 0 ? "Cover" : index + 1}</span>
                {one.hint && (
                  <span className="photo-hint">
                    <Icon name="alert" size={12} />
                    {one.hint}
                  </span>
                )}
              </div>
              <div className="photo-fields">
                {said.map(({ text }) => (
                  <p key={text} className="inline-note tone-warning">
                    <Icon name="chat" size={14} />
                    {text}
                  </p>
                ))}
                <label>
                  <span>Caption (optional)</span>
                  <input
                    value={one.caption}
                    maxLength={80}
                    disabled={disabled}
                    placeholder="For example: Morning light over the balcony"
                    onChange={(event) => edit(index, { caption: event.target.value })}
                  />
                </label>
                <label>
                  <span>
                    Describe the photo <span className="req">(required)</span>
                  </span>
                  <input
                    value={one.alt}
                    maxLength={140}
                    disabled={disabled}
                    aria-invalid={!one.alt.trim() || undefined}
                    placeholder="What a guest would see: King bed with linen, beside tall windows"
                    onChange={(event) => edit(index, { alt: event.target.value })}
                  />
                </label>
                <div className="photo-tools">
                  <Button variant="ghost" disabled={disabled || index === 0} onClick={() => move(index, index - 1)}>
                    <Icon name="up" size={14} />
                    Move up
                  </Button>
                  <Button variant="ghost" disabled={disabled || index === photos.length - 1} onClick={() => move(index, index + 1)}>
                    <Icon name="down" size={14} />
                    Move down
                  </Button>
                  {index > 0 && (
                    <Button variant="ghost" disabled={disabled} onClick={() => move(index, 0)}>
                      <Icon name="star" size={14} />
                      Set as cover
                    </Button>
                  )}
                  <Button
                    variant="ghost"
                    disabled={disabled}
                    onClick={() => {
                      onChange(photos.filter((_, at) => at !== index));
                      setSaid(`Photo ${index + 1} removed.`);
                    }}
                  >
                    <Icon name="close" size={14} />
                    Remove
                  </Button>
                </div>
              </div>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

/* ───────────── An owner's ID: blurred until someone gives a reason, and every view logged ───────────── */
export function OwnerIdViewer({
  name,
  nationality,
  kind = "Emirates ID",
  side = "Front",
  missing = false,
  onReveal,
}: {
  name: string;
  nationality: string;
  kind?: string;
  side?: string;
  missing?: boolean;
  onReveal: (reason: string) => void;
}) {
  const [reason, setReason] = useState("");
  const [shown, setShown] = useState(false);
  if (missing)
    return (
      <div className="id-missing">
        <Icon name="alert" size={18} />
        <p>
          <strong>{side} of the {kind} is missing.</strong> Ask for it with “Request info”.
        </p>
      </div>
    );
  return (
    <div className="secure-viewer" data-private>
      <div className="secure-image">
        <svg
          viewBox="0 0 400 250"
          role="img"
          aria-label={shown ? `Specimen ${kind} for ${name}, ${side.toLowerCase()}` : `${kind}, ${side.toLowerCase()}, blurred`}
          className={shown ? "" : "is-blurred"}
        >
          <rect width="400" height="250" rx="12" fill="#e4ebe6" />
          <rect width="400" height="44" rx="12" fill="#2f6b4f" />
          <rect x="24" y="64" width="96" height="120" rx="6" fill="#bfcfc5" />
          <circle cx="72" cy="108" r="24" fill="#93ab9c" />
          <path d="M32 184c4-34 76-34 80 0z" fill="#93ab9c" />
          <g fill="#14221a" fontFamily="sans-serif">
            <text x="20" y="28" fontSize="14" fontWeight="700" fill="#fff">
              {kind.toUpperCase()} · {side.toUpperCase()}
            </text>
            <text x="142" y="84" fontSize="11" opacity=".6">Name</text>
            <text x="142" y="102" fontSize="15">{name}</text>
            <text x="142" y="130" fontSize="11" opacity=".6">Nationality</text>
            <text x="142" y="148" fontSize="15">{nationality || "—"}</text>
            <text x="142" y="176" fontSize="11" opacity=".6">Expires</text>
            <text x="142" y="194" fontSize="15">03 2029</text>
            <text x="24" y="226" fontSize="13" fontFamily="monospace">784-••••-•••••••-•</text>
          </g>
          <text x="200" y="150" fontSize="54" fontWeight="700" fill="#b3382c" opacity=".2" textAnchor="middle" transform="rotate(-22 200 125)">
            SPECIMEN
          </text>
        </svg>
      </div>
      {shown ? (
        <div className="viewer-tools">
          <Button variant="secondary" onClick={() => setShown(false)}>
            Hide again
          </Button>
        </div>
      ) : (
        <div className="reveal">
          <Choose
            label="Why do you need to see it?"
            value={reason}
            options={[
              { value: "", label: "Choose a reason" },
              "Checking the application",
              "Owner asked for help",
              "Compliance check",
            ]}
            onChange={setReason}
          />
          <Button
            variant="secondary"
            disabled={!reason}
            onClick={() => {
              setShown(true);
              onReveal(reason);
            }}
          >
            <Icon name="eye" size={16} />
            Reveal
          </Button>
        </div>
      )}
      <p className="viewer-note">
        <Icon name="lock" size={14} />
        Every view is logged with your name and reason.
      </p>
    </div>
  );
}

/** A yes / missing line for review screens. */
export function CheckLine({ ok, warn = false, children }: { ok: boolean; warn?: boolean; children: ReactNode }) {
  const tone = ok ? "success" : warn ? "warning" : "error";
  return (
    <li className={`check-line tone-${tone}`}>
      <Icon name={ok ? "check" : "alert"} size={16} />
      <span>
        <span className="sr-only">{ok ? "Passed: " : warn ? "Check: " : "Missing: "}</span>
        {children}
      </span>
    </li>
  );
}

/** Owners only ever see a guest's first name and initial. */
export const privateGuest = (guest: string) => {
  const parts = guest.split(" ");
  return parts.length > 1 ? `${firstName(guest)} ${parts.at(-1)![0]}.` : guest;
};
