import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { Dialog } from "../controls";
import { Notice, TextField } from "../journey";
import { Button, Icon, Photo, Wordmark } from "../nest";
import { Link, navigate, previewState } from "../router";
import { emailHtml, emails, hostedImages, resetMinutes, sample } from "../templates";
import "../owner/site.css";

/**
 * Forgot password for the owner portal: ask for the email, send a reset link, then set a new
 * password from that link. Nothing is sent from the preview: the email opens here instead.
 */

/** The email the owner typed, carried between sign-in and these pages. */
const emailKey = "nest-owner-email";
/** Reset links issued in this browser. Kept in localStorage so a link opened in a new tab works. */
const linksKey = "nest-password-resets";
/** The token in the sample email. It always opens Omar's account, so the preview can show the form. */
const sampleToken = "sample";

type ResetLink = { id: string; name: string; email: string; until: number; used?: boolean };
type Account = { id: string; name: string; email: string };
type Sent = Account & { token: string };

function readLinks(): Record<string, ResetLink> {
  try {
    return JSON.parse(localStorage.getItem(linksKey) ?? "{}");
  } catch {
    return {};
  }
}
const saveLinks = (links: Record<string, ResetLink>) =>
  localStorage.setItem(linksKey, JSON.stringify(links));

/** A new link replaces any older one for the same account, as a real reset service does. */
function issueLink({ id, name, email }: Account) {
  // getRandomValues, unlike randomUUID, also works when the preview isn't served over HTTPS.
  const token = Array.from(crypto.getRandomValues(new Uint8Array(16)), (byte) =>
    byte.toString(16).padStart(2, "0"),
  ).join("");
  const kept = Object.entries(readLinks()).filter(([, one]) => one.id !== id);
  saveLinks({
    ...Object.fromEntries(kept),
    [token]: { id, name, email, until: Date.now() + resetMinutes * 60_000 },
  });
  return token;
}
function findLink(token: string): ResetLink | undefined {
  if (token === sampleToken)
    return { id: "o2", name: "Omar Haddad", email: "omar@sample.nest", until: Infinity };
  const link = readLinks()[token];
  return link && !link.used && link.until > Date.now() ? link : undefined;
}
function spendLink(token: string) {
  const links = readLinks();
  if (links[token]) saveLinks({ ...links, [token]: { ...links[token], used: true } });
}

function Frame({ children }: { children: ReactNode }) {
  return (
    <div className="login-page">
      <div className="login-photo dark">
        <Photo name="terrace" position="14% 50%" alt="" loading="eager" />
        <span className="login-arch" aria-hidden="true" />
        <Wordmark />
        <p>Your statements, bookings and payouts, in one place.</p>
      </div>
      <main id="main" tabIndex={-1}>
        <div className="login-form">{children}</div>
      </main>
    </div>
  );
}

/** Moves focus to the heading when the screen changes in place, so screen readers announce it. */
function useHeading(screen: unknown) {
  const heading = useRef<HTMLHeadingElement>(null);
  const first = useRef(true);
  useEffect(() => {
    if (first.current) first.current = false;
    else heading.current?.focus();
  }, [screen]);
  return heading;
}

const resetEmail = emails.find(({ id }) => id === "password-reset")!;

