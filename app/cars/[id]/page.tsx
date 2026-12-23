import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, BadgeCheck, CalendarDays, Check, Fuel, Gauge, MapPin, Settings2, ShieldCheck, Users } from "lucide-react";
import { Footer } from "@/components/Footer";
import { VehicleGallery } from "@/components/VehicleGallery";
import { VehicleCard } from "@/components/VehicleCard";
import { ContactActions } from "@/components/ContactActions";
import { MARKETPLACE_NOTICE, formatMileage, formatPrice } from "@/lib/vehicles";
import { getDemoSession } from "@/lib/auth";
import { getPublicVehicles, getVehicleForActor } from "@/lib/repository";
import { CONTACT } from "@/lib/contact";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  const vehicle = await getVehicleForActor(id, await getDemoSession());
  if (!vehicle) return { title: "Vehicle not found" };
  return { title: `${vehicle.year} ${vehicle.brand} ${vehicle.model}`, description: `${vehicle.brand} ${vehicle.model} in ${vehicle.location}. ${formatPrice(vehicle.price)}, ${formatMileage(vehicle.mileage)}. Listing on CarMart Ethiopia.`, openGraph: { images: [vehicle.images[0]] } };
}

export default async function VehicleDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const actor = await getDemoSession();
  const vehicle = await getVehicleForActor(id, actor);
  if (!vehicle) notFound();
  const publicVehicles = await getPublicVehicles();
  const name = `${vehicle.brand} ${vehicle.model}`;
  const similar = publicVehicles.filter((item) => item.id !== vehicle.id && (item.type === vehicle.type || item.brand === vehicle.brand)).slice(0, 3);
  const specifications = [
    { label: "Year", value: String(vehicle.year), icon: CalendarDays },
    { label: "Mileage", value: formatMileage(vehicle.mileage), icon: Gauge },
    { label: "Transmission", value: vehicle.transmission, icon: Settings2 },
    { label: "Fuel", value: vehicle.fuel, icon: Fuel },
  ];
  const technical = [["Brand", vehicle.brand], ["Model", vehicle.model], ["Engine", vehicle.engine], ["Drivetrain", vehicle.drivetrain], ["Exterior color", vehicle.color], ["Seats", String(vehicle.seats)], ["Condition", vehicle.condition], ["Location", vehicle.location]];
  return (
    <main className="detail-page" id="top">
      <div className="container detail-breadcrumb"><Link href="/cars"><ArrowLeft size={17} /> Back to vehicles</Link><span>Listing / {vehicle.id}</span></div>
      {(vehicle.status !== "Active" || vehicle.moderationStatus !== "Approved") && <div className="container demo-notice" role="status">Authorized preview · this listing is {(vehicle.moderationStatus || "pending").toLowerCase()} and {(vehicle.status || "unavailable").toLowerCase()}. It is not visible in the public catalog.</div>}
      <VehicleGallery vehicle={vehicle} />
      <div className="container detail-layout">
        <div className="detail-main">
          <section className="detail-heading">
            <div className="detail-badges"><span>{vehicle.condition === "Certified pre-owned" ? "Certified" : vehicle.condition}</span>{vehicle.seller.verified && <span><BadgeCheck size={14} /> {vehicle.seller.badge || "Verified seller"}</span>}</div>
            <h1>{vehicle.year} {vehicle.brand}<br /><em>{vehicle.model}</em></h1>
            <p className="detail-location"><MapPin size={17} /> {vehicle.location}</p>
            <p className="detail-price">{formatPrice(vehicle.price, vehicle.priceOnRequest)}</p><span className="price-note">{vehicle.priceOnRequest ? "Price on request" : "Seller-listed price · Ethiopian Birr"}</span>
          </section>
          <section className="key-specs" aria-label="Important specifications">{specifications.map(({ label, value, icon: Icon }) => <div key={label}><Icon size={20} /><span>{label}</span><strong>{value}</strong></div>)}</section>
          <section className="detail-section"><p className="eyebrow">OVERVIEW</p><h2>The details</h2><p className="detail-description">{vehicle.description}</p></section>
          <section className="detail-section"><p className="eyebrow">UNDER THE SURFACE</p><h2>Technical specifications</h2><dl className="technical-list">{technical.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl></section>
          <section className="detail-section"><p className="eyebrow">EVERY DETAIL CONSIDERED</p><h2>Features & equipment</h2><ul className="feature-list">{vehicle.features.map((feature) => <li key={feature}><Check size={16} />{feature}</li>)}</ul></section>
          <section className="detail-section seller-section">
            <p className="eyebrow">MEET THE SELLER</p><h2>Seller information</h2>
            <div className="seller-card"><div className="seller-card-header"><span className="seller-avatar">{vehicle.seller.name.split(" ").map((word) => word[0]).join("").slice(0, 2)}</span><div><h3>{vehicle.seller.name}</h3><p>{vehicle.seller.kind} · Since {vehicle.seller.memberSince}{vehicle.seller.badge ? ` · ${vehicle.seller.badge}` : ""}</p></div>{vehicle.seller.verified && <BadgeCheck size={23} />}</div><div className="seller-assurances"><span><ShieldCheck size={17} /> {vehicle.seller.badge || "Identity reviewed"}</span><span><Users size={17} /> {vehicle.seller.responseTime}</span></div><p className="seller-demo-note">Contact {vehicle.seller.whatsapp || vehicle.seller.phone ? vehicle.seller.name : "CarMart Ethiopia"} directly: <a href={vehicle.seller.whatsapp ? `https://wa.me/${vehicle.seller.whatsapp}` : CONTACT.whatsappUrl} target="_blank" rel="noreferrer">WhatsApp {vehicle.seller.phone || CONTACT.phoneDisplay}</a> · <a href={vehicle.seller.phone ? `tel:${vehicle.seller.phone}` : CONTACT.phoneHref}>Call {vehicle.seller.phone || CONTACT.phoneDisplay}</a> · <a href={CONTACT.telegramUrl} target="_blank" rel="noreferrer">Telegram {CONTACT.telegramHandle}</a> · <a href={CONTACT.instagramUrl} target="_blank" rel="noreferrer">Instagram {CONTACT.instagramHandle}</a>. Always verify the seller and vehicle independently.</p><ContactActions vehicle={vehicle} className="seller-contact-desktop" /></div>
          </section>
          <section className="detail-section location-section"><p className="eyebrow">WHERE TO FIND IT</p><h2>Vehicle location</h2><div className="location-card"><div className="map-pattern" aria-hidden="true"><span /><span /><span /><i><MapPin size={26} /></i></div><div><h3>{vehicle.location}</h3><p>Exact address and viewing instructions are shared only after seller authorization.</p><a href={`https://www.openstreetmap.org/search?query=${encodeURIComponent(vehicle.location)}`} target="_blank" rel="noreferrer">View general area on OpenStreetMap</a></div></div></section>
        </div>
        <aside className="detail-sidebar"><div className="sidebar-price-card"><span>Listed price</span><strong>{formatPrice(vehicle.price, vehicle.priceOnRequest)}</strong><p>Interested in this {vehicle.model}?</p><ContactActions vehicle={vehicle} /><small>Inquiries are saved privately · no automatic call or external message</small></div><div className="sidebar-trust"><ShieldCheck size={23} /><h3>Buy with confidence</h3><p>Review the vehicle history, inspect it in person, and verify ownership documents before making any payment.</p></div></aside>
      </div>
      <section className="similar-section"><div className="container"><div className="section-header"><div><p className="eyebrow">KEEP EXPLORING</p><h2>Similar vehicles</h2></div><Link href="/cars" className="text-link">View all</Link></div><div className="similar-grid">{similar.map((item) => <VehicleCard vehicle={item} key={item.id} />)}</div></div></section>
      <div className="container detail-demo-note">{MARKETPLACE_NOTICE}</div>
      <Footer />
      <div className="mobile-contact-bar"><ContactActions vehicle={vehicle} /></div>
    </main>
  );
}
