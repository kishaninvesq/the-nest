import { Fragment, useId, useRef, useState, type ReactNode } from "react";
import { Menu } from "../controls";
import { Button, Icon, type IconName } from "../nest";
import { Link, navigate, usePath, useQuery } from "../router";
import {
  access,
  actIn,
  areas,
  columns,
  difference,
  extrasOf,
  floors,
  goneRoles,
  grant,
  grantColumn,
  has,
  isSame,
  levelOf,
  nameTaken,
  opens,
  peopleIn,
  personFor,
  roleBy,
  roleName,
  secrets,
  standardOf,
  standing,
  SUPER,
  useRoles,
  type Area,
  type Change,
  type Column,
  type Done,
  type Level,
  type Person,
  type Reach,
  type Role,
  type RoleInfo,
  type Standing,
} from "./access";
import { fromInput, fullDay, inputDay, plural } from "./data";
import { useHq } from "./store";
import {
  Avatar,
  Card,
  Chip,
  Choose,
  Confirm,
  DataTable,
  Drawer,
  Empty,
  Facts,
  FilterChip,
  FormPanel,
  Input,
  PageActions,
  PageContext,
  Split,
  Switch,
  Tabs,
  useGuard,
  useRoomy,
} from "./ui";

/*
 * Roles & permissions: who works here, what each role can open, and what it can do there. Only a
 * super admin gets this screen. The rules themselves are in access.ts.
 *
 *   /hq/roles              the page: roles, people, a comparison and the history
 *   /hq/roles/<role>       one role, in the side panel like everything below. ?edit=1 changes it
 *   /hq/roles/new          a new role, or a copy with ?from=<role>
 *   /hq/roles/p/<person>   one person
 *   /hq/roles/invite       invite a teammate
 *   /hq/roles/as           look at Nest HQ as another role
 */

/** Makes a change in the name of whoever is signed in, logs it, and offers the way back. */
function useChange() {
  const { me, role, record, showToast } = useHq();
  const done = (result: Done, message: string) => {
    if (!result) return;
    record(result.what);
    showToast({
      message,
      action: {
        label: "Undo",
        run: () => {
          result.undo();
          record(`Undid: ${result.what}`);
        },
      },
    });
  };
  return { by: { id: personFor(role)?.id ?? "", name: me, role }, done };
}

/* ───────────── A role as a building ───────────── */
const levelWords: Record<Level, string> = { none: "Closed", view: "View only", part: "Some", full: "Everything" };
/** What a role gets on one screen, in a word or two. */
function inWords(one: Reach, area: Area) {
  const level = levelOf(one, area);
  if (level === "full" && !area.acts.length) return "Open";
  if (level !== "part") return levelWords[level];
  return `${area.acts.filter(({ key }) => one.can.includes(key)).length} of ${area.acts.length}`;
}
const openCount = (one: Reach) => areas.filter(({ path }) => opens(one, path)).length;
const actCount = (one: Reach) =>
  areas.filter(({ path }) => opens(one, path)).flatMap(({ acts }) => acts).filter(({ key }) => one.can.includes(key)).length;

/** A floor for each part of the menu and a window for each screen. The light says how far the role gets. */
export function House({ one, size = "" }: { one: Reach; size?: "" | "is-small" }) {
  return (
    <span className={`house ${size}`} aria-hidden="true">
      <span className="house-body">
        {floors.map(({ key, areas }) => (
          <span key={key} className="house-floor">
            {areas.map((area) => (
              <i key={area.path} className={`lamp is-${levelOf(one, area)}`} title={size ? undefined : `${area.name}: ${inWords(one, area).toLowerCase()}`} />
            ))}
          </span>
        ))}
      </span>
    </span>
  );
}
export const HouseKey = () => (
  <ul className="house-key" aria-label="What the windows mean">
    <li>
      <i className="lamp is-full" /> Can change
    </li>
    <li>
      <i className="lamp is-part" /> Can change some
    </li>
    <li>
      <i className="lamp is-view" /> View only
    </li>
    <li>
      <i className="lamp is-none" /> Closed
    </li>
  </ul>
);

/* ───────────── View, add, edit, delete ───────────── */
const columnLooks: Record<Column, [string, IconName]> = {
  view: ["View", "eye"],
  add: ["Add", "plus"],
  edit: ["Edit", "edit"],
  delete: ["Delete", "trash"],
};
type MarkProps = {
  column: Column | "more";
  label: string;
  on: boolean;
  /** Only part of what it stands for is on. */
  some?: boolean;
  about?: string;
  onChange?: (on: boolean) => void;
};
/** One thing a role can or can’t do. Lit is yes. With `onChange` it is a tick, without it only shows. */
export function Mark({ column, label, on, some = false, about, onChange }: MarkProps) {
  const look = `mark is-${column} ${on ? "is-on" : ""} ${some ? "is-some" : ""}`;
  const icon = <Icon name={column === "more" ? "check" : columnLooks[column][1]} size={16} />;
  if (!onChange)
    return (
      <span className={look}>
        {icon}
        <span className="sr-only">
          {label}: {on ? "yes" : "no"}
        </span>
      </span>
    );
  return (
    <label className={look}>
      <input
        type="checkbox"
        aria-label={label}
        aria-description={about}
        checked={on}
        ref={(input) => {
          if (input) input.indeterminate = some;
        }}
        onChange={() => onChange(!on)}
      />
      {icon}
    </label>
  );
}
/** The four ticks of one role on one screen. A screen that has nothing to add, say, leaves that place empty. */
function marksFor(one: Reach, area: Area, name: string, onChange?: (next: Reach) => void) {
  return columns.map((column) => {
    const act = actIn(area, column);
    if (column === "view")
      return {
        column,
        about: area.path ? area.about : "Everyone starts here, so it is always open.",
        mark: (
          <Mark
            column={column}
            label={`View ${area.name}${name}`}
            on={opens(one, area.path)}
            onChange={area.path && onChange ? (on) => onChange(grant(one, area, on)) : undefined}
          />
        ),
      };
    if (!act) return { column, about: "", mark: null };
    return {
      column,
      about: act.about,
      mark: (
        <Mark
          column={column}
          label={act.label + name}
          about={act.about}
          on={has(one, act.key)}
          onChange={onChange && ((on) => onChange(grant(one, area, on, act.key)))}
        />
      ),
    };
  });
}
const MarkKey = () => (
  <ul className="house-key" aria-label="What the marks mean">
    {columns.map((column) => (
      <li key={column}>
        <span className={`mark is-on is-${column}`} aria-hidden="true">
          <Icon name={columnLooks[column][1]} size={12} />
        </span>
        {columnLooks[column][0]}
      </li>
    ))}
  </ul>
);

