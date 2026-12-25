import type { Metadata } from "next";
import { Suspense } from "react";
import { Footer } from "@/components/Footer";
import { InventoryView } from "@/components/InventoryView";
import { LoadingState } from "@/components/LoadingState";
import { getPublicVehicles } from "@/lib/repository";
import { toCardVehicle } from "@/lib/search";

export const metadata: Metadata = { title: "Cars for sale in Ethiopia", description: "Browse new and used cars for sale in Ethiopia. Filter by make, model, price in birr, year, mileage, and location.", alternates: { canonical: "/cars" } };
export const dynamic = "force-dynamic";

export default async function CarsPage() {
  const vehicles = (await getPublicVehicles()).map(toCardVehicle);
  return <main id="top"><Suspense fallback={<div className="container"><LoadingState /></div>}><InventoryView vehicles={vehicles} /></Suspense><Footer /></main>;
}
