import { useState, type FormEvent } from "react";
import { flow, paperBy, paperName, papersOf, readFlow, type PaperBy } from "../hq/flow";
import { ErrorSummary, Field, Notice, TextField, type Errors } from "../journey";
import { Button, Photo, Wordmark } from "../nest";
import { Link, navigate } from "../router";
import { CodeInput, previewCode, Segmented } from "../ui";

const ways = ["Password", "One-time code"] as const;
const codes = ["+971", "+966", "+44", "+91", "+1", "+49", "+33", "+65"];
const journey = ["Your account", "Verify", "Application", "Decision"];

/** Step 1 and 2 of 4: an owner account, checked with a code. The application follows in the portal. */
export default function SignUp() {
  const query = new URLSearchParams(window.location.search);
  const token = query.get("invite") ?? "";
  // What the team prepared, if this link came from an invite on this device.
  const [found] = useState(() => readFlow().accounts.find((one) => one.invite?.token === token));
  const used = !!found?.invite?.joined;
  const invite = used ? undefined : found;
  const invited = used ? "" : (invite?.name ?? query.get("name") ?? "");
  const papers = (by: PaperBy) => (invite ? papersOf(invite.app).filter(({ key }) => paperBy(invite.app, key) === by).map(({ key }) => paperName(invite.app, key)) : []);
  const [name, setName] = useState(invited);
  const [email, setEmail] = useState(invite?.email ?? "");
  const [dial, setDial] = useState(() => codes.find((code) => invite?.phone.startsWith(code)) ?? "+971");
  const [phone, setPhone] = useState(() => (invite?.phone ?? "").replace(codes.find((code) => invite?.phone.startsWith(code)) ?? "", "").trim());
  const [way, setWay] = useState<(typeof ways)[number]>(ways[0]);
  const [password, setPassword] = useState("");
  const [terms, setTerms] = useState(false);
  const [errors, setErrors] = useState<Errors>({});
  const [attempt, setAttempt] = useState(0);
  const [step, setStep] = useState<1 | 2>(1);
  const [via, setVia] = useState<"Email" | "WhatsApp">("Email");
  function submit(event: FormEvent) {
    event.preventDefault();
    const next: Errors = {};
    if (!name.trim()) next["su-name"] = "Enter your full name.";
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) next["su-email"] = "Enter an email address like name@example.com.";
    if (phone.replace(/\D/g, "").length < 7) next["su-phone"] = "Enter your WhatsApp number.";
    if (way === ways[0] && password.length < 10) next["su-password"] = "Use a password of at least 10 characters.";
    if (!terms) next["su-terms"] = "Agree to the Owner Terms to continue.";
    setErrors(next);
    setAttempt(attempt + 1);
    if (!Object.keys(next).length) setStep(2);
  }
  return (
    <div className="login-page signup-page">
      <div className="login-photo dark">
        <Photo name="owner" position="40% 50%" alt="" loading="eager" />
        <span className="login-arch" aria-hidden="true" />
        <Wordmark />
        <p>“Your home, earning more than a long lease.”</p>
      </div>
      <main id="main" tabIndex={-1}>
        <div className="login-form signup-form">
          <div className="signup-progress">
            <p id="signup-step">
              Step {step} of 4: {journey[step - 1]}
            </p>
            <ol aria-labelledby="signup-step">
              {journey.map((label, index) => (
                <li key={label} className={index < step ? "is-on" : ""}>
                  <span className="sr-only">
                    {label}
                    {index < step - 1 ? ", done" : index === step - 1 ? ", current" : ""}
                  </span>
                </li>
              ))}
            </ol>
          </div>
          {step === 1 ? (
            <>
              <h1>List your home with The Nest</h1>
              <p className="signup-lead">
                Create an owner account. Next, a short application: about 10 minutes, and you can
                save and come back.
              </p>
              {invited && (
                <Notice tone="success" title={`Welcome, ${invited.split(" ")[0]}. The team invited you.`}>
                  {papers("owner").length > 0 && (
                    <>
                      Have these ready for your application:
                      <ul className="invite-papers">
                        {papers("owner").map((one) => (
                          <li key={one}>{one}</li>
                        ))}
                      </ul>
                    </>
                  )}
                  {papers("team").length > 0 && <p>We already added: {papers("team").join(", ")}. You can check it after you sign up.</p>}
                </Notice>
              )}
              {used && (
                <Notice tone="warning" title="This invite was already used." action={<Link to="/owner-login">Sign in</Link>}>
                  Sign in to carry on with your application.
                </Notice>
              )}
              <form noValidate onSubmit={submit}>
                <ErrorSummary errors={errors} attempt={attempt} />
                <TextField id="su-name" label="Full name" required autoComplete="name" value={name} error={errors["su-name"]} onValue={setName} />
                <TextField id="su-email" label="Email" required type="email" autoComplete="email" value={email} error={errors["su-email"]} onValue={setEmail} />
                <Field id="su-phone" label="WhatsApp number" required error={errors["su-phone"]} hint="We send booking alerts and payout updates here.">
                  {(props) => (
                    <div className="phone-field">
                      <select aria-label="Country code" value={dial} onChange={(event) => setDial(event.target.value)}>
                        {codes.map((code) => (
                          <option key={code}>{code}</option>
                        ))}
                      </select>
                      <input {...props} type="tel" autoComplete="tel-national" inputMode="tel" value={phone} onChange={(event) => setPhone(event.target.value)} />
                    </div>
                  )}
                </Field>
                <Segmented label="How you’ll sign in" showLabel options={ways} value={way} onChange={setWay} />
                {way === ways[0] ? (
                  <TextField
                    id="su-password"
                    label="Password"
                    required
                    type="password"
                    autoComplete="new-password"
                    hint="At least 10 characters. Preview: please don’t use a real password."
                    value={password}
                    error={errors["su-password"]}
                    onValue={setPassword}
                  />
                ) : (
                  <p className="field-hint">We’ll send a 6-digit code each time you sign in. No password to remember.</p>
                )}
                <div className={`check-field ${errors["su-terms"] ? "has-error" : ""}`}>
                  <input id="su-terms" type="checkbox" checked={terms} aria-invalid={!!errors["su-terms"] || undefined} onChange={(event) => setTerms(event.target.checked)} />
                  <label htmlFor="su-terms">
                    I agree to the <Link to="/terms">Owner Terms</Link> and the <Link to="/privacy">privacy policy</Link>.
                  </label>
                </div>
                <Button type="submit" className="btn-wide">
                  Create my owner account
                </Button>
              </form>
            </>
          ) : (
            <>
              <h1>Check it’s you</h1>
              <Segmented label="Send the code by" showLabel options={["Email", "WhatsApp"] as const} value={via} onChange={setVia} />
              <CodeInput
                key={via}
                sentTo={via === "Email" ? email.trim() : `${dial} ${phone}`}
                onDone={() => {
                  flow.signUp({ name: name.trim(), email: email.trim(), phone: `${dial} ${phone}` }, token);
                  navigate("/owner/apply/about");
                }}
              />
              <p className="field-hint">Preview: the code is {previewCode}.</p>
              <button type="button" className="edit-link" onClick={() => setStep(1)}>
                Change my details
              </button>
            </>
          )}
          <p>
            Already an owner? <Link to="/owner-login">Sign in</Link>
          </p>
        </div>
      </main>
    </div>
  );
}