/** A few faces and a number. */
function Faces({ people }: { people: Person[] }) {
  if (!people.length) return <span className="faces is-empty">Nobody yet</span>;
  return (
    <span className="faces">
      <span aria-hidden="true">
        {people.slice(0, 4).map((one) => (
          <Avatar key={one.id} name={one.name} size={26} />
        ))}
      </span>
      {people.length === 1 ? people[0].name : plural(people.length, "person", "people")}
    </span>
  );
}

/* ───────────── The page ───────────── */
const tabs = ["Roles", "People", "Compare", "History"] as const;
export function Roles() {
  const { roles, people } = useRoles();
  // Panels have addresses of their own. The page keeps its tab while one is open over it.
  const here = usePath() === "/hq/roles";
  const [asked, ask] = useQuery("tab");
  const kept = useRef(asked);
  if (here) kept.current = asked;
  const tab = tabs.find((one) => one.toLowerCase() === kept.current) ?? "Roles";
  const [term, setTerm] = useState("");
  const [role, setRole] = useState<Role>("");
  const roleOptions = roles.map(({ id, name }) => ({ value: id, label: name }));
  return (
    <div className="hq-stack roles">
      <PageContext> · Only super admins can open this page</PageContext>
      <PageActions>
        <Button variant="secondary" onClick={() => navigate("/hq/roles/invite")}>
          <Icon name="users" size={16} />
          Invite teammate
        </Button>
        <Button onClick={() => navigate("/hq/roles/new")}>
          <Icon name="plus" size={16} />
          New role
        </Button>
      </PageActions>
      <div className="view-row">
        <Tabs
          label="Roles and people"
          tabs={tabs}
          value={tab}
          onChange={(next) => ask(next === "Roles" ? "" : next.toLowerCase())}
          counts={{ Roles: roles.length, People: people.length }}
        />
        {tab === "People" ? (
          <div className="view-tools">
            <label className="search-box view-search">
              <span className="sr-only">Find a person</span>
              <Icon name="search" size={15} />
              <input type="search" placeholder="Name or email" value={term} onChange={(event) => setTerm(event.target.value)} />
            </label>
            <FilterChip label="Role" value={role} options={roleOptions} onChange={setRole} />
          </div>
        ) : tab === "History" ? (
          <div className="view-tools">
            <FilterChip label="Role" value={role} options={roleOptions} onChange={setRole} />
          </div>
        ) : tab === "Compare" ? (
          <MarkKey />
        ) : (
          <HouseKey />
        )}
      </div>
      {tab === "Roles" && <RoleCards />}
      {tab === "People" && <People term={term} role={role} />}
      {tab === "Compare" && <Compare />}
      {tab === "History" && <History role={role} />}
    </div>
  );
}

function RoleCards() {
  const { roles } = useRoles();
  const { setRole } = useHq();
  const [removing, setRemoving] = useState<RoleInfo | null>(null);
  return (
    <>
      <ul className="role-cards">
        {roles.map((one) => {
          const boss = one.id === SUPER;
          const act = (label: string, icon: IconName, run: () => void) => (
            <Button variant="secondary" className={`is-${label.toLowerCase()}`} onClick={run}>
              <Icon name={icon} size={15} />
              {label}
              <span className="sr-only"> {one.name}</span>
            </Button>
          );
          return (
            <li key={one.id} className={`card role-card ${boss ? "is-super" : ""}`}>
              <House one={one} />
              <div className="role-about">
                <h2>
                  <Link to={`/hq/roles/${one.id}`}>{one.name}</Link>
                </h2>
                <p>{one.about}</p>
                <p className="role-reach">{boss ? "Always full access" : `Opens ${openCount(one)} of ${areas.length} screens`}</p>
                <Faces people={peopleIn(one.id)} />
              </div>
              {!boss && (
                <Menu
                  label={`More for ${one.name}`}
                  className="role-more"
                  triggerClass="icon-btn"
                  options={[
                    {
                      label: "View as this role",
                      onSelect: () => {
                        setRole(one.id);
                        navigate("/hq");
                      },
                    },
                    { label: "Duplicate", onSelect: () => navigate(`/hq/roles/new?from=${one.id}`) },
                    { label: "Invite someone", onSelect: () => navigate(`/hq/roles/invite?role=${one.id}`) },
                  ]}
                >
                  <Icon name="dots" size={18} />
                </Menu>
              )}
              <div className="role-acts">
                {act("View", "eye", () => navigate(`/hq/roles/${one.id}`))}
                {boss ? (
                  <p>
                    <Icon name="lock" size={13} />
                    Can’t be changed or deleted
                  </p>
                ) : (
                  <>
                    {act("Edit", "edit", () => navigate(`/hq/roles/${one.id}?edit=1`))}
                    {act("Delete", "trash", () => setRemoving(one))}
                  </>
                )}
              </div>
            </li>
          );
        })}
        <li className="role-card is-new">
          <Link to="/hq/roles/new">
            <span className="new-plot" aria-hidden="true">
              <Icon name="plus" size={22} />
            </span>
            <span>
              <strong>New role</strong>
              Start empty, or from a copy of another role.
            </span>
          </Link>
        </li>
      </ul>
      {removing && <DeleteRole one={removing} onClose={() => setRemoving(null)} onDone={() => setRemoving(null)} />}
    </>
  );
}

const looks: Record<Standing, ["success" | "info" | "warning" | "neutral", IconName]> = {
  Active: ["success", "check"],
  Invited: ["info", "mail"],
  Suspended: ["warning", "lock"],
  Ended: ["neutral", "clock"],
};
const StandingChip = ({ one }: { one: Person }) => {
  const now = standing(one);
  const [tone, icon] = looks[now];
  return (
    <Chip tone={tone} icon={icon}>
      {now}
    </Chip>
  );
};

