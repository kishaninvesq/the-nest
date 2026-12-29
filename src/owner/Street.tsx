import { memo, useLayoutEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type ReactNode } from "react";
import { day, endOf, monthOf, monthStart, plural } from "../hq/data";
import type { Listing } from "../hq/flow";
import { Icon, IconButton } from "../nest";
import { Link } from "../router";
import { describeNight, monthName, nightsOf, sameStay, type CalItem, type Night, type Tonight } from "./nights";

/*
 * The owner's homes as buildings on a street at dusk. Each building is one month: seven windows
 * to a floor, Monday to Sunday, and a window is lit when that night is booked. A stay of three
 * nights is one window with three panes. A draft listing is a building still going up, one floor
 * for each finished step, and there is always an empty plot for the next home.
 */
export type HomeOnStreet = { listing: Listing; items: CalItem[]; tonight: Tonight; done: number };
/** The sample bookings run from October to the end of January. */
export const firstMonth = 2;
export const lastMonth = -1;

/** The evening itself: words on the left, buildings on the kerb on the right, the month's controls below. */
export function Evening({
  label,
  className = "",
  words,
  bar,
  count,
  children,
}: {
  label?: string;
  className?: string;
  words: ReactNode;
  bar?: ReactNode;
  /** How many plots are on the street. */
  count: number;
  children: ReactNode;
}) {
  // The buildings stand beside the words when both fit, and under them when they don't.
  const street = useRef<HTMLElement>(null);
  const [stacked, setStacked] = useState(false);
  useLayoutEffect(() => {
    const watch = new ResizeObserver(() => {
      const inside = street.current!.querySelector<HTMLElement>(".street-in")!;
      const { paddingLeft, paddingRight } = getComputedStyle(inside);
      const row = [...inside.querySelectorAll<HTMLElement>(".tower")];
      const taken = row.reduce((sum, one) => sum + one.offsetWidth + 44, parseFloat(paddingLeft) + parseFloat(paddingRight));
      const room = inside.clientWidth - taken;
      setStacked(room < 300);
    });
    watch.observe(street.current!);
    return () => watch.disconnect();
  }, [count]);
  return (
    <section ref={street} className={`street ${className} ${stacked ? "is-stacked" : ""}`} aria-label={label}>
      <Dusk />
      <div className="street-in">
        <div className="street-words">{words}</div>
        <ul className="street-row">{children}</ul>
        {bar && <div className="street-bar">{bar}</div>}
      </div>
    </section>
  );
}

export default function Street({
  homes,
  back,
  onBack,
  onNight,
  children,
}: {
  homes: HomeOnStreet[];
  /** The month shown, as months back from this one. */
  back: number;
  onBack: (back: number) => void;
  onNight: (listing: Listing, night: Night) => void;
  children: ReactNode;
}) {
  const from = monthStart(back);
  const to = monthStart(back - 1);
  return (
    <Evening
      label={`Your homes in ${monthOf(from)}`}
      className={homes.length > 2 ? "is-busy" : ""}
      count={homes.length}
      words={children}
      bar={
        <>
          <div className="street-month">
            <IconButton icon="left" label="Previous month" disabled={back >= firstMonth} onClick={() => onBack(back + 1)} />
            <strong role="status">{monthOf(from)}</strong>
            <IconButton icon="right" label="Next month" disabled={back <= lastMonth} onClick={() => onBack(back - 1)} />
          </div>
          <WindowKey />
        </>
      }
    >
      {homes.map((home, index) =>
        home.tonight.kind === "building" || home.tonight.kind === "waiting" ? (
          <Site key={home.listing.id} home={home} />
        ) : (
          <Tower key={`${home.listing.id}-${back}`} home={home} index={index} from={from} to={to} thisMonth={back === 0} onNight={onNight} />
        ),
      )}
      <Plot />
    </Evening>
  );
}
/** The empty plot next door. */
export const Plot = () => (
  <li className="tower is-plot">
    <Link to="/owner/properties/new" className="plot">
      <span className="plot-lines">
        <Icon name="plus" size={22} />
      </span>
      <span className="tower-name">
        <strong>Add a home</strong>
        <span>About 20 minutes</span>
      </span>
    </Link>
  </li>
);

