import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, MapPin } from "lucide-react";
import { ContactActions } from "@/components/ContactActions";
import { Footer } from "@/components/Footer";
import { PriceDisplay } from "@/components/PriceDisplay";
import { SectionHeader } from "@/components/SectionHeader";
import { SellerProfile } from "@/components/SellerProfile";
import { SpecificationList } from "@/components/SpecificationList";
import { VehicleCard } from "@/components/VehicleCard";
import { VehicleGallery } from "@/components/VehicleGallery";
import { ViewCounter } from "@/components/ViewCounter";
import { getSession } from "@/lib/auth";
import { getPublicVehicles, getVehicleForActor } from "@/lib/repository";
import { toCardVehicle } from "@/lib/search";
import { formatDate, formatPrice, locationLabel, mileageLabel, statedColor, statedFeatures, statedSeats, vehicleTitle } from "@/lib/vehicles";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  const vehicle = await getVehicleForActor(id, await getSession());
  if (!vehicle) return { title: "This car is no longer available" };
  const title = vehicleTitle(vehicle);
  const description = `${title} for sale in ${locationLabel(vehicle.location)}. ${formatPrice(vehicle.price, vehicle.priceOnRequest)}. ${mileageLabel(vehicle)}, ${vehicle.transmission.toLowerCase()}, ${vehicle.fuel.toLowerCase()}.`;
  return { title, description, alternates: { canonical: `/cars/${vehicle.id}` }, openGraph: { title, description, images: [vehicle.images[0]] } };
}

export default async function VehicleDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const vehicle = await getVehicleForActor(id, await getSession());
  if (!vehicle) notFound();
  const published = vehicle.status === "Active" && vehicle.moderationStatus === "Approved";
  const others = (await getPublicVehicles()).filter((item) => item.id !== vehicle.id);
  const closeness = (item: typeof vehicle) => (item.brand === vehicle.brand ? 0 : 2) + (item.model === vehicle.model ? 0 : 1) + (item.type === vehicle.type ? 0 : 2) + Math.min(1.5, Math.abs(item.price - vehicle.price) / Math.max(vehicle.price, 1));
  const similar = others.filter((item) => item.type === vehicle.type || item.brand === vehicle.brand).sort((a, b) => closeness(a) - closeness(b)).slice(0, 4);
  const features = statedFeatures(vehicle);
  const title = vehicleTitle(vehicle);
  return (
    <main className="detail-page" id="top">
      <div className="container detail-breadcrumb"><Link href="/cars"><ArrowLeft size={17} aria-hidden="true" />All cars</Link></div>
      {!published && <div className="container detail-preview"><p className="notice warning" role="status">Only you and CarMart staff can see this page. The listing is {(vehicle.moderationStatus || "pending").toLowerCase()} and marked {(vehicle.status || "unavailable").toLowerCase()}.</p></div>}
      <div className="container detail-layout">
        <VehicleGallery vehicle={vehicle} />
        <aside className="detail-panel" aria-label="Price and contact">
          <h1>{title}</h1>
          <p><PriceDisplay price={vehicle.price} onRequest={vehicle.priceOnRequest} className="detail-price" /></p>
          <p className="detail-location"><MapPin size={17} aria-hidden="true" />{locationLabel(vehicle.location)}</p>
          <span className="price-note">Listed {formatDate(vehicle.createdAt)}</span>
          <div className="key-specs"><div><span>Condition</span><strong>{vehicle.condition}</strong></div><div><span>Mileage</span><strong>{mileageLabel(vehicle).replace("Mileage not", "Not")}</strong></div><div><span>Transmission</span><strong>{vehicle.transmission}</strong></div><div><span>Fuel</span><strong>{vehicle.fuel}</strong></div></div>
          <ContactActions vehicle={vehicle} />
          <SellerProfile seller={vehicle.seller} compact />
        </aside>
        <div className="detail-main">
          <section className="detail-section"><h2>Specifications</h2><SpecificationList items={[
            ["Make", vehicle.brand], ["Model", vehicle.model], ["Trim", vehicle.trim], ["Year", vehicle.year], ["Body type", vehicle.type === "Electric" ? null : vehicle.type],
            ["Engine", vehicle.engine], ["Drivetrain", vehicle.drivetrain], ["Exterior color", statedColor(vehicle)], ["Interior color", vehicle.interiorColor], ["Seats", statedSeats(vehicle)],
            ["Import and duty", vehicle.importStatus], ["Registration", vehicle.registrationStatus],
          ]} /></section>
          <section className="detail-section"><h2>Seller&apos;s description</h2><p className="detail-description">{vehicle.description}</p></section>
          {features.length > 0 && <section className="detail-section"><h2>Features</h2><ul className="feature-list">{features.map((feature) => <li key={feature}>{feature}</li>)}</ul></section>}
          <section className="detail-section"><h2>Seller</h2><SellerProfile seller={vehicle.seller} /></section>
          <section className="detail-section"><h2>Location</h2><p>{locationLabel(vehicle.location)}</p><p className="muted">Ask the seller where the car can be seen.</p><a className="text-link" href={`https://www.openstreetmap.org/search?query=${encodeURIComponent(`${locationLabel(vehicle.location)}, Ethiopia`)}`} target="_blank" rel="noreferrer">Find this area on a map</a></section>
          <section className="detail-section"><h2>Before you pay</h2><ul className="check-list"><li>See the car in person and test drive it.</li><li>Match the chassis and engine numbers with the ownership book (libre).</li><li>Ask for customs, tax, and any loan clearance documents.</li><li>Pay when ownership is transferred, not before.</li></ul></section>
        </div>
      </div>
      {similar.length > 0 && <section className="similar-section"><div className="container"><SectionHeader title="Similar cars" href={`/cars?type=${encodeURIComponent(vehicle.type)}`} /><div className="vehicle-grid four">{similar.map((item) => <VehicleCard vehicle={toCardVehicle(item)} key={item.id} />)}</div></div></section>}
      <Footer />
      <div className="mobile-contact-bar"><ContactActions vehicle={vehicle} /></div>
      {published && <ViewCounter id={vehicle.id} />}
    </main>
  );
}
