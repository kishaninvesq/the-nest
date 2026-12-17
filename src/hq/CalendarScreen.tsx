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
import { canOpen, useHq } from "./store";
import { Legend, Timeline, type Move, type Pick } from "./Timeline";
import { Choose, Switch } from "./ui";

const zooms = {
  "2 weeks": { days: 14, width: 64, step: 7 },
  Month: { days: 31, width: 44, step: 14 },
  "3 months": { days: 90, width: 22, step: 30 },
} as const;
type Zoom = keyof typeof zooms;

export function CalendarScreen() {
  const { role, setPreset } = useHq();
  const [zoom, setZoom] = useState<Zoom>("2 weeks");
  const [from, setFrom] = useState(-2);
  const [building, setBuilding] = useState("");
  const [channel, setChannel] = useState<Channel | "">("");
  const [stage, setStage] = useState<Stage | "">("");
  const [prices, setPrices] = useState(false);
  const [legend, setLegend] = useState(true);
  const [move, setMove] = useState<Move | null>(null);
  const [pick, setPick] = useState<Pick | null>(null);
  const { days, width, step } = zooms[zoom];
  const edits = role === "admin" || role === "agent";
  const start = (type: string) => {
    if (!pick) return;
    setPreset({ unit: pick.unit, start: pick.start, nights: pick.nights });
    navigate(`/hq/bookings/new${type && `?type=${type}`}`);
  };
  return (
    <div className="hq-stack">
      <div className="toolbar">
        <IconButton icon="left" label="Earlier" onClick={() => setFrom(from - step)} />
        <Button variant="secondary" onClick={() => setFrom(-2)}>
          Today
        </Button>
        <IconButton icon="right" label="Later" onClick={() => setFrom(from + step)} />
        <strong role="status">
          {shortDay(from)} – {shortDay(from + days - 1)} {day(from + days - 1).getFullYear()}
        </strong>
        <Choose
          hidden
          label="Zoom"
          value={zoom}
          options={Object.keys(zooms) as Zoom[]}
          onChange={setZoom}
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
            ...(Object.keys(channels) as Channel[]).map((value) => ({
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
            ...(Object.keys(stages) as Stage[])
              .filter((one) => one !== "cancelled" && one !== "noshow")
              .map((value) => ({ value, label: stages[value] })),
          ]}
          onChange={setStage}
        />
        {canOpen(role, "bookings") && (
          <label className="switch-label">
            <Switch label="Show prices" on={prices} onChange={setPrices} />
            Prices
          </label>
        )}
        <button
          type="button"
          className="hq-link"
          aria-expanded={legend}
          onClick={() => setLegend(!legend)}
        >
          Legend
        </button>
        {edits && (
          <Button onClick={() => navigate("/hq/bookings/new")}>
            <Icon name="plus" size={16} />
            Add booking
          </Button>
        )}
      </div>
      {legend && <Legend />}
      <Timeline
        {...{ from, days, width, building, channel, stage, prices }}
        totals
        onMove={edits ? setMove : undefined}
        onPick={edits ? setPick : undefined}
      />
      {edits && (
        <p className="card-note">
          Drag a booking to move it, or drag its end to change the stay. Drag across empty days to
          add one. Without a mouse, use Add booking, or open a booking and choose Modify.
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
            <button type="button" autoFocus onClick={() => start("")}>
              New booking
            </button>
            <button type="button" onClick={() => start("blocked")}>
              Block dates
            </button>
            <button type="button" onClick={() => start("owner")}>
              Owner stay
            </button>
          </div>
        </>
      )}
    </div>
  );
}
