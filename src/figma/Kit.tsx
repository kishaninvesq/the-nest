import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { Bars, ChannelShare, Columns, Donut, LineChart, MonthColumns, Sparkline } from "../hq/charts";
import { aed, channels, initialBookings, initialReviews, percent, type Channel } from "../hq/data";
import { useRoles } from "../hq/access";
import { listingStatuses, ownerStatuses, photoSrc, readFlow, stepsDone } from "../hq/flow";
import { FileField, ListingPill, ListingPreview, OwnerPill, Stepper, StepRail } from "../hq/flowUi";
import { LookChoice, PrefRow } from "../hq/prefs";
import { House, HouseKey, Mark } from "../hq/Roles";
import { HqProvider } from "../hq/store";
import { Kpi } from "../hq/Today";
import { Avatar, Card, ChannelBadge, Chip, Choose, Empty, Facts, FilterChip, Input, Ring, Switch, Tabs } from "../hq/ui";
import { Button, Icon, IconButton, type IconName } from "../nest";
import { itemsFor, tonightAt } from "../owner/nights";
import { Fortnight, Light, Panes, Rating, Says } from "../owner/parts";
import Street, { WindowKey } from "../owner/Street";
import { hex, tokens, valuesAt, variablesFile } from "./tokens";
import "../hq/hq.css";
import "../hq/hq2026.css";
import "../hq/hq-responsive.css";
import "../hq/flow.css";
import "../hq/glass.css";
import "../hq/roles.css";
import "../hq/prefs.css";
import "../owner/owner.css";
import "../owner/home.css";
import "../owner/screens.css";
import "./kit.css";

type Theme = "light" | "dark";
const nothing = () => {};
const slug = (name: string) => name.toLowerCase().replace(/[^a-z0-9]+/g, "-");

/** One thing to copy. Its name becomes the name of the layer in Figma. */
function Cell({ name, short = false, wide = false, children }: { name: string; short?: boolean; wide?: boolean; children: ReactNode }) {
  return (
    <div className={`kit-cell ${wide ? "is-wide" : ""}`}>
      <p className="kit-name">{short ? name.split(" / ").slice(1).join(" / ") : name}</p>
      <div id={slug(name)} className="kit-piece" role="group" aria-label={name}>
        {children}
      </div>
    </div>
  );
}
function Shelf({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="kit-shelf" aria-label={title}>
      <h2>{title}</h2>
      <div className="kit-row">{children}</div>
    </section>
  );
}

/* ───────────── Colours and type ───────────── */
function Colours() {
  const place = useRef<HTMLDivElement>(null);
  const [values, setValues] = useState<Record<string, number[]>>({});
  useLayoutEffect(() => setValues(valuesAt(place.current!)), []);
  return (
    <div className="kit-colours" ref={place}>
      {Object.keys(tokens).map((name) => (
        <div key={name} id={name} role="group" aria-label={name}>
          <i style={{ backgroundColor: `var(--${name})` }} />
          <strong>{name.replace("color-", "")}</strong>
          <span>{values[name] ? hex(values[name]) : ""}</span>
        </div>
      ))}
    </div>
  );
}
/** A line of text that says its own font and size. */
function Type({ name, children }: { name: string; children: ReactNode }) {
  const place = useRef<HTMLDivElement>(null);
  const [says, setSays] = useState("");
  useLayoutEffect(() => {
    const style = getComputedStyle(place.current!.firstElementChild!);
    const round = (value: string) => Math.round(parseFloat(value) * 10) / 10;
    setSays(`${style.fontFamily.split(",")[0].replaceAll('"', "")} ${style.fontWeight}, ${round(style.fontSize)} / ${round(style.lineHeight) || "auto"}`);
  }, []);
  return (
    <div className="kit-type">
      <p className="kit-name">
        {name}
        <br />
        {says}
      </p>
      <div ref={place} role="group" aria-label={`Text / ${name}`}>
        {children}
      </div>
    </div>
  );
}