function People({ term, role }: { term: string; role: Role }) {
  const { people } = useRoles();
  const { showToast } = useHq();
  const wanted = term.trim().toLowerCase();
  const rows = people.filter((one) => (!role || one.role === role) && `${one.name} ${one.email}`.toLowerCase().includes(wanted));
  const weak = people.filter((one) => standing(one) === "Active" && !one.twoStep).map(({ name }) => name);
  return (
    <>
      {weak.length > 0 && (
        <p className="inline-note tone-warning is-ask">
          <Icon name="alert" size={16} />
          <span>
            {weak.join(", ")} {weak.length === 1 ? "signs" : "sign"} in with only a password.{" "}
            <button type="button" className="hq-link" onClick={() => showToast({ message: `Asked ${weak.join(", ")} to turn on 2-step sign-in` })}>
              Ask to turn on 2-step sign-in
            </button>
          </span>
        </p>
      )}
      <DataTable<Person>
        caption="People who can sign in to Nest HQ"
        rows={rows}
        id={(one) => one.id}
        onOpen={(one) => navigate(`/hq/roles/p/${one.id}`)}
        openLabel={(one) => one.name}
        empty="Nobody matches."
        columns={[
          {
            key: "name",
            label: "Person",
            cell: (one) => (
              <span className="with-avatar">
                <Avatar name={one.name} size={32} />
                <span className="cell-two">
                  <span>{one.name}</span>
                  <span>{one.email}</span>
                </span>
              </span>
            ),
            sort: (one) => one.name,
          },
          { key: "role", label: "Role", cell: (one) => roleName(one.role), sort: (one) => roleName(one.role) },
          { key: "status", label: "Status", cell: (one) => <StandingChip one={one} />, sort: standing },
          {
            key: "step",
            label: "2-step sign-in",
            cell: (one) =>
              one.twoStep ? (
                "On"
              ) : (
                <span className={standing(one) === "Active" ? "tone-warning" : ""}>{one.status === "Invited" ? "Not yet" : "Off"}</span>
              ),
            sort: (one) => Number(one.twoStep),
          },
          { key: "seen", label: "Last seen", cell: (one) => one.seen },
          { key: "until", label: "Access ends", cell: (one) => (one.until ? fullDay(fromInput(one.until)) : "—"), sort: (one) => one.until || "9" },
        ]}
      />
    </>
  );
}

/** Every role next to the others. Pressing a mark changes that role at once, with a way back. */
function Compare() {
  const { roles } = useRoles();
  const { by, done } = useChange();
  /** The screens whose own actions are unfolded. */
  const [wide, setWide] = useState<string[]>([]);
  const others = roles.filter(({ id }) => id !== SUPER);
  const save = (one: RoleInfo, next: Reach) => {
    const { added, removed } = difference(one, next);
    const some = (names: string[]) => (names.length > 2 ? `${names[0]} and ${names.length - 1} more` : names.join(" and "));
    const what = [added.length && `${some(added)} on`, removed.length && `${some(removed)} off`].filter(Boolean).join(", ");
    done(access.saveRole(by, { ...one, ...next }), `${one.name}: ${what}`);
  };
  const foldable = areas.filter((area) => extrasOf(area).length > 0).map(({ path }) => path);
  const all = foldable.every((path) => wide.includes(path));
  if (!others.length) return <Empty title="There is only the super admin. Add a role to compare." />;
  return (
    <div className="table-card compare">
      <div className="table-wrap" tabIndex={0} role="region" aria-label="Roles side by side">
        <table>
          <caption className="sr-only">What each role can view, add, edit and delete. Super admins can always do everything.</caption>
          <thead>
            <tr>
              <th scope="col">
                <button type="button" className="hq-link" aria-pressed={all} onClick={() => setWide(all ? [] : foldable)}>
                  {all ? "Hide extra actions" : "Show all actions"}
                </button>
              </th>
              {others.map(({ id, name }) => (
                <th key={id} scope="col">
                  <Link to={`/hq/roles/${id}`}>{name}</Link>
                </th>
              ))}
            </tr>
          </thead>
          {floors.map((floor) => (
            <tbody key={floor.key}>
              <tr className="compare-floor">
                <th scope="colgroup" colSpan={others.length + 1}>
                  <span>{floor.name}</span>
                </th>
              </tr>
              {floor.areas.map((area) => {
                const extras = extrasOf(area);
                const open = wide.includes(area.path);
                return (
                  <Fragment key={area.path}>
                    <tr>
                      <th scope="row">
                        {extras.length ? (
                          <button
                            type="button"
                            className="compare-more"
                            aria-expanded={open}
                            onClick={() => setWide(open ? wide.filter((path) => path !== area.path) : [...wide, area.path])}
                          >
                            {area.name}
                            <Icon name="chevron" size={12} />
                            <span className="sr-only">, {plural(extras.length, "more action")}</span>
                          </button>
                        ) : (
                          area.name
                        )}
                      </th>
                      {others.map((one) => {
                        const more = extras.filter(({ key }) => has(one, key)).length;
                        return (
                          <td key={one.id}>
                            <span className="marks">
                              {marksFor(one, area, ` for ${one.name}`, (next) => save(one, next)).map(({ column, mark }) => (
                                <span key={column}>{mark}</span>
                              ))}
                              {more > 0 && !open && (
                                <small title={extras.filter(({ key }) => has(one, key)).map(({ label }) => label).join(", ")}>
                                  +{more}
                                  <span className="sr-only"> more</span>
                                </small>
                              )}
                            </span>
                          </td>
                        );
                      })}
                    </tr>
                    {open &&
                      extras.map(({ key, label, about }) => (
                        <tr key={key} className="is-extra">
                          <th scope="row">{label}</th>
                          {others.map((one) => (
                            <td key={one.id}>
                              <Mark
                                column="more"
                                label={`${label} for ${one.name}`}
                                about={about}
                                on={has(one, key)}
                                onChange={(on) => save(one, grant(one, area, on, key))}
                              />
                            </td>
                          ))}
                        </tr>
                      ))}
                  </Fragment>
                );
              })}
            </tbody>
          ))}
          <tbody>
            <tr className="compare-floor">
              <th scope="colgroup" colSpan={others.length + 1}>
                <span>Sensitive information</span>
              </th>
            </tr>
            {secrets.map(({ key, label, about }) => (
              <tr key={key}>
                <th scope="row">{label}</th>
                {others.map((one) => (
                  <td key={one.id}>
                    <Mark
                      column="more"
                      label={`${label} for ${one.name}`}
                      about={about}
                      on={has(one, key)}
                      onChange={(on) => save(one, { open: one.open, can: on ? [...one.can, key] : one.can.filter((had) => had !== key) })}
                    />
                  </td>
                ))}
              </tr>
            ))}
            <tr>
              <th scope="row">Roles & permissions</th>
              <td colSpan={others.length}>
                <span className="compare-locked">
                  <Icon name="lock" size={13} />
                  Super admins only
                </span>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  );
}

