"use client";

import { FormEvent, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { Eye, EyeOff } from "lucide-react";
import type { DemoRole } from "@/lib/auth";
import { cn, safeLocalPath } from "@/lib/utils";
import { GoogleButton } from "./GoogleButton";

type AccountType = "buyer" | "individual_seller" | "dealer";
type Mode = "signin" | "register";

const accountTypes: Array<{ value: AccountType; label: string; detail: string }> = [
  { value: "buyer", label: "Buyer", detail: "Save cars and message sellers." },
  { value: "individual_seller", label: "Private seller", detail: "List your own car. You can still buy." },
  { value: "dealer", label: "Dealership", detail: "Manage stock and staff. CarMart reviews the business." },
];

export function AuthForm({ initialMessage = "", demoEnabled = false, googleEnabled = false }: { initialMessage?: string; demoEnabled?: boolean; googleEnabled?: boolean }) {
  const searchParams = useSearchParams();
  const next = safeLocalPath(searchParams.get("next"));
  const [mode, setMode] = useState<Mode>(searchParams.get("mode") === "register" ? "register" : "signin");
  const [accountType, setAccountType] = useState<AccountType>(next?.startsWith("/dealership") ? "dealer" : next?.startsWith("/sell") ? "individual_seller" : "buyer");
  const [showPassword, setShowPassword] = useState(false);
  const [message, setMessage] = useState(initialMessage);
  const [error, setError] = useState(Boolean(initialMessage));
  const [mismatch, setMismatch] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [loading, setLoading] = useState<DemoRole | null>(null);
  const registering = mode === "register";

  const destinationFor = (role: string) => next || (role === "admin" ? "/admin" : role === "dealer" ? "/dealer" : "/account");
  const fail = (caught: unknown, fallback: string) => { setMessage(caught instanceof Error && !(caught instanceof TypeError) ? caught.message : fallback); setError(true); };

  function switchMode(target: Mode) {
    setMode(target);
    setMessage("");
    setError(false);
    setMismatch(false);
  }

  async function demoLogin(role: DemoRole) {
    setLoading(role);
    setMessage("");
    setError(false);
    try {
      const response = await fetch("/api/auth/demo", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ role }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Demo sign-in is unavailable.");
      window.location.assign(destinationFor(role));
    } catch (caught) { fail(caught, "Demo sign-in is unavailable."); setLoading(null); }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;
    setMessage("");
    setError(false);
    const form = new FormData(event.currentTarget);
    if (registering && form.get("password") !== form.get("confirmPassword")) {
      setMismatch(true);
      event.currentTarget.querySelector<HTMLInputElement>("[name=confirmPassword]")?.focus();
      return;
    }
    setMismatch(false);
    setSubmitting(true);
    try {
      const payload = registering ? {
        fullName: form.get("name"), email: form.get("email"), phone: form.get("phone"), password: form.get("password"), confirmPassword: form.get("confirmPassword"), accountType,
        businessName: form.get("businessName"), contactPerson: form.get("contactPerson"), businessPhone: form.get("businessPhone"), location: form.get("location"), description: form.get("description"),
      } : { identifier: form.get("identifier"), password: form.get("password"), remember: form.get("remember") === "on" };
      const response = await fetch(registering ? "/api/auth/register" : "/api/auth/login", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || (registering ? "Your account could not be created." : "You could not be signed in."));
      window.location.assign(registering && accountType === "dealer" && !next ? "/dealership" : destinationFor(data.user?.role || "customer"));
    } catch (caught) { fail(caught, "CarMart could not be reached. Check your connection and try again."); setSubmitting(false); }
  }

  return (
    <div className="auth-card">
      <h1>{registering ? "Create an account" : "Sign in"}</h1>
      <p>{registering ? "One account for buying and selling." : "Use your email or phone number."}</p>
      <div className="auth-tabs" role="tablist" aria-label="Account access">
        <button type="button" role="tab" aria-selected={!registering} onClick={() => switchMode("signin")}>Sign in</button>
        <button type="button" role="tab" aria-selected={registering} onClick={() => switchMode("register")}>Create account</button>
      </div>
      {message && <p className={cn("auth-message", error && "error")} role={error ? "alert" : "status"}>{message}</p>}
      {googleEnabled && <><GoogleButton next={next || ""} />{registering && <p className="auth-demo-note">Google accounts start as buyers. You can add selling from your account page.</p>}<div className="auth-divider"><span>or</span></div></>}
      <form onSubmit={submit} className="auth-form">
        {registering ? <>
          <fieldset className="choice-list"><legend>What will you use CarMart for?</legend>{accountTypes.map((type) => <label className="choice" key={type.value}><input type="radio" name="accountType" value={type.value} checked={accountType === type.value} onChange={() => setAccountType(type.value)} /><span><strong>{type.label}</strong><small>{type.detail}</small></span></label>)}</fieldset>
          <label className="field"><span>Full name</span><input className="input" name="name" autoComplete="name" required minLength={2} maxLength={100} /></label>
          <label className="field"><span>Email</span><input className="input" type="email" name="email" autoComplete="email" required /></label>
          <label className="field"><span>Mobile number</span><input className="input" type="tel" name="phone" autoComplete="tel" inputMode="tel" required placeholder="0911 123 456" /></label>
          {accountType === "dealer" && <>
            <label className="field"><span>Registered business name</span><input className="input" name="businessName" autoComplete="organization" required minLength={2} maxLength={120} /></label>
            <label className="field"><span>Contact person (optional)</span><input className="input" name="contactPerson" maxLength={100} /></label>
            <label className="field"><span>Business phone</span><input className="input" type="tel" name="businessPhone" inputMode="tel" required placeholder="0911 123 456" /></label>
            <label className="field"><span>Business address</span><input className="input" name="location" required minLength={2} maxLength={160} placeholder="Bole, Addis Ababa" /></label>
            <label className="field"><span>About the business (optional)</span><textarea className="textarea" name="description" rows={3} maxLength={1000} /></label>
          </>}
        </> : <label className="field"><span>Email or phone number</span><input className="input" name="identifier" autoComplete="username" required /></label>}
        <div className="field"><label htmlFor="auth-password">Password</label><span className="password-input"><input id="auth-password" className="input" aria-describedby={registering ? "auth-password-hint" : undefined} type={showPassword ? "text" : "password"} name="password" autoComplete={registering ? "new-password" : "current-password"} required minLength={8} maxLength={128} /><button type="button" onClick={() => setShowPassword((current) => !current)} aria-label={showPassword ? "Hide password" : "Show password"}>{showPassword ? <EyeOff size={19} aria-hidden="true" /> : <Eye size={19} aria-hidden="true" />}</button></span>{registering && <small className="field-hint" id="auth-password-hint">At least 8 characters, with a letter and a number.</small>}</div>
        {registering ? <div className="field"><label htmlFor="auth-confirm">Confirm password</label><input id="auth-confirm" className="input" type={showPassword ? "text" : "password"} name="confirmPassword" autoComplete="new-password" required minLength={8} maxLength={128} aria-invalid={mismatch || undefined} aria-describedby={mismatch ? "confirm-error" : undefined} />{mismatch && <small className="field-error" id="confirm-error" role="alert">The passwords do not match.</small>}</div>
          : <div className="auth-form-options"><label className="checkbox-label"><input type="checkbox" name="remember" /><span>Keep me signed in</span></label><Link className="text-button" href="/forgot-password">Forgot password?</Link></div>}
        {registering && accountType === "dealer" && <p className="auth-message">Next, you add your TIN and trade license. Your listings stay private until CarMart approves the business.</p>}
        <button className="button button-primary button-full" type="submit" disabled={submitting}>{submitting ? "Please wait" : registering ? "Create account" : "Sign in"}</button>
      </form>
      {demoEnabled && <><div className="auth-divider"><span>Development only</span></div><div className="demo-login-grid">{(["customer", "dealer", "admin"] as const).map((role) => <button type="button" key={role} onClick={() => demoLogin(role)} disabled={loading !== null}><strong>{{ customer: "Customer", dealer: "Dealer", admin: "Administrator" }[role]}</strong> demo account</button>)}</div></>}
    </div>
  );
}
