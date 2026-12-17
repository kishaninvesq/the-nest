import { useState } from "react";
import { bookingStay, personName, stayDates, stayRules, type Person } from "../booking";
import { FocusedPage, Notice, PolicyBox, StatusBadge } from "../journey";
import { Button, Kicker, SmallSeal } from "../nest";
import { navigate, previewState } from "../router";
import { useSite } from "../store";
import { Segmented } from "../ui";
import { Dropzone, type Upload } from "../uploads";
import { MissingBooking } from "./ManageBooking";

type Papers = { kind: "Passport" | "Emirates ID"; files: [Upload, Upload] };
const empty: Upload = { state: "empty" };
const complete = ({ kind, files }: Papers) =>
  files.slice(0, kind === "Passport" ? 1 : 2).every(({ state }) => state === "done");

function GuestPapers({
  person,
  index,
  papers,
  onChange,
}: {
  person: Person;
  index: number;
  papers: Papers;
  /** Takes a function, because an upload can finish after something else has changed. */
  onChange: (update: (papers: Papers) => Papers) => void;
}) {
  const name = personName(person, index);
  const sides =
    papers.kind === "Passport"
      ? ["Passport photo page"]
      : ["Emirates ID, front", "Emirates ID, back"];
  return (
    <section className="guest-papers" aria-labelledby={`guest-${index}`}>
      <header>
        <h2 id={`guest-${index}`}>{name}</h2>
        <StatusBadge status={complete(papers) ? "received" : "awaiting"} />
      </header>
      <Segmented
        label={`Document type for ${name}`}
        options={["Passport", "Emirates ID"]}
        value={papers.kind}
        onChange={(kind) => onChange(() => ({ kind, files: [empty, empty] }))}
      />
      {sides.map((label, side) => (
        <Dropzone
          key={label}
          label={label}
          value={papers.files[side]}
          onChange={(value) =>
            onChange((current) => {
              const files: Papers["files"] = [...current.files];
              files[side] = value;
              return { ...current, files };
            })
          }
        />
      ))}
    </section>
  );
}

export default function CheckIn({ reference }: { reference: string }) {
  const { findBooking, saveBooking, setManaging } = useSite();
  const booking = findBooking(reference);
  const [failed, setFailed] = useState(previewState() === "error");
  const [papers, setPapers] = useState<Papers[]>(() =>
    (booking?.people ?? []).map(() => ({ kind: "Passport", files: [empty, empty] })),
  );
  if (!booking) return <MissingBooking />;
  const done = papers.filter(complete).length;
  const waiting = papers.findIndex((one) => !complete(one));
  const back = () => {
    setManaging(booking.ref);
    navigate("/manage-booking");
  };
  return (
    <FocusedPage className="check-in">
      <div className="check-in-column">
        <Kicker>
          Ref {booking.ref} · {stayDates(bookingStay(booking))}
        </Kicker>
        {booking.idsReceived ? (
          <div className="check-in-done" role="status">
            <SmallSeal />
            <h1>All done</h1>
            <p>
              We’ll confirm your registration on WhatsApp, usually within a few hours. Your check-in
              guide follows on the morning you arrive.
            </p>
            <Button onClick={back}>Back to my booking</Button>
          </div>
        ) : (
          <form
            onSubmit={(event) => {
              event.preventDefault();
              if (waiting >= 0) return;
              saveBooking({ ...booking, idsReceived: true });
              window.scrollTo({ top: 0, behavior: "instant" });
            }}
          >
            <h1>Pre-arrival check-in</h1>
            <p className="step-lead">
              Takes about 2 minutes. This is required by Dubai DET and your building’s security.
            </p>
            <div className="check-in-progress">
              <p role="status">
                {done} of {papers.length} {papers.length === 1 ? "guest" : "guests"} done
              </p>
              <progress max={papers.length} value={done} aria-label="Guests done" />
            </div>
            {failed && (
              <Notice
                tone="error"
                title="Something went wrong on our side."
                action={
                  <Button variant="dark" className="btn-md" onClick={() => setFailed(false)}>
                    Retry
                  </Button>
                }
              >
                Your details are saved. Try again.
              </Notice>
            )}
            {booking.people.map((person, index) => (
              <GuestPapers
                key={index}
                person={person}
                index={index}
                papers={papers[index]}
                onChange={(update) =>
                  setPapers((list) => list.map((one, i) => (i === index ? update(one) : one)))
                }
              />
            ))}
            <PolicyBox title="How we handle your ID">
              Your ID is stored securely and used only for DET and building registration, as
              required by UAE law (Federal Personal Data Protection Law). It’s deleted after{" "}
              {stayRules.idRetentionDays} days.
            </PolicyBox>
            <p className="section-note">
              Preview: files stay on your device and aren’t sent anywhere.
            </p>
            <Button
              type="submit"
              className="btn-wide"
              aria-disabled={waiting >= 0}
              aria-describedby={waiting >= 0 ? "why-not" : undefined}
            >
              Submit for registration
            </Button>
            {waiting >= 0 && (
              <p className="pay-hint" id="why-not">
                Add an ID for {personName(booking.people[waiting], waiting)} to continue
              </p>
            )}
          </form>
        )}
      </div>
    </FocusedPage>
  );
}
