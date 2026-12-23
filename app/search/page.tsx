import type { Metadata } from "next";
import { Suspense } from "react";
import { SearchExperience } from "@/components/SearchExperience";
import { Footer } from "@/components/Footer";
import { getPublicVehicles } from "@/lib/repository";

export const metadata: Metadata = { title: "Search vehicles", description: "Find your next vehicle by brand, model, price, year, location, and condition." };
export const dynamic = "force-dynamic";

export default async function SearchPage() {
  const catalog = await getPublicVehicles();
  return <main id="top"><Suspense fallback={<div className="container page-loading">Loading search…</div>}><SearchExperience catalog={catalog} /></Suspense><Footer /></main>;
}
