import { useState } from "react";
import { Menu } from "../controls";
import { categories, guestHelp } from "../content";
import { savePdf } from "../downloads";
import { Button, Icon, Photo, studios, type IconName } from "../nest";
import { navigate, useQuery } from "../router";
import {
  aed,
  channels,
  day,
  fullDay,
  leadStages,
  monthStart,
  percent,
  performance,
  plural,
  unitById,
  units,
  type Lead,
  type Review,
} from "./data";
import { useHq, type Article } from "./store";
import {
  Avatar,
  Card,
  ChannelBadge,
  Chip,
  PageActions,
  Choose,
  DataTable,
  Empty,
  Facts,
  Input,
  Drawer,
  FormPanel,
  LookOnly,
  Split,
  StatusPill,
  Switch,
  Tabs,
  useRoomy,
  type Tone,
} from "./ui";

/* Owner leads */
/** A rough monthly income range by unit type, until the estimate builder is used. */
const estimate: Record<string, [number, number]> = {
  Studio: [6, 8],
  "1 BR": [8, 11],
  "2 BR": [11, 15],
  "3 BR+": [15, 20],
};
const stageHints: Record<Lead["stage"], string> = {
  New: "Came in, nobody has replied yet.",
  Contacted: "First call or message done.",
  "Estimate sent": "Income estimate is with the owner.",
  Viewing: "Visit to the unit is booked or done.",
  "Contract sent": "Waiting for the signed contract.",
  Onboarded: "Signed. The unit is being set up.",
  Lost: "Not going ahead. Keep the reason in notes.",
};
const stagePills = leadStages.map((stage) => ({
  value: stage,
  label: stage,
  hint: stageHints[stage],
  tone: (stage === "Onboarded" ? "success" : stage === "Lost" ? "error" : stage === "New" ? "gold" : "info") as Tone,
  icon: (stage === "Onboarded" ? "check" : stage === "Lost" ? "close" : stage === "New" ? "sparkle" : "arrow") as IconName,
}));
const sourceIcon: Record<Lead["source"], IconName> = {
  "Website form": "globe",
  WhatsApp: "whatsapp",
  Referral: "users",
};
/** The stages a lead can move to. The last one makes them an owner, which is its own permission. */
function useStages(lead: Lead) {
  const { may, updateLead } = useHq();
  return {
    options: stagePills.filter(({ value }) => value !== "Onboarded" || value === lead.stage || may("leads.convert")),
    onChange: may("leads.edit") ? (stage: Lead["stage"]) => updateLead(lead.id, { stage, days: 0 }) : undefined,
  };
}
function LeadCard({ lead }: { lead: Lead }) {
  const stages = useStages(lead);
  const [low, high] = estimate[lead.unit] ?? [6, 8];
  const stale = lead.days > 7 && lead.stage !== "Onboarded" && lead.stage !== "Lost";
  return (
    <li
      className="board-card lead-card-2026"
      draggable={!!stages.onChange}
      onDragStart={(event) => event.dataTransfer.setData("text/plain", lead.id)}
    >
      <button type="button" className="board-open" onClick={() => navigate(`/hq/leads/${lead.id}`)}>
        <strong>{lead.name}</strong>
        <small>
          {lead.area} · {lead.unit}
        </small>
      </button>
      <p className="chips">
        <Chip tone="neutral" icon={sourceIcon[lead.source]}>
          {lead.source}
        </Chip>
        <Chip tone={stale ? "warning" : "neutral"} icon="clock">
          {lead.days ? `${plural(lead.days, "day")} in stage` : "New today"}
        </Chip>
      </p>
      <p className="lead-value">
        Est. AED {low}–{high}k<small>/mo</small>
      </p>
      <footer>
        <span className="turnover-who">
          <Avatar name={lead.who} size={24} />
          <span className="sr-only">Assigned to </span>
          {lead.who}
        </span>
        <StatusPill label={`Stage of ${lead.name}`} value={lead.stage} {...stages} />
      </footer>
    </li>
  );
}

/** Where a lead is on the way to becoming an owner. Pressing a step moves it there. */
function LeadSteps({ lead }: { lead: Lead }) {
  const { options, onChange } = useStages(lead);
  // A lost lead has left this road. Its status says so.
  const road = leadStages.slice(0, 6);
  const at = road.indexOf(lead.stage);
  return (
    <ol className="lead-steps" aria-label={`Progress of ${lead.name}`}>
      {road.map((stage, index) => (
        <li key={stage} className={index < at ? "is-done" : index === at ? "is-now" : ""} aria-current={index === at ? "step" : undefined}>
          <button
            type="button"
            title={stageHints[stage]}
            disabled={!onChange || index === at || !options.some(({ value }) => value === stage)}
            onClick={() => onChange?.(stage)}
          >
            <span aria-hidden="true">{index < at ? <Icon name="check" size={13} /> : index + 1}</span>
            {stage}
          </button>
        </li>
      ))}
    </ol>
  );
}

