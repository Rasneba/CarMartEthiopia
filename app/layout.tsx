import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import "./globals.css";
import { Header } from "@/components/Header";
import { BottomNav } from "@/components/BottomNav";
import { FavoritesProvider } from "@/components/FavoritesProvider";
import { ServiceWorkerRegister } from "@/components/ServiceWorkerRegister";
import { getDemoSession } from "@/lib/auth";

const manrope = localFont({
  src: [{ path: "./fonts/manrope-latin-variable.woff2", weight: "200 800", style: "normal" }],
  variable: "--font-manrope",
  display: "swap",
  preload: false,
  fallback: ["Arial", "sans-serif"],
  adjustFontFallback: "Arial",
});

const newsreader = localFont({
  src: [
    { path: "./fonts/newsreader-latin-variable.woff2", weight: "200 800", style: "normal" },
    { path: "./fonts/newsreader-latin-variable-italic.woff2", weight: "200 800", style: "italic" },
  ],
  variable: "--font-newsreader",
  display: "swap",
  preload: false,
  fallback: ["Georgia", "serif"],
  adjustFontFallback: "Times New Roman",
});

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000"),
  title: { default: "CarMart Ethiopia | Exceptional cars, thoughtfully found", template: "%s | CarMart Ethiopia" },
  description: "Discover exceptional vehicles from verified sellers across Ethiopia. Clear ETB pricing, detailed listings, and a premium mobile-first marketplace.",
  applicationName: "CarMart Ethiopia",
  appleWebApp: { capable: true, statusBarStyle: "black-translucent", title: "CarMart Ethiopia" },
  formatDetection: { telephone: false },
  icons: { icon: "/icons/icon-192.png", apple: "/icons/apple-touch-icon.png" },
  openGraph: { title: "CarMart Ethiopia", description: "Exceptional cars. Thoughtfully found.", type: "website", images: ["/images/hero-g-wagon.jpg"] },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f7f5ef" },
    { media: "(prefers-color-scheme: dark)", color: "#0e2f25" },
  ],
};

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const session = await getDemoSession();
  return (
    <html lang="en" className={`${manrope.variable} ${newsreader.variable}`}>
      <body>
        <FavoritesProvider initialUser={session ? { subject: session.subject, role: session.role } : null}>
          <a className="skip-link" href="#main-content">Skip to main content</a>
          <Header />
          <div className="site-main" id="main-content" tabIndex={-1}>{children}</div>
          <BottomNav />
          <ServiceWorkerRegister />
        </FavoritesProvider>
      </body>
    </html>
  );
}
