import type { Metadata } from "next";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { SignOutButton } from "@/components/AccountTools";
import { AccountUpgrade } from "@/components/AccountUpgrade";
import { Footer } from "@/components/Footer";
import { GoogleButton } from "@/components/GoogleButton";
import { PwaInstallCard } from "@/components/PwaInstallCard";
import { getSession } from "@/lib/auth";
import { getDealershipMembership } from "@/lib/dealerships";
import { googleErrorMessage, googleOAuthConfigured } from "@/lib/oauth";
import { getAccountData, getBuyerInquiries } from "@/lib/repository";

export const metadata: Metadata = { title: "Your account" };
export const dynamic = "force-dynamic";

type Search = { error?: string; google?: string; welcome?: string };

function AccountLink({ href, title, detail }: { href: string; title: string; detail: string }) {
  return <Link href={href}><span><strong>{title}</strong><small>{detail}</small></span><ChevronRight size={20} aria-hidden="true" /></Link>;
}

export default async function AccountPage({ searchParams }: { searchParams: Promise<Search> }) {
  const [session, search] = await Promise.all([getSession(), searchParams]);
  if (!session) return (
    <main id="top">
      <div className="container message-page"><h1>Your account</h1><p>Sign in to see your saved cars on any device, follow your messages to sellers, and manage your listings.</p><div className="button-row"><Link href="/login" className="button button-primary">Sign in</Link><Link href="/login?mode=register" className="button button-outline">Create an account</Link></div></div>
      <div className="container account-install"><PwaInstallCard /></div>
      <Footer />
    </main>
  );
  const [account, membership, inquiries] = await Promise.all([getAccountData(session), getDealershipMembership(session), getBuyerInquiries(session)]);
  const sells = session.role !== "customer" || session.accountType === "individual_seller" || Boolean(membership);
  const oauthError = googleErrorMessage(search.error);
  return (
    <main id="top">
      <div className="container">
        <div className="account-head"><div><h1>{session.name}</h1><p>{[session.email, session.phone].filter(Boolean).join(", ")}</p></div><SignOutButton /></div>
        {oauthError && <p className="notice error account-notice" role="alert">{oauthError}</p>}
        {search.google === "connected" && <p className="notice success account-notice" role="status">Google is connected. You can use it to sign in next time.</p>}
        {search.welcome === "1" && <p className="notice success account-notice" role="status">Your account is ready.</p>}
        <div className="account-columns">
          <nav className="account-links" aria-label="Account">
            <AccountLink href="/favorites" title="Saved cars" detail={`${account.favorites} saved`} />
            {session.role === "admin" && <><AccountLink href="/admin" title="Marketplace admin" detail="Listings, sellers, users, and messages" /><AccountLink href="/admin/dealerships" title="Dealership reviews" detail="Check documents and approve dealerships" /></>}
            {sells && session.role !== "admin" && <AccountLink href="/dealer" title={session.role === "dealer" || membership ? "Inventory and inquiries" : "My listings and inquiries"} detail="Edit listings and answer buyers" />}
            {sells && <AccountLink href="/sell" title="List a car" detail="Start a listing or continue your draft" />}
            {membership ? <AccountLink href="/dealership" title="Dealership verification" detail={`${membership.dealership.status}. You are ${membership.role === "Owner" ? "the owner" : `on staff as ${membership.role.toLowerCase()}`}.`} /> : session.role === "dealer" && <AccountLink href="/dealership" title="Dealership verification" detail="Not started" />}
          </nav>
          <section aria-labelledby="messages-title"><h2 id="messages-title">Messages you sent</h2>
            {inquiries.length === 0 ? <p className="muted">When you message a seller while signed in, the message and any reply appear here.</p> : <ul className="inquiry-history">{inquiries.map((item) => <li key={item.id}>
              <div>{item.available ? <Link href={`/cars/${item.listingId}`}>{item.vehicle}</Link> : <span>{item.vehicle} (no longer listed)</span>}<span className="muted">{item.time}</span></div>
              <p>{item.message}</p>{item.response ? <blockquote><strong>Seller&apos;s reply</strong><p>{item.response}</p></blockquote> : <p>No reply saved on CarMart yet.</p>}
            </li>)}</ul>}
          </section>
          {!sells && <section aria-labelledby="sell-title"><h2 id="sell-title">Start selling</h2><AccountUpgrade hasPhone={Boolean(session.phone)} /></section>}
          {googleOAuthConfigured() && !session.demo && <section aria-labelledby="google-title"><h2 id="google-title">Google sign-in</h2>{account.googleConnected ? <p className="muted">Connected. You can sign in with Google.</p> : <><p className="muted account-google-note">Connect the Google account that uses {session.email}.</p><GoogleButton next="" label="Connect Google" /></>}</section>}
          <PwaInstallCard />
        </div>
      </div>
      <Footer />
    </main>
  );
}
