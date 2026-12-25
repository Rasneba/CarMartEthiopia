import type { Metadata } from "next";
import { FavoritesView } from "@/components/FavoritesView";
import { Footer } from "@/components/Footer";
import { getPublicVehicles } from "@/lib/repository";
import { toCardVehicle } from "@/lib/search";

export const metadata: Metadata = { title: "Saved cars" };
export const dynamic = "force-dynamic";

export default async function FavoritesPage() {
  const vehicles = (await getPublicVehicles()).map(toCardVehicle);
  return <main id="top"><FavoritesView vehicles={vehicles} /><Footer /></main>;
}
