import { useState } from "react";
import { Button, Icon } from "../nest";
import {
  aed,
  cleaners,
  cleaningStates,
  endOf,
  isSale,
  unitById,
  units,
  type Cleaning,
  type Task,
} from "./data";
import { useQuery } from "../router";
import { useHq } from "./store";
import {
  Avatar,
  Card,
  Chip,
  Choose,
  DataTable,
  Drawer,
  Empty,
  Facts,
  FormPanel,
  Input,
  PageActions,
  Ring,
  StatusPill,
  Tabs,
  UnitThumb,
  type PillOption,
} from "./ui";

export const taskTone = (status: Task["status"]) =>
  status === "Ready" || status === "Inspected" || status === "Done"
    ? "success"
    : status === "Dirty" || status === "To do"
      ? "warning"
      : "info";
export const TaskChip = ({ task }: { task: Task }) => (
  <Chip tone={taskTone(task.status)} icon={taskTone(task.status) === "success" ? "check" : "clock"}>
    {task.status}
  </Chip>
);
const tabs = ["Turnovers today", "All tasks", "Maintenance", "Supplies"] as const;

/** One pill for a turnover. Each state says what it means, so nobody has to guess. */
const cleaningPills: PillOption<Cleaning>[] = [
  { value: "Dirty", label: "Dirty", tone: "warning", icon: "alert", hint: "Guest has left. Not started." },
  { value: "In progress", label: "In progress", tone: "info", icon: "broom", hint: "The cleaner is in the studio." },
  { value: "Cleaned", label: "Cleaned", tone: "info", icon: "check", hint: "Done. Waiting for an inspection." },
  { value: "Inspected", label: "Inspected", tone: "success", icon: "eye", hint: "Checked by a supervisor." },
  { value: "Ready", label: "Ready", tone: "success", icon: "key", hint: "Ready for the next guest." },
];
type Upkeep = "To do" | "In progress" | "Waiting parts" | "Done";
const maintenanceStages: PillOption<Upkeep>[] = [
  { value: "To do", label: "Open", tone: "warning", icon: "alert", hint: "Reported, nobody on it yet." },
  { value: "In progress", label: "In progress", tone: "info", icon: "wrench", hint: "Someone is working on it." },
  { value: "Waiting parts", label: "Waiting parts", tone: "neutral", icon: "clock", hint: "Paused until a part arrives." },
  { value: "Done", label: "Done", tone: "success", icon: "check", hint: "Fixed. Cost can go to the owner." },
];
const maintenanceStage = (status: Task["status"]): Upkeep =>
  status === "Done" || status === "Waiting parts" || status === "In progress" ? status : "To do";
const hours = (time: string) => {
  const [h, m] = time.split(":").map(Number);
  return h + (m || 0) / 60;
};
const span = (length: number) => {
  const h = Math.floor(length);
  const m = Math.round((length - h) * 60);
  return m ? `${h} h ${m} m` : `${h} h`;
};

/** Checkout to check-in on one line, 09:00 to 21:00, with the clean placed on it. */
function TimeBar({
  from,
  to,
  out,
  in: arrival,
  tone,
}: {
  from: number;
  to: number;
  out?: { at: number; who: string };
  in?: { at: number; who: string };
  tone: "done" | "tight" | "open";
}) {
  const at = (hour: number) => `${((Math.min(21, Math.max(9, hour)) - 9) / 12) * 100}%`;
  const clock = new Date();
  const now = clock.getHours() + clock.getMinutes() / 60;
  return (
    <div className="time-bar" aria-hidden="true">
      <span className={`time-clean is-${tone}`} style={{ left: at(from), width: `calc(${at(to)} - ${at(from)})` }} />
      {out && <i className="time-out" style={{ left: at(out.at) }} />}
      {arrival && <i className="time-in" style={{ left: at(arrival.at) }} />}
      {now > 9 && now < 21 && <i className="time-now" style={{ left: at(now) }} />}
      <small style={{ left: 0 }}>09:00</small>
      <small style={{ left: "50%" }}>15:00</small>
      <small style={{ left: "100%" }}>21:00</small>
    </div>
  );
}

