import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  const base = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";
  // "/dealer" also covers "/dealership". The longer "/dealerships" rule wins for the public pages.
  return { rules: { userAgent: "*", allow: ["/", "/cars", "/search", "/dealerships"], disallow: ["/api/", "/admin", "/dealer", "/account", "/login", "/sell", "/favorites"] }, sitemap: `${base}/sitemap.xml` };
}
