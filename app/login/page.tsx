import type { Metadata } from "next";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { AuthForm } from "@/components/AuthForm";
import { Footer } from "@/components/Footer";
import { demoAuthEnabled, getSession } from "@/lib/auth";
import { safeLocalPath } from "@/lib/utils";

export const metadata: Metadata = { title: "Sign in or create an account" };
export const dynamic = "force-dynamic";

function roleCanAccess(role: string, accountType: string | undefined, destination: string) {
  const pathname = new URL(destination, "http://marketplace.local").pathname;
  if (pathname === "/admin" || pathname.startsWith("/admin/")) return role === "admin";
  if (pathname === "/dealer" || pathname.startsWith("/dealer/")) return role === "dealer" || role === "admin";
  if (pathname === "/sell" || pathname.startsWith("/sell/")) return role === "dealer" || role === "admin" || accountType === "individual_seller";
  return true;
}

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string | string[] }> }) {
  const { next: rawNext } = await searchParams;
  const requested = Array.isArray(rawNext) ? rawNext[0] : rawNext;
  const next = safeLocalPath(requested);
  const session = await getSession();
  const fallback = session?.role === "admin" ? "/admin" : session?.role === "dealer" ? "/dealer" : "/account";
  const accessMessage = session && next && !roleCanAccess(session.role, session.accountType, next) ? `Your ${session.role} account does not authorize this workspace. Sign in with an authorized account to continue.` : "";
  if (session && (!next || !accessMessage)) redirect(next || fallback);
  return <main id="top"><section className="auth-page"><div className="container auth-layout"><div className="auth-intro"><p className="eyebrow">YOUR CARMART ETHIOPIA ACCOUNT</p><h1>Pick up where<br /><em>you left off.</em></h1><p>Save exceptional vehicles, manage listings, and keep every conversation in one considered place.</p><ul><li>Sync your personal shortlist</li><li>Track inquiries and listings</li><li>Access dealer tools when authorized</li></ul></div><Suspense fallback={<div className="auth-card">Loading.</div>}><AuthForm initialMessage={accessMessage} demoEnabled={demoAuthEnabled()} /></Suspense></div></section><Footer /></main>;
}
