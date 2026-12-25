import { useEffect, useRef, useState, type FocusEvent, type KeyboardEvent, type ReactNode } from "react";
import { Dialog, Menu } from "../controls";
import { Button, Icon, IconButton, type IconName } from "../nest";
import { Link, navigate, previewState } from "../router";
import { BookingDrawer, BookingPage, Bookings, NewBooking } from "./Bookings";
import { CalendarScreen } from "./CalendarScreen";
import { Compliance, Guests } from "./Compliance";
import { fullDay, roles, TODAY, unitById, units, type Role } from "./data";
import { Leads, Reviews, Website } from "./Growth";
import { Inbox } from "./Inbox";
import { MobileApp } from "./MobileApp";
import { Owners, Payments } from "./Money";
import { AllProperties, ListingReview, OwnersScreen } from "./OwnerAdmin";
import { accountById, isPendingApp, listingById, toReview } from "./flow";
import { Operations } from "./Operations";
import { Channels, Properties, Rates } from "./Portfolio";
import { Reports } from "./Reports";
import { Settings, settingsLabel } from "./Settings";
import { SignIn } from "./SignIn";
import { alertsFor, canOpen, HqProvider, useHq } from "./store";
import { Today } from "./Today";
import { Avatar } from "./ui";
import "./hq.css";
import "./hq2026.css";
import "./hq-responsive.css";
import "./flow.css";

