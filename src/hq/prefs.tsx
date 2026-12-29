import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { Button, Icon, type IconName } from "../nest";
import { navigate } from "../router";
import { isTouch, useLayout } from "./Hq";
import { frequencies, type Notify, type NotifyTopic } from "./notify";
import { useHq } from "./store";
import { Choose, Confirm, Drawer, Split, Switch, useRoomy } from "./ui";
import "./prefs.css";

/*
 * The parts both settings panels are built from, Nest HQ’s and the owner portal’s. Each side
 * lists its own sections and fields; the look and the way through them are shared.
 *
 *   /settings            the panel, over whatever page was open, with every section closed
 *   /settings/<section>  the same panel with that section open
 *
 * With the panel widened nothing is folded away: every section is open on one page, and a list
 * beside it goes from one to the next. The sections stay mounted either way, so widening the
 * panel doesn’t lose what was typed in one.
 */
export type PrefSection = {
  key: string;
  label: string;
  icon: IconName;
  /** One line on what is in it. */
  note: string;
  group: string;
  count?: number;
  /** Opens a panel of its own instead of unfolding, such as Notifications, or a page at this address. */
  opens?: boolean | string;
};

const grouped = (sections: PrefSection[]) =>
  sections.reduce<[string, PrefSection[]][]>((groups, one) => {
    const group = groups.find(([name]) => name === one.group);
    if (group) group[1].push(one);
    else groups.push([one.group, [one]]);
    return groups;
  }, []);

/** One card of the panel. Its heading folds and unfolds what is inside, unless the panel is widened. */
function PrefCard({
  id,
  icon,
  label,
  note,
  count,
  meta,
  open = false,
  onToggle,
  opens = false,
  hidden,
  children,
}: {
  id: string;
  icon: IconName;
  label: string;
  note: string;
  count?: number;
  /** A few words on the current choice, shown while the card is closed. */
  meta?: string;
  open?: boolean;
  onToggle: () => void;
  opens?: boolean;
  hidden?: boolean;
  children?: ReactNode;
}) {
  const card = useRef<HTMLElement>(null);
  const roomy = useRoomy();
  const fixed = roomy && !opens;
  const shown = open || fixed;
  // Once unfolded it stays mounted, so closing a card doesn’t lose what was typed in it.
  const [used, setUsed] = useState(shown);
  useEffect(() => {
    if (shown) setUsed(true);
  }, [shown]);
  useEffect(() => {
    if (!open || roomy) return;
    // Another card may be folding above this one, so wait for it before scrolling.
    const timer = setTimeout(() => {
      const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      card.current?.scrollIntoView({ block: "nearest", behavior: calm ? "auto" : "smooth" });
    }, 260);
    return () => clearTimeout(timer);
  }, [open, roomy]);
  const head = (
    <>
      <span className="pref-card-icon" aria-hidden="true">
        <Icon name={icon} size={20} />
      </span>
      <span className="pref-card-text">
        <strong>
          {label}
          {!!count && <span className="count">{count}</span>}
        </strong>
        <small>{note}</small>
      </span>
    </>
  );
  return (
    <section ref={card} id={`${id}-card`} tabIndex={-1} hidden={hidden} className={`pref-card ${shown ? "is-open" : ""}`}>
      <h3>
        {fixed ? (
          <span className="pref-card-head" id={`${id}-head`}>
            {head}
          </span>
        ) : (
          <button
            type="button"
            id={`${id}-head`}
            aria-expanded={opens ? undefined : open}
            aria-controls={opens ? undefined : id}
            onClick={onToggle}
          >
            {head}
            {meta && !open && <span className="pref-card-meta">{meta}</span>}
            <Icon name={opens ? "right" : "chevron"} size={18} />
          </button>
        )}
      </h3>
      {!opens && (
        <div className="pref-card-fold" id={id} role="region" aria-labelledby={`${id}-head`} inert={!shown}>
          <div>
            <div className="pref-card-body">{(shown || used) && children}</div>
          </div>
        </div>
      )}
    </section>
  );
}

