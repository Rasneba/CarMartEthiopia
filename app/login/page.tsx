import type { Metadata } from "next";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { AuthForm } from "@/components/AuthForm";
import { Footer } from "@/components/Footer";
import { googleErrorMessage, googleOAuthConfigured } from "@/lib/oauth";
import { demoAuthEnabled, getSession } from "@/lib/auth";
import { safeLocalPath } from "@/lib/utils";

export const metadata: Metadata = { title: "Sign in or create an account" };
export const dynamic = "force-dynamic";

function roleCanAccess(role: string, accountType: string | undefined, destination: string) {
  const pathname = new URL(destination, "http://marketplace.local").pathname;
  if (pathname === "/admin" || pathname.startsWith("/admin/")) return role === "admin";
  if (pathname === "/dealer" || pathname.startsWith("/dealer/")) return role === "dealer" || role === "admin" || accountType === "individual_seller";
  if (pathname === "/sell" || pathname.startsWith("/sell/")) return role === "dealer" || role === "admin" || accountType === "individual_seller";
  return true;
}

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string | string[]; error?: string | string[] }> }) {
  const { next: rawNext, error: rawError } = await searchParams;
  const requested = Array.isArray(rawNext) ? rawNext[0] : rawNext;
  const next = safeLocalPath(requested);
  const session = await getSession();
  const fallback = session?.role === "admin" ? "/admin" : session?.role === "dealer" ? "/dealer" : "/account";
  const accessMessage = session && next && !roleCanAccess(session.role, session.accountType, next) ? "The account you are signed in to cannot open that page. Sign in with a different account to continue." : "";
  if (session && (!next || !accessMessage)) redirect(next || fallback);
  const oauthMessage = googleErrorMessage(Array.isArray(rawError) ? rawError[0] : rawError);
  return <main id="top"><section className="auth-page"><div className="container auth-layout"><Suspense fallback={<div className="auth-card">Loading</div>}><AuthForm initialMessage={oauthMessage || accessMessage} demoEnabled={demoAuthEnabled()} googleEnabled={googleOAuthConfigured()} /></Suspense></div></section><Footer /></main>;
}
