import {
  useEffect,
  useId,
  useRef,
  useState,
  type ComponentProps,
  type ReactNode,
  type Ref,
} from "react";
import {
  cancellationLine,
  count,
  fees,
  guestDetail,
  hold,
  longStay,
  nightsIn,
  quote,
  sampleRating,
  stayDates,
  stayRules,
  studioPath,
  type Guests,
  type Stay,
} from "./booking";
import { Dialog, Header } from "./controls";
import {
  Button,
  exactPrice,
  Icon,
  LinkButton,
  Photo,
  price,
  whatsapp,
  Wordmark,
  type IconName,
  type Studio,
} from "./nest";
import { Link, navigate } from "./router";
import { CompactFooter, Footer, PreviewStrip } from "./site";
import { useSite } from "./store";

/** Header, main and footer for pages with the full navigation. */
export function BrowsePage({
  className = "",
  newsletter = true,
  children,
}: {
  className?: string;
  /** Off for pages that already end with their own newsletter block. */
  newsletter?: boolean;
  children: ReactNode;
}) {
  return (
    <>
      <PreviewStrip />
      <Header />
      <main id="main" tabIndex={-1} className={`journey ${className}`}>
        {children}
      </main>
      <Footer newsletter={newsletter} />
    </>
  );
}

/** A quieter frame with no navigation, for paying and for uploading ID. */
export function FocusedPage({
  centre,
  aside,
  onLeave,
  className = "",
  children,
}: {
  centre?: ReactNode;
  aside?: ReactNode;
  onLeave?: () => void;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div className="focused-page">
      <a href="#main" className="skip-link">
        Skip to main content
      </a>
      <PreviewStrip />
      <header className="focused-header">
        <div className="shell">
          <Wordmark
            onClick={(event) => {
              if (!onLeave) return;
              event.preventDefault();
              onLeave();
            }}
          />
          {centre}
          <div className="focused-aside">
            {aside}
            <LinkButton
              className="btn-md"
              href={whatsapp("Hello The Nest, I need help with my booking.")}
              target="_blank"
              rel="noreferrer"
            >
              <Icon name="whatsapp" size={18} />
              <span>Need help?</span>
            </LinkButton>
          </div>
        </div>
      </header>
      <main id="main" tabIndex={-1} className={`journey ${className}`}>
        {children}
      </main>
      <CompactFooter />
    </div>
  );
}

export function TrustRow() {
  const items: [IconName, string][] = [
    ["shield", "DET licensed · Permit 4023647"],
    ["lock", "Secure payment"],
    ["whatsapp", "24/7 WhatsApp help"],
  ];
  return (
    <ul className="trust-row">
      {items.map(([icon, label]) => (
        <li key={label}>
          <Icon name={icon} size={16} />
          {label}
        </li>
      ))}
    </ul>
  );
}

export function PolicyBox({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="policy-box">
      <strong>{title}</strong>
      <p>{children}</p>
    </div>
  );
}

/** Coloured box for news about a booking. Errors interrupt screen readers, the rest wait. */
export function Notice({
  tone,
  title,
  children,
  action,
  ref,
}: {
  tone: "info" | "warning" | "error" | "success";
  title: string;
  children?: ReactNode;
  action?: ReactNode;
  ref?: Ref<HTMLDivElement>;
}) {
  const icons = { info: "info", warning: "clock", error: "alert", success: "check" } as const;
  return (
    <div
      ref={ref}
      tabIndex={-1}
      className={`notice tone-${tone}`}
      role={tone === "error" ? "alert" : "status"}
    >
      <Icon name={icons[tone]} />
      <div>
        <strong>{title}</strong>
        {children && <div>{children}</div>}
      </div>
      {action}
    </div>
  );
}

const statuses = {
  confirmed: { label: "Confirmed", tone: "success", icon: "check" },
  awaiting: { label: "Awaiting ID", tone: "warning", icon: "clock" },
  received: { label: "ID received", tone: "info", icon: "check" },
  cancelled: { label: "Cancelled", tone: "error", icon: "close" },
} as const;
export type Status = keyof typeof statuses;
export function StatusBadge({ status }: { status: Status }) {
  const { label, tone, icon } = statuses[status];
  return (
    <span className={`status-badge tone-${tone}`}>
      <Icon name={icon} size={14} />
      {label}
    </span>
  );
}