/** Asks before closing or leaving a panel that has changes nobody saved. */
function useLeaveGuard() {
  const [leaving, setLeaving] = useState<(() => void) | null>(null);
  const guard = (run: () => void) => {
    if (document.querySelector("#hq-inspector .prefs-foot")) setLeaving(() => run);
    else run();
  };
  const ask = leaving && (
    <Confirm
      title="Leave without saving?"
      action="Leave"
      keep="Keep editing"
      onClose={() => setLeaving(null)}
      onConfirm={() => {
        setLeaving(null);
        leaving();
      }}
    >
      <p>You changed something in settings and didn’t save it.</p>
    </Confirm>
  );
  return { guard, ask };
}

/** Which section is at the top of the page, when all of them are open on it, and a way to go to one. */
function usePlace(on: boolean, keys: string[]) {
  const [place, setPlace] = useState(keys[0]);
  // Going to a section near the end can’t bring it to the top, so the press decides, not the scrolling it starts.
  const going = useRef(0);
  const card = (key: string) => document.getElementById(`pref-${key}-card`);
  const all = keys.join(" ");
  useEffect(() => {
    const scroller = on && keys.length ? card(keys[0])?.closest<HTMLElement>(".drawer-body") : null;
    if (!scroller) return;
    const look = () => {
      if (performance.now() < going.current) return;
      const line = scroller.getBoundingClientRect().top + 120;
      const passed = keys.filter((key) => (card(key)?.getBoundingClientRect().top ?? Infinity) <= line);
      const atEnd = scroller.scrollTop > 0 && scroller.scrollTop + scroller.clientHeight >= scroller.scrollHeight - 2;
      setPlace(atEnd ? keys[keys.length - 1] : (passed.at(-1) ?? keys[0]));
    };
    look();
    scroller.addEventListener("scroll", look, { passive: true });
    return () => scroller.removeEventListener("scroll", look);
  }, [on, all]);
  const goTo = (key: string, smooth = true) => {
    const calm = !smooth || window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    going.current = performance.now() + (calm ? 100 : 1000);
    setPlace(key);
    card(key)?.scrollIntoView({ block: "start", behavior: calm ? "auto" : "smooth" });
    card(key)?.focus({ preventScroll: true });
  };
  return { place, goTo };
}

/** Every section as a card: one open at a time or, with the panel widened, all of them with a list beside. */
function PrefSections({
  sections,
  base,
  section,
  views,
  guard,
}: {
  sections: PrefSection[];
  base: string;
  section?: string;
  views: Record<string, () => ReactNode>;
  guard: (run: () => void) => void;
}) {
  const roomy = useRoomy();
  const [term, setTerm] = useState("");
  const wanted = term.trim().toLowerCase();
  // What doesn’t match is hidden, not taken out, so nothing typed in it is lost.
  const fits = ({ label, note, group }: PrefSection) => `${label} ${note} ${group}`.toLowerCase().includes(wanted);
  const found = sections.filter(fits);
  const { place, goTo } = usePlace(roomy, found.map(({ key }) => key));
  useEffect(() => {
    if (roomy && section) goTo(section, false);
  }, [roomy]);
  const press = (one: PrefSection) => {
    const open = one.key === section;
    if (one.opens) guard(() => navigate(one.opens === true ? `${base}/${one.key}` : (one.opens as string)));
    else navigate(open && !roomy ? base : `${base}/${one.key}`, { replace: true });
  };
  return (
    <Split
      className="prefs-split"
      side={
        <>
          <label className="search-box prefs-search">
            <span className="sr-only">Find a setting</span>
            <Icon name="search" size={16} />
            <input type="search" placeholder="Find a setting" value={term} onChange={(event) => setTerm(event.target.value)} />
          </label>
          {roomy && found.length > 0 && (
            <nav className="prefs-nav" aria-label="Settings sections">
              {found.map((one) => (
                <button
                  key={one.key}
                  type="button"
                  aria-current={place === one.key ? "true" : undefined}
                  onClick={() => {
                    press(one);
                    if (!one.opens) goTo(one.key);
                  }}
                >
                  <Icon name={one.icon} size={16} />
                  <span>{one.label}</span>
                  {!!one.count && <span className="count">{one.count}</span>}
                  {one.opens && <Icon name="right" size={14} />}
                </button>
              ))}
            </nav>
          )}
        </>
      }
    >
      {grouped(sections).map(([group, list]) => (
        <section key={group} className="prefs-group" aria-label={group} hidden={!list.some(fits)}>
          <p className="prefs-group-name" aria-hidden="true">
            {group}
          </p>
          {list.map((one) => (
            <PrefCard
              key={one.key}
              id={`pref-${one.key}`}
              icon={one.icon}
              label={one.label}
              note={one.note}
              count={one.count}
              opens={!!one.opens}
              open={one.key === section}
              hidden={!fits(one)}
              onToggle={() => press(one)}
            >
              {views[one.key]?.()}
            </PrefCard>
          ))}
        </section>
      ))}
      {!found.length && <p className="hq-empty">No setting matches “{term.trim()}”.</p>}
    </Split>
  );
}

