import {
  useEffect,
  useId,
  useRef,
  useState,
  type ClipboardEvent,
  type FormEvent,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import { Dialog } from "./controls";
import { Button, Icon, IconButton } from "./nest";
import { Link, useHash } from "./router";
import { useSite } from "./store";

/** Marks something only the client can provide. Search for `<Supply` before launch. */
export function Supply({ children = "Client to supply" }: { children?: ReactNode }) {
  return <span className="supply">{children}</span>;
}

/** Title block at the top of a content page. */
export function PageHead({
  kicker,
  children,
  intro,
  className = "",
}: {
  kicker?: string;
  children: ReactNode;
  intro?: ReactNode;
  className?: string;
}) {
  return (
    <header className={`page-head ${className}`}>
      {kicker && <p className="kicker">{kicker}</p>}
      <h1>{children}</h1>
      {intro && <p className="page-intro">{intro}</p>}
    </header>
  );
}

export function Segmented<T extends string>({
  label,
  options,
  value,
  onChange,
  showLabel = false,
}: {
  label: string;
  options: readonly T[];
  value: T;
  onChange: (value: T) => void;
  showLabel?: boolean;
}) {
  const name = useId();
  return (
    <fieldset className={`segmented ${showLabel ? "has-legend" : ""}`}>
      <legend>{label}</legend>
      <div style={{ gridTemplateColumns: `repeat(${options.length}, 1fr)` }}>
        {options.map((option) => (
          <label key={option}>
            <input
              type="radio"
              name={name}
              checked={value === option}
              onChange={() => onChange(option)}
            />
            <span>{option}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

/** Copies with the older command where the clipboard isn’t available, such as on plain http. */
function copyByHand(value: string) {
  const box = document.createElement("textarea");
  box.value = value;
  box.style.position = "fixed";
  box.style.opacity = "0";
  const focused = document.activeElement as HTMLElement | null;
  document.body.append(box);
  box.select();
  const worked = document.execCommand("copy");
  box.remove();
  focused?.focus();
  return worked;
}
/** An icon button that turns into a check for 2 seconds, and says so to screen readers. */
export function CopyButton({
  value,
  label,
  announce,
}: {
  value: string;
  label: string;
  announce: string;
}) {
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), 2000);
    return () => clearTimeout(timer);
  }, [copied]);
  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
    } catch {
      setCopied(copyByHand(value));
    }
  }
  return (
    <>
      <IconButton
        icon={copied ? "check" : "copy"}
        label={label}
        title={label}
        onClick={() => void copy()}
      />
      <span className="sr-only" role="status">
        {copied ? announce : ""}
      </span>
    </>
  );
}

