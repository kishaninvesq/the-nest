import { useState } from "react";
import { save } from "../downloads";
import { Button, Icon } from "../nest";
import { IdDecision } from "./Bookings";
import {
  aed,
  aed2,
  endOf,
  fullDay,
  isSale,
  monthOf,
  monthStart,
  percent,
  performance,
  permitState,
  plural,
  shortDay,
  terms,
  totalOf,
  unitById,
  units,
  type Booking,
  type Unit,
} from "./data";
import { useHq } from "./store";
import {
  Avatar,
  Card,
  ChannelBadge,
  Chip,
  Choose,
  DataTable,
  Empty,
  Facts,
  Flag,
  RegChip,
  SecureViewer,
  Tabs,
} from "./ui";

const tabs = ["ID review", "Registrations", "Unit permits", "Tourism Dirham"] as const;
const starts: Record<string, (typeof tabs)[number]> = {
  permits: "Unit permits",
  registrations: "Registrations",
};
export const PermitChip = ({ unit }: { unit: Unit }) => {
  const state = permitState(unit);
  return (
    <Chip
      tone={state === "Valid" ? "success" : state === "Expired" ? "error" : "warning"}
      icon={state === "Valid" ? "check" : state === "Expired" ? "close" : "clock"}
    >
      {state}
    </Chip>
  );
};

