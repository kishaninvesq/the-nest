import { useState } from "react";
import { Button, Icon, IconButton } from "../nest";
import { endOf, fullDay, isSale, savedReplies, unitById } from "./data";
import { useHq } from "./store";
import { Avatar, Chip, Facts, ReadinessMeter, StageChip } from "./ui";

const via = {
  whatsapp: ["WhatsApp", "whatsapp"],
  email: ["Email", "mail"],
  airbnb: ["Airbnb", "chat"],
  booking: ["Booking.com", "chat"],
} as const;

export function Inbox() {
  const { threads, readThread, say, bookings, setOpen, remind, showToast, update, tasks, may, opens } = useHq();
  const replies = may("inbox.reply");
  const [current, setCurrent] = useState(threads[0].id);
  const [text, setText] = useState("");
  const [note, setNote] = useState(false);
  // On narrow screens one pane shows at a time: the list, then the open conversation.
  const [pane, setPane] = useState<"list" | "thread">("list");
  // Below 1280 the booking panel opens over the thread from a button.
  const [context, setContext] = useState(false);
  const thread = threads.find(({ id }) => id === current) ?? threads[0];
  const booking = bookings
    .filter((one) => one.guest === thread.ref && isSale(one) && one.state === "active")
    .sort((a, b) => Math.abs(a.start) - Math.abs(b.start))[0];
  // "/" opens the saved replies, narrowed by whatever is typed after it.
  const asking = text.startsWith("/") ? text.slice(1).toLowerCase() : null;
  const found =
    asking === null ? [] : savedReplies.filter(([name]) => name.toLowerCase().includes(asking));
  function send() {
    if (!text.trim() || asking !== null) return;
    say(thread.ref, { from: note ? "note" : "team", text: text.trim(), at: "Now" });
    setText("");
  }
  return (
    <div className={`inbox ${context ? "is-context" : ""}`} data-pane={pane}>
      <ul className="inbox-list" aria-label="Conversations">
        {threads.map((one, index) => {
          const last = one.messages.at(-1);
          // Sample waiting times. A reply is due within 15 minutes, after that the chip turns amber.
          const waiting = one.unread && last?.from === "guest" ? 12 + index * 34 : 0;
          return (
            <li key={one.id}>
              <button
                type="button"
                aria-current={one.id === thread.id}
                onClick={() => {
                  setCurrent(one.id);
                  // Looking doesn't mark it as read for the people who answer.
                  if (replies) readThread(one.id);
                  setText("");
                  setPane("thread");
                }}
              >
                <Avatar name={one.ref} />
                <span>
                  <strong>
                    {one.ref}
                    {waiting > 0 && (
                      <em className={`sla ${waiting > 15 ? "is-late" : ""}`}>Waiting {waiting} m</em>
                    )}
                  </strong>
                  <small>{last?.text}</small>
                </span>
                <span>
                  <small>{last?.at.replace("Yesterday ", "")}</small>
                  <Icon name={via[one.via][1]} size={14} />
                  <span className="sr-only">{via[one.via][0]}</span>
                  {one.unread && (
                    <i>
                      <span className="sr-only">Unread</span>
                    </i>
                  )}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
      <section className="inbox-thread" aria-label={`Conversation with ${thread.ref}`}>
        <header>
          <IconButton
            icon="left"
            label="Back to conversations"
            className="inbox-back"
            onClick={() => {
              setPane("list");
              setContext(false);
            }}
          />
          <h2>{thread.ref}</h2>
          <Chip tone="neutral" icon={via[thread.via][1]}>
            {via[thread.via][0]}
          </Chip>
          {thread.topic && (
            <Chip tone="info" icon="globe">
              {thread.topic}
            </Chip>
          )}
          <span>Assigned to {thread.who}</span>
          <Button
            variant="secondary"
            className="inbox-context"
            aria-expanded={context}
            onClick={() => setContext(!context)}
          >
            <Icon name="info" size={16} />
            Booking
          </Button>
        </header>
        <div className="thread" role="log">
          {thread.messages.map(({ from, text, at }, index) => (
            <p key={index} className={`bubble is-${from}`}>
              {from === "note" && <b>Team note</b>}
              {text}
              <small>{at}</small>
            </p>
          ))}
        </div>
        {replies && (
        <form
          className={`composer ${note ? "is-note" : ""}`}
          onSubmit={(event) => {
            event.preventDefault();
            send();
          }}
        >
          {asking !== null && (
            <ul className="replies" aria-label="Saved replies">
              {found.map(([name, body]) => (
                <li key={name}>
                  <button type="button" onClick={() => setText(body)}>
                    <strong>{name}</strong>
                    <span>{body}</span>
                  </button>
                </li>
              ))}
              {!found.length && <li>No saved reply with that name.</li>}
            </ul>
          )}
          <label className="sr-only" htmlFor="inbox-text">
            {note ? "Team note" : `Reply to ${thread.ref}`}
          </label>
          <textarea
            id="inbox-text"
            placeholder={
              note ? "Only your team sees this" : "Write a reply, or type / for saved replies"
            }
            value={text}
            onChange={(event) => setText(event.target.value)}
          />
          <div>
            <label className="tick">
              <input
                type="checkbox"
                checked={note}
                onChange={(event) => setNote(event.target.checked)}
              />
              Team note
            </label>
            <Button type="submit" variant="dark">
              {note ? "Add note" : `Send on ${via[thread.via][0]}`}
            </Button>
          </div>
        </form>
        )}
      </section>
      <aside
        className="inbox-side"
        aria-label="Booking"
        onKeyDown={(event) => event.key === "Escape" && setContext(false)}
      >
        <IconButton
          icon="close"
          label="Close the booking panel"
          className="inbox-context"
          onClick={() => setContext(false)}
        />
        {booking ? (
          <>
            <h2>{unitById(booking.unit).code}</h2>
            <p className="chips">
              <StageChip booking={booking} />
              <ReadinessMeter booking={booking} tasks={tasks} />
            </p>
            <Facts
              rows={[
                ["Ref", booking.ref],
                ["Check-in", fullDay(booking.start)],
                ["Checkout", fullDay(endOf(booking))],
                ["Nights", booking.nights],
              ]}
            />
            {opens("bookings") && (
              <Button variant="secondary" onClick={() => setOpen({ ref: booking.ref })}>
                Open booking
              </Button>
            )}
            {replies && booking.id === "missing" && (
              <Button variant="secondary" onClick={() => remind(booking)}>
                Ask for ID
              </Button>
            )}
            {replies && booking.start <= 1 && !booking.out && (
              <Button
                variant="secondary"
                onClick={() => {
                  say(thread.ref, { from: "event", text: "Check-in guide sent", at: "Now" });
                  update(booking.ref, {}, "Sent the check-in guide");
                  showToast({ message: "Check-in guide sent" });
                }}
              >
                Send check-in guide
              </Button>
            )}
          </>
        ) : (
          <p className="card-note">No current booking for this guest.</p>
        )}
      </aside>
    </div>
  );
}