export function TaskChecklist({ task, large = false }: { task: Task; large?: boolean }) {
  const { updateTask, showToast, may } = useHq();
  const works = may("operations.update");
  const set = (index: number, patch: Partial<Task["items"][number]>) => {
    const items = task.items.map((one, i) => (i === index ? { ...one, ...patch } : one));
    const done = items.filter((one) => one.done).length;
    updateTask(task.id, {
      items,
      ...(task.type === "Cleaning" && task.status !== "Inspected" && task.status !== "Ready"
        ? { status: done === items.length ? "Cleaned" : done ? "In progress" : "Dirty" }
        : {}),
    });
  };
  return (
    <ul className={`checklist ${large ? "is-large" : ""}`}>
      {task.items.map((item, index) => (
        <li key={item.label}>
          <label>
            <input
              type="checkbox"
              checked={item.done}
              disabled={!works}
              onChange={(event) => set(index, { done: event.target.checked })}
            />
            {item.label}
          </label>
          {works && (
            <label className="photo-button">
              <input
                type="file"
                accept="image/*"
                capture="environment"
                className="sr-only"
                onChange={(event) => {
                  if (!event.target.files?.length) return;
                  set(index, { photo: true });
                  showToast({ message: "Photo added" });
                }}
              />
              <Icon name={item.photo ? "check" : "camera"} size={18} />
              <span className={large ? "" : "sr-only"}>
                {item.photo ? "Photo added" : "Add photo"}
              </span>
              <span className="sr-only"> for {item.label}</span>
            </label>
          )}
        </li>
      ))}
    </ul>
  );
}

function TaskDrawer({ task, onClose }: { task: Task; onClose: () => void }) {
  const { updateTask, removeTask, deleted, approveExpense, showToast, may, record } = useHq();
  const [approved, setApproved] = useState(false);
  const closed = task.status === "Done" || task.status === "Ready";
  const finishes = !closed && may("operations.update");
  const approves = !!task.cost && closed && may("operations.costs");
  const deletes = may("operations.delete");
  return (
    <Drawer
      title={task.title}
      status={<TaskChip task={task} />}
      onClose={onClose}
      footer={
        (finishes || approves || deletes) && (
        <>
          {deletes && (
            <Button
              variant="danger"
              onClick={() => {
                onClose();
                deleted(`the task “${task.title}”`, removeTask(task.id));
              }}
            >
              <Icon name="trash" size={16} />
              Delete
            </Button>
          )}
          <div className="foot-actions">
          {finishes && (
            <Button
              variant="dark"
              onClick={() => {
                updateTask(task.id, { status: task.type === "Cleaning" ? "Ready" : "Done" });
                showToast({
                  message: `${unitById(task.unit).code}: ${task.type === "Cleaning" ? "ready for the next guest" : "task done"}`,
                });
              }}
            >
              {task.type === "Cleaning" ? "Mark ready" : "Mark done"}
            </Button>
          )}
          {approves && (
            <Button
              variant="secondary"
              disabled={approved}
              onClick={() => {
                approveExpense(task);
                record(
                  `Approved ${aed(task.cost!)} for ${task.title}, ${unitById(task.unit).code}`,
                );
                showToast({ message: "Added to the owner’s next statement" });
                setApproved(true);
              }}
            >
              {approved ? "Cost approved" : `Approve ${aed(task.cost!)}`}
            </Button>
          )}
          </div>
        </>
        )
      }
    >
      <Facts
        rows={[
          ["Unit", `${unitById(task.unit).code}, ${unitById(task.unit).building}`],
          ["Type", task.type],
          ["When", task.window],
          ...(task.cost ? [["Cost", aed(task.cost)] as [string, string]] : []),
          ...(may("operations.assign") ? [] : [["Assigned to", task.who] as [string, string]]),
        ]}
      />
      {may("operations.assign") && (
        <Choose
          label="Assigned to"
          value={task.who}
          options={[...new Set([task.who, ...cleaners])]}
          onChange={(who) => updateTask(task.id, { who })}
        />
      )}
      {task.note && (
        <p className="inline-note">
          <Icon name="info" size={16} />
          {task.note}
        </p>
      )}
      <h3>Checklist</h3>
      <TaskChecklist task={task} />
    </Drawer>
  );
}

export function NewTask({ onClose }: { onClose: () => void }) {
  const { addTask, showToast, tasks, may } = useHq();
  const assigns = may("operations.assign");
  const [type, setType] = useState<Task["type"]>("Maintenance");
  const [unit, setUnit] = useState(units[0].id);
  const [title, setTitle] = useState("");
  const [who, setWho] = useState(assigns ? cleaners[0] : "Unassigned");
  const [note, setNote] = useState("");
  const add = () => {
    addTask({
      // One up from the last, so a number is never used twice.
      id: `T-${Math.max(399, ...tasks.map(({ id }) => Number(id.slice(2)) || 0)) + 1}`,
      type,
      unit,
      title: title.trim(),
      who,
      note,
      window: "Any time",
      status: type === "Cleaning" ? "Dirty" : "To do",
      due: 0,
      items: [{ label: title.trim(), done: false }],
    });
    showToast({ message: assigns ? `Task given to ${who}` : "Task added. Someone will be assigned." });
    onClose();
  };
  return (
    <FormPanel title="New task" submit="Add task" disabled={!title.trim()} onSubmit={add} onClose={onClose}>
      <Choose
        label="Type"
        value={type}
        options={["Cleaning", "Inspection", "Maintenance", "Restock"] as const}
        onChange={setType}
      />
      <Choose
        label="Unit"
        value={unit}
        options={units.map(({ id, code }) => ({ value: id, label: code }))}
        onChange={setUnit}
      />
      <Input label="What needs doing?">
        {(id) => (
          <input
            id={id}
            required
            placeholder="e.g. Replace the shower seal"
            value={title}
            onChange={(event) => setTitle(event.target.value)}
          />
        )}
      </Input>
      {assigns && <Choose label="Assign to" value={who} options={cleaners} onChange={setWho} />}
      <Input label="Note" hint="Optional. The cleaner sees it on their phone.">
        {(id) => <textarea id={id} value={note} onChange={(event) => setNote(event.target.value)} />}
      </Input>
    </FormPanel>
  );
}

