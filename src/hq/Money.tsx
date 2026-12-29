import { useState } from "react";
import { savePdf } from "../downloads";
import { Button, Icon } from "../nest";
import { navigate } from "../router";
import { CodeInput } from "../ui";
import {
  aed,
  aed2,
  endOf,
  fullDay,
  monthStart,
  owners,
  percent,
  performance,
  plural,
  shortDay,
  statementFor,
  terms,
  transactionsOf,
  unitById,
  weekday,
  type Booking,
  type Owner,
  type Transaction,
} from "./data";
import { useHq } from "./store";
import { Kpi } from "./Today";
import { Card, ChannelMark, Chip, Choose, Confirm, DataTable, Drawer, Empty, Facts, PageActions, Tabs } from "./ui";
import { Dialog } from "../controls";

const tabs = ["Transactions", "Refunds", "Deposit holds", "Channel payouts"] as const;
const statusTone = { Paid: "success", Due: "warning", Held: "info", Done: "neutral" } as const;
const statusIcon = { Paid: "check", Due: "clock", Held: "lock", Done: "check" } as const;

export function Payments() {
  const { bookings, setOpen, update, showToast, may } = useHq();
  const releases = may("bookings.deposits");
  const [tab, setTab] = useState<(typeof tabs)[number]>("Transactions");
  const [releasing, setReleasing] = useState(false);
  // Holds and releases aren't money moving, so they're kept out of transactions.
  const all = transactionsOf(bookings).filter(
    ({ type }) => type === "Charge" || type === "Refund" || type === "Capture",
  );
  const from = monthStart(0);
  const month = all.filter(({ on }) => on >= from);
  const sum = (list: Transaction[]) => list.reduce((total, { amount }) => total + amount, 0);
  const collected = sum(month.filter(({ type, status }) => type === "Charge" && status === "Paid"));
  const refunded = -sum(month.filter(({ type }) => type === "Refund"));
  const held = bookings
    .filter(({ deposit }) => deposit === "held")
    .sort((a, b) => endOf(a) - endOf(b));
  const dueToday = held.filter((one) => endOf(one) + terms.releaseDays <= 0);
  const soon = held.filter((one) => endOf(one) + terms.releaseDays === 1);
  // Channels pay out the day after arrival, so stays that start today or later are still to come.
  const pending = bookings.filter(
    (one) =>
      one.state === "active" &&
      !one.conflict &&
      (one.channel === "airbnb" || one.channel === "booking") &&
      one.start >= 0 &&
      one.start < 8,
  );
  const channelNet = (one: Booking) => one.rate * one.nights * (1 - terms.channelFee[one.channel]);
  const columns = [
    {
      key: "on",
      label: "Date",
      cell: (one: Transaction) => fullDay(one.on),
      sort: (one: Transaction) => one.on,
      text: (one: Transaction) => fullDay(one.on),
    },
    {
      key: "ref",
      label: "Booking",
      cell: (one: Transaction) => (
        <span className="cell-two">
          <span>{one.guest}</span>
          <span className="mono">{one.ref}</span>
        </span>
      ),
      sort: (one: Transaction) => one.guest,
      text: (one: Transaction) => `${one.ref} ${one.guest}`,
    },
    {
      key: "by",
      label: "Collected by",
      cell: (one: Transaction) =>
        one.gateway === "Channel" ? (
          <span className="channel-badge">
            <ChannelMark channel={one.method === "Airbnb" ? "airbnb" : "booking"} />
            {one.method}
          </span>
        ) : (
          <span className="channel-badge">
            <ChannelMark channel="direct" />
            The Nest card gateway
          </span>
        ),
      sort: (one: Transaction) => one.gateway + one.method,
      text: (one: Transaction) => (one.gateway === "Channel" ? one.method : "The Nest card gateway"),
    },
    {
      key: "type",
      label: "Type",
      cell: (one: Transaction) => one.type,
      sort: (one: Transaction) => one.type,
      text: (one: Transaction) => one.type,
    },
    {
      key: "method",
      label: "Method",
      cell: (one: Transaction) =>
        one.gateway === "Channel" ? <small>Paid to the channel</small> : one.method,
      text: (one: Transaction) => (one.gateway === "Channel" ? "Paid to the channel" : one.method),
    },
    {
      key: "amount",
      label: "Amount",
      end: true,
      cell: (one: Transaction) => aed2(one.amount),
      sort: (one: Transaction) => one.amount,
      text: (one: Transaction) => one.amount,
    },
    {
      key: "status",
      label: "Status",
      cell: (one: Transaction) => (
        <Chip tone={statusTone[one.status]} icon={statusIcon[one.status]}>
          {one.status}
        </Chip>
      ),
      sort: (one: Transaction) => one.status,
      text: (one: Transaction) => one.status,
    },
  ];
  return (
    <div className="hq-stack">
      <div className="kpi-row">
        <Kpi label="Collected this month" value={aed(collected)} note="Charges paid" />
        <Kpi label="Refunded this month" value={aed(refunded)} note="Cancelled bookings" />
        <Kpi
          label="Channel payouts to come"
          value={aed(pending.reduce((total, one) => total + channelNet(one), 0))}
          note="Next 7 days, after channel fees"
        />
        <Kpi
          label="Deposit holds (not charged)"
          value={aed(held.length * terms.deposit)}
          note={`${plural(held.length, "hold")} · ${dueToday.length} release today`}
        />
      </div>
      <Tabs
        label="Payments"
        tabs={tabs}
        value={tab}
        onChange={setTab}
        counts={{ "Deposit holds": held.length }}
      />
      {(tab === "Transactions" || tab === "Refunds") && (
        <DataTable<Transaction>
          key={tab}
          caption={tab}
          file={`nest-${tab.toLowerCase()}`}
          rows={tab === "Refunds" ? all.filter(({ type }) => type === "Refund") : all}
          id={(one) => one.id}
          initialSort="-on"
          onOpen={(one) => setOpen({ ref: one.ref, tab: "Payments" })}
          openLabel={(one) => `${one.type.toLowerCase()} for ${one.guest}`}
          columns={columns}
          empty="No refunds yet."
        />
      )}
      {tab === "Deposit holds" && (
        <>
          <p className="inline-note tone-info">
            <Icon name="lock" size={16} />
            A hold reserves {aed(terms.deposit)} on the guest’s card without charging it. Releasing it
            moves no money, so holds never appear as transactions.
          </p>
          <div className="board hold-board">
            {[
              {
                name: "Held",
                list: held.filter((one) => endOf(one) + terms.releaseDays > 1),
                empty: "No holds waiting.",
              },
              {
                name: "Release due",
                list: held.filter((one) => endOf(one) + terms.releaseDays <= 1),
                empty: "Nothing to release today.",
              },
              {
                name: "Released or captured",
                list: bookings
                  .filter(({ deposit }) => deposit === "released" || deposit === "partly")
                  .sort((a, b) => endOf(b) - endOf(a))
                  .slice(0, 8),
                empty: "None yet.",
              },
            ].map(({ name, list, empty }) => (
              <section key={name} aria-label={`${name}, ${list.length}`}>
                <header>
                  <h2>{name}</h2>
                  <span className="count">{list.length}</span>
                  {name === "Release due" && dueToday.length > 0 && releases && (
                    <Button variant="secondary" className="board-action" onClick={() => setReleasing(true)}>
                      Release all due today ({dueToday.length})
                    </Button>
                  )}
                </header>
                {list.length ? (
                  <ul>
                    {list.map((one) => {
                      const release = endOf(one) + terms.releaseDays;
                      return (
                        <li key={one.ref} className="board-card">
                          <button
                            type="button"
                            className="board-open"
                            onClick={() => setOpen({ ref: one.ref, list: list.map(({ ref }) => ref) })}
                          >
                            <strong>{one.guest}</strong>
                            <small>
                              {unitById(one.unit).code} · checkout {shortDay(endOf(one))}
                            </small>
                          </button>
                          <p className="lead-value">
                            {one.deposit === "partly" ? `${aed(one.captured ?? 0)} captured` : aed(terms.deposit)}
                          </p>
                          <footer>
                            {one.deposit === "held" ? (
                              <>
                                <Chip tone={release <= 1 ? "warning" : "info"} icon="clock">
                                  {release <= 0
                                    ? "Due today"
                                    : release === 1
                                      ? "Due tomorrow"
                                      : `Due ${weekday(release)} ${shortDay(release)}`}
                                </Chip>
                                {releases && (
                                  <Button
                                    variant="secondary"
                                    onClick={() => {
                                      update(one.ref, { deposit: "released" }, "Released the deposit hold");
                                      showToast({
                                        message: `Deposit hold released for ${one.guest}`,
                                        action: {
                                          label: "Undo",
                                          run: () => update(one.ref, { deposit: "held" }, "Undid the release"),
                                        },
                                      });
                                    }}
                                  >
                                    Release now
                                  </Button>
                                )}
                              </>
                            ) : (
                              <Chip tone={one.deposit === "partly" ? "warning" : "success"} icon="check">
                                {one.deposit === "partly" ? "Rest released" : "Released"}
                              </Chip>
                            )}
                          </footer>
                        </li>
                      );
                    })}
                  </ul>
                ) : (
                  <p className="board-empty">{empty}</p>
                )}
              </section>
            ))}
          </div>
        </>
      )}
      {tab === "Channel payouts" && (
        <DataTable<Booking>
          caption="Payouts expected from channels"
          rows={pending}
          id={(one) => one.ref}
          initialSort="start"
          columns={[
            {
              key: "start",
              label: "Expected",
              cell: (one) => fullDay(one.start + 1),
              sort: (one) => one.start,
            },
            { key: "guest", label: "Guest", cell: (one) => one.guest, sort: (one) => one.guest },
            {
              key: "gross",
              label: "Room revenue",
              end: true,
              cell: (one) => aed2(one.rate * one.nights),
              sort: (one) => one.rate * one.nights,
            },
            {
              key: "fee",
              label: `Channel fee (${percent(terms.channelFee.airbnb)} sample)`,
              end: true,
              cell: (one) => aed2(-one.rate * one.nights * terms.channelFee[one.channel]),
            },
            {
              key: "net",
              label: "To receive",
              end: true,
              cell: (one) => <strong>{aed2(channelNet(one))}</strong>,
              sort: channelNet,
            },
          ]}
        />
      )}
      {releasing && (
        <Confirm
          title={`Release ${plural(dueToday.length, "deposit")}?`}
          action={`Release ${plural(dueToday.length, "deposit hold")}`}
          onClose={() => setReleasing(false)}
          onConfirm={() => {
            dueToday.forEach((one) =>
              update(one.ref, { deposit: "released" }, "Released the deposit"),
            );
            showToast({ message: `${plural(dueToday.length, "deposit")} released` });
            setReleasing(false);
          }}
        >
          <ul className="plain-list">
            {dueToday.map((one) => (
              <li key={one.ref}>
                {one.guest} <strong>{aed2(terms.deposit)}</strong>
              </li>
            ))}
          </ul>
        </Confirm>
      )}
    </div>
  );
}

