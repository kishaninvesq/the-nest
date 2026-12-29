import { useEffect, useRef, useState, type FocusEvent, type KeyboardEvent, type ReactNode } from "react";
import { Dialog, Menu } from "../controls";
import { isTouch, NavDrawer, useLayout, type Layout } from "../hq/Hq";
import { fullDay, unitById } from "../hq/data";
import { flow, type OwnerAccount } from "../hq/flow";
import { OwnerPill, privateGuest } from "../hq/flowUi";
import { lens } from "../hq/glass";
import { useHq } from "../hq/store";
import { Avatar, Drawer } from "../hq/ui";
import { Button, Icon, IconButton, type IconName } from "../nest";
import { Link, navigate, previewState, usePath } from "../router";
import { leaveViewAs, ownerStays, signOut, useOwner } from "./context";
import { homeTitle, Light, useHomes } from "./parts";

/*
 * The owner portal’s frame. The same parts as Nest HQ, so an owner and the team see one
 * product: the grouped menu that narrows to a rail, the top bar with search, alerts and
 * create, the side panel and the phone tab bar. What sits in each is the owner’s own.
 */
export type Place = { path: string; label: string; icon: IconName };
const approvedGroups: [string, Place[]][] = [
  [
    "Overview",
    [
      { path: "", label: "Home", icon: "home" },
      { path: "calendar", label: "Calendar", icon: "calendar" },
      { path: "bookings", label: "Bookings", icon: "list" },
      { path: "messages", label: "Messages", icon: "chat" },
    ],
  ],
  [
    "Portfolio",
    [
      { path: "properties", label: "Properties", icon: "building" },
      { path: "documents", label: "Documents", icon: "document" },
    ],
  ],
  ["Money", [{ path: "earnings", label: "Earnings & payouts", icon: "wallet" }]],
];
const pendingGroups: [string, Place[]][] = [
  [
    "Overview",
    [
      { path: "", label: "Application", icon: "home" },
      { path: "messages", label: "Messages", icon: "chat" },
    ],
  ],
];
const settingsPlace: Place = { path: "settings", label: "Settings", icon: "gear" };
export const isOpen = (me: OwnerAccount) => me.status === "Approved" || me.status === "Suspended";
const placesFor = (me: OwnerAccount) => [
  ...(isOpen(me) ? approvedGroups : pendingGroups).flatMap(([, list]) => list),
  settingsPlace,
];
const to = (path: string) => `/owner${path && `/${path}`}`;

function useCounts() {
  const { me, state } = useOwner();
  const unread = state.messages.filter((one) => one.ownerId === me.id && one.from === "team" && !one.seen).length;
  const fixes = state.listings.filter(
    (one) =>
      one.ownerId === me.id && (one.status === "Changes requested" || one.pending?.state === "Changes requested"),
  ).length;
  return { messages: unread, properties: fixes } as Record<string, number>;
}