function LeadDetail({ lead }: { lead: Lead }) {
  const { bookings, updateLead, removeLead, deleted, showToast, may } = useHq();
  const stages = useStages(lead);
  const roomy = useRoomy();
  const edits = may("leads.edit");
  const converts = may("leads.convert") && lead.stage !== "Onboarded";
  const [note, setNote] = useState("");
  const [rate, setRate] = useState("");
  const [low, setLow] = useState("");
  const [high, setHigh] = useState("");
  const ready =
    Number(rate) > 0 && Number(low) > 0 && Number(high) >= Number(low) && Number(high) <= 100;
  const income = (occupancy: string) =>
    Math.round((Number(rate) * 30 * Number(occupancy)) / 100 / 50) * 50;
  const money = (value: number) => `AED ${value.toLocaleString("en")}`;
  // Homes we already run, the ones in the same building first.
  const alike = units
    .filter(({ status }) => status === "Live")
    .map((unit) => ({
      unit,
      occupancy: Math.round(performance(bookings, monthStart(0), monthStart(-1), (one) => one.unit === unit.id, 1).occupancy * 100),
    }))
    .sort((a, b) => Number(b.unit.building === lead.area) - Number(a.unit.building === lead.area))
    .slice(0, 4);
  const convert = (
    <Button
      variant="secondary"
      onClick={() => {
        updateLead(lead.id, {
          stage: "Onboarded",
          days: 0,
          notes: ["Converted to an owner.", ...lead.notes],
        });
        showToast({ message: `${lead.name} is now an owner` });
      }}
    >
      Convert to owner
    </Button>
  );
  const homes = (
    <ul className="alike">
      {alike.map(({ unit, occupancy }) => (
        <li key={unit.id}>
          <Photo name={unit.img} position={unit.position} alt="" />
          <span className="cell-two">
            <span>{unit.code}</span>
            <span>{unit.building}</span>
          </span>
          <span className="cell-two">
            <span>{aed(unit.rate)}</span>
            <span>{occupancy}% booked</span>
          </span>
          <Button
            variant="secondary"
            title="Fills in this rate, and 10 points either side of its occupancy"
            onClick={() => {
              setRate(String(unit.rate));
              setLow(String(Math.max(5, occupancy - 10)));
              setHigh(String(Math.min(100, occupancy + 10)));
            }}
          >
            Use<span className="sr-only"> the figures of {unit.code}</span>
          </Button>
        </li>
      ))}
    </ul>
  );
  const activity = (
    <Card title="Activity">
      {edits && (
        <form
          className="decision"
          onSubmit={(event) => {
            event.preventDefault();
            if (!note.trim()) return;
            updateLead(lead.id, { notes: [note.trim(), ...lead.notes] });
            setNote("");
          }}
        >
          <Input label="Add a call, message or note">
            {(id) => (
              <input id={id} value={note} onChange={(event) => setNote(event.target.value)} />
            )}
          </Input>
          <Button type="submit" variant="dark">
            Add
          </Button>
        </form>
      )}
      <ol className="activity">
        {lead.notes.map((one, index) => (
          <li key={index}>{one}</li>
        ))}
      </ol>
    </Card>
  );
  const facts = (
    <Card title="From the form">
      <Facts
        rows={[
          ["Building or area", lead.area],
          ["Unit type", lead.unit],
          ["Came from", lead.source],
          ["Assigned to", lead.who],
          ["In this stage", lead.days ? plural(lead.days, "day") : "Since today"],
          ...(lead.next && lead.stage !== "Onboarded" && lead.stage !== "Lost"
            ? ([["Next step", `${lead.next.what}, ${lead.next.due < 0 ? "overdue" : lead.next.due ? fullDay(lead.next.due) : "today"}`]] as [string, string][])
            : []),
        ]}
      />
    </Card>
  );
  return (
    <Split
      side={
        <>
          <div className="detail-head">
            <Avatar name={lead.name} size={56} />
            <div>
              <h2>{lead.name}</h2>
              <p>
                {lead.area}, {lead.unit} · {lead.source}
              </p>
            </div>
            <StatusPill label={`Stage of ${lead.name}`} value={lead.stage} {...stages} />
            {may("leads.delete") && (
              <div className="detail-actions">
                <Menu
                  label={`More for ${lead.name}`}
                  triggerClass="icon-btn"
                  options={[
                    {
                      label: "Delete lead",
                      meta: "For spam, or someone who is in twice",
                      onSelect: () => {
                        deleted(`the lead ${lead.name}`, removeLead(lead.id));
                        navigate("/hq/leads");
                      },
                    },
                  ]}
                >
                  <Icon name="dots" size={18} />
                </Menu>
              </div>
            )}
          </div>
          {roomy && facts}
        </>
      }
    >
      <LeadSteps lead={lead} />
      <div className="hq-grid">
        <div className={`${edits || converts ? "span-7" : "span-12"} hq-stack`}>
        {edits ? (
          <Card title="Estimate builder">
            <p className="card-note">
              Use rates from comparable units. The range is worked out from what you enter.
            </p>
            <div className="form-grid">
              {(
                [
                  ["Expected nightly rate (AED)", rate, setRate],
                  ["Quiet month occupancy (%)", low, setLow],
                  ["Busy month occupancy (%)", high, setHigh],
                ] as const
              ).map(([label, value, set], index) => (
                <Input key={label} label={label}>
                  {(id) => (
                    <input
                      id={id}
                      type="number"
                      min={0}
                      max={index ? 100 : undefined}
                      value={value}
                      onChange={(event) => set(event.target.value)}
                    />
                  )}
                </Input>
              ))}
            </div>
            <p className="estimate-figure" role="status">
              {ready ? `${money(income(low))} – ${money(income(high))}` : "AED [X] – [Y]"}
              <small>a month, before fees</small>
            </p>
            <div className="decision">
              <Button
                disabled={!ready}
                onClick={() => {
                  savePdf(`estimate-${lead.id}.pdf`, [
                    ["THE NEST: income estimate"],
                    ["An estimate, not a guarantee of income."],
                    [""],
                    ["For", lead.name],
                    ["Unit", `${lead.unit}, ${lead.area}`],
                    ["Nightly rate", money(Number(rate))],
                    ["Occupancy", `${low}% to ${high}%`],
                    ["Monthly range", `${money(income(low))} - ${money(income(high))}`],
                  ]);
                  updateLead(lead.id, {
                    stage: "Estimate sent",
                    days: 0,
                    notes: [
                      `Estimate: ${money(income(low))} – ${money(income(high))} a month.`,
                      ...lead.notes,
                    ],
                  });
                  showToast({ message: "Estimate saved as PDF. Lead moved to Estimate sent" });
                }}
              >
                Save estimate
              </Button>
              {converts && convert}
            </div>
            {!roomy && (
              <>
                <h3 className="alike-title">Homes we run nearby</h3>
                {homes}
              </>
            )}
          </Card>
        ) : (
          converts && (
            <Card title="Next step">
              <p className="card-note">Once they’ve signed, turn this lead into an owner.</p>
              <div className="decision">{convert}</div>
            </Card>
          )
        )}
          {roomy && activity}
        </div>
        <div className={`${edits || converts ? "span-5" : "span-12"} hq-stack`}>
          {roomy ? edits && <Card title="Homes we run nearby">{homes}</Card> : activity}
          {!roomy && facts}
        </div>
      </div>
    </Split>
  );
}