/** Everything one side can set, in the side panel. */
export function SettingsPanel({
  sub,
  onClose,
  ...rest
}: {
  sections: PrefSection[];
  base: string;
  section?: string;
  sub: string;
  views: Record<string, () => ReactNode>;
  onClose: () => void;
}) {
  const { guard, ask } = useLeaveGuard();
  return (
    <Drawer title="Settings" icon="gear" sub={sub} page className="is-prefs" onClose={() => guard(onClose)}>
      <PrefSections {...rest} guard={guard} />
      {ask}
    </Drawer>
  );
}

const hoursOfDay = Array.from({ length: 24 }, (_, hour) => `${String(hour).padStart(2, "0")}:00`);
const everyHint: Record<Notify["topics"][string]["every"], string> = {
  "Straight away": "As each one happens.",
  "Daily summary": "One message each morning at 09:00.",
  "Weekly summary": "One message each Monday at 09:00.",
};

/** What to be told about, how often, where and when not to. Each choice saves as it is made. */
export function NotifyPanel({
  topics,
  value,
  place,
  email,
  whatsapp,
  urgent,
  onChange,
  onBack,
  onClose,
}: {
  topics: NotifyTopic[];
  value: Notify;
  /** Where notifications always show: "Nest HQ" or "the owner portal". */
  place: string;
  email: string;
  whatsapp: string;
  /** What still gets through during quiet hours. */
  urgent: string;
  onChange: (next: Notify) => void;
  onBack: () => void;
  onClose: () => void;
}) {
  const [open, setOpen] = useState(topics[0].key);
  const toggle = (key: string) => () => setOpen(open === key ? "" : key);
  const { paused, quiet } = value;
  const ways = [value.email && "Email", value.whatsapp && "WhatsApp"].filter(Boolean).join(", ");
  return (
    <Drawer
      title="Notification settings"
      sub="Changes save as you make them."
      page
      className="is-prefs"
      onBack={onBack}
      onClose={onClose}
    >
      <div className="notify-board" style={{ "--across": topics.length % 3 ? 2 : 3 } as CSSProperties}>
      <div className="notify-pause">
        <div>
          <strong id="notify-pause">Pause all</strong>
          <p role="status">
            {paused
              ? `Paused. Nothing is sent, but everything still shows in ${place}.`
              : "Stop every email and WhatsApp until you turn them back on."}
          </p>
        </div>
        <Switch label="Pause all notifications" on={paused} onChange={(on) => onChange({ ...value, paused: on })} />
      </div>
      <div className={`prefs-group notify-topics ${paused ? "is-paused" : ""}`}>
        {topics.map((topic) => {
          const now = value.topics[topic.key];
          const set = (patch: Partial<typeof now>) =>
            onChange({ ...value, topics: { ...value.topics, [topic.key]: { ...now, ...patch } } });
          const count = topic.items.filter(({ key }) => now.on.includes(key)).length;
          return (
            <PrefCard
              key={topic.key}
              id={`notify-${topic.key}`}
              icon={topic.icon}
              label={topic.label}
              note={topic.note}
              meta={count ? `${count} of ${topic.items.length}` : "Off"}
              open={open === topic.key}
              onToggle={toggle(topic.key)}
            >
              <Choose label="How often" value={now.every} options={frequencies} onChange={(every) => set({ every })} />
              <p className="notify-hint">{everyHint[now.every]}</p>
              <fieldset className="notify-list">
                <legend>
                  Tell me about
                  <span>{count} selected</span>
                </legend>
                {topic.items.map((one) => (
                  <label key={one.key}>
                    <Icon name={one.icon} size={18} />
                    <span>{one.label}</span>
                    <input
                      type="checkbox"
                      checked={now.on.includes(one.key)}
                      onChange={(event) =>
                        set({ on: event.target.checked ? [...now.on, one.key] : now.on.filter((key) => key !== one.key) })
                      }
                    />
                  </label>
                ))}
              </fieldset>
            </PrefCard>
          );
        })}
      </div>
      <div className={`prefs-group notify-ways ${paused ? "is-paused" : ""}`}>
        <PrefCard
          id="notify-delivery"
          icon="send"
          label="Delivery method"
          note="Where your notifications go."
          meta={ways || `Only in ${place}`}
          open={open === "delivery"}
          onToggle={toggle("delivery")}
        >
          <fieldset className="notify-list">
            <legend>Send them by</legend>
            <label>
              <Icon name="mail" size={18} />
              <span>
                Email <small>{email}</small>
              </span>
              <input type="checkbox" checked={value.email} onChange={(event) => onChange({ ...value, email: event.target.checked })} />
            </label>
            <label>
              <Icon name="whatsapp" size={18} />
              <span>
                WhatsApp <small>{whatsapp}</small>
              </span>
              <input type="checkbox" checked={value.whatsapp} onChange={(event) => onChange({ ...value, whatsapp: event.target.checked })} />
            </label>
            <label className="is-fixed">
              <Icon name="bell" size={18} />
              <span>
                In {place} <small>Always on</small>
              </span>
              <input type="checkbox" checked disabled readOnly />
            </label>
          </fieldset>
        </PrefCard>
        <PrefCard
          id="notify-quiet"
          icon="moon"
          label="Quiet hours"
          note="Hold anything that isn’t urgent during these hours."
          meta={quiet.on ? `${quiet.from}–${quiet.to}` : "Off"}
          open={open === "quiet"}
          onToggle={toggle("quiet")}
        >
          <label className="switch-label">
            <span>Use quiet hours</span>
            <Switch label="Use quiet hours" on={quiet.on} onChange={(on) => onChange({ ...value, quiet: { ...quiet, on } })} />
          </label>
          {quiet.on && (
            <>
              <div className="form-grid">
                <Choose label="From" value={quiet.from} options={hoursOfDay} onChange={(from) => onChange({ ...value, quiet: { ...quiet, from } })} />
                <Choose label="Until" value={quiet.to} options={hoursOfDay} onChange={(to) => onChange({ ...value, quiet: { ...quiet, to } })} />
              </div>
              <p className="notify-hint">Dubai time. {urgent}</p>
            </>
          )}
        </PrefCard>
      </div>
      </div>
    </Drawer>
  );
}

