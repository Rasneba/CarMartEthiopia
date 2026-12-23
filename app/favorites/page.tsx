import type { Metadata } from "next";
import { FavoritesView } from "@/components/FavoritesView";
import { Footer } from "@/components/Footer";
import { getPublicVehicles } from "@/lib/repository";

export const metadata: Metadata = { title: "Saved vehicles" };
export const dynamic = "force-dynamic";

export default async function FavoritesPage() {
  const vehicles = await getPublicVehicles();
  return <main id="top"><FavoritesView vehicles={vehicles} /><Footer /></main>;
}