function History({ role }: { role: Role }) {
  const { log } = useRoles();
  const list = log.filter((one) => !role || one.role === role);
  return <Card className="role-history">{list.length ? <ChangeList list={list} /> : <Empty title="No changes to this role yet." />}</Card>;
}
function ChangeList({ list }: { list: Change[] }) {
  return (
    <ol className="change-list">
      {list.map(({ id, who, what, when, added = [], removed = [] }) => (
        <li key={id}>
          <Avatar name={who} size={30} />
          <div>
            <p>
              <strong>{who}</strong> {what.charAt(0).toLowerCase() + what.slice(1)}
            </p>
            <Gains added={added} removed={removed} />
          </div>
          <time>{when}</time>
        </li>
      ))}
    </ol>
  );
}
/** What a change gives and takes away. */
function Gains({ added, removed }: { added: string[]; removed: string[] }) {
  if (!added.length && !removed.length) return null;
  const some = (names: string[]) => (names.length > 7 ? [...names.slice(0, 6), `${names.length - 6} more`] : names);
  return (
    <ul className="gains">
      {some(added).map((name) => (
        <li key={name} className="is-added">
          <Icon name="plus" size={11} />
          <span className="sr-only">Added:</span> {name}
        </li>
      ))}
      {some(removed).map((name) => (
        <li key={name} className="is-removed">
          <Icon name="minus" size={11} />
          <span className="sr-only">Removed:</span> {name}
        </li>
      ))}
    </ul>
  );
}

/* ───────────── The side panel ───────────── */
/** What an address under /hq/roles opens. */
export function RolesPanel({ rest: [id, sub = ""], onClose }: { rest: string[]; onClose: () => void }) {
  if (id === "new") return <NewRole onClose={onClose} />;
  if (id === "invite") return <Invite onClose={onClose} />;
  if (id === "as") return <ViewAs onClose={onClose} />;
  if (id === "p") return <PersonPanel id={sub} onClose={onClose} />;
  return <RolePanel id={id} onClose={onClose} />;
}
function Gone({ what, onClose }: { what: string; onClose: () => void }) {
  return (
    <Drawer title="Not here any more" icon="pass" onClose={onClose}>
      <Empty title={`This ${what} was removed.`}>
        <Button variant="secondary" onClick={onClose}>
          Close
        </Button>
      </Empty>
    </Drawer>
  );
}

const changeWords = ({ added, removed }: { added: string[]; removed: string[] }) =>
  [added.length && `${added.length} added`, removed.length && `${removed.length} removed`].filter(Boolean).join(", ") || "New name or description";

