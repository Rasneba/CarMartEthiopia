"use client";

import { FormEvent, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ArrowRight, CheckCircle2 } from "lucide-react";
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
      setMessage(data.message || "If an account exists, reset instructions will be sent when email delivery is configured.");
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
      <h2>Reset your password</h2>
      <p className="auth-demo-note">Enter the email address or phone number linked to your account. Email delivery is only used when the server has an email provider configured; otherwise contact CarMart Ethiopia support for assistance.</p>
      <form className="auth-form" onSubmit={submit}>
        <label className="field"><span>Email or phone number</span><input className="input" name="identifier" required placeholder="you@example.com or 0911 123 456" /></label>
        {message && <p className={cn("auth-message", error && "error")} role={error ? "alert" : "status"}>{message}</p>}
        {devPath && <p className="auth-message" role="status">Development reset link: <Link href={devPath}>Continue to reset password</Link></p>}
        <button className="button button-primary button-full" type="submit" disabled={loading}>{loading ? "Checking." : "Request reset"}<ArrowRight size={18} /></button>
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

  if (done) return <div className="auth-card"><span className="account-hero-icon"><CheckCircle2 size={30} /></span><h2>Password updated</h2><p>{message}</p><Link href="/login" className="button button-primary button-full">Sign in <ArrowRight size={18} /></Link></div>;
  if (!token) return <div className="auth-card"><h2>Reset link required</h2><p className="auth-demo-note">Open the password reset link provided to you, or request a new reset from the forgot password page.</p><Link href="/forgot-password" className="button button-primary button-full">Request reset <ArrowRight size={18} /></Link></div>;
  return (
    <div className="auth-card">
      <h2>Choose a new password</h2>
      <form className="auth-form" onSubmit={submit}>
        <input type="hidden" name="token" value={token} />
        <label className="field"><span>New password</span><input className="input" type="password" name="password" autoComplete="new-password" required minLength={8} maxLength={128} placeholder="At least 8 characters with a letter and number" /></label>
        <label className="field"><span>Confirm new password</span><input className="input" type="password" name="confirmPassword" autoComplete="new-password" required minLength={8} maxLength={128} placeholder="Repeat your new password" /></label>
        {message && <p className={cn("auth-message", error && "error")} role={error ? "alert" : "status"}>{message}</p>}
        <button className="button button-primary button-full" type="submit" disabled={loading}>{loading ? "Saving." : "Reset password"}<ArrowRight size={18} /></button>
      </form>
      <p className="auth-demo-note"><Link href="/login">Back to sign in</Link></p>
    </div>
  );
}
