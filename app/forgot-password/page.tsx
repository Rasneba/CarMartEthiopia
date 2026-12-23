import type { Metadata } from "next";
import { Suspense } from "react";
import { Footer } from "@/components/Footer";
import { ForgotPasswordForm } from "@/components/PasswordRecoveryForms";

export const metadata: Metadata = { title: "Forgot password" };
export const dynamic = "force-dynamic";

export default function ForgotPasswordPage() {
  return <main id="top"><section className="auth-page"><div className="container auth-layout"><div className="auth-intro"><p className="eyebrow">ACCOUNT RECOVERY</p><h1>Return to your<br /><em>account.</em></h1><p>Request a secure, single-use password reset link for your CarMart Ethiopia account.</p></div><Suspense fallback={<div className="auth-card">Loading.</div>}><ForgotPasswordForm /></Suspense></div></section><Footer /></main>;
}
