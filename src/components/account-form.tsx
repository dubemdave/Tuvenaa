"use client";

import { Eye, EyeOff } from "lucide-react";
import Link from "next/link";
import { useActionState, useState } from "react";
import { registerAccount, requestPasswordReset, resetPassword, signIn } from "@/lib/account/actions";
import { initialFormState, passwordMaxLength, passwordMinLength, policyVersion, type FormState } from "@/lib/account/validation";

export type AuthMode = "login" | "register" | "forgot-password" | "reset-password";

const forms = {
  login: { action: signIn, submit: "Sign in", pending: "Signing in…" },
  register: { action: registerAccount, submit: "Create account", pending: "Creating account…" },
  "forgot-password": { action: requestPasswordReset, submit: "Request reset link", pending: "Requesting link…" },
  "reset-password": { action: resetPassword, submit: "Update password", pending: "Updating password…" },
} as const;

export function FormFeedback({ state }: { state: FormState }) {
  return <p className={`form-status form-status-${state.status}`} role="status">{state.message}</p>;
}

export function ProfileFields({ initial }: {
  initial?: { full_name: string; username: string; phone: string | null };
}) {
  const [name, setName] = useState(initial?.full_name ?? "");
  const [username, setUsername] = useState(initial?.username ?? "");
  const [phone, setPhone] = useState(initial?.phone ?? "");

  return (
    <>
      <div className="field">
        <label htmlFor="full-name">Full name</label>
        <input id="full-name" name="fullName" autoComplete="name" value={name} onChange={(event) => setName(event.target.value)} minLength={2} maxLength={100} required />
      </div>
      <div className="field">
        <label htmlFor="username">Username</label>
        <input id="username" name="username" autoComplete="username" autoCapitalize="none" spellCheck={false} value={username} onChange={(event) => setUsername(event.target.value)} minLength={3} maxLength={24} pattern="[A-Za-z0-9_]{3,24}" aria-describedby="username-help" required />
        <p className="field-hint" id="username-help">3–24 letters, numbers or underscores.</p>
      </div>
      <div className="field">
        <label htmlFor="phone">Phone number (optional)</label>
        <input id="phone" name="phone" type="tel" autoComplete="tel" value={phone} onChange={(event) => setPhone(event.target.value)} placeholder="+2348012345678" maxLength={16} aria-describedby="phone-help" />
        <p className="field-hint" id="phone-help">If provided, include the country code.</p>
      </div>
    </>
  );
}

function PasswordField({ confirmation = false, creating = false }: { confirmation?: boolean; creating?: boolean }) {
  const [visible, setVisible] = useState(false);
  const id = confirmation ? "confirm-password" : "password";
  const label = confirmation ? "Confirm password" : "Password";

  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <div className="password-field">
        <input
          id={id} name={confirmation ? "confirmPassword" : "password"}
          type={visible ? "text" : "password"} autoComplete={creating ? "new-password" : "current-password"}
          minLength={creating ? passwordMinLength : undefined} maxLength={creating ? passwordMaxLength : 256}
          aria-describedby={creating && !confirmation ? "password-hint" : undefined} required
        />
        <button type="button" className="password-toggle" aria-label={`${visible ? "Hide" : "Show"} ${confirmation ? "password confirmation" : "password"}`} aria-controls={id} onClick={() => setVisible(!visible)}>
          {visible ? <EyeOff size={19} aria-hidden="true" /> : <Eye size={19} aria-hidden="true" />}
        </button>
      </div>
      {creating && !confirmation && <p className="field-hint" id="password-hint">Use at least 12 characters. A passphrase works well.</p>}
    </div>
  );
}

export function AccountForm({ mode, enabled }: { mode: AuthMode; enabled: boolean }) {
  const config = forms[mode];
  const [state, action, pending] = useActionState(config.action, initialFormState);
  const [email, setEmail] = useState("");
  const creating = mode === "register" || mode === "reset-password";

  return (
    <form className="auth-form" action={action} aria-busy={pending}>
      {mode === "register" && <ProfileFields />}
      {mode !== "reset-password" && (
        <div className="field">
          <label htmlFor="email">Email address</label>
          <input id="email" name="email" type="email" autoComplete={mode === "login" ? "username" : "email"} value={email} onChange={(event) => setEmail(event.target.value)} maxLength={254} required />
        </div>
      )}
      {mode !== "forgot-password" && <PasswordField creating={creating} />}
      {creating && <PasswordField creating confirmation />}
      {mode === "register" && (
        <>
          <input type="hidden" name="policyVersion" value={policyVersion} />
          <label className="policy-acceptance">
            <input type="checkbox" name="adultEligibility" value="yes" disabled={!enabled} required />
            <span>I confirm that I am 18 years old or older.</span>
          </label>
          <label className="policy-acceptance">
            <input type="checkbox" name="acceptTerms" value="yes" disabled={!enabled} required />
            <span>I accept Tuvenaa’s <Link href="/terms" target="_blank" rel="noopener noreferrer">Terms of Use</Link>.</span>
          </label>
          <p className="field-hint">Read our <Link className="underline underline-offset-4" href="/privacy" target="_blank" rel="noopener noreferrer">Privacy Notice</Link> to see how we use your information.</p>
        </>
      )}
      <button type="submit" className="button button-primary w-full" disabled={pending || !enabled}>{pending ? config.pending : config.submit}</button>
      <FormFeedback state={state} />
    </form>
  );
}
