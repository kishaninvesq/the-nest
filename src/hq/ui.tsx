import React, { createContext, Fragment, useContext, useEffect, useId, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { Dialog, Menu } from "../controls";
import { save } from "../downloads";
import { Button, Icon, IconButton, photo, type IconName } from "../nest";
import {
  channels,
  shortDay,
  stageOf,
  stages,
  type Booking,
  type Channel,
  type Stage,
  type Task,
  type Unit,
} from "./data";
import { navigate } from "../router";
import { useHq } from "./store";

export type Tone = "success" | "warning" | "info" | "error" | "neutral" | "gold";
/** Always an icon and words. Colour only supports them. */
export function Chip({
  tone,
  icon,
  children,
}: {
  tone: Tone;
  icon: IconName;
  children: ReactNode;
}) {
  return (
    <span className={`chip tone-${tone}`}>
      <Icon name={icon} size={13} />
      {children}
    </span>
  );
}
const stageLook: Record<Stage, [Tone, IconName]> = {
  confirmed: ["success", "check"],
  pending: ["warning", "wallet"],
  awaiting: ["warning", "document"],
  in: ["info", "key"],
  out: ["neutral", "arrow"],
  cancelled: ["error", "close"],
  noshow: ["error", "alert"],
};
export function StageChip({ booking }: { booking: Booking }) {
  const stage = stageOf(booking);
  const [tone, icon] = stageLook[stage];
  return (
    <span className={`status-pill tone-${tone}`}>
      <Icon name={icon} size={14} />
      {stages[stage]}
    </span>
  );
}
/** "Unit: All ▾". A filter that reads as a sentence, highlighted and clearable once it's set. */
export function FilterChip<T extends string>({
  label,
  value,
  options,
  onChange,
  all = "All",
}: {
  label: string;
  value: T | "";
  options: { value: T; label: string }[];
  onChange: (value: T | "") => void;
  all?: string;
}) {
  const current = options.find((one) => one.value === value);
  return (
    <span className={`filter-chip ${current ? "is-set" : ""}`}>
      <Menu
        label={`${label}: ${current?.label ?? all}. Change`}
        triggerClass="filter-chip-button"
        options={[
          { label: all, meta: value ? "" : "✓", onSelect: () => onChange("") },
          ...options.map((one) => ({
            label: one.label,
            meta: one.value === value ? "✓" : "",
            onSelect: () => onChange(one.value),
          })),
        ]}
      >
        <span>{label}:</span> {current?.label ?? all}
        <Icon name="chevron" size={12} />
      </Menu>
      {current && (
        <button type="button" className="filter-clear" aria-label={`Clear the ${label.toLowerCase()} filter`} onClick={() => onChange("")}>
          <Icon name="close" size={12} />
        </button>
      )}
    </span>
  );
}
export function IdChip({ booking }: { booking: Booking }) {
  const look = {
    missing: ["error", "alert", "ID missing"],
    uploaded: ["warning", "clock", "ID to review"],
    approved: ["success", "check", "ID approved"],
    rejected: ["error", "close", "ID rejected"],
  } as const;
  const [tone, icon, text] = look[booking.id];
  return (
    <Chip tone={tone} icon={icon}>
      {text}
    </Chip>
  );
}
export function PaidChip({ booking }: { booking: Booking }) {
  return booking.paid ? (
    <Chip tone="success" icon="check">
      Paid
    </Chip>
  ) : (
    <Chip tone="warning" icon="wallet">
      Due
    </Chip>
  );
}
export function RegChip({ booking }: { booking: Booking }) {
  const look = {
    todo: ["warning", "clock", "To submit"],
    submitted: ["info", "arrow", "Submitted"],
    confirmed: ["success", "check", "Registered"],
    rejected: ["error", "close", "Rejected"],
  } as const;
  const [tone, icon, text] = look[booking.reg];
  return (
    <Chip tone={tone} icon={icon}>
      {text}
    </Chip>
  );
}
const channelIcons: Partial<Record<Channel, IconName>> = {
  manual: "phone",
  owner: "key",
  blocked: "wrench",
};
export function ChannelMark({ channel }: { channel: Channel }) {
  const icon = channelIcons[channel];
  return (
    <span className={`channel-mark is-${channel}`} aria-hidden="true">
      {icon ? <Icon name={icon} size={12} /> : channels[channel].mark}
    </span>
  );
}
export function ChannelBadge({ channel }: { channel: Channel }) {
  return (
    <span className="channel-badge">
      <ChannelMark channel={channel} />
      {channels[channel].label}
    </span>
  );
}
export const initials = (name: string) =>
  name
    .split(" ")
    .map((part) => part[0])
    .slice(0, 2)
    .join("");
/** A stable warm tint per person, so avatars in a list are told apart at a glance. */
const avatarHues = [28, 200, 150, 340, 260, 90, 12, 180];
export const Avatar = ({ name, size }: { name: string; size?: number }) => {
  const hue = avatarHues[[...name].reduce((sum, letter) => sum + letter.charCodeAt(0), 0) % 8];
  return (
    <span
      className="hq-avatar"
      aria-hidden="true"
      style={{ "--hue": hue, ...(size ? { width: size, height: size } : {}) } as React.CSSProperties}
    >
      {initials(name)}
    </span>
  );
};
/** A small photo of the unit. Decorative: the unit name is always next to it. */
export const UnitThumb = ({ unit, square = false }: { unit: Unit; square?: boolean }) => (
  <img
    className={`thumb ${square ? "is-square" : ""}`}
    src={photo(unit.img)}
    alt=""
    loading="lazy"
    style={{ objectPosition: unit.position }}
  />
);
/**
 * Nationality as a small code tag. Flag emoji don't draw on Windows, so a tag reads the same
 * everywhere, and screen readers hear the country code once.
 */
export const Flag = ({ code }: { code: string }) =>
  code.length === 2 ? (
    <span className="flag" title={code}>
      {code.toUpperCase()}
    </span>
  ) : null;

export function Card({
  title,
  action,
  children,
  className = "",
}: {
  title?: ReactNode;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={`card ${className}`}>
      {title && (
        <header>
          <h2>{title}</h2>
          {action}
        </header>
      )}
      {children}
    </section>
  );
}
export function Tabs<T extends string>({
  tabs,
  value,
  onChange,
  counts = {},
  label,
}: {
  tabs: readonly T[];
  value: T;
  onChange: (tab: T) => void;
  counts?: Partial<Record<T, number>>;
  label: string;
}) {
  return (
    <div className="hq-tabs" role="group" aria-label={label}>
      {tabs.map((tab) => (
        <button key={tab} type="button" aria-pressed={tab === value} onClick={() => onChange(tab)}>
          {tab}
          {counts[tab] ? <span className="count">{counts[tab]}</span> : null}
        </button>
      ))}
    </div>
  );
}
/** Keeps the current tab in view when a row of tabs is wider than its place. */
export function useTabInView<T extends HTMLElement>(current: string) {
  const row = useRef<T>(null);
  useEffect(() => {
    const show = () => {
      const tab = row.current?.querySelector<HTMLElement>("[aria-current]");
      if (tab) row.current!.scrollTo({ left: tab.offsetLeft - (row.current!.clientWidth - tab.offsetWidth) / 2 });
    };
    show();
    // On a first visit the names change width once the fonts arrive.
    void document.fonts.ready.then(show);
  }, [current]);
  return row;
}
export function Empty({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="hq-empty">
      <p>{title}</p>
      {children}
    </div>
  );
}
export function Facts({ rows }: { rows: [string, ReactNode][] }) {
  return (
    <dl className="facts">
      {rows.map(([label, value]) => (
        <div key={label}>
          <dt>{label}</dt>
          <dd>{value}</dd>
        </div>
      ))}
    </dl>
  );
}
export function Input({
  label,
  hint,
  children,
}: {
  label: string;
  hint?: ReactNode;
  children: (id: string) => ReactNode;
}) {
  const id = useId();
  return (
    <div className="hq-field">
      <label htmlFor={id}>{label}</label>
      {children(id)}
      {hint && <p>{hint}</p>}
    </div>
  );
}
export function Choose<T extends string>({
  label,
  value,
  options,
  onChange,
  hidden = false,
}: {
  label: string;
  value: T;
  options: readonly (T | { value: T; label: string })[];
  onChange: (value: T) => void;
  /** Keeps the label for screen readers only, in toolbars where the value says enough. */
  hidden?: boolean;
}) {
  const select = (id?: string) => (
    <select
      id={id}
      aria-label={hidden ? label : undefined}
      value={value}
      onChange={(event) => onChange(event.target.value as T)}
    >
      {options.map((option) => {
        const { value, label } =
          typeof option === "string" ? { value: option, label: option } : option;
        return (
          <option key={value} value={value}>
            {label}
          </option>
        );
      })}
    </select>
  );
  return hidden ? select() : <Input label={label}>{select}</Input>;
}

/* Table */
export type Column<T> = {
  key: string;
  label: string;
  cell: (row: T) => ReactNode;
  sort?: (row: T) => string | number;
  /** Text for the CSV export. Columns without it are left out. */
  text?: (row: T) => string | number;
  end?: boolean;
};
export function DataTable<T>({
  caption,
  rows,
  columns,
  id,
  onOpen,
  openLabel,
  bulk,
  empty = "Nothing here yet.",
  size = 25,
  file,
  initialSort = "",
  selected,
  group,
}: {
  caption: string;
  rows: T[];
  columns: Column<T>[];
  id: (row: T) => string;
  onOpen?: (row: T) => void;
  openLabel?: (row: T) => string;
  bulk?: (rows: T[], clear: () => void) => ReactNode;
  empty?: string;
  size?: number;
  /** Adds column settings and a CSV export under this name. */
  file?: string;
  initialSort?: string;
  /** The row open in the inspector. */
  selected?: string;
  /** Heads each run of rows that share this label, while no column sort is chosen. */
  group?: (row: T) => string;
}) {
  const [sort, setSort] = useState(initialSort);
  const [hidden, setHidden] = useState<string[]>([]);
  const [page, setPage] = useState(0);
  const [picked, setPicked] = useState<string[]>([]);
  const { may } = useHq();
  const key = sort.replace("-", "");
  const by = columns.find((column) => column.key === key)?.sort;
  const sorted = by
    ? [...rows].sort((a, b) => {
        const [x, y] = [by(a), by(b)];
        return (x < y ? -1 : x > y ? 1 : 0) * (sort.startsWith("-") ? -1 : 1);
      })
    : rows;
  const pages = Math.max(1, Math.ceil(rows.length / size));
  const current = Math.min(page, pages - 1);
  const shown = sorted.slice(current * size, (current + 1) * size);
  const visible = columns.filter((column) => !hidden.includes(column.key));
  const chosen = rows.filter((row) => picked.includes(id(row)));
  const pageIds = shown.map(id);
  const allPicked = pageIds.length > 0 && pageIds.every((one) => picked.includes(one));
  function exportCsv() {
    const fields = columns.filter((column) => column.text);
    const cell = (value: string | number) => `"${String(value).replace(/"/g, '""')}"`;
    const lines = [
      fields.map(({ label }) => cell(label)),
      ...sorted.map((row) => fields.map(({ text }) => cell(text!(row)))),
    ];
    save(`${file}.csv`, "text/csv", lines.map((line) => line.join(",")).join("\n"));
  }
  return (
    <div className="table-card">
      {chosen.length > 0 && bulk && (
        <div className="bulk-bar" role="region" aria-label="Selected rows">
          <p role="status">{chosen.length} selected</p>
          {bulk(chosen, () => setPicked([]))}
          <IconButton icon="close" label="Clear the selection" onClick={() => setPicked([])} />
        </div>
      )}
      {file && (
        <div className="table-bar">
          <p>{rows.length} in total</p>
          {file && (
            <div>
              <details className="column-menu">
                <summary>
                  <Icon name="columns" size={16} />
                  Columns
                </summary>
                <div>
                  {columns.slice(1).map((column) => (
                    <label key={column.key}>
                      <input
                        type="checkbox"
                        checked={!hidden.includes(column.key)}
                        onChange={() =>
                          setHidden(
                            hidden.includes(column.key)
                              ? hidden.filter((one) => one !== column.key)
                              : [...hidden, column.key],
                          )
                        }
                      />
                      {column.label}
                    </label>
                  ))}
                </div>
              </details>
              {may("download") && (
                <Button variant="secondary" onClick={exportCsv}>
                  <Icon name="download" size={16} />
                  Export CSV
                </Button>
              )}
            </div>
          )}
        </div>
      )}
      <div className="table-wrap" tabIndex={0} role="region" aria-label={caption}>
        <table className="hq-table">
          <caption className="sr-only">{caption}</caption>
          <thead>
            <tr>
              {bulk && (
                <th scope="col" className="pick">
                  <input
                    type="checkbox"
                    aria-label="Select all on this page"
                    checked={allPicked}
                    onChange={() =>
                      setPicked(
                        allPicked
                          ? picked.filter((one) => !pageIds.includes(one))
                          : [...new Set([...picked, ...pageIds])],
                      )
                    }
                  />
                </th>
              )}
              {visible.map((column) => (
                <th
                  key={column.key}
                  scope="col"
                  className={column.end ? "end" : ""}
                  aria-sort={
                    key === column.key && sort
                      ? sort.startsWith("-")
                        ? "descending"
                        : "ascending"
                      : undefined
                  }
                >
                  {column.sort ? (
                    <button
                      type="button"
                      onClick={() => setSort(sort === column.key ? `-${column.key}` : column.key)}
                    >
                      {column.label}
                      {key === column.key && (
                        <Icon name={sort.startsWith("-") ? "down" : "up"} size={12} />
                      )}
                    </button>
                  ) : (
                    column.label
                  )}
                </th>
              ))}
              {onOpen && (
                <th scope="col">
                  <span className="sr-only">Open</span>
                </th>
              )}
            </tr>
          </thead>
          <tbody>
            {shown.map((row, index) => (
              <Fragment key={id(row)}>
                {group && !sort && group(row) !== (index ? group(shown[index - 1]) : "") && (
                  <tr className="group-row">
                    <th
                      scope="colgroup"
                      colSpan={visible.length + (bulk ? 1 : 0) + (onOpen ? 1 : 0)}
                    >
                      {group(row)}
                    </th>
                  </tr>
                )}
              <tr
                className={`${picked.includes(id(row)) ? "is-picked" : ""} ${selected === id(row) ? "is-selected" : ""}`}
                // A shortcut for the mouse. The button in the last cell does the same for everyone.
                onClick={(event) => {
                  if (!(event.target as HTMLElement).closest("button,a,input,select,label"))
                    onOpen?.(row);
                }}
              >
                {bulk && (
                  <td className="pick">
                    <input
                      type="checkbox"
                      aria-label={`Select ${openLabel?.(row) ?? id(row)}`}
                      checked={picked.includes(id(row))}
                      onChange={() =>
                        setPicked(
                          picked.includes(id(row))
                            ? picked.filter((one) => one !== id(row))
                            : [...picked, id(row)],
                        )
                      }
                    />
                  </td>
                )}
                {visible.map((column, index) => (
                  // The label lets a row read as a card on a phone, where the header row is hidden.
                  <td
                    key={column.key}
                    data-label={column.label}
                    className={`${column.end ? "end" : ""} ${index === 0 ? "is-lead" : ""}`}
                  >
                    {column.cell(row)}
                  </td>
                ))}
                {onOpen && (
                  <td className="open-cell">
                    <IconButton
                      icon="right"
                      label={`Open ${openLabel?.(row) ?? id(row)}`}
                      onClick={() => onOpen(row)}
                    />
                  </td>
                )}
              </tr>
              </Fragment>
            ))}
          </tbody>
        </table>
        {!rows.length && <Empty title={empty} />}
      </div>
      {rows.length > size && (
        <div className="pager">
          <p role="status">
            {current * size + 1}–{Math.min(rows.length, (current + 1) * size)} of {rows.length}
          </p>
          <IconButton
            icon="left"
            label="Previous page"
            disabled={!current}
            onClick={() => setPage(current - 1)}
          />
          <IconButton
            icon="right"
            label="Next page"
            disabled={current >= pages - 1}
            onClick={() => setPage(current + 1)}
          />
        </div>
      )}
    </div>
  );
}

/* Overlays */
type DrawerProps = {
  title: ReactNode;
  /** A small mark before the title: "plus" for a form that adds something. */
  icon?: IconName;
  status?: ReactNode;
  /** One line under the title, such as the reference, channel and unit. */
  sub?: ReactNode;
  lead?: ReactNode;
  onClose: () => void;
  footer?: ReactNode;
  children: ReactNode;
  /** Goes back one level inside the panel, such as from Notifications to Settings. */
  onBack?: () => void;
  /** Moves to the item above or below in the list the panel was opened from. */
  onPrev?: () => void;
  onNext?: () => void;
  /** Opens the full page for this item. */
  onFull?: () => void;
  /** A bar that stays between the heading and the scrolling part, such as steps. */
  bar?: ReactNode;
  wide?: boolean;
  /** Room for a whole page of detail, with a button that widens the panel to the window. */
  page?: boolean;
  /** What the panel shows. When it changes, the panel scrolls back to the top. */
  at?: string;
  className?: string;
};
/**
 * The side panel, for viewing one item or adding one. It floats over the right of the page,
 * which dims and blurs behind it; a click outside closes it. On a phone it is the whole screen.
 * Outside the shells (the phone app) it falls back to a modal sheet.
 */
export function Drawer(props: DrawerProps) {
  // On a direct link the shell's slot appears in the same render, so look again once it's there.
  const [slot, setSlot] = useState<HTMLElement | null | undefined>(
    () => document.getElementById("hq-inspector") ?? undefined,
  );
  useLayoutEffect(() => {
    if (slot === undefined) setSlot(document.getElementById("hq-inspector"));
  }, []);
  if (slot === undefined) return null;
  return slot ? createPortal(<Inspector {...props} />, slot) : <ModalDrawer {...props} />;
}
/** From this width inside a panel there is a column beside the content. hq2026.css has the same number. */
const roomyFrom = 920;
const Roomy = createContext(false);
/** Whether the panel this is in was widened far enough for that column. */
export const useRoomy = () => useContext(Roomy);

/**
 * What something is, and everything about it. `side` has its picture, its name and its sections. It
 * stands above the rest, and beside it once the panel is wide enough, so nothing has to stretch.
 */
export function Split({ side, children, className = "" }: { side: ReactNode; children: ReactNode; className?: string }) {
  return (
    <div className={`split ${className}`}>
      <div className="split-side">{side}</div>
      <div className="split-main hq-stack">{children}</div>
    </div>
  );
}

const typing = (target: EventTarget | null) =>
  target instanceof HTMLElement &&
  !!target.closest("input, textarea, select, [contenteditable], [role=menu], [role=listbox]");
const openPanels = () => [...document.querySelectorAll<HTMLElement>("#hq-inspector > .inspector")];
/** Only the top panel can be used. The page and any panel under it wait until it closes. */
function lockBehind() {
  const panels = openPanels();
  panels.forEach((panel, index) => (panel.inert = index < panels.length - 1));
  document
    .querySelectorAll<HTMLElement>("#main, .hq-sidebar, .hq-top, .hq-tabbar, .view-as")
    .forEach((part) => (part.inert = panels.length > 0));
}
function Inspector({
  title,
  icon,
  status,
  sub,
  lead,
  onClose,
  footer,
  children,
  onBack,
  onPrev,
  onNext,
  onFull,
  bar,
  wide,
  page,
  at,
  className = "",
}: DrawerProps) {
  const id = useId();
  const heading = useRef<HTMLHeadingElement>(null);
  const panel = useRef<HTMLElement>(null);
  const body = useRef<HTMLDivElement>(null);
  const opener = useRef<HTMLElement | null>(null);
  // Going from one page to another inside a widened panel, such as Settings to Notifications, keeps it wide.
  const [full, setFull] = useState(() => !!page && !!document.querySelector("#hq-inspector > .inspector.is-full"));
  const [roomy, setRoomy] = useState(false);
  useLayoutEffect(() => {
    const watch = new ResizeObserver(([entry]) => {
      setRoomy(entry.contentRect.width >= roomyFrom);
    });
    watch.observe(body.current!);
    return () => watch.disconnect();
  }, []);
  const keys = useRef({ onClose, onPrev, onNext, onFull });
  keys.current = { onClose, onPrev, onNext, onFull };
  useEffect(() => {
    opener.current ??= document.activeElement as HTMLElement | null;
    const self = panel.current;
    lockBehind();
    heading.current?.focus({ preventScroll: true });
    function onKey(event: KeyboardEvent) {
      // A dialog, a menu or another panel on top handles its own keys.
      if (event.defaultPrevented || document.querySelector("dialog[open]")) return;
      if (openPanels().at(-1) !== self) return;
      const { onClose, onPrev, onNext, onFull } = keys.current;
      if (event.key === "Escape") onClose();
      else if (event.key === "Enter" && (event.metaKey || event.ctrlKey) && onFull) onFull();
      else if (typing(event.target)) return;
      else if (event.key === "ArrowUp" && onPrev && self?.contains(document.activeElement)) onPrev();
      else if (event.key === "ArrowDown" && onNext && self?.contains(document.activeElement)) onNext();
      else return;
      event.preventDefault();
    }
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      lockBehind();
      const lost = document.activeElement === document.body || self?.contains(document.activeElement);
      if (!lost) return;
      if (opener.current?.isConnected && opener.current !== document.body)
        opener.current.focus({ preventScroll: true });
      else openPanels().at(-1)?.querySelector<HTMLElement>("h2")?.focus({ preventScroll: true });
    };
  }, []);
  useEffect(() => {
    body.current?.scrollTo(0, 0);
  }, [at]);
  return (
    <>
      <div className="inspector-scrim" aria-hidden="true" onClick={onClose} />
      <aside
        ref={panel}
        className={`inspector ${wide ? "is-wide" : ""} ${page ? "is-page" : ""} ${full ? "is-full" : ""} ${roomy ? "is-roomy" : ""} ${className}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby={id}
      >
        <header className="inspector-head">
          {onBack && <IconButton icon="left" label="Back" className="inspector-back" onClick={onBack} />}
          {lead}
          {icon && (
            <span className="inspector-icon" aria-hidden="true">
              <Icon name={icon} size={16} />
            </span>
          )}
          <div className="inspector-title">
            <h2 id={id} ref={heading} tabIndex={-1}>
              {title}
            </h2>
            {sub && <p>{sub}</p>}
          </div>
          {status}
          <div className="inspector-tools">
            {(onPrev || onNext) && (
              <>
                <IconButton icon="up" label="Previous (↑)" disabled={!onPrev} onClick={onPrev} />
                <IconButton icon="down" label="Next (↓)" disabled={!onNext} onClick={onNext} />
              </>
            )}
            {onFull && <IconButton icon="share" label="Open full page (⌘ Enter)" onClick={onFull} />}
            {page && (
              <IconButton
                icon={full ? "shrink" : "expand"}
                label={full ? "Make the panel smaller" : "Widen the panel"}
                className="inspector-expand"
                aria-pressed={full}
                onClick={() => setFull(!full)}
              />
            )}
            <IconButton icon="close" label="Close (Esc)" onClick={onClose} />
          </div>
        </header>
        <Roomy value={roomy}>
          {bar}
          <div className="drawer-body" ref={body}>
            {children}
          </div>
          {footer && <footer className="inspector-foot">{footer}</footer>}
        </Roomy>
      </aside>
    </>
  );
}

/**
 * The page under an address that opens in the side panel, such as one owner or Settings. It is
 * the last ordinary page, so closing the panel leaves you where you were. On a direct link it
 * is the list the item belongs to.
 */
export function usePageUnder(path: string, inPanel: boolean, list: string) {
  const last = useRef<{ path: string; search: string } | null>(null);
  if (!inPanel) {
    // Which panel was open isn't part of the page.
    const search = new URLSearchParams(window.location.search);
    ["selected", "new", "as", "edit", "task"].forEach((name) => search.delete(name));
    last.current = { path, search: search.size ? `?${search}` : "" };
  }
  const under = last.current ?? { path: list, search: "" };
  return { path: under.path, close: () => navigate(under.path + under.search) };
}

/**
 * A form in the side panel: the fields scroll, and Cancel and the main action stay at the
 * bottom. Enter in a field submits. Pass footer to replace the buttons, such as after sending.
 */
export function FormPanel({
  title,
  icon = "plus",
  sub,
  submit,
  onSubmit,
  onClose,
  disabled = false,
  footer,
  wide,
  danger = false,
  cancel = "Cancel",
  extra,
  children,
}: {
  title: ReactNode;
  icon?: IconName;
  sub?: ReactNode;
  submit: string;
  onSubmit: () => void;
  onClose: () => void;
  disabled?: boolean;
  footer?: ReactNode;
  wide?: boolean;
  /** For changes that take something away: the button is red. */
  danger?: boolean;
  cancel?: string;
  /** A third action, at the start of the footer. */
  extra?: ReactNode;
  children: ReactNode;
}) {
  const form = useId();
  return (
    <Drawer
      title={title}
      icon={icon}
      sub={sub}
      onClose={onClose}
      wide={wide}
      footer={
        footer ?? (
          <>
            {extra}
            <div className="foot-actions">
              <Button variant="secondary" onClick={onClose}>
                {cancel}
              </Button>
              <Button type="submit" variant={danger ? "danger" : undefined} form={form} disabled={disabled}>
                {submit}
              </Button>
            </div>
          </>
        )
      }
    >
      <form
        id={form}
        className="panel-form"
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          if (!disabled) onSubmit();
        }}
      >
        {children}
      </form>
    </Drawer>
  );
}
function ModalDrawer({ title, status, onClose, footer, children }: DrawerProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();
  useEffect(() => {
    const dialog = ref.current!;
    const opener = document.activeElement as HTMLElement | null;
    dialog.showModal();
    return () => {
      dialog.close();
      opener?.focus();
    };
  }, []);
  return (
    <dialog
      ref={ref}
      className="drawer"
      aria-labelledby={id}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div>
        <header>
          <h2 id={id}>{title}</h2>
          {status}
          <IconButton icon="close" label="Close" onClick={onClose} />
        </header>
        <div className="drawer-body">{children}</div>
        {footer && <footer>{footer}</footer>}
      </div>
    </dialog>
  );
}

/** Page actions live in the page header that the shell draws. Screens send theirs here. */
export function PageActions({ children }: { children: ReactNode }) {
  const [slot, setSlot] = useState<HTMLElement | null>(null);
  useEffect(() => setSlot(document.getElementById("hq-page-actions")), []);
  return slot ? createPortal(children, slot) : null;
}
/** Extra context next to the page title, such as "3 arrivals · 2 departures". */
export function PageContext({ children }: { children: ReactNode }) {
  const [slot, setSlot] = useState<HTMLElement | null>(null);
  useEffect(() => setSlot(document.getElementById("hq-page-context")), []);
  return slot ? createPortal(children, slot) : null;
}

/* Status */
export type PillOption<T extends string> = {
  value: T;
  label: string;
  tone: Tone;
  icon: IconName;
  hint?: string;
};
/**
 * One interactive status. It replaces every select inside a card: the pill shows the state,
 * and opens a menu of the other states, each with a line on what it means.
 */
export function StatusPill<T extends string>({
  value,
  options,
  onChange,
  label,
}: {
  value: T;
  options: PillOption<T>[];
  onChange?: (value: T) => void;
  label: string;
}) {
  const current = options.find((one) => one.value === value) ?? options[0];
  const inside = (
    <>
      <Icon name={current.icon} size={14} />
      {current.label}
    </>
  );
  if (!onChange) return <span className={`status-pill tone-${current.tone}`}>{inside}</span>;
  return (
    <Menu
      className="status-menu"
      triggerClass={`status-pill tone-${current.tone}`}
      label={`${label}: ${current.label}. Change`}
      options={options
        .filter((one) => one.value !== value)
        .map((one) => ({
          label: one.label,
          meta: one.hint ?? "",
          onSelect: () => onChange(one.value),
        }))}
    >
      {inside}
      <Icon name="chevron" size={12} />
    </Menu>
  );
}

export type ReadyItem = {
  key: "id" | "payment" | "registration" | "cleaning";
  label: string;
  done: boolean;
  text: string;
  /** What to do about it, when something is left. */
  action?: string;
};
/** The four things a stay needs before the guest gets the keys. */
export function readinessOf(booking: Booking, tasks: Task[] = []): ReadyItem[] {
  const viaChannel = booking.channel === "airbnb" || booking.channel === "booking";
  const clean = tasks.find(
    (task) => task.unit === booking.unit && task.type === "Cleaning" && task.due === booking.start,
  );
  // A clean for a later arrival isn't due yet, so it doesn't count against the stay.
  const cleanDone =
    booking.start > 0 || !clean || clean.status === "Ready" || clean.status === "Inspected";
  return [
    {
      key: "id",
      label: "ID",
      done: booking.id === "approved",
      text: {
        missing: "Missing",
        uploaded: "Uploaded, to review",
        approved: "Approved",
        rejected: "Rejected, new one needed",
      }[booking.id],
      action: booking.id === "uploaded" ? "Review ID" : booking.id === "approved" ? undefined : "Request ID",
    },
    {
      key: "payment",
      label: "Payment",
      done: booking.paid,
      text: booking.paid
        ? viaChannel
          ? `Collected by ${channels[booking.channel].label}`
          : "Paid"
        : "Due",
      action: booking.paid ? undefined : "Send link",
    },
    {
      key: "registration",
      label: "Registration",
      done: booking.reg === "confirmed" || booking.reg === "submitted",
      text: {
        todo: "To submit",
        submitted: "Submitted",
        confirmed: "Registered",
        rejected: "Rejected",
      }[booking.reg],
      action: booking.reg === "todo" || booking.reg === "rejected" ? "Mark submitted" : undefined,
    },
    {
      key: "cleaning",
      label: "Cleaning",
      done: cleanDone,
      text: clean
        ? `${clean.status === "Inspected" ? "Ready" : clean.status} · ${clean.who}`
        : booking.start > 0
          ? `Scheduled for ${shortDay(booking.start)}`
          : "Ready",
    },
  ];
}
/** Four segments and a label. The tooltip lists each item, so colour never carries it alone. */
export function ReadinessMeter({
  booking,
  tasks,
  compact = false,
}: {
  booking: Booking;
  tasks?: Task[];
  compact?: boolean;
}) {
  const items = readinessOf(booking, tasks);
  const ready = items.filter(({ done }) => done).length;
  const id = useId();
  return (
    <span className={`readiness ${ready === 4 ? "is-ready" : ""}`} tabIndex={0} aria-describedby={id}>
      <span className="readiness-bar" aria-hidden="true">
        {items.map(({ key, done }) => (
          <i key={key} className={done ? "is-done" : ""} />
        ))}
      </span>
      <span className={compact ? "sr-only" : "readiness-label"}>
        {ready === 4 ? "Ready" : `${ready} of 4 ready`}
      </span>
      <span role="tooltip" id={id} className="readiness-tip">
        {items.map(({ key, label, done, text }) => (
          <span key={key}>
            <Icon name={done ? "check" : "clock"} size={12} />
            <b>{label}</b> {text}
          </span>
        ))}
      </span>
    </span>
  );
}

/** A small ring for validity, progress and health. */
export function Ring({
  value,
  size = 44,
  tone = "gold",
  children,
  label,
}: {
  value: number;
  size?: number;
  tone?: "gold" | "success" | "warning" | "error";
  children?: ReactNode;
  label?: string;
}) {
  const r = size / 2 - 4;
  const c = 2 * Math.PI * r;
  return (
    <span className={`hq-ring is-${tone}`} style={{ width: size, height: size }} role={label ? "img" : undefined} aria-label={label}>
      <svg width={size} height={size} aria-hidden="true">
        <circle cx={size / 2} cy={size / 2} r={r} />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          strokeDasharray={`${Math.max(0, Math.min(1, value)) * c} ${c}`}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
        />
      </svg>
      {children && <span aria-hidden={label ? true : undefined}>{children}</span>}
    </span>
  );
}

export function Confirm({
  title,
  action,
  danger = false,
  gold = false,
  disabled = false,
  onConfirm,
  onClose,
  children,
  keep = "Go back",
  panel,
}: {
  title: string;
  action: string;
  danger?: boolean;
  gold?: boolean;
  disabled?: boolean;
  onConfirm: () => void;
  onClose: () => void;
  children?: ReactNode;
  keep?: string;
  /** An icon here puts it in the side panel, for questions that come with fields to fill in. */
  panel?: IconName;
}) {
  if (panel)
    return (
      <FormPanel
        title={title}
        icon={panel}
        submit={action}
        cancel={keep}
        danger={danger}
        disabled={disabled}
        onSubmit={onConfirm}
        onClose={onClose}
      >
        {children}
      </FormPanel>
    );
  return (
    <Dialog title={title} onClose={onClose} className={danger ? "is-danger" : ""}>
      {children}
      <div className="dialog-actions">
        <Button variant="secondary" onClick={onClose}>
          {keep}
        </Button>
        <Button variant={gold ? "primary" : "dark"} disabled={disabled} onClick={onConfirm}>
          {action}
        </Button>
      </div>
    </Dialog>
  );
}
/** Asks before unsaved changes are lost. */
export function useGuard(dirty: boolean) {
  const [leaving, setLeaving] = useState<(() => void) | null>(null);
  const guard = (run: () => void) => (dirty ? setLeaving(() => run) : run());
  const ask = leaving && (
    <Confirm title="Leave without saving?" action="Leave" keep="Keep editing" onClose={() => setLeaving(null)} onConfirm={leaving}>
      <p>The changes you made here are not saved yet.</p>
    </Confirm>
  );
  return { guard, ask };
}
export function Switch({
  label,
  on,
  onChange,
}: {
  label: string;
  on: boolean;
  onChange: (on: boolean) => void;
}) {
  return (
    <button
      type="button"
      role="switch"
      className="switch"
      aria-checked={on}
      aria-label={label}
      onClick={() => onChange(!on)}
    />
  );
}

/** Fields that a role can read but not change, with the reason above them. */
export function LookOnly({ note, on = true, children }: { note: string; on?: boolean; children: ReactNode }) {
  if (!on) return children;
  return (
    <>
      <p className="inline-note look-note">
        <Icon name="lock" size={16} />
        {note}
      </p>
      <fieldset disabled className="look-only">
        {children}
      </fieldset>
    </>
  );
}

/* ID documents */
/** In place of a document, for roles without the permission to open IDs. */
export function NoDocuments() {
  return (
    <p className="inline-note">
      <Icon name="lock" size={16} />
      Your role can’t open IDs and passports.
    </p>
  );
}
/**
 * Blurred until someone gives a reason, and each reveal is written to the audit log. The image
 * is a drawn specimen: no real document is stored in this preview.
 */
export function SecureViewer({ booking }: { booking: Booking }) {
  const { record, update, may } = useHq();
  const [reason, setReason] = useState("");
  const [shown, setShown] = useState(false);
  const [zoom, setZoom] = useState(1);
  const [turn, setTurn] = useState(0);
  if (booking.id === "missing")
    return <Empty title="No document yet. Send a reminder and it will appear here." />;
  if (!may("ids")) return <NoDocuments />;
  return (
    <div className="secure-viewer" data-private>
      <div className="secure-image">
        <svg
          viewBox="0 0 400 260"
          role="img"
          aria-label={shown ? `Specimen passport for ${booking.guest}` : "Document, blurred"}
          className={shown ? "" : "is-blurred"}
          style={{ transform: `rotate(${turn}deg) scale(${zoom})` }}
        >
          <rect width="400" height="260" rx="10" fill="#e9e2d4" />
          <rect x="24" y="52" width="104" height="134" rx="4" fill="#c9bda6" />
          <circle cx="76" cy="102" r="26" fill="#a89a80" />
          <path d="M34 186c4-36 80-36 84 0z" fill="#a89a80" />
          <g fill="#1c1917" fontFamily="sans-serif">
            <text x="24" y="34" fontSize="15" fontWeight="700">
              PASSPORT
            </text>
            <text x="150" y="76" fontSize="11" opacity=".6">
              Name
            </text>
            <text x="150" y="94" fontSize="15">
              {booking.guest}
            </text>
            <text x="150" y="122" fontSize="11" opacity=".6">
              Nationality
            </text>
            <text x="150" y="140" fontSize="15">
              {booking.country}
            </text>
            <text x="150" y="168" fontSize="11" opacity=".6">
              Expires
            </text>
            <text x="150" y="186" fontSize="15">
              08 2031
            </text>
            <text x="24" y="226" fontSize="13" fontFamily="monospace">
              P&lt;SPECIMEN&lt;&lt;&lt;&lt;&lt;&lt;&lt;&lt;&lt;&lt;&lt;&lt;&lt;&lt;&lt;&lt;
            </text>
          </g>
          <text
            x="200"
            y="150"
            fontSize="54"
            fontWeight="700"
            fill="#b3382c"
            opacity=".22"
            textAnchor="middle"
            transform="rotate(-24 200 130)"
          >
            SPECIMEN
          </text>
        </svg>
      </div>
      {shown ? (
        <div className="viewer-tools">
          <IconButton
            icon="plus"
            label="Zoom in"
            onClick={() => setZoom(Math.min(2.5, zoom + 0.5))}
          />
          <IconButton
            icon="minus"
            label="Zoom out"
            onClick={() => setZoom(Math.max(1, zoom - 0.5))}
          />
          <IconButton icon="refresh" label="Rotate" onClick={() => setTurn(turn + 90)} />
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
              "Checking before approval",
              "Guest asked for help",
              "Building security request",
            ]}
            onChange={setReason}
          />
          <Button
            variant="secondary"
            disabled={!reason}
            onClick={() => {
              setShown(true);
              const what = `Viewed the ID of ${booking.guest}. Reason: ${reason.toLowerCase()}`;
              update(booking.ref, {}, what);
              if (!booking.ref) record(what);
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