const areas = ["Stonehenge II", "Vitality Residence", "Other JVC building", "Other Dubai area"] as const;
const leadTeam = ["Nadia K.", "Rohail A."] as const;
/** Someone who called, messaged or was referred. Leads from the website form add themselves. */
function NewLead({ onClose }: { onClose: () => void }) {
  const { leads, addLead, showToast } = useHq();
  const [lead, setLead] = useState({
    name: "",
    contact: "",
    area: areas[0] as (typeof areas)[number],
    unit: "Studio",
    source: "WhatsApp" as Lead["source"],
    who: leadTeam[0] as (typeof leadTeam)[number],
    note: "",
  });
  const set = (patch: Partial<typeof lead>) => setLead({ ...lead, ...patch });
  const [low, high] = estimate[lead.unit];
  return (
    <FormPanel
      title="New owner lead"
      sub="Someone who may want us to manage their home."
      submit="Add lead"
      disabled={!lead.name.trim() || lead.contact.trim().length < 5}
      onClose={onClose}
      onSubmit={() => {
        const next = Math.max(209, ...leads.map(({ id }) => Number(id.replace(/\D/g, "")) || 0)) + 1;
        addLead({
          id: `L-${next}`,
          name: lead.name.trim(),
          area: lead.area,
          unit: lead.unit,
          source: lead.source,
          stage: "New",
          days: 0,
          who: lead.who,
          notes: [...(lead.note.trim() ? [lead.note.trim()] : []), `Added by hand. Contact: ${lead.contact.trim()}.`],
          next: { what: "Call back", due: 0 },
        });
        showToast({ message: `${lead.name.trim()} added to New` });
        onClose();
      }}
    >
      <Input label="Name">
        {(id) => <input id={id} autoComplete="off" placeholder="e.g. Sara Al Marri" value={lead.name} onChange={(event) => set({ name: event.target.value })} />}
      </Input>
      <Input label="WhatsApp or email">
        {(id) => <input id={id} autoComplete="off" placeholder="+971 50 000 0000" value={lead.contact} onChange={(event) => set({ contact: event.target.value })} />}
      </Input>
      <div className="form-grid">
        <Choose label="Building or area" value={lead.area} options={areas} onChange={(area) => set({ area })} />
        <Choose label="Unit type" value={lead.unit} options={Object.keys(estimate)} onChange={(unit) => set({ unit })} />
        <Choose label="Came from" value={lead.source} options={["WhatsApp", "Referral", "Website form"] as const} onChange={(source) => set({ source })} />
        <Choose label="Assigned to" value={lead.who} options={leadTeam} onChange={(who) => set({ who })} />
      </div>
      <Input label="Note (optional)">
        {(id) => <textarea id={id} rows={3} value={lead.note} onChange={(event) => set({ note: event.target.value })} />}
      </Input>
      <p className="card-note">
        A {lead.unit === "Studio" ? "studio" : lead.unit} usually earns about AED {low}–{high}k a month. You can build a full estimate once it’s added.
      </p>
    </FormPanel>
  );
}

