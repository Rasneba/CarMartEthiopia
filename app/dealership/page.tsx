import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowRight, Building2, ShieldCheck } from "lucide-react";
import { DealershipDashboard } from "@/components/DealershipDashboard";
import { DealershipOnboarding } from "@/components/DealershipOnboarding";
import { Footer } from "@/components/Footer";
import { getSession } from "@/lib/auth";
import { getDealershipWorkspace } from "@/lib/dealerships";
import { getDealerData } from "@/lib/repository";

export const metadata: Metadata = { title: "Dealership verification", description: "Verify an Ethiopian dealership, manage staff and branches, upload private KYB documents, and track administrative review." };
export const dynamic = "force-dynamic";

export default async function DealershipPage() {
  const session = await getSession();
  if (!session) redirect("/login?next=/dealership");
  const workspace = await getDealershipWorkspace(session);
  if (workspace) {
    let inventory: Awaited<ReturnType<typeof getDealerData>>["inventory"] = [];
    let inquiries: Awaited<ReturnType<typeof getDealerData>>["inquiries"] = [];
    try {
      const data = await getDealerData(session);
      inventory = data.inventory;
      inquiries = data.inquiries;
    } catch {
      inventory = [];
      inquiries = [];
    }
    return <main id="top"><DealershipDashboard initialWorkspace={workspace} inventory={inventory} inquiries={inquiries} /></main>;
  }
  if (session.role === "dealer") {
    return <main id="top">
      <section className="simple-hero kyb-hero"><div className="container"><p className="eyebrow">DEALERSHIP VERIFICATION</p><h1>Register your <em>dealership.</em></h1><p>Complete business verification to build trust with buyers, publish inventory as a verified dealership, and manage your team and branches.</p><div className="kyb-hero-points"><span><ShieldCheck size={16} /> Private document handling</span><span><Building2 size={16} /> Staff and branch management</span><span><ArrowRight size={16} /> Administrative review tracking</span></div></div></section>
      <div className="container kyb-onboarding-container"><DealershipOnboarding defaultName={session.name} defaultEmail={session.email} defaultPhone={session.phone || ""} /></div>
      <Footer />
    </main>;
  }
  return <main id="top">
    <section className="simple-hero kyb-hero"><div className="container"><p className="eyebrow">DEALERSHIP VERIFICATION</p><h1>{session.role === "admin" ? "Review dealerships in the admin workspace." : "Dealership access requires a dealer account."}</h1><p>{session.role === "admin" ? "Business verification cases, private documents, and branch badges are managed from the admin dealerships console." : "Sign in with a dealer account to register a dealership, or ask your dealership owner to add your existing account as staff."}</p><div className="account-login-actions">{session.role === "admin" ? <Link href="/admin/dealerships" className="button button-brass">Open dealership review <ArrowRight size={17} /></Link> : <><Link href="/login?next=/dealership" className="button button-brass">Dealer sign in <ArrowRight size={17} /></Link><Link href="/account" className="button button-ghost">Back to account</Link></>}</div></div></section>
    <Footer />
  </main>;
}
