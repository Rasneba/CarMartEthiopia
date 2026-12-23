import type { MetadataRoute } from "next";
import { getPublicVehicles } from "@/lib/repository";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";
  const vehicles = await getPublicVehicles();
  return [
    { url: base, changeFrequency: "daily", priority: 1 },
    { url: `${base}/cars`, changeFrequency: "hourly", priority: 0.9 },
    { url: `${base}/search`, changeFrequency: "weekly", priority: 0.7 },
    ...vehicles.map((vehicle) => ({ url: `${base}/cars/${vehicle.id}`, lastModified: new Date(vehicle.createdAt), changeFrequency: "daily" as const, priority: 0.8 })),
  ];
}