/** One setting: what it is, then the control under it. */
export function PrefRow({
  label,
  hint,
  children,
  wide = false,
  alone = false,
  id,
}: {
  label: ReactNode;
  hint?: ReactNode;
  children: ReactNode;
  /** The control takes the whole width under the label, for tables and lists. */
  wide?: boolean;
  /** In a widened panel settings stand two by two. This one has no neighbour, so it takes both places. */
  alone?: boolean;
  id?: string;
}) {
  return (
    <div className={`pref-row ${wide ? "is-wide" : ""} ${alone ? "is-alone" : ""}`} role="group" aria-labelledby={id}>
      <div className="pref-label">
        <strong id={id}>{label}</strong>
        {hint && <p>{hint}</p>}
      </div>
      <div className="pref-control">{children}</div>
    </div>
  );
}

/** A heading inside a section, such as “Access policies”. */
export function PrefTitle({ children }: { children: ReactNode }) {
  return <h3 className="pref-title">{children}</h3>;
}

/** Cancel and Save at the foot of a section. They show once something has changed. */
export function PrefFoot({
  dirty,
  onCancel,
  onSave,
  note,
}: {
  dirty: boolean;
  onCancel: () => void;
  onSave: () => void;
  note?: ReactNode;
}) {
  if (!dirty) return note ? <p className="notify-hint">{note}</p> : null;
  return (
    <div className="prefs-foot" role="region" aria-label="Save">
      <p role="status">You have unsaved changes.</p>
      <Button variant="secondary" onClick={onCancel}>
        Cancel
      </Button>
      <Button onClick={onSave}>Save changes</Button>
    </div>
  );
}