export function OwnerShell({
  current,
  crumbs,
  children,
}: {
  current: string;
  crumbs: { label: string; to?: string }[];
  children: ReactNode;
}) {
  const { me } = useOwner();
  const path = usePath();
  const layout = useLayout();
  const [small, setSmallState] = useState(() => localStorage.getItem("owner-menu") === "small");
  const setSmall = (next: boolean) => {
    setSmallState(next);
    localStorage.setItem("owner-menu", next ? "small" : "wide");
  };
  const [peek, setPeek] = useState(false);
  const [menu, setMenu] = useState(false);
  const [searching, setSearching] = useState(previewState() === "search");
  const [help, setHelp] = useState(false);
  useEffect(() => {
    setMenu(false);
    setPeek(false);
  }, [path, layout]);
  useEffect(() => {
    const keys = (event: globalThis.KeyboardEvent) => {
      if (event.key.toLowerCase() !== "k" || !(event.metaKey || event.ctrlKey)) return;
      event.preventDefault();
      setSearching(true);
    };
    window.addEventListener("keydown", keys);
    return () => window.removeEventListener("keydown", keys);
  }, []);
  const side = (mode: "wide" | "rail" | "drawer") => (
    <OwnerSidebar
      mode={mode}
      current={current}
      small={mode === "wide" ? small : mode === "rail" ? !peek : false}
      setSmall={mode === "wide" ? setSmall : () => {}}
      onPeek={mode === "rail" ? setPeek : undefined}
      onClose={() => setMenu(false)}
      onHelp={() => {
        setMenu(false);
        setHelp(true);
      }}
    />
  );
  return (
    <div className={`hq-shell owner-shell is-${layout}`}>
      <a href="#main" className="skip-link">
        Skip to main content
      </a>
      {layout === "wide" && side("wide")}
      {layout === "rail" && <div className="hq-rail-slot">{side("rail")}</div>}
      {menu && isTouch(layout) && (
        <NavDrawer phone={layout === "phone"} onClose={() => setMenu(false)}>
          {side("drawer")}
        </NavDrawer>
      )}
      <div className="hq-page">
        <OwnerTopBar
          crumbs={crumbs}
          layout={layout}
          onMenu={() => setMenu(true)}
          onSearch={() => setSearching(true)}
        />
        {layout === "phone" && <p className="sample-banner">Sample data</p>}
        <div className="hq-body">
          <main id="main" tabIndex={-1}>
            {me.status === "Suspended" && (
              <p className="inline-note tone-error owner-suspended">
                <Icon name="lock" size={16} />
                Your account is suspended, so your listings are hidden from guests. Message the team to find out more.
              </p>
            )}
            {children}
          </main>
          <div id="hq-inspector" />
        </div>
        {layout === "phone" && <OwnerTabBar current={current} moreOpen={menu} onMore={() => setMenu(!menu)} />}
      </div>
      {searching && <OwnerPalette onClose={() => setSearching(false)} />}
      {help && <OwnerHelp onClose={() => setHelp(false)} />}
    </div>
  );
}

