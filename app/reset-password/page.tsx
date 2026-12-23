import type { Metadata } from "next";
import { Suspense } from "react";
import { Footer } from "@/components/Footer";
import { ResetPasswordForm } from "@/components/PasswordRecoveryForms";

export const metadata: Metadata = { title: "Reset password" };
export const dynamic = "force-dynamic";

export default function ResetPasswordPage() {
  return <main id="top"><section className="auth-page"><div className="container auth-layout"><div className="auth-intro"><p className="eyebrow">ACCOUNT RECOVERY</p><h1>Set a new<br /><em>password.</em></h1><p>Choose a strong password. Existing sessions are signed out after a reset.</p></div><Suspense fallback={<div className="auth-card">Loading.</div>}><ResetPasswordForm /></Suspense></div></section><Footer /></main>;
}