/* Owners */
type Statement = ReturnType<typeof statementFor>;
export const statementRows = (one: Statement): [string, number][] => [
  ["Room revenue", one.revenue],
  ["Channel fees", -one.channelFees],
  ["Payment fees", -one.paymentFees],
  [`Management fee (${percent(terms.managementFee)} sample)`, -one.managementFee],
  ...one.expenses.map(({ label, amount, unit }): [string, number] => [
    `${label}, ${unitById(unit).code}`,
    -amount,
  ]),
];
export function StatementSheet({ owner, statement }: { owner: Owner; statement: Statement }) {
  return (
    <article className="statement">
      <header>
        <strong>THE NEST</strong>
        <span>Owner statement</span>
      </header>
      <h3>{statement.month}</h3>
      <p>
        {owner.name} · {owner.units.map((id) => unitById(id).code).join(", ")} ·{" "}
        {plural(statement.nights, "night")} sold
      </p>
      <dl className="price-list">
        {statementRows(statement).map(([label, amount]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{aed2(amount)}</dd>
          </div>
        ))}
        <div className="is-total">
          <dt>Paid to you</dt>
          <dd>{aed2(statement.net)}</dd>
        </div>
      </dl>
      <small>
        Sample figures. Paid by bank transfer to the account ending {owner.bank.slice(-4)}.
      </small>
    </article>
  );
}
export const downloadStatement = (owner: Owner, statement: Statement) =>
  savePdf(
    `statement-${owner.name.toLowerCase().replace(/ /g, "-")}-${statement.month.toLowerCase().replace(" ", "-")}.pdf`,
    [
      ["THE NEST: owner statement"],
      ["Sample figures from the design preview."],
      [""],
      ["Owner", owner.name],
      ["Month", statement.month],
      ["Units", owner.units.map((id) => unitById(id).code).join(", ")],
      [""],
      ...statementRows(statement).map(([label, amount]): [string, string] => [
        label,
        aed2(amount).replace("−", "-"),
      ]),
      ["Paid to you", aed2(statement.net)],
    ],
  );

