import { useState, type ReactNode } from "react";
import { Button, Icon, IconButton, type IconName } from "../nest";
import { Link } from "../router";
import { isTouch, useLayout } from "./Hq";
import { useHq } from "./store";
import type { Tone } from "./ui";
import "./prefs.css";

/*
 * The parts both settings screens are built from, Nest HQ’s and the owner portal’s. Each side
 * lists its own sections and fields; the look and the way through them are shared.
 *
 *   /settings            an overview of every section, as cards or a list
 *   /settings/<section>  the section, with the other sections in a menu beside it
 *
 * On tablets and phones the menu gives way to a back link, so a section has the full width.
 */
export type PrefSection = {
  key: string;
  label: string;
  icon: IconName;
  tone: Tone;
  /** One line on what is in it, for the overview. */
  note: string;
  group: string;
  count?: number;
};

const grouped = (sections: PrefSection[]) =>
  sections.reduce<[string, PrefSection[]][]>((groups, one) => {
    const group = groups.find(([name]) => name === one.group);
    if (group) group[1].push(one);
    else groups.push([one.group, [one]]);
    return groups;
  }, []);

/** The overview: every section as a quick link, as cards or as a list. */
export function SettingsHome({ sections, base }: { sections: PrefSection[]; base: string }) {
  const touch = isTouch(useLayout());
  const [view, setView] = useState<"grid" | "list">(() =>
    localStorage.getItem("nest-settings-view") === "list" ? "list" : "grid",
  );
  const shown = touch ? "list" : view;
  const choose = (next: "grid" | "list") => {
    setView(next);
    localStorage.setItem("nest-settings-view", next);
  };
  return (
    <div className="prefs-home">
      {!touch && (
        <div className="prefs-home-bar">
          <p>Choose what to change. Everything here applies to the whole account.</p>
          <div className="layout-toggle" role="group" aria-label="Layout">
            <span aria-hidden="true">Layout</span>
            <IconButton icon="grid" label="Cards" aria-pressed={view === "grid"} onClick={() => choose("grid")} />
            <IconButton icon="list" label="List" aria-pressed={view === "list"} onClick={() => choose("list")} />
          </div>
        </div>
      )}
      {grouped(sections).map(([group, list]) => (
        <section key={group} className="prefs-group" aria-labelledby={`prefs-${group}`}>
          <h2 id={`prefs-${group}`}>{group}</h2>
          <ul className={`prefs-links is-${shown}`}>
            {list.map((one) => (
              <li key={one.key}>
                <Link to={`${base}/${one.key}`} className="prefs-link">
                  <span className={`prefs-tile tone-${one.tone}`} aria-hidden="true">
                    <Icon name={one.icon} size={18} />
                  </span>
                  <span className="prefs-link-text">
                    <strong>
                      {one.label}
                      {!!one.count && <span className="count">{one.count}</span>}
                    </strong>
                    <small>{one.note}</small>
                  </span>
                  <Icon name="right" size={16} />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

/** A section, with every other section in a grouped menu beside it on wide screens. */
export function SettingsFrame({
  sections,
  base,
  current,
  children,
}: {
  sections: PrefSection[];
  base: string;
  current: PrefSection;
  children: ReactNode;
}) {
  const touch = isTouch(useLayout());
  return (
    <div className={`prefs ${touch ? "is-single" : ""}`}>
      {touch ? (
        <Link to={base} className="prefs-back">
          <Icon name="left" size={16} />
          All settings
        </Link>
      ) : (
        <nav className="prefs-nav" aria-label="Settings sections">
          {grouped(sections).map(([group, list]) => (
            <div key={group}>
              <h2>{group}</h2>
              <ul>
                {list.map((one) => (
                  <li key={one.key}>
                    <Link to={`${base}/${one.key}`} aria-current={one.key === current.key ? "page" : undefined}>
                      <Icon name={one.icon} size={16} />
                      <span>{one.label}</span>
                      {!!one.count && <span className="count">{one.count}</span>}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </nav>
      )}
      <div className="prefs-main" key={current.key}>
        <header className="prefs-head">
          <span className={`prefs-tile tone-${current.tone}`} aria-hidden="true">
            <Icon name={current.icon} size={18} />
          </span>
          <div>
            <h2>{current.label}</h2>
            <p>{current.note}</p>
          </div>
        </header>
        {children}
      </div>
    </div>
  );
}

/** One setting: what it is on the left, the control on the right. Stacks on narrow screens. */
export function PrefRow({
  label,
  hint,
  children,
  wide = false,
  id,
}: {
  label: ReactNode;
  hint?: ReactNode;
  children: ReactNode;
  /** The control takes the whole width under the label, for tables and lists. */
  wide?: boolean;
  id?: string;
}) {
  return (
    <div className={`pref-row ${wide ? "is-wide" : ""}`} role="group" aria-labelledby={id}>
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

/** Cancel and Save at the foot of a section. Both wait until something has changed. */
export function PrefFoot({
  dirty,
  onCancel,
  onSave,
  save = "Save changes",
  note,
}: {
  dirty: boolean;
  onCancel: () => void;
  onSave: () => void;
  save?: string;
  note?: ReactNode;
}) {
  return (
    <div className={`prefs-foot ${dirty ? "is-dirty" : ""}`} role="region" aria-label="Save">
      <p role="status">{dirty ? "You have unsaved changes." : note ?? "All changes saved."}</p>
      <Button variant="secondary" disabled={!dirty} onClick={onCancel}>
        Cancel
      </Button>
      <Button disabled={!dirty} onClick={onSave}>
        {save}
      </Button>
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
