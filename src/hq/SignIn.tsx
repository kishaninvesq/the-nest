import { useState } from "react";
import { Button, Icon } from "../nest";
import { navigate } from "../router";
import { CodeInput } from "../ui";
import { lens } from "./glass";
import { Input } from "./ui";

export function SignIn() {
  const [step, setStep] = useState<"password" | "code">("password");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [tries, setTries] = useState(0);
  const locked = tries >= 5;
  return (
    <main className="hq-sign-in" id="main">
      <div className="card glass" ref={lens}>
        <p className="hq-brand">
          THE NEST <b>HQ</b>
        </p>
        {step === "password" ? (
          <form
            onSubmit={(event) => {
              event.preventDefault();
              if (locked) return;
              // Accounts aren't connected. The word "preview" stands in for a correct password.
              if (password === "preview") setStep("code");
              else setTries(tries + 1);
              setPassword("");
            }}
          >
            <h1>Sign in</h1>
            {tries > 0 && (
              <p className="inline-note tone-error" role="alert">
                <Icon name="alert" size={16} />
                {locked
                  ? "Too many attempts. Wait 5 minutes, or ask an admin to unlock your account."
                  : "That email and password don’t match. Try again."}
              </p>
            )}
            <Input label="Email">
              {(id) => (
                <input
                  id={id}
                  type="email"
                  required
                  autoComplete="username"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                />
              )}
            </Input>
            <Input label="Password">
              {(id) => (
                <input
                  id={id}
                  type="password"
                  required
                  autoComplete="off"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                />
              )}
            </Input>
            <Button type="submit" disabled={locked}>
              Sign in
            </Button>
            <p className="card-note">
              Preview: use any email with the password “preview”. Please don’t enter a real
              password.
            </p>
          </form>
        ) : (
          <>
            <h1>Check it’s you</h1>
            <CodeInput sentTo="your authenticator app" onDone={() => navigate("/hq")} />
            <label className="tick">
              <input type="checkbox" />
              Trust this device for 30 days
            </label>
          </>
        )}
      </div>
    </main>
  );
}