const steps = ["Draft", "Approved", "Sent", "Paid"] as const;
type Step = (typeof steps)[number];

function OwnerDetail({ owner }: { owner: Owner }) {
  const { bookings, expenses } = useHq();
  const statement = statementFor(bookings, owner, 1, expenses);
  return (
    <div className="hq-stack">
      <div className="detail-head">
        <div>
          <h2>{owner.name}</h2>
          <p>With The Nest since {owner.since}</p>
        </div>
        <Button variant="secondary" onClick={() => navigate("/hq/owners")}>
          All owners
        </Button>
      </div>
      <div className="hq-grid">
        <div className="span-6 hq-stack">
          <Card title="Details">
            <Facts
              rows={[
                ["Payout method", "Bank transfer"],
                ["Account", owner.bank],
                ["Management fee", `${percent(terms.managementFee)} (sample)`],
                ["Documents", "Title deed, contract, Emirates ID"],
              ]}
            />
            <p className="card-note">
              Account numbers are masked. Documents open in the secure viewer.
            </p>
          </Card>
          <Card title="Units this month">
            <ul className="recent-list">
              {owner.units.map((id) => {
                const now = performance(bookings, monthStart(0), 1, (one) => one.unit === id, 1);
                return (
                  <li key={id}>
                    <button type="button" onClick={() => navigate(`/hq/properties/${id}`)}>
                      <strong>{unitById(id).code}</strong>
                      <span>{percent(now.occupancy)} occupied</span>
                    </button>
                    <span className="end">{aed(now.revenue)}</span>
                  </li>
                );
              })}
            </ul>
          </Card>
        </div>
        <Card
          className="span-6"
          title="Latest statement"
          action={
            <Button variant="secondary" onClick={() => downloadStatement(owner, statement)}>
              <Icon name="download" size={16} />
              PDF
            </Button>
          }
        >
          <StatementSheet owner={owner} statement={statement} />
        </Card>
      </div>
    </div>
  );
}