function Tower({
  home: { listing, items, tonight },
  index,
  from,
  to,
  thisMonth,
  onNight,
}: {
  home: HomeOnStreet;
  index: number;
  from: number;
  to: number;
  thisMonth: boolean;
  onNight: (listing: Listing, night: Night) => void;
}) {
  const nights = nightsOf(items, from, to);
  const lead = (day(from).getDay() + 6) % 7;
  const booked = nights.filter(({ kind }) => kind === "guest").length;
  const [at, setAt] = useState<number | null>(null);
  // One stop for the Tab key per building. The arrow keys move between its nights.
  const [stop, setStop] = useState(thisMonth ? -from : 0);
  const near = at === null ? undefined : nights[at];
  const move = (event: KeyboardEvent<HTMLElement>) => {
    const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[event.key];
    const next = event.key === "Home" ? 0 : event.key === "End" ? nights.length - 1 : step ? stop + step : -1;
    if (!nights[next]) return;
    event.preventDefault();
    setStop(next);
    event.currentTarget.querySelectorAll<HTMLElement>(".night")[next]?.focus();
  };
  const { title, unitNumber } = listing.content;
  return (
    <li className={`tower is-${tonight.kind} is-crown-${index % 3}`}>
      <div className="tower-body">
        <span className="tower-sign" aria-hidden="true">
          {unitNumber}
        </span>
        <div className="tower-face">
          <span className="tower-days" aria-hidden="true">
            {["M", "T", "W", "T", "F", "S", "S"].map((letter, column) => (
              <i key={column}>{letter}</i>
            ))}
          </span>
          <div
            className="tower-nights"
            role="group"
            aria-label={`${title}, ${monthName(from)}: ${booked} of ${plural(nights.length, "night")} booked. Use the arrow keys to move between nights.`}
            onKeyDown={move}
            onPointerLeave={() => setAt(null)}
            onBlur={() => setAt(null)}
          >
            {nights.map((night, order) => {
              const column = (lead + order) % 7;
              const joinsNext = column < 6 && sameStay(night, nights[order + 1]);
              const joinsLast = column > 0 && sameStay(night, nights[order - 1]);
              return (
                <button
                  key={night.on}
                  type="button"
                  className={`night ${near?.item && near.item === night.item ? "is-near" : ""} ${thisMonth && night.on < 0 ? "is-past" : ""} ${night.on === 0 ? "is-tonight" : ""}`}
                  style={{ gridColumn: column + 1, "--order": order } as CSSProperties}
                  tabIndex={order === stop ? 0 : -1}
                  aria-label={`${describeNight(night)}${night.on === 0 ? " (tonight)" : ""}`}
                  onPointerEnter={() => setAt(order)}
                  onFocus={() => {
                    setAt(order);
                    setStop(order);
                  }}
                  onClick={() => onNight(listing, night)}
                >
                  <i className={`pane is-${night.kind} ${joinsNext ? "joins-next" : ""} ${joinsLast ? "joins-last" : ""}`} />
                </button>
              );
            })}
          </div>
          <span className="tower-door" aria-hidden="true" />
          <Palm />
          {near && (
            <span
              className="night-tip"
              aria-hidden="true"
              style={{ "--column": (lead + at!) % 7, "--floor": Math.floor((lead + at!) / 7) } as CSSProperties}
            >
              <NightTip night={near} />
            </span>
          )}
        </div>
      </div>
      <Link to={`/owner/properties/${listing.id}`} className="tower-name">
        <strong>{title}</strong>
        <span className={tonight.alert ? "is-alert" : ""}>
          {tonight.alert && <Icon name="alert" size={14} />}
          {tonight.short}
        </span>
      </Link>
    </li>
  );
}