export function Leads({ id }: { id?: string }) {
  const { leads, updateLead, may } = useHq();
  // The create menu opens the form with ?new=1.
  const [adding, setAdding] = useQuery("new");
  const [view, setView] = useState<"Board" | "List" | "Funnel">("Board");
  const [over, setOver] = useState("");
  const lead = leads.find((one) => one.id === id);
  if (id)
    return lead ? <LeadDetail lead={lead} /> : <Empty title="There’s no lead with that number." />;
  // A lead further along has passed every stage before it. Lost leads only count as having come in.
  const reached = leadStages.slice(0, 6).map((stage, index) => ({
    stage,
    count: leads.filter((one) =>
      one.stage === "Lost" ? index === 0 : leadStages.indexOf(one.stage) >= index,
    ).length,
  }));
  return (
    <div className="hq-stack">
      {may("leads.add") && (
        <PageActions>
          <Button onClick={() => setAdding("1")}>
            <Icon name="plus" size={16} />
            Add lead
          </Button>
        </PageActions>
      )}
      {adding && may("leads.add") && <NewLead onClose={() => setAdding("")} />}
      <Tabs
        label="Show leads as"
        tabs={["Board", "List", "Funnel"] as const}
        value={view}
        onChange={setView}
      />
      {view === "Board" && (
        <div className="board" tabIndex={0} role="region" aria-label="Leads by stage">
          {leadStages.map((stage) => {
            const here = leads.filter((one) => one.stage === stage);
            const takes = may("leads.edit") && (stage !== "Onboarded" || may("leads.convert"));
            return (
              <section
                key={stage}
                className={over === stage ? "is-over" : ""}
                onDragOver={(event) => {
                  if (!takes) return;
                  event.preventDefault();
                  setOver(stage);
                }}
                onDragLeave={() => setOver("")}
                onDrop={(event) => {
                  if (!takes) return;
                  event.preventDefault();
                  setOver("");
                  updateLead(event.dataTransfer.getData("text/plain"), { stage, days: 0 });
                }}
              >
                <header>
                  <h2>{stage}</h2>
                  <span className="count">{here.length}</span>
                  {here.length > 0 && (
                    <small>
                      AED {here.reduce((sum, one) => sum + (estimate[one.unit] ?? [6])[0], 0)}–
                      {here.reduce((sum, one) => sum + (estimate[one.unit] ?? [6, 8])[1], 0)}k/mo
                    </small>
                  )}
                </header>
                {here.length ? (
                  <ul>
                    {here.map((one) => (
                      <LeadCard key={one.id} lead={one} />
                    ))}
                  </ul>
                ) : (
                  <p className="board-empty">No leads in this stage yet.</p>
                )}
              </section>
            );
          })}
        </div>
      )}
      {view === "List" && (
        <DataTable<Lead>
          caption="Owner leads"
          file="nest-leads"
          rows={leads}
          id={(one) => one.id}
          onOpen={(one) => navigate(`/hq/leads/${one.id}`)}
          openLabel={(one) => one.name}
          columns={[
            {
              key: "name",
              label: "Owner",
              cell: (one) => <strong>{one.name}</strong>,
              sort: (one) => one.name,
              text: (one) => one.name,
            },
            {
              key: "area",
              label: "Building or area",
              cell: (one) => one.area,
              sort: (one) => one.area,
              text: (one) => one.area,
            },
            { key: "unit", label: "Unit", cell: (one) => one.unit, text: (one) => one.unit },
            {
              key: "source",
              label: "Source",
              cell: (one) => one.source,
              sort: (one) => one.source,
              text: (one) => one.source,
            },
            {
              key: "stage",
              label: "Stage",
              cell: (one) => one.stage,
              sort: (one) => leadStages.indexOf(one.stage),
              text: (one) => one.stage,
            },
            {
              key: "days",
              label: "Days in stage",
              end: true,
              cell: (one) => one.days,
              sort: (one) => one.days,
              text: (one) => one.days,
            },
            { key: "who", label: "Assigned to", cell: (one) => one.who, text: (one) => one.who },
          ]}
        />
      )}
      {view === "Funnel" && (
        <Card title="How far leads get">
          <ol className="funnel">
            {reached.map(({ stage, count }, index) => {
              const before = index ? reached[index - 1].count : count;
              const stuck = leads.filter((one) => one.stage === stage);
              const average = stuck.length
                ? Math.round(stuck.reduce((sum, one) => sum + one.days, 0) / stuck.length)
                : 0;
              return (
                <li key={stage}>
                  <span className="funnel-label">
                    <strong>{stage}</strong>
                    <small>{stuck.length ? `avg ${plural(average, "day")} in stage` : "No one here now"}</small>
                  </span>
                  <span className="funnel-track">
                    <i style={{ width: `${(count / Math.max(1, leads.length)) * 100}%` }} />
                    <b>
                      {count} · {percent(count / Math.max(1, leads.length))}
                    </b>
                  </span>
                  <span className="funnel-step">
                    {index ? `${percent(before ? count / before : 0)} from ${reached[index - 1].stage.toLowerCase()}` : "All leads"}
                  </span>
                </li>
              );
            })}
          </ol>
        </Card>
      )}
    </div>
  );
}

