import type { Metadata } from "next";
import Link from "next/link";
import { AccountUpgrade } from "@/components/AccountUpgrade";
import { Footer } from "@/components/Footer";
import { ListingForm, type ListingSeller } from "@/components/ListingForm";
import { getSession } from "@/lib/auth";
import { getDealershipMembership } from "@/lib/dealerships";
import { getActorSeller } from "@/lib/repository";

export const metadata: Metadata = { title: "List your car", description: "List your car for sale in Ethiopia from your phone. Add photos, a price in birr, and the details buyers ask about.", alternates: { canonical: "/sell" } };
export const dynamic = "force-dynamic";

export default async function SellPage() {
  const session = await getSession();
  const membership = session ? await getDealershipMembership(session) : null;
  const canSubmit = Boolean(session && (session.role === "dealer" || session.role === "admin" || session.accountType === "individual_seller" || membership));
  const profile = session && canSubmit ? await getActorSeller(session) : null;
  const isDealership = Boolean(membership) || profile?.kind === "Dealership" || (session?.role === "dealer" && !profile);
  const seller: ListingSeller = {
    kind: isDealership ? "Dealership" : "Private seller",
    name: profile?.name || membership?.dealership.tradeName || (session?.role === "dealer" ? "" : session?.name) || "",
    phone: profile?.phone || session?.phone || "", email: profile?.email || session?.email || "",
    locked: isDealership && Boolean(profile?.phone && profile?.email),
  };
  return (
    <main id="top">
      <div className="container wizard-page">
        <div className="wizard-intro"><h1>List your car</h1><p>Your answers and photos are saved on this device as you go.</p></div>
        {!session && <p className="notice wizard-notice">You can fill this in now. To submit it, <Link href="/login?next=/sell">sign in</Link> or <Link href="/login?mode=register&next=/sell">create a seller account</Link>.</p>}
        {session && !canSubmit && <section className="upgrade-panel" aria-labelledby="upgrade-title"><h2 id="upgrade-title">Turn on selling</h2><p className="muted">Your account is set up for buying. This keeps your saved cars and messages.</p><AccountUpgrade hasPhone={Boolean(session.phone)} /></section>}
        <ListingForm seller={seller} canSubmit={canSubmit} signedIn={Boolean(session)} />
      </div>
      <Footer />
    </main>
  );
}
