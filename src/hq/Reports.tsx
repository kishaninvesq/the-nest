import { useState } from "react";
import { save } from "../downloads";
import { Button, Icon } from "../nest";
import { Bars, ChannelShare, ChartCard, Columns, LineChart } from "./charts";
import {
  aed,
  buildings,
  channels,
  isSale,
  monthOf,
  monthStart,
  owners,
  percent,
  performance,
  sellingChannels,
  shortDay,
  terms,
  unitById,
  units,
  type Booking,
  type Channel,
} from "./data";
import { useHq } from "./store";
import { Kpi } from "./Today";
import { Choose, DataTable, Switch } from "./ui";

const ranges = {
  "Month to date": () => [monthStart(0), 1] as const,
  "Last 30 days": () => [-29, 1] as const,
  "Last month": () => [monthStart(1), monthStart(0)] as const,
};
type Range = keyof typeof ranges;

export function Reports() {
  const { bookings, may } = useHq();
  const [range, setRange] = useState<Range>("Month to date");
  const [building, setBuilding] = useState("");
  const [channel, setChannel] = useState<Channel | "">("");
  const [compare, setCompare] = useState(true);
  const [from, to] = ranges[range]();
  const days = to - from;
  // The same length of time, one month (or 30 days) earlier.
  const before = range === "Last 30 days" ? from - 30 : monthStart(range === "Last month" ? 2 : 1);
  const scope = (one: Booking) =>
    (!building || unitById(one.unit).building === building) &&
    (!channel || one.channel === channel);
  const inScope = units.filter((unit) => !building || unit.building === building);
  const now = performance(bookings, from, to, scope, inScope.length);
  const then = performance(bookings, before, before + days, scope, inScope.length);
  const change = (a: number, b: number) => (compare && b ? (a - b) / b : undefined);
  const daily = (start: number) =>
    Array.from({ length: days }, (_, index) =>
      performance(bookings, start + index, start + index + 1, scope, inScope.length),
    );
  const current = daily(from);
  const past = daily(before);
  const labels = Array.from({ length: days }, (_, index) => shortDay(from + index));
  const started = bookings.filter(
    (one) => isSale(one) && !one.conflict && scope(one) && one.start >= from && one.start < to,
  );
  const kept = started.filter(({ state }) => state === "active");
  const groups = (
    list: Booking[],
    value: (one: Booking) => number,
    steps: [string, number, number][],
  ) =>
    steps.map(([label, low, high]) => ({
      label,
      value: list.filter((one) => value(one) >= low && value(one) <= high).length,
    }));
  const lead = groups(kept, (one) => one.start - one.created, [
    ["0–7", 0, 7],
    ["8–14", 8, 14],
    ["15–21", 15, 21],
    ["22–28", 22, 28],
    ["29+", 29, 999],
  ]);
  const length = groups(kept, (one) => one.nights, [
    ["1–2", 1, 2],
    ["3", 3, 3],
    ["4", 4, 4],
    ["5", 5, 5],
    ["6+", 6, 99],
  ]);
  const byUnit = inScope
    .map((unit) => ({
      unit,
      ...performance(bookings, from, to, (one) => scope(one) && one.unit === unit.id, 1),
    }))
    .sort((a, b) => b.occupancy - a.occupancy);
  const amounts = Object.fromEntries(
    sellingChannels.map((one) => [
      one,
      performance(bookings, from, to, (booking) => scope(booking) && booking.channel === one)
        .revenue,
    ]),
  ) as Partial<Record<Channel, number>>;
  const shareTotal = Object.values(amounts).reduce((sum, value) => sum + value, 0) || 1;
  const lost = started.filter(({ state }) => state !== "active");
  const series = (name: string, pick: (one: (typeof current)[number]) => number) => [
    { name: range, values: current.map(pick) },
    ...(compare ? [{ name: `Previous ${name}`, values: past.map(pick) }] : []),
  ];
  const lineTable = (pick: (one: (typeof current)[number]) => number) => ({
    head: ["Day", range, ...(compare ? ["Previous period"] : [])],
    rows: labels.map((label, index) => [
      label,
      aed(pick(current[index])),
      ...(compare ? [aed(pick(past[index]))] : []),
    ]),
  });
  // Owners as the owner flow knows them, so a newly approved owner shows up here too.
  const ownerRows = owners
    .filter((owner) => owner.units.some((id) => inScope.some((unit) => unit.id === id)))
    .map((owner) => {
      const perf = performance(bookings, from, to, (one) => scope(one) && owner.units.includes(one.unit), owner.units.length);
      const net = perf.revenue * (1 - terms.managementFee) - perf.revenue * 0.12;
      const rating = owner.units.reduce((sum, id) => sum + unitById(id).rating, 0) / owner.units.length;
      return { owner, ...perf, net, rating };
    });
  return (
    <div className="hq-stack">
      <div className="toolbar">
        <Choose
          hidden
          label="Dates"
          value={range}
          options={Object.keys(ranges) as Range[]}
          onChange={setRange}
        />
        <Choose
          hidden
          label="Building"
          value={building}
          options={[{ value: "", label: "All buildings" }, ...buildings]}
          onChange={setBuilding}
        />
        <Choose
          hidden
          label="Channel"
          value={channel}
          options={[
            { value: "", label: "All channels" },
            ...sellingChannels.map((value) => ({
              value: value as Channel,
              label: channels[value].label,
            })),
          ]}
          onChange={setChannel}
        />
        <label className="switch-label">
          <Switch label="Compare with the previous period" on={compare} onChange={setCompare} />
          Compare
        </label>
        {may("download") && (
        <>
        <Button
          variant="secondary"
          onClick={() =>
            save(
              "nest-report.csv",
              "text/csv",
              [
                "Day,Room revenue,Occupancy,Average nightly rate",
                ...labels.map(
                  (label, index) =>
                    `${label},${current[index].revenue},${percent(current[index].occupancy)},${Math.round(current[index].adr)}`,
                ),
              ].join("\n"),
            )
          }
        >
          <Icon name="download" size={16} />
          CSV
        </Button>
        <Button variant="secondary" onClick={() => window.print()}>
          <Icon name="print" size={16} />
          Print or PDF
        </Button>
        </>
        )}
      </div>
      <div className="kpi-row">
        <Kpi
          label="Room revenue"
          value={aed(now.revenue)}
          change={change(now.revenue, then.revenue)}
          note={range}
        />
        <Kpi
          label="Occupancy"
          value={percent(now.occupancy)}
          change={change(now.occupancy, then.occupancy)}
          note={range}
        />
        <Kpi
          label="Average nightly rate"
          value={aed(now.adr)}
          change={change(now.adr, then.adr)}
          note={range}
        />
        <Kpi
          label="Revenue per available night"
          value={aed(now.revpar)}
          change={change(now.revpar, then.revpar)}
          note={range}
        />
      </div>
      <div className="chart-grid">
        <ChartCard title="Room revenue by night" note="AED" table={lineTable((one) => one.revenue)}>
          <LineChart
            name="Room revenue by night"
            labels={labels}
            series={series("period", (one) => one.revenue)}
            format={aed}
          />
        </ChartCard>
        <ChartCard
          title="Revenue per available night"
          note="AED"
          table={lineTable((one) => one.revpar)}
        >
          <LineChart
            name="Revenue per available night"
            labels={labels}
            series={series("period", (one) => one.revpar)}
            format={aed}
          />
        </ChartCard>
        <ChartCard
          title="Occupancy by unit"
          note="Share of nights sold"
          table={{
            head: ["Unit", "Occupancy", "Nights sold"],
            rows: byUnit.map((one) => [one.unit.code, percent(one.occupancy), one.nights]),
          }}
        >
          <Bars
            rows={byUnit.map((one) => ({
              label: one.unit.code,
              value: one.occupancy,
              detail: `${one.nights} of ${days} nights`,
            }))}
            format={percent}
          />
        </ChartCard>
        <ChartCard
          title="Channel mix"
          note="Share of room revenue"
          table={{
            head: ["Channel", "Revenue", "Share"],
            rows: sellingChannels.map((one) => [
              channels[one].label,
              aed(amounts[one] ?? 0),
              percent((amounts[one] ?? 0) / shareTotal),
            ]),
          }}
        >
          <ChannelShare amounts={amounts} format={aed} />
        </ChartCard>
        <ChartCard
          title="How far ahead guests book"
          note="Bookings by days before arrival"
          table={{
            head: ["Days ahead", "Bookings"],
            rows: lead.map((one) => [one.label, one.value]),
          }}
        >
          <Columns rows={lead} />
        </ChartCard>
        <ChartCard
          title="Length of stay"
          note="Bookings by nights"
          table={{
            head: ["Nights", "Bookings"],
            rows: length.map((one) => [one.label, one.value]),
          }}
        >
          <Columns rows={length} />
        </ChartCard>
      </div>
      <p className="card-note">
        {lost.length
          ? `${lost.length} of ${started.length} bookings with arrivals in this period were cancelled or didn’t show.`
          : "No cancellations or no-shows among arrivals in this period."}
      </p>
      <ChartCard
        title="Performance by owner"
        note="Gross room revenue in this period"
        table={{
          head: ["Owner", "Gross", "Net (estimate)", "Occupancy", "Rating"],
          rows: ownerRows.map((one) => [one.owner.name, aed(one.revenue), aed(one.net), percent(one.occupancy), one.rating.toFixed(1)]),
        }}
      >
        <Bars
          rows={ownerRows
            .sort((a, b) => b.revenue - a.revenue)
            .map((one) => ({ label: one.owner.name, value: one.revenue, detail: `${percent(one.occupancy)} occupied · rated ${one.rating.toFixed(1)}` }))}
          format={aed}
        />
      </ChartCard>
      <DataTable
        caption="Owner performance"
        rows={ownerRows}
        id={({ owner }) => owner.id}
        initialSort="-revenue"
        columns={[
          {
            key: "name",
            label: "Owner",
            cell: ({ owner }) => <strong>{owner.name}</strong>,
            sort: ({ owner }) => owner.name,
          },
          { key: "units", label: "Units", end: true, cell: ({ owner }) => owner.units.length },
          {
            key: "occupancy",
            label: "Occupancy",
            end: true,
            cell: ({ occupancy }) => percent(occupancy),
            sort: ({ occupancy }) => occupancy,
          },
          {
            key: "adr",
            label: "Nightly rate",
            end: true,
            cell: ({ adr }) => aed(adr),
            sort: ({ adr }) => adr,
          },
          {
            key: "revenue",
            label: "Revenue",
            end: true,
            cell: ({ revenue }) => aed(revenue),
            sort: ({ revenue }) => revenue,
          },
          {
            key: "net",
            label: "Net (estimate)",
            end: true,
            cell: ({ net }) => aed(net),
            sort: ({ net }) => net,
          },
          {
            key: "rating",
            label: "Rating",
            end: true,
            cell: ({ rating }) => rating.toFixed(1),
            sort: ({ rating }) => rating,
          },
          {
            key: "dirham",
            label: "Tourism Dirham",
            end: true,
            cell: ({ nights }) => aed(nights * terms.tourism),
          },
        ]}
      />
      <p className="card-note">
        {monthOf(0)} sample data. Room revenue only: cleaning, Tourism Dirham and extras are not
        counted.
      </p>
    </div>
  );
}
