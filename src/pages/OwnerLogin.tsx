import { useState, type FormEvent } from "react";
import { Notice, TextField } from "../journey";
import { Button, Icon, Photo, Wordmark } from "../nest";
import { Link, navigate, previewState } from "../router";
import { CodeInput, Segmented } from "../ui";
import "../owner/site.css";

const ways = ["Email & password", "One-time code"] as const;

export default function OwnerLogin() {
  const [way, setWay] = useState<(typeof ways)[number]>(
    previewState() === "code" ? ways[1] : ways[0],
  );
  // Carried over from the forgot password pages, so the owner needn’t type it again.
  const [email, setEmail] = useState(() => sessionStorage.getItem("nest-owner-email") ?? "");
  const [password, setPassword] = useState("");
  const [shown, setShown] = useState(false);
  const [tries, setTries] = useState(previewState() === "locked" ? 5 : 0);
  const [missing, setMissing] = useState(false);
  const [sentTo, setSentTo] = useState("");
  const [, setDone] = useState(false);
  const locked = tries >= 5;
  // The owner store carries HQ's sample data, so guests only download it when someone signs in.
  const enter = async (id: string) => {
    const { flow } = await import("../hq/flow");
    sessionStorage.removeItem("nest-view-as");
    sessionStorage.removeItem("nest-view-as-mode");
    flow.signIn(id);
    navigate("/owner");
  };
  const findByEmail = async () => {
    const { isInvited, readFlow } = await import("../hq/flow");
    return readFlow().accounts.find((one) => !isInvited(one) && one.email.toLowerCase() === email.trim().toLowerCase());
  };
  function submit(event: FormEvent) {
    event.preventDefault();
    const incomplete = !email.trim() || (way === ways[0] && !password);
    setMissing(incomplete);
    if (incomplete) return;
    if (way === ways[1]) return setSentTo(email.trim());
    // Preview: any password opens a sample account. An unknown email is a miss.
    void findByEmail().then((match) => {
      if (match) return enter(match.id);
      setPassword("");
      setTries(tries + 1);
    });
  }
  const samples: [string, string, string][] = [
    ["o2", "Omar Haddad", "Approved, sets own prices"],
    ["o1", "Fatima Al Suwaidi", "Approved, fully managed"],
    ["a3", "Mei Lin Tan", "Asked for more information"],
    ["a1", "Yousef Karim", "Application sent"],
    ["a5", "Victor Sava", "Not approved"],
  ];
  return (
    <div className="login-page">
      <div className="login-photo dark">
        <Photo name="terrace" position="14% 50%" alt="" loading="eager" />
        <span className="login-arch" aria-hidden="true" />
        <Wordmark />
        <p>Your statements, bookings and payouts, in one place.</p>
      </div>
      <main id="main" tabIndex={-1}>
        <div className="login-form">
          <h1>Owner portal</h1>
          {(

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
                <CodeInput
                  sentTo={sentTo}
                  onDone={() => {
                    setDone(true);
                    void findByEmail().then((match) => {
                      if (match) return enter(match.id);
                      setSentTo("");
                      setTries(tries + 1);
                    });
                  }}
                />
              ) : (
                <form noValidate onSubmit={submit}>
                  {previewState() === "reset" && !tries && way === ways[0] && (
                    <Notice tone="success" title="Password changed. Sign in with your new password." />
                  )}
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
                    <Link
                      to="/owner-login/forgot"
                      className="edit-link"
                      onClick={() => sessionStorage.setItem("nest-owner-email", email.trim())}
                    >
                      Forgot password?
                    </Link>
                  )}
                  <Button type="submit" className="btn-wide" disabled={locked && way === ways[0]}>
                    {way === ways[0] ? "Sign in" : "Send me a code"}
                  </Button>
                  <p className="field-hint">
                    Preview: sign in with a sample account below, or omar@sample.nest and any password.
                    Please don’t enter a real password.
                  </p>
                </form>
              )}
            </>
          )}
          <div className="sample-accounts">
            <p>Preview accounts</p>
            <ul>
              {samples.map(([id, name, what]) => (
                <li key={id}>
                  <button type="button" onClick={() => void enter(id)}>
                    <strong>{name}</strong>
                    <span>{what}</span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
          <p>
            Not an owner yet? <Link to="/owner/sign-up">Apply to list your home</Link> ·{" "}
            <Link to="/list-your-property">How it works</Link>
          </p>
          <p>
            Guests: <Link to="/manage-booking">Manage a booking</Link>
          </p>
        </div>
      </main>
    </div>
  );
}
