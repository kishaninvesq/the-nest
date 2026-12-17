import { useEffect, useState, type ReactNode } from "react";
import { guestHelp, ownerHelp } from "../content";
import { BrowsePage } from "../journey";
import { Icon, LinkButton, whatsapp, type IconName } from "../nest";
import { Link, navigate, scrollToHash, useHash } from "../router";
import { Accordion, type Question } from "../ui";

const ownerIds = Object.values(ownerHelp)
  .flat()
  .map(({ id }) => id);
const everything = [...Object.values(guestHelp), ...Object.values(ownerHelp)].flat();

/** The words of an answer, including any inside links, so search can look through them. */
function words(node: ReactNode): string {
  if (typeof node === "string" || typeof node === "number") return String(node);
  if (Array.isArray(node)) return node.map(words).join(" ");
  if (node && typeof node === "object" && "props" in node)
    return words((node.props as { children?: ReactNode }).children);
  return "";
}

export default function Help() {
  const hash = useHash();
  const [side, setSide] = useState<"Guests" | "Owners">("Guests");
  const [term, setTerm] = useState(new URLSearchParams(window.location.search).get("q") ?? "");
  const [showAll, setShowAll] = useState(false);
  useEffect(() => {
    if (hash === "guests") setSide("Guests");
    if (hash === "owners" || ownerIds.includes(hash)) setSide("Owners");
    setTimeout(scrollToHash);
  }, [hash]);
  const wanted = term.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const found: Question[] = wanted.length
    ? everything.filter(({ question, answer }) => {
        const text = `${question} ${words(answer)}`.toLowerCase();
        return wanted.every((word) => text.includes(word));
      })
    : [];
  const open = (id: string) => {
    setTerm("");
    navigate(`/help#${id}`);
  };
  const quick: [IconName, string, string, string][] = [
    ["calendar", "Manage my booking", "See, change or cancel a stay", "/manage-booking"],
    ["upload", "Upload my ID", "Find your booking, then add each guest", "/manage-booking"],
    ["document", "Cancellation policy", "What you get back, and when", "/cancellation-policy"],
    ["whatsapp", "Chat on WhatsApp", "Our team in Dubai, any hour", ""],
  ];
  const topics = side === "Guests" ? guestHelp : ownerHelp;
  return (
    <BrowsePage className="help-page">
      <section className="help-hero">
        <h1>
          How can we <strong>help?</strong>
        </h1>
        <form
          role="search"
          onSubmit={(event) => {
            event.preventDefault();
            if (found.length === 1) open(found[0].id);
            else setShowAll(true);
          }}
        >
          <label htmlFor="help-search" className="sr-only">
            Search help
          </label>
          <Icon name="search" />
          <input
            id="help-search"
            type="search"
            autoComplete="off"
            placeholder="Search: check-in time, parking, refunds…"
            value={term}
            onChange={(event) => {
              setTerm(event.target.value);
              setShowAll(false);
            }}
          />
          <div className="help-results" role="status">
            {wanted.length > 0 &&
              (found.length ? (
                <ul>
                  {found.slice(0, showAll ? undefined : 5).map(({ id, question }) => (
                    <li key={id}>
                      <button type="button" onClick={() => open(id)}>
                        {question}
                        <Icon name="arrow" size={16} />
                      </button>
                    </li>
                  ))}
                  {found.length > 5 && !showAll && (
                    <li>
                      <button type="button" onClick={() => setShowAll(true)}>
                        <strong>See all {found.length} results</strong>
                      </button>
                    </li>
                  )}
                </ul>
              ) : (
                <p>
                  Nothing found for “{term.trim()}”. Try different words, or{" "}
                  <a
                    href={whatsapp(`Hello The Nest, I have a question about: ${term.trim()}`)}
                    target="_blank"
                    rel="noreferrer"
                  >
                    ask us on WhatsApp
                  </a>
                  .
                </p>
              ))}
          </div>
        </form>
      </section>
      <nav className="shell quick-actions" aria-label="Quick actions">
        {quick.map(([icon, title, copy, to]) => {
          const inside = (
            <>
              <Icon name={icon} size={22} />
              <strong>{title}</strong>
              <span>{copy}</span>
            </>
          );
          return to ? (
            <Link key={title} to={to}>
              {inside}
            </Link>
          ) : (
            <a key={title} href={whatsapp()} target="_blank" rel="noreferrer">
              {inside}
            </a>
          );
        })}
      </nav>
      <div className="help-tabs">
        <div className="shell" role="group" aria-label="Help for">
          {(["Guests", "Owners"] as const).map((name) => (
            <button
              key={name}
              type="button"
              id={name.toLowerCase()}
              aria-pressed={side === name}
              onClick={() => setSide(name)}
            >
              {name}
            </button>
          ))}
        </div>
      </div>
      <div className="shell help-topics">
        {Object.entries(topics).map(([topic, items]) => (
          <section key={topic}>
            <h2>{topic}</h2>
            <Accordion items={items} feedback />
          </section>
        ))}
      </div>
      <section className="shell section-gap" aria-labelledby="still-title">
        <div className="next-step dark grain">
          <div>
            <h2 id="still-title">
              Still need <strong>help?</strong>
            </h2>
            <p>Our team replies on WhatsApp in minutes, any hour.</p>
          </div>
          <div>
            <LinkButton variant="primary" href={whatsapp()} target="_blank" rel="noreferrer">
              <Icon name="whatsapp" />
              Chat on WhatsApp
            </LinkButton>
            <LinkButton variant="ghost" href="mailto:stay@thenest.ae">
              Email stay@thenest.ae
            </LinkButton>
          </div>
        </div>
      </section>
    </BrowsePage>
  );
}
