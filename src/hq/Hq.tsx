import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { Dialog, Menu } from "../controls";
import { Button, Icon, IconButton, type IconName } from "../nest";
import { Link, navigate, previewState } from "../router";
import { Bookings, BookingDrawer, NewBooking } from "./Bookings";
import { CalendarScreen } from "./CalendarScreen";
import { Compliance, Guests } from "./Compliance";
import { fullDay, owners, roles, TODAY, unitById, units, type Role } from "./data";
import { Leads, Reviews, Website } from "./Growth";
import { Inbox } from "./Inbox";
import { MobileApp } from "./MobileApp";
import { Owners, Payments } from "./Money";
import { Operations } from "./Operations";
import { OwnerPortal } from "./OwnerPortal";
import { Channels, Properties, Rates } from "./Portfolio";
import { Reports } from "./Reports";
import { Settings } from "./Settings";
import { SignIn } from "./SignIn";
import { alertsFor, canOpen, HqProvider, useHq } from "./store";
import { Today } from "./Today";
import { Avatar } from "./ui";
import "./hq.css";

type Screen = { path: string; label: string; icon: IconName; view: (rest: string[]) => ReactNode };
const groups: [string, Screen[]][] = [
  [
    "Overview",
    [
      { path: "", label: "Dashboard", icon: "home", view: () => <Today /> },
      { path: "calendar", label: "Calendar", icon: "calendar", view: () => <CalendarScreen /> },
      {
        path: "bookings",
        label: "Bookings",
        icon: "list",
        view: ([id]) => (id === "new" ? <NewBooking /> : <Bookings />),
      },
      { path: "inbox", label: "Inbox", icon: "inbox", view: () => <Inbox /> },
    ],
  ],
  [
    "Guests & compliance",
    [
      { path: "guests", label: "Guests", icon: "users", view: () => <Guests /> },
      {
        path: "compliance",
        label: "Compliance (DET)",
        icon: "shield",
        view: ([tab]) => <Compliance key={tab} start={tab} />,
      },
      { path: "reviews", label: "Reviews", icon: "star", view: () => <Reviews /> },
    ],
  ],
  [
    "Portfolio",
    [
      {
        path: "properties",
        label: "Properties",
        icon: "building",
        view: ([id]) => <Properties key={id} id={id} />,
      },
      { path: "rates", label: "Rates & availability", icon: "tag", view: () => <Rates /> },
      { path: "channels", label: "Channel manager", icon: "link", view: () => <Channels /> },
    ],
  ],
  [
    "Money",
    [
      { path: "payments", label: "Payments", icon: "wallet", view: () => <Payments /> },
      {
        path: "owners",
        label: "Owners & payouts",
        icon: "key",
        view: ([id]) => <Owners key={id} id={id} />,
      },
      { path: "reports", label: "Reports", icon: "chart", view: () => <Reports /> },
    ],
  ],
  [
    "Growth",
    [
      {
        path: "leads",
        label: "Leads",
        icon: "sparkle",
        view: ([id]) => <Leads key={id} id={id} />,
      },
      {
        path: "website",
        label: "Website",
        icon: "globe",
        view: ([tab]) => <Website key={tab} start={tab} />,
      },
    ],
  ],
  [
    "Operations",
    [
      {
        path: "operations",
        label: "Housekeeping",
        icon: "broom",
        view: () => <Operations />,
      },
    ],
  ],
];
const extra: Screen[] = [
  { path: "settings", label: "Settings", icon: "gear", view: () => <Settings /> },
];
export const screens = [...groups.flatMap(([, list]) => list), ...extra];