/* Reviews */
const Stars = ({ value }: { value: number }) => (
  <span className="stars-line">
    <Icon name="star" size={14} />
    {value.toFixed(1)}
    <span className="sr-only"> out of 5</span>
  </span>
);
function ReviewRow({ review }: { review: Review }) {
  const { updateReview, may, showToast } = useHq();
  const [reply, setReply] = useState("");
  return (
    <li className="card review-row">
      <header>
        <strong>{review.guest}</strong>
        <Stars value={review.stars} />
        <ChannelBadge channel={review.channel} />
        <span>
          {unitById(review.unit).code} · {fullDay(review.on)}
        </span>
        {may("reviews.publish") ? (
          <label className="switch-label">
            <Switch
              label={`Show ${review.guest}’s review on the website`}
              on={review.shown}
              onChange={(shown) => {
                updateReview(review.id, { shown });
                showToast({
                  message: shown ? "Review is on the website" : "Review taken off the website",
                });
              }}
            />
            On website
          </label>
        ) : (
          review.shown && (
            <Chip tone="success" icon="globe">
              On website
            </Chip>
          )
        )}
      </header>
      <blockquote>{review.text}</blockquote>
      {review.reply ? (
        <p className="review-reply">
          <strong>Your reply</strong> {review.reply}
        </p>
      ) : (
        may("reviews.reply") && (
          <form
            className="decision"
            onSubmit={(event) => {
              event.preventDefault();
              if (reply.trim()) updateReview(review.id, { reply: reply.trim() });
            }}
          >
            <Input label={`Reply to ${review.guest}`}>
              {(id) => (
                <input id={id} value={reply} onChange={(event) => setReply(event.target.value)} />
              )}
            </Input>
            <Button
              variant="secondary"
              onClick={() =>
                setReply(`Thank you, ${review.guest.split(" ")[0]}. We’re glad you stayed with us.`)
              }
            >
              Use template
            </Button>
            <Button type="submit" variant="dark">
              Reply
            </Button>
          </form>
        )
      )}
    </li>
  );
}
export function Reviews() {
  const { reviews } = useHq();
  const [filter, setFilter] = useState<"All" | "Needs a reply" | "On website">("All");
  const average = reviews.reduce((sum, { stars }) => sum + stars, 0) / reviews.length;
  const shown = reviews.filter((one) =>
    filter === "Needs a reply" ? !one.reply : filter === "On website" ? one.shown : true,
  );
  return (
    <div className="hq-stack">
      <div className="hq-grid">
        <Card className="span-4" title="Average score">
          <p className="estimate-figure">
            {average.toFixed(1)}
            <small>from {reviews.length} sample reviews</small>
          </p>
        </Card>
        <Card className="span-8" title="By unit">
          <ul className="unit-scores">
            {units.map((unit) => (
              <li key={unit.id}>
                {unit.code}
                <Stars value={unit.rating} />
              </li>
            ))}
          </ul>
        </Card>
      </div>
      <Tabs
        label="Filter reviews"
        tabs={["All", "Needs a reply", "On website"] as const}
        value={filter}
        onChange={setFilter}
        counts={{ "Needs a reply": reviews.filter(({ reply }) => !reply).length }}
      />
      <ul className="hq-stack">
        {shown.map((one) => (
          <ReviewRow key={one.id} review={one} />
        ))}
      </ul>
      {!shown.length && <Empty title="Nothing here. Every review is answered." />}
      <p className="card-note">
        Only real, verified reviews can go on the website. The source and date always show with
        them.
      </p>
    </div>
  );
}

