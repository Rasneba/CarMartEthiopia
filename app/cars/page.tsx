import type { Metadata } from "next";
import { Suspense } from "react";
import { InventoryView } from "@/components/InventoryView";
import { Footer } from "@/components/Footer";
import { VehicleCardSkeleton } from "@/components/VehicleCard";
import { getPublicVehicles } from "@/lib/repository";

export const metadata: Metadata = { title: "Explore exceptional vehicles", description: "Search premium vehicles across Ethiopia with clear ETB pricing, verified sellers, and flexible filters." };
export const dynamic = "force-dynamic";

export default async function CarsPage() {
  const vehicles = await getPublicVehicles();
  return <main className="inventory-page" id="top"><Suspense fallback={<div className="container inventory-grid" aria-label="Loading vehicles">{Array.from({ length: 6 }, (_, index) => <VehicleCardSkeleton key={index} />)}</div>}><InventoryView vehicles={vehicles} /></Suspense><Footer /></main>;
}