export type Question = { id: string; question: string; answer: ReactNode };
/** Each question is a heading with a button. A link ending in its id opens it. */
export function Accordion({
  items,
  level = 3,
  feedback = false,
  startOpen = false,
}: {
  items: Question[];
  level?: 3 | 4;
  feedback?: boolean;
  /** Opens the first question. */
  startOpen?: boolean;
}) {
  const hash = useHash();
  const [open, setOpen] = useState<string[]>(startOpen ? items.slice(0, 1).map(({ id }) => id) : []);
  const [rated, setRated] = useState<string[]>([]);
  const Heading = `h${level}` as "h3" | "h4";
  useEffect(() => {
    if (items.some(({ id }) => id === hash))
      setOpen((list) => (list.includes(hash) ? list : [...list, hash]));
  }, [hash, items]);
  return (
    <div className="accordion">
      {items.map(({ id, question, answer }) => {
        const shown = open.includes(id);
        return (
          <div key={id}>
            <Heading>
              <button
                type="button"
                id={id}
                aria-expanded={shown}
                aria-controls={`${id}-answer`}
                onClick={() => setOpen(shown ? open.filter((one) => one !== id) : [...open, id])}
              >
                {question}
                <Icon name={shown ? "minus" : "plus"} />
              </button>
            </Heading>
            <div id={`${id}-answer`} role="region" aria-labelledby={id} hidden={!shown}>
              <div>{answer}</div>
              {feedback && (
                <div className="helpful">
                  {rated.includes(id) ? (
                    <p role="status">Thanks for telling us.</p>
                  ) : (
                    <>
                      <p>Was this helpful?</p>
                      {["Yes", "No"].map((label) => (
                        <button key={label} type="button" onClick={() => setRated([...rated, id])}>
                          {label}
                        </button>
                      ))}
                    </>
                  )}
                </div>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}

/** The id of the section currently being read. */
export function useReading(ids: string[]) {
  const [current, setCurrent] = useState(ids[0]);
  const key = ids.join();
  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) if (entry.isIntersecting) setCurrent(entry.target.id);
      },
      { rootMargin: "-20% 0px -70% 0px" },
    );
    for (const id of key.split(",")) {
      const section = document.getElementById(id);
      if (section) observer.observe(section);
    }
    return () => observer.disconnect();
  }, [key]);
  return current;
}
/** Sticky list on wide screens, a folded "Contents" list on small ones. */
export function Contents({ items, path }: { items: [string, string][]; path: string }) {
  const current = useReading(items.map(([id]) => id));
  const list = (
    <ol>
      {items.map(([id, label]) => (
        <li key={id}>
          <Link to={`${path}#${id}`} aria-current={current === id ? "location" : undefined}>
            {label}
          </Link>
        </li>
      ))}
    </ol>
  );
  return (
    <>
      <nav className="toc" aria-label="On this page">
        <p>Contents</p>
        {list}
      </nav>
      <details className="toc-fold">
        <summary>
          Contents <Icon name="chevron" size={18} />
        </summary>
        {list}
      </details>
    </>
  );
}

/* One-time codes */
export const previewCode = "123456";
/** Six boxes that behave like one field: typing moves on, backspace goes back, paste fills all. */
export function CodeInput({ sentTo, onDone }: { sentTo: string; onDone: () => void }) {
  const [digits, setDigits] = useState<string[]>(Array(6).fill(""));
  const [error, setError] = useState("");
  const [wait, setWait] = useState(30);
  const boxes = useRef<Array<HTMLInputElement | null>>([]);
  const id = useId();
  useEffect(() => {
    // After the dialog around it has taken focus for itself.
    const timer = setTimeout(() => boxes.current[0]?.focus());
    return () => clearTimeout(timer);
  }, []);
  useEffect(() => {
    if (!wait) return;
    const timer = setTimeout(() => setWait(wait - 1), 1000);
    return () => clearTimeout(timer);
  }, [wait]);
  function fill(next: string[]) {
    setDigits(next);
    setError("");
    if (next.some((digit) => !digit)) return;
    if (next.join("") === previewCode) onDone();
    else {
      setError("That code isn’t right. Check it and try again.");
      setDigits(Array(6).fill(""));
      boxes.current[0]?.focus();
    }
  }
  function type(index: number, value: string) {
    const typed = value.replace(/\D/g, "");
    const next = [...digits];
    // Phones can drop a whole code into the first box when it arrives by message.
    [...(typed || " ")].slice(0, 6 - index).forEach((digit, i) => (next[index + i] = digit.trim()));
    fill(next);
    // A full code either finishes or starts again from the first box, so leave focus alone then.
    if (typed && next.some((digit) => !digit))
      boxes.current[Math.min(5, index + typed.length)]?.focus();
  }
  function keys(event: KeyboardEvent, index: number) {
    if (event.key === "Backspace" && !digits[index] && index) {
      event.preventDefault();
      type(index - 1, "");
      boxes.current[index - 1]?.focus();
    }
    if (event.key === "ArrowLeft") boxes.current[index - 1]?.focus();
    if (event.key === "ArrowRight") boxes.current[index + 1]?.focus();
  }
  function paste(event: ClipboardEvent) {
    event.preventDefault();
    type(0, event.clipboardData.getData("text"));
  }
  return (
    <fieldset className="code-input" aria-describedby={error ? `${id}-error` : undefined}>
      <legend>Enter the 6-digit code sent to {sentTo}</legend>
      <div dir="ltr">
        {digits.map((digit, index) => (
          <input
            key={index}
            ref={(box) => {
              boxes.current[index] = box;
            }}
            inputMode="numeric"
            autoComplete={index ? "off" : "one-time-code"}
            aria-label={`Digit ${index + 1} of 6`}
            aria-invalid={error ? true : undefined}
            value={digit}
            onChange={(event) => type(index, event.target.value.replace(digit, ""))}
            onKeyDown={(event) => keys(event, index)}
            onFocus={(event) => event.target.select()}
            onPaste={paste}
          />
        ))}
      </div>
      {error && (
        <p className="field-error" id={`${id}-error`} role="alert">
          <Icon name="alert" size={16} />
          {error}
        </p>
      )}
      <p className="field-hint">
        {wait ? (
          `Resend in 0:${String(wait).padStart(2, "0")}`
        ) : (
          <button type="button" className="edit-link" onClick={() => setWait(30)}>
            Resend code
          </button>
        )}
      </p>
      <p className="field-hint">Preview: no code is sent. Use {previewCode}.</p>
    </fieldset>
  );
}

export function GuestSignIn() {
  const { signInOpen, setSignInOpen, setAccount, showToast } = useSite();
  const [contact, setContact] = useState("");
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");
  if (!signInOpen) return null;
  const close = () => {
    setSignInOpen(false);
    setSent(false);
    setError("");
  };
  function submit(event: FormEvent) {
    event.preventDefault();
    const valid =
      /^\S+@\S+\.\S{2,}$/.test(contact.trim()) || contact.replace(/\D/g, "").length >= 9;
    if (valid) setSent(true);
    else setError("Enter an email address, or a WhatsApp number with country code.");
  }
  return (
    <Dialog title="Sign in or create an account" className="sign-in-dialog" onClose={close}>
      {sent ? (
        <CodeInput
          sentTo={contact.trim()}
          onDone={() => {
            setAccount(contact.trim());
            showToast({ message: "You’re signed in" });
            close();
          }}
        />
      ) : (
        <form noValidate onSubmit={submit}>
          <ul className="benefits">
            {[
              "Your saved studios on every device",
              "Faster checkout",
              "All your bookings in one place",
            ].map((benefit) => (
              <li key={benefit}>
                <Icon name="check" size={16} />
                {benefit}
              </li>
            ))}
          </ul>
          <div className="field">
            <label htmlFor="sign-in-contact">Email or WhatsApp number</label>
            <input
              id="sign-in-contact"
              value={contact}
              autoComplete="email"
              aria-invalid={error ? true : undefined}
              aria-describedby={error ? "sign-in-error" : undefined}
              onChange={(event) => {
                setContact(event.target.value);
                setError("");
              }}
            />
            {error && (
              <p className="field-error" id="sign-in-error" role="alert">
                <Icon name="alert" size={16} />
                {error}
              </p>
            )}
          </div>
          <Button type="submit" className="btn-wide">
            Send me a code
          </Button>
          <p className="field-hint">No password needed.</p>
        </form>
      )}
    </Dialog>
  );
}

/* Cookies */
const cookieKinds = [
  ["analytics", "Analytics", "Shows us which pages help guests, so we can improve them."],
  ["marketing", "Marketing", "Lets us show you The Nest on other sites after a visit."],
] as const;
export function CookieConsent() {
  const { consent, setConsent, cookiesOpen, setCookiesOpen } = useSite();
  const [choice, setChoice] = useState({ analytics: false, marketing: false });
  useEffect(() => {
    if (cookiesOpen) setChoice(consent ?? { analytics: false, marketing: false });
  }, [cookiesOpen]);
  const all = (value: boolean) => setConsent({ analytics: value, marketing: value });
  return (
    <>
      {!consent && !cookiesOpen && (
        <section className="cookie-banner" aria-label="Cookies">
          <p>
            We use cookies to run the site and, with your OK, to measure and improve it.{" "}
            <Link to="/cookies">Cookie policy</Link>
          </p>
          <div>
            <Button className="btn-md" onClick={() => all(true)}>
              Accept all
            </Button>
            <Button variant="secondary" className="btn-md" onClick={() => all(false)}>
              Reject non-essential
            </Button>
          </div>
          <button type="button" className="edit-link" onClick={() => setCookiesOpen(true)}>
            Choose
          </button>
        </section>
      )}
      {cookiesOpen && (
        <Dialog title="Cookie preferences" onClose={() => setCookiesOpen(false)}>
          <ul className="cookie-kinds">
            <li>
              <div>
                <strong>Essential</strong>
                <p>Keeps your search, saved studios and booking working. Always on.</p>
              </div>
              <span className="always-on">On</span>
            </li>
            {cookieKinds.map(([key, title, copy]) => (
              <li key={key}>
                <div>
                  <strong>{title}</strong>
                  <p>{copy}</p>
                </div>
                <button
                  type="button"
                  role="switch"
                  className="switch"
                  aria-checked={choice[key]}
                  aria-label={title}
                  onClick={() => setChoice({ ...choice, [key]: !choice[key] })}
                />
              </li>
            ))}
          </ul>
          <Button
            className="btn-wide"
            onClick={() => {
              setConsent(choice);
              setCookiesOpen(false);
            }}
          >
            Save choices
          </Button>
        </Dialog>
      )}
    </>
  );
}

/* Small messages */
/** Stays 6 seconds, and waits while the pointer or keyboard focus is on it. */
export function Toasts() {
  const { toast, showToast } = useSite();
  const [held, setHeld] = useState(false);
  useEffect(() => {
    if (!toast || held) return;
    const timer = setTimeout(() => showToast(null), 6000);
    return () => clearTimeout(timer);
  }, [toast, held]);
  return (
    <div className="toast-region" role="status">
      {toast && (
        <div
          className="toast"
          onMouseEnter={() => setHeld(true)}
          onMouseLeave={() => setHeld(false)}
          onFocus={() => setHeld(true)}
          onBlur={() => setHeld(false)}
        >
          {toast.message}
          {toast.action && (
            <button
              type="button"
              onClick={() => {
                toast.action?.run();
                setHeld(false);
                showToast(null);
              }}
            >
              {toast.action.label}
            </button>
          )}
        </div>
      )}
    </div>
  );
}

export function OfflineBanner() {
  const [online, setOnline] = useState(navigator.onLine);
  useEffect(() => {
    const update = () => setOnline(navigator.onLine);
    window.addEventListener("online", update);
    window.addEventListener("offline", update);
    return () => {
      window.removeEventListener("online", update);
      window.removeEventListener("offline", update);
    };
  }, []);
  return (
    <div role="status">
      {!online && <p className="offline-banner">You’re offline. Some info may be out of date.</p>}
    </div>
  );
}

export function NewsletterForm({ id }: { id: string }) {
  const [done, setDone] = useState(false);
  if (done)
    return (
      <div className="newsletter-done" role="status">
        <p>
          <Icon name="check" />
          You’re on the list. First issue arrives early next month.
        </p>
        <small>Preview: sign-up isn’t connected, so your email wasn’t saved.</small>
      </div>
    );
  return (
    <form
      className="newsletter-form"
      onSubmit={(event) => {
        event.preventDefault();
        setDone(true);
      }}
    >
      <div className="newsletter-field">
        <label htmlFor={`newsletter-${id}`} className="sr-only">
          Email address
        </label>
        <input
          id={`newsletter-${id}`}
          name="email"
          type="email"
          autoComplete="email"
          placeholder="your@email.com"
          required
        />
        <Button type="submit">Subscribe</Button>
      </div>
      <p>
        No spam. Unsubscribe anytime. <Link to="/privacy">Privacy policy</Link>
      </p>
    </form>
  );
}