type Screen = {
  path: string;
  label: string;
  icon: IconName;
  view: (rest: string[]) => ReactNode;
  /** Pages that are a full-height workspace draw their own header. */
  bare?: boolean;
};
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
        view: ([id]) =>
          id === "new" ? <NewBooking /> : id ? <BookingPage key={id} id={id} /> : <Bookings />,
      },
      { path: "inbox", label: "Inbox", icon: "inbox", view: () => <Inbox />, bare: true },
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
        path: "owners",
        label: "Owners",
        icon: "users",
        view: (rest) => <OwnersScreen key={rest.join("/")} rest={rest} />,
      },
      {
        path: "properties",
        label: "Properties",
        icon: "building",
        view: ([id, sub]) =>
          id === "l" && sub ? (
            <ListingReview key={sub} id={sub} />
          ) : id ? (
            <Properties key={id} id={id} />
          ) : (
            <AllProperties />
          ),
      },
      { path: "rates", label: "Rates & availability", icon: "tag", view: () => <Rates /> },
      { path: "channels", label: "Channel manager", icon: "link", view: () => <Channels /> },
    ],
  ],
  [
    "Money",
    [
      { path: "payments", label: "Payments", icon: "wallet", view: () => <Payments /> },
      { path: "payouts", label: "Payouts", icon: "key", view: () => <Owners /> },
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
  { path: "settings", label: "Settings", icon: "gear", view: ([section]) => <Settings section={section} /> },
];
export const screens = [...groups.flatMap(([, list]) => list), ...extra];

/**
 * Four ways to show the same navigation, picked by the width of the window:
 * wide ≥ 1280 sidebar · rail 900–1279 icons that widen on hover · drawer 600–899 behind a menu
 * button · phone < 600 a tab bar along the bottom with "More" for everything else.
 */
export type Layout = "wide" | "rail" | "drawer" | "phone";
const layoutQueries: [Layout, string][] = [
  ["phone", "(max-width: 599px)"],
  ["drawer", "(max-width: 899px)"],
  ["rail", "(max-width: 1279px)"],
];
const currentLayout = (): Layout =>
  layoutQueries.find(([, query]) => window.matchMedia(query).matches)?.[0] ?? "wide";
export function useLayout() {
  const [layout, setLayout] = useState(currentLayout);
  useEffect(() => {
    const lists = layoutQueries.map(([, query]) => window.matchMedia(query));
    const update = () => setLayout(currentLayout());
    lists.forEach((list) => list.addEventListener("change", update));
    return () => lists.forEach((list) => list.removeEventListener("change", update));
  }, []);
  return layout;
}
/** Touch sizes: the tablet and phone layouts. */
export const isTouch = (layout: Layout) => layout === "drawer" || layout === "phone";

/** The waiting counts shown on the menu, the rail and the phone tab bar. */
function useNavCounts() {
  const hq = useHq();
  const active = hq.bookings.filter(({ state }) => state === "active");
  const counts: Record<string, number> = {
    inbox: hq.threads.filter(({ unread }) => unread).length,
    compliance: active.filter(({ id }) => id === "uploaded").length,
    operations: hq.tasks.filter(({ due, status }) => due === 0 && status !== "Ready" && status !== "Done" && status !== "Inspected").length,
    owners: hq.flow.accounts.filter(isPendingApp).length,
    properties: toReview(hq.flow).length,
  };
  /** Red only when something can't wait, such as an ID missing for someone arriving today. */
  const urgent: Record<string, boolean> = {
    compliance: active.some(({ id, start }) => id === "missing" && start === 0),
  };
  return { counts, urgent };
}

function Sidebar({
  current,
  small,
  setSmall,
  onHelp,
  mode = "wide",
  onClose,
  onPeek,
}: {
  current: string;
  small: boolean;
  setSmall: (small: boolean) => void;
  onHelp: () => void;
  /** "rail" overlays the page while it peeks; "drawer" sits inside the menu sheet. */
  mode?: "wide" | "rail" | "drawer";
  onClose?: () => void;
  onPeek?: (peek: boolean) => void;
}) {
  const hq = useHq();
  const { role } = hq;
  const { counts, urgent } = useNavCounts();
  const nav = useRef<HTMLElement>(null);
  const groupFor = (path: string) =>
    groups.find(([name, list]) => name !== "Overview" && list.some((one) => one.path === path))?.[0];
  const [expanded, setExpanded] = useState<Record<string, boolean>>(() => {
    const initial = groupFor(current);
    return initial ? { [initial]: true } : {};
  });
  useEffect(() => {
    const match = groupFor(current);
    if (match) setExpanded((prev) => (prev[match] ? prev : { ...prev, [match]: true }));
  }, [current]);
  const toggleGroup = (name: string) =>
    setExpanded((prev) => ({ ...prev, [name]: !prev[name] }));
  const item = ({ path, label, icon }: Screen) => (
    <li key={path}>
      <Link
        to={`/hq${path && `/${path}`}`}
        aria-current={current === path ? "page" : undefined}
        title={small ? label : undefined}
      >
        <Icon name={icon} size={18} />
        <span>{label}</span>
        {counts[path] > 0 && (
          <span className={`count ${urgent[path] ? "is-urgent" : ""}`}>
            {counts[path]}
            <span className="sr-only"> waiting{urgent[path] ? ", urgent" : ""}</span>
          </span>
        )}
      </Link>
    </li>
  );
  // The rail widens over the page while the pointer or keyboard focus is in it.
  const peekProps =
    mode === "rail"
      ? {
          onMouseEnter: () => onPeek?.(true),
          onMouseLeave: () => {
            if (!nav.current?.contains(document.activeElement)) onPeek?.(false);
          },
          onFocus: () => onPeek?.(true),
          onBlur: (event: FocusEvent) => {
            if (!nav.current?.contains(event.relatedTarget as Node)) onPeek?.(false);
          },
          onKeyDown: (event: KeyboardEvent) => {
            if (event.key !== "Escape" || small) return;
            onPeek?.(false);
            (document.activeElement as HTMLElement | null)?.blur();
          },
        }
      : {};
  return (
    <nav
      ref={nav}
      className={`hq-sidebar ${small ? "is-small" : ""} is-${mode} ${mode === "rail" && !small ? "is-peek" : ""}`}
      aria-label="Nest HQ"
      {...peekProps}
    >
      <div className="hq-brand">
        <svg aria-hidden="true" viewBox="0 0 40 40" fill="none" width="24" height="24">
          <path d="m20 2 18 18-18 18L2 20 20 2Z" />
          <path d="m9 22 11-11 11 11m-19 4 8-8 8 8m-11 3 3-3 3 3" />
        </svg>
        <span>
          THE NEST <b>HQ</b>
        </span>
        {mode === "wide" && (
          <IconButton
            icon={small ? "right" : "left"}
            label={small ? "Widen the menu" : "Narrow the menu"}
            onClick={() => setSmall(!small)}
          />
        )}
        {mode === "drawer" && <IconButton icon="close" label="Close the menu" onClick={onClose} />}
      </div>
      {role !== "owner" && (
        <Menu
          className="workspace"
          triggerClass="workspace-button"
          label="Workspace: JVC portfolio"
          options={[
            { label: "JVC portfolio", meta: "✓ 8 units", onSelect: () => {} },
            {
              label: "Add a building…",
              meta: "Soon",
              onSelect: () => hq.showToast({ message: "More buildings can be added once the client confirms them." }),
            },
          ]}
        >
          <span className="workspace-mark" aria-hidden="true">
            JV
          </span>
          <span>JVC portfolio</span>
          <Icon name="chevron" size={14} />
        </Menu>
      )}
      <div className="hq-nav">
        {groups.map(([name, list]) => {
          const allowed = list.filter(({ path }) => canOpen(role, path));
          if (allowed.length === 0) return null;
          if (name === "Overview") {
            return (
              <div key={name} className="hq-nav-pinned">
                <ul>{allowed.map(item)}</ul>
              </div>
            );
          }
          const open = small || !!expanded[name];
          const groupId = `hq-nav-group-${name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`;
          return (
            <div key={name} className={`hq-nav-section ${open ? "" : "is-collapsed"}`}>
              <button
                type="button"
                className="hq-nav-group"
                aria-expanded={open}
                aria-controls={groupId}
                onClick={() => toggleGroup(name)}
              >
                <span>{name}</span>
                <Icon name="chevron" size={14} />
              </button>
              <ul id={groupId} hidden={!open}>
                {allowed.map(item)}
              </ul>
            </div>
          );
        })}
      </div>
      <div className="hq-nav-end">
        <ul>
          <li>
            <button type="button" onClick={onHelp} title={small ? "Help & shortcuts" : undefined}>
              <Icon name="info" size={18} />
              <span>Help & shortcuts</span>
            </button>
          </li>
          {canOpen(role, "settings") && extra.map(item)}
        </ul>
        <AccountMenu card />
      </div>
    </nav>
  );
}

/** Role switching, density, theme and sign out. The same menu sits on the sidebar card and the top bar. */
function AccountMenu({ card = false }: { card?: boolean }) {
  const { role, setRole, me, density, setDensity, theme, setTheme } = useHq();
  // Touch sizes keep their roomy rows, so the density choice only shows with a mouse-sized layout.
  const touch = isTouch(useLayout());
  return (
    <Menu
      label={`Account: ${me}, ${roles[role].label}`}
      className={card ? "user-menu is-card" : "user-menu"}
      triggerClass={card ? "user-card" : "user-avatar"}
      options={[
        ...(Object.keys(roles) as Role[]).map((key) => ({
          label: `View as ${roles[key].label.toLowerCase()}`,
          meta: key === role ? "✓" : "",
          onSelect: () => {
            if (key === "owner") {
              navigate("/owner?as=o2");
              return;
            }
            setRole(key);
            navigate("/hq");
          },
        })),
        ...(touch
          ? []
          : [
              {
                label: density === "compact" ? "Comfortable rows" : "Compact rows",
                onSelect: () => setDensity(density === "compact" ? "comfortable" : "compact"),
              },
            ]),
        {
          label: theme === "dark" ? "Light theme" : "Dark theme",
          onSelect: () => setTheme(theme === "dark" ? "light" : "dark"),
        },
        { label: "Mobile app preview", onSelect: () => navigate("/hq/app") },
        { label: "Sign out", onSelect: () => navigate("/hq/sign-in") },
      ]}
    >
      <Avatar name={me} size={32} />
      {card && (
        <>
          <span>
            <strong>{me}</strong>
            {roles[role].label}
          </span>
          <Icon name="dots" size={16} />
        </>
      )}
    </Menu>
  );
}

function Shortcuts({ onClose }: { onClose: () => void }) {
  const rows: [string, string][] = [
    ["⌘ K", "Search or jump to a booking, guest, unit or page"],
    ["C", "Create: booking, block, task or owner lead"],
    ["↑ ↓", "Move between items while the side panel is open"],
    ["⌘ Enter", "Open the side panel’s item as a full page"],
    ["Esc", "Close the side panel, a menu or a dialog"],
  ];
  return (
    <Dialog title="Help & shortcuts" className="shortcuts" onClose={onClose}>
      <dl className="shortcut-list">
        {rows.map(([keys, what]) => (
          <div key={keys}>
            <dt>
              {keys.split(" ").map((key) => (
                <kbd key={key}>{key}</kbd>
              ))}
            </dt>
            <dd>{what}</dd>
          </div>
        ))}
      </dl>
      <p className="card-note">
        Every drag on the calendar has a menu alternative, and each status can be changed from its pill
        with the keyboard.
      </p>
    </Dialog>
  );
}

/** ⌘K. Finds bookings, guests, units, owners and pages, limited to what the role may open. */
function Palette({ onClose }: { onClose: () => void }) {
  const { bookings, setOpen, role, flow } = useHq();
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
      ? flow.accounts
          .filter((owner) => owner.submitted && has(owner.name))
          .slice(0, 5)
          .map((owner) => ({
            group: "Owners",
            label: owner.name,
            detail: `${owner.status} · ${flow.listings.filter(({ ownerId }) => ownerId === owner.id).length} listings`,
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

function TopBar({
  crumbs,
  onSearch,
  owner = false,
  layout = "wide",
  onMenu,
}: {
  crumbs: { label: string; to?: string }[];
  onSearch: () => void;
  owner?: boolean;
  layout?: Layout;
  /** Opens the menu drawer on tablets. */
  onMenu?: () => void;
}) {
  const hq = useHq();
  const { role } = hq;
  const touch = isTouch(layout);
  const title = crumbs.at(-1)?.label ?? "";
  // A detail page on a phone gets a back arrow to its list instead of the logo.
  const back = layout === "phone" && crumbs.length > 1 ? crumbs[0] : null;
  const alerts = owner ? [] : alertsFor(hq);
  const [bell, setBell] = useState(false);
  const can = (path: string) => canOpen(role, path);
  const create = useRef<HTMLDivElement>(null);
  useEffect(() => {
    // C opens the create menu. ⌘N belongs to the browser, so it can't be used here.
    const keys = (event: globalThis.KeyboardEvent) => {
      if (event.key !== "c" || event.metaKey || event.ctrlKey || event.altKey) return;
      const target = event.target as HTMLElement;
      if (target.closest("input, textarea, select, [contenteditable]") || document.querySelector("dialog[open]"))
        return;
      event.preventDefault();
      create.current?.querySelector("button")?.click();
    };
    window.addEventListener("keydown", keys);
    return () => window.removeEventListener("keydown", keys);
  }, []);
  const options = [
    ...(can("bookings") && role !== "finance"
      ? [
          { label: "Booking", meta: "B", onSelect: () => navigate("/hq/bookings/new") },
          { label: "Block dates", onSelect: () => navigate("/hq/bookings/new?type=blocked") },
        ]
      : []),
    ...(can("operations")
      ? [{ label: "Task", onSelect: () => navigate("/hq/operations?new=1") }]
      : []),
    ...(can("leads") ? [{ label: "Owner lead", onSelect: () => navigate("/hq/leads") }] : []),
    ...(can("website") ? [{ label: "Article", onSelect: () => navigate("/hq/website") }] : []),
  ];
  return (
    <header className={`hq-top is-${layout}`}>
      {touch ? (
        <div className="hq-top-start">
          {back ? (
            <Link to={back.to ?? "/hq"} className="icon-btn top-back" aria-label={`Back to ${back.label}`}>
              <Icon name="left" />
            </Link>
          ) : layout === "drawer" && onMenu ? (
            <IconButton icon="menu" label="Open the menu" className="top-menu" onClick={onMenu} />
          ) : (
            <svg className="top-mark" aria-hidden="true" viewBox="0 0 40 40" fill="none" width="24" height="24">
              <path d="m20 2 18 18-18 18L2 20 20 2Z" />
              <path d="m9 22 11-11 11 11m-19 4 8-8 8 8m-11 3 3-3 3 3" />
            </svg>
          )}
          <p className="top-title" aria-current="page">
            {title}
          </p>
        </div>
      ) : (
        <ol className="crumbs" aria-label="You are here">
          {crumbs.map(({ label, to }, index) => (
            <li key={label}>
              {to && index < crumbs.length - 1 ? (
                <Link to={to}>{label}</Link>
              ) : (
                <span aria-current={index === crumbs.length - 1 ? "page" : undefined}>{label}</span>
              )}
            </li>
          ))}
        </ol>
      )}
      {!owner &&
        (touch ? null : (
          <button type="button" className="hq-search" onClick={onSearch}>
            <Icon name="search" size={16} />
            Search or jump to…
            <kbd>⌘K</kbd>
          </button>
        ))}
      <div className="hq-top-end">
        {layout !== "phone" && <span className="sample-flag">Sample data</span>}
        {!owner && touch && <IconButton icon="search" label="Search" onClick={onSearch} />}
        {!owner && (
          <>
            <div className="bell">
              <IconButton
                icon="bell"
                label={`Notifications, ${alerts.length} open`}
                aria-expanded={bell}
                onClick={() => setBell(!bell)}
              />
              {alerts.length > 0 && <span aria-hidden="true" />}
              {bell && (
                <div
                  className="bell-panel"
                  onKeyDown={(event) => event.key === "Escape" && setBell(false)}
                >
                  <AlertList onAct={() => setBell(false)} />
                </div>
              )}
            </div>
            {options.length > 0 && (
              <div ref={create}>
                <Menu label="Create (C)" triggerClass="icon-btn create-btn" className="create-menu" options={options}>
                  <Icon name="plus" size={18} />
                </Menu>
              </div>
            )}
          </>
        )}
        {/* On a phone staff reach the account menu from "More"; owners have no "More", so it stays here. */}
        {(layout !== "phone" || owner) && <AccountMenu />}
      </div>
    </header>
  );
}

/** The phone's tab bar. Four places the role uses most, then "More" for the rest of the menu. */
function TabBar({ current, onMore, moreOpen }: { current: string; onMore: () => void; moreOpen: boolean }) {
  const { role } = useHq();
  const { counts, urgent } = useNavCounts();
  const order =
    role === "ops"
      ? ["", "operations", "calendar", "properties"]
      : ["", "calendar", "inbox", "operations", "bookings", "payments", "leads", "reviews", "website", "properties"];
  const names: Record<string, string> = { "": "Today", operations: "Tasks" };
  const tabs = order
    .filter((path) => canOpen(role, path))
    .slice(0, 4)
    .map((path) => screens.find((one) => one.path === path)!);
  const onTab = tabs.some(({ path }) => path === current);
  return (
    <nav className="hq-tabbar" aria-label="Main">
      <ul>
        {tabs.map(({ path, label, icon }) => (
          <li key={path}>
            <Link to={`/hq${path && `/${path}`}`} aria-current={!moreOpen && current === path ? "page" : undefined}>
              <span className="tab-icon">
                <Icon name={icon} size={22} />
                {counts[path] > 0 && (
                  <span className={`count ${urgent[path] ? "is-urgent" : ""}`}>
                    {counts[path]}
                    <span className="sr-only"> waiting</span>
                  </span>
                )}
              </span>
              {names[path] ?? label}
            </Link>
          </li>
        ))}
        <li>
          <button
            type="button"
            aria-expanded={moreOpen}
            aria-current={moreOpen || !onTab ? "page" : undefined}
            onClick={onMore}
          >
            <span className="tab-icon">
              <Icon name="dots" size={22} />
            </span>
            More
          </button>
        </li>
      </ul>
    </nav>
  );
}

/** The whole menu in a sheet: from the menu button on tablets and from "More" on phones. */
export function NavDrawer({ onClose, children, phone }: { onClose: () => void; children: ReactNode; phone: boolean }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current!;
    const opener = document.activeElement as HTMLElement | null;
    dialog.showModal();
    return () => {
      dialog.close();
      if (opener?.isConnected) opener.focus({ preventScroll: true });
    };
  }, []);
  return (
    <dialog
      ref={ref}
      className={`nav-drawer ${phone ? "is-phone" : ""}`}
      aria-label="Menu"
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      {children}
    </dialog>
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

export function HqToast() {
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

function Frame({ path }: { path: string }) {
  const { role, density, theme, open, booking, me, setRole, flow } = useHq();
  const [first = "", ...rest] = path.split("/").slice(2);
  const layout = useLayout();
  // On wide screens the menu can be narrowed to the icon rail, and that choice is remembered.
  const [small, setSmallState] = useState(() => localStorage.getItem("hq-menu") === "small");
  const setSmall = (next: boolean) => {
    setSmallState(next);
    localStorage.setItem("hq-menu", next ? "small" : "wide");
  };
  const [peek, setPeek] = useState(false);
  const [menu, setMenu] = useState(false);
  const [searching, setSearching] = useState(previewState() === "search");
  const [help, setHelp] = useState(false);
  // Moving to another page, or to a size without a drawer, closes the menu sheet.
  useEffect(() => {
    setMenu(false);
    setPeek(false);
  }, [path, layout]);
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
  // The open side panel is part of the address, so a link brings a colleague to the same view.
  const { setOpen } = useHq();
  useEffect(() => {
    const ref = new URLSearchParams(window.location.search).get("selected");
    if (ref && booking(ref)) setOpen({ ref });
  }, []);
  useEffect(() => {
    const url = new URL(window.location.href);
    if (open) url.searchParams.set("selected", open.ref);
    else url.searchParams.delete("selected");
    if (url.href !== window.location.href) window.history.replaceState(null, "", url);
  }, [open?.ref]);
  const wrap = (children: ReactNode, name = "") => (
    <div className={`hq ${name}`} data-theme={theme} data-density={density}>
      {children}
      <HqToast />
    </div>
  );
  if (first === "sign-in") return wrap(<SignIn />);
  // The phone app is a separate preview. On a small screen the admin below reflows instead.
  if (first === "app") return wrap(<MobileApp framed={layout !== "phone"} />);
  // The owner role lives in its own portal now. An old saved choice moves there.
  if (role === "owner") {
    setTimeout(() => {
      setRole("admin");
      navigate("/owner?as=o2");
    });
    return null;
  }
  const allowed = screen && canOpen(role, first);
  const detailName = () => {
    if (first === "owners") {
      const owner = accountById(flow, rest[0]);
      return owner ? (rest[1] === "review" ? `${owner.name}: application` : owner.name) : rest[0];
    }
    if (first === "properties" && rest[0] === "l") return listingById(flow, rest[1] ?? "")?.content.title || "Listing";
    if (first === "properties") return unitById(rest[0])?.code ?? rest[0];
    if (first === "settings") return settingsLabel(rest[0]) || rest[0];
    return booking(rest[0])?.ref ?? rest[0];
  };
  const detail = rest[0] && rest[0] !== "new" ? detailName() : rest[0] === "new" ? "New" : "";
  const crumbs = allowed
    ? [
        { label: screen.label, to: `/hq${screen.path && `/${screen.path}`}` },
        ...(detail ? [{ label: detail }] : []),
      ]
    : [{ label: "Not found" }];
  // Settings keeps its heading in a section, so the menu of sections stays in one place.
  const pageHead = allowed && !screen.bare && (!detail || first === "settings");
  return wrap(
    <>
      <a href="#main" className="skip-link">
        Skip to main content
      </a>
      {layout === "wide" && (
        <Sidebar current={first} small={small} setSmall={setSmall} onHelp={() => setHelp(true)} />
      )}
      {layout === "rail" && (
        // The slot keeps the rail's width, so a peeking menu covers the page instead of pushing it.
        <div className="hq-rail-slot">
          <Sidebar
            mode="rail"
            current={first}
            small={!peek}
            setSmall={() => {}}
            onPeek={setPeek}
            onHelp={() => setHelp(true)}
          />
        </div>
      )}
      {menu && isTouch(layout) && (
        <NavDrawer phone={layout === "phone"} onClose={() => setMenu(false)}>
          <Sidebar
            mode="drawer"
            current={first}
            small={false}
            setSmall={() => {}}
            onClose={() => setMenu(false)}
            onHelp={() => {
              setMenu(false);
              setHelp(true);
            }}
          />
        </NavDrawer>
      )}
      <div className="hq-page">
        <TopBar
          crumbs={crumbs}
          layout={layout}
          onMenu={() => setMenu(true)}
          onSearch={() => setSearching(true)}
        />
        {layout === "phone" && <p className="sample-banner">Sample data</p>}
        <div className="hq-body">
          <main id="main" tabIndex={-1} ref={main} className={screen?.bare ? "is-bare" : ""}>
            {pageHead && (
              <div className="page-head">
                <div>
                  <h1>{first === "" ? greeting(me.split(" ")[0]) : screen.label}</h1>
                  <p>
                    <span>{fullDay(TODAY)} · Dubai time</span>
                    <span id="hq-page-context" />
                  </p>
                </div>
                <div className="page-actions" id="hq-page-actions" />
              </div>
            )}
            {allowed ? (
              screen.view(rest)
            ) : (
              <div className="hq-empty">
                <p>This page doesn’t exist, or your role can’t open it.</p>
                <Button onClick={() => navigate("/hq")}>Back to the dashboard</Button>
              </div>
            )}
          </main>
          <div id="hq-inspector" />
        </div>
        {layout === "phone" && <TabBar current={first} moreOpen={menu} onMore={() => setMenu(!menu)} />}
      </div>
      {open && <BookingDrawer key={open.ref} />}
      {searching && <Palette onClose={() => setSearching(false)} />}
      {help && <Shortcuts onClose={() => setHelp(false)} />}
    </>,
    `hq-shell is-${layout}`,
  );
}
const greeting = (name: string) => {
  const hour = new Date().getHours();
  return `Good ${hour < 12 ? "morning" : hour < 18 ? "afternoon" : "evening"}, ${name}`;
};

export default function Hq({ path }: { path: string }) {
  return (
    <HqProvider>
      <Frame path={path} />
    </HqProvider>
  );
}
