import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type PointerEvent,
} from "react";
import {
  buildingPath,
  count,
  isStay,
  sampleRating,
  stayDates,
  studioNumber,
  studioPath,
} from "./booking";
import {
  Button,
  buildings,
  type BuildingFilter,
  Icon,
  IconButton,
  Kicker,
  LinkButton,
  Photo,
  price,
  studios,
  tonight,
  whatsapp,
  type Studio,
} from "./nest";
import { Link, navigate, previewState, usePath } from "./router";
import { useSite } from "./store";

const residences = buildings.map((name, index) => {
  const list = index ? studios.filter(({ building }) => building === name) : studios;
  return {
    name,
    to: index ? buildingPath(name) : "/stays",
    image: ["sunlit", "sage", "pool"][index],
    total: list.length,
    from: Math.min(...list.map(({ aed }) => aed)),
    // Across both buildings, a mix the client picked. In one building, its first three.
    featured: index
      ? list.slice(0, 3)
      : ["sunlit", "terrace", "pool"].flatMap((id) => list.filter((one) => one.id === id)),
  };
});
const planLinks = [
  ["How self check-in works", "/house-rules#check-in"],
  ["House rules & check-in", "/house-rules"],
  ["A first-timer’s guide to JVC", "/blog/a-first-timers-guide-to-jvc"],
];
const trust = [
  ["shield", "DET licensed operator"],
  ["tag", "Book direct, no platform fees"],
  ["chat", "24/7 WhatsApp concierge"],
] as const;

/** `?state=menu…` opens the menu on load, for the frames in the design spec. */
const preview = () => (previewState()?.startsWith("menu") ? previewState() : null);

function ResidenceRow({
  residence: { name, to, image, total, from },
  active = false,
  onActive,
  onPick,
}: {
  residence: (typeof residences)[number];
  active?: boolean;
  /** Called on focus at once, and on hover once the pointer has settled on the row. */
  onActive?: () => void;
  onPick?: () => void;
}) {
  const { currency } = useSite();
  const settle = useRef(0);
  useEffect(() => () => clearTimeout(settle.current), []);
  return (
    <Link
      to={to}
      className={`residence-row ${active ? "is-active" : ""}`}
      onFocus={onActive}
      onPointerEnter={() => {
        if (onActive) settle.current = window.setTimeout(onActive, 60);
      }}
      onPointerLeave={() => clearTimeout(settle.current)}
      onClick={onPick}
    >
      <Photo name={image} alt="" loading="eager" />
      <span>
        <strong>{name}</strong>
        <small>
          <bdi>
            {count(total, "studio")} · from {price(from, currency)}
          </bdi>
        </small>
      </span>
      <Icon name="arrow" size={18} />
    </Link>
  );
}

function StudioCard({ studio, onPick }: { studio: Studio; onPick?: () => void }) {
  const { currency, saved, toggleSaved } = useSite();
  const isSaved = saved.includes(studio.id);
  return (
    <li className="mini-card">
      <div className="mini-media">
        <Photo name={studio.img} position={studio.position} alt={studio.name} loading="eager" />
      </div>
      <p className="mini-number">
        {studioNumber(studio)} — {studio.building.replace(" Residence", "")}
      </p>
      <Link to={studioPath(studio)} className="mini-title" onClick={onPick}>
        {studio.name}
      </Link>
      <p className="mini-price">
        <span>{price(studio.aed, currency)} / night</span>
        <span>
          <span aria-hidden="true">★ {sampleRating.average}</span>
          <span className="sr-only">Rated {sampleRating.average} out of 5</span>
        </span>
      </p>
      <IconButton
        className={`mini-heart ${isSaved ? "is-saved" : ""}`}
        icon="heart"
        label={`Save ${studio.name}`}
        aria-pressed={isSaved}
        onClick={() => toggleSaved(studio.id)}
      />
    </li>
  );
}