export function InfoTip({ about, children }: { about: string; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const id = useId();
  return (
    <span
      className="info-tip"
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
    >
      <button
        type="button"
        aria-label={`About ${about}`}
        aria-describedby={open ? id : undefined}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        onClick={() => setOpen(true)}
        onKeyDown={(event) => {
          if (event.key !== "Escape" || !open) return;
          event.stopPropagation();
          setOpen(false);
        }}
      >
        <Icon name="info" size={16} />
      </button>
      {open && (
        <span role="tooltip" id={id}>
          {children}
        </span>
      )}
    </span>
  );
}

export function PriceBreakdown({
  studio,
  nights,
  extras = [],
}: {
  studio: Studio;
  nights: number;
  extras?: string[];
}) {
  const { currency } = useSite();
  const { rows, total } = quote(studio, nights, extras, currency);
  return (
    <div className="price-breakdown">
      <dl>
        {rows.map(({ label, amount, help }) => (
          <div key={label}>
            <dt>
              {label}
              <InfoTip about={label}>{help}</InfoTip>
            </dt>
            <dd>{exactPrice(amount, currency)}</dd>
          </div>
        ))}
        <div className="price-total">
          <dt>Total</dt>
          <dd>{exactPrice(total, currency)}</dd>
        </div>
      </dl>
      {currency !== "AED" && (
        <p>Charged in AED ({price(total, "AED")}). Your bank converts at its own rate.</p>
      )}
      <p>
        Refundable security deposit (hold, not charged):{" "}
        <span>{exactPrice(fees.deposit, currency)}</span>
      </p>
    </div>
  );
}

export function RatingLine() {
  return (
    <span className="rating-line">
      <Icon name="star" size={14} />
      {sampleRating.average} <span>({sampleRating.count})</span>
      <span className="sr-only"> out of 5, from {sampleRating.count} reviews</span>
    </span>
  );
}

/* Checkout summary */
type SummaryProps = {
  studio: Studio;
  stay: Stay;
  guests: Guests;
  extras: string[];
  onEdit: () => void;
};
function SummaryBody({ studio, stay, guests, extras, onEdit }: SummaryProps) {
  const { currency } = useSite();
  const edit = (what: string) => (
    <button type="button" className="edit-link" onClick={onEdit}>
      Edit<span className="sr-only"> {what}</span>
    </button>
  );
  return (
    <>
      <div className="summary-studio">
        <Photo name={studio.img} position={studio.position} alt="" />
        <div>
          <p className="property-number">{studio.building}</p>
          <strong>{studio.name}</strong>
          <RatingLine />
        </div>
      </div>
      <dl className="summary-rows">
        <div>
          <dt>Dates</dt>
          <dd>
            {longStay(stay)} · {count(nightsIn(stay), "night")}
          </dd>
          {edit("dates")}
        </div>
        <div>
          <dt>Guests</dt>
          <dd>{guestDetail(guests)}</dd>
          {edit("guests")}
        </div>
        <div>
          <dt>Check-in</dt>
          <dd>From {stayRules.checkInFrom} · self check-in via WhatsApp</dd>
        </div>
      </dl>
      <PriceBreakdown studio={studio} nights={nightsIn(stay)} extras={extras} />
      <div className="deposit-note">
        <strong>Security deposit: {price(fees.deposit, currency)} hold.</strong> We place a
        temporary hold on your card at check-in and release it within {fees.depositReleaseDays} days
        after checkout if there’s no damage.
      </div>
      <p className="free-cancel">
        <Icon name="check" size={16} />
        {cancellationLine(stay.start)}
      </p>
      <TrustRow />
    </>
  );
}
export function StaySummary(props: SummaryProps) {
  return (
    <aside className="stay-summary" aria-label="Your stay">
      <SummaryBody {...props} />
    </aside>
  );
}
/** The same card folded into a bar, for small screens. */
export function StaySummaryBar(props: SummaryProps) {
  const { currency } = useSite();
  const { total } = quote(props.studio, nightsIn(props.stay), props.extras);
  return (
    <details className="summary-bar">
      <summary>
        <span>
          <span>{props.studio.name}</span>
          <span>
            {stayDates(props.stay)} · <strong>{price(total, currency)}</strong>
          </span>
        </span>
        <Icon name="chevron" size={18} />
      </summary>
      <div>
        <SummaryBody {...props} />
      </div>
    </details>
  );
}

/* Hold timer */
export function useSecondsLeft(until: number) {
  const read = () => Math.max(0, Math.ceil((until - Date.now()) / 1000));
  const [left, setLeft] = useState(read);
  useEffect(() => {
    setLeft(read());
    const timer = setInterval(() => setLeft(read()), 1000);
    return () => clearInterval(timer);
    // `read` only depends on `until`.
  }, [until]);
  return left;
}
export function HoldChip({ left, onExtend }: { left: number; onExtend: () => void }) {
  const low = left <= hold.warnSeconds;
  return (
    <div className={`hold-chip ${low ? "is-low" : ""}`}>
      <Icon name="clock" size={16} />
      <span>
        Dates held for{" "}
        <strong>
          {Math.floor(left / 60)}:{String(left % 60).padStart(2, "0")}
        </strong>
      </span>
      {low && (
        <>
          <span>Need more time?</span>
          <button type="button" onClick={onExtend}>
            Extend {hold.extendMinutes} min
          </button>
        </>
      )}
      {/* Announced once, when the warning appears, rather than every second. */}
      <span className="sr-only" role="status">
        {low && left > 0 ? "Your dates are held for 2 more minutes. You can extend the hold." : ""}
      </span>
    </div>
  );
}

/* Form fields */
type FieldProps = {
  id: string;
  label: string;
  required?: boolean;
  hint?: ReactNode;
  error?: string;
  className?: string;
  children: (props: {
    id: string;
    required?: boolean;
    "aria-invalid"?: boolean;
    "aria-describedby"?: string;
  }) => ReactNode;
};
/** Visible label, optional hint and an error, all linked to the control inside. */
export function Field({ id, label, required, hint, error, className = "", children }: FieldProps) {
  const described = [error && `${id}-error`, hint && `${id}-hint`].filter(Boolean).join(" ");
  return (
    <div className={`field ${className}`}>
      <label htmlFor={id}>
        {label} {required && <span>(required)</span>}
      </label>
      {children({
        id,
        required,
        "aria-invalid": error ? true : undefined,
        "aria-describedby": described || undefined,
      })}
      {error && (
        <p className="field-error" id={`${id}-error`}>
          <Icon name="alert" size={16} />
          {error}
        </p>
      )}
      {hint && (
        <p className="field-hint" id={`${id}-hint`}>
          {hint}
        </p>
      )}
    </div>
  );
}
export function TextField({
  id,
  label,
  required,
  hint,
  error,
  className,
  onValue,
  ...input
}: Omit<FieldProps, "children"> &
  Omit<ComponentProps<"input">, "id"> & { onValue: (value: string) => void }) {
  return (
    <Field {...{ id, label, required, hint, error, className }}>
      {(props) => <input {...input} {...props} onChange={(e) => onValue(e.target.value)} />}
    </Field>
  );
}
export function SelectField({
  id,
  label,
  required,
  hint,
  error,
  className,
  onValue,
  placeholder,
  options,
  value,
}: Omit<FieldProps, "children"> & {
  value: string;
  onValue: (value: string) => void;
  placeholder: string;
  options: string[];
}) {
  return (
    <Field {...{ id, label, required, hint, error, className }}>
      {(props) => (
        <select {...props} value={value} onChange={(e) => onValue(e.target.value)}>
          <option value="" disabled={required}>
            {placeholder}
          </option>
          {options.map((option) => (
            <option key={option}>{option}</option>
          ))}
        </select>
      )}
    </Field>
  );
}

export type Errors = Record<string, string>;
/** Lists every problem as a link to its field, and takes focus when it appears. */
export function ErrorSummary({ errors, attempt }: { errors: Errors; attempt: number }) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (attempt) box.current?.focus();
  }, [attempt]);
  const entries = Object.entries(errors);
  if (!entries.length) return null;
  return (
    <Notice
      ref={box}
      tone="error"
      title={`Please fix ${entries.length === 1 ? "this" : `these ${entries.length} things`}`}
    >
      <ul>
        {entries.map(([id, message]) => (
          <li key={id}>
            <a
              href={`#${id}`}
              onClick={(event) => {
                event.preventDefault();
                document.getElementById(id)?.focus();
              }}
            >
              {message}
            </a>
          </li>
        ))}
      </ul>
    </Notice>
  );
}

