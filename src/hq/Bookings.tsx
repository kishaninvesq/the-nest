import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { addDays, dayKey, monthName, startOfMonth } from "../booking";
import { Button, Icon, IconButton } from "../nest";
import { Menu } from "../controls";
import { Link, navigate } from "../router";
import {
  aed,
  aed2,
  channels,
  endOf,
  fromInput,
  fullDay,
  inputDay,
  isSale,
  plural,
  priceRows,
  refundIfCancelled,
  shortDay,
  stageOf,
  stages,
  TODAY,
  terms,
  totalOf,
  unitById,
  units,
  type Booking,
  type Channel,
  type Stage,
  day,
  monthOf,
  permitState,
  sellingChannels,
} from "./data";
import { rateFor } from "./rates";
import { BookingOwnerCard } from "./OwnerAdmin";
import { useHq } from "./store";
import { unitName } from "./Timeline";
import {
  Avatar,
  ChannelBadge,
  Chip,
  Choose,
  Confirm,
  DataTable,
  Drawer,
  Facts,
  IdChip,
  Input,
  PaidChip,
  RegChip,
  SecureViewer,
  StageChip,
  Tabs,
  type Column,
  Flag,
  PageActions,
  readinessOf,
  ReadinessMeter,
  UnitThumb,
  Card,
  Empty,
} from "./ui";

const views = ["All", "Arriving this week", "Awaiting ID", "Unpaid", "By owner", "Cancelled"] as const;
type View = (typeof views)[number];
const inView: Record<View, (booking: Booking) => boolean> = {
  All: () => true,
  "Arriving this week": (one) => one.state === "active" && one.start >= 0 && one.start < 7,
  "Awaiting ID": (one) => stageOf(one) === "awaiting",
  Unpaid: (one) => one.state === "active" && !one.paid,
  "By owner": () => true,
  Cancelled: (one) => one.state !== "active",
};
type Saved = {
  name: string;
  unit: string;
  channel: Channel | "";
  stage: Stage | "";
  paid: "" | "paid" | "unpaid";
  idState: "" | Booking["id"];
  dateFrom: string;
  dateTo: string;
};

function FilterSelect<T extends string>({
  label,
  value,
  options,
  onChange,
  all,
}: {
  label: string;
  value: T | "";
  options: { value: T; label: string }[];
  onChange: (value: T | "") => void;
  all: string;
}) {
  const current = options.find((one) => one.value === value);
  return (
    <div className="filter-field">
      <span className="filter-label">{label}</span>
      <Menu
        label={`${label}: ${current?.label ?? all}`}
        className="filter-menu"
        triggerClass={`filter-control ${current ? "is-set" : ""}`}
        options={[
          { label: all, meta: value ? "" : "✓", onSelect: () => onChange("") },
          ...options.map((one) => ({
            label: one.label,
            meta: one.value === value ? "✓" : "",
            onSelect: () => onChange(one.value),
          })),
        ]}
      >
        <span className="filter-value">{current?.label ?? all}</span>
        <span className="filter-caret" aria-hidden="true">
          <Icon name="chevron" size={12} />
        </span>
      </Menu>
    </div>
  );
}

