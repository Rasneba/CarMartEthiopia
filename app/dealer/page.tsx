import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { DealerDashboard } from "@/components/DealerDashboard";
import { getSession } from "@/lib/auth";
import { canAccessDealerWorkspace } from "@/lib/dealerships";
import { getDealerData } from "@/lib/repository";

export const metadata: Metadata = { title: "Your listings" };
export const dynamic = "force-dynamic";

export default async function DealerPage() {
  const session = await getSession();
  if (!session || !(await canAccessDealerWorkspace(session))) redirect("/login?next=/dealer");
  const data = await getDealerData(session);
  return <main id="top"><DealerDashboard mode={session.role === "admin" ? "admin" : session.role === "dealer" || data.membershipRole ? "dealer" : "private"} initialInventory={data.inventory} initialInquiries={data.inquiries} sellerName={data.sellerName} initialSeller={data.seller} membershipRole={data.membershipRole} initialStaff={data.staff} /></main>;
}
