import { useState } from "react";
import { BrowsePage } from "../journey";
import { Button, Icon } from "../nest";
import { previewState } from "../router";
import { useSite } from "../store";
import {
  emailHtml,
  emails,
  hostedImages,
  messages,
  sample,
  tags,
  type Email,
  type Values,
} from "../templates";
import { PageHead, Segmented, Supply } from "../ui";

const localImages = `${window.location.origin}${new URL(import.meta.env.BASE_URL, window.location.origin).pathname}email/`;
const contents = ["Sample data", "Merge tags"] as const;
const widths = ["Desktop 600", "Phone 402"] as const;

function EmailPreview({ email, values, width }: { email: Email; values: Values; width: number }) {
  const [height, setHeight] = useState(100);
  function download() {
    const url = URL.createObjectURL(
      new Blob([emailHtml(email, values, hostedImages)], { type: "text/html" }),
    );
    const link = document.createElement("a");
    link.href = url;
    link.download = `${email.id}.html`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  return (
    <section className="template" id={email.id} aria-labelledby={`${email.id}-title`}>
      <div>
        <h3 id={`${email.id}-title`}>{email.name}</h3>
        <dl>
          <div>
            <dt>Sent</dt>
            <dd>{email.when}</dd>
          </div>
          <div>
            <dt>Subject</dt>
            <dd>{email.subject(values)}</dd>
          </div>
          <div>
            <dt>Preview line</dt>
            <dd>{email.preview(values)}</dd>
          </div>
        </dl>
        <Button variant="secondary" className="btn-md" onClick={download}>
          <Icon name="download" size={17} />
          Download HTML
          <span className="sr-only">: {email.name}</span>
        </Button>
      </div>
      <div className="email-frame">
        <iframe
          key={width}
          title={`${email.name} email`}
          srcDoc={emailHtml(email, values, localImages)}
          style={{ width, height }}
          onLoad={({ currentTarget: frame }) => {
            const inside = frame.contentDocument!;
            setHeight(inside.documentElement.scrollHeight);
            // Links are for the real email. Here they would replace the preview.
            inside.addEventListener("click", (event) => event.preventDefault());
          }}
        />
      </div>
    </section>
  );
}

/** Shows WhatsApp's own formatting: *bold* and links. */
const formatted = (text: string) =>
  text.split(/(\*[^*\n]+\*|https:\/\/\S+)/).map((part, index) =>
    part.startsWith("*") ? (
      <strong key={index}>{part.slice(1, -1)}</strong>
    ) : part.startsWith("https://") ? (
      <span key={index} className="chat-link">
        {part}
      </span>
    ) : (
      part
    ),
  );

export default function Templates() {
  const { showToast } = useSite();
  const [content, setContent] = useState<(typeof contents)[number]>(
    previewState() === "tags" ? contents[1] : contents[0],
  );
  const [size, setSize] = useState<(typeof widths)[number]>(widths[0]);
  const values = content === contents[0] ? sample : tags;
  return (
    <BrowsePage className="shell templates-page" newsletter={false}>
      <PageHead intro="Five emails and three WhatsApp messages, for approval and for whoever sets up the sending.">
        Message <strong>templates</strong>
      </PageHead>
      <p className="section-note">
        <Supply>Client to supply</Supply> unit numbers, door codes, Wi-Fi details, the review link
        and owner estimates. These show in square brackets.
      </p>
      <div className="template-controls">
        <Segmented
          showLabel
          label="Content"
          options={contents}
          value={content}
          onChange={setContent}
        />
        <Segmented showLabel label="Email width" options={widths} value={size} onChange={setSize} />
      </div>
      <h2>
        <strong>Emails</strong>
      </h2>
      {emails.map((email) => (
        <EmailPreview
          key={email.id}
          email={email}
          values={values}
          width={size === widths[0] ? 600 : 402}
        />
      ))}
      <h2>
        <strong>WhatsApp</strong>
      </h2>
      <ul className="phones">
        {messages.map(({ id, name, when, text }) => (
          <li key={id} id={id}>
            <div className="phone">
              <header>
                <span className="avatar" aria-hidden="true">
                  N
                </span>
                <p>
                  <strong>The Nest</strong>
                  Business account
                </p>
              </header>
              <div className="chat">
                <p>
                  {formatted(text(values))}
                  <small aria-hidden="true">10:00</small>
                </p>
              </div>
            </div>
            <h3>{name}</h3>
            <p>{when}</p>
            <Button
              variant="secondary"
              className="btn-md"
              onClick={() => {
                void navigator.clipboard
                  ?.writeText(text(values))
                  .then(() => showToast({ message: "Message copied" }));
              }}
            >
              <Icon name="copy" size={17} />
              Copy text<span className="sr-only">: {name}</span>
            </Button>
          </li>
        ))}
      </ul>
    </BrowsePage>
  );
}
