import {
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type FormEvent,
  type KeyboardEvent,
  type ReactNode,
  type RefObject,
} from "react";
import { createPortal } from "react-dom";
import {
  buildings,
  Button,
  currencies,
  Icon,
  IconButton,
  LinkButton,
  symbols,
  whatsapp,
  Wordmark,
  type BuildingFilter,
  type Studio,
} from "./nest";
import {
  addDays,
  count,
  dayKey,
  emptyRange,
  guestSummary,
  isBooked,
  monthName,
  nightsIn,
  shortDate,
  spokenDate,
  startOfMonth,
  stayRules,
  today,
  type DateRange,
  type Guests,
} from "./booking";
import { Link, previewState, usePath } from "./router";
import { StaysAccordion, StaysMenu } from "./staysMenu";
import { useSite } from "./store";

export function Dialog({
  title,
  children,
  onClose,
  className = "",
  topLayer = true,
}: {
  title: string;
  children: ReactNode;
  onClose: () => void;
  className?: string;
  /**
   * False opens it as an ordinary layer over the page instead of a browser modal, so tools
   * outside the app, such as the Figma capture toolbar, stay visible and clickable above it.
   */
  topLayer?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const latestClose = useRef(onClose);
  useEffect(() => {
    latestClose.current = onClose;
  });
  const heading = useRef<HTMLHeadingElement>(null);
  const id = useId();
  useEffect(() => {
    const dialog = ref.current!;
    const trigger = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    // A browser modal blocks the page behind it and closes on Escape. Otherwise do both here.
    const app = topLayer ? null : document.getElementById("root");
    const onEscape = (event: globalThis.KeyboardEvent) => {
      if (event.key === "Escape" && !event.defaultPrevented) latestClose.current();
    };
    if (topLayer) dialog.showModal();
    else {
      dialog.show();
      app?.setAttribute("inert", "");
      document.addEventListener("keydown", onEscape);
    }
    heading.current?.focus();
    return () => {
      document.removeEventListener("keydown", onEscape);
      app?.removeAttribute("inert");
      dialog.close();
      trigger?.focus();
    };
  }, [topLayer]);
  const content = (
    <dialog
      ref={ref}
      className={`dialog ${className}`}
      aria-modal={topLayer ? undefined : true}
      aria-labelledby={id}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="dialog-inner">
        <div className="dialog-heading">
          <h2 ref={heading} id={id} tabIndex={-1}>
            {title}
          </h2>
          <IconButton icon="close" label="Close" onClick={onClose} />
        </div>
        {children}
      </div>
    </dialog>
  );
  return topLayer ? content : createPortal(content, document.body);
}

/** True when an open panel has too little room under its trigger and more above it. */
function useOpensUp(open: boolean, panel: RefObject<HTMLElement | null>) {
  const [up, setUp] = useState(false);
  useLayoutEffect(() => {
    const anchor = panel.current?.parentElement?.getBoundingClientRect();
    if (!open || !anchor) return;
    const below = window.innerHeight - anchor.bottom;
    const stickyHeader = 84;
    setUp(below < panel.current!.offsetHeight + 16 && anchor.top - stickyHeader > below);
  }, [open, panel]);
  return up;
}

type Option = { label: string; meta?: string; onSelect: () => void };
export function Menu({
  options,
  children,
  className = "",
  triggerClass = "",
  label,
}: {
  options: Option[];
  children: ReactNode;
  className?: string;
  triggerClass?: string;
  label?: string;
}) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const items = useRef<Array<HTMLButtonElement | null>>([]);
  const id = useId();
  const focusLast = useRef(false);
  const panel = useRef<HTMLDivElement>(null);
  const up = useOpensUp(open, panel);
  useEffect(() => {
    if (!open) return;
    // The panel may still flip above its trigger, so don't scroll to where it was first drawn.
    items.current[focusLast.current ? options.length - 1 : 0]?.focus({ preventScroll: true });
    focusLast.current = false;
    function outside(event: PointerEvent) {
      if (!box.current?.contains(event.target as Node)) setOpen(false);
    }
    document.addEventListener("pointerdown", outside);
    return () => document.removeEventListener("pointerdown", outside);
  }, [open, options.length]);
  function close(focus: boolean) {
    setOpen(false);
    if (focus) trigger.current?.focus();
  }
  function handleKey(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key === "Escape" && open) {
      event.preventDefault();
      event.stopPropagation();
      close(true);
      return;
    }
    if (event.key === "Tab") {
      if (open) close(true);
      return;
    }
    if (!["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key)) return;
    event.preventDefault();
    if (!open) {
      focusLast.current = event.key === "ArrowUp" || event.key === "End";
      setOpen(true);
      return;
    }
    const index = items.current.indexOf(document.activeElement as HTMLButtonElement);
    const next =
      event.key === "Home"
        ? 0
        : event.key === "End"
          ? options.length - 1
          : (index + (event.key === "ArrowUp" ? -1 : 1) + options.length) % options.length;
    items.current[next]?.focus();
  }
  return (
    <div className={`menu-wrap ${className}`} ref={box} onKeyDown={handleKey}>
      <button
        ref={trigger}
        className={triggerClass}
        type="button"
        aria-haspopup="menu"
        aria-label={label}
        aria-expanded={open}
        aria-controls={open ? id : undefined}
        onClick={() => setOpen(!open)}
      >
        {children}
      </button>
      {open && (
        <div
          ref={panel}
          id={id}
          role="menu"
          aria-label={label || "Choose an option"}
          className={`menu-panel ${up ? "opens-up" : ""}`}
        >
          {options.map((option, index) => (
            <button
              key={option.label}
              type="button"
              role="menuitem"
              tabIndex={-1}
              ref={(el) => {
                items.current[index] = el;
              }}
              onClick={() => {
                close(true);
                option.onSelect();
              }}
            >

              <span>{option.label}</span>
              {option.meta && <span className="menu-meta">{option.meta}</span>}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

const navPages = [
  ["List your property", "/list-your-property"],
  ["Blog", "/blog"],
  ["Owner login", "/owner-login"],
];
export function Header() {
  const { currency, setCurrency, saved, range, setRange } = useSite();
  const [mobile, setMobile] = useState(() => previewState() === "menu-mobile");
  const [datesOpen, setDatesOpen] = useState(false);
  const path = usePath();
  const savedLabel = `Saved studios${saved.length ? ` (${saved.length})` : ""}`;
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const track = () => setScrolled(window.scrollY > 36);
    track();
    window.addEventListener("scroll", track, { passive: true });
    return () => window.removeEventListener("scroll", track);
  }, []);

  const currencyOptions = currencies.map((value) => ({
    label: value,
    meta: symbols[value],
    onSelect: () => setCurrency(value),
  }));
  return (
    <header className="site-header">
      <a href="#main" className="skip-link">
        Skip to main content
      </a>
      <div className="compliance">
        <div className="shell compliance-inner">
          <span>
            <Icon name="shield" size={15} />
            <span className="compliance-desktop">
              DET Licensed Holiday Home Operator · Permit No. 4023647
            </span>
            <span className="compliance-mobile">DET Licensed · Permit 4023647</span>
          </span>
          <span className="compliance-hours">
            <span className="status-dot" />
            Mon–Sun · WhatsApp concierge
          </span>
        </div>
      </div>
      <div className={`nav-band ${scrolled ? "is-scrolled" : ""}`}>
        <nav aria-label="Main" className="shell nav-inner">
          <Wordmark />
          <div className="nav-links">
            <StaysMenu datesOpen={datesOpen} onDates={() => setDatesOpen(true)} />
            {navPages.map(([label, to]) => (
              <Link
                key={to}
                to={to}
                className={`nav-link ${path.startsWith(to) ? "nav-current" : ""}`}
                aria-current={path === to ? "page" : undefined}
              >
                {label}
              </Link>
            ))}
          </div>
          <div className="nav-actions">
            <Link to="/saved" className="icon-btn saved-link" aria-label={savedLabel}>
              <Icon name="heart" />
              {saved.length > 0 && <span aria-hidden="true">{saved.length}</span>}
            </Link>
            <Menu
              options={currencyOptions}
              className="currency-menu"
              triggerClass="currency-trigger"
              label={`Currency: ${currency}`}
            >
              {currency}
              <Icon name="chevron" size={14} />
            </Menu>
            <LinkButton className="btn-md" href={whatsapp()} target="_blank" rel="noreferrer">
              <Icon name="whatsapp" size={18} />
              Chat on WhatsApp
            </LinkButton>
          </div>
          <div className="mobile-actions">
            <a
              href={whatsapp()}
              target="_blank"
              rel="noreferrer"
              aria-label="Chat on WhatsApp"
              className="icon-btn"
            >
              <Icon name="whatsapp" />
            </a>
            <IconButton
              icon={mobile ? "close" : "menu"}
              label={mobile ? "Close menu" : "Open menu"}
              aria-expanded={mobile}
              onClick={() => setMobile(!mobile)}
            />
          </div>
        </nav>
      </div>
      {datesOpen && (
        <DatesDialog
          range={range}
          onClose={() => setDatesOpen(false)}
          onApply={(value) => {
            setRange(value);
            setDatesOpen(false);
          }}
        />
      )}
      {mobile && (
        <Dialog
          title="Explore The Nest"
          className="mobile-menu pattern"
          topLayer={false}
          onClose={() => setMobile(false)}
        >
          <div className="mobile-menu-links">
            <StaysAccordion onPick={() => setMobile(false)} />
            {[...navPages, [savedLabel, "/saved"], ["Help center", "/help"], ["Contact us", "/contact"]].map(([label, to]) => (
              <Link key={to} to={to} onClick={() => setMobile(false)}>
                {label}
                <Icon name="arrow" />
              </Link>
            ))}
          </div>
          <Menu
            options={currencyOptions}
            className="currency-menu"
            triggerClass="currency-trigger"
            label={`Currency: ${currency}`}
          >
            {currency}
            <Icon name="chevron" size={14} />
          </Menu>
          <LinkButton href={whatsapp()} target="_blank" rel="noreferrer">
            <Icon name="whatsapp" />
            Chat on WhatsApp
          </LinkButton>
        </Dialog>
      )}
    </header>
  );
}

const guestRows = [
  { key: "adults", title: "Adults", ages: "Ages 13 or above", one: "adult", min: 1 },
  { key: "children", title: "Children", ages: "Ages 2–12", one: "child", min: 0 },
  { key: "infants", title: "Infants", ages: "Under 2", one: "infant", min: 0 },
] as const;

/**
 * Two months (or a scrolling year) of days. With a studio it also shows nightly prices and
 * booked nights, and won't let a stay run across a night someone else has.
 */
export function RangeCalendar({
  range,
  onChange,
  studio,
  months = 2,
}: {
  range: DateRange;
  onChange: (range: DateRange) => void;
  studio?: Studio;
  months?: 2 | 12;
}) {
  const [now] = useState(today);
  const [month, setMonth] = useState(() => startOfMonth(range.start ?? now));
  const [active, setActive] = useState(() => range.start ?? now);
  const [note, setNote] = useState("");
  const grid = useRef<HTMLDivElement>(null);
  const pending = useRef(false);
  useEffect(() => {
    if (pending.current)
      grid.current?.querySelector<HTMLButtonElement>(`[data-day="${dayKey(active)}"]`)?.focus();
    pending.current = false;
  }, [active, month]);
  const booked = (day: Date) => !!studio && isBooked(studio, day);
  /** While choosing a checkout, the last day may be one that someone else arrives on. */
  function canLeave(day: Date) {
    if (!range.start || range.end || day <= range.start) return false;
    for (let night = range.start; night < day; night = addDays(night, 1))
      if (booked(night)) return false;
    return true;
  }
  function choose(day: Date) {
    setActive(day);
    setNote("");
    if (canLeave(day)) {
      if (nightsIn({ start: range.start, end: day }) < stayRules.minNights)
        setNote(`Choose at least ${count(stayRules.minNights, "night")}.`);
      else onChange({ start: range.start, end: day });
    } else if (booked(day)) setNote(`${shortDate(day)} is already booked. Choose another night.`);
    else onChange({ start: day, end: null });
  }
  function move(day: Date) {
    const next = day < now ? now : day;
    const visible = Array.from(grid.current?.children ?? []).filter(
      (section) => (section as HTMLElement).offsetParent,
    ).length;
    if (next < month || next >= startOfMonth(month, visible)) setMonth(startOfMonth(next));
    pending.current = true;
    setActive(next);
  }
  function moveMonth(delta: number) {
    const next = startOfMonth(month, delta);
    setMonth(next);
    setActive(next < now ? now : next);
  }
  function dayKeys(event: KeyboardEvent<HTMLButtonElement>, day: Date) {
    const forward = getComputedStyle(event.currentTarget).direction === "rtl" ? -1 : 1;
    const weekday = (day.getDay() + 6) % 7;
    const offset: Record<string, number> = {
      ArrowLeft: -forward,
      ArrowRight: forward,
      ArrowUp: -7,
      ArrowDown: 7,
      Home: -weekday,
      End: 6 - weekday,
    };
    if (event.key in offset) {
      event.preventDefault();
      move(addDays(day, offset[event.key]));
    }
    if (event.key === "PageUp" || event.key === "PageDown") {
      event.preventDefault();
      move(startOfMonth(day, event.key === "PageUp" ? -1 : 1));
    }
  }
  const status = !range.start
    ? "Select check-in and check-out"
    : range.end
      ? `${shortDate(range.start)} → ${shortDate(range.end)} · ${count(nightsIn(range), "night")}`
      : `Check-in ${shortDate(range.start)} · Select check-out`;
  return (
    <div className={`range-calendar ${studio ? "has-prices" : ""}`}>
      <div className="calendar-toolbar">
        <IconButton
          icon="left"
          label="Previous month"
          disabled={month <= startOfMonth(now)}
          onClick={() => moveMonth(-1)}
        />
        <div>
          <span className="minimum-chip">{stayRules.minNights}-night minimum</span>
          <p aria-live="polite">{status}</p>
        </div>
        <IconButton icon="right" label="Next month" onClick={() => moveMonth(1)} />
      </div>
      <div className="calendar-grid" ref={grid}>
        {Array.from({ length: months }, (_, index) => {
          const start = startOfMonth(month, index);
          return (
            <section
              key={dayKey(start)}
              className={`calendar-month ${index > 1 ? "mobile-month" : ""}`}
              aria-label={monthName(start)}
            >
              <h3>{monthName(start)}</h3>
              <div className="day-grid">
                {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((day) => (
                  <span key={day} className="weekday">
                    {day}
                  </span>
                ))}
                {Array.from({ length: (start.getDay() + 6) % 7 }, (_, i) => (
                  <span key={`blank${i}`} />
                ))}
                {Array.from({ length: addDays(startOfMonth(start, 1), -1).getDate() }, (_, i) => {
                  const day = addDays(start, i);
                  const key = dayKey(day);
                  const selected = [range.start, range.end].some((d) => d && dayKey(d) === key);
                  const between = range.start && range.end && day > range.start && day < range.end;
                  const past = day < now;
                  const unavailable = !past && booked(day) && !canLeave(day) && !selected;
                  return (
                    <button
                      key={key}
                      type="button"
                      data-day={key}
                      className={`day ${selected ? "selected-day" : ""} ${between ? "range-day" : ""}`}
                      disabled={past}
                      // Not `disabled`, so arrow keys can cross a booked week.
                      aria-disabled={unavailable || undefined}
                      aria-label={`${spokenDate(day)}${
                        studio && !past
                          ? booked(day)
                            ? unavailable
                              ? ", unavailable"
                              : ", check-out only"
                            : `, available, AED ${studio.aed}`
                          : ""
                      }`}
                      aria-pressed={selected}
                      tabIndex={key === dayKey(active) ? 0 : -1}
                      onClick={() => choose(day)}
                      onKeyDown={(e) => dayKeys(e, day)}
                    >
                      {i + 1}
                      {studio && <small>{past || booked(day) ? "–" : studio.aed}</small>}
                    </button>
                  );
                })}
              </div>
            </section>
          );
        })}
      </div>
      <p className="calendar-note" role="status">
        {note}
      </p>
    </div>
  );
}

export function DatesDialog({
  range,
  studio,
  onApply,
  onClose,
}: {
  range: DateRange;
  studio?: Studio;
  onApply: (range: DateRange) => void;
  onClose: () => void;
}) {
  const [draft, setDraft] = useState(range);
  return (
    <Dialog title="Choose your stay dates" onClose={onClose} className="date-dialog">
      <RangeCalendar range={draft} onChange={setDraft} studio={studio} months={12} />
      <div className="calendar-footer">
        <p>Prices in AED · Tourism Dirham AED 10/night added at checkout</p>
        <Button variant="secondary" className="btn-md" onClick={() => setDraft(emptyRange)}>
          Clear dates
        </Button>
        <Button
          className="btn-md"
          disabled={!!draft.start && !draft.end}
          onClick={() => onApply(draft)}
        >
          Apply
        </Button>
      </div>
    </Dialog>
  );
}

/** Steppers for each age group, plus the pets switch. */
export function GuestRows({
  guests,
  setGuests,
}: {
  guests: Guests;
  setGuests: (guests: Guests) => void;
}) {
  return (
    <>
      {guestRows.map(({ key, title, ages, one, min }) => {
        const value = guests[key];
        const full =
          key === "infants" ? value >= 2 : guests.adults + guests.children >= stayRules.sleeps;
        // aria-disabled rather than disabled, so focus stays put when a limit is reached.
        return (
          <div className="guest-row" key={key}>
            <p>
              <strong>{title}</strong>
              <span>{ages}</span>
            </p>
            <div className="stepper">
              <IconButton
                icon="minus"
                label={`Remove one ${one}`}
                aria-disabled={value <= min}
                onClick={() => value > min && setGuests({ ...guests, [key]: value - 1 })}
              />
              <output aria-live="polite" aria-label={title}>
                {value}
              </output>
              <IconButton
                icon="plus"
                label={`Add one ${one}`}
                aria-disabled={full}
                onClick={() => !full && setGuests({ ...guests, [key]: value + 1 })}
              />
            </div>
          </div>
        );
      })}
      <div className="guest-row">
        <p>
          <strong>Pets</strong>
          <span>Are you bringing a pet?</span>
        </p>
        <button
          type="button"
          role="switch"
          className="switch"
          aria-checked={guests.pets}
          aria-label="Bringing a pet"
          onClick={() => setGuests({ ...guests, pets: !guests.pets })}
        />
      </div>
      <p className="guest-note">
        Studios sleep {stayRules.sleeps}, not counting infants. Our team will confirm pets with you.
      </p>
    </>
  );
}

export function SearchBar({
  building,
  setBuilding,
  range,
  setRange,
  guests,
  setGuests,
  onSearch,
  datesOpen,
  setDatesOpen,
  compact = false,
  fixed = false,
}: {
  building: BuildingFilter;
  setBuilding: (v: BuildingFilter) => void;
  range: DateRange;
  setRange: (v: DateRange) => void;
  guests: Guests;
  setGuests: (v: Guests) => void;
  onSearch: () => void;
  datesOpen: boolean;
  setDatesOpen: (v: boolean) => void;
  /** The slimmer bar used above the list of studios. */
  compact?: boolean;
  /** On a building's own page the location can't be changed. */
  fixed?: boolean;
}) {
  const [guestOpen, setGuestOpen] = useState(false);
  const [dateField, setDateField] = useState("Check in");
  const nights = nightsIn(range);
  const guestBox = useRef<HTMLDivElement>(null);
  const guestTrigger = useRef<HTMLButtonElement>(null);
  const guestPanel = useRef<HTMLDivElement>(null);
  const guestsUp = useOpensUp(guestOpen, guestPanel);
  useEffect(() => {
    if (!guestOpen) return;
    guestPanel.current?.focus({ preventScroll: true });
    function outside(e: PointerEvent) {
      if (!guestBox.current?.contains(e.target as Node)) setGuestOpen(false);
    }
    document.addEventListener("pointerdown", outside);
    return () => document.removeEventListener("pointerdown", outside);
  }, [guestOpen]);
  return (
    <div className="search-wrap">
      <form
        className={`search-bar ${compact ? "search-compact" : ""}`}
        aria-label="Search for a studio"
        onSubmit={(e) => {
          e.preventDefault();
          setGuestOpen(false);
          onSearch();
        }}
      >
        {fixed ? (
          <div className="search-segment">
            <div className="search-field">
              <span className="field-label">Location</span>
              <span className="field-value">{building}</span>
            </div>
          </div>
        ) : (
          <Menu
            className="search-segment"
            options={buildings.map((value) => ({
              label: value,
              onSelect: () => setBuilding(value),
            }))}
            triggerClass="search-field"
          >
            <span className="field-label">Location</span>
            <span className="field-value">{building}</span>
          </Menu>
        )}
        {(["Check in", "Check out"] as const).map((label) => {
          const date = label === "Check in" ? range.start : range.end;
          return (
            <div className="search-segment" key={label}>
              <button
                type="button"
                className="search-field"
                aria-haspopup="dialog"
                aria-expanded={datesOpen && dateField === label}
                onClick={() => {
                  setDateField(label);
                  setDatesOpen(true);
                }}
              >
                <span className="field-label">{label}</span>
                <span className={`field-value ${date ? "" : "placeholder"}`}>
                  {date ? shortDate(date) : "Add date"}
                  {label === "Check out" && nights > 0 && (
                    <span className="field-nights"> · {count(nights, "night")}</span>
                  )}
                </span>
              </button>
            </div>
          );
        })}
        <div
          className="search-segment search-guests"
          ref={guestBox}
          onKeyDown={(e) => {
            if (e.key === "Escape" && guestOpen) {
              e.stopPropagation();
              setGuestOpen(false);
              guestTrigger.current?.focus();
            }
          }}
          onBlur={(e) => {
            if (e.relatedTarget && !e.currentTarget.contains(e.relatedTarget)) setGuestOpen(false);
          }}
        >
          <button
            ref={guestTrigger}
            type="button"
            className="search-field"
            aria-controls={guestOpen ? "guest-panel" : undefined}
            aria-expanded={guestOpen}
            onClick={() => setGuestOpen(!guestOpen)}
          >
            <span className="field-label">Guests</span>
            <span className="field-value">{guestSummary(guests)}</span>
          </button>
          {guestOpen && (
            <div
              className={`menu-panel guest-panel ${guestsUp ? "opens-up" : ""}`}
              id="guest-panel"
              role="group"
              aria-label="Guests"
              ref={guestPanel}
              tabIndex={-1}
            >
              <GuestRows guests={guests} setGuests={setGuests} />
            </div>
          )}
          <Button className="search-submit" type="submit">
            <Icon name="search" />
            <span>{compact && !fixed ? "Update" : "Search"}</span>
          </Button>
        </div>
      </form>
      {datesOpen && (
        <DatesDialog
          range={range}
          onClose={() => setDatesOpen(false)}
          onApply={(value) => {
            setRange(value);
            setDatesOpen(false);
          }}
        />
      )}
    </div>
  );
}

export function openInNewTab(url: string) {
  const link = document.createElement("a");
  link.href = url;
  link.target = "_blank";
  link.rel = "noreferrer";
  link.click();
}
export function OwnerSent({
  name,
  url,
  onDone,
}: {
  name: string;
  url: string;
  onDone: () => void;
}) {
  return (
    <div className="owner-success" role="status">
      <span className="step-icon">
        <Icon name="check" />
      </span>
      <p>
        Thanks, {name}. Your details are ready in WhatsApp. Send the message there so our team can
        prepare your estimate.
      </p>
      {url && (
        <LinkButton href={url} target="_blank" rel="noreferrer">
          <Icon name="whatsapp" />
          Open WhatsApp
        </LinkButton>
      )}
      <Button onClick={onDone}>Done</Button>
    </div>
  );
}

export function OwnerForm({
  onClose,
  previewState,
}: {
  onClose: () => void;
  previewState?: "error" | "loading" | "success";
}) {
  const [sent, setSent] = useState(previewState === "success" ? "Sam" : "");
  const [handoff, setHandoff] = useState("");
  const [error, setError] = useState(previewState === "error");
  const [loading, setLoading] = useState(previewState === "loading");
  const phone = useRef<HTMLInputElement>(null);
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const raw = String(form.get("phone")).trim(),
      number = raw.replace(/[\s().-]/g, "");
    if (!/^\+[1-9]\d{7,14}$/.test(number)) {
      setError(true);
      phone.current?.focus();
      return;
    }
    const name = String(form.get("name")).trim();
    if (!name) return;
    setLoading(true);
    const url = whatsapp(
      `Hello The Nest, I’d like a free income estimate.\nName: ${name}\nWhatsApp: ${number}\nBuilding or area: ${form.get("building")}\nUnit type: ${form.get("unit")}\nFurnishing: ${form.get("furnishing")}`,
    );
    openInNewTab(url);
    setHandoff(url);
    setSent(name);
    setLoading(false);
  }
  return (
    <Dialog
      title={sent ? "Continue in WhatsApp" : "Get your free income estimate"}
      onClose={onClose}
      className="owner-dialog"
    >
      {sent ? (
        <OwnerSent name={sent} url={handoff} onDone={onClose} />
      ) : (
        <>
          <p className="dialog-intro">
            Tell us a little about your home. We’ll reply on WhatsApp within one working day.
          </p>
          <form className="owner-form" onSubmit={submit}>
            {[
              [
                "building",
                "Building or area",
                ["Stonehenge II", "Vitality Residence", "Other JVC building", "Other Dubai area"],
              ],
              ["unit", "Unit type", ["Studio", "1 BR", "2 BR", "3 BR+"]],
              ["furnishing", "Furnishing", ["Furnished", "Partly furnished", "Unfurnished"]],
            ].map(([name, label, choices]) => (
              <label key={String(name)}>
                {label} <span>(required)</span>
                <select name={String(name)} defaultValue="" required>
                  <option value="" disabled>
                    Select an option
                  </option>
                  {(choices as string[]).map((choice) => (
                    <option key={choice}>{choice}</option>
                  ))}
                </select>
              </label>
            ))}
            <label>
              Your name <span>(required)</span>
              <input name="name" autoComplete="name" required />
            </label>
            <label>
              WhatsApp number <span>(required)</span>
              <input
                ref={phone}
                name="phone"
                type="tel"
                autoComplete="tel"
                defaultValue="+971 "
                required
                aria-invalid={error}
                aria-describedby={error ? "phone-error" : undefined}
                onChange={() => setError(false)}
              />
            </label>
            {error && (
              <p id="phone-error" role="alert" className="form-error">
                Enter a WhatsApp number with country code, e.g. +971 50 123 4567.
              </p>
            )}
            <Button type="submit" disabled={loading}>
              {loading ? "Opening WhatsApp…" : "Send my details"}
            </Button>
            <p className="form-privacy">
              We only use your details to prepare your estimate. This form opens WhatsApp; it
              doesn’t store your information on this site.
            </p>
          </form>
        </>
      )}
    </Dialog>
  );
}