/* Website */
const blocks: [string, string][] = [
  ["Quote", "\n> A line worth pulling out.\n"],
  ["Tip", "\n:::tip\nOne useful thing.\n:::\n"],
  ["Image", "\n![Describe the photo](photo)\n"],
  ["Studio card", "\n[studio: sunlit]\n"],
  ["Heading", "\n## Heading\n"],
];

function Editor({
  draft,
  fresh,
  onSave,
  onDelete,
  onClose,
}: {
  draft: Article;
  /** It isn't in the list yet. */
  fresh: boolean;
  onSave: (draft: Article) => void;
  onDelete: () => void;
  onClose: () => void;
}) {
  const { may } = useHq();
  const [post, setPost] = useState(draft);
  const publishes = may("website.publish");
  // An article that is live, or will be, can only be changed by someone who can publish.
  const edits = fresh ? may("website.add") : may("website.edit") && (publishes || draft.status === "Draft");
  const deletes = !fresh && may("website.delete");
  const set = <K extends keyof Article>(key: K, value: Article[K]) =>
    setPost({ ...post, [key]: value });
  const ready = !!(post.title.trim() && post.excerpt.trim() && post.alt.trim() && post.body.trim());
  return (
    <Drawer
      title={!edits ? "Article" : fresh ? "New article" : "Edit article"}
      icon={!edits ? "document" : fresh ? "plus" : "edit"}
      sub={
        !edits && !publishes
          ? draft.status
          : ready
            ? publishes
              ? "Ready to publish."
              : "Ready. Save the draft, and someone who can publish puts it live."
            : `${publishes ? "To publish" : "Before it can go live"}, add a title, the article, a description and cover alt text.`
      }
      page
      onClose={onClose}
      footer={
        (edits || publishes || deletes) && (
        <>
          {deletes && (
            <Button variant="danger" onClick={onDelete}>
              <Icon name="trash" size={16} />
              Delete
            </Button>
          )}
          <div className="foot-actions">
            <Button variant="secondary" onClick={onClose}>
              {edits || publishes ? "Cancel" : "Close"}
            </Button>
            {edits && (
              <Button variant={publishes ? "secondary" : undefined} onClick={() => onSave({ ...post, status: "Draft" })}>
                Save draft
              </Button>
            )}
            {publishes && (
              <Button
                disabled={!ready}
                onClick={() => onSave({ ...post, status: post.when ? "Scheduled" : "Published" })}
              >
                {post.when ? "Schedule" : "Publish"}
              </Button>
            )}
          </div>
        </>
        )
      }
    >
    <LookOnly
      on={!edits}
      note={
        may("website.edit")
          ? "This article is live. Someone who can publish has to change it."
          : "Your role can read articles, but not write them."
      }
    >
    <div className="hq-grid editor">
      <div className="span-8 card">
        <Input label="Title">
          {(id) => (
            <input
              id={id}
              className="title-input"
              value={post.title}
              onChange={(event) => set("title", event.target.value)}
            />
          )}
        </Input>
        <div className="editor-tools" role="group" aria-label="Add a block">
          {blocks.map(([name, text]) => (
            <Button
              key={name}
              variant="secondary"
              onClick={() => set("body", `${post.body.trimEnd()}\n${text}`)}
            >
              <Icon name="plus" size={14} />
              {name}
            </Button>
          ))}
        </div>
        <Input label="Article (Markdown)">
          {(id) => (
            <textarea
              id={id}
              className="body-input"
              value={post.body}
              onChange={(event) => set("body", event.target.value)}
            />
          )}
        </Input>
      </div>
      <div className="span-4 hq-stack">
        <Card title="Search and sharing">
          <Input label="Address" hint={`thenest.ae/blog/${post.slug || "your-article"}`}>
            {(id) => (
              <input
                id={id}
                value={post.slug}
                onChange={(event) =>
                  set("slug", event.target.value.toLowerCase().replace(/[^a-z0-9-]+/g, "-"))
                }
              />
            )}
          </Input>
          <Input
            label="Description"
            hint={
              <span className={post.excerpt.length > 155 ? "is-over" : ""}>
                {post.excerpt.length}/155 characters
              </span>
            }
          >
            {(id) => (
              <textarea
                id={id}
                value={post.excerpt}
                onChange={(event) => set("excerpt", event.target.value)}
              />
            )}
          </Input>
          <div className="google-preview" aria-label="Google preview">
            <small>thenest.ae › blog › {post.slug || "your-article"}</small>
            <strong>{(post.title || "Your title").slice(0, 60)}</strong>
            <p>{(post.excerpt || "Your description").slice(0, 155)}</p>
          </div>
        </Card>
        <Card title="Details">
          <Choose
            label="Category"
            value={post.category}
            options={categories}
            onChange={(value) => set("category", value)}
          />
          <Choose
            label="Cover photo"
            value={post.image}
            options={[...new Set(studios.map(({ img }) => img))]}
            onChange={(value) => set("image", value)}
          />
          <Photo name={post.image} alt="" className="cover-preview" />
          <Input label="Cover alt text (required)">
            {(id) => (
              <input
                id={id}
                value={post.alt}
                onChange={(event) => set("alt", event.target.value)}
              />
            )}
          </Input>
          <Input label="Publish on" hint="Leave empty to publish straight away">
            {(id) => (
              <input
                id={id}
                type="date"
                value={post.when}
                onChange={(event) => set("when", event.target.value)}
              />
            )}
          </Input>
        </Card>
      </div>
    </div>
    </LookOnly>
    </Drawer>
  );
}

