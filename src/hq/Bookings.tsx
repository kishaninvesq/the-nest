import { useState, type FormEvent } from "react";
import { Button, Icon } from "../nest";
import { navigate } from "../router";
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
} from "./data";
import { rateFor } from "./rates";
import { canOpen, useHq } from "./store";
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
} from "./ui";

const views = ["All", "Arrivals this week", "Awaiting ID", "Unpaid", "Cancelled"] as const;
type View = (typeof views)[number];
const inView: Record<View, (booking: Booking) => boolean> = {
  All: () => true,
  "Arrivals this week": (one) => one.state === "active" && one.start >= 0 && one.start < 7,
  "Awaiting ID": (one) => stageOf(one) === "awaiting",
  Unpaid: (one) => one.state === "active" && !one.paid,
  Cancelled: (one) => one.state !== "active",
};

export function Bookings() {
  const { bookings, role, setOpen, say, showToast } = useHq();
  const [view, setView] = useState<View>("All");
  const [term, setTerm] = useState("");
  const [unit, setUnit] = useState("");
  const [channel, setChannel] = useState<Channel | "">("");
  const [stage, setStage] = useState<Stage | "">("");
  const sales = bookings.filter(isSale);
  // Today and what's next come first, then past stays, newest first.
  const inOrder = [...sales].sort((a, b) => {
    const [x, y] = [a.start >= 0, b.start >= 0];
    return x !== y ? (x ? -1 : 1) : x ? a.start - b.start : b.start - a.start;
  });
  const rows = inOrder.filter(
    (one) =>
      inView[view](one) &&
      (!unit || one.unit === unit) &&
      (!channel || one.channel === channel) &&
      (!stage || stageOf(one) === stage) &&
      `${one.ref} ${one.guest}`.toLowerCase().includes(term.trim().toLowerCase()),
  );
  const columns: Column<Booking>[] = [
    {
      key: "ref",
      label: "Ref",
      cell: (one) => <span className="mono">{one.ref}</span>,
      sort: (one) => one.ref,
      text: (one) => one.ref,
    },
    {
      key: "guest",
      label: "Guest",
      sort: (one) => one.guest,
      text: (one) => one.guest,
      cell: (one) => (
        <span className="with-avatar">
          <Avatar name={one.guest} />
          <span>
            <strong>{one.guest}</strong>
            <small>{one.country}</small>
          </span>
        </span>
      ),
    },
    {
      key: "unit",
      label: "Unit",
      cell: (one) => unitById(one.unit).code,
      sort: (one) => one.unit,
      text: (one) => unitById(one.unit).code,
    },
    {
      key: "start",
      label: "Stay",
      cell: (one) => (
        <span>
          {shortDay(one.start)} → {shortDay(endOf(one))}
          <small>{plural(one.nights, "night")}</small>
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
      key: "paid",
      label: "Payment",
      cell: (one) => <PaidChip booking={one} />,
      sort: (one) => Number(one.paid),
      text: (one) => (one.paid ? "Paid" : "Due"),
    },
    {
      key: "id",
      label: "ID",
      cell: (one) => <IdChip booking={one} />,
      sort: (one) => one.id,
      text: (one) => one.id,
    },
    {
      key: "stage",
      label: "Status",
      cell: (one) => <StageChip booking={one} />,
      sort: (one) => stageOf(one),
      text: (one) => stages[stageOf(one)],
    },
  ];
  return (
    <div className="hq-stack">
      <Tabs
        label="Saved views"
        tabs={views}
        value={view}
        onChange={setView}
        counts={Object.fromEntries(views.map((one) => [one, sales.filter(inView[one]).length]))}
      />
      <div className="toolbar">
        <label className="search-box">
          <span className="sr-only">Search by guest or reference</span>
          <Icon name="search" size={16} />
          <input
            type="search"
            placeholder="Guest or reference"
            value={term}
            onChange={(event) => setTerm(event.target.value)}
          />
        </label>
        <Choose
          hidden
          label="Unit"
          value={unit}
          options={[
            { value: "", label: "All units" },
            ...units.map(({ id, code }) => ({ value: id, label: code })),
          ]}
          onChange={setUnit}
        />
        <Choose
          hidden
          label="Channel"
          value={channel}
          options={[
            { value: "", label: "All channels" },
            ...(["airbnb", "booking", "direct", "manual"] as const).map((value) => ({
              value,
              label: channels[value].label,
            })),
          ]}
          onChange={setChannel}
        />
        <Choose
          hidden
          label="Status"
          value={stage}
          options={[
            { value: "", label: "Any status" },
            ...(Object.keys(stages) as Stage[]).map((value) => ({ value, label: stages[value] })),
          ]}
          onChange={setStage}
        />
        {role !== "finance" && (
          <Button onClick={() => navigate("/hq/bookings/new")}>
            <Icon name="plus" size={16} />
            Add booking
          </Button>
        )}
      </div>
      <DataTable
        key={view}
        caption="Bookings"
        file="nest-bookings"
        rows={rows}
        columns={columns}
        id={(one) => one.ref}
        initialSort={view === "All" ? "" : "start"}
        onOpen={(one) => setOpen({ ref: one.ref })}
        openLabel={(one) => `booking ${one.ref}, ${one.guest}`}
        empty="No bookings match. Try a wider filter."
        bulk={(picked, clear) => (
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
            Send message
          </Button>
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
  const { update, say, showToast, setOpen } = useHq();
  const [rejecting, setRejecting] = useState(false);
  const [reason, setReason] = useState("");
  if (booking.id !== "uploaded") return null;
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
          showToast({
            message: "ID approved. Next: registration",
            action: {
              label: "Submit registration",
              run: () => setOpen({ ref: booking.ref, tab: "Guests & ID" }),
            },
          });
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

const tabs = ["Overview", "Payments", "Guests & ID", "Messages", "Activity"] as const;
export function BookingTabs({ booking, start }: { booking: Booking; start?: string }) {
  const { role, update, remind, threads, say, showToast } = useHq();
  const [tab, setTab] = useState<(typeof tabs)[number]>(
    tabs.find((one) => one === start) ?? "Overview",
  );
  const [capturing, setCapturing] = useState(false);
  const [text, setText] = useState("");
  const edits = role !== "finance";
  const thread = threads.find((one) => one.ref === booking.guest);
  const depositText = {
    none: "Not placed",
    held: `Held, ${aed(terms.deposit)}`,
    released: "Released",
    partly: `${aed(booking.captured ?? 0)} captured, the rest released`,
  }[booking.deposit];
  return (
    <>
      <Tabs
        label="Booking sections"
        tabs={edits ? tabs : tabs.filter((one) => one !== "Guests & ID" && one !== "Messages")}
        value={tab}
        onChange={setTab}
      />
      {tab === "Overview" && (
        <>
          <Facts
            rows={[
              ["Unit", unitName(booking.unit)],
              ["Dates", `${fullDay(booking.start)} → ${fullDay(endOf(booking))}`],
              ["Nights", booking.nights],
              ["Guests", plural(booking.guests, "adult")],
              ["Arrival", `Around ${booking.arrival}`],
              ["Requests", booking.note || "None"],
            ]}
          />
          <h3>Price</h3>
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
              If cancelled today, the policy refund is {aed(refundIfCancelled(booking))}.
            </p>
          )}
        </>
      )}
      {tab === "Payments" && (
        <>
          <Facts
            rows={[
              ["Booking total", aed2(totalOf(booking))],
              ["Payment", <PaidChip key="paid" booking={booking} />],
              ["Deposit", depositText],
              [
                "Release date",
                booking.deposit === "held" ? fullDay(endOf(booking) + terms.releaseDays) : "None",
              ],
            ]}
          />
          <div className="decision">
            {!booking.paid && (
              <>
                <Button
                  variant="dark"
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
                  variant="secondary"
                  onClick={() => update(booking.ref, { paid: true }, "Marked as paid")}
                >
                  Mark as paid
                </Button>
              </>
            )}
            {booking.deposit === "none" && booking.paid && booking.state === "active" && (
              <Button
                variant="secondary"
                onClick={() =>
                  update(booking.ref, { deposit: "held" }, `Placed a ${aed(terms.deposit)} hold`)
                }
              >
                Place hold
              </Button>
            )}
            {booking.deposit === "held" && (
              <>
                <Button
                  variant="secondary"
                  onClick={() =>
                    update(booking.ref, { deposit: "released" }, "Released the deposit")
                  }
                >
                  Release
                </Button>
                <Button variant="secondary" onClick={() => setCapturing(true)}>
                  Capture amount…
                </Button>
              </>
            )}
          </div>
          {capturing && <CaptureDialog booking={booking} onClose={() => setCapturing(false)} />}
        </>
      )}
      {tab === "Guests & ID" && (
        <>
          <Facts
            rows={[
              ["Lead guest", booking.guest],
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
          {(booking.id === "missing" || booking.id === "rejected") && edits ? (
            <div className="decision">
              <p>
                {booking.guest} hasn’t uploaded {booking.id === "rejected" ? "a new" : "an"} ID yet.
              </p>
              <Button variant="dark" onClick={() => remind(booking)}>
                Send reminder
              </Button>
            </div>
          ) : (
            edits && (
              <>
                <SecureViewer key={booking.ref} booking={booking} />
                <IdDecision booking={booking} />
              </>
            )
          )}
          {edits && booking.state === "active" && (
            <>
              <h3>Building registration</h3>
              <RegistrationForm booking={booking} />
              {booking.reg === "submitted" && (
                <div className="decision">
                  <p>Submitted. Waiting for the building to confirm.</p>
                  <Button
                    variant="secondary"
                    onClick={() =>
                      update(
                        booking.ref,
                        { reg: "confirmed" },
                        "Building confirmed the registration",
                      )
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
      )}
      {tab === "Messages" && (
        <>
          <div className="thread is-inline">
            {thread ? (
              thread.messages.map(({ from, text, at }, index) => (
                <p key={index} className={`bubble is-${from}`}>
                  {text}
                  <small>{at}</small>
                </p>
              ))
            ) : (
              <p className="card-note">No messages yet.</p>
            )}
          </div>
          {edits && (
            <form
              className="composer"
              onSubmit={(event) => {
                event.preventDefault();
                if (!text.trim()) return;
                say(booking.guest, { from: "team", text: text.trim(), at: "Now" });
                setText("");
              }}
            >
              <label className="sr-only" htmlFor="quick-message">
                Message {booking.guest}
              </label>
              <textarea
                id="quick-message"
                placeholder={`Message ${booking.guest}`}
                value={text}
                onChange={(event) => setText(event.target.value)}
              />
              <Button type="submit" variant="dark">
                Send
              </Button>
            </form>
          )}
        </>
      )}
      {tab === "Activity" && (
        <ol className="activity">
          {booking.log.map(({ who, what, when }, index) => (
            <li key={index}>
              <strong>{who}</strong> {what}
              <small>{when}</small>
            </li>
          ))}
        </ol>
      )}
    </>
  );
}

export function BookingDrawer() {
  const { open, setOpen, booking: find, role, removeBooking, showToast, update } = useHq();
  const [dialog, setDialog] = useState<"" | "modify" | "cancel">("");
  const booking = open && find(open.ref);
  if (!open || !booking) return null;
  const close = () => setOpen(null);
  const edits = role === "admin" || role === "agent";
  // Housekeeping needs to know who is coming and when, but not IDs, payments or messages.
  if (!canOpen(role, "bookings"))
    return (
      <Drawer title={unitById(booking.unit).code} onClose={close}>
        <Facts
          rows={[
            ["Guest", booking.guest],
            ["Dates", `${fullDay(booking.start)} → ${fullDay(endOf(booking))}`],
            ["Arrival", `Around ${booking.arrival}`],
            ["Requests", booking.note || "None"],
          ]}
        />
      </Drawer>
    );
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
          edits && (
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
  return (
    <>
      <Drawer
        title={booking.guest}
        status={<StageChip booking={booking} />}
        onClose={close}
        footer={
          edits &&
          booking.state === "active" &&
          !booking.out && (
            <>
              <Button variant="dark" onClick={() => setDialog("modify")}>
                Modify
              </Button>
              {booking.start < 0 || booking.in ? null : (
                <>
                  <Button variant="secondary" onClick={() => setDialog("cancel")}>
                    Cancel booking
                  </Button>
                  {booking.start === 0 && (
                    <Button
                      variant="secondary"
                      onClick={() =>
                        update(booking.ref, { state: "noshow" }, "Marked as a no-show")
                      }
                    >
                      No-show
                    </Button>
                  )}
                </>
              )}
            </>
          )
        }
      >
        <p className="drawer-sub">
          <span className="mono">{booking.ref}</span>
          <ChannelBadge channel={booking.channel} />
          Created {fullDay(booking.created)}
        </p>
        {booking.conflict && (
          <p className="inline-note tone-error">
            <Icon name="alert" size={16} />
            This overlaps another stay in {unitById(booking.unit).code}. Choose Modify to move it to
            a free studio.
          </p>
        )}
        <BookingTabs key={`${booking.ref}-${open.tab}`} booking={booking} start={open.tab} />
      </Drawer>
      {dialog === "modify" && <ModifyDialog booking={booking} onClose={() => setDialog("")} />}
      {dialog === "cancel" && <CancelDialog booking={booking} onClose={() => setDialog("")} />}
    </>
  );
}

/* New booking, block or owner stay */
const kinds = { booking: "Booking", blocked: "Block dates", owner: "Owner stay" };
const types = ["booking", "blocked", "owner"] as const;
export function NewBooking() {
  const hq = useHq();
  const { preset, setPreset, clash, addBooking, bookings, setOpen, showToast, me, say, role } = hq;
  const asked = new URLSearchParams(window.location.search).get("type");
  const [type, setType] = useState<"booking" | "blocked" | "owner">(
    asked === "blocked" || asked === "owner" ? asked : "booking",
  );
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
  const [payment, setPayment] = useState("Send payment link");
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
    setPreset(null);
    showToast({ message: type === "booking" ? `Booking ${ref} created` : "Dates blocked" });
    navigate(canOpen(role, "calendar") ? "/hq/calendar" : "/hq/bookings");
    if (type === "booking") setOpen({ ref });
  }
  return (
    <form className="hq-grid new-booking" noValidate onSubmit={submit}>
      <div className="span-8 hq-stack">
        <section className="card">
          <Tabs
            label="What to add"
            tabs={Object.values(kinds)}
            value={kinds[type]}
            onChange={(label) => setType(types.find((one) => kinds[one] === label)!)}
          />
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
            <section className="card">
              <h2>Guest</h2>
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
            <section className="card">
              <h2>Price and extras</h2>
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
                <Choose
                  label="Payment"
                  value={payment}
                  options={["Send payment link", "Mark as paid"]}
                  onChange={setPayment}
                />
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
          <section className="card">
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
      </div>
      <aside className="span-4 card price-side">
        <h2>{type === "booking" ? "Price" : "Summary"}</h2>
        <Facts
          rows={[
            ["Unit", unit.code],
            ["Dates", `${shortDay(start)} → ${shortDay(start + nights)}`],
          ]}
        />
        {type === "booking" && (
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
        )}
        {tried && problems.length > 0 && (
          <div className="inline-note tone-error" role="alert">
            <Icon name="alert" size={16} />
            <ul>
              {problems.map((one) => (
                <li key={one}>{one}</li>
              ))}
            </ul>
          </div>
        )}
        <Button type="submit">
          {type === "booking"
            ? "Create booking"
            : type === "owner"
              ? "Add owner stay"
              : "Block dates"}
        </Button>
        <Button
          variant="secondary"
          onClick={() => {
            setPreset(null);
            window.history.back();
          }}
        >
          Go back
        </Button>
        <p className="card-note">Today is {fullDay(TODAY)}.</p>
      </aside>
    </form>
  );
}
