"use client";

import { FormEvent, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { ArrowRight, Check, Eye, EyeOff, LayoutDashboard, ShieldCheck } from "lucide-react";
import { cn } from "@/lib/utils";
import type { DemoRole } from "@/lib/auth";
import { safeLocalPath } from "@/lib/utils";
import { googleOAuthConfigured } from "@/lib/oauth";

type AccountType = "buyer" | "individual_seller" | "dealer";

export function AuthForm({ initialMessage = "", demoEnabled = false }: { initialMessage?: string; demoEnabled?: boolean }) {
  const searchParams = useSearchParams();
  const [mode, setMode] = useState<"signin" | "register">("signin");
  const [accountType, setAccountType] = useState<AccountType>("buyer");
  const [showPassword, setShowPassword] = useState(false);
  const [message, setMessage] = useState(initialMessage);
  const [error, setError] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [loading, setLoading] = useState<DemoRole | null>(null);

  function destinationFor(role: string) {
    const requested = safeLocalPath(searchParams.get("next"));
    const fallback = role === "admin" ? "/admin" : role === "dealer" ? "/dealer" : "/account";
    return requested || fallback;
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
    } catch (caught) {
      setMessage(caught instanceof Error ? caught.message : "Demo sign-in is unavailable.");
      setError(true);
      setLoading(null);
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage("");
    setError(false);
    const form = new FormData(event.currentTarget);
    if (mode === "register" && form.get("password") !== form.get("confirmPassword")) {
      setMessage("Passwords do not match. Please try again.");
      setError(true);
      return;
    }
    setSubmitting(true);
    try {
      const payload = mode === "signin"
        ? { identifier: form.get("identifier"), password: form.get("password"), remember: form.get("remember") === "on" }
        : {
            fullName: form.get("name"), email: form.get("email"), phone: form.get("phone"), password: form.get("password"),
            confirmPassword: form.get("confirmPassword"), accountType,
            businessName: form.get("businessName"), contactPerson: form.get("contactPerson"), businessPhone: form.get("businessPhone"),
            location: form.get("location"), description: form.get("description"),
          };
      const response = await fetch(mode === "signin" ? "/api/auth/login" : "/api/auth/register", {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || (mode === "signin" ? "Sign in failed." : "Registration failed."));
      window.location.assign(destinationFor(data.user?.role || "customer"));
    } catch (caught) {
      setMessage(caught instanceof Error ? caught.message : "Something went wrong. Please try again.");
      setError(true);
      setSubmitting(false);
    }
  }

  return (
    <div className="auth-card">
      <div className="auth-tabs" role="tablist" aria-label="Account access"><button type="button" role="tab" aria-selected={mode === "signin"} className={cn(mode === "signin" && "active")} onClick={() => { setMode("signin"); setMessage(""); setError(false); }}>Sign in</button><button type="button" role="tab" aria-selected={mode === "register"} className={cn(mode === "register" && "active")} onClick={() => { setMode("register"); setMessage(""); setError(false); }}>Create account</button></div>
      <form onSubmit={submit} className="auth-form">
        {mode === "register" && <label className="field"><span>Account type</span><select className="select" name="accountType" value={accountType} onChange={(event) => setAccountType(event.target.value as AccountType)}><option value="buyer">Buyer</option><option value="individual_seller">Individual seller</option><option value="dealer">Dealer / dealership</option></select></label>}
        {mode === "register" && <label className="field"><span>Full name</span><input className="input" name="name" autoComplete="name" required minLength={2} maxLength={100} placeholder="Your full name" /></label>}
        {mode === "register" && <label className="field"><span>Email address</span><input className="input" type="email" name="email" autoComplete="email" required placeholder="you@example.com" /></label>}
        {mode === "register" && <label className="field"><span>Ethiopian mobile number</span><input className="input" type="tel" name="phone" autoComplete="tel" inputMode="tel" required placeholder="0911 123 456" /></label>}
        {mode === "signin" && <label className="field"><span>Email or phone number</span><input className="input" name="identifier" autoComplete="username" required placeholder="you@example.com or 0911 123 456" /></label>}
        {mode === "register" && accountType === "dealer" && <>
          <label className="field"><span>Registered business name</span><input className="input" name="businessName" required minLength={2} maxLength={120} placeholder="Registered dealership name" /></label>
          <label className="field"><span>Contact person</span><input className="input" name="contactPerson" autoComplete="name" maxLength={100} placeholder="Dealership contact person" /></label>
          <label className="field"><span>Business telephone</span><input className="input" type="tel" name="businessPhone" inputMode="tel" required placeholder="Business phone number" /></label>
          <label className="field"><span>Physical location</span><input className="input" name="location" required maxLength={160} placeholder="Area, city" /></label>
          <label className="field"><span>Business description</span><textarea className="textarea" name="description" rows={3} maxLength={1000} placeholder="What your dealership offers" /></label>
        </>}
        <label className="field"><span>Password</span><span className="password-input"><input className="input" type={showPassword ? "text" : "password"} name="password" autoComplete={mode === "signin" ? "current-password" : "new-password"} required minLength={8} maxLength={128} placeholder="At least 8 characters with a letter and number" /><button type="button" onClick={() => setShowPassword((current) => !current)} aria-label={showPassword ? "Hide password" : "Show password"}>{showPassword ? <EyeOff size={19} /> : <Eye size={19} />}</button></span></label>
        {mode === "register" && <label className="field"><span>Confirm password</span><input className="input" type={showPassword ? "text" : "password"} name="confirmPassword" autoComplete="new-password" required minLength={8} maxLength={128} placeholder="Repeat your password" /></label>}
        {mode === "signin" && <div className="auth-form-options"><label className="checkbox-label"><input type="checkbox" name="remember" /><span>Keep me signed in</span></label><Link className="text-button" href="/forgot-password">Forgot password?</Link></div>}
        {message && <p className={cn("auth-message", error && "error")} role={error ? "alert" : "status"}>{message}</p>}
        {mode === "register" && accountType === "dealer" && <p className="auth-demo-note">Dealer accounts start as Pending verification. You can submit listings immediately, but listings become public only after the dealership and listing are approved.</p>}
        {googleOAuthConfigured() && <div className="auth-divider"><span>OR CONTINUE WITH</span></div>}
        {googleOAuthConfigured() && <button type="button" className="button button-outline button-full" onClick={() => { window.location.assign(`/api/auth/google?next=${encodeURIComponent(safeLocalPath(searchParams.get("next")) || "/account")}`); }} disabled={submitting}><span style={{ display: "inline-flex", alignItems: "center", gap: 8 }}><img src="https://auth.gstatic.com/lib/one-tap/svg/btn/signin_google_default.svg" alt="Google" width={18} height={18} style={{ borderRadius: 2 }} /> Continue with Google</span></button>}
        <button className="button button-primary button-full" type="submit" disabled={submitting}>{submitting ? "Please wait." : mode === "signin" ? "Sign in" : "Create account"}<ArrowRight size={18} /></button>
      </form>
      {demoEnabled && <>
        <div className="auth-divider"><span>DEVELOPMENT TOOLS (NON-PRODUCTION)</span></div>
        <div className="demo-login-grid"><button type="button" onClick={() => demoLogin("customer")} disabled={loading !== null}><Check size={18} /><span><strong>Customer</strong><small>Account and favorites</small></span>{loading === "customer" ? "." : <ArrowRight size={17} />}</button><button type="button" onClick={() => demoLogin("dealer")} disabled={loading !== null}><LayoutDashboard size={18} /><span><strong>Dealer</strong><small>Inventory workspace</small></span>{loading === "dealer" ? "." : <ArrowRight size={17} />}</button><button type="button" onClick={() => demoLogin("admin")} disabled={loading !== null}><ShieldCheck size={18} /><span><strong>Administrator</strong><small>Moderation workspace</small></span>{loading === "admin" ? "." : <ArrowRight size={17} />}</button></div>
      </>}
      <p className="auth-demo-note">Real accounts use securely hashed passwords and HTTP-only session cookies. Demo access is disabled in production.</p>
    </div>
  );
}
