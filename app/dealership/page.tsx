import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AccountUpgrade } from "@/components/AccountUpgrade";
import { DealershipDashboard } from "@/components/DealershipDashboard";
import { DealershipOnboarding } from "@/components/DealershipOnboarding";
import { Footer } from "@/components/Footer";
import { getSession } from "@/lib/auth";
import { getDealershipWorkspace } from "@/lib/dealerships";
import { faydaConfigured } from "@/lib/fayda";
import { getDealerData } from "@/lib/repository";

export const metadata: Metadata = { title: "Dealership verification", robots: { index: false } };
export const dynamic = "force-dynamic";

export default async function DealershipPage() {
  const session = await getSession();
  if (!session) redirect("/login?next=/dealership");
  const workspace = await getDealershipWorkspace(session);
  if (workspace) {
    const { inquiries } = await getDealerData(session);
    return <main id="top"><DealershipDashboard initialWorkspace={workspace} newInquiries={inquiries.filter((inquiry) => inquiry.status === "New").length} /></main>;
  }
  if (session.role === "admin") redirect("/admin/dealerships");
  const registering = session.role === "dealer";
  return <main id="top">
    <div className="container wizard-page">
      <div className="wizard-intro"><h1>Register your dealership</h1><p>{registering ? "Have your trade certificate, trade license, and TIN certificate ready. CarMart staff check them before your listings go live." : "This account is set up for buying. Change it to a dealership account to continue. Your saved cars and messages stay."}</p></div>
      {registering ? <DealershipOnboarding defaultName={session.name} defaultEmail={session.email} defaultPhone={session.phone || ""} faydaConfigured={faydaConfigured()} />
        : session.role === "customer" ? <><AccountUpgrade only="dealer" hasPhone={Boolean(session.phone)} /><p className="muted staff-note">Joining a dealership as staff? Ask the owner to add your phone number, then open <Link href="/account">your account</Link>.</p></>
        : <p className="notice">Your account is a private seller account. To register a dealership, contact CarMart or use a separate dealership account.</p>}
    </div>
    <Footer />
  </main>;
}