const Palm = () => (
  <svg className="palm" viewBox="0 0 66 84" aria-hidden="true">
    <path d="M31 84c-1-20-2-36 1-54h3c-2 18-1 34 0 54zM33 31C24 18 10 18 3 31c9-7 21-7 30 0zM33 31c9-13 23-13 30 0-9-7-21-7-30 0zM33 31C28 14 16 7 7 12c11 2 20 8 26 19zM33 31c5-17 17-24 26-19-11 2-20 8-26 19zM33 31C30 16 33 6 40 1c-1 11-3 20-7 30zM33 31C23 27 12 35 10 48c6-10 14-15 23-17zM33 31c10-4 21 4 23 17-6-10-14-15-23-17z" />
  </svg>
);

const shortDate = (on: number) => day(on).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" });
function NightTip({ night: { on, item, kind } }: { night: Night }) {
  return (
    <>
      <strong>{item ? item.label : "Free night"}</strong>
      <span>
        {item && kind === "guest" ? `${shortDate(item.start)} to ${shortDate(endOf(item))}` : shortDate(on)}
        {on === 0 && ", tonight"}
      </span>
    </>
  );
}

/** A home that isn't on sale yet: a draft going up floor by floor, or finished and with our team. */
function Site({ home: { listing, tonight, done } }: { home: HomeOnStreet }) {
  const building = tonight.kind === "building";
  return (
    <li className={`tower is-${tonight.kind}`}>
      <Link
        to={`/owner/properties/${listing.id}${building ? "/edit/basics" : ""}`}
        className="site"
        aria-label={`${listing.content.title || "Untitled draft"}: ${tonight.short.toLowerCase()}`}
      >
        <SiteBody done={building ? done : 9} />
        <span className="tower-name" aria-hidden="true">
          <strong>{listing.content.title || "Untitled draft"}</strong>
          <span className={tonight.alert ? "is-alert" : ""}>
            {tonight.alert && <Icon name="alert" size={14} />}
            {tonight.short}
          </span>
        </span>
      </Link>
    </li>
  );
}
/** One floor for each finished step, and a crane while there are floors to go. */
export const SiteBody = ({ done }: { done: number }) => (
  <span className="site-body" aria-hidden="true">
    {done < 9 && <Crane />}
    <span className="site-floors">
      {Array.from({ length: 9 }, (_, floor) => (
        <i key={floor} className={floor < done ? "is-built" : ""} />
      ))}
    </span>
  </span>
);
/** What a window's light means, for the street and the calendar. */
export const WindowKey = () => (
  <ul className="window-key" aria-label="What the windows mean">
    {(
      [
        ["guest", "Guest"],
        ["you", "You"],
        ["blocked", "Blocked"],
        ["open", "Free"],
      ] as const
    ).map(([kind, label]) => (
      <li key={kind}>
        <i className={`pane is-${kind}`} aria-hidden="true" />
        {label}
      </li>
    ))}
  </ul>
);
const Crane = () => (
  <svg className="crane" viewBox="0 0 150 74" fill="none" aria-hidden="true">
    <path d="M52 74V10M60 74V10M52 74l8-10-8-10 8-10-8-10 8-10-8-10 8-4M12 16h132M12 22h132M12 16v6l8-6 8 6 8-6 8 6 8-6 8 6 8-6 8 6 8-6 8 6 8-6 8 6 8-6 8 6 8-6 8 6M56 2 24 16M56 2l58 14M56 2v14M118 22v22" />
    <path className="crane-load" d="M112 44h12v7h-12zM10 22h14v9H10z" />
  </svg>
);

