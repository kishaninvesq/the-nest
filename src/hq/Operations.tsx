import { useState } from "react";
import { Dialog } from "../controls";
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
import { useHq } from "./store";
import { Card, Chip, Choose, DataTable, Drawer, Facts, Input, Tabs } from "./ui";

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

export function TaskChecklist({ task, large = false }: { task: Task; large?: boolean }) {
  const { updateTask, showToast } = useHq();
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
              onChange={(event) => set(index, { done: event.target.checked })}
            />
            {item.label}
          </label>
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
        </li>
      ))}
    </ul>
  );
}

function TaskDrawer({ task, onClose }: { task: Task; onClose: () => void }) {
  const { updateTask, approveExpense, showToast, role, record } = useHq();
  const [approved, setApproved] = useState(false);
  const closed = task.status === "Done" || task.status === "Ready";
  return (
    <Drawer
      title={task.title}
      status={<TaskChip task={task} />}
      onClose={onClose}
      footer={
        <>
          {!closed && (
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
          {!!task.cost && closed && (role === "admin" || role === "finance") && (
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
              {approved ? "Cost approved" : `Approve ${aed(task.cost)}`}
            </Button>
          )}
        </>
      }
    >
      <Facts
        rows={[
          ["Unit", `${unitById(task.unit).code}, ${unitById(task.unit).building}`],
          ["Type", task.type],
          ["When", task.window],
          ...(task.cost ? [["Cost", aed(task.cost)] as [string, string]] : []),
        ]}
      />
      <Choose
        label="Assigned to"
        value={task.who}
        options={cleaners}
        onChange={(who) => updateTask(task.id, { who })}
      />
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
  const { addTask, showToast, tasks } = useHq();
  const [type, setType] = useState<Task["type"]>("Maintenance");
  const [unit, setUnit] = useState(units[0].id);
  const [title, setTitle] = useState("");
  const [who, setWho] = useState(cleaners[0]);
  const [note, setNote] = useState("");
  return (
    <Dialog title="New task" onClose={onClose}>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          addTask({
            id: `T-${400 + tasks.length}`,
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
          showToast({ message: `Task given to ${who}` });
          onClose();
        }}
      >
        <div className="form-grid">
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
                value={title}
                onChange={(event) => setTitle(event.target.value)}
              />
            )}
          </Input>
          <Choose label="Assign to" value={who} options={cleaners} onChange={setWho} />
        </div>
        <Input label="Note">
          {(id) => (
            <textarea id={id} value={note} onChange={(event) => setNote(event.target.value)} />
          )}
        </Input>
        <div className="dialog-actions">
          <Button type="submit" variant="dark">
            Add task
          </Button>
        </div>
      </form>
    </Dialog>
  );
}

export function Operations() {
  const { tasks, updateTask, bookings, stock } = useHq();
  const [tab, setTab] = useState<(typeof tabs)[number]>("Turnovers today");
  const [open, setOpen] = useState("");
  const [adding, setAdding] = useState(() =>
    new URLSearchParams(window.location.search).has("new"),
  );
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
      cell: (one: Task) => <TaskChip task={one} />,
      sort: (one: Task) => one.status,
    },
  ];
  return (
    <div className="hq-stack">
      <div className="toolbar">
        <Tabs
          label="Operations"
          tabs={tabs}
          value={tab}
          onChange={setTab}
          counts={{
            "Turnovers today": turnovers.filter(({ status }) => status !== "Ready").length,
            Maintenance: tasks.filter((one) => one.type === "Maintenance" && one.status !== "Done")
              .length,
          }}
        />
        <Button onClick={() => setAdding(true)}>
          <Icon name="plus" size={16} />
          Add task
        </Button>
      </div>
      {tab === "Turnovers today" && (
        <ul className="turnovers">
          {turnovers.map((task) => {
            const stays = bookings.filter(
              (one) => one.unit === task.unit && one.state === "active" && isSale(one),
            );
            const leaving = stays.find((one) => endOf(one) === 0);
            const coming = stays
              .filter((one) => one.start >= 0)
              .sort((a, b) => a.start - b.start)[0];
            const issue = flagged(task.unit);
            return (
              <li key={task.id} className="card">
                <div>
                  <strong>{unitById(task.unit).code}</strong>
                  <small>{unitById(task.unit).building}</small>
                </div>
                <p>
                  <span>Out</span> {leaving ? `11:00, ${leaving.guest}` : "Empty already"}
                </p>
                <p>
                  <span>In</span>{" "}
                  {coming
                    ? coming.start === 0
                      ? `${coming.arrival}, ${coming.guest}`
                      : `${coming.start === 1 ? "Tomorrow" : `In ${coming.start} days`}, ${coming.guest}`
                    : "No one booked"}
                </p>
                <p>
                  <span>Clean</span> {task.window}, {task.who}
                </p>
                <Choose
                  hidden
                  label={`Status of ${unitById(task.unit).code}`}
                  value={task.status as Cleaning}
                  options={cleaningStates}
                  onChange={(status) => updateTask(task.id, { status })}
                />
                <TaskChip task={task} />
                {issue && (
                  <Chip tone="error" icon="wrench">
                    {issue.title}
                  </Chip>
                )}
                <Button variant="secondary" onClick={() => setOpen(task.id)}>
                  Checklist {task.items.filter(({ done }) => done).length}/{task.items.length}
                </Button>
              </li>
            );
          })}
        </ul>
      )}
      {(tab === "All tasks" || tab === "Maintenance") && (
        <DataTable<Task>
          key={tab}
          caption={tab}
          rows={tab === "Maintenance" ? tasks.filter(({ type }) => type === "Maintenance") : tasks}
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
      {adding && <NewTask onClose={() => setAdding(false)} />}
    </div>
  );
}
