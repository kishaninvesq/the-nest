import { useState, type FormEvent } from "react";
import { Notice, TextField } from "../journey";
import { Button, Icon, Photo, Wordmark } from "../nest";
import { Link, previewState } from "../router";
import { PreviewStrip } from "../site";
import { CodeInput, Segmented } from "../ui";

const ways = ["Email & password", "One-time code"] as const;

export default function OwnerLogin() {
  const [way, setWay] = useState<(typeof ways)[number]>(
    previewState() === "code" ? ways[1] : ways[0],
  );
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [shown, setShown] = useState(false);
  const [tries, setTries] = useState(previewState() === "locked" ? 5 : 0);
  const [missing, setMissing] = useState(false);
  const [sentTo, setSentTo] = useState("");
  const [done, setDone] = useState(false);
  const locked = tries >= 5;
  function submit(event: FormEvent) {
    event.preventDefault();
    const incomplete = !email.trim() || (way === ways[0] && !password);
    setMissing(incomplete);
    if (incomplete) return;
    if (way === ways[1]) return setSentTo(email.trim());
    // There is no portal to sign in to yet, so nothing is sent and every try is a miss.
    setPassword("");
    setTries(tries + 1);
  }
  return (
    <div className="login-page">
      <div className="login-photo dark">
        <Photo name="terrace" position="14% 50%" alt="" loading="eager" />
        <span className="login-arch" aria-hidden="true" />
        <Wordmark />
        <p>Your statements, bookings and payouts, in one place.</p>
      </div>
      <main id="main" tabIndex={-1}>
        <PreviewStrip />
        <div className="login-form">
          <h1>Owner portal</h1>
          {done ? (
            <Notice tone="success" title="Code accepted">
              The owner portal opens here. It’s part of the CRM and isn’t connected to this preview.
            </Notice>
          ) : (
            <>
              <Segmented
                label="How to sign in"
                options={ways}
                value={way}
                onChange={(value) => {
                  setWay(value);
                  setMissing(false);
                  setSentTo("");
                }}
              />
              {way === ways[1] && sentTo ? (
                <CodeInput sentTo={sentTo} onDone={() => setDone(true)} />
              ) : (
                <form noValidate onSubmit={submit}>
                  {tries > 0 && way === ways[0] && (
                    <Notice
                      tone="error"
                      title={
                        locked
                          ? "Too many attempts. Wait 5 minutes or use a one-time code."
                          : "That email and password don’t match. Try again or use a one-time code."
                      }
                    />
                  )}
                  <TextField
                    id="owner-email"
                    label={way === ways[0] ? "Email" : "Email or WhatsApp number"}
                    required
                    autoComplete="username"
                    value={email}
                    error={missing && !email.trim() ? "Fill this in to continue." : undefined}
                    onValue={setEmail}
                  />
                  {way === ways[0] && (
                    <div className="password-field">
                      <TextField
                        id="owner-password"
                        label="Password"
                        required
                        type={shown ? "text" : "password"}
                        autoComplete="current-password"
                        value={password}
                        error={missing && !password ? "Enter your password." : undefined}
                        onValue={setPassword}
                      />
                      <button
                        type="button"
                        className="icon-btn"
                        aria-pressed={shown}
                        aria-label="Show password"
                        onClick={() => setShown(!shown)}
                      >
                        <Icon name="eye" />
                      </button>
                    </div>
                  )}
                  {way === ways[0] && (
                    <button type="button" className="edit-link" onClick={() => setWay(ways[1])}>
                      Forgot password?
                    </button>
                  )}
                  <Button type="submit" className="btn-wide" disabled={locked && way === ways[0]}>
                    {way === ways[0] ? "Sign in" : "Send me a code"}
                  </Button>
                  <p className="field-hint">
                    Preview: the portal isn’t connected. Please don’t enter a real password.
                  </p>
                </form>
              )}
            </>
          )}
          <p>
            Not an owner yet? <Link to="/list-your-property">List your property</Link>
          </p>
          <p>
            Guests: <Link to="/manage-booking">Manage a booking</Link>
          </p>
        </div>
      </main>
    </div>
  );
}
