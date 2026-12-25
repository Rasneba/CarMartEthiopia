import type { Metadata } from "next";
import Link from "next/link";
import { DealershipCard } from "@/components/DealershipCard";
import { EmptyState } from "@/components/EmptyState";
import { Footer } from "@/components/Footer";
import { getPublicDealerships } from "@/lib/repository";

export const metadata: Metadata = { title: "Car dealerships in Ethiopia", description: "Dealerships with cars for sale on CarMart Ethiopia, with their verification status and current stock.", alternates: { canonical: "/dealerships" } };
export const dynamic = "force-dynamic";

export default async function DealershipsPage() {
  const dealerships = await getPublicDealerships();
  return (
    <main id="top">
      <div className="container dealerships-page">
        <div className="page-intro"><h1>Dealerships</h1><p>A verified badge means CarMart approved the business&apos;s trade license, TIN, and representative, and that approval is still current. A dealership without the badge has not completed the review.</p></div>
        {dealerships.length ? <div className="dealer-list">{dealerships.map((dealer) => <DealershipCard key={dealer.id} dealer={dealer} />)}</div> : <EmptyState title="No dealerships yet" action={<Link href="/cars" className="button button-dark">Browse cars</Link>}>Dealerships appear here after CarMart approves them.</EmptyState>}
        <p className="dealerships-cta">Do you run a dealership? <Link href="/dealership" className="text-link">Register it</Link></p>
      </div>
      <Footer />
    </main>
  );
}
