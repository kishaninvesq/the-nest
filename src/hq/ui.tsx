import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { Dialog } from "../controls";
import { save } from "../downloads";
import { Button, Icon, IconButton, type IconName } from "../nest";
import { channels, stageOf, stages, type Booking, type Channel, type Stage } from "./data";
import { useHq } from "./store";

type Tone = "success" | "warning" | "info" | "error" | "neutral";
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
    <Chip tone={tone} icon={icon}>
      {stages[stage]}
    </Chip>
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
export const Avatar = ({ name }: { name: string }) => (
  <span className="hq-avatar" aria-hidden="true">
    {initials(name)}
  </span>
);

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
}) {
  const [sort, setSort] = useState(initialSort);
  const [hidden, setHidden] = useState<string[]>([]);
  const [page, setPage] = useState(0);
  const [picked, setPicked] = useState<string[]>([]);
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
      {(file || chosen.length > 0) && (
        <div className={`table-bar ${chosen.length ? "has-picked" : ""}`}>
          {chosen.length > 0 && bulk ? (
            <>
              <p role="status">{chosen.length} selected</p>
              {bulk(chosen, () => setPicked([]))}
              <button type="button" className="hq-link" onClick={() => setPicked([])}>
                Clear
              </button>
            </>
          ) : (
            <p>{rows.length} in total</p>
          )}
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
              <Button variant="secondary" onClick={exportCsv}>
                <Icon name="download" size={16} />
                Export CSV
              </Button>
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
            {shown.map((row) => (
              <tr
                key={id(row)}
                className={picked.includes(id(row)) ? "is-picked" : ""}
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
                {visible.map((column) => (
                  <td key={column.key} className={column.end ? "end" : ""}>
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
/** Slides in from the side and keeps the page behind visible for context. */
export function Drawer({
  title,
  status,
  onClose,
  footer,
  children,
}: {
  title: ReactNode;
  status?: ReactNode;
  onClose: () => void;
  footer?: ReactNode;
  children: ReactNode;
}) {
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
}) {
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

/* ID documents */
/**
 * Blurred until someone gives a reason, and each reveal is written to the audit log. The image
 * is a drawn specimen: no real document is stored in this preview.
 */
export function SecureViewer({ booking }: { booking: Booking }) {
  const { record, update } = useHq();
  const [reason, setReason] = useState("");
  const [shown, setShown] = useState(false);
  const [zoom, setZoom] = useState(1);
  const [turn, setTurn] = useState(0);
  if (booking.id === "missing")
    return <Empty title="No document yet. Send a reminder and it will appear here." />;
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