/* ───────────── The sky and the skyline ───────────── */
type Block = [x: number, width: number, height: number, top?: "step" | "mast" | "slant" | "round"];
/** Towers on the horizon, about where Marina and Downtown sit from Jumeirah Village Circle. */
const far: Block[] = [
  [0, 34, 44], [30, 26, 66], [60, 40, 38], [104, 22, 74, "mast"], [128, 30, 52], [166, 46, 34], [214, 22, 88, "step"], [238, 32, 60], [276, 52, 40],
  [334, 24, 78], [360, 30, 104, "mast"], [392, 22, 66], [420, 48, 46], [474, 28, 92, "slant"], [504, 24, 74], [534, 40, 52], [580, 20, 112, "step"],
  [602, 34, 84], [642, 46, 48], [694, 26, 98, "round"], [722, 28, 128, "step"], [752, 24, 92], [782, 36, 62], [858, 34, 72], [894, 24, 108, "slant"],
  [920, 30, 86], [956, 22, 136, "mast"], [980, 32, 104], [1016, 40, 64], [1062, 24, 118, "step"], [1088, 28, 150, "round"], [1118, 22, 112], [1144, 36, 78],
  [1186, 26, 126, "mast"], [1214, 30, 94], [1250, 42, 58], [1298, 24, 102, "slant"], [1324, 28, 78], [1358, 44, 50], [1408, 22, 90, "step"], [1432, 34, 66],
  [1472, 26, 106, "mast"], [1500, 30, 72], [1536, 64, 46],
];
/** The mid-rise homes of the neighbourhood itself. */
const near: Block[] = [
  [-10, 118, 40], [116, 84, 62], [208, 136, 34], [352, 92, 54], [450, 66, 76], [524, 148, 40], [680, 88, 64], [776, 126, 46], [910, 82, 70],
  [1000, 148, 44], [1156, 96, 72], [1260, 118, 40], [1386, 88, 62], [1482, 126, 48],
];
const base = 220;
const draw = ([x, w, h, top]: Block) => {
  const y = base - h;
  const roof = {
    step: `V${y + 16}h${w * 0.18}V${y + 6}h${w * 0.18}V${y}h${w * 0.28}V${y + 6}h${w * 0.18}V${y + 16}h${w * 0.18}`,
    mast: `V${y}h${w * 0.46}v-26h${w * 0.08}v26h${w * 0.46}`,
    slant: `V${y + 18}l${w} -18`,
    round: `V${y + w / 2}a${w / 2} ${w / 2} 0 0 1 ${w} 0`,
  };
  return `M${x} ${base}${top ? roof[top] : `V${y}h${w}`}V${base}Z`;
};
const farPath =
  far.map(draw).join("") +
  // The tall stepped spire everyone looks for.
  `M812 ${base}V120h4V92h4V66h4V40h3L832 -14 837 40h3V66h4V92h4v28h4V${base}Z`;
const nearPath = near.map((one) => `${draw(one)}M${one[0] + 14} ${base - one[2]}v-7h18v7Z`).join("");
/** A few lights left on across the neighbourhood. The same ones every time. */
const lampPath = near
  .flatMap(([x, w, h]) => {
    const lamps: string[] = [];
    for (let column = x + 9; column < x + w - 9; column += 11)
      for (let row = base - h + 9; row < base - 8; row += 11)
        if ((column * 7 + row * 13 + column * row) % 9 < 2) lamps.push(`M${column} ${row}h5v5h-5z`);
    return lamps;
  })
  .join("");
export const Dusk = memo(() => (
  <div className="dusk" aria-hidden="true">
    <svg className="dusk-line" viewBox={`0 0 1600 ${base}`} preserveAspectRatio="xMaxYMax slice" overflow="visible">
      <defs>
        <linearGradient id="dusk-far" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0.1" stopColor="var(--far-top)" />
          <stop offset="1" stopColor="var(--far-low)" />
        </linearGradient>
      </defs>
      <path d={farPath} fill="url(#dusk-far)" />
      <path d={nearPath} className="dusk-near" />
      <path d={lampPath} className="dusk-lamps" />
    </svg>
  </div>
));
