import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AdminDashboard } from "@/components/AdminDashboard";
import { requireDemoRole } from "@/lib/auth";
import { getAdminData } from "@/lib/repository";

export const metadata: Metadata = { title: "Admin dashboard" };
export const dynamic = "force-dynamic";

export default async function AdminPage() {
  const session = await requireDemoRole("admin");
  if (!session) redirect("/login?next=/admin");
  const data = await getAdminData(session);
  return <main id="top"><AdminDashboard initialListings={data.listings} initialDealers={data.dealers} initialUsers={data.users} initialInquiries={data.inquiries} /></main>;
}