function OwnerSidebar({
  current,
  small,
  setSmall,
  onHelp,
  mode,
  onClose,
  onPeek,
}: {
  current: string;
  small: boolean;
  setSmall: (small: boolean) => void;
  onHelp: () => void;
  mode: "wide" | "rail" | "drawer";
  onClose: () => void;
  onPeek?: (peek: boolean) => void;
}) {
  const { me, listings, readOnly } = useOwner();
  const counts = useCounts();
  const homes = useHomes();
  const nav = useRef<HTMLElement>(null);
  useEffect(() => lens(nav.current), []);
  const groups = isOpen(me) ? approvedGroups : pendingGroups;
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({});
  const item = ({ path, label, icon }: Place) => (
    <li key={path}>
      <Link to={to(path)} aria-current={current === path ? "page" : undefined} title={small ? label : undefined}>
        <Icon name={icon} size={18} />
        <span>{label}</span>
        {counts[path] > 0 && (
          <span className="count">
            {counts[path]}
            <span className="sr-only"> new</span>
          </span>
        )}
      </Link>
    </li>
  );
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
      className={`hq-sidebar glass ${small ? "is-small" : ""} is-${mode} ${mode === "rail" && !small ? "is-peek" : ""}`}
      aria-label="Owner portal"
      {...peekProps}
    >
      <div className="hq-brand">
        <svg aria-hidden="true" viewBox="0 0 40 40" fill="none" width="24" height="24">
          <path d="m20 2 18 18-18 18L2 20 20 2Z" />
          <path d="m9 22 11-11 11 11m-19 4 8-8 8 8m-11 3 3-3 3 3" />
        </svg>
        <span>
          THE NEST <b>Owners</b>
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
      {isOpen(me) && (
        // Where HQ picks a portfolio, an owner jumps between their own homes.
        <Menu
          className="workspace"
          triggerClass="workspace-button"
          label={`Your homes: ${listings.length}`}
          options={[
            ...listings.map((one) => ({
              label: one.content.title || "Untitled draft",
              meta: one.status,
              onSelect: () => navigate(`/owner/properties/${one.id}`),
            })),
            ...(readOnly ? [] : [{ label: "Add a property…", onSelect: () => navigate("/owner/properties/new") }]),
          ]}
        >
          <span className="workspace-mark" aria-hidden="true">
            {me.name
              .split(" ")
              .map((part) => part[0])
              .slice(0, 2)
              .join("")}
          </span>
          <span>{me.app.about.company || "My homes"}</span>
          <Icon name="chevron" size={14} />
        </Menu>
      )}
      {isOpen(me) && (
        <Link to="/owner/properties/new" className="btn btn-primary side-add" title={small ? "Add property" : undefined}>
          <Icon name="plus" size={18} />
          <span>Add property</span>
        </Link>
      )}
      <div className="hq-nav">
        {groups.map(([name, list]) => {
          if (name === "Overview")
            return (
              <div key={name} className="hq-nav-pinned">
                <ul>{list.map(item)}</ul>
              </div>
            );
          const open = small || !collapsed[name];
          const groupId = `owner-nav-${name.toLowerCase()}`;
          return (
            <div key={name} className={`hq-nav-section ${open ? "" : "is-collapsed"}`}>
              <button
                type="button"
                className="hq-nav-group"
                aria-expanded={open}
                aria-controls={groupId}
                onClick={() => setCollapsed({ ...collapsed, [name]: open })}
              >
                <span>{name}</span>
                <Icon name="chevron" size={14} />
              </button>
              <ul id={groupId} hidden={!open}>
                {list.map(item)}
              </ul>
            </div>
          );
        })}
        {isOpen(me) && !small && homes.length > 0 && (
          <div className="side-tonight" role="group" aria-label="Your homes tonight">
            <p>Tonight</p>
            <ul>
              {homes.map(({ listing, tonight }) => (
                <li key={listing.id}>
                  <Link to={`/owner/properties/${listing.id}`}>
                    <Light kind={tonight.kind} />
                    <span>
                      {homeTitle(listing)}
                      <small className={tonight.alert ? "is-alert" : ""}>{tonight.short}</small>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
      <div className="hq-nav-end">
        <ul>
          <li>
            <button type="button" onClick={onHelp} title={small ? "Help" : undefined}>
              <Icon name="info" size={18} />
              <span>Help</span>
            </button>
          </li>
          {item(settingsPlace)}
        </ul>
        <OwnerAccountMenu card />
      </div>
    </nav>
  );
}

function OwnerTopBar({
  crumbs,
  layout,
  onMenu,
  onSearch,
}: {
  crumbs: { label: string; to?: string }[];
  layout: Layout;
  onMenu: () => void;
  onSearch: () => void;
}) {
  const { me, state, readOnly, listings } = useOwner();
  const touch = isTouch(layout);
  const title = crumbs.at(-1)?.label ?? "";
  const back = layout === "phone" && crumbs.length > 1 ? crumbs[0] : null;
  const [bell, setBell] = useState(false);
  const notes = state.notes.filter((one) => one.to === "owner" && one.ownerId === me.id);
  const unread = notes.filter(({ read }) => !read).length;
  const bookable = listings.some((one) => one.status !== "Draft");
  const create = [
    { label: "Property", onSelect: () => navigate("/owner/properties/new") },
    ...(bookable
      ? [
          { label: "Block dates", onSelect: () => navigate("/owner/calendar?new=block") },
          { label: "Owner stay", onSelect: () => navigate("/owner/calendar?new=owner") },
        ]
      : []),
    { label: "Message to the team", onSelect: () => navigate("/owner/messages") },
  ];
  return (
    <header className={`hq-top is-${layout}`}>
      {touch ? (
        <div className="hq-top-start">
          {back ? (
            <Link to={back.to ?? "/owner"} className="icon-btn top-back" aria-label={`Back to ${back.label}`}>
              <Icon name="left" />
            </Link>
          ) : layout === "drawer" ? (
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
          {crumbs.map(({ label, to: link }, index) => (
            <li key={label}>
              {link && index < crumbs.length - 1 ? (
                <Link to={link}>{label}</Link>
              ) : (
                <span aria-current={index === crumbs.length - 1 ? "page" : undefined}>{label}</span>
              )}
            </li>
          ))}
        </ol>
      )}
      {!touch && (
        <button type="button" className="hq-search" onClick={onSearch}>
          <Icon name="search" size={16} />
          Search your homes and stays…
          <kbd>⌘K</kbd>
        </button>
      )}
      <div className="hq-top-end">
        {layout !== "phone" && <span className="sample-flag">Sample data</span>}
        {layout === "wide" && <OwnerPill status={me.status} side="owner" submitted={me.submitted} />}
        <div className="top-group">
          {touch && <IconButton icon="search" label="Search" onClick={onSearch} />}
          <div className="bell">
            <IconButton
              icon="bell"
              label={`Notifications, ${unread} new`}
              onClick={() => {
                setBell(true);
                if (!readOnly) setTimeout(() => flow.readNotes("owner", me.id), 1500);
              }}
            />
            {unread > 0 && <span aria-hidden="true" />}
            {bell && (
              <Drawer
                title="Notifications"
                icon="bell"
                sub={unread ? `${unread} new` : undefined}
                onClose={() => setBell(false)}
                footer={
                  <Button
                    variant="secondary"
                    onClick={() => {
                      setBell(false);
                      navigate("/owner/settings/notifications");
                    }}
                  >
                    <Icon name="gear" size={16} />
                    Notification settings
                  </Button>
                }
              >
                {notes.length ? (
                  <ul className="owner-notes">
                    {notes.slice(0, 20).map((one) => (
                      <li key={one.id} className={one.read ? "" : "is-new"}>
                        <button
                          type="button"
                          onClick={() => {
                            setBell(false);
                            if (one.link) navigate(one.link);
                          }}
                        >
                          <strong>{one.title}</strong>
                          <span>{one.body}</span>
                          <small>
                            {one.when} · {one.via.join(" + ")}
                          </small>
                        </button>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="hq-empty">Nothing yet.</p>
                )}
              </Drawer>
            )}
          </div>
          {isOpen(me) && !readOnly && (
            <Menu label="Create" triggerClass="icon-btn create-btn" className="create-menu" options={create}>
              <Icon name="plus" size={18} />
            </Menu>
          )}
          <OwnerAccountMenu />
        </div>
      </div>
    </header>
  );
}

/** Four places an owner uses most, then "More" for the whole menu. */
function OwnerTabBar({ current, onMore, moreOpen }: { current: string; onMore: () => void; moreOpen: boolean }) {
  const { me } = useOwner();
  const counts = useCounts();
  const places = placesFor(me);
  const tabs = (isOpen(me) ? ["", "properties", "calendar", "bookings"] : ["", "messages", "settings"]).map(
    (path) => places.find((one) => one.path === path)!,
  );
  const onTab = tabs.some(({ path }) => path === current);
  return (
    <nav className="hq-tabbar glass" ref={lens} aria-label="Main">
      <ul>
        {tabs.map(({ path, label, icon }) => (
          <li key={path}>
            <Link to={to(path)} aria-current={!moreOpen && current === path ? "page" : undefined}>
              <span className="tab-icon">
                <Icon name={icon} size={22} />
                {counts[path] > 0 && <span className="count">{counts[path]}</span>}
              </span>
              {label}
            </Link>
          </li>
        ))}
        {isOpen(me) && (
          <li>
            <button
              type="button"
              aria-expanded={moreOpen}
              aria-current={moreOpen || !onTab ? "page" : undefined}
              onClick={onMore}
            >
              <span className="tab-icon">
                <Icon name="dots" size={22} />
                {counts.messages > 0 && <span className="count">{counts.messages}</span>}
              </span>
              More
            </button>
          </li>
        )}
      </ul>
    </nav>
  );
}

export function OwnerAccountMenu({ card = false }: { card?: boolean }) {
  const { me, readOnly } = useOwner();
  const { theme, setTheme, density, setDensity, showToast } = useHq();
  const touch = isTouch(useLayout());
  return (
    <Menu
      label={`Account: ${me.name}`}
      className={card ? "user-menu is-card" : "user-menu"}
      triggerClass={card ? "user-card" : "user-avatar"}
      options={[
        { label: "Settings", onSelect: () => navigate("/owner/settings") },
        ...(touch
          ? []
          : [
              {
                label: density === "compact" ? "Comfortable rows" : "Compact rows",
                onSelect: () => setDensity(density === "compact" ? "comfortable" : "compact"),
              },
            ]),
        { label: theme === "dark" ? "Light theme" : "Dark theme", onSelect: () => setTheme(theme === "dark" ? "light" : "dark") },
        { label: "Open Nest HQ (team preview)", onSelect: () => navigate("/hq/owners") },
        {
          label: "Reset the sample data",
          onSelect: () => {
            if (readOnly) return showToast({ message: "Read-only view. Nothing was changed." });
            flow.reset();
            showToast({ message: "Sample data reset. You’re signed out." });
            navigate("/owner-login");
          },
        },
        {
          label: readOnly ? "Leave the owner view" : "Sign out",
          onSelect: () => {
            if (readOnly) {
              leaveViewAs();
              navigate(`/hq/owners/${me.id}`);
            } else {
              signOut();
              navigate("/owner-login");
            }
          },
        },
      ]}
    >
      <Avatar name={me.name} size={32} />
      {card && (
        <>
          <span>
            <strong>{me.name}</strong>
            {isOpen(me) ? me.mode : me.status}
          </span>
          <Icon name="dots" size={16} />
        </>
      )}
    </Menu>
  );
}

/** ⌘K for owners: their homes, their stays (first name and initial only) and their pages. */
function OwnerPalette({ onClose }: { onClose: () => void }) {
  const { me, listings, unitIds } = useOwner();
  const { bookings } = useHq();
  const [term, setTerm] = useState("");
  const [at, setAt] = useState(0);
  const wanted = term.trim().toLowerCase();
  const has = (...words: string[]) => words.join(" ").toLowerCase().includes(wanted);
  const found: { group: string; label: string; detail: string; run: () => void }[] = [
    ...listings
      .filter((one) => has(one.content.title, one.content.building, one.status))
      .slice(0, wanted ? 5 : 3)
      .map((one) => ({
        group: "Homes",
        label: one.content.title || "Untitled draft",
        detail: `${one.status}${one.content.building ? ` · ${one.content.building}` : ""}`,
        run: () => navigate(`/owner/properties/${one.id}`),
      })),
    ...(wanted && isOpen(me)
      ? ownerStays(bookings, unitIds)
          .filter((one) => one.channel !== "blocked" && has(privateGuest(one.guest), one.ref, unitById(one.unit).name))
          .slice(0, 5)
          .map((one) => ({
            group: "Stays",
            label: privateGuest(one.guest),
            detail: `${unitById(one.unit).name} · ${fullDay(one.start)}`,
            run: () => navigate(`/owner/bookings?selected=${one.ref}`),
          }))
      : []),
    ...placesFor(me)
      .filter((one) => has(one.label))
      .map((one) => ({ group: "Pages", label: one.label, detail: "", run: () => navigate(to(one.path)) })),
  ];
  const go = (index: number) => {
    onClose();
    found[index]?.run();
  };
  return (
    <Dialog title="Search" className="palette" onClose={onClose}>
      <label className="sr-only" htmlFor="owner-palette">
        Search your homes, stays and pages
      </label>
      <input
        id="owner-palette"
        autoFocus
        autoComplete="off"
        role="combobox"
        aria-expanded="true"
        aria-controls="owner-palette-results"
        aria-activedescendant={found[at] ? `owner-palette-${at}` : undefined}
        placeholder="Search homes, guests, pages…"
        value={term}
        onKeyDown={(event) => {
          if (event.key === "ArrowDown") setAt(Math.min(found.length - 1, at + 1));
          else if (event.key === "ArrowUp") setAt(Math.max(0, at - 1));
          else if (event.key === "Enter") go(at);
          else return;
          event.preventDefault();
        }}
        onChange={(event) => {
          setTerm(event.target.value);
          setAt(0);
        }}
      />
      <div id="owner-palette-results" role="listbox" aria-label="Results">
        {found.map(({ group, label, detail }, index) => (
          <div key={group + label + detail + index}>
            {found[index - 1]?.group !== group && <p aria-hidden="true">{group}</p>}
            <button
              type="button"
              role="option"
              tabIndex={-1}
              id={`owner-palette-${index}`}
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

function OwnerHelp({ onClose }: { onClose: () => void }) {
  const answers: [string, string][] = [
    ["When am I paid?", "By the 10th of each month, for the month before. Earnings & payouts has each statement."],
    ["Why can’t I see guests’ phone numbers?", "Guest details stay with our team, so you see first names and an initial."],
    ["How do I change my listing?", "Price, availability and house rules change at once. Title, photos, address, capacity and the permit go to our team first, and the live listing stays as it is until then."],
    ["Who do I talk to?", "Message the team from Messages. We reply within a working day, faster on WhatsApp."],
  ];
  return (
    <Drawer
      title="Help"
      icon="info"
      onClose={onClose}
      footer={
        <Button
          onClick={() => {
            onClose();
            navigate("/owner/messages");
          }}
        >
          <Icon name="chat" size={16} />
          Message the team
        </Button>
      }
    >
      <dl className="help-list">
        {answers.map(([question, answer]) => (
          <div key={question}>
            <dt>{question}</dt>
            <dd>{answer}</dd>
          </div>
        ))}
      </dl>
    </Drawer>
  );
}