/** The reset email as the owner would get it. Its button opens the reset page here. */
function EmailDialog({ sent, onClose }: { sent: Sent; onClose: () => void }) {
  const [height, setHeight] = useState(480);
  const values = {
    ...sample,
    owner_name: sent.name.split(" ")[0],
    reset_link: `https://thenest.ae/owner-login/reset?token=${sent.token}`,
  };
  return (
    <Dialog title="Your email (preview)" className="email-dialog" onClose={onClose}>
      <dl className="email-meta">
        <div>
          <dt>From</dt>
          <dd>The Nest &lt;stay@thenest.ae&gt;</dd>
        </div>
        <div>
          <dt>To</dt>
          <dd>{sent.email}</dd>
        </div>
        <div>
          <dt>Subject</dt>
          <dd>{resetEmail.subject(values)}</dd>
        </div>
      </dl>
      <iframe
        title="Reset your password email"
        srcDoc={emailHtml(resetEmail, values, hostedImages)}
        style={{ height }}
        onLoad={({ currentTarget: frame }) => {
          const inside = frame.contentDocument!;
          setHeight(inside.documentElement.scrollHeight);
          inside.addEventListener("click", (event) => {
            const link = (event.target as Element | null)?.closest?.("a");
            if (!link) return;
            // The reset link continues here. The rest belong to the real email.
            event.preventDefault();
            const url = new URL(link.href);
            if (url.pathname !== "/owner-login/reset") return;
            onClose();
            navigate(`/owner-login/reset${url.search}`);
          });
        }}
      />
      <p className="field-hint">
        Preview: no email is sent. Choose Reset password in the email to go on.
      </p>
    </Dialog>
  );
}

function Forgot() {
  const preview = previewState() === "sent";
  const [email, setEmail] = useState(() =>
    preview ? "omar@sample.nest" : (sessionStorage.getItem(emailKey) ?? ""),
  );
  const [error, setError] = useState("");
  const [sent, setSent] = useState<Sent | null>(
    preview
      ? { id: "o2", name: "Omar Haddad", email: "omar@sample.nest", token: sampleToken }
      : null,
  );
  const [again, setAgain] = useState(0);
  const [open, setOpen] = useState(false);
  const heading = useHeading(sent);
  async function submit(event: FormEvent) {
    event.preventDefault();
    const typed = email.trim();
    if (!/^\S+@\S+\.\S+$/.test(typed))
      return setError("Enter an email address like name@example.com.");
    // Owner accounts live with HQ's sample data, so it only downloads when someone asks.
    const { isInvited, readFlow } = await import("../hq/flow");
    const match = readFlow().accounts.find(
      (one) => !isInvited(one) && one.email.toLowerCase() === typed.toLowerCase(),
    );
    if (!match)
      return setError(
        "We can’t find an owner account with that email. Check it for typos and try again.",
      );
    setError("");
    sessionStorage.setItem(emailKey, match.email);
    setAgain(0);
    setSent({ id: match.id, name: match.name, email: match.email, token: issueLink(match) });
  }
  if (sent)
    return (
      <Frame>
        <span className="reset-badge" aria-hidden="true">
          <Icon name="mail" size={24} />
        </span>
        <h1 ref={heading} tabIndex={-1}>
          Check your email
        </h1>
        <p className="signup-lead">
          We sent a link to reset your password to <strong>{sent.email}</strong>. It works for{" "}
          {resetMinutes} minutes.
        </p>
        {again > 0 && <Notice tone="success" title="We sent the email again." />}
        <Button className="btn-wide" onClick={() => setOpen(true)}>
          <Icon name="mail" size={18} />
          Open the email
        </Button>
        <p className="field-hint">
          Can’t find it? Check your spam folder, or{" "}
          <button
            type="button"
            className="inline-button"
            onClick={() => {
              setSent({ ...sent, token: issueLink(sent) });
              setAgain(again + 1);
            }}
          >
            send it again
          </button>
          .
        </p>
        <button type="button" className="edit-link" onClick={() => setSent(null)}>
          Use a different email
        </button>
        <p>
          <Link to="/owner-login">Back to sign in</Link>
        </p>
        {open && <EmailDialog sent={sent} onClose={() => setOpen(false)} />}
      </Frame>
    );
  return (
    <Frame>
      <h1 ref={heading} tabIndex={-1}>
        Forgot your password?
      </h1>
      <p className="signup-lead">
        Enter the email you sign in with. If it has an owner account, we’ll send you a link to set a
        new password.
      </p>
      <form noValidate onSubmit={(event) => void submit(event)}>
        <TextField
          id="reset-email"
          label="Email"
          required
          type="email"
          autoComplete="username"
          value={email}
          error={error || undefined}
          onValue={setEmail}
        />
        <Button type="submit" className="btn-wide">
          Send reset link
        </Button>
        <p className="field-hint">Preview: try omar@sample.nest, or any sample owner’s email.</p>
      </form>
      <p>
        Remembered it? <Link to="/owner-login">Back to sign in</Link>
      </p>
    </Frame>
  );
}

