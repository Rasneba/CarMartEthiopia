import type { Metadata } from "next";
import { Suspense } from "react";
import { Footer } from "@/components/Footer";
import { SearchExperience } from "@/components/SearchExperience";
import { getPublicVehicles } from "@/lib/repository";
import { toCardVehicle } from "@/lib/search";

export const metadata: Metadata = { title: "Search cars", description: "Search cars for sale in Ethiopia by make, model, price, year, mileage, fuel, transmission, and location." };
export const dynamic = "force-dynamic";

export default async function SearchPage() {
  const catalog = (await getPublicVehicles()).map(toCardVehicle);
  return <main id="top"><Suspense fallback={<div className="container page-intro">Loading search</div>}><SearchExperience catalog={catalog} /></Suspense><Footer /></main>;
}
