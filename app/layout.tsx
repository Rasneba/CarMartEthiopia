import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import "./globals.css";
import { Header } from "@/components/Header";
import { BottomNav } from "@/components/BottomNav";
import { FavoritesProvider } from "@/components/FavoritesProvider";
import { ServiceWorkerRegister } from "@/components/ServiceWorkerRegister";
import { getSession } from "@/lib/auth";

const manrope = localFont({
  src: [{ path: "./fonts/manrope-latin-variable.woff2", weight: "200 800", style: "normal" }],
  variable: "--font-manrope",
  display: "swap",
  preload: false,
  fallback: ["Arial", "sans-serif"],
  adjustFontFallback: "Arial",
});

const inter = localFont({
  src: [{ path: "./fonts/inter-latin-variable.woff2", weight: "100 900", style: "normal" }],
  variable: "--font-inter",
  display: "swap",
  preload: false,
  fallback: ["Arial", "sans-serif"],
  adjustFontFallback: "Arial",
});

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000"),
  title: { default: "CarMart Ethiopia | Cars for sale in Ethiopia", template: "%s | CarMart Ethiopia" },
  description: "New and used cars for sale in Ethiopia, priced in birr. Compare photos, specifications, and mileage, then contact the seller yourself.",
  applicationName: "CarMart Ethiopia",
  appleWebApp: { capable: true, statusBarStyle: "default", title: "CarMart Ethiopia" },
  formatDetection: { telephone: false },
  icons: { icon: "/icons/icon-192.png", apple: "/icons/apple-touch-icon.png" },
  openGraph: { title: "CarMart Ethiopia", description: "New and used cars for sale in Ethiopia, priced in birr.", type: "website", images: ["/images/hero-g-wagon.jpg"] },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#ffffff",
};

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const session = await getSession();
  return (
    <html lang="en" className={`${manrope.variable} ${inter.variable}`}>
      <body>
        <FavoritesProvider initialUser={session ? { subject: session.subject, role: session.role } : null}>
          <a className="skip-link" href="#main-content">Skip to main content</a>
          <Header user={session ? { role: session.role, accountType: session.accountType } : null} />
          <div className="site-main" id="main-content" tabIndex={-1}>{children}</div>
          <BottomNav />
          <ServiceWorkerRegister />
        </FavoritesProvider>
      </body>
    </html>
  );
}