const webTabs = ["Blog", "Homepage", "Help questions", "Photos"] as const;
export function Website({ start }: { start?: string }) {
  const { reviews, articles: list, setArticles: setList, deleted, showToast, may, opens } = useHq();
  const publishes = may("website.publish");
  const [tab, setTab] = useState<(typeof webTabs)[number]>(
    webTabs.find((one) => one.toLowerCase() === start) ?? "Blog",
  );
  const [editing, setEditing] = useState<number | null>(null);
  // The create menu opens a new article with ?new=1.
  const [adding, setAdding] = useQuery("new");
  const at = adding && may("website.add") ? list.length : editing;
  const done = () => {
    setEditing(null);
    if (adding) setAdding("");
  };
  const [hero, setHero] = useState("Your holiday home stay, curated by The Nest");
  const [line, setLine] = useState(
    "Handpicked studio apartments in JVC, managed to hotel standards.",
  );
  const [alts, setAlts] = useState<Record<string, string>>(() =>
    Object.fromEntries(studios.map((one) => [one.img, one.alt])),
  );
  const blank: Article = {
    slug: "",
    title: "",
    category: categories[0],
    excerpt: "",
    image: "sunlit",
    status: "Draft",
    body: "",
    alt: "",
    when: "",
  };
  return (
    <div className="hq-stack">
      {at !== null && (
        <Editor
          key={at}
          draft={list[at] ?? blank}
          fresh={at >= list.length}
          onClose={done}
          onDelete={() => {
            const gone = list[at];
            setList((now) => now.filter((one) => one !== gone));
            deleted(`the article “${gone.title || "Untitled"}”`, () => setList((now) => [...now.slice(0, at), gone, ...now.slice(at)]));
            done();
          }}
          onSave={(draft) => {
            setList(at < list.length ? list.map((one, index) => (index === at ? draft : one)) : [draft, ...list]);
            showToast({
              message:
                draft.status === "Draft"
                  ? "Draft saved"
                  : draft.status === "Scheduled"
                    ? "Article scheduled"
                    : "Article published",
            });
            done();
          }}
        />
      )}
      <div className="toolbar">
        <Tabs label="Website sections" tabs={webTabs} value={tab} onChange={setTab} />
        {tab === "Blog" && may("website.add") && (
          <PageActions>
            <Button onClick={() => setAdding("1")}>
              <Icon name="plus" size={16} />
              New article
            </Button>
          </PageActions>
        )}
      </div>
      {tab === "Blog" && (
        <DataTable<Article>
          caption="Blog articles"
          rows={list}
          id={(one) => one.slug || one.title || "untitled"}
          onOpen={(one) => setEditing(list.indexOf(one))}
          openLabel={(one) => one.title || "untitled draft"}
          columns={[
            {
              key: "title",
              label: "Title",
              cell: (one) => <strong>{one.title || "Untitled"}</strong>,
              sort: (one) => one.title,
            },
            {
              key: "category",
              label: "Category",
              cell: (one) => one.category,
              sort: (one) => one.category,
            },
            {
              key: "status",
              label: "Status",
              cell: (one) => (
                <Chip
                  tone={
                    one.status === "Published"
                      ? "success"
                      : one.status === "Scheduled"
                        ? "info"
                        : "neutral"
                  }
                  icon={
                    one.status === "Published"
                      ? "check"
                      : one.status === "Scheduled"
                        ? "clock"
                        : "edit"
                  }
                >
                  {one.status}
                </Chip>
              ),
              sort: (one) => one.status,
            },
          ]}
        />
      )}
      {tab === "Homepage" && (
        <div className="hq-grid">
          <Card className="span-6" title="Top of the page">
            <LookOnly on={!publishes} note="Changing the homepage needs the permission to publish.">
            <Input label="Headline" hint={`${hero.length}/60 characters`}>
              {(id) => (
                <input
                  id={id}
                  maxLength={60}
                  value={hero}
                  onChange={(event) => setHero(event.target.value)}
                />
              )}
            </Input>
            <Input label="Line under it" hint={`${line.length}/90 characters`}>
              {(id) => (
                <input
                  id={id}
                  maxLength={90}
                  value={line}
                  onChange={(event) => setLine(event.target.value)}
                />
              )}
            </Input>
            {publishes && (
              <Button variant="dark" onClick={() => showToast({ message: "Homepage saved" })}>
                Save homepage
              </Button>
            )}
            </LookOnly>
          </Card>
          <Card className="span-6" title="Featured reviews">
            <ul className="plain-list">
              {reviews
                .filter(({ shown }) => shown)
                .map((one) => (
                  <li key={one.id}>
                    {one.guest} <span>{channels[one.channel].label}</span>
                  </li>
                ))}
            </ul>
            {opens("reviews") && (
              <Button variant="secondary" onClick={() => navigate("/hq/reviews")}>
                Choose reviews
              </Button>
            )}
          </Card>
        </div>
      )}
      {tab === "Help questions" && (
        <Card title="Guest questions">
          <ul className="plain-list">
            {Object.entries(guestHelp).flatMap(([topic, items]) =>
              items.map(({ id, question }) => (
                <li key={id}>
                  {question} <span>{topic}</span>
                </li>
              )),
            )}
          </ul>
        </Card>
      )}
      {tab === "Photos" && (
        <ul className="media-grid">
          {Object.entries(alts).map(([name, alt]) => (
            <li key={name}>
              <Photo name={name} alt="" />
              <Input
                label="Alt text"
                hint={alt.trim() ? undefined : "Needed before this photo can be used"}
              >
                {(id) => (
                  <input
                    id={id}
                    aria-invalid={!alt.trim() || undefined}
                    disabled={!may("website.edit")}
                    value={alt}
                    onChange={(event) => setAlts({ ...alts, [name]: event.target.value })}
                  />
                )}
              </Input>
            </li>
          ))}
        </ul>
      )}
      <p className="card-note">
        Changes here stay in this preview. They don’t touch the website. {fullDay(day(0))}
      </p>
    </div>
  );
}