/** The building again, with a board of its floors like the one in a lobby. Pressing one goes there. */
function Lobby({ one, onFloor }: { one: Reach; onFloor: (key: string) => void }) {
  return (
    <div className="lobby">
      <House one={one} />
      <div>
        <p role="status">
          Opens <strong>{openCount(one)}</strong> of {areas.length} screens, with <strong>{plural(actCount(one), "action")}</strong>
        </p>
        <ul>
          {floors.map(({ key, name, areas }) => (
            <li key={key}>
              <button type="button" onClick={() => onFloor(key)}>
                {name}
                <span>
                  {areas.filter(({ path }) => opens(one, path)).length}/{areas.length}
                </span>
              </button>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
/** Moves the reader to a floor. */
function goToFloor(key: string) {
  const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const heading = document.getElementById(`floor-${key}`);
  heading?.scrollIntoView({ block: "start", behavior: calm ? "auto" : "smooth" });
  heading?.focus({ preventScroll: true });
}

/** What a widened panel has room for as well. */
const WhenRoomy = ({ children }: { children: ReactNode }) => (useRoomy() ? children : null);

const roleTabs = ["Permissions", "People", "History"] as const;
/** One role. It opens to look at; Edit turns the same marks into ticks. */
function RolePanel({ id, onClose }: { id: Role; onClose: () => void }) {
  const { people, log } = useRoles();
  const { setRole } = useHq();
  const { by, done } = useChange();
  const saved = roleBy(id);
  const boss = id === SUPER;
  const [asked, ask] = useQuery("edit");
  const editing = !!asked && !boss;
  const [draft, setDraft] = useState<RoleInfo | null>(null);
  const [tab, setTab] = useState<(typeof roleTabs)[number]>("Permissions");
  const [person, setPerson] = useState("");
  const [removing, setRemoving] = useState(false);
  const now = (editing && draft) || saved;
  const dirty = editing && !!draft && !!saved && !isSame(draft, saved);
  const { guard, ask: leave } = useGuard(dirty);
  if (!saved || !now) return <Gone what="role" onClose={onClose} />;
  const staff = people.filter((one) => one.role === id);
  const reached = peopleIn(id).length;
  const changes = log.filter((one) => one.role === id);
  const set = (patch: Partial<RoleInfo>) => setDraft({ ...now, ...patch });
  const taken = nameTaken(now.name, id);
  const stop = () => {
    setDraft(null);
    ask("");
  };
  if (editing)
    return (
      <Drawer
        title={`Edit ${saved.name}`}
        icon="edit"
        sub={reached ? `Saved changes apply at once to ${plural(reached, "person", "people")}.` : "Nobody has this role yet."}
        page
        className="is-role"
        at="edit"
        onClose={() => guard(onClose)}
        footer={
          <>
            <p className="role-dirty" role="status">
              {dirty ? <strong>{changeWords(difference(saved, now))}</strong> : "Nothing changed yet."}
            </p>
            <div className="foot-actions">
              <Button variant="secondary" onClick={stop}>
                Cancel
              </Button>
              <Button
                disabled={!dirty || !now.name.trim() || taken}
                onClick={() => {
                  done(access.saveRole(by, now), `${now.name.trim()} saved`);
                  stop();
                }}
              >
                Save changes
              </Button>
            </div>
          </>
        }
      >
        <Split
          side={
            <>
              <Lobby one={now} onFloor={goToFloor} />
              <div className="panel-form">
                <RoleNames one={now} taken={taken} onChange={set} />
              </div>
            </>
          }
        >
          <Rights value={now} standard={standardOf(id)} onChange={set} />
        </Split>
        {leave}
      </Drawer>
    );
  return (
    <Drawer
      title={saved.name}
      icon="pass"
      sub={saved.about}
      page
      className="is-role"
      at={tab}
      onClose={onClose}
      footer={
        !boss && (
          <>
            <Button variant="danger" onClick={() => setRemoving(true)}>
              <Icon name="trash" size={16} />
              Delete
            </Button>
            <div className="foot-actions">
              <Button variant="secondary" onClick={() => navigate(`/hq/roles/new?from=${id}`)}>
                <Icon name="copy" size={16} />
                Duplicate
              </Button>
              <Button
                variant="secondary"
                onClick={() => {
                  setRole(id);
                  navigate("/hq");
                }}
              >
                <Icon name="eye" size={16} />
                View as this role
              </Button>
              <Button onClick={() => ask("1")}>
                <Icon name="edit" size={16} />
                Edit role
              </Button>
            </div>
          </>
        )
      }
    >
      <Split
        side={
          <>
            <Lobby
              one={saved}
              onFloor={(key) => {
                setTab("Permissions");
                // The table may only be drawn after this press.
                setTimeout(goToFloor, 0, key);
              }}
            />
            <Tabs label="About this role" tabs={roleTabs} value={tab} onChange={setTab} counts={{ People: staff.length }} />
          </>
        }
      >
        {tab === "Permissions" ? (
          <>
            {boss && (
              <p className="inline-note tone-info">
                <Icon name="lock" size={16} />
                Super admins can open and do everything, and only they can change roles. That can’t be switched off, so give this role to as
                few people as you can.
              </p>
            )}
            <Rights value={saved} />
          </>
        ) : tab === "People" ? (
          <div className="role-pair">
            <div className="hq-stack">
            {staff.length ? (
              <ul className="member-list role-people card">
                {staff.map((one) => (
                  <li key={one.id}>
                    <Avatar name={one.name} size={34} />
                    <span className="cell-two">
                      <span>{one.name}</span>
                      <span>{one.email}</span>
                    </span>
                    <StandingChip one={one} />
                    <Button variant="secondary" onClick={() => setPerson(one.id)}>
                      Open<span className="sr-only"> {one.name}</span>
                    </Button>
                  </li>
                ))}
              </ul>
            ) : (
              <Empty title="Nobody has this role yet." />
            )}
            <div className="role-add">
              {!boss && <AddPeople role={saved} />}
              <Button variant="secondary" onClick={() => navigate(`/hq/roles/invite?role=${id}`)}>
                <Icon name="mail" size={16} />
                Invite someone new
              </Button>
            </div>
            </div>
            <WhenRoomy>
              <Card title="Changes to this role" className="role-history">
                {changes.length ? <ChangeList list={changes} /> : <Empty title="No changes to this role yet." />}
              </Card>
            </WhenRoomy>
          </div>
        ) : changes.length ? (
          <Card className="role-history">
            <ChangeList list={changes} />
          </Card>
        ) : (
          <Empty title="No changes to this role yet." />
        )}
      </Split>
      {person && <PersonPanel id={person} onClose={() => setPerson("")} />}
      {removing && <DeleteRole one={saved} onClose={() => setRemoving(false)} onDone={onClose} />}
    </Drawer>
  );
}

function RoleNames({ one, taken, onChange }: { one: RoleInfo; taken: boolean; onChange: (patch: Partial<RoleInfo>) => void }) {
  return (
    <>
      <Input label="Name" hint={taken ? <span className="tone-error">There is already a role with this name.</span> : undefined}>
        {(id) => (
          <input
            id={id}
            autoComplete="off"
            maxLength={40}
            placeholder="e.g. Night manager"
            aria-invalid={taken || undefined}
            value={one.name}
            onChange={(event) => onChange({ name: event.target.value })}
          />
        )}
      </Input>
      <Input label="What it is for" hint="One line, so the next person knows when to use it.">
        {(id) => (
          <textarea
            id={id}
            rows={1}
            maxLength={90}
            value={one.about}
            onChange={(event) => onChange({ about: event.target.value.replace(/\s*\n\s*/g, " ") })}
          />
        )}
      </Input>
    </>
  );
}

/** Moves someone who already works here into this role. */
function AddPeople({ role }: { role: RoleInfo }) {
  const { people } = useRoles();
  const { by, done } = useChange();
  const others = people.filter((one) => one.role !== role.id && one.id !== by.id && ["Active", "Invited"].includes(standing(one)));
  if (!others.length) return null;
  return (
    <Menu
      label={`Move someone to ${role.name}`}
      triggerClass="btn btn-secondary"
      options={others.map((one) => ({
        label: one.name,
        meta: roleName(one.role),
        onSelect: () => done(access.savePerson(by, one.id, { role: role.id }, `Moved ${one.name} from ${roleName(one.role)} to ${role.name}`), `${one.name} is now ${role.name}`),
      }))}
    >
      <Icon name="plus" size={16} />
      Move someone here
    </Menu>
  );
}

function DeleteRole({ one, onClose, onDone }: { one: RoleInfo; onClose: () => void; onDone: () => void }) {
  const { roles, people } = useRoles();
  const { by, done } = useChange();
  const staff = people.filter(({ role }) => role === one.id);
  const others = roles.filter(({ id }) => id !== one.id && id !== SUPER);
  const [moveTo, setMoveTo] = useState<Role>("");
  return (
    <Confirm
      title={`Delete ${one.name}?`}
      action="Delete role"
      panel="trash"
      danger
      disabled={staff.length > 0 && !moveTo}
      onClose={onClose}
      onConfirm={() => {
        done(access.deleteRole(by, one.id, moveTo), `${one.name} deleted`);
        onDone();
      }}
    >
      {!staff.length ? (
        <p>Nobody has this role, so nothing else changes.</p>
      ) : (
        <>
          <p>
            {staff.map(({ name }) => name).join(", ")} {staff.length === 1 ? "has" : "have"} this role.{" "}
            {others.length ? "Choose where they go, so nobody loses their way in." : "There is no other role for them yet, so add one first."}
          </p>
          {others.length > 0 && (
            <Choose
              label="Move them to"
              value={moveTo}
              options={[{ value: "", label: "Choose a role" }, ...others.map(({ id, name }) => ({ value: id, label: name }))]}
              onChange={setMoveTo}
            />
          )}
        </>
      )}
      {one.standard && <p className="card-note">It is one of the standard roles. If you need it again, New role can bring it back.</p>}
    </Confirm>
  );
}

/* ───────────── What a role can do ───────────── */
/**
 * Every screen, with a mark for viewing, adding, editing and deleting. What only one screen has stands
 * under it. With `onChange` the marks are ticks.
 */
function Rights({ value, standard, onChange }: { value: Reach; standard?: RoleInfo; onChange?: (next: Reach) => void }) {
  const { roles } = useRoles();
  const switchOne = (key: string, on: boolean) =>
    onChange?.({ open: value.open, can: on ? [...value.can, key] : value.can.filter((had) => had !== key) });
  const everyAct = areas.flatMap(({ acts }) => acts.map(({ key }) => key));
  const kept = value.can.filter((key) => !everyAct.includes(key));
  /** Approving a document without being allowed to open it helps nobody. */
  const blind = (["compliance.approve", "owners.approve"] as const).filter((key) => has(value, key) && !has(value, "ids"));
  const quick = (label: string, next: Reach, meta?: string) => ({ label, meta, onSelect: () => onChange?.({ open: next.open, can: next.can }) });
  return (
    <div className="permissions">
      {onChange && (
        <div className="rights-all" role="group" aria-label="All screens at once">
          <strong aria-hidden="true">All screens</strong>
          {columns.map((column) => {
            const places = areas.filter((area) => area.path && (column === "view" || actIn(area, column)));
            const on = places.filter((area) => (column === "view" ? opens(value, area.path) : has(value, actIn(area, column)!.key))).length;
            const label = columnLooks[column][0];
            return (
              <span key={column}>
                <Mark
                  column={column}
                  label={`${label} on every screen`}
                  on={on === places.length}
                  some={on > 0 && on < places.length}
                  onChange={(next) => onChange(grantColumn(value, column, next))}
                />
                <span aria-hidden="true">
                  {label}
                  <small>
                    {on} of {places.length}
                  </small>
                </span>
              </span>
            );
          })}
          <Menu
            label="Quick set"
            triggerClass="chip-button"
            options={[
              quick("Everything", { open: areas.map(({ path }) => path), can: [...kept, ...everyAct] }),
              quick("View only", { open: value.open, can: kept }, "Same screens, nothing to change"),
              quick("Nothing", { open: [""], can: [] }),
              ...(standard ? [quick("Standard permissions", standard, `How ${standard.name} started`)] : []),
              ...roles.filter(({ id }) => id !== SUPER).map((one) => quick(`Same as ${one.name}`, one)),
            ]}
          >
            Quick set
            <Icon name="chevron" size={12} />
          </Menu>
        </div>
      )}
      <div className="rights-floors">
        {stacks.map((stack, at) => (
          <div key={at} className="rights-stack">
            {stack.map((floor) => (
              <section key={floor.key} className="card">
                <table className="rights">
                  <thead>
                    <tr>
                      <th scope="col">
                        <h3 id={`floor-${floor.key}`} tabIndex={-1}>
                          {floor.name}
                        </h3>
                      </th>
                      {columns.map((column) => (
                        <th key={column} scope="col">
                          {columnLooks[column][0]}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {floor.areas.map((area) => (
                      <ScreenRows key={area.path} area={area} value={value} onChange={onChange} />
                    ))}
                    {floor.areas.some(({ path }) => path === "settings") && (
                      <tr>
                        <th scope="row">
                          <ScreenName icon="lock" level="none" name="Roles & permissions" about="So nobody can raise their own access." />
                        </th>
                        <td colSpan={columns.length} className="rights-locked">
                          Super admins only
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </section>
            ))}
            {at === stacks.length - 1 && (
              <section className="card" aria-labelledby="floor-sensitive">
                <h3 id="floor-sensitive">Sensitive information</h3>
                <ul className="rights-secrets">
                  {secrets.map(({ key, label, about, icon }) => {
                    const on = has(value, key);
                    return (
                      <li key={key}>
                        <ScreenName icon={icon} level={on ? "full" : "none"} name={label} about={about} />
                        {onChange ? <Switch label={label} on={on} onChange={(next) => switchOne(key, next)} /> : <Mark column="more" label={label} on={on} />}
                        {key === "ids" && blind.length > 0 && (
                          <p className="permission-hint">
                            <Icon name="alert" size={14} />
                            <span>
                              They approve {blind.length > 1 ? "guests and owners" : blind[0] === "owners.approve" ? "owners" : "guest IDs"}, but can’t
                              open the documents.
                            </span>
                          </p>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </section>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
/**
 * The floors in two stacks, cut where the rows come closest to even, with Sensitive information closing the
 * second. Real stacks rather than CSS columns: a card never hops columns when a tick adds a row, and a
 * captured design (Figma) keeps both columns.
 */
const stacks = (() => {
  const half = (floors.reduce((sum, { areas }) => sum + areas.length, 0) + secrets.length) / 2;
  let rows = 0;
  let cut = 0;
  while (cut < floors.length && Math.abs(rows + floors[cut].areas.length - half) < Math.abs(rows - half)) rows += floors[cut++].areas.length;
  return [floors.slice(0, cut), floors.slice(cut)];
})();
const ScreenName = ({ icon, level, name, about }: { icon: IconName; level: Level; name: string; about: string }) => (
  <span className="screen-name">
    <span className={`permission-icon is-${level}`} aria-hidden="true">
      <Icon name={icon} size={17} />
    </span>
    <span className="cell-two">
      <span>{name}</span>
      <span>{about}</span>
    </span>
  </span>
);
/** One screen. The line under its name says what a mark means while you are on it. */
function ScreenRows({ area, value, onChange }: { area: Area; value: Reach; onChange?: (next: Reach) => void }) {
  const [tip, setTip] = useState("");
  const explain = (text: string) => ({
    onPointerEnter: () => setTip(text),
    onPointerLeave: () => setTip(""),
    onFocus: () => setTip(text),
    onBlur: () => setTip(""),
  });
  const level = levelOf(value, area);
  // To look at, only what the role has. To change, everything the screen offers.
  const extras = extrasOf(area).filter(({ key }) => onChange || has(value, key));
  return (
    <>
      <tr className={`${level === "none" ? "is-closed" : ""} ${tip ? "is-asked" : ""}`}>
        <th scope="row">
          <ScreenName icon={area.icon} level={level} name={area.name} about={tip || area.about} />
        </th>
        {marksFor(value, area, "", onChange).map(({ column, about, mark }) => (
          <td key={column} {...(mark ? explain(about) : {})}>
            {mark}
          </td>
        ))}
      </tr>
      {level !== "none" && extras.length > 0 && (
        <tr className="is-extra">
          <td colSpan={columns.length + 1}>
            <ul aria-label={`Also in ${area.name}`}>
              {extras.map(({ key, label, about }) => {
                const on = has(value, key);
                return (
                  <li key={key} {...explain(about)}>
                    {onChange ? (
                      <label className={`extra ${on ? "is-on" : ""}`}>
                        <input type="checkbox" checked={on} aria-description={about} onChange={() => onChange(grant(value, area, !on, key))} />
                        {label}
                      </label>
                    ) : (
                      <span className="extra is-on">
                        <Icon name="check" size={12} />
                        {label}
                      </span>
                    )}
                  </li>
                );
              })}
            </ul>
          </td>
        </tr>
      )}
    </>
  );
}

const blank: RoleInfo = { id: "", name: "", about: "", standard: false, open: [""], can: [] };
/** A role to start from: "back:ops" is one of our own that was deleted, and comes back as it was. */
const source = (from: string) => (from.startsWith("back:") ? standardOf(from.slice(5)) : roleBy(from));
function NewRole({ onClose }: { onClose: () => void }) {
  const { roles } = useRoles();
  const { by, done } = useChange();
  const [first] = useState(() => {
    const from = roleBy(new URLSearchParams(window.location.search).get("from") ?? "");
    return from ? { ...blank, open: from.open, can: from.can, about: from.about, name: `Copy of ${from.name}`, from: from.id } : { ...blank, from: "" };
  });
  const [draft, setDraft] = useState<RoleInfo>(first);
  const [from, setFrom] = useState<string>(first.from);
  const [missing, setMissing] = useState(false);
  const { guard, ask } = useGuard(!isSame(draft, first));
  const taken = nameTaken(draft.name, "");
  const set = (patch: Partial<RoleInfo>) => setDraft({ ...draft, ...patch });
  function create() {
    if (!draft.name.trim() || taken) return setMissing(true);
    const back = from.startsWith("back:") ? source(from) : undefined;
    const slug = draft.name.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-");
    const id = back?.id ?? `r-${slug}`;
    done(
      access.saveRole(by, { ...draft, standard: !!back, id: roleBy(id) || slug === "-" ? `${id}-${Date.now().toString(36)}` : id }),
      `${draft.name.trim()} created`,
    );
    navigate("/hq/roles");
  }
  return (
    <Drawer
      title={first.from ? "Duplicate role" : "New role"}
      icon="plus"
      sub="Name it, then choose what it can see and do."
      page
      className="is-role"
      onClose={() => guard(onClose)}
      footer={
        <div className="foot-actions">
          <Button variant="secondary" onClick={() => guard(onClose)}>
            Cancel
          </Button>
          <Button onClick={create}>Create role</Button>
        </div>
      }
    >
      <Split
        side={
          <>
            <Lobby one={draft} onFloor={goToFloor} />
            <div className="panel-form">
              {missing && !draft.name.trim() && (
                <p className="inline-note tone-error" role="alert">
                  <Icon name="alert" size={16} />
                  Give the role a name first.
                </p>
              )}
              <RoleNames one={draft} taken={taken} onChange={set} />
              <Choose
                label="Start from"
                value={from}
                options={[
                  { value: "", label: "An empty role" },
                  ...roles.filter(({ id }) => id !== SUPER).map(({ id, name }) => ({ value: id, label: name })),
                  ...goneRoles().map(({ id, name }) => ({ value: `back:${id}`, label: `${name}, deleted before` })),
                ]}
                onChange={(next) => {
                  setFrom(next);
                  const like = source(next) ?? blank;
                  // One that comes back brings its name along.
                  set({ open: like.open, can: like.can, ...(next.startsWith("back:") ? { name: like.name, about: like.about } : {}) });
                }}
              />
            </div>
          </>
        }
      >
        <Rights value={draft} onChange={set} />
      </Split>
      {ask}
    </Drawer>
  );
}

/* ───────────── People ───────────── */
/** One role to pick, each with its building, so the difference shows before it is chosen. */
function RoleChoice({ value, onChange }: { value: Role; onChange: (id: Role) => void }) {
  const { roles } = useRoles();
  const name = useId();
  return (
    <fieldset className="role-choice">
      <legend className="field-title">Role</legend>
      {roles.map((one) => (
        <label key={one.id} className={`choice ${one.id === value ? "is-on" : ""}`}>
          <input type="radio" name={name} checked={one.id === value} onChange={() => onChange(one.id)} />
          <House one={one} size="is-small" />
          <span>
            <strong>{one.name}</strong>
            <small>{one.about}</small>
          </span>
        </label>
      ))}
      {value === SUPER && (
        <p className="inline-note tone-warning">
          <Icon name="alert" size={16} />
          A super admin can open everything and change what everyone else can do.
        </p>
      )}
    </fieldset>
  );
}
function EndDate({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  return (
    <Input label="Access ends" hint={value ? `${fullDay(fromInput(value))} ${value < inputDay(0) ? "was" : "is"} their last day.` : "Optional. For seasonal staff and people who are leaving."}>
      {(id) => <input id={id} type="date" min={inputDay(0)} value={value} onChange={(event) => onChange(event.target.value)} />}
    </Input>
  );
}

function PersonPanel({ id, onClose }: { id: string; onClose: () => void }) {
  const { people } = useRoles();
  const { showToast } = useHq();
  const { by, done } = useChange();
  const one = people.find((other) => other.id === id);
  const [draft, setDraft] = useState<{ role?: Role; until?: string }>({});
  const [removing, setRemoving] = useState(false);
  const role = draft.role ?? one?.role ?? "";
  const until = draft.until ?? one?.until ?? "";
  const dirty = !!one && (role !== one.role || until !== one.until);
  const { guard, ask } = useGuard(dirty);
  if (!one) return <Gone what="person" onClose={onClose} />;
  const now = standing(one);
  const first = one.name.split(" ")[0];
  const save = (patch: Partial<Person>, what: string, message: string) => done(access.savePerson(by, id, patch, what), message);
  const old = roleBy(one.role);
  const next = roleBy(role);
  return (
    <Drawer
      title={one.name}
      lead={<Avatar name={one.name} size={36} />}
      status={<StandingChip one={one} />}
      sub={roleName(one.role)}
      wide
      onClose={() => guard(onClose)}
      footer={
        dirty && (
          <div className="foot-actions">
            <Button variant="secondary" onClick={() => setDraft({})}>
              Discard
            </Button>
            <Button
              onClick={() => {
                const what = [
                  role !== one.role && `Moved ${one.name} from ${roleName(one.role)} to ${roleName(role)}`,
                  until !== one.until && (until ? `${role !== one.role ? "set" : "Set"} access for ${one.name} to end on ${fullDay(fromInput(until))}` : `${role !== one.role ? "removed" : "Removed"} the end date for ${one.name}`),
                ];
                save({ role, until }, what.filter(Boolean).join(" and "), role !== one.role ? `${one.name} is now ${roleName(role)}` : `${one.name} saved`);
                setDraft({});
              }}
            >
              Save changes
            </Button>
          </div>
        )
      }
    >
      <Facts
        rows={[
          ["Work email", one.email],
          ["WhatsApp", one.phone || "Not given"],
          [one.status === "Invited" ? "Invited on" : "With us since", fullDay(fromInput(one.since))],
          ["Last seen", one.seen],
          ["2-step sign-in", one.twoStep ? "On" : one.status === "Invited" ? "They turn it on when they join" : <span className="tone-warning">Off</span>],
          ...(one.until ? ([["Access ends", fullDay(fromInput(one.until))]] as [string, ReactNode][]) : []),
        ]}
      />
      {id === by.id ? (
        <p className="inline-note tone-info">
          <Icon name="lock" size={16} />
          This is you. Only another super admin can change your role or remove you, so you can’t lock yourself out by mistake.
        </p>
      ) : (
        <>
          <RoleChoice value={role} onChange={(role) => setDraft({ ...draft, role })} />
          {old && next && role !== one.role && (
            <section className="role-effect" aria-live="polite">
              <h3 className="field-title">What changes for {first}</h3>
              <Gains {...difference(old, next)} />
            </section>
          )}
          <EndDate value={until} onChange={(until) => setDraft({ ...draft, until })} />
          <section className="panel-section">
            <h3>Account</h3>
            <div className="card-actions">
              {now === "Invited" && (
                <Button variant="secondary" onClick={() => showToast({ message: `Invite sent again to ${one.email}` })}>
                  <Icon name="mail" size={16} />
                  Send the invite again
                </Button>
              )}
              {now === "Active" && (
                <Button
                  variant="secondary"
                  onClick={() =>
                    one.twoStep
                      ? save({ twoStep: false }, `Reset 2-step sign-in for ${one.name}`, `${first} sets up 2-step sign-in again next time`)
                      : showToast({ message: `Asked ${one.name} to turn on 2-step sign-in` })
                  }
                >
                  <Icon name="lock" size={16} />
                  {one.twoStep ? "Reset 2-step sign-in" : "Ask to turn on 2-step"}
                </Button>
              )}
              {now === "Active" && (
                <Button variant="secondary" onClick={() => save({ status: "Suspended" }, `Suspended ${one.name}`, `${one.name} can’t sign in any more`)}>
                  Suspend
                </Button>
              )}
              {(now === "Suspended" || now === "Ended") && (
                <Button variant="secondary" onClick={() => (setDraft({}), save({ status: "Active", until: "" }, `Gave ${one.name} access again`, `${one.name} can sign in again`))}>
                  <Icon name="key" size={16} />
                  Give access again
                </Button>
              )}
              <Button variant="danger" onClick={() => setRemoving(true)}>
                <Icon name="trash" size={16} />
                {now === "Invited" ? "Cancel the invite" : "Remove from the team"}
              </Button>
            </div>
          </section>
        </>
      )}
      {removing && (
        <Confirm
          title={now === "Invited" ? `Cancel the invite for ${one.name}?` : `Remove ${one.name}?`}
          action={now === "Invited" ? "Cancel the invite" : "Remove"}
          danger
          onClose={() => setRemoving(false)}
          onConfirm={() => {
            setRemoving(false);
            done(access.removePerson(by, id), now === "Invited" ? `Invite for ${one.name} cancelled` : `${one.name} removed`);
            onClose();
          }}
        >
          <p>
            {now === "Invited"
              ? "The link in their email stops working."
              : `${first} is signed out everywhere at once. What they did stays in the history under their name.`}
          </p>
        </Confirm>
      )}
      {ask}
    </Drawer>
  );
}

function Invite({ onClose }: { onClose: () => void }) {
  const { people } = useRoles();
  const { by, done } = useChange();
  const [form, setForm] = useState(() => {
    const asked = new URLSearchParams(window.location.search).get("role") ?? "";
    return { first: "", last: "", email: "", phone: "", role: roleBy(asked) ? asked : "", until: "" };
  });
  const set = (patch: Partial<typeof form>) => setForm({ ...form, ...patch });
  const name = `${form.first.trim()} ${form.last.trim()}`.trim();
  const known = people.find((one) => one.email.toLowerCase() === form.email.trim().toLowerCase());
  const valid = !!form.role && !!form.first.trim() && /^\S+@\S+\.\S+$/.test(form.email.trim()) && !known;
  return (
    <FormPanel
      title="Invite teammate"
      sub="They get an email to set a password and turn on 2-step sign-in."
      submit="Send invite"
      wide
      disabled={!valid}
      onClose={onClose}
      onSubmit={() => {
        done(access.invite(by, { name, email: form.email.trim(), phone: form.phone.trim(), role: form.role, until: form.until }), `Invite sent to ${name}`);
        navigate("/hq/roles?tab=people");
      }}
    >
      <div className="invite-who">
        <span className="photo-circle" aria-hidden="true">
          {name ? <Avatar name={name} size={64} /> : <Icon name="users" size={24} />}
        </span>
        <div className="form-grid">
          <Input label="First name">
            {(id) => <input id={id} autoComplete="off" placeholder="e.g. Jane" value={form.first} onChange={(event) => set({ first: event.target.value })} />}
          </Input>
          <Input label="Last name">
            {(id) => <input id={id} autoComplete="off" placeholder="e.g. Smith" value={form.last} onChange={(event) => set({ last: event.target.value })} />}
          </Input>
        </div>
      </div>
      <Input
        label="Work email"
        hint={known ? <span className="tone-error">{known.name} already uses this email.</span> : undefined}
      >
        {(id) => (
          <input
            id={id}
            type="email"
            autoComplete="off"
            placeholder="name@thenest.ae"
            aria-invalid={!!known || undefined}
            value={form.email}
            onChange={(event) => set({ email: event.target.value })}
          />
        )}
      </Input>
      <Input label="WhatsApp" hint="Optional. For urgent alerts.">
        {(id) => <input id={id} type="tel" autoComplete="off" placeholder="+971 50 000 0000" value={form.phone} onChange={(event) => set({ phone: event.target.value })} />}
      </Input>
      <RoleChoice value={form.role} onChange={(role) => set({ role })} />
      <EndDate value={form.until} onChange={(until) => set({ until })} />
    </FormPanel>
  );
}

/** A super admin can look at Nest HQ the way any role sees it. A line at the top leads back. */
function ViewAs({ onClose }: { onClose: () => void }) {
  const { roles } = useRoles();
  const { setRole } = useHq();
  return (
    <Drawer title="View as another role" icon="eye" sub="See what they see. You can come back at any time." onClose={onClose}>
      <ul className="view-as-list">
        {roles
          .filter(({ id }) => id !== SUPER)
          .map((one) => (
            <li key={one.id}>
              <button
                type="button"
                className="choice"
                onClick={() => {
                  setRole(one.id);
                  navigate("/hq");
                }}
              >
                <House one={one} size="is-small" />
                <span>
                  <strong>{one.name}</strong>
                  <small>{peopleIn(one.id).length ? `As ${personFor(one.id)?.name} sees it` : "Nobody has this role yet"}</small>
                </span>
                <Icon name="right" size={16} />
              </button>
            </li>
          ))}
        <li>
          <button type="button" className="choice" onClick={() => navigate("/owner?as=o2")}>
            <span className="house is-small is-door" aria-hidden="true">
              <Icon name="home" size={18} />
            </span>
            <span>
              <strong>An owner</strong>
              <small>The owner portal, as Omar Haddad sees it</small>
            </span>
            <Icon name="right" size={16} />
          </button>
        </li>
      </ul>
    </Drawer>
  );
}
