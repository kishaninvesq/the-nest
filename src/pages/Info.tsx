import { useState, type FormEvent } from "react";
import { addDays, quote, sampleStay, shortDate, stayDates, stayRules } from "../booking";
import { houseRules, legal } from "../content";
import { Dialog } from "../controls";
import { BrowsePage, SelectField, TextField } from "../journey";
import { Button, Icon, Photo, price, SmallSeal, studios, whatsapp } from "../nest";
import { Link } from "../router";
import { useSite } from "../store";
import { Contents, PageHead, Supply } from "../ui";

const updated = "12 Mar 2026";
/** The browser's print window also saves as PDF, so one button covers both. */
const PrintButton = () => (
  <Button variant="secondary" className="btn-md no-print" onClick={() => window.print()}>
    <Icon name="print" size={17} />
    Print or save as PDF
  </Button>
);

export function HouseRules() {
  const checkIn = [
    ["Upload your ID", "One passport or Emirates ID for each guest.", "welcome", "64% 50%"],
    [
      "Get your guide on WhatsApp",
      `It arrives at ${stayRules.guideSentAt} on the day you check in.`,
      "ivory",
      "70% 50%",
    ],
    [
      "Register at the lobby",
      "Security has your name. Collect your access card.",
      "owner",
      "50% 50%",
    ],
    ["Let yourself in", "Use the smart lock code from your guide.", "sunlit", "62% 50%"],
  ];
  return (
    <BrowsePage className="shell info-page">
      <PageHead intro="Everything you need before you arrive, while you’re here and when you leave.">
        House rules &amp; <strong>check-in</strong>
      </PageHead>
      <PrintButton />
      <dl className="studio-ledger is-full">
        {[
          [stayRules.checkInFrom, "Check-in"],
          [stayRules.checkOutBy, "Checkout"],
          ["Self", "Check-in via WhatsApp"],
          ["ID", "Required before arrival"],
        ].map(([figure, label]) => (
          <div key={label}>
            <dd>{figure}</dd>
            <dt>{label}</dt>
          </div>
        ))}
      </dl>
      <section id="check-in" tabIndex={-1} aria-labelledby="checkin-title">
        <h2 id="checkin-title">
          Check-in in <strong>four steps</strong>
        </h2>
        <p className="section-note">
          <Supply>Client to confirm the steps for each building</Supply>
        </p>
        <ol className="photo-steps">
          {checkIn.map(([title, copy, photo, position], index) => (
            <li key={title}>
              <Photo name={photo} position={position} alt="" />
              <span aria-hidden="true">0{index + 1}</span>
              <div>
                <h3>{title}</h3>
                <p>{copy}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>
      <section aria-labelledby="rules-title">
        <h2 id="rules-title">
          House <strong>rules</strong>
        </h2>
        <ul className="rule-list">
          {houseRules.map(([icon, title, copy]) => (
            <li key={title}>
              <Icon name={icon} />
              <div>
                <h3>{title}</h3>
                <p>{copy}</p>
              </div>
            </li>
          ))}
        </ul>
      </section>
      <section aria-labelledby="checkout-title">
        <h2 id="checkout-title">
          Before you <strong>leave</strong>
        </h2>
        <ul className="tick-list">
          {[
            "Dishes washed or in the dishwasher",
            "Rubbish taken to the chute",
            "Access cards left on the table",
            "Air conditioning and lights off",
          ].map((item) => (
            <li key={item}>
              <Icon name="check" size={16} />
              {item}
            </li>
          ))}
        </ul>
      </section>
      <section className="emergency" aria-labelledby="emergency-title">
        <h2 id="emergency-title">In an emergency</h2>
        <ul>
          {[
            ["Police", "999"],
            ["Ambulance", "998"],
            ["Fire", "997"],
          ].map(([name, number]) => (
            <li key={name}>
              <a href={`tel:${number}`}>
                {name} <strong>{number}</strong>
              </a>
            </li>
          ))}
          <li>
            <a
              href={whatsapp("Hello The Nest, I need urgent help.")}
              target="_blank"
              rel="noreferrer"
            >
              Concierge <strong>WhatsApp</strong>
            </a>
          </li>
        </ul>
      </section>
    </BrowsePage>
  );
}

export function CancellationPolicy() {
  const { fullRefundDays: full, halfRefundDays: half, refundWorkingDays } = stayRules;
  const stay = sampleStay(studios[0]);
  const total = quote(studios[0], 3).total;
  const cancelOn = addDays(stay.start, -full - 3);
  const tiers = [
    ["success", "Full refund", `${full} days or more before check-in`, "Everything you paid"],
    ["warning", "50% refund", `Between ${full} and ${half} days before`, "Half of what you paid"],
    ["none", "No refund", `Less than ${half} days before`, "Nothing"],
  ];
  return (
    <BrowsePage className="shell info-page">
      <PageHead intro={`Last updated ${updated}`}>
        Cancellation <strong>policy</strong>
      </PageHead>
      <p className="section-note">
        <Supply>Sample tiers. Client to confirm the policy</Supply>
      </p>
      <ol className="cancel-line is-full">
        {tiers.map(([tone, title, when]) => (
          <li key={title} className={`tone-${tone}`}>
            <strong>{title}</strong>
            <span>{when}</span>
          </li>
        ))}
      </ol>
      <p className="worked-example">
        <strong>For example:</strong> you book {stayDates(stay)} and cancel on {shortDate(cancelOn)}
        . You get a full refund of {price(total, "AED")}.
      </p>
      <section aria-labelledby="plain-title">
        <h2 id="plain-title">
          In plain <strong>English</strong>
        </h2>
        <div className="table-scroll" tabIndex={0} role="region" aria-label="Refunds by date">
          <table>
            <thead>
              <tr>
                <th scope="col">When you cancel</th>
                <th scope="col">What you get back</th>
                <th scope="col">How long it takes</th>
              </tr>
            </thead>
            <tbody>
              {tiers.map(([tone, title, when, back]) => (
                <tr key={title}>
                  <th scope="row">{when}</th>
                  <td>{back}</td>
                  <td>{tone === "none" ? "–" : `${refundWorkingDays} working days`}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
      <section className="legal-text" aria-labelledby="full-title">
        <h2 id="full-title">
          The full <strong>policy</strong>
        </h2>
        {[
          ["When the policy starts", "From the moment your booking is confirmed."],
          [
            "Security deposit",
            "The hold is only placed at check-in, so there’s nothing to refund before then.",
          ],
          ["No-shows and early departures", "What happens if you don’t arrive or you leave early."],
          ["If we have to cancel", "What you’re offered if a studio becomes unavailable."],
        ].map(([title, covers], index) => (
          <section key={title}>
            <h3>
              {index + 1}. {title}
            </h3>
            <p>
              {covers} <Supply>Full text from the client’s lawyer</Supply>
            </p>
          </section>
        ))}
      </section>
      <div className="policy-box">
        <strong>Need to change dates instead?</strong>
        <p>
          You’ll see any price difference before you confirm.{" "}
          <Link to="/manage-booking">Manage my booking</Link>
        </p>
      </div>
    </BrowsePage>
  );
}

function DataRequest({ onClose }: { onClose: () => void }) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [kind, setKind] = useState("A copy of my data");
  function submit(event: FormEvent) {
    event.preventDefault();
    const body = `Name: ${name}\nEmail used to book: ${email}\nRequest: ${kind}`;
    window.location.href = `mailto:stay@thenest.ae?subject=${encodeURIComponent("Data request")}&body=${encodeURIComponent(body)}`;
    onClose();
  }
  return (
    <Dialog title="Request my data or deletion" onClose={onClose}>
      <form onSubmit={submit}>
        <SelectField
          id="data-kind"
          label="What would you like?"
          placeholder="Choose one"
          options={["A copy of my data", "Correct my data", "Delete my data"]}
          value={kind}
          onValue={setKind}
        />
        <TextField id="data-name" label="Name" required value={name} onValue={setName} />
        <TextField
          id="data-email"
          label="Email used to book"
          required
          type="email"
          value={email}
          onValue={setEmail}
        />
        <div className="dialog-actions">
          <Button type="submit">Write the email</Button>
        </div>
        <p className="field-hint">Opens your email app with the request filled in.</p>
      </form>
    </Dialog>
  );
}

export function Legal({ page }: { page: keyof typeof legal }) {
  const { setCookiesOpen } = useSite();
  const [asking, setAsking] = useState(false);
  const { title, short, sections } = legal[page];
  const anchors = sections.map(([heading], index): [string, string] => [
    `section-${index + 1}`,
    `${index + 1}. ${heading}`,
  ]);
  return (
    <BrowsePage className="shell info-page legal-page">
      <PageHead intro={`Last updated ${updated}`}>{title}</PageHead>
      <PrintButton />
      <div className={`legal-grid ${anchors.length ? "" : "no-toc"}`}>
        {anchors.length > 0 && <Contents items={anchors} path={`/${page}`} />}
        <div className="legal-text">
          <div className="in-short">
            <strong>In short</strong>
            <ul>
              {short.map((line, index) => (
                <li key={index}>{line}</li>
              ))}
            </ul>
          </div>
          {sections.map(([heading, body], index) => (
            <section key={heading} id={`section-${index + 1}`} tabIndex={-1}>
              <h2>
                {index + 1}. {heading}
              </h2>
              {body}
            </section>
          ))}
          {page === "privacy" && (
            <Button variant="secondary" onClick={() => setAsking(true)}>
              Request my data or deletion
            </Button>
          )}
          {page === "cookies" && (
            <>
              <h2>What we use</h2>
              <div className="table-scroll" tabIndex={0} role="region" aria-label="Cookie types">
                <table>
                  <thead>
                    <tr>
                      <th scope="col">Type</th>
                      <th scope="col">What it’s for</th>
                      <th scope="col">Can I turn it off?</th>
                    </tr>
                  </thead>
                  <tbody>
                    {[
                      ["Essential", "Your search, saved studios, booking and these choices", "No"],
                      ["Analytics", "Which pages help guests. None in use yet", "Yes"],
                      ["Marketing", "Showing The Nest on other sites. None in use yet", "Yes"],
                    ].map(([type, use, off]) => (
                      <tr key={type}>
                        <th scope="row">{type}</th>
                        <td>{use}</td>
                        <td>{off}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <Button onClick={() => setCookiesOpen(true)}>Change cookie preferences</Button>
            </>
          )}
        </div>
      </div>
      {asking && <DataRequest onClose={() => setAsking(false)} />}
    </BrowsePage>
  );
}

export function About() {
  return (
    <BrowsePage className="about-page">
      <section className="shell about-hero">
        <div>
          <p className="kicker">About The Nest</p>
          <h1>
            Hospitality, <strong>at home.</strong>
          </h1>
          <p className="page-intro">
            We look after holiday homes in Jumeirah Village Circle, with the care of a hotel and the
            quiet of a neighbourhood.
          </p>
        </div>
        <Photo
          name="terrace"
          position="12% 50%"
          alt="Styled studio lounge with warm lamplight"
          loading="eager"
        />
      </section>
      <section className="section-gap about-story">
        <p>
          A good stay is mostly small things done properly: clean linen, a clear way in, and someone
          who answers.
        </p>
        <p>
          The Nest manages eight studios across two JVC buildings. We furnish them, clean them,
          register every guest and stay on WhatsApp for the whole visit. Owners get the same
          attention, with one team looking after everything.
        </p>
        <Supply>Client to supply the real story</Supply>
      </section>
      <section className="shell section-gap" aria-label="What we stand for">
        <ol className="value-grid">
          {[
            ["Licensed & transparent", "Every home is registered, and every fee is shown."],
            ["Hotel-standard care", "Cleaned, inspected and stocked before each arrival."],
            ["Local and always on", "A team in Dubai, on WhatsApp, at any hour."],
          ].map(([title, copy], index) => (
            <li key={title}>
              <span aria-hidden="true">0{index + 1}</span>
              <h2>{title}</h2>
              <p>{copy}</p>
            </li>
          ))}
        </ol>
      </section>
      <section className="shell ledger section-gap" aria-label="The Nest in numbers">
        {[
          ["8", "Designer studios", "In two JVC buildings"],
          ["DET", "Licensed operator", "Permit No. 4023647"],
          ["24/7", "WhatsApp concierge", "A local team"],
          ["[X]", "Guests hosted", "Client to supply"],
        ].map(([figure, label, line]) => (
          <div className="ledger-item" key={label}>
            <p className="ledger-figure">{figure}</p>
            <h2>{label}</h2>
            <p className="ledger-line">{line}</p>
          </div>
        ))}
      </section>
      <section className="shell section-gap licence-block" aria-label="Licence">
        <SmallSeal />
        <div>
          <p>THE NEST Vacation Homes Rental is a DET-licensed holiday home operator.</p>
          <p>Permit No. 4023647</p>
          <Supply>Arabic legal name: client to supply</Supply>
        </div>
      </section>
      <section className="shell section-gap about-ends" aria-label="Where next">
        {[
          ["Stay with us", "Eight designer studios in JVC.", "/stays", "See studios", "sunlit"],
          [
            "Host with us",
            "One team for your whole apartment.",
            "/list-your-property",
            "List your property",
            "owner",
          ],
        ].map(([title, copy, to, action, photo], index) => (
          <article className="dark" key={title}>
            <Photo name={photo} alt="" />
            <div>
              <h2>{title}</h2>
              <p>{copy}</p>
              <Link to={to} className={`btn ${index ? "btn-ghost" : "btn-primary"}`}>
                {action}
              </Link>
            </div>
          </article>
        ))}
      </section>
    </BrowsePage>
  );
}