export function Owners({ id }: { id?: string }) {
  const { bookings, expenses, record, showToast, may, opens } = useHq();
  const approves = may("payouts.approve");
  const [back, setBack] = useState("1");
  const [progress, setProgress] = useState<Record<string, Step>>({});
  const [preview, setPreview] = useState<Owner | null>(null);
  const [paying, setPaying] = useState<"" | "check" | "code">("");
  const owner = owners.find((one) => one.id === id);
  if (id)
    return owner ? (
      <OwnerDetail owner={owner} />
    ) : (
      <Empty title="There’s no owner with that number." />
    );
  const rows = owners.map((one) => ({
    owner: one,
    statement: statementFor(bookings, one, Number(back), expenses),
    step: progress[`${one.id}-${back}`] ?? "Draft",
  }));
  const set = (one: Owner, step: Step) =>
    setProgress((all) => ({ ...all, [`${one.id}-${back}`]: step }));
  const ready = rows.filter(({ step }) => step === "Sent");
  const total = ready.reduce((sum, { statement }) => sum + statement.net, 0);
  return (
    <div className="hq-stack">
      <div className="toolbar">
        <Choose
          hidden
          label="Statement month"
          value={back}
          options={["1", "2"].map((value) => ({
            value,
            label: statementFor(bookings, owners[0], Number(value), expenses).month,
          }))}
          onChange={setBack}
        />
        <div className="approval-progress">
          <span>
            {rows.filter(({ step }) => step !== "Draft").length} of {rows.length} approved
          </span>
          <i aria-hidden="true">
            <b style={{ width: `${(rows.filter(({ step }) => step !== "Draft").length / rows.length) * 100}%` }} />
          </i>
        </div>
        {may("payouts.pay") && (
          <PageActions>
            <span className="why-disabled">
              <Button
                disabled={!ready.length}
                aria-describedby="payout-why"
                onClick={() => setPaying("check")}
              >
                {ready.length ? `Run ${plural(ready.length, "payout")} (${aed(total)})` : "Run payouts"}
              </Button>
              {!ready.length && (
                <small id="payout-why">
                  {approves ? "Approve and send" : "Someone has to approve and send"} {plural(rows.length, "statement")} first
                </small>
              )}
            </span>
          </PageActions>
        )}
      </div>
      <DataTable<(typeof rows)[number]>
        caption="Owner statements"
        file="nest-statements"
        rows={rows}
        id={({ owner }) => owner.id}
        onOpen={opens("owners") ? ({ owner }) => navigate(`/hq/owners/${owner.id}/payouts`) : undefined}
        openLabel={({ owner }) => owner.name}
        columns={[
          {
            key: "name",
            label: "Owner",
            cell: ({ owner }) => (
              <span>
                <strong>{owner.name}</strong>
                <small>{owner.units.map((one) => unitById(one).code).join(", ")}</small>
              </span>
            ),
            sort: ({ owner }) => owner.name,
            text: ({ owner }) => owner.name,
          },
          {
            key: "revenue",
            label: "Revenue",
            end: true,
            cell: ({ statement }) => aed2(statement.revenue),
            sort: ({ statement }) => statement.revenue,
            text: ({ statement }) => statement.revenue,
          },
          {
            key: "fees",
            label: "Fees",
            end: true,
            cell: ({ statement }) =>
              aed2(-(statement.channelFees + statement.paymentFees + statement.managementFee)),
            text: ({ statement }) =>
              -(statement.channelFees + statement.paymentFees + statement.managementFee),
          },
          {
            key: "costs",
            label: "Expenses",
            end: true,
            cell: ({ statement }) => aed2(-statement.expenseTotal),
            text: ({ statement }) => -statement.expenseTotal,
          },
          {
            key: "net",
            label: "Net payout",
            end: true,
            cell: ({ statement }) => <strong>{aed2(statement.net)}</strong>,
            sort: ({ statement }) => statement.net,
            text: ({ statement }) => statement.net,
          },
          {
            key: "step",
            label: "Status",
            cell: ({ step }) => (
              <Chip
                tone={step === "Paid" ? "success" : step === "Draft" ? "neutral" : "info"}
                icon={step === "Draft" ? "edit" : "check"}
              >
                {step}
              </Chip>
            ),
            text: ({ step }) => step,
          },
          {
            key: "act",
            label: "",
            cell: ({ owner, step }) =>
              step === "Draft" || !approves ? (
                <Button variant="secondary" onClick={() => setPreview(owner)}>
                  {approves ? "Review" : "View"}
                </Button>
              ) : step === "Approved" ? (
                <Button
                  variant="secondary"
                  onClick={() => {
                    set(owner, "Sent");
                    showToast({ message: `Statement sent to ${owner.name}` });
                  }}
                >
                  Send
                </Button>
              ) : null,
          },
        ]}
      />
      <p className="card-note">
        {approves
          ? "Review and approve each statement, send it to the owner, then run the payouts together."
          : "Each statement is approved and sent to its owner before the payouts run together."}
      </p>
      {preview && !approves && (
        <Drawer title={`Statement: ${preview.name}`} icon="document" onClose={() => setPreview(null)}>
          <StatementSheet
            owner={preview}
            statement={statementFor(bookings, preview, Number(back), expenses)}
          />
        </Drawer>
      )}
      {preview && approves && (
        <Confirm
          panel="document"
          title={`Statement: ${preview.name}`}
          action="Approve"
          onClose={() => setPreview(null)}
          onConfirm={() => {
            set(preview, "Approved");
            record(`Approved a statement for ${preview.name}`);
            setPreview(null);
          }}
        >
          <StatementSheet
            owner={preview}
            statement={statementFor(bookings, preview, Number(back), expenses)}
          />
        </Confirm>
      )}
      {paying === "check" && (
        <Confirm
          gold
          title="Run these payouts?"
          action="Continue"
          onClose={() => setPaying("")}
          onConfirm={() => setPaying("code")}
        >
          <ul className="plain-list">
            {ready.map(({ owner, statement }) => (
              <li key={owner.id}>
                {owner.name}, {owner.bank} <strong>{aed2(statement.net)}</strong>
              </li>
            ))}
            <li>
              Total <strong>{aed2(total)}</strong>
            </li>
          </ul>
        </Confirm>
      )}
      {paying === "code" && (
        <Dialog title="Confirm it’s you" onClose={() => setPaying("")}>
          <CodeInput
            sentTo="your authenticator app"
            onDone={() => {
              ready.forEach(({ owner }) => set(owner, "Paid"));
              record(`Ran payouts of ${aed2(total)} to ${plural(ready.length, "owner")}`);
              showToast({
                message: `${plural(ready.length, "payout")} sent, ${aed(total)} in total`,
              });
              setPaying("");
            }}
          />
        </Dialog>
      )}
    </div>
  );
}
