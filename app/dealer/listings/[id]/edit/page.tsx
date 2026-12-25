import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { ListingForm } from "@/components/ListingForm";
import { getSession } from "@/lib/auth";
import { getListingForEdit } from "@/lib/repository";
import { vehicleTitle } from "@/lib/vehicles";

export const metadata: Metadata = { title: "Edit listing" };
export const dynamic = "force-dynamic";

export default async function EditListingPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const session = await getSession();
  if (!session) redirect(`/login?next=${encodeURIComponent(`/dealer/listings/${id}/edit`)}`);
  const listing = await getListingForEdit(session, id);
  if (!listing) notFound();
  const { vehicle } = listing;
  return (
    <main id="top">
      <div className="container detail-breadcrumb"><Link href="/dealer"><ArrowLeft size={17} aria-hidden="true" />Your listings</Link></div>
      <div className="container wizard-page">
        <div className="wizard-intro"><h1>Edit {vehicleTitle(vehicle)}</h1></div>
        <ListingForm seller={{ kind: vehicle.seller.kind, name: vehicle.seller.name, phone: "", email: "", locked: true }} listing={{ id: listing.vehicle.id, vehicle, photos: listing.photos, moderationStatus: listing.moderationStatus, moderationReason: listing.moderationReason }} />
      </div>
    </main>
  );
}
