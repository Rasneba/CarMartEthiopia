import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "CarMart Ethiopia",
    short_name: "CarMart",
    description: "New and used cars for sale in Ethiopia, priced in birr.",
    start_url: "/?source=pwa",
    scope: "/",
    display: "standalone",
    orientation: "portrait-primary",
    background_color: "#f7f7f5",
    theme_color: "#ffffff",
    categories: ["shopping", "automotive"],
    lang: "en",
    dir: "ltr",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    shortcuts: [
      { name: "Browse cars", url: "/cars", icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }] },
      { name: "List your car", url: "/sell", icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }] },
    ],
  };
}
