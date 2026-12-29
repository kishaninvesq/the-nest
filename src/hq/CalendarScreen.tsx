import { useState } from "react";
import { Button, Icon, IconButton } from "../nest";
import { navigate } from "../router";
import { ModifyDialog } from "./Bookings";
import {
  buildings,
  channels,
  day,
  shortDay,
  stages,
  unitById,
  type Channel,
  type Stage,
} from "./data";
import { useHq } from "./store";
import { Legend, Timeline, type Move, type Pick } from "./Timeline";
import { FilterChip, PageActions, Switch, Tabs } from "./ui";

const zooms = {
  Week: { days: 7, width: 132, step: 7 },
  "2 weeks": { days: 14, width: 72, step: 7 },
  Month: { days: 31, width: 44, step: 14 },
} as const;
type Zoom = keyof typeof zooms;

export function CalendarScreen() {
  const hq = useHq();
  const { may, opens, setPreset } = hq;
  const [zoom, setZoom] = useState<Zoom>("2 weeks");
  const [from, setFrom] = useState(-2);
  const [building, setBuilding] = useState("");
  const [owner, setOwner] = useState("");
  const [groupBy, setGroupBy] = useState<"building" | "owner">("building");
  const [channel, setChannel] = useState<Channel | "">("");
  const [stage, setStage] = useState<Stage | "">("");
  const [prices, setPrices] = useState(false);
  const [legend, setLegend] = useState(false);
  const [totals, setTotals] = useState(true);
  const [move, setMove] = useState<Move | null>(null);
  const [pick, setPick] = useState<Pick | null>(null);
  const { days, width, step } = zooms[zoom];
  const [moves, adds, blocks] = [may("bookings.edit"), may("bookings.add"), may("calendar.block")];
  const start = (type: string) => {
    if (!pick) return;
    setPreset({ unit: pick.unit, start: pick.start, nights: pick.nights });
    navigate(`/hq/bookings/new${type && `?type=${type}`}`);
  };
  return (
    <div className="hq-stack">
      {(adds || blocks) && (
        <PageActions>
          <Button onClick={() => navigate(adds ? "/hq/bookings/new" : "/hq/bookings/new?type=blocked")}>
            <Icon name="plus" size={16} />
            {adds ? "Add booking" : "Block dates"}
          </Button>
        </PageActions>
      )}
      <div className="toolbar calendar-bar">
        <div className="date-nav">
          <IconButton icon="left" label="Earlier" onClick={() => setFrom(from - step)} />
          <Button variant="secondary" onClick={() => setFrom(-2)}>
            Today
          </Button>
          <IconButton icon="right" label="Later" onClick={() => setFrom(from + step)} />
        </div>
        <strong role="status" className="range-label">
          {shortDay(from)} – {shortDay(from + days - 1)} {day(from + days - 1).getFullYear()}
        </strong>
        <Tabs label="Zoom" tabs={Object.keys(zooms) as Zoom[]} value={zoom} onChange={setZoom} />
        <FilterChip
          label="Building"
          value={building}
          options={buildings.map((name) => ({ value: name, label: name }))}
          onChange={setBuilding}
        />
        <FilterChip
          label="Owner"
          value={owner}
          options={hq.flow.accounts
            .filter((one) => hq.flow.listings.some((listing) => listing.ownerId === one.id && listing.unitId))
            .map((one) => ({ value: one.id, label: one.name }))}
          onChange={setOwner}
        />
        <FilterChip
          label="Group by"
          value={groupBy === "owner" ? "owner" : ""}
          all="Building"
          options={[{ value: "owner", label: "Owner" }]}
          onChange={(value) => setGroupBy(value === "owner" ? "owner" : "building")}
        />
        <FilterChip
          label="Channel"
          value={channel}
          options={(Object.keys(channels) as Channel[]).map((value) => ({
            value,
            label: channels[value].label,
          }))}
          onChange={setChannel}
        />
        <FilterChip
          label="Status"
          value={stage}
          all="Any"
          options={(Object.keys(stages) as Stage[])
            .filter((one) => one !== "cancelled" && one !== "noshow")
            .map((value) => ({ value, label: stages[value] }))}
          onChange={setStage}
        />
        <span className="toolbar-end">
          {(opens("bookings") || opens("rates")) && (
            <label className="switch-label">
              <Switch label="Show prices" on={prices} onChange={setPrices} />
              Prices
            </label>
          )}
          <label className="switch-label">
            <Switch label="Show occupancy" on={totals} onChange={setTotals} />
            Occupancy
          </label>
          <span className="legend-wrap">
            <button
              type="button"
              className="hq-link"
              aria-expanded={legend}
              onClick={() => setLegend(!legend)}
            >
              Legend
            </button>
            {legend && (
              <div className="legend-pop" onKeyDown={(event) => event.key === "Escape" && setLegend(false)}>
                <Legend />
              </div>
            )}
          </span>
        </span>
      </div>
      <Timeline
        {...{ from, days, width, building, owner, groupBy, channel, stage, prices, totals }}
        onMove={moves ? setMove : undefined}
        onPick={adds || blocks ? setPick : undefined}
      />
      {(moves || adds || blocks) && (
        <p className="card-note">
          {[
            moves && "Drag a booking to move it, or drag its end to change the stay.",
            (adds || blocks) && `Drag across empty days to ${adds ? "add one" : "block them"}.`,
            `Without a mouse, ${[
              (adds || blocks) && `use ${adds ? "Add booking" : "Block dates"}`,
              moves && "open a booking and choose Modify",
            ]
              .filter(Boolean)
              .join(", or ")}.`,
          ]
            .filter(Boolean)
            .join(" ")}
        </p>
      )}
      {move && (
        <ModifyDialog
          booking={move.booking}
          start={move.start}
          nights={move.nights}
          onClose={() => setMove(null)}
        />
      )}
      {pick && (
        <>
          <button
            type="button"
            className="pick-shade"
            aria-label="Close"
            onClick={() => setPick(null)}
          />
          <div
            className="pick-menu"
            role="group"
            aria-label={`${unitById(pick.unit).code} from ${shortDay(pick.start)}`}
            style={{
              left: Math.min(pick.x, window.innerWidth - 240),
              top: Math.min(pick.y, window.innerHeight - 220),
            }}
            onKeyDown={(event) => event.key === "Escape" && setPick(null)}
          >
            <p>
              {unitById(pick.unit).code} · {shortDay(pick.start)} –{" "}
              {shortDay(pick.start + pick.nights)}
            </p>
            {adds && (
              <button type="button" autoFocus onClick={() => start("")}>
                New booking
              </button>
            )}
            {blocks && (
              <>
                <button type="button" autoFocus={!adds} onClick={() => start("blocked")}>
                  Block dates
                </button>
                <button type="button" onClick={() => start("owner")}>
                  Owner stay
                </button>
              </>
            )}
          </div>
        </>
      )}
    </div>
  );
}