/** "Stays" in the nav: a disclosure button and the full-width panel under it. */
export function StaysMenu({
  datesOpen,
  onDates,
}: {
  /** The date picker sits over the menu, which waits for it to close. */
  datesOpen: boolean;
  onDates: () => void;
}) {
  const { range, saved } = useSite();
  const path = usePath();
  const [open, setOpen] = useState(() => !!preview());
  const [picked, setPicked] = useState<BuildingFilter | null>(() =>
    open && preview() === "menu-stonehenge" ? buildings[1] : null,
  );
  const [navBottom, setNavBottom] = useState(0);
  const trigger = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLElement>(null);
  const timer = useRef(0);
  const byHover = useRef(false);
  const focusFirst = useRef(false);
  const shown = picked ?? buildings[0];
  const live = tonight ?? (preview() === "menu-live" ? { free: 3, from: 320 } : null);

  const close = useCallback((returnFocus = false) => {
    clearTimeout(timer.current);
    // Removing the panel would drop the focus inside it, so hand it back first.
    if (returnFocus || panel.current?.contains(document.activeElement))
      trigger.current?.focus({ preventScroll: true });
    setOpen(false);
    setPicked(null);
  }, []);

  useEffect(() => () => clearTimeout(timer.current), []);
  useLayoutEffect(() => {
    if (!open) return;
    const measure = () =>
      setNavBottom(trigger.current!.closest(".nav-band")!.getBoundingClientRect().bottom);
    measure();
    if (focusFirst.current)
      panel.current?.querySelector<HTMLElement>(".residence-row")?.focus({ preventScroll: true });
    else if (preview() === "menu-focus")
      panel.current
        ?.querySelector<HTMLElement>(".is-shown .mini-title")
        ?.focus({ preventScroll: true });
    focusFirst.current = false;
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, [open]);
  useEffect(() => {
    if (!open || datesOpen) return;
    const from = window.scrollY;
    const onScroll = () => Math.abs(window.scrollY - from) > 4 && close();
    const onKey = (event: globalThis.KeyboardEvent) => {
      if (event.key !== "Escape" || event.defaultPrevented) return;
      event.preventDefault();
      close(true);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    document.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("scroll", onScroll);
      document.removeEventListener("keydown", onKey);
    };
  }, [open, datesOpen, close]);

  function enter(event: PointerEvent) {
    if (event.pointerType !== "mouse") return;
    clearTimeout(timer.current);
    if (open) return;
    timer.current = window.setTimeout(() => {
      byHover.current = true;
      setOpen(true);
    }, 150);
  }
  function leave(event: PointerEvent) {
    if (event.pointerType !== "mouse") return;
    clearTimeout(timer.current);
    if (!open || datesOpen) return;
    timer.current = window.setTimeout(() => {
      // Someone using the keyboard shouldn't lose the panel to a nudged mouse.
      if (!panel.current?.querySelector(":focus-visible")) close();
    }, 300);
  }
  function toggle(byKeyboard: boolean) {
    clearTimeout(timer.current);
    // Hovering opened it a moment ago, so this click means "open", not "close".
    if (open && byHover.current && !byKeyboard) {
      byHover.current = false;
      return;
    }
    byHover.current = false;
    if (open) return close();
    focusFirst.current = byKeyboard;
    setOpen(true);
  }
  /** Up and Down walk the residences. The forward arrow jumps to the studios of the one in focus. */
  function rowKeys(event: KeyboardEvent<HTMLElement>) {
    const rows = [...event.currentTarget.querySelectorAll<HTMLElement>(".residence-row")];
    const index = rows.indexOf(document.activeElement as HTMLElement);
    if (index < 0) return;
    const forward =
      getComputedStyle(event.currentTarget).direction === "rtl" ? "ArrowLeft" : "ArrowRight";
    const target =
      event.key === "ArrowDown"
        ? rows[(index + 1) % rows.length]
        : event.key === "ArrowUp"
          ? rows[(index + rows.length - 1) % rows.length]
          : event.key === forward
            ? panel.current?.querySelector<HTMLElement>(".is-shown .mini-title")
            : null;
    if (!target) return;
    event.preventDefault();
    target.focus();
  }

  const current = path === "/" || path.startsWith("/stays");
  return (
    <div
      className="stays-menu"
      onBlur={(event) => {
        const next = event.relatedTarget;
        if (open && !datesOpen && next && !event.currentTarget.contains(next)) close();
      }}
    >
      <button
        ref={trigger}
        type="button"
        className={`nav-link ${current ? "nav-current" : ""}`}
        aria-expanded={open}
        aria-controls="stays-panel"
        onPointerEnter={enter}
        onPointerLeave={leave}
        // A click made with Enter or Space has no click count.
        onClick={(event) => toggle(event.detail === 0)}
      >
        Stays <Icon name="chevron" size={16} />
      </button>
      {open && (
        <>
          <div
            className="stays-backdrop"
            style={{ top: navBottom }}
            aria-hidden="true"
            onClick={() => close()}
          />
          <section
            ref={panel}
            id="stays-panel"
            className="stays-panel"
            aria-label="Stays"
            style={{ "--nav-bottom": `${navBottom}px` } as CSSProperties}
            onPointerEnter={enter}
            onPointerLeave={leave}
            // After the link's own handler. Closing any earlier removes the link before it can act.
            onClick={(event) => {
              const link = (event.target as Element).closest("a");
              if (link && !event.ctrlKey && !event.metaKey && !event.shiftKey) close(true);
            }}
          >
            <div className="stays-scroll">
              <div className="stays-sheet">
                <div className="shell stays-zones">
                  <div className="stays-zone zone-residences" onKeyDown={rowKeys}>
                    <Kicker index="01">Residences</Kicker>
                    <ul aria-label="Residences">
                      {residences.map((residence) => (
                        <li key={residence.name}>
                          <ResidenceRow
                            residence={residence}
                            active={picked === residence.name}
                            onActive={() => setPicked(residence.name)}
                          />
                        </li>
                      ))}
                    </ul>
                    <div className="zone-links">
                      <Link to="/stays?map=open">
                        <Icon name="pin" size={16} />
                        View all on map
                      </Link>
                      <Link to="/saved">
                        <Icon name="heart" size={16} />
                        Saved studios{saved.length > 0 && ` (${saved.length})`}
                      </Link>
                    </div>
                  </div>
                  <div className="stays-zone zone-featured">
                    {/* All three sets share one place, so swapping them is a true crossfade. */}
                    {residences.map(({ name, to, total, featured }) => (
                      <div
                        key={name}
                        className={`featured-set ${shown === name ? "is-shown" : ""}`}
                        inert={shown !== name}
                      >
                        <div className="featured-head">
                          <Kicker index="02">Featured in {name}</Kicker>
                          <Link to={to}>
                            See all {total}
                            <span className="sr-only"> studios in {name}</span>
                            <Icon name="arrow" size={16} />
                          </Link>
                        </div>
                        <ul className="mini-cards" aria-label={`Featured in ${name}`}>
                          {featured.map((studio) => (
                            <StudioCard key={studio.id} studio={studio} />
                          ))}
                        </ul>
                      </div>
                    ))}
                  </div>
                  <div className="stays-zone zone-plan">
                    <Kicker index="03">Plan your stay</Kicker>
                    <div className="plan-book">
                      <p className="plan-tonight">
                        {live ? (
                          <>
                            <span className="live-dot" aria-hidden="true" />
                            {count(live.free, "studio")} free tonight
                          </>
                        ) : (
                          "Check live availability"
                        )}
                      </p>
                      <button
                        type="button"
                        className="plan-dates"
                        aria-haspopup="dialog"
                        onClick={onDates}
                      >
                        <Icon name="calendar" />
                        {isStay(range) ? stayDates(range) : "Add dates"}
                      </button>
                      <Button
                        className="plan-check"
                        onClick={() => {
                          close(true);
                          navigate("/stays");
                        }}
                      >
                        Check availability
                      </Button>
                    </div>
                    <ul className="plan-links">
                      {planLinks.map(([label, to]) => (
                        <li key={to}>
                          <Link to={to}>
                            {label}
                            <Icon name="arrow" size={16} />
                          </Link>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
                <div className="shell stays-strip">
                  <ul>
                    {trust.map(([icon, label]) => (
                      <li key={label}>
                        <Icon name={icon} size={14} />
                        <bdi>{label}</bdi>
                      </li>
                    ))}
                  </ul>
                  <LinkButton
                    className="strip-concierge"
                    href={whatsapp()}
                    target="_blank"
                    rel="noreferrer"
                  >
                    <Icon name="whatsapp" size={18} />
                    Ask our concierge
                  </LinkButton>
                </div>
              </div>
            </div>
          </section>
        </>
      )}
    </div>
  );
}

/** On phones, "Stays" folds open inside the full-screen menu instead. */
export function StaysAccordion({ onPick }: { onPick: () => void }) {
  const [open, setOpen] = useState(() => !!preview());
  return (
    <div className="stays-accordion">
      <button
        type="button"
        aria-expanded={open}
        aria-controls="stays-accordion-panel"
        onClick={() => setOpen(!open)}
      >
        Stays
        <Icon name="chevron" />
      </button>
      <div id="stays-accordion-panel" role="region" aria-label="Stays" hidden={!open}>
        <ul aria-label="Residences">
          {residences.map((residence) => (
            <li key={residence.name}>
              <ResidenceRow residence={residence} onPick={onPick} />
            </li>
          ))}
        </ul>
        <ul className="mini-cards" aria-label="Featured studios">
          {residences[0].featured.map((studio) => (
            <StudioCard key={studio.id} studio={studio} onPick={onPick} />
          ))}
        </ul>
        <Button
          onClick={() => {
            onPick();
            navigate("/stays");
          }}
        >
          Check availability
        </Button>
      </div>
    </div>
  );
}