/* ───────────── Pieces that normally float over a page ───────────── */
const Panel = ({ title, icon, sub, footer, children }: { title: string; icon: IconName; sub: string; footer: ReactNode; children: ReactNode }) => (
  <aside className="inspector" aria-label={title}>
    <header className="inspector-head">
      <span className="inspector-icon">
        <Icon name={icon} size={16} />
      </span>
      <div className="inspector-title">
        <h2>{title}</h2>
        <p>{sub}</p>
      </div>
      <div className="inspector-tools">
        <IconButton icon="expand" label="Widen the panel" />
        <IconButton icon="close" label="Close" />
      </div>
    </header>
    <div className="drawer-body">{children}</div>
    <footer className="inspector-foot">{footer}</footer>
  </aside>
);
const Pair = ({ main, danger = false }: { main: string; danger?: boolean }) => (
  <div className="foot-actions">
    <Button variant="secondary">Cancel</Button>
    <Button variant={danger ? "danger" : "primary"}>{main}</Button>
  </div>
);
const menuRows: [IconName, string][] = [
  ["home", "Dashboard"],
  ["calendar", "Calendar"],
  ["document", "Bookings"],
  ["mail", "Inbox"],
];

const columnNames = { view: "View", add: "Add", edit: "Edit", delete: "Delete" };
const buttonKinds = [
  ["Main", "primary", "--lit", "--lit-over"],
  ["Second", "secondary", "--g-fill", "--g-over"],
  ["Quiet", "ghost", "", "--g-over"],
  ["Delete", "danger", "--g-danger", "--g-danger-over"],
] as const;
const share: Partial<Record<Channel, number>> = { airbnb: 11180, booking: 8220, direct: 11510, manual: 1980 };
const months = ["Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

function Board({ theme }: { theme: Theme }) {
  const flow = readFlow();
  const me = flow.accounts.find((one) => flow.listings.filter(({ ownerId }) => ownerId === one.id).length > 2) ?? flow.accounts[0];
  const homes = flow.listings
    .filter(({ ownerId }) => ownerId === me.id)
    .map((listing) => {
      const items = itemsFor(listing, initialBookings, flow.blocks);
      return { listing, items, tonight: tonightAt(listing, items, me.mode), done: stepsDone(listing, me.mode) };
    });
  const home = homes[0];
  const { roles } = useRoles();
  return (
    <div className="hq kit-board" data-theme={theme} role="region" aria-label={theme === "light" ? "Light" : "Dark"}>
      <h1>{theme === "light" ? "Light" : "Dark"}</h1>

      <Shelf title="Colours">
        <Colours />
      </Shelf>

      <Shelf title="Type">
        <div className="kit-types">
          <Type name="Page title">
            <h1>Good afternoon, Rohail</h1>
          </Type>
          <Type name="Big number">
            <span className="kpi-value">AED 32,890</span>
          </Type>
          <Type name="Card title">
            <h2>Needs attention</h2>
          </Type>
          <Type name="Text">
            <p>Priya N. arrives at Sunlit Designer Studio at 14:00.</p>
          </Type>
          <Type name="Small text">
            <small>Housekeeping, 3 nights, AED 1,140</small>
          </Type>
        </div>
      </Shelf>

      <Shelf title="Backgrounds">
        <Cell name="Background / Page" wide>
          <div className="kit-ground is-lined" style={{ backgroundColor: "var(--bg-app)" }} />
        </Cell>
        <Cell name="Background / Card" wide>
          <div className="kit-ground is-lined" style={{ backgroundColor: "var(--s1)" }} />
        </Cell>
        <Cell name="Background / Sky" wide>
          <div className="kit-ground is-sky" />
        </Cell>
        <div className="kit-full">
          <p className="kit-name">Background / Sign in</p>
          <div className="hq-sign-in kit-ground is-tall" id="background-sign-in" role="group" aria-label="Background / Sign in" />
        </div>
      </Shelf>

      <Shelf title="Buttons">
        {buttonKinds.map(([name, variant, , over]) => (
          <div className="kit-set" key={name}>
            <Cell short name={`Button / ${name} / Rest`}>
              <Button variant={variant}>{name === "Delete" ? "Delete role" : name === "Main" ? "Add booking" : "View all"}</Button>
            </Cell>
            <Cell short name={`Button / ${name} / Hover`}>
              <Button variant={variant} style={{ backgroundColor: `var(${over})` }}>
                {name === "Delete" ? "Delete role" : name === "Main" ? "Add booking" : "View all"}
              </Button>
            </Cell>
            <Cell short name={`Button / ${name} / With icon`}>
              <Button variant={variant}>
                <Icon name={name === "Delete" ? "trash" : name === "Main" ? "plus" : "eye"} size={16} />
                {name === "Delete" ? "Delete role" : name === "Main" ? "Add booking" : "View all"}
              </Button>
            </Cell>
            <Cell short name={`Button / ${name} / Off`}>
              <Button variant={variant} disabled>
                {name === "Delete" ? "Delete role" : name === "Main" ? "Add booking" : "View all"}
              </Button>
            </Cell>
          </div>
        ))}
        <Cell name="Icon button / Rest">
          <IconButton icon="bell" label="Alerts" />
        </Cell>
        <Cell name="Icon button / Hover">
          <IconButton icon="bell" label="Alerts" style={{ backgroundColor: "var(--g-over)" }} />
        </Cell>
      </Shelf>

      <Shelf title="Controls">
        <Cell name="Tabs / With counts">
          <Tabs tabs={["Roles", "People", "Compare"]} value="Roles" counts={{ Roles: 8, People: 12 }} onChange={nothing} label="Tabs" />
        </Cell>
        <Cell name="Switch / On">
          <Switch label="On" on onChange={nothing} />
        </Cell>
        <Cell name="Switch / Off">
          <Switch label="Off" on={false} onChange={nothing} />
        </Cell>
        <Cell name="Filter / Empty">
          <FilterChip label="Channel" value="" options={[{ value: "airbnb", label: "Airbnb" }]} onChange={nothing} />
        </Cell>
        <Cell name="Filter / Set">
          <FilterChip label="Channel" value="airbnb" options={[{ value: "airbnb", label: "Airbnb" }]} onChange={nothing} />
        </Cell>
        <Cell name="Stepper / Guests">
          <Stepper label="Guests" value={2} onChange={nothing} />
        </Cell>
        {(["view", "add", "edit", "delete"] as const).map((column) => (
          <Cell key={column} name={`Role tick / ${columnNames[column]}`}>
            <span className="kit-pair">
              <Mark column={column} label={column} on onChange={nothing} />
              <Mark column={column} label={column} on={false} onChange={nothing} />
            </span>
          </Cell>
        ))}
      </Shelf>

      <Shelf title="Fields">
        <Cell name="Field / Text" wide>
          <Input label="Guest name">{(id) => <input id={id} defaultValue="Priya Nair" />}</Input>
        </Cell>
        <Cell name="Field / Empty with a hint" wide>
          <Input label="Phone" hint="With the country code.">
            {(id) => <input id={id} placeholder="+971 50 000 0000" />}
          </Input>
        </Cell>
        <Cell name="Field / Choice" wide>
          <Choose label="Home" value="Sunlit Designer Studio" options={["Sunlit Designer Studio"]} onChange={nothing} />
        </Cell>
        <Cell name="Field / Long text" wide>
          <Input label="Note">{(id) => <textarea id={id} rows={3} defaultValue="Late arrival, please leave the key in the box." />}</Input>
        </Cell>
      </Shelf>

      <Shelf title="Labels">
        {(
          [
            ["success", "check", "Ready"],
            ["warning", "clock", "Waiting"],
            ["error", "alert", "Overdue"],
            ["info", "key", "Checked in"],
            ["neutral", "edit", "Draft"],
          ] as const
        ).map(([tone, icon, label]) => (
          <Cell key={tone} short name={`Chip / ${label}`}>
            <Chip tone={tone} icon={icon}>
              {label}
            </Chip>
          </Cell>
        ))}
        {ownerStatuses.map((status) => (
          <Cell key={status} short name={`Owner status / ${status}`}>
            <OwnerPill status={status} />
          </Cell>
        ))}
        {listingStatuses.map((status) => (
          <Cell key={status} short name={`Home status / ${status}`}>
            <ListingPill status={status} />
          </Cell>
        ))}
        {(Object.keys(channels) as Channel[]).map((channel) => (
          <Cell key={channel} short name={`Channel / ${channels[channel].label}`}>
            <ChannelBadge channel={channel} />
          </Cell>
        ))}
        <Cell name="Avatar / Sizes">
          <span className="kit-pair">
            <Avatar name="Rohail A" />
            <Avatar name="Layla S" size={40} />
            <Avatar name="Grace M" size={56} />
          </span>
        </Cell>
        <Cell name="Ring / Progress">
          <Ring value={0.66}>6/9</Ring>
        </Cell>
      </Shelf>

      <Shelf title="Cards">
        <Cell name="Card / Number going up" wide>
          <Kpi label="Revenue, month to date" value="AED 32,890" change={0.156} spark={[8, 12, 10, 16, 15, 21, 24]} />
        </Cell>
        <Cell name="Card / Number going down" wide>
          <Kpi label="Average nightly rate" value="AED 336" change={-0.042} spark={[20, 19, 21, 18, 17, 18, 16]} />
        </Cell>
        <Cell name="Card / Facts" wide>
          <Card title="Stay" action={<button className="hq-link">Edit</button>}>
            <Facts
              rows={[
                ["Guest", "Priya Nair"],
                ["Dates", "17 to 20 Dec 2026"],
                ["Total", "AED 1,140"],
              ]}
            />
          </Card>
        </Cell>
        <Cell name="Card / Empty" wide>
          <Card title="Messages">
            <Empty title="No messages yet." />
          </Card>
        </Cell>
        <Cell name="Card / Setting" wide>
          <Card>
            <PrefRow label="Quiet hours" hint="No alerts from 22:00 to 07:00.">
              <Switch label="Quiet hours" on onChange={nothing} />
            </PrefRow>
          </Card>
        </Cell>
        {home && (
          <Cell name="Card / Website listing" wide>
            <ListingPreview content={home.listing.content} compact />
          </Cell>
        )}
      </Shelf>

      <Shelf title="Menus, panels and pop-ups">
        <Cell name="Menu / Main menu" wide>
          <nav className="hq-sidebar glass is-wide kit-menu" aria-label="Menu">
            <div className="hq-nav">
              <ul>
                {menuRows.map(([icon, label], index) => (
                  <li key={label}>
                    <a href="#main" aria-current={index ? undefined : "page"}>
                      <Icon name={icon} size={18} />
                      <span>{label}</span>
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          </nav>
        </Cell>
        <Cell name="Menu / Pop-up menu" wide>
          <div className="menu-panel" role="menu" aria-label="Pop-up menu">
            {["View as this role", "Duplicate", "Invite someone"].map((label) => (
              <button key={label} type="button" role="menuitem">
                <span>{label}</span>
              </button>
            ))}
          </div>
        </Cell>
        <Cell name="Message / With Undo" wide>
          <div className="toast">
            Role deleted.
            <button type="button">Undo</button>
          </div>
        </Cell>
        <Cell name="Side panel / Add" wide>
          <Panel title="Add booking" icon="plus" sub="Sunlit Designer Studio" footer={<Pair main="Add booking" />}>
            <Input label="Guest name">{(id) => <input id={id} defaultValue="Priya Nair" />}</Input>
            <Stepper label="Guests" value={2} onChange={nothing} />
          </Panel>
        </Cell>
        <Cell name="Side panel / Delete" wide>
          <Panel title="Delete role" icon="trash" sub="Content editor" footer={<Pair main="Delete role" danger />}>
            <p>Theo B. has this role now. Choose another one for them first.</p>
            <Choose label="New role" value="Manager" options={["Manager"]} onChange={nothing} />
          </Panel>
        </Cell>
        <Cell name="Steps / Add a home" wide>
          <StepRail
            label="Steps"
            current="photos"
            onPick={nothing}
            steps={[
              { key: "basics", label: "Basics", state: "done" },
              { key: "photos", label: "Photos", state: "todo" },
              { key: "price", label: "Price", state: "error" },
              { key: "review", label: "Review", state: "locked" },
            ]}
          />
        </Cell>
      </Shelf>

      <Shelf title="Table">
        <div className="kit-full" id="table" role="group" aria-label="Table">
          <div className="card">
            <table className="hq-table">
              <thead>
                <tr>
                  {["Guest", "Home", "Channel", "State", "Total"].map((label) => (
                    <th key={label} scope="col">
                      {label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {initialBookings.slice(0, 4).map((one, index) => (
                  <tr key={one.ref}>
                    <td>{one.guest}</td>
                    <td>{one.unit}</td>
                    <td>
                      <ChannelBadge channel={one.channel} />
                    </td>
                    <td>
                      <Chip tone={index % 2 ? "warning" : "success"} icon={index % 2 ? "clock" : "check"}>
                        {index % 2 ? "Waiting" : "Ready"}
                      </Chip>
                    </td>
                    <td>{aed(one.rate * one.nights)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </Shelf>

      <Shelf title="Charts">
        <Cell name="Chart / Line" wide>
          <LineChart name="Revenue" labels={months} format={aed} series={[{ name: "This year", values: [18, 21, 24, 26, 29, 33].map((one) => one * 1000) }, { name: "Last year", values: [15, 17, 22, 21, 25, 27].map((one) => one * 1000) }]} />
        </Cell>
        <Cell name="Chart / Months" wide>
          <MonthColumns names={["Sunlit", "Sage"]} format={aed} rows={months.map((label, index) => ({ label, title: label, parts: [5200 + index * 620, 4100 + index * 480] }))} />
        </Cell>
        <Cell name="Chart / Donut" wide>
          <Donut amounts={share} format={aed} center={{ value: aed(32890), label: "this month" }} />
        </Cell>
        <Cell name="Chart / Channels" wide>
          <ChannelShare amounts={share} format={aed} />
        </Cell>
        <Cell name="Chart / Bars" wide>
          <Bars rows={[{ label: "Studio 204", value: 0.84 }, { label: "Studio 311", value: 0.72 }, { label: "Studio 508", value: 0.61 }]} format={percent} />
        </Cell>
        <Cell name="Chart / Columns" wide>
          <Columns rows={[{ label: "0–3 days", value: 6 }, { label: "4–14", value: 14 }, { label: "15–30", value: 9 }, { label: "Over 30", value: 4 }]} />
        </Cell>
        <Cell name="Chart / Small line">
          <Sparkline values={[8, 12, 10, 16, 15, 21, 24]} />
        </Cell>
      </Shelf>

      <Shelf title="Roles">
        {roles.slice(0, 4).map((one) => (
          <Cell key={one.id} short name={`Role building / ${one.name}`}>
            <House one={one} />
          </Cell>
        ))}
        <Cell name="Role building / Key" wide>
          <HouseKey />
        </Cell>
      </Shelf>

      <Shelf title="Owner portal">
        {homes.length > 0 && (
          <div className="kit-full owner-root" id="street" role="group" aria-label="Homes at night">
            <Street homes={homes} back={0} onBack={nothing} onNight={nothing}>
              <h1>Good evening</h1>
            </Street>
          </div>
        )}
        {home && (
          <Cell name="Owner / Next 14 nights" wide>
            <Fortnight items={home.items} />
          </Cell>
        )}
        <Cell name="Owner / Window key" wide>
          <div className="calendar-side">
            <WindowKey />
          </div>
        </Cell>
        <Cell name="Owner / Stay length">
          <Panes nights={4} />
        </Cell>
        <Cell name="Owner / Tonight">
          <span className="kit-pair">
            {(["guest", "you", "blocked", "open"] as const).map((kind) => (
              <Light key={kind} kind={kind} />
            ))}
          </span>
        </Cell>
        <Cell name="Owner / Stars">
          <Rating stars={4} />
        </Cell>
        <Cell name="Owner / Guest review" wide>
          <Says rows={initialReviews.slice(0, 1)} />
        </Cell>
      </Shelf>
    </div>
  );
}

/* ───────────── The page ───────────── */
const places: [string, [string, string][]][] = [
  ["Admin", [["Dashboard", "/hq"], ["Calendar", "/hq/calendar"], ["Bookings", "/hq/bookings"], ["Inbox", "/hq/inbox"], ["Properties", "/hq/properties"], ["Owners", "/hq/owners"], ["Payments", "/hq/payments"], ["Operations", "/hq/operations"], ["Reports", "/hq/reports"], ["Roles", "/hq/roles"], ["Settings", "/hq/settings"]]],
  ["Owner portal", [["Home", "/owner"], ["Properties", "/owner/properties"], ["Calendar", "/owner/calendar"], ["Bookings", "/owner/bookings"], ["Earnings", "/owner/earnings"], ["Messages", "/owner/messages"], ["Settings", "/owner/settings"]]],
  ["Website", [["Home", "/"], ["Stays", "/stays"], ["List your property", "/list-your-property"], ["Journal", "/blog"], ["Help", "/help"], ["Website components", "/?view=spec"]]],
];
const base = import.meta.env.BASE_URL.replace(/\/$/, "");
const inFigma = (path: string) => `${base}${path}${path.includes("?") ? "&" : "?"}figma`;

function save(name: string, place: Element) {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(new Blob([variablesFile(place)], { type: "application/json" }));
  link.download = `${name}.json`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}

/** Every component and background, in light and dark, each with a name. Open it at /figma. */
export default function FigmaKit() {
  return (
    <HqProvider>
      <main className="kit" id="main">
        {/* For the person, not for Figma: the attribute keeps it out of the copy. */}
        <header className="kit-intro" data-h2d-ignore="true">
          <h1>Figma kit</h1>
          <p>Every component and background, ready to copy. Click your Figma extension on this page, or open a screen below and click it there.</p>
          <div className="kit-guide">
            {places.map(([name, list]) => (
              <nav key={name} aria-label={name}>
                <h2>{name}</h2>
                <ul>
                  {list.map(([label, path]) => (
                    <li key={path}>
                      <a href={inFigma(path)} target="_blank" rel="noreferrer">
                        {label}
                      </a>
                    </li>
                  ))}
                </ul>
              </nav>
            ))}
            <section>
              <h2>Colours as variables</h2>
              <p>Save all three. In Figma, open Variables, create a collection and drag them in together. Each file becomes a mode.</p>
              <div className="kit-saves">
                <Button variant="secondary" onClick={() => save("Website", document.documentElement)}>
                  Website
                </Button>
                <Button variant="secondary" onClick={() => save("Admin light", document.querySelector('.kit-board[data-theme="light"]')!)}>
                  Admin light
                </Button>
                <Button variant="secondary" onClick={() => save("Admin dark", document.querySelector('.kit-board[data-theme="dark"]')!)}>
                  Admin dark
                </Button>
              </div>
            </section>
          </div>
        </header>
        <Board theme="light" />
        <Board theme="dark" />
      </main>
    </HqProvider>
  );
}