export function Operations() {
  const { tasks, updateTask, bookings, stock, may } = useHq();
  const [tab, setTab] = useState<(typeof tabs)[number]>("Turnovers today");
  // A task has its own address, so the dashboard can open one.
  const [open, setOpen] = useQuery("task");
  /** Without the permission, a status is a label and not a menu. */
  const update = (id: string) =>
    may("operations.update") ? (status: Task["status"]) => updateTask(id, { status }) : undefined;
  // The create menu opens the form with ?new=1.
  const [adding, setAdding] = useQuery("new");
  const turnovers = tasks.filter(({ type, due }) => type === "Cleaning" && due === 0);
  const current = tasks.find(({ id }) => id === open);
  const flagged = (unit: string) =>
    tasks.find((one) => one.unit === unit && one.type === "Maintenance" && one.status !== "Done");
  const taskColumns = [
    {
      key: "title",
      label: "Task",
      cell: (one: Task) => (
        <span>
          <strong>{one.title}</strong>
          <small>{one.type}</small>
        </span>
      ),
      sort: (one: Task) => one.title,
    },
    {
      key: "unit",
      label: "Unit",
      cell: (one: Task) => unitById(one.unit).code,
      sort: (one: Task) => one.unit,
    },
    { key: "window", label: "When", cell: (one: Task) => one.window },
    {
      key: "who",
      label: "Assigned to",
      cell: (one: Task) => one.who,
      sort: (one: Task) => one.who,
    },
    {
      key: "cost",
      label: "Cost",
      end: true,
      cell: (one: Task) => (one.cost ? aed(one.cost) : "None"),
      sort: (one: Task) => one.cost ?? 0,
    },
    {
      key: "status",
      label: "Status",
      cell: (one: Task) =>
        one.type === "Cleaning" ? (
          <StatusPill
            label={`Status of ${one.title}, ${unitById(one.unit).code}`}
            value={one.status as Cleaning}
            options={cleaningPills}
            onChange={update(one.id)}
          />
        ) : (
          <StatusPill
            label={`Status of ${one.title}`}
            value={maintenanceStage(one.status)}
            options={maintenanceStages}
            onChange={update(one.id)}
          />
        ),
      sort: (one: Task) => one.status,
    },
  ];
  return (
    <div className="hq-stack">
      {may("operations.add") && (
        <PageActions>
          <Button onClick={() => setAdding("1")}>
            <Icon name="plus" size={16} />
            Add task
          </Button>
        </PageActions>
      )}
      <Tabs
        label="Operations"
        tabs={tabs}
        value={tab}
        onChange={setTab}
        counts={{
          "Turnovers today": turnovers.length,
          Maintenance: tasks.filter((one) => one.type === "Maintenance" && one.status !== "Done")
            .length,
        }}
      />
      {tab === "Turnovers today" &&
        (turnovers.length ? (
          <ul className="turnovers-2026">
            {turnovers.map((task) => {
              const unit = unitById(task.unit);
              const stays = bookings.filter(
                (one) => one.unit === task.unit && one.state === "active" && isSale(one),
              );
              const leaving = stays.find((one) => endOf(one) === 0);
              const coming = stays
                .filter((one) => one.start >= 0)
                .sort((a, b) => a.start - b.start)[0];
              const issue = flagged(task.unit);
              const done = task.items.filter(({ done }) => done).length;
              const [from, to] = task.window.split("–").map(hours);
              const arrives = coming?.start === 0 ? hours(coming.arrival) : undefined;
              const finished = task.status === "Ready" || task.status === "Inspected";
              const tight = !finished && arrives !== undefined && arrives - to < 1.5;
              return (
                <li key={task.id} className="card">
                  <div className="turnover-unit">
                    <UnitThumb unit={unit} />
                    <span className="cell-two">
                      <span>{unit.code}</span>
                      <span>{unit.building}</span>
                    </span>
                  </div>
                  <div className="turnover-time">
                    <TimeBar
                      from={from}
                      to={to}
                      out={leaving ? { at: 11, who: leaving.guest } : undefined}
                      in={arrives !== undefined ? { at: arrives, who: coming!.guest } : undefined}
                      tone={finished ? "done" : tight ? "tight" : "open"}
                    />
                    <p>
                      <span>{leaving ? `Out 11:00 · ${leaving.guest}` : "Empty already"}</span>
                      <span>
                        {coming
                          ? coming.start === 0
                            ? `In ${coming.arrival} · ${coming.guest}`
                            : `Next: ${coming.start === 1 ? "tomorrow" : `in ${coming.start} days`}, ${coming.guest}`
                          : "No one booked"}
                      </span>
                    </p>
                  </div>
                  <div className="turnover-flags">
                    <Chip tone={tight ? "warning" : "neutral"} icon="clock">
                      {span(to - from)} window
                    </Chip>
                    {issue && (
                      <Chip tone="error" icon="wrench">
                        {issue.title}
                      </Chip>
                    )}
                  </div>
                  <span className="turnover-who">
                    <Avatar name={task.who} size={28} />
                    {task.who}
                  </span>
                  <StatusPill
                    label={`Cleaning status of ${unit.code}`}
                    value={task.status as Cleaning}
                    options={cleaningPills}
                    onChange={update(task.id)}
                  />
                  <button
                    type="button"
                    className="ring-button"
                    onClick={() => setOpen(task.id)}
                    aria-label={`Checklist for ${unit.code}: ${done} of ${task.items.length} done. Open`}
                  >
                    <Ring value={done / task.items.length} size={40} tone={done === task.items.length ? "success" : "gold"}>
                      {done}/{task.items.length}
                    </Ring>
                  </button>
                </li>
              );
            })}
          </ul>
        ) : (
          <Empty title="No turnovers today. Enjoy the quiet." />
        ))}
      {tab === "Maintenance" && (
        <div className="board maint-board">
          {maintenanceStages.map(({ value, label }) => {
            const list = tasks.filter(
              (one) => one.type === "Maintenance" && maintenanceStage(one.status) === value,
            );
            return (
              <section key={value} aria-label={`${label}, ${list.length}`}>
                <header>
                  <h2>{label}</h2>
                  <span className="count">{list.length}</span>
                </header>
                {list.length ? (
                  <ul>
                    {list.map((one) => (
                      <li key={one.id} className="board-card">
                        <button type="button" className="board-open" onClick={() => setOpen(one.id)}>
                          <strong>{one.title}</strong>
                          <small>{unitById(one.unit).code} · {one.window}</small>
                        </button>
                        <p className="chips">
                          {one.priority === "High" && (
                            <Chip tone="error" icon="alert">
                              High priority
                            </Chip>
                          )}
                          {one.cost ? (
                            <Chip tone="neutral" icon="wallet">
                              {aed(one.cost)}
                            </Chip>
                          ) : null}
                        </p>
                        <footer>
                          <span className="turnover-who">
                            <Avatar name={one.who} size={24} />
                            {one.who}
                          </span>
                          <StatusPill
                            label={`Status of ${one.title}`}
                            value={maintenanceStage(one.status)}
                            options={maintenanceStages}
                            onChange={update(one.id)}
                          />
                        </footer>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="board-empty">Nothing here.</p>
                )}
              </section>
            );
          })}
        </div>
      )}
      {tab === "All tasks" && (
        <DataTable<Task>
          key={tab}
          caption={tab}
          rows={tasks}
          id={(one) => one.id}
          onOpen={(one) => setOpen(one.id)}
          openLabel={(one) => `${one.title}, ${unitById(one.unit).code}`}
          columns={taskColumns}
        />
      )}
      {tab === "Supplies" && (
        <Card title="Linen and supplies">
          <table className="hq-table is-small">
            <thead>
              <tr>
                <th scope="col">Item</th>
                <th scope="col" className="end">
                  In stock
                </th>
                <th scope="col" className="end">
                  Needed this week
                </th>
                <th scope="col">Status</th>
              </tr>
            </thead>
            <tbody>
              {stock.map(({ item, have, need }) => (
                <tr key={item}>
                  <th scope="row">{item}</th>
                  <td className="end">{have}</td>
                  <td className="end">{need}</td>
                  <td>
                    {have < need ? (
                      <Chip tone="warning" icon="alert">
                        Order {need - have}
                      </Chip>
                    ) : (
                      <Chip tone="success" icon="check">
                        Enough
                      </Chip>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}
      {current && <TaskDrawer task={current} onClose={() => setOpen("")} />}
      {adding && may("operations.add") && <NewTask onClose={() => setAdding("")} />}
    </div>
  );
}
