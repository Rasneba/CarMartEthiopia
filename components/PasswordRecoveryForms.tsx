"use client";

import { FormEvent, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { CONTACT } from "@/lib/contact";
import { cn } from "@/lib/utils";

export function ForgotPasswordForm() {
  const [message, setMessage] = useState("");
  const [error, setError] = useState(false);
  const [loading, setLoading] = useState(false);
  const [devPath, setDevPath] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setMessage("");
    setError(false);
    setDevPath("");
    const form = new FormData(event.currentTarget);
    try {
      const response = await fetch("/api/auth/forgot-password", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ identifier: form.get("identifier") }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Password reset could not be requested.");
      setMessage(data.message || "If an account matches, the reset link goes to its email address. It works for one hour.");
      if (data.developmentResetToken) setDevPath(`/reset-password?token=${encodeURIComponent(data.developmentResetToken)}`);
    } catch (caught) {
      setMessage(caught instanceof Error ? caught.message : "Password reset could not be requested.");
      setError(true);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="auth-card">
      <h1>Reset your password</h1>
      <p>Enter the email or phone number on your account. If the email does not arrive, contact CarMart on <a href={CONTACT.phoneHref}>{CONTACT.phoneDisplay}</a>.</p>
      <form className="auth-form" onSubmit={submit}>
        <label className="field"><span>Email or phone number</span><input className="input" name="identifier" required /></label>
        {message && <p className={cn("auth-message", error && "error")} role={error ? "alert" : "status"}>{message}</p>}
        {devPath && <p className="auth-message" role="status">Development reset link: <Link href={devPath}>Continue to reset password</Link></p>}
        <button className="button button-primary button-full" type="submit" disabled={loading}>{loading ? "Please wait" : "Send reset link"}</button>
      </form>
      <p className="auth-demo-note"><Link href="/login">Back to sign in</Link></p>
    </div>
  );
}

export function ResetPasswordForm() {
  const searchParams = useSearchParams();
  const token = searchParams.get("token") || "";
  const [message, setMessage] = useState("");
  const [error, setError] = useState(false);
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setMessage("");
    setError(false);
    const form = new FormData(event.currentTarget);
    if (form.get("password") !== form.get("confirmPassword")) {
      setMessage("Passwords do not match.");
      setError(true);
      setLoading(false);
      return;
    }
    try {
      const response = await fetch("/api/auth/reset-password", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ token: form.get("token"), password: form.get("password"), confirmPassword: form.get("confirmPassword") }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Password could not be reset.");
      setDone(true);
      setMessage("Your password has been updated. You can sign in with your new password.");
    } catch (caught) {
      setMessage(caught instanceof Error ? caught.message : "Password could not be reset.");
      setError(true);
    } finally {
      setLoading(false);
    }
  }

  if (done) return <div className="auth-card"><h1>Password updated</h1><p>{message}</p><Link href="/login" className="button button-primary button-full">Sign in</Link></div>;
  if (!token) return <div className="auth-card"><h1>This link is incomplete</h1><p>Open the full link from your email, or request a new one.</p><Link href="/forgot-password" className="button button-primary button-full">Request a new link</Link></div>;
  return (
    <div className="auth-card">
      <h1>Choose a new password</h1>
      <form className="auth-form" onSubmit={submit}>
        <input type="hidden" name="token" value={token} />
        <label className="field"><span>New password</span><input className="input" type="password" name="password" autoComplete="new-password" required minLength={8} maxLength={128} /><small className="field-hint">At least 8 characters, with a letter and a number. This signs you out on other devices.</small></label>
        <label className="field"><span>Confirm new password</span><input className="input" type="password" name="confirmPassword" autoComplete="new-password" required minLength={8} maxLength={128} /></label>
        {message && <p className={cn("auth-message", error && "error")} role={error ? "alert" : "status"}>{message}</p>}
        <button className="button button-primary button-full" type="submit" disabled={loading}>{loading ? "Saving" : "Reset password"}</button>
      </form>
      <p className="auth-demo-note"><Link href="/login">Back to sign in</Link></p>
    </div>
  );
}