function Sidebar({
  current,
  small,
  setSmall,
}: {
  current: string;
  small: boolean;
  setSmall: (small: boolean) => void;
}) {
  const hq = useHq();
  const { role, threads, bookings } = hq;
  const counts: Record<string, number> = {
    inbox: threads.filter(({ unread }) => unread).length,
    compliance: bookings.filter(({ id, state }) => id === "uploaded" && state === "active").length,
  };
  const item = ({ path, label, icon }: Screen) => (
    <li key={path}>
      <Link
        to={`/hq${path && `/${path}`}`}
        aria-current={current === path ? "page" : undefined}
        title={small ? label : undefined}
      >
        <Icon name={icon} />
        <span>{label}</span>
        {counts[path] > 0 && (
          <span className="count">
            {counts[path]}
            <span className="sr-only"> waiting</span>
          </span>
        )}
      </Link>
    </li>
  );
  return (
    <nav className={`hq-sidebar ${small ? "is-small" : ""}`} aria-label="Nest HQ">
      <div className="hq-brand">
        <svg aria-hidden="true" viewBox="0 0 40 40" fill="none" width="28" height="28">
          <path d="m20 2 18 18-18 18L2 20 20 2Z" />
          <path d="m9 22 11-11 11 11m-19 4 8-8 8 8m-11 3 3-3 3 3" />
        </svg>
        <span>
          THE NEST <b>HQ</b>
        </span>
        <IconButton
          icon={small ? "right" : "left"}
          label={small ? "Widen the menu" : "Narrow the menu"}
          onClick={() => setSmall(!small)}
        />
      </div>
      <div className="hq-nav">
        {groups.map(([name, list]) => {
          const allowed = list.filter(({ path }) => canOpen(role, path));
          return (
            allowed.length > 0 && (
              <div key={name}>
                <p>{name}</p>
                <ul>{allowed.map(item)}</ul>
              </div>
            )
          );
        })}
      </div>
      {canOpen(role, "settings") && <ul className="hq-nav-end">{extra.map(item)}</ul>}
    </nav>
  );
}

/** ⌘K. Finds bookings, guests, units, owners and pages, limited to what the role may open. */
function Palette({ onClose }: { onClose: () => void }) {
  const { bookings, setOpen, role } = useHq();
  const [term, setTerm] = useState("");
  const [at, setAt] = useState(0);
  const wanted = term.trim().toLowerCase();
  const has = (...words: string[]) => words.join(" ").toLowerCase().includes(wanted);
  const can = (path: string) => canOpen(role, path);
  const found: { group: string; label: string; detail: string; run: () => void }[] = [
    ...(can("bookings") && wanted
      ? bookings
          .filter(
            (one) => one.channel !== "blocked" && has(one.ref, one.guest, unitById(one.unit).code),
          )
          .sort((a, b) => Math.abs(a.start) - Math.abs(b.start))
          .slice(0, 5)
          .map((one) => ({
            group: "Bookings",
            label: one.guest,
            detail: `${one.ref} · ${unitById(one.unit).code} · ${fullDay(one.start)}`,
            run: () => setOpen({ ref: one.ref }),
          }))
      : []),
    ...(can("properties") && wanted
      ? units
          .filter((unit) => has(unit.code, unit.name, unit.building))
          .slice(0, 4)
          .map((unit) => ({
            group: "Units",
            label: unit.code,
            detail: `${unit.name}, ${unit.building}`,
            run: () => navigate(`/hq/properties/${unit.id}`),
          }))
      : []),
    ...(can("owners") && wanted
      ? owners
          .filter((owner) => has(owner.name))
          .map((owner) => ({
            group: "Owners",
            label: owner.name,
            detail: owner.units.map((id) => unitById(id).code).join(", "),
            run: () => navigate(`/hq/owners/${owner.id}`),
          }))
      : []),
    ...screens
      .filter((screen) => can(screen.path) && has(screen.label))
      .slice(0, wanted ? 4 : 8)
      .map((screen) => ({
        group: "Pages",
        label: screen.label,
        detail: "",
        run: () => navigate(`/hq${screen.path && `/${screen.path}`}`),
      })),
  ];
  const go = (index: number) => {
    onClose();
    found[index]?.run();
  };
  function keys(event: KeyboardEvent) {
    if (event.key === "ArrowDown") setAt(Math.min(found.length - 1, at + 1));
    else if (event.key === "ArrowUp") setAt(Math.max(0, at - 1));
    else if (event.key === "Enter") go(at);
    else return;
    event.preventDefault();
  }
  return (
    <Dialog title="Search" className="palette" onClose={onClose}>
      <label className="sr-only" htmlFor="palette-search">
        Search bookings, guests, units, owners and pages
      </label>
      <input
        id="palette-search"
        autoFocus
        autoComplete="off"
        role="combobox"
        aria-expanded="true"
        aria-controls="palette-results"
        aria-activedescendant={found[at] ? `palette-${at}` : undefined}
        placeholder="Search bookings, guests, units…"
        value={term}
        onKeyDown={keys}
        onChange={(event) => {
          setTerm(event.target.value);
          setAt(0);
        }}
      />
      <div id="palette-results" role="listbox" aria-label="Results">
        {found.map(({ group, label, detail }, index) => (
          <div key={group + label + detail}>
            {found[index - 1]?.group !== group && <p aria-hidden="true">{group}</p>}
            <button
              type="button"
              role="option"
              tabIndex={-1}
              id={`palette-${index}`}
              aria-selected={index === at}
              onMouseEnter={() => setAt(index)}
              onClick={() => go(index)}
            >
              {label}
              <span>{detail}</span>
            </button>
          </div>
        ))}
        {!found.length && <p>Nothing found for “{term.trim()}”.</p>}
      </div>
      <p className="palette-keys" aria-hidden="true">
        <kbd>↑</kbd> <kbd>↓</kbd> move <kbd>↵</kbd> open <kbd>esc</kbd> close
      </p>
    </Dialog>
  );
}