export function Compliance({ start = "" }: { start?: string }) {
  const { bookings, setOpen, showToast, record, may } = useHq();
  const [tab, setTab] = useState<(typeof tabs)[number]>(starts[start] ?? "ID review");
  const [back, setBack] = useState("1");
  const queue = bookings
    .filter((one) => one.id === "uploaded" && one.state === "active")
    .sort((a, b) => a.start - b.start);
  const [picked, setPicked] = useState("");
  const current = queue.find(({ ref }) => ref === picked) ?? queue[0];
  const upcoming = bookings.filter(
    (one) => isSale(one) && one.state === "active" && one.start > -8 && one.start < 15,
  );
  const from = monthStart(Number(back));
  const to = Number(back) ? monthStart(Number(back) - 1) : 1;
  const dirham = units.map((unit) => {
    const { nights } = performance(bookings, from, to, (one) => one.unit === unit.id);
    return { unit, nights, due: nights * terms.tourism };
  });
  const total = dirham.reduce((sum, { due }) => sum + due, 0);
  return (
    <div className="hq-stack">
      <Tabs
        label="Compliance"
        tabs={tabs}
        value={tab}
        onChange={setTab}
        counts={{ "ID review": queue.length }}
      />
      {tab === "ID review" && (
        <>
          <p className="inline-note">
            <Icon name="info" size={16} />
            IDs are deleted automatically {terms.idRetentionDays} days after checkout. To be
            confirmed with the client’s lawyer.
          </p>
          {current ? (
            <div className="hq-grid">
              <ul className="span-4 review-queue" aria-label="IDs to review">
                {queue.map((one) => (
                  <li key={one.ref}>
                    <button
                      type="button"
                      aria-current={one.ref === current.ref}
                      onClick={() => setPicked(one.ref)}
                    >
                      <Avatar name={one.guest} />
                      <span>
                        <strong>{one.guest}</strong>
                        <small>
                          {one.start <= 0
                            ? "Arrives today"
                            : one.start === 1
                              ? "Arrives tomorrow"
                              : `Arrives in ${one.start} days`}{" "}
                          · {unitById(one.unit).code}
                        </small>
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
              <Card className="span-8" title={current.guest}>
                <SecureViewer key={current.ref} booking={current} />
                <Facts
                  rows={[
                    ["Name on booking", current.guest],
                    ["Name on document", current.guest],
                    ["Nationality", current.country],
                    ["Document number", "•••• 4417"],
                    ["Expires", "Aug 2031"],
                  ]}
                />
                <IdDecision key={`d-${current.ref}`} booking={current} />
              </Card>
            </div>
          ) : (
            <Empty title="No IDs to review. You’re up to date." />
          )}
        </>
      )}
      {tab === "Registrations" && (
        <DataTable<Booking>
          caption="Building registrations"
          rows={upcoming}
          id={(one) => one.ref}
          initialSort="start"
          onOpen={(one) => setOpen({ ref: one.ref, tab: "Guests & ID" })}
          openLabel={(one) => `registration for ${one.guest}`}
          columns={[
            {
              key: "guest",
              label: "Guest",
              cell: (one) => <strong>{one.guest}</strong>,
              sort: (one) => one.guest,
            },
            {
              key: "unit",
              label: "Unit",
              cell: (one) => unitById(one.unit).code,
              sort: (one) => one.unit,
            },
            {
              key: "start",
              label: "Arrives",
              cell: (one) => fullDay(one.start),
              sort: (one) => one.start,
            },
            {
              key: "reg",
              label: "Registration",
              cell: (one) => <RegChip booking={one} />,
              sort: (one) => one.reg,
            },
            {
              key: "regRef",
              label: "Reference",
              cell: (one) => <span className="mono">{one.regRef || "None yet"}</span>,
            },
          ]}
        />
      )}
      {tab === "Unit permits" && (
        <DataTable<Unit>
          caption="DET unit permits"
          rows={units}
          id={(unit) => unit.id}
          initialSort="expires"
          columns={[
            {
              key: "unit",
              label: "Unit",
              cell: (unit) => <strong>{unit.code}</strong>,
              sort: (unit) => unit.code,
            },
            {
              key: "number",
              label: "Permit (sample)",
              cell: (unit) => <span className="mono">{unit.permit.number}</span>,
            },
            {
              key: "issued",
              label: "Issued",
              cell: (unit) => fullDay(unit.permit.issued),
              sort: (unit) => unit.permit.issued,
            },
            {
              key: "expires",
              label: "Expires",
              cell: (unit) => fullDay(unit.permit.expires),
              sort: (unit) => unit.permit.expires,
            },
            {
              key: "state",
              label: "Status",
              cell: (unit) => <PermitChip unit={unit} />,
              sort: permitState,
            },
            {
              key: "renew",
              label: "",
              cell: (unit) =>
                permitState(unit) !== "Valid" && may("compliance.register") && (
                  <Button
                    variant="secondary"
                    onClick={() => {
                      record(`Set a renewal reminder for ${unit.code}`);
                      showToast({ message: `Renewal reminder set for ${unit.code}` });
                    }}
                  >
                    Remind me to renew
                  </Button>
                ),
            },
          ]}
        />
      )}
      {tab === "Tourism Dirham" && (
        <Card
          title={`Tourism Dirham, ${monthOf(from)}`}
          action={
            <div className="card-actions">
              <Choose
                hidden
                label="Month"
                value={back}
                options={["0", "1", "2"].map((value) => ({
                  value,
                  label: monthOf(monthStart(Number(value))),
                }))}
                onChange={setBack}
              />
              {may("download") && (
                <Button
                  variant="secondary"
                  onClick={() =>
                    save(
                      `tourism-dirham-${monthOf(from).replace(" ", "-")}.csv`,
                      "text/csv",
                      [
                        "Unit,Nights sold,AED due",
                        ...dirham.map(({ unit, nights, due }) => `${unit.code},${nights},${due}`),
                        `Total,,${total}`,
                      ].join("\n"),
                    )
                  }
                >
                  <Icon name="download" size={16} />
                  Export
                </Button>
              )}
            </div>
          }
        >
          <table className="hq-table is-small">
            <thead>
              <tr>
                <th scope="col">Unit</th>
                <th scope="col" className="end">
                  Nights sold
                </th>
                <th scope="col" className="end">
                  At AED {terms.tourism} a night
                </th>
              </tr>
            </thead>
            <tbody>
              {dirham.map(({ unit, nights, due }) => (
                <tr key={unit.id}>
                  <th scope="row">{unit.code}</th>
                  <td className="end">{nights}</td>
                  <td className="end">{aed2(due)}</td>
                </tr>
              ))}
              <tr className="is-total">
                <th scope="row">Total</th>
                <td className="end">{dirham.reduce((sum, { nights }) => sum + nights, 0)}</td>
                <td className="end">{aed2(total)}</td>
              </tr>
            </tbody>
          </table>
          <p className="card-note">The filing format is still to be confirmed.</p>
        </Card>
      )}
    </div>
  );
}

export function Guests() {
  const { bookings, setOpen, open } = useHq();
  const [term, setTerm] = useState("");
  const names = [...new Set(bookings.filter(isSale).map(({ guest }) => guest))];
  const all = names.map((name) => {
    const stays = bookings
      .filter((one) => one.guest === name && one.state === "active" && isSale(one))
      .sort((a, b) => b.start - a.start);
    return {
      name,
      stays,
      latest: stays[0] ?? bookings.find((one) => one.guest === name)!,
      spent: stays.filter(({ paid }) => paid).reduce((sum, one) => sum + totalOf(one), 0),
      first: [...stays].sort((a, b) => a.start - b.start)[0] ?? bookings.find((one) => one.guest === name)!,
    };
  });
  const rows = all.filter(({ name }) => name.toLowerCase().includes(term.trim().toLowerCase()));
  const returning = all.filter(({ stays }) => stays.length > 1).length;
  const refs = rows.map(({ latest }) => latest.ref);
  return (
    <div className="hq-stack">
      <div className="stat-strip">
        <div className="tile">
          <small>Total guests</small>
          <strong>{all.length}</strong>
        </div>
        <div className="tile">
          <small>Returning</small>
          <strong>{percent(returning / (all.length || 1))}</strong>
          <span>{plural(returning, "guest")} with 2+ stays</span>
        </div>
        <div className="tile">
          <small>Average rating given</small>
          <strong>4.8</strong>
          <span>From sample reviews</span>
        </div>
      </div>
      <div className="toolbar filter-bar">
        <label className="search-box">
          <span className="sr-only">Search guests</span>
          <Icon name="search" size={16} />
          <input
            type="search"
            placeholder="Guest name"
            value={term}
            onChange={(event) => setTerm(event.target.value)}
          />
        </label>
      </div>
      <DataTable
        caption="Guests"
        file="nest-guests"
        rows={rows}
        id={(row) => row.name}
        initialSort="name"
        selected={rows.find(({ latest }) => latest.ref === open?.ref)?.name}
        onOpen={(row) => setOpen({ ref: row.latest.ref, list: refs })}
        openLabel={(row) => `${row.name}, latest booking`}
        columns={[
          {
            key: "name",
            label: "Guest",
            sort: (row) => row.name,
            text: (row) => row.name,
            cell: (row) => (
              <span className="with-avatar">
                <Avatar name={row.name} />
                <span className="cell-two">
                  <span>
                    {row.name} <Flag code={row.latest.country} />
                  </span>
                  {row.stays.length > 1 ? (
                    <span>
                      <Chip tone="gold" icon="refresh">
                        Returning ×{row.stays.length}
                      </Chip>
                    </span>
                  ) : (
                    <span>First stay</span>
                  )}
                </span>
              </span>
            ),
          },
          {
            key: "last",
            label: "Latest stay",
            sort: (row) => row.latest.start,
            text: (row) => fullDay(row.latest.start),
            cell: (row) => (
              <span className="cell-two">
                <span>
                  {shortDay(row.latest.start)} – {shortDay(endOf(row.latest))}
                </span>
                <span>{unitById(row.latest.unit).code}</span>
              </span>
            ),
          },
          {
            key: "spent",
            label: "Lifetime value",
            end: true,
            sort: (row) => row.spent,
            text: (row) => row.spent,
            cell: (row) => aed(row.spent),
          },
          {
            key: "channel",
            label: "Source",
            sort: (row) => row.first.channel,
            text: (row) => row.first.channel,
            cell: (row) => <ChannelBadge channel={row.first.channel} />,
          },
        ]}
      />
    </div>
  );
}
