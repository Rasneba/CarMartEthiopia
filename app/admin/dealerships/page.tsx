import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AdminDealerships } from "@/components/AdminDealerships";
import { requireRole } from "@/lib/auth";
import { getAdminDealerships } from "@/lib/dealerships";

export const metadata: Metadata = { title: "Admin dealership verification" };
export const dynamic = "force-dynamic";

export default async function AdminDealershipsPage() {
  const session = await requireRole("admin");
  if (!session) redirect("/login?next=/admin/dealerships");
  const dealerships = await getAdminDealerships(session);
  return <main id="top"><AdminDealerships initialDealerships={dealerships} /></main>;
}