function TopBar({ title, onSearch }: { title: string; onSearch: () => void }) {
  const hq = useHq();
  const { role, setRole, me, density, setDensity, theme, setTheme } = hq;
  const alerts = role === "owner" ? [] : alertsFor(hq);
  const [bell, setBell] = useState(false);
  const can = (path: string) => canOpen(role, path);
  return (
    <header className="hq-top">
      <div>
        <h1>{title}</h1>
        <p>
          {role === "owner" ? "Your homes" : "JVC portfolio"} · {fullDay(TODAY)}
          <span className="sample-flag">Sample data</span>
        </p>
      </div>
      {role !== "owner" && (
        <>
          <button type="button" className="hq-search" onClick={onSearch}>
            <Icon name="search" size={16} />
            Search bookings, guests, units…
            <kbd>⌘K</kbd>
          </button>
          <div className="bell">
            <IconButton
              icon="bell"
              label={`Notifications, ${alerts.length} open`}
              aria-expanded={bell}
              onClick={() => setBell(!bell)}
            />
            {alerts.length > 0 && <span aria-hidden="true">{alerts.length}</span>}
            {bell && (
              <div
                className="bell-panel"
                onKeyDown={(event) => event.key === "Escape" && setBell(false)}
              >
                <AlertList onAct={() => setBell(false)} />
              </div>
            )}
          </div>
          {(can("bookings") || can("operations") || can("leads")) && (
            <Menu
              label="Create new"
              triggerClass="btn btn-dark"
              options={[
                ...(can("bookings") && role !== "finance"
                  ? [
                      { label: "Booking", onSelect: () => navigate("/hq/bookings/new") },
                      {
                        label: "Block dates",
                        onSelect: () => navigate("/hq/bookings/new?type=blocked"),
                      },
                    ]
                  : []),
                ...(can("operations")
                  ? [{ label: "Task", onSelect: () => navigate("/hq/operations?new=1") }]
                  : []),
                ...(can("leads")
                  ? [{ label: "Owner lead", onSelect: () => navigate("/hq/leads") }]
                  : []),
              ]}
            >
              <Icon name="plus" size={16} />
              New
            </Menu>
          )}
        </>
      )}
      <Menu
        label={`Account: ${me}, ${roles[role].label}`}
        className="user-menu"
        triggerClass="user-button"
        options={[
          ...(Object.keys(roles) as Role[]).map((key) => ({
            label: `View as ${roles[key].label.toLowerCase()}`,
            meta: key === role ? "✓" : "",
            onSelect: () => {
              setRole(key);
              navigate("/hq");
            },
          })),
          {
            label: density === "compact" ? "Comfortable rows" : "Compact rows",
            onSelect: () => setDensity(density === "compact" ? "comfortable" : "compact"),
          },
          {
            label: theme === "dark" ? "Light theme" : "Dark theme",
            onSelect: () => setTheme(theme === "dark" ? "light" : "dark"),
          },
          { label: "Mobile app preview", onSelect: () => navigate("/hq/app") },
          { label: "Sign out", onSelect: () => navigate("/hq/sign-in") },
        ]}
      >
        <Avatar name={me} />
        <span>
          <strong>{me}</strong>
          {roles[role].label}
        </span>
        <Icon name="chevron" size={14} />
      </Menu>
    </header>
  );
}

