import type { Metadata } from "next";
import { Suspense } from "react";
import { Footer } from "@/components/Footer";
import { ForgotPasswordForm } from "@/components/PasswordRecoveryForms";

export const metadata: Metadata = { title: "Forgot password" };
export const dynamic = "force-dynamic";

export default function ForgotPasswordPage() {
  return <main id="top"><section className="auth-page"><div className="container auth-layout"><Suspense fallback={<div className="auth-card">Loading</div>}><ForgotPasswordForm /></Suspense></div></section><Footer /></main>;
}