/** A copy of saved values to edit. dirty says whether it differs; reset goes back. */
export function useDraft<T>(saved: T) {
  const [draft, setDraft] = useState(saved);
  const [base, setBase] = useState(saved);
  const dirty = JSON.stringify(draft) !== JSON.stringify(base);
  return {
    draft,
    set: (patch: Partial<T>) => setDraft((now) => ({ ...now, ...patch })),
    dirty,
    reset: () => setDraft(base),
    commit: () => setBase(draft),
  };
}

/** Choosing one of a few looks, each with a small picture of it. */
export function LookChoice<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: { value: T; label: string; picture: ReactNode }[];
  onChange: (value: T) => void;
}) {
  return (
    <div className="look-choice" role="radiogroup" aria-label={label}>
      {options.map((one) => (
        <button
          key={one.value}
          type="button"
          role="radio"
          aria-checked={value === one.value}
          className="look-option"
          onClick={() => onChange(one.value)}
        >
          <span className="look-picture" aria-hidden="true">
            {one.picture}
            {value === one.value && (
              <span className="look-tick">
                <Icon name="check" size={12} />
              </span>
            )}
          </span>
          {one.label}
        </button>
      ))}
    </div>
  );
}

const screenPicture = (look: "light" | "dark" | "system") => (
  <span className={`mini-screen is-${look}`}>
    <span className="mini-side">
      <i />
      <i />
      <i />
      <i />
    </span>
    <span className="mini-page">
      <b>Your dashboard</b>
      <span className="mini-cards">
        <i />
        <i />
        <i />
      </span>
      <span className="mini-block" />
    </span>
  </span>
);
const rowsPicture = (compact: boolean) => (
  <span className={`mini-table ${compact ? "is-compact" : ""}`}>
    <b>Bookings</b>
    {Array.from({ length: compact ? 7 : 5 }, (_, index) => (
      <span key={index}>
        <i />
        <i />
        <i />
      </span>
    ))}
  </span>
);

/**
 * Theme and row density. Both show at once as you choose, so you see the result; Cancel puts
 * back what was there when the section opened.
 */
export function AppearanceSection({ who }: { who: "team" | "owner" }) {
  const { themeChoice, setTheme, density, setDensity, showToast } = useHq();
  const touch = isTouch(useLayout());
  const [opened, setOpened] = useState({ themeChoice, density });
  const dirty = opened.themeChoice !== themeChoice || opened.density !== density;
  return (
    <>
      <PrefRow
        label="Interface theme"
        hint={who === "owner" ? "How the owner portal looks on this device." : "How Nest HQ looks on this device."}
      >
        <LookChoice
          label="Interface theme"
          value={themeChoice}
          onChange={setTheme}
          options={[
            { value: "system", label: "System preference", picture: screenPicture("system") },
            { value: "light", label: "Light", picture: screenPicture("light") },
            { value: "dark", label: "Dark", picture: screenPicture("dark") },
          ]}
        />
      </PrefRow>
      <PrefRow
        label="Tables view"
        hint={touch ? "Phones and tablets keep roomy rows, so they’re easy to tap." : "How much fits on screen in lists and tables."}
      >
        <LookChoice
          label="Tables view"
          value={density}
          onChange={setDensity}
          options={[
            { value: "comfortable", label: "Default", picture: rowsPicture(false) },
            { value: "compact", label: "Compact", picture: rowsPicture(true) },
          ]}
        />
      </PrefRow>
      <PrefFoot
        dirty={dirty}
        note="Changes show at once and are kept on this device."
        onCancel={() => {
          setTheme(opened.themeChoice);
          setDensity(opened.density);
        }}
        onSave={() => {
          setOpened({ themeChoice, density });
          showToast({ message: "Appearance saved" });
        }}
      />
    </>
  );
}