export function AlertList({ onAct, limit = 99 }: { onAct?: () => void; limit?: number }) {
  const hq = useHq();
  const { setOpen, retrySync } = hq;
  const alerts = alertsFor(hq);
  const icons = { error: "alert", warning: "clock", info: "info" } as const;
  if (!alerts.length) return <p className="hq-empty">All clear. Nothing needs you right now.</p>;
  return (
    <ul className="alert-list">
      {alerts.slice(0, limit).map(({ id, tone, text, action, to, ref, tab, sync }) => (
        <li key={id} className={`tone-${tone}`}>
          <Icon name={icons[tone]} size={18} />
          <p>
            <span className="sr-only">{tone === "error" ? "Urgent: " : ""}</span>
            {text}
          </p>
          <button
            type="button"
            className="hq-link"
            onClick={() => {
              if (sync) retrySync(sync);
              else if (ref) setOpen({ ref, tab });
              else if (to) navigate(to);
              onAct?.();
            }}
          >
            {action}
            <span className="sr-only">: {text}</span>
          </button>
        </li>
      ))}
    </ul>
  );
}

function HqToast() {
  const { toast, showToast } = useHq();
  const [held, setHeld] = useState(false);
  useEffect(() => {
    if (!toast || held) return;
    const timer = setTimeout(() => showToast(null), 6000);
    return () => clearTimeout(timer);
  }, [toast, held]);
  return (
    // A popover sits in the browser's top layer, so a toast still shows over an open drawer.
    <div
      className="toast-region"
      role="status"
      popover="manual"
      ref={(region) => {
        if (!region) return;
        if (region.matches(":popover-open")) region.hidePopover();
        if (toast) region.showPopover();
      }}
    >
      {toast && (
        <div
          className="toast"
          onMouseEnter={() => setHeld(true)}
          onMouseLeave={() => setHeld(false)}
          onFocus={() => setHeld(true)}
          onBlur={() => setHeld(false)}
        >
          {toast.message}
          {toast.action && (
            <button
              type="button"
              onClick={() => {
                toast.action?.run();
                setHeld(false);
                showToast(null);
              }}
            >
              {toast.action.label}
            </button>
          )}
        </div>
      )}
    </div>
  );
}

const useNarrow = () => {
  const query = "(max-width: 760px)";
  const [narrow, setNarrow] = useState(() => window.matchMedia(query).matches);
  useEffect(() => {
    const media = window.matchMedia(query);
    const update = () => setNarrow(media.matches);
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);
  return narrow;
};

function Frame({ path }: { path: string }) {
  const { role, density, theme, open } = useHq();
  const [first = "", ...rest] = path.split("/").slice(2);
  const [small, setSmall] = useState(() => window.matchMedia("(max-width: 1200px)").matches);
  const [searching, setSearching] = useState(previewState() === "search");
  const narrow = useNarrow();
  const main = useRef<HTMLElement>(null);
  const screen = screens.find((one) => one.path === first);
  useEffect(() => {
    const keys = (event: globalThis.KeyboardEvent) => {
      if (event.key.toLowerCase() !== "k" || !(event.metaKey || event.ctrlKey)) return;
      event.preventDefault();
      setSearching(true);
    };
    window.addEventListener("keydown", keys);
    return () => window.removeEventListener("keydown", keys);
  }, []);
  useEffect(() => {
    main.current?.scrollTo(0, 0);
  }, [path]);
  const wrap = (children: ReactNode, name = "") => (
    <div className={`hq ${name}`} data-theme={theme} data-density={density}>
      {children}
      <HqToast />
    </div>
  );
  if (first === "sign-in") return wrap(<SignIn />);
  if (first === "app") return wrap(<MobileApp framed={!narrow} />);
  if (narrow && role !== "owner") return wrap(<MobileApp />);
  if (role === "owner")
    return wrap(
      <OwnerPortal
        tab={first}
        topBar={(title: string) => <TopBar title={title} onSearch={() => {}} />}
      />,
      "hq-shell",
    );
  const allowed = screen && canOpen(role, first);
  return wrap(
    <>
      <a href="#main" className="skip-link">
        Skip to main content
      </a>
      <Sidebar current={first} small={small} setSmall={setSmall} />
      <div className="hq-page">
        <TopBar title={allowed ? screen.label : "Not found"} onSearch={() => setSearching(true)} />
        <main id="main" tabIndex={-1} ref={main}>
          {allowed ? (
            screen.view(rest)
          ) : (
            <div className="hq-empty">
              <p>This page doesn’t exist, or your role can’t open it.</p>
              <Button variant="dark" onClick={() => navigate("/hq")}>
                Back to the dashboard
              </Button>
            </div>
          )}
        </main>
      </div>
      {open && <BookingDrawer key={open.ref} />}
      {searching && <Palette onClose={() => setSearching(false)} />}
    </>,
    "hq-shell",
  );
}

export default function Hq({ path }: { path: string }) {
  return (
    <HqProvider>
      <Frame path={path} />
    </HqProvider>
  );
}