/** Closes on Escape, on a click outside, or when keyboard focus moves away. */
export function Popover({
  label,
  onClose,
  className = "",
  children,
}: {
  label: string;
  onClose: () => void;
  className?: string;
  children: ReactNode;
}) {
  const box = useRef<HTMLDivElement>(null);
  const close = useRef(onClose);
  close.current = onClose;
  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    box.current?.focus({ preventScroll: true });
    box.current?.scrollIntoView({ block: "nearest" });
    const outside = (event: PointerEvent) => {
      const target = event.target as Node;
      if (!box.current?.contains(target) && !opener?.contains(target)) close.current();
    };
    document.addEventListener("pointerdown", outside);
    return () => {
      document.removeEventListener("pointerdown", outside);
      if (box.current?.contains(document.activeElement)) opener?.focus();
    };
  }, []);
  return (
    <div
      ref={box}
      tabIndex={-1}
      role="dialog"
      aria-label={label}
      className={`popover ${className}`}
      onKeyDown={(event) => {
        if (event.key !== "Escape") return;
        event.stopPropagation();
        onClose();
      }}
      onBlur={(event) => {
        if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) onClose();
      }}
    >
      {children}
    </div>
  );
}

/* Map */
const buildingSpots: Record<string, [number, number]> = {
  "Stonehenge II": [-88, -92],
  "Vitality Residence": [92, 96],
};
/** A drawn map of JVC's ring roads. Swap for a live map once there is a provider and key. */
export function StudioMap({
  studios = [],
  building,
  active = "",
  onActive,
  selected = "",
  onSelect,
  nightsStay,
}: {
  studios?: Studio[];
  /** Shows one gold pin for a building instead of price pins. */
  building?: string;
  active?: string;
  onActive?: (id: string) => void;
  selected?: string;
  onSelect?: (id: string) => void;
  nightsStay?: ReactNode;
}) {
  const { currency } = useSite();
  const centre = building ? buildingSpots[building] : [0, 0];
  const seen: Record<string, number> = {};
  return (
    <div className="studio-map">
      <svg
        aria-hidden="true"
        width="1600"
        height="1600"
        viewBox="-800 -800 1600 1600"
        style={{ transform: `translate(calc(-50% - ${centre[0]}px), calc(-50% - ${centre[1]}px))` }}
      >
        <path
          className="map-water"
          d="M-800 420q220-90 330 60t-120 320H-800zM430-800q-40 150 90 190t280-30v-160z"
        />
        <circle className="map-green" r="86" />
        <path
          className="map-green"
          d="M-330-250l110-60 40 70-100 70zM250 190l90-30 50 90-90 50zM-260 240l90 20-20 80-90-30z"
        />
        <g className="map-road">
          <path className="map-highway" d="M-800-560 800-460M-620 800-540-800M620 800 700-800" />
          <circle r="170" />
          <circle r="290" />
          <circle r="420" />
          <path d="M0-420V-86M0 86v334M-420 0h334M86 0h334M-297-297l236 236M61 61l236 236M297-297 61-61M-61 61l-236 236" />
          <path d="m-420-60-200-90M420 80l230 60M60-420l50-90M-70 420l-60 260" />
        </g>
      </svg>
      {building ? (
        <p className="map-building">
          <Icon name="pin" size={22} />
          <span>
            <strong>{building}</strong>
            Jumeirah Village Circle
          </span>
        </p>
      ) : (
        Object.entries(buildingSpots).map(([name, [x, y]]) => (
          <span
            key={name}
            className="map-label"
            style={{ left: `calc(50% + ${x}px)`, top: `calc(50% + ${y}px)` }}
          >
            {name}
          </span>
        ))
      )}
      {studios.map((studio) => {
        const index = (seen[studio.building] = (seen[studio.building] ?? -1) + 1);
        const [x, y] = buildingSpots[studio.building];
        const left = x + (index % 2 ? 46 : -46);
        const top = y + (index < 2 ? -34 : 34);
        const on = active === studio.id || selected === studio.id;
        return (
          <button
            key={studio.id}
            type="button"
            className={`map-pin ${on ? "is-active" : ""}`}
            style={{ left: `calc(50% + ${left}px)`, top: `calc(50% + ${top}px)` }}
            aria-label={`${studio.name}, ${price(studio.aed, currency)} a night`}
            aria-pressed={selected === studio.id}
            onMouseEnter={() => onActive?.(studio.id)}
            onMouseLeave={() => onActive?.("")}
            onClick={() => onSelect?.(selected === studio.id ? "" : studio.id)}
          >
            {price(studio.aed, currency)}
          </button>
        );
      })}
      {nightsStay}
      <small>Illustrative map</small>
    </div>
  );
}
export function MapCard({ studio, children }: { studio: Studio; children?: ReactNode }) {
  const { currency } = useSite();
  return (
    <article className="map-card">
      <Photo name={studio.img} position={studio.position} alt="" />
      <div>
        <strong>{studio.name}</strong>
        <p>{children ?? `${price(studio.aed, currency)} / night`}</p>
        <Link to={studioPath(studio)}>
          View<span className="sr-only"> {studio.name}</span>
        </Link>
      </div>
    </article>
  );
}

/** Asks before leaving checkout, with the time left on the hold. */
export function LeaveDialog({ left, onStay }: { left: number; onStay: () => void }) {
  return (
    <Dialog title="Leave checkout?" onClose={onStay}>
      <p className="dialog-intro">
        Your dates are held for{" "}
        {left < 90 ? "about a minute" : `${Math.round(left / 60)} more minutes`}. What you’ve filled
        in stays in this tab.
      </p>
      <div className="dialog-actions">
        <Button variant="secondary" onClick={() => navigate("/")}>
          Leave checkout
        </Button>
        <Button onClick={onStay}>Keep booking</Button>
      </div>
    </Dialog>
  );
}