function DateRangeField({
  dateFrom,
  dateTo,
  onChange,
}: {
  dateFrom: string;
  dateTo: string;
  onChange: (from: string, to: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [month, setMonth] = useState(() => {
    if (dateFrom) {
      const [y, m] = dateFrom.split("-").map(Number);
      return new Date(y, m - 1, 1);
    }
    return startOfMonth(TODAY);
  });
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const outside = (event: PointerEvent) => {
      if (!box.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKey = (event: globalThis.KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("pointerdown", outside);
    window.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", outside);
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const todayKey = inputDay(0);
  const hasValue = !!(dateFrom || dateTo);
  const summary =
    dateFrom && dateTo
      ? dateFrom === dateTo
        ? shortDay(fromInput(dateFrom))
        : `${shortDay(fromInput(dateFrom))} – ${shortDay(fromInput(dateTo))}`
      : dateFrom
        ? `From ${shortDay(fromInput(dateFrom))}`
        : "Select date range";

  const presets: [string, number, number][] = [
    ["Today", 0, 0],
    ["Next 7 days", 0, 6],
    ["Next 30 days", 0, 29],
    ["Last 30 days", -30, 0],
  ];
  const daysInMonth = addDays(startOfMonth(month, 1), -1).getDate();
  const leading = (month.getDay() + 6) % 7;

  function pickDay(key: string) {
    if (!dateFrom || (dateFrom && dateTo)) {
      onChange(key, "");
      return;
    }
    if (key < dateFrom) {
      onChange(key, dateFrom);
    } else {
      onChange(dateFrom, key);
    }
  }

  return (
    <div className="filter-field filter-date-field" ref={box}>
      <span className="filter-label">Date range</span>
      <div className="filter-date-wrap">
        <button
          type="button"
          className={`filter-control filter-date-trigger ${hasValue ? "is-set" : ""}`}
          aria-expanded={open}
          onClick={() => setOpen((was) => !was)}
        >
          <Icon name="calendar" size={15} />
          <span className={`filter-value ${hasValue ? "" : "is-placeholder"}`}>{summary}</span>
          {!hasValue && (
            <span className="filter-caret" aria-hidden="true">
              <Icon name="chevron" size={12} />
            </span>
          )}
        </button>
        {hasValue && (
          <button
            type="button"
            className="filter-date-clear"
            aria-label="Clear date range"
            onClick={() => onChange("", "")}
          >
            <Icon name="close" size={12} />
          </button>
        )}
        {open && (
          <div className="date-range-popover" role="dialog" aria-label="Choose date range">
            <div className="date-presets">
              {presets.map(([label, fromOff, toOff]) => {
                const f = inputDay(fromOff);
                const t = inputDay(toOff);
                const active = dateFrom === f && dateTo === t;
                return (
                  <button
                    key={label}
                    type="button"
                    className={active ? "is-active" : ""}
                    onClick={() => {
                      onChange(f, t);
                      setMonth(startOfMonth(day(fromOff)));
                    }}
                  >
                    {label}
                  </button>
                );
              })}
            </div>
            <div className="date-cal-head">
              <IconButton
                icon="left"
                label="Previous month"
                onClick={() => setMonth(startOfMonth(month, -1))}
              />
              <strong>{monthName(month)}</strong>
              <IconButton
                icon="right"
                label="Next month"
                onClick={() => setMonth(startOfMonth(month, 1))}
              />
            </div>
            <div className="date-cal-grid">
              {["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"].map((d) => (
                <span key={d} className="date-cal-weekday">
                  {d}
                </span>
              ))}
              {Array.from({ length: leading }, (_, i) => (
                <span key={`b-${i}`} />
              ))}
              {Array.from({ length: daysInMonth }, (_, i) => {
                const current = addDays(month, i);
                const key = dayKey(current);
                const edge = key === dateFrom || key === dateTo;
                const between = !!(dateFrom && dateTo && key > dateFrom && key < dateTo);
                const isToday = key === todayKey;
                return (
                  <button
                    key={key}
                    type="button"
                    className={`date-cal-day ${edge ? "is-edge" : ""} ${between ? "is-in-range" : ""} ${isToday ? "is-today" : ""}`}
                    aria-pressed={edge}
                    onClick={() => pickDay(key)}
                  >
                    {i + 1}
                  </button>
                );
              })}
            </div>
            <div className="date-cal-foot">
              <span>{dateFrom && !dateTo ? "Pick end date" : summary}</span>
              <div>
                {hasValue && (
                  <button type="button" className="hq-link" onClick={() => onChange("", "")}>
                    Clear
                  </button>
                )}
                <Button variant="primary" onClick={() => setOpen(false)}>
                  Done
                </Button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export function Bookings() {
  const { bookings, may, setOpen, open, say, showToast, remind, tasks, flow: owned } = useHq();
  const [owner, setOwner] = useState("");
  const ownerIdOf = (unit: string) => owned.listings.find((one) => one.unitId === unit)?.ownerId ?? unitById(unit).owner.id;
  const ownerNameOf = (unit: string) => owned.accounts.find((one) => one.id === ownerIdOf(unit))?.name ?? unitById(unit).owner.name;
  const [view, setView] = useState<string>("All");
  const [saved, setSaved] = useState<Saved[]>([]);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [term, setTerm] = useState("");
  const [unit, setUnit] = useState("");
  const [channel, setChannel] = useState<Channel | "">("");
  const [stage, setStage] = useState<Stage | "">("");
  const [paid, setPaid] = useState<"" | "paid" | "unpaid">("");
  const [idState, setIdState] = useState<"" | Booking["id"]>("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const search = useRef<HTMLInputElement>(null);
  useEffect(() => {
    const keys = (event: KeyboardEvent) => {
      if (event.key.toLowerCase() !== "f" || !(event.metaKey || event.ctrlKey)) return;
      event.preventDefault();
      search.current?.focus();
    };
    window.addEventListener("keydown", keys);
    return () => window.removeEventListener("keydown", keys);
  }, []);
  const sales = bookings.filter(isSale);
  const custom = saved.find((one) => one.name === view);
  const test = (one: Booking) => (custom ? true : inView[view as View](one));
  // Today and what's next come first, then past stays, newest first.
  const inOrder = [...sales].sort((a, b) => {
    const [x, y] = [a.start >= 0, b.start >= 0];
    return x !== y ? (x ? -1 : 1) : x ? a.start - b.start : b.start - a.start;
  });
  const fromOffset = dateFrom ? fromInput(dateFrom) : null;
  const toOffset = dateTo ? fromInput(dateTo) : null;
  const rows = inOrder.filter(
    (one) =>
      test(one) &&
      (!unit || one.unit === unit) &&
      (!owner || ownerIdOf(one.unit) === owner) &&
      (!channel || one.channel === channel) &&
      (!stage || stageOf(one) === stage) &&
      (!paid || (paid === "paid" ? one.paid : !one.paid)) &&
      (!idState || one.id === idState) &&
      (fromOffset === null || endOf(one) > fromOffset) &&
      (toOffset === null || one.start <= toOffset) &&
      `${one.ref} ${one.guest}`.toLowerCase().includes(term.trim().toLowerCase()),
  );
  const arrivals = new Map<number, number>();
  rows.forEach((one) => arrivals.set(one.start, (arrivals.get(one.start) ?? 0) + 1));
  const groupOf = (one: Booking) =>
    one.start >= 0
      ? `${fullDay(one.start).replace(/ \d{4}$/, "")}${one.start === 0 ? " (today)" : ""} · ${plural(arrivals.get(one.start) ?? 0, "arrival")}`
      : `Earlier · ${monthOf(day(one.start))}`;
  if (view === "By owner") rows.sort((a, b) => ownerNameOf(a.unit).localeCompare(ownerNameOf(b.unit)) || a.start - b.start);
  const refs = rows.map(({ ref }) => ref);
  const upcoming = (one: Booking) => one.state === "active" && !one.in && !one.out && endOf(one) > 0;
  const columns: Column<Booking>[] = [
    {
      key: "guest",
      label: "Guest",
      sort: (one) => one.guest,
      text: (one) => one.guest,
      cell: (one) => (
        <span className="with-avatar">
          <Avatar name={one.guest} />
          <span className="cell-two">
            <span>
              {one.guest} <Flag code={one.country} />
            </span>
            <span className="mono">{one.ref}</span>
          </span>
        </span>
      ),
    },
    {
      key: "unit",
      label: "Unit",
      cell: (one) => (
        <span className="unit-cell">
          <UnitThumb unit={unitById(one.unit)} square />
          {unitById(one.unit).code}
        </span>
      ),
      sort: (one) => one.unit,
      text: (one) => unitById(one.unit).code,
    },
    {
      key: "owner",
      label: "Owner",
      cell: (one) => (
        <span className="with-avatar">
          <Avatar name={ownerNameOf(one.unit)} size={24} />
          {ownerNameOf(one.unit)}
        </span>
      ),
      sort: (one) => ownerNameOf(one.unit),
      text: (one) => ownerNameOf(one.unit),
    },
    {
      key: "start",
      label: "Stay",
      cell: (one) => (
        <span className="cell-two">
          <span>
            {shortDay(one.start)} → {shortDay(endOf(one))}
          </span>
          <span>{plural(one.nights, "night")}</span>
        </span>
      ),
      sort: (one) => one.start,
      text: (one) => `${fullDay(one.start)} to ${fullDay(endOf(one))}`,
    },
    {
      key: "channel",
      label: "Channel",
      cell: (one) => <ChannelBadge channel={one.channel} />,
      sort: (one) => one.channel,
      text: (one) => channels[one.channel].label,
    },
    {
      key: "total",
      label: "Total",
      end: true,
      cell: (one) => aed(totalOf(one)),
      sort: totalOf,
      text: totalOf,
    },
    {
      key: "ready",
      label: "Readiness",
      cell: (one) =>
        upcoming(one) ? <ReadinessMeter booking={one} tasks={tasks} /> : <small>—</small>,
      sort: (one) => readinessOf(one, tasks).filter(({ done }) => done).length,
      text: (one) =>
        readinessOf(one, tasks)
          .map(({ label, text }) => `${label}: ${text}`)
          .join("; "),
    },
    {
      key: "stage",
      label: "Status",
      cell: (one) => <StageChip booking={one} />,
      sort: (one) => stageOf(one),
      text: (one) => stages[stageOf(one)],
    },
  ];
  const idLabels: Record<Booking["id"], string> = {
    approved: "ID approved",
    uploaded: "ID to review",
    missing: "ID missing",
    rejected: "ID rejected",
  };
  const filtered = !!(unit || owner || channel || stage || paid || idState || dateFrom || dateTo);
  const activeFilters = [unit, owner, channel, stage, paid, idState, dateFrom || dateTo].filter(Boolean).length;
  const hasAny = activeFilters > 0 || !!term.trim();
  function clearFilters() {
    setTerm("");
    setOwner("");
    setUnit("");
    setChannel("");
    setStage("");
    setPaid("");
    setIdState("");
    setDateFrom("");
    setDateTo("");
  }
  return (
    <div className="hq-stack">
      {may("bookings.add") && (
        <PageActions>
          <Button onClick={() => navigate("/hq/bookings/new")}>
            <Icon name="plus" size={16} />
            Add booking
          </Button>
        </PageActions>
      )}
      <div className="view-row">
        <Tabs
          label="Saved views"
          tabs={[...views, ...saved.map(({ name }) => name)]}
          value={view}
          onChange={(next) => {
            setView(next);
            const pick = saved.find((one) => one.name === next);
            setUnit(pick?.unit ?? "");
            setChannel(pick?.channel ?? "");
            setStage(pick?.stage ?? "");
            setPaid(pick?.paid ?? "");
            setIdState(pick?.idState ?? "");
            setDateFrom(pick?.dateFrom ?? "");
            setDateTo(pick?.dateTo ?? "");
          }}
          counts={Object.fromEntries(
            views.map((one) => [one, sales.filter(inView[one]).length]),
          )}
        />
        <div className="view-tools">
          <label className="search-box view-search">
            <span className="sr-only">Search by guest or reference</span>
            <Icon name="search" size={15} />
            <input
              ref={search}
              type="search"
              placeholder="Guest or reference"
              value={term}
              onChange={(event) => setTerm(event.target.value)}
            />
            <kbd aria-hidden="true">⌘F</kbd>
          </label>
          <button
            type="button"
            className={`filter-toggle ${filtersOpen || activeFilters > 0 ? "is-active" : ""}`}
            aria-expanded={filtersOpen}
            aria-controls="bookings-filters"
            onClick={() => setFiltersOpen((was) => !was)}
          >
            <Icon name="filter" size={14} />
            <span>Filters</span>
            {activeFilters > 0 && <span className="count">{activeFilters}</span>}
          </button>
          {filtered && (
            <Button
              variant="secondary"
              onClick={() => {
                const name = [
                  unit && unitById(unit).code,
                  channel && channels[channel].label,
                  paid && (paid === "paid" ? "Paid" : "Unpaid"),
                  stage && stages[stage],
                  idState && idLabels[idState],
                  (dateFrom || dateTo) && `${dateFrom || "…"}–${dateTo || "…"}`,
                ]
                  .filter(Boolean)
                  .join(", ");
                setSaved([
                  ...saved.filter((one) => one.name !== name),
                  { name, unit, channel, stage, paid, idState, dateFrom, dateTo },
                ]);
                setView(name);
                showToast({ message: `Saved the view “${name}”` });
              }}
            >
              <Icon name="plus" size={14} />
              Save view
            </Button>
          )}
          {hasAny && (
            <button type="button" className="hq-link" onClick={clearFilters}>
              Clear all
            </button>
          )}
        </div>
      </div>
      {filtersOpen && (
        <section id="bookings-filters" className="filter-panel" aria-label="Booking filters">
          <div className="filter-grid">
            <FilterSelect
              label="Unit"
              all="All Units"
              value={unit}
              options={units.map(({ id, code }) => ({ value: id, label: code }))}
              onChange={setUnit}
            />
            <FilterSelect
              label="Owner"
              all="All Owners"
              value={owner}
              options={owned.accounts
                .filter((one) => owned.listings.some((listing) => listing.ownerId === one.id && listing.unitId))
                .map((one) => ({ value: one.id, label: one.name }))}
              onChange={setOwner}
            />
            <FilterSelect
              label="Channel"
              all="All Channels"
              value={channel}
              options={sellingChannels.map((value) => ({ value, label: channels[value].label }))}
              onChange={setChannel}
            />
            <FilterSelect
              label="Payment status"
              all="All Payment Statuses"
              value={paid}
              options={[
                { value: "paid", label: "Paid" },
                { value: "unpaid", label: "Unpaid" },
              ]}
              onChange={setPaid}
            />
            <FilterSelect
              label="Booking status"
              all="All Statuses"
              value={stage}
              options={(Object.keys(stages) as Stage[]).map((value) => ({
                value,
                label: stages[value],
              }))}
              onChange={setStage}
            />
            <FilterSelect
              label="ID status"
              all="All ID Statuses"
              value={idState}
              options={(Object.keys(idLabels) as Booking["id"][]).map((value) => ({
                value,
                label: idLabels[value],
              }))}
              onChange={setIdState}
            />
            <DateRangeField
              dateFrom={dateFrom}
              dateTo={dateTo}
              onChange={(from, to) => {
                setDateFrom(from);
                setDateTo(to);
              }}
            />
          </div>
        </section>
      )}
      <DataTable
        key={view}
        caption="Bookings"
        file="nest-bookings"
        rows={rows}
        columns={columns}
        id={(one) => one.ref}
        selected={open?.ref}
        group={view === "Cancelled" ? undefined : view === "By owner" ? (one) => ownerNameOf(one.unit) : groupOf}
        initialSort=""
        onOpen={(one) => setOpen({ ref: one.ref, list: refs })}
        openLabel={(one) => `booking ${one.ref}, ${one.guest}`}
        empty="No bookings match. Try a wider filter."
        bulk={!may("inbox.reply") ? undefined : (picked, clear) => (
          <>
            <Button
              variant="secondary"
              onClick={() => {
                picked.forEach((one) =>
                  say(one.guest, {
                    from: "team",
                    text: "Hello from The Nest. Here’s an update about your stay.",
                    at: "Now",
                  }),
                );
                showToast({ message: `Message sent to ${plural(picked.length, "guest")}` });
                clear();
              }}
            >
              <Icon name="chat" size={14} />
              Message
            </Button>
            <Button
              variant="secondary"
              disabled={!picked.some(({ id }) => id === "missing" || id === "rejected")}
              title={
                picked.some(({ id }) => id === "missing" || id === "rejected")
                  ? undefined
                  : "Everyone selected has already sent an ID"
              }
              onClick={() => {
                const due = picked.filter(({ id }) => id === "missing" || id === "rejected");
                due.forEach(remind);
                showToast({ message: `ID reminder sent to ${plural(due.length, "guest")}` });
                clear();
              }}
            >
              <Icon name="document" size={14} />
              Send ID reminder
            </Button>
          </>
        )}
      />
    </div>
  );
}

/** Used by the Modify button and after a drag on the calendar, so both do exactly the same thing. */
export function ModifyDialog({
  booking,
  start,
  nights,
  onClose,
}: {
  booking: Booking;
  start?: number;
  nights?: number;
  onClose: () => void;
}) {
  const { update, clash, showToast } = useHq();
  const [unit, setUnit] = useState(booking.unit);
  const [from, setFrom] = useState(start ?? booking.start);
  const [length, setLength] = useState(nights ?? booking.nights);
  const next = {
    ...booking,
    unit,
    start: from,
    nights: length,
    rate: unit === booking.unit ? booking.rate : unitById(unit).rate,
  };
  const difference = totalOf(next) - totalOf(booking);
  const blocked = clash(unit, from, length, booking.ref);
  const same = unit === booking.unit && from === booking.start && length === booking.nights;
  const viaChannel = booking.channel === "airbnb" || booking.channel === "booking";
  return (
    <Confirm
      panel="calendar"
      title={`Change ${booking.guest}’s stay`}
      action="Save changes"
      disabled={!!blocked || same || length < 1}
      onClose={onClose}
      onConfirm={() => {
        update(
          booking.ref,
          { unit, start: from, nights: length, rate: next.rate, conflict: false },
          `Changed the stay to ${unitById(unit).code}, ${shortDay(from)} – ${shortDay(from + length)}`,
        );
        showToast({
          message: "Booking changed",
          action: {
            label: "Undo",
            run: () =>
              update(
                booking.ref,
                {
                  unit: booking.unit,
                  start: booking.start,
                  nights: booking.nights,
                  rate: booking.rate,
                  conflict: booking.conflict,
                },
                "Undid the change",
              ),
          },
        });
        onClose();
      }}
    >
      <div className="form-grid">
        <Choose
          label="Unit"
          value={unit}
          options={units.map(({ id, code }) => ({ value: id, label: code }))}
          onChange={setUnit}
        />
        <Input label="Check-in">
          {(id) => (
            <input
              id={id}
              type="date"
              value={inputDay(from)}
              onChange={(event) => event.target.value && setFrom(fromInput(event.target.value))}
            />
          )}
        </Input>
        <Input label="Nights">
          {(id) => (
            <input
              id={id}
              type="number"
              min={1}
              max={60}
              value={length}
              onChange={(event) => setLength(Math.max(1, Number(event.target.value)))}
            />
          )}
        </Input>
      </div>
      <Facts
        rows={[
          [
            "Was",
            `${unitById(booking.unit).code}, ${fullDay(booking.start)} → ${fullDay(endOf(booking))}`,
          ],
          ["Now", `${unitById(unit).code}, ${fullDay(from)} → ${fullDay(from + length)}`],
          [
            "Price",
            difference === 0
              ? "No change"
              : difference > 0
                ? `${aed(difference)} more to pay`
                : `${aed(-difference)} to refund`,
          ],
        ]}
      />
      {blocked && (
        <p className="inline-note tone-error" role="alert">
          <Icon name="alert" size={16} />
          {unitById(unit).code} is taken on those nights by {blocked.guest}.
        </p>
      )}
      {viaChannel && (
        <p className="inline-note tone-warning">
          <Icon name="info" size={16} />
          Changes to {channels[booking.channel].label} bookings must also be made on{" "}
          {channels[booking.channel].label}.
        </p>
      )}
    </Confirm>
  );
}

function CancelDialog({ booking, onClose }: { booking: Booking; onClose: () => void }) {
  const { update, showToast } = useHq();
  const policy = refundIfCancelled(booking);
  const [amount, setAmount] = useState(policy);
  const [reason, setReason] = useState("");
  const changed = amount !== policy;
  return (
    <Confirm
      danger
      panel="close"
      title="Cancel this booking?"
      action="Cancel booking"
      keep="Keep booking"
      disabled={changed && !reason.trim()}
      onClose={onClose}
      onConfirm={() => {
        update(
          booking.ref,
          { state: "cancelled", conflict: false },
          `Cancelled the booking. Refund ${aed(amount)}${changed ? `, changed from policy: ${reason}` : ""}`,
        );
        showToast({ message: `Booking cancelled. Refund of ${aed(amount)} started.` });
        onClose();
      }}
    >
      <p>
        {booking.guest}, {unitById(booking.unit).code}, {shortDay(booking.start)} –{" "}
        {shortDay(endOf(booking))}. The policy refund today is <strong>{aed(policy)}</strong> of{" "}
        {aed(totalOf(booking))}.
      </p>
      <div className="form-grid">
        <Input label="Refund (AED)">
          {(id) => (
            <input
              id={id}
              type="number"
              min={0}
              max={totalOf(booking)}
              value={amount}
              onChange={(event) =>
                setAmount(Math.min(totalOf(booking), Math.max(0, Number(event.target.value))))
              }
            />
          )}
        </Input>
        {changed && (
          <Input label="Reason for a different amount">
            {(id) => (
              <input id={id} value={reason} onChange={(event) => setReason(event.target.value)} />
            )}
          </Input>
        )}
      </div>
    </Confirm>
  );
}

function CaptureDialog({ booking, onClose }: { booking: Booking; onClose: () => void }) {
  const { update, showToast } = useHq();
  const [amount, setAmount] = useState(200);
  const [reason, setReason] = useState("");
  return (
    <Confirm
      danger
      panel="wallet"
      title="Capture from the deposit"
      action={`Capture ${aed(amount)}`}
      disabled={!reason.trim() || amount < 1 || amount > terms.deposit}
      onClose={onClose}
      onConfirm={() => {
        update(
          booking.ref,
          { deposit: "partly", captured: amount },
          `Captured ${aed(amount)} from the deposit: ${reason}`,
        );
        showToast({ message: `${aed(amount)} captured. The rest is released.` });
        onClose();
      }}
    >
      <p>The guest is told the amount and the reason. The rest of the hold is released.</p>
      <div className="form-grid">
        <Input label={`Amount, up to ${aed(terms.deposit)}`}>
          {(id) => (
            <input
              id={id}
              type="number"
              min={1}
              max={terms.deposit}
              value={amount}
              onChange={(event) => setAmount(Number(event.target.value))}
            />
          )}
        </Input>
        <Input label="What happened? (required)">
          {(id) => (
            <textarea id={id} value={reason} onChange={(event) => setReason(event.target.value)} />
          )}
        </Input>
      </div>
    </Confirm>
  );
}

/** Approve or reject an uploaded ID. Shared by the drawer, the review queue and the mobile app. */
export function IdDecision({ booking }: { booking: Booking }) {
  const { update, say, showToast, setOpen, may } = useHq();
  const [rejecting, setRejecting] = useState(false);
  const [reason, setReason] = useState("");
  // Nobody can approve a document they aren't allowed to open.
  if (booking.id !== "uploaded" || !may("compliance.approve") || !may("ids")) return null;
  return rejecting ? (
    <div className="decision">
      <Choose
        label="Why is it rejected?"
        value={reason}
        options={[
          { value: "", label: "Choose a reason" },
          "Blurry",
          "Expired",
          "Name doesn’t match",
          "Wrong document",
        ]}
        onChange={setReason}
      />
      <Button variant="secondary" onClick={() => setRejecting(false)}>
        Go back
      </Button>
      <Button
        variant="dark"
        disabled={!reason}
        onClick={() => {
          update(
            booking.ref,
            { id: "rejected", idReason: reason },
            `Rejected the ID: ${reason.toLowerCase()}`,
          );
          say(booking.guest, {
            from: "team",
            text: `We couldn’t use that ID (${reason.toLowerCase()}). Please upload it again when you can.`,
            at: "Now",
          });
          showToast({ message: `${booking.guest} has been asked to upload again` });
        }}
      >
        Reject and ask again
      </Button>
    </div>
  ) : (
    <div className="decision">
      <Button
        onClick={() => {
          update(booking.ref, { id: "approved" }, "Approved the ID");
          showToast(
            may("compliance.register")
              ? {
                  message: "ID approved. Next: registration",
                  action: {
                    label: "Submit registration",
                    run: () => setOpen({ ref: booking.ref, tab: "Guests & ID" }),
                  },
                }
              : { message: "ID approved" },
          );
        }}
      >
        Approve ID
      </Button>
      <Button variant="secondary" onClick={() => setRejecting(true)}>
        Reject
      </Button>
    </div>
  );
}
export function RegistrationForm({ booking }: { booking: Booking }) {
  const { update, showToast } = useHq();
  const [reference, setReference] = useState("");
  if (booking.reg !== "todo" && booking.reg !== "rejected") return null;
  if (booking.id !== "approved")
    return <p className="card-note">Approve the ID before submitting the registration.</p>;
  return (
    <form
      className="decision"
      onSubmit={(event) => {
        event.preventDefault();
        update(
          booking.ref,
          { reg: "submitted", regRef: reference.trim() },
          `Submitted the registration, reference ${reference.trim()}`,
        );
        showToast({ message: "Registration marked as submitted" });
      }}
    >
      <Input label="Submission reference">
        {(id) => (
          <input
            id={id}
            required
            placeholder="From the registration system"
            value={reference}
            onChange={(event) => setReference(event.target.value)}
          />
        )}
      </Input>
      <Button type="submit" variant="dark">
        Mark submitted
      </Button>
    </form>
  );
}

const tabs = ["Overview", "Guests & ID", "Messages", "Activity"] as const;
type BookingTab = (typeof tabs)[number];
/** IDs belong to Compliance and messages to the Inbox, so those tabs follow the role’s screens. */
function useBookingTabs() {
  const { opens } = useHq();
  return tabs.filter((one) => (one === "Guests & ID" ? opens("compliance") : one !== "Messages" || opens("inbox")));
}
/** Older links still ask for the Payments tab. Money now lives on the overview. */
const tabFor = (start?: string): BookingTab =>
  start === "Payments" ? "Overview" : (tabs.find((one) => one === start) ?? "Overview");
const noYear = (offset: number) => fullDay(offset).replace(/ \d{4}$/, "");

/** Price lines and the total, with the refund if it were cancelled today. */
export function PriceBreakdown({ booking }: { booking: Booking }) {
  return (
    <>
      <dl className="price-list">
        {priceRows(booking).map(({ label, amount }) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{aed2(amount)}</dd>
          </div>
        ))}
        <div className="is-total">
          <dt>Total</dt>
          <dd>{aed2(totalOf(booking))}</dd>
        </div>
      </dl>
      {booking.state === "active" && (
        <p className="inline-note">
          <Icon name="info" size={16} />
          {refundIfCancelled(booking) > 0
            ? `Cancelled today, the guest gets ${aed(refundIfCancelled(booking))} back under the policy.`
            : "Cancelled today, the guest gets no refund under the policy."}
        </p>
      )}
    </>
  );
}

const viaChannel = (booking: Booking) =>
  booking.channel === "airbnb" || booking.channel === "booking";
/** The payment, said plainly: who collected it, and whether anything is still due. */
function PaymentCard({ booking }: { booking: Booking }) {
  const { update, say, showToast, may } = useHq();
  return (
    <section className="sub-card">
      <header>
        <h3>Payment</h3>
        {booking.paid ? (
          <Chip tone="success" icon="check">
            {viaChannel(booking)
              ? `Collected by ${channels[booking.channel].label}`
              : "Charged by The Nest"}
          </Chip>
        ) : (
          <Chip tone="warning" icon="wallet">
            Due
          </Chip>
        )}
      </header>
      <p className="card-note">
        {booking.paid
          ? viaChannel(booking)
            ? `${channels[booking.channel].label} took the guest’s payment and pays it out to The Nest. Nothing to collect here.`
            : `${aed(totalOf(booking))} charged through The Nest’s card gateway.`
          : `${aed(totalOf(booking))} is still due. Dates are held for 24 hours after a link is sent.`}
      </p>
      {!booking.paid && booking.state === "active" && may("bookings.pay") && (
        <div className="decision">
          <Button
            variant="secondary"
            onClick={() => {
              say(booking.guest, {
                from: "team",
                text: "Here’s your secure payment link. Your dates are held for 24 hours.",
                at: "Now",
              });
              update(booking.ref, {}, "Sent a payment link");
              showToast({ message: "Payment link sent" });
            }}
          >
            Send payment link
          </Button>
          <Button
            variant="ghost"
            onClick={() => update(booking.ref, { paid: true }, "Marked as paid")}
          >
            Mark as paid
          </Button>
        </div>
      )}
    </section>
  );
}

/** A hold is not money in or out: it shows on its own, never as a payment. */
export function DepositCard({ booking }: { booking: Booking }) {
  const { update, showToast, may } = useHq();
  const [capturing, setCapturing] = useState(false);
  const releaseOn = endOf(booking) + terms.releaseDays;
  const look = {
    none: ["neutral", "lock", "No hold placed"],
    held: ["info", "lock", `Holding ${aed(terms.deposit)}`],
    released: ["success", "check", "Released to the guest"],
    partly: ["warning", "wallet", `${aed(booking.captured ?? 0)} captured, rest released`],
  } as const;
  const [tone, icon, label] = look[booking.deposit];
  return (
    <section className="sub-card">
      <header>
        <h3>Deposit hold</h3>
        <Chip tone={tone} icon={icon}>
          {label}
        </Chip>
      </header>
      <p className="card-note">
        {booking.deposit === "held"
          ? `A ${aed(terms.deposit)} hold on the guest’s card. It isn’t charged. It releases on ${fullDay(releaseOn)} unless you capture part of it.`
          : booking.deposit === "none"
            ? `A ${aed(terms.deposit)} hold is placed at check-in and released ${terms.releaseDays} days after checkout.`
            : "Nothing is held on the guest’s card now."}
      </p>
      {booking.state === "active" && (may("bookings.deposits") || may("bookings.capture")) && (
        <div className="decision">
          {booking.deposit === "none" && booking.paid && may("bookings.deposits") && (
            <Button
              variant="secondary"
              onClick={() => {
                update(booking.ref, { deposit: "held" }, `Placed a ${aed(terms.deposit)} hold`);
                showToast({ message: "Deposit hold placed" });
              }}
            >
              Place hold
            </Button>
          )}
          {booking.deposit === "held" && (
            <>
              {may("bookings.deposits") && (
                <Button
                  variant="secondary"
                  onClick={() => {
                    update(booking.ref, { deposit: "released" }, "Released the deposit hold");
                    showToast({
                      message: "Deposit hold released",
                      action: {
                        label: "Undo",
                        run: () => update(booking.ref, { deposit: "held" }, "Undid the release"),
                      },
                    });
                  }}
                >
                  Release hold
                </Button>
              )}
              {may("bookings.capture") && (
                <Button variant="danger" onClick={() => setCapturing(true)}>
                  Capture…
                </Button>
              )}
            </>
          )}
        </div>
      )}
      {capturing && <CaptureDialog booking={booking} onClose={() => setCapturing(false)} />}
    </section>
  );
}

function GuestsAndId({ booking }: { booking: Booking }) {
  const { may, update, remind } = useHq();
  return (
    <>
      <Facts
        rows={[
          ["Lead guest", booking.guest],
          ["Guests", plural(booking.guests, "adult")],
          ["Document", booking.id === "missing" ? "Not uploaded" : "Passport •••• 4417"],
          ["ID", <IdChip key="id" booking={booking} />],
          [
            "Registration",
            <span key="reg" className="chips">
              <RegChip booking={booking} />
              {booking.regRef && <span className="mono">{booking.regRef}</span>}
            </span>,
          ],
        ]}
      />
      {booking.id === "missing" || booking.id === "rejected" ? (
        <div className="decision">
          <p>
            {booking.guest} hasn’t uploaded {booking.id === "rejected" ? "a new" : "an"} ID yet.
          </p>
          {may("inbox.reply") && (
            <Button variant="secondary" onClick={() => remind(booking)}>
              Request ID
            </Button>
          )}
        </div>
      ) : (
        <>
          <SecureViewer key={booking.ref} booking={booking} />
          <IdDecision booking={booking} />
        </>
      )}
      {may("compliance.register") && booking.state === "active" && (
        <>
          <h3>DET registration</h3>
          <RegistrationForm booking={booking} />
          {booking.reg === "submitted" && (
            <div className="decision">
              <p className="card-note">Submitted. Waiting for the building to confirm.</p>
              <Button
                variant="secondary"
                onClick={() =>
                  update(booking.ref, { reg: "confirmed" }, "Building confirmed the registration")
                }
              >
                Mark confirmed
              </Button>
            </div>
          )}
          {booking.reg === "confirmed" && (
            <p className="card-note">Registered with the building.</p>
          )}
        </>
      )}
    </>
  );
}

const savedReply = (name: string, booking: Booking) =>
  ({
    "Check-in guide": `Hi ${booking.guest.split(" ")[0]}, here’s your check-in guide for ${unitById(booking.unit).code}. The door code arrives on the morning of your stay.`,
    "Ask for ID": `Hi ${booking.guest.split(" ")[0]}, please upload an ID for each guest before you arrive. It takes about 2 minutes.`,
    "Early bag drop?":
      "You’re welcome to drop your bags with building security from 11:00. We’ll message you as soon as the studio is ready.",
  })[name] ?? "";

export function MessagesPane({ booking, limit }: { booking: Booking; limit?: number }) {
  const { may, threads, say } = useHq();
  const [text, setText] = useState("");
  const thread = threads.find((one) => one.ref === booking.guest);
  const messages = thread ? (limit ? thread.messages.slice(-limit) : thread.messages) : [];
  return (
    <>
      <div className="thread is-inline">
        {messages.length ? (
          messages.map(({ from, text, at }, index) => (
            <p key={index} className={`bubble is-${from}`}>
              {text}
              <small>{at}</small>
            </p>
          ))
        ) : (
          <p className="card-note">No messages yet.</p>
        )}
      </div>
      {may("inbox.reply") && (
        <form
          className="composer"
          onSubmit={(event) => {
            event.preventDefault();
            if (!text.trim()) return;
            say(booking.guest, { from: "team", text: text.trim(), at: "Now" });
            setText("");
          }}
        >
          <div className="quick-replies">
            {["Check-in guide", "Ask for ID", "Early bag drop?"].map((one) => (
              <button
                key={one}
                type="button"
                className="chip-button"
                onClick={() => setText(savedReply(one, booking))}
              >
                {one}
              </button>
            ))}
          </div>
          <label className="sr-only" htmlFor={`quick-message-${booking.ref}`}>
            Message {booking.guest}
          </label>
          <textarea
            id={`quick-message-${booking.ref}`}
            placeholder={`Reply to ${booking.guest.split(" ")[0]}…`}
            value={text}
            onChange={(event) => setText(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter" && (event.metaKey || event.ctrlKey))
                event.currentTarget.form?.requestSubmit();
            }}
          />
          <Button type="submit" variant="secondary">
            Send <kbd>⌘↵</kbd>
          </Button>
        </form>
      )}
    </>
  );
}

function ActivityList({ booking }: { booking: Booking }) {
  return (
    <ol className="activity timeline-list">
      {booking.log.map(({ who, what, when }, index) => (
        <li key={index}>
          <Avatar name={who} size={24} />
          <p>
            <strong>{who}</strong> {what.charAt(0).toLowerCase() + what.slice(1)}
            <small>{when}</small>
          </p>
        </li>
      ))}
    </ol>
  );
}

export function BookingTabs({
  booking,
  start,
  tab: controlled,
  onTab,
}: {
  booking: Booking;
  start?: string;
  tab?: BookingTab;
  onTab?: (tab: BookingTab) => void;
}) {
  const shown = useBookingTabs();
  const [own, setOwn] = useState<BookingTab>(tabFor(start));
  const asked = controlled ?? own;
  const tab = shown.includes(asked) ? asked : "Overview";
  const setTab = onTab ?? setOwn;
  return (
    <>
      <Tabs
        label="Booking sections"
        tabs={shown}
        value={tab}
        onChange={setTab}
      />
      {tab === "Overview" && (
        <div className="overview-stack">
          <Facts
            rows={[
              ["Unit", unitName(booking.unit)],
              ["Arrival", `Around ${booking.arrival}`],
              ["Requests", booking.note || "None"],
            ]}
          />
          <section className="sub-card">
            <header>
              <h3>Price</h3>
            </header>
            <PriceBreakdown booking={booking} />
          </section>
          <PaymentCard booking={booking} />
          <DepositCard booking={booking} />
        </div>
      )}
      {tab === "Guests & ID" && <GuestsAndId booking={booking} />}
      {tab === "Messages" && <MessagesPane booking={booking} limit={3} />}
      {tab === "Activity" && <ActivityList booking={booking} />}
    </>
  );
}

/** ID, payment, registration and cleaning, each with the action that finishes it. */
export function ReadinessChecklist({
  booking,
  onTab,
}: {
  booking: Booking;
  onTab?: (tab: BookingTab) => void;
}) {
  const { tasks, remind, update, say, showToast, may, opens } = useHq();
  const items = readinessOf(booking, tasks);
  const can = {
    id: booking.id === "uploaded" ? opens("compliance") : may("inbox.reply"),
    payment: may("bookings.pay"),
    registration: may("compliance.register"),
    cleaning: false,
  };
  const act = (key: string) => {
    if (key === "id") {
      if (booking.id === "uploaded") onTab?.("Guests & ID");
      else remind(booking);
    } else if (key === "payment") {
      say(booking.guest, {
        from: "team",
        text: "Here’s your secure payment link. Your dates are held for 24 hours.",
        at: "Now",
      });
      update(booking.ref, {}, "Sent a payment link");
      showToast({ message: "Payment link sent" });
    } else if (key === "registration") {
      if (booking.id !== "approved")
        showToast({ message: "Approve the ID first, then submit the registration." });
      onTab?.("Guests & ID");
    }
  };
  return (
    <section className="ready-list" aria-label="Ready for arrival">
      <header>
        <h3>Ready for arrival</h3>
        <ReadinessMeter booking={booking} tasks={tasks} />
      </header>
      <ul>
        {items.map(({ key, label, done, text, action }) => (
          <li key={key} className={done ? "is-done" : ""}>
            <span className="state">
              <Icon name={done ? "check" : "clock"} size={13} />
            </span>
            <span>
              {key === "registration" ? "DET registration" : label}
              <small>{text}</small>
            </span>
            {!done && action && can[key] && booking.state === "active" && (
              <Button variant="secondary" onClick={() => act(key)}>
                {action}
                <span className="sr-only"> for {label}</span>
              </Button>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}

function StaySummary({ booking }: { booking: Booking }) {
  return (
    <dl className="mini-tiles">
      <div>
        <dt>Check-in</dt>
        <dd>
          {noYear(booking.start)}
          <small>From 16:00 · ETA {booking.arrival}</small>
        </dd>
      </div>
      <div>
        <dt>Checkout</dt>
        <dd>
          {noYear(endOf(booking))}
          <small>By 11:00 · {plural(booking.nights, "night")}</small>
        </dd>
      </div>
      <div>
        <dt>Guests</dt>
        <dd>{plural(booking.guests, "adult")}</dd>
      </div>
      <div>
        <dt>Total</dt>
        <dd>
          {aed(totalOf(booking))}
          <small>
            {booking.paid
              ? viaChannel(booking)
                ? `Collected by ${channels[booking.channel].label}`
                : "Paid"
              : "Due"}
          </small>
        </dd>
      </div>
    </dl>
  );
}

/** The main action for a stay right now: check in when ready, otherwise fix what's left. */
function MainAction({ booking, onTab }: { booking: Booking; onTab: (tab: BookingTab) => void }) {
  const { tasks, update, showToast } = useHq();
  if (booking.state !== "active" || booking.out) return null;
  if (booking.in)
    return (
      <Button
        onClick={() => {
          update(booking.ref, { in: false, out: true }, "Marked as checked out");
          showToast({ message: `${booking.guest} is checked out` });
        }}
      >
        Check out
      </Button>
    );
  if (booking.start > 0)
    return (
      <span className="why-disabled">
        <Button disabled aria-describedby={`why-${booking.ref}`}>
          Check in
        </Button>
        <small id={`why-${booking.ref}`}>Opens {noYear(booking.start)}</small>
      </span>
    );
  const left = readinessOf(booking, tasks).filter(({ done }) => !done);
  if (left.length)
    return (
      <Button onClick={() => onTab(left[0].key === "id" || left[0].key === "registration" ? "Guests & ID" : "Overview")}>
        Resolve {plural(left.length, "item")}
      </Button>
    );
  return (
    <Button
      onClick={() => {
        update(
          booking.ref,
          { in: true, deposit: booking.deposit === "none" ? "held" : booking.deposit },
          "Marked as checked in",
        );
        showToast({ message: `${booking.guest} is checked in. Deposit hold placed.` });
      }}
    >
      Check in
    </Button>
  );
}

function MoreMenu({
  booking,
  onDialog,
}: {
  booking: Booking;
  onDialog: (dialog: "modify" | "cancel") => void;
}) {
  const { update, may } = useHq();
  if (booking.state !== "active" || booking.out || !(may("bookings.edit") || may("bookings.cancel"))) return <span />;
  const options = [
    ...(may("bookings.edit") ? [{ label: "Modify dates or unit…", onSelect: () => onDialog("modify") }] : []),
    ...(may("bookings.cancel") && booking.start >= 0 && !booking.in
      ? [{ label: "Cancel booking…", onSelect: () => onDialog("cancel") }]
      : []),
    ...(may("bookings.edit") && booking.start === 0 && !booking.in
      ? [
          {
            label: "Mark as no-show",
            onSelect: () => update(booking.ref, { state: "noshow" }, "Marked as a no-show"),
          },
        ]
      : []),
  ];
  if (!options.length) return <span />;
  return (
    <Menu label="More actions" triggerClass="icon-btn" className="more-menu" options={options}>
      <Icon name="dots" size={18} />
    </Menu>
  );
}

export function BookingDrawer() {
  const { open, setOpen, booking: find, may, opens, removeBooking, showToast } = useHq();
  const [dialog, setDialog] = useState<"" | "modify" | "cancel">("");
  const [tab, setTab] = useState<BookingTab>(tabFor(open?.tab));
  const booking = open && find(open.ref);
  if (!open || !booking) return null;
  const close = () => setOpen(null);
  const index = open.list?.indexOf(open.ref) ?? -1;
  const step = (by: number) => {
    const ref = index < 0 ? undefined : open.list?.[index + by];
    return ref ? () => setOpen({ ...open, ref, tab: undefined }) : undefined;
  };
  const full = () => {
    setOpen(null);
    navigate(`/hq/bookings/${booking.ref}`);
  };
  if (!isSale(booking))
    return (
      <Drawer
        title={booking.channel === "owner" ? `Owner stay: ${booking.guest}` : booking.guest}
        status={
          <Chip tone="neutral" icon={booking.channel === "owner" ? "key" : "wrench"}>
            {channels[booking.channel].label}
          </Chip>
        }
        onClose={close}
        footer={
          may("calendar.unblock") && (
            <Button
              variant="secondary"
              onClick={() => {
                removeBooking(booking.ref);
                showToast({ message: "Dates are open again" });
                close();
              }}
            >
              Open these dates
            </Button>
          )
        }
      >
        <Facts
          rows={[
            ["Unit", unitName(booking.unit)],
            ["Dates", `${fullDay(booking.start)} → ${fullDay(endOf(booking))}`],
            ["Nights", booking.nights],
          ]}
        />
      </Drawer>
    );
  // Without the Bookings screen, a role sees who is coming and when, and the part it works with:
  // IDs with Compliance, money with Payments. Housekeeping gets neither.
  if (!opens("bookings"))
    return (
      <Drawer
        title={unitById(booking.unit).code}
        onClose={close}
        onPrev={step(-1)}
        onNext={step(1)}
      >
        <Facts
          rows={[
            ["Guest", booking.guest],
            ["Dates", `${fullDay(booking.start)} → ${fullDay(endOf(booking))}`],
            ["Arrival", `Around ${booking.arrival}`],
            ["Requests", booking.note || "None"],
          ]}
        />
        {opens("compliance") && (
          <>
            <h3>Guests & ID</h3>
            <GuestsAndId booking={booking} />
          </>
        )}
        {opens("payments") && (
          <div className="overview-stack">
            <PaymentCard booking={booking} />
            <DepositCard booking={booking} />
          </div>
        )}
      </Drawer>
    );
  const acts = may("inbox.reply") || may("bookings.edit") || may("bookings.cancel");
  return (
    <>
      <Drawer
        wide
        lead={<Avatar name={booking.guest} size={40} />}
        title={
          <>
            {booking.guest} <Flag code={booking.country} />
          </>
        }
        sub={
          <>
            <span className="mono">{booking.ref}</span>
            <span aria-hidden="true">·</span>
            {channels[booking.channel].label}
            <span aria-hidden="true">·</span>
            {unitById(booking.unit).code}
          </>
        }
        status={<StageChip booking={booking} />}
        onClose={close}
        onPrev={step(-1)}
        onNext={step(1)}
        onFull={full}
        footer={
          acts && (
            <>
              <MoreMenu booking={booking} onDialog={setDialog} />
              {may("inbox.reply") && (
                <Button variant="secondary" onClick={() => setTab("Messages")}>
                  <Icon name="chat" size={16} />
                  Message
                </Button>
              )}
              {may("bookings.edit") && <MainAction booking={booking} onTab={setTab} />}
            </>
          )
        }
      >
        {booking.conflict && (
          <p className="inline-note tone-error">
            <Icon name="alert" size={16} />
            This overlaps another stay in {unitById(booking.unit).code}.
            {may("bookings.edit") && " Use “Modify dates or unit…” in the ⋯ menu to move it to a free studio."}
          </p>
        )}
        <StaySummary booking={booking} />
        {opens("owners") && <BookingOwnerCard unit={booking.unit} />}
        {booking.state === "active" && !booking.out && !booking.in && (
          <ReadinessChecklist booking={booking} onTab={setTab} />
        )}
        <BookingTabs booking={booking} tab={tab} onTab={setTab} />
      </Drawer>
      {dialog === "modify" && <ModifyDialog booking={booking} onClose={() => setDialog("")} />}
      {dialog === "cancel" && <CancelDialog booking={booking} onClose={() => setDialog("")} />}
    </>
  );
}

/** A small month with the stay's nights marked. */
function MiniMonth({ booking }: { booking: Booking }) {
  const first = day(booking.start);
  const monthFrom = booking.start - (first.getDate() - 1);
  const lead = (day(monthFrom).getDay() + 6) % 7;
  const length = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
  return (
    <div className="mini-month" aria-hidden="true">
      <p>{monthOf(first)}</p>
      <div>
        {["M", "T", "W", "T", "F", "S", "S"].map((name, index) => (
          <b key={index}>{name}</b>
        ))}
        {Array.from({ length: lead }, (_, index) => (
          <span key={`lead-${index}`} />
        ))}
        {Array.from({ length }, (_, index) => {
          const date = monthFrom + index;
          const classes = [
            date >= booking.start && date < endOf(booking) ? "is-on" : "",
            date === booking.start ? "is-first" : "",
            date === endOf(booking) ? "is-out" : "",
            date === 0 ? "is-today" : "",
          ].join(" ");
          return (
            <span key={index} className={classes}>
              {index + 1}
            </span>
          );
        })}
      </div>
    </div>
  );
}

/** Charge, hold and release as steps. A hold is never shown as money paid out. */
function PaymentSteps({ booking }: { booking: Booking }) {
  const released = booking.deposit === "released" || booking.deposit === "partly";
  const steps = [
    {
      done: booking.paid,
      title: booking.paid
        ? viaChannel(booking)
          ? `Collected by ${channels[booking.channel].label}`
          : "Charged by The Nest"
        : "Payment due",
      detail: booking.paid ? fullDay(booking.created) : "Not paid yet",
      amount: aed(totalOf(booking)),
    },
    {
      done: booking.deposit !== "none",
      title: "Deposit hold placed",
      detail:
        booking.deposit === "none"
          ? "Placed at check-in"
          : `${aed(terms.deposit)} held on the card, not charged`,
      amount: "",
    },
    {
      done: released,
      title:
        booking.deposit === "partly"
          ? `${aed(booking.captured ?? 0)} captured, rest released`
          : "Hold released",
      detail: released
        ? "Nothing is held now"
        : `Due ${fullDay(endOf(booking) + terms.releaseDays)}`,
      amount: "",
    },
  ];
  return (
    <ol className="stepper">
      {steps.map(({ done, title, detail, amount }) => (
        <li key={title} className={done ? "is-done" : ""}>
          <span className="state">
            <Icon name={done ? "check" : "clock"} size={12} />
          </span>
          <p>
            <strong>{title}</strong>
            <small>{detail}</small>
          </p>
          {amount && <span className="mono">{amount}</span>}
        </li>
      ))}
    </ol>
  );
}

/** The booking with room to work: a main column and a side rail. */
export function BookingPage({ id }: { id: string }) {
  const { booking: find, bookings, may, opens } = useHq();
  const [dialog, setDialog] = useState<"" | "modify" | "cancel">("");
  const [notes, setNotes] = useState("");
  const booking = find(id);
  if (!booking)
    return (
      <Empty title={`No booking with the reference ${id}.`}>
        <Button onClick={() => navigate("/hq/bookings")}>Back to bookings</Button>
      </Empty>
    );
  const unit = unitById(booking.unit);
  const edits = may("bookings.edit");
  const history = bookings.filter((one) => one.guest === booking.guest && isSale(one));
  const spent = history
    .filter(({ state }) => state === "active")
    .reduce((sum, one) => sum + totalOf(one), 0);
  const toId = () =>
    document.getElementById("guests-card")?.scrollIntoView({ behavior: "smooth", block: "start" });
  return (
    <div className="detail-page">
      <header className="detail-head">
        <Avatar name={booking.guest} size={48} />
        <div>
          <h1>
            {booking.guest} <Flag code={booking.country} />
          </h1>
          <p>
            <span className="mono">{booking.ref}</span>
            <span aria-hidden="true"> · </span>
            <ChannelBadge channel={booking.channel} />
            <span aria-hidden="true"> · </span>
            {unit.code}, {unit.building}
          </p>
        </div>
        <StageChip booking={booking} />
        <div className="detail-actions">
          {may("inbox.reply") && (
            <Button
              variant="secondary"
              onClick={() =>
                document.getElementById("messages-card")?.scrollIntoView({ behavior: "smooth" })
              }
            >
              <Icon name="chat" size={16} />
              Message
            </Button>
          )}
          {edits && booking.state === "active" && !booking.out && (
            <Button variant="secondary" onClick={() => setDialog("modify")}>
              <Icon name="edit" size={16} />
              Modify
            </Button>
          )}
          <MoreMenu booking={booking} onDialog={setDialog} />
        </div>
      </header>
      <div className="hq-grid">
        <div className="span-8 hq-stack">
          <Card title="Stay">
            <div className="stay-card">
              <StaySummary booking={booking} />
              <MiniMonth booking={booking} />
            </div>
            {booking.note && (
              <p className="inline-note">
                <Icon name="info" size={16} />
                {booking.note}
              </p>
            )}
          </Card>
          <div className="hq-grid">
            <Card className="span-6" title="Price">
              <PriceBreakdown booking={booking} />
            </Card>
            <Card className="span-6" title="Payments">
              <PaymentSteps booking={booking} />
              <DepositCard booking={booking} />
            </Card>
          </div>
          {opens("compliance") && (
            <div id="guests-card">
              <Card title="Guests & documents">
                <GuestsAndId booking={booking} />
              </Card>
            </div>
          )}
          {opens("inbox") && (
            <div id="messages-card">
              <Card
                title="Messages"
                action={
                  <Link to="/hq/inbox" className="hq-link">
                    Open in inbox
                  </Link>
                }
              >
                <MessagesPane booking={booking} />
              </Card>
            </div>
          )}
        </div>
        <aside className="span-4 hq-stack" aria-label="Booking details">
          {booking.state === "active" && !booking.out && !booking.in && (
            <ReadinessChecklist booking={booking} onTab={toId} />
          )}
          <Card
            title="Unit"
            action={
              opens("properties") && (
                <Link to={`/hq/properties/${unit.id}`} className="hq-link">
                  Open
                </Link>
              )
            }
          >
            <div className="unit-mini">
              <UnitThumb unit={unit} />
              <span className="cell-two">
                <span>{unit.code}</span>
                <span>
                  {unit.name}, {unit.building}
                </span>
              </span>
            </div>
            <Facts
              rows={[
                ["Permit", permitState(unit)],
                ["Wi-Fi", `TheNest-${unit.id} (staff only)`],
                ["Smart lock", "Code sent on arrival day"],
              ]}
            />
          </Card>
          <Card title="Guest">
            <div className="guest-stats">
              <div>
                <strong>{history.length}</strong>
                <small>{history.length === 1 ? "stay" : "stays"}</small>
              </div>
              <div>
                <strong>{aed(spent)}</strong>
                <small>total spent</small>
              </div>
              <div>
                <strong>4.8</strong>
                <small>rating given</small>
              </div>
            </div>
            <p className="chips">
              {history.length > 1 && (
                <Chip tone="gold" icon="refresh">
                  Returning ×{history.length}
                </Chip>
              )}
              {totalOf(booking) > 2000 && (
                <Chip tone="info" icon="star">
                  VIP
                </Chip>
              )}
            </p>
          </Card>
          <Card title="Internal notes">
            <label className="sr-only" htmlFor="booking-notes">
              Internal notes. Only the team sees these.
            </label>
            <textarea
              id="booking-notes"
              placeholder={edits ? "Only the team sees these notes" : "No notes yet"}
              readOnly={!edits}
              value={notes}
              onChange={(event) => setNotes(event.target.value)}
            />
          </Card>
          <Card title="Audit log">
            <ActivityList booking={booking} />
          </Card>
        </aside>
      </div>
      {dialog === "modify" && <ModifyDialog booking={booking} onClose={() => setDialog("")} />}
      {dialog === "cancel" && <CancelDialog booking={booking} onClose={() => setDialog("")} />}
    </div>
  );
}

/* New booking, block or owner stay */
const kinds = { booking: "Booking", blocked: "Block dates", owner: "Owner stay" };
const types = ["booking", "blocked", "owner"] as const;
export function NewBooking({ onClose }: { onClose: () => void }) {
  const hq = useHq();
  const { preset, setPreset, clash, addBooking, bookings, setOpen, showToast, me, say, may } = hq;
  // Bookings and closed nights are two permissions. The form only offers what the role can add.
  const offered = types.filter((one) => may(one === "booking" ? "bookings.add" : "calendar.block"));
  const form = useId();
  const leave = () => {
    setPreset(null);
    onClose();
  };
  const asked = new URLSearchParams(window.location.search).get("type");
  const [type, setType] = useState(offered.find((one) => one === asked) ?? offered[0]);
  const [unitId, setUnit] = useState(preset?.unit ?? units[0].id);
  const [start, setStart] = useState(() => {
    if (preset) return preset.start;
    // Opens on the first dates that are free, so the form never starts with an error.
    let first = 1;
    while (clash(units[0].id, first, 3)) first++;
    return first;
  });
  const [nights, setNights] = useState(preset?.nights ?? 3);
  const [guests, setGuests] = useState(2);
  const [name, setName] = useState("");
  const [contact, setContact] = useState("");
  const [rateText, setRate] = useState("");
  const [reason, setReason] = useState("");
  const [late, setLate] = useState(false);
  const [note, setNote] = useState("");
  const [payment, setPayment] = useState(may("bookings.pay") ? "Send payment link" : "Collect later");
  const [tried, setTried] = useState(false);
  const unit = unitById(unitId);
  const suggested = Math.round(
    Array.from({ length: nights }, (_, index) => rateFor(hq, unit, start + index).rate).reduce(
      (a, b) => a + b,
      0,
    ) / nights,
  );
  const rate = rateText ? Number(rateText) : suggested;
  const taken = clash(unitId, start, nights);
  const expired = unit.permit.expires < start && type === "booking";
  const known =
    name.trim().length > 1
      ? bookings.find(
          (one) => isSale(one) && one.guest.toLowerCase().startsWith(name.trim().toLowerCase()),
        )
      : undefined;
  const draft: Booking = {
    ref: "",
    unit: unitId,
    guest:
      type === "booking" ? name.trim() : type === "owner" ? unit.owner.name : reason || "Blocked",
    country: known?.country ?? "",
    channel: type === "booking" ? "manual" : type,
    start,
    nights,
    guests,
    rate,
    extras: late ? [{ label: "Late checkout", amount: 75 }] : [],
    paid: payment === "Mark as paid",
    state: "active",
    in: false,
    out: false,
    id: type === "booking" ? "missing" : "approved",
    reg: "todo",
    regRef: "",
    deposit: "none",
    arrival: "15:00",
    note,
    created: 0,
    log: [],
  };
  const problems = [
    taken && `${unit.code} is taken by ${taken.guest} on those nights.`,
    expired && `The DET permit for ${unit.code} isn’t valid on those dates.`,
    type === "booking" && !name.trim() && "Enter the guest’s name.",
    type === "booking" &&
      !!rateText &&
      Number(rateText) !== suggested &&
      !reason.trim() &&
      "Give a reason for the different rate.",
    type === "blocked" && !reason.trim() && "Say why the dates are blocked.",
  ].filter((one): one is string => !!one);
  function submit(event: FormEvent) {
    event.preventDefault();
    setTried(true);
    if (problems.length) return;
    const ref = `${type === "booking" ? "TN" : "BL"}-${49000 + bookings.length}`;
    addBooking({
      ...draft,
      ref,
      log: [
        {
          who: me,
          what: type === "booking" ? "Created the booking" : "Blocked the dates",
          when: "Today",
        },
      ],
    });
    if (type === "booking" && payment === "Send payment link")
      say(draft.guest, {
        from: "team",
        text: "Here’s your secure payment link. Your dates are held for 24 hours.",
        at: "Now",
      });
    showToast({
      message: type === "booking" ? `Booking ${ref} created` : type === "owner" ? "Owner stay added" : "Dates blocked",
    });
    leave();
    if (type === "booking") setOpen({ ref });
  }
  return (
    <Drawer
      title={type === "booking" ? "New booking" : kinds[type]}
      icon="plus"
      sub={`${unit.code} · ${shortDay(start)} → ${shortDay(start + nights)} · ${plural(nights, "night")}`}
      wide
      onClose={leave}
      footer={
        <>
          {type === "booking" && (
            <p className="foot-total">
              <small>Total</small>
              <strong>{aed(totalOf(draft))}</strong>
            </p>
          )}
          <div className="foot-actions">
            <Button variant="secondary" onClick={leave}>
              Cancel
            </Button>
            <Button type="submit" form={form}>
              {type === "booking" ? "Create booking" : type === "owner" ? "Add owner stay" : "Block dates"}
            </Button>
          </div>
        </>
      }
    >
      <form id={form} className="panel-form new-booking" noValidate onSubmit={submit}>
        <section>
          {offered.length > 1 && (
            <Tabs
              label="What to add"
              tabs={offered.map((one) => kinds[one])}
              value={kinds[type]}
              onChange={(label) => setType(types.find((one) => kinds[one] === label)!)}
            />
          )}
          <div className="form-grid">
            <Choose
              label="Unit"
              value={unitId}
              options={units.map(({ id, code, building }) => ({
                value: id,
                label: `${code}, ${building}`,
              }))}
              onChange={setUnit}
            />
            <Input label="Check-in">
              {(id) => (
                <input
                  id={id}
                  type="date"
                  min={inputDay(0)}
                  value={inputDay(start)}
                  onChange={(event) =>
                    event.target.value && setStart(fromInput(event.target.value))
                  }
                />
              )}
            </Input>
            <Input label="Nights" hint={`Checkout ${fullDay(start + nights)}`}>
              {(id) => (
                <input
                  id={id}
                  type="number"
                  min={1}
                  max={60}
                  value={nights}
                  onChange={(event) => setNights(Math.max(1, Number(event.target.value)))}
                />
              )}
            </Input>
            {type === "booking" && (
              <Choose
                label="Guests"
                value={String(guests)}
                options={["1", "2"]}
                onChange={(value) => setGuests(Number(value))}
              />
            )}
          </div>
          <p
            className={`inline-note ${taken || expired ? "tone-error" : "tone-success"}`}
            role="status"
          >
            <Icon name={taken || expired ? "alert" : "check"} size={16} />
            {taken
              ? `Taken by ${taken.guest}`
              : expired
                ? "Permit not valid on these dates"
                : `${unit.code} is free for these nights`}
          </p>
        </section>
        {type === "booking" ? (
          <>
            <section className="panel-section">
              <h3>Guest</h3>
              <div className="form-grid">
                <Input
                  label="Name"
                  hint={
                    known
                      ? `Stayed before: ${known.guest}, ${known.country}`
                      : "A new guest is created if the name is new"
                  }
                >
                  {(id) => (
                    <input
                      id={id}
                      list="known-guests"
                      autoComplete="off"
                      value={name}
                      onChange={(event) => setName(event.target.value)}
                    />
                  )}
                </Input>
                <datalist id="known-guests">
                  {[...new Set(bookings.filter(isSale).map(({ guest }) => guest))].map((guest) => (
                    <option key={guest} value={guest} />
                  ))}
                </datalist>
                <Input label="WhatsApp or email">
                  {(id) => (
                    <input
                      id={id}
                      autoComplete="off"
                      value={contact}
                      onChange={(event) => setContact(event.target.value)}
                    />
                  )}
                </Input>
              </div>
            </section>
            <section className="panel-section">
              <h3>Price and extras</h3>
              <div className="form-grid">
                <Input label="Nightly rate (AED)" hint={`Suggested: ${suggested}`}>
                  {(id) => (
                    <input
                      id={id}
                      type="number"
                      min={0}
                      placeholder={String(suggested)}
                      value={rateText}
                      onChange={(event) => setRate(event.target.value)}
                    />
                  )}
                </Input>
                {!!rateText && Number(rateText) !== suggested && (
                  <Input label="Reason for a different rate">
                    {(id) => (
                      <input
                        id={id}
                        value={reason}
                        onChange={(event) => setReason(event.target.value)}
                      />
                    )}
                  </Input>
                )}
                {may("bookings.pay") && (
                  <Choose
                    label="Payment"
                    value={payment}
                    options={["Send payment link", "Mark as paid"]}
                    onChange={setPayment}
                  />
                )}
              </div>
              <label className="tick">
                <input
                  type="checkbox"
                  checked={late}
                  onChange={(event) => setLate(event.target.checked)}
                />
                Late checkout until 14:00, AED 75
              </label>
              <Input label="Notes for the team">
                {(id) => (
                  <textarea
                    id={id}
                    value={note}
                    onChange={(event) => setNote(event.target.value)}
                  />
                )}
              </Input>
            </section>
          </>
        ) : type === "blocked" ? (
          <section className="panel-section">
            <Input label="Why are these dates blocked?">
              {(id) => (
                <input
                  id={id}
                  placeholder="e.g. AC service"
                  value={reason}
                  onChange={(event) => setReason(event.target.value)}
                />
              )}
            </Input>
          </section>
        ) : (
          <p className="card-note">
            This stay is for {unit.owner.name}, the owner of {unit.code}. No charge applies.
          </p>
        )}
        {type === "booking" && (
          <section className="panel-section">
            <h3>What the guest pays</h3>
            <dl className="price-list">
              {priceRows(draft).map(({ label, amount }) => (
                <div key={label}>
                  <dt>{label}</dt>
                  <dd>{aed(amount)}</dd>
                </div>
              ))}
              <div className="is-total">
                <dt>Total</dt>
                <dd>{aed(totalOf(draft))}</dd>
              </div>
            </dl>
          </section>
        )}
        {tried && problems.length > 0 && (
          <div className="inline-note tone-error" role="alert" ref={(box) => box?.scrollIntoView({ block: "nearest" })}>
            <Icon name="alert" size={16} />
            <ul>
              {problems.map((one) => (
                <li key={one}>{one}</li>
              ))}
            </ul>
          </div>
        )}
      </form>
    </Drawer>
  );
}