function Reset() {
  const state = previewState();
  const token = new URLSearchParams(window.location.search).get("token") ?? "";
  const [link] = useState(() => (state === "expired" ? undefined : findLink(token)));
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [shown, setShown] = useState(false);
  const [errors, setErrors] = useState<{ password?: string; confirm?: string }>({});
  const [done, setDone] = useState(state === "done");
  const heading = useHeading(done);
  function submit(event: FormEvent) {
    event.preventDefault();
    const next: typeof errors = {};
    if (password.length < 10) next.password = "Use a password of at least 10 characters.";
    if (!confirm) next.confirm = "Enter the new password again.";
    else if (confirm !== password)
      next.confirm = "The passwords don’t match. Enter the same one twice.";
    setErrors(next);
    if (next.password || next.confirm) return;
    // Preview: owner accounts take any password, so nothing is stored. The link is used up.
    spendLink(token);
    if (link) sessionStorage.setItem(emailKey, link.email);
    setDone(true);
  }
  if (done)
    return (
      <Frame>
        <span className="reset-badge tone-success" aria-hidden="true">
          <Icon name="check" size={24} />
        </span>
        <h1 ref={heading} tabIndex={-1}>
          Password changed
        </h1>
        <p className="signup-lead">
          Your new password is ready. Sign in with it to open the Owner portal.
        </p>
        <Button className="btn-wide" onClick={() => navigate("/owner-login?state=reset")}>
          Back to sign in
        </Button>
      </Frame>
    );
  if (!link)
    return (
      <Frame>
        <span className="reset-badge tone-warning" aria-hidden="true">
          <Icon name="clock" size={24} />
        </span>
        <h1>This link has expired</h1>
        <p className="signup-lead">
          Reset links work for {resetMinutes} minutes and only once. Ask for a new one and use the
          latest email.
        </p>
        <Button className="btn-wide" onClick={() => navigate("/owner-login/forgot")}>
          Send a new link
        </Button>
        <p>
          <Link to="/owner-login">Back to sign in</Link>
        </p>
      </Frame>
    );
  return (
    <Frame>
      <h1>Set a new password</h1>
      <p className="signup-lead">
        For <strong>{link.email}</strong>. Use one you don’t use anywhere else.
      </p>
      <form noValidate onSubmit={submit}>
        <div className="password-field">
          <TextField
            id="reset-password"
            label="New password"
            required
            type={shown ? "text" : "password"}
            autoComplete="new-password"
            hint="At least 10 characters. Preview: please don’t use a real password."
            value={password}
            error={errors.password}
            onValue={setPassword}
          />
          <button
            type="button"
            className="icon-btn"
            aria-pressed={shown}
            aria-label="Show passwords"
            onClick={() => setShown(!shown)}
          >
            <Icon name="eye" />
          </button>
        </div>
        <TextField
          id="reset-confirm"
          label="Confirm new password"
          required
          type={shown ? "text" : "password"}
          autoComplete="new-password"
          value={confirm}
          error={errors.confirm}
          onValue={setConfirm}
        />
        <Button type="submit" className="btn-wide">
          Save new password
        </Button>
      </form>
      <p>
        <Link to="/owner-login">Back to sign in</Link>
      </p>
    </Frame>
  );
}

export default function OwnerPassword({ step }: { step: "forgot" | "reset" }) {
  return step === "forgot" ? <Forgot /> : <Reset />;
}
