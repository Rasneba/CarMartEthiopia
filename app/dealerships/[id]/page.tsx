import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, MessageCircle, Phone } from "lucide-react";
import { DealerLogo } from "@/components/DealershipCard";
import { DealershipBadge } from "@/components/DealershipBadge";
import { EmptyState } from "@/components/EmptyState";
import { Footer } from "@/components/Footer";
import { SectionHeader } from "@/components/SectionHeader";
import { SpecificationList } from "@/components/SpecificationList";
import { VehicleCard } from "@/components/VehicleCard";
import { getPublicDealership, getPublicVehicles } from "@/lib/repository";
import { sortVehicles, toCardVehicle } from "@/lib/search";

export const dynamic = "force-dynamic";
type Props = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const dealer = await getPublicDealership((await params).id);
  if (!dealer) return { title: "Dealership not found" };
  return { title: dealer.name, description: `${dealer.name}, ${dealer.area}. ${dealer.listings} ${dealer.listings === 1 ? "car" : "cars"} for sale on CarMart Ethiopia.`, alternates: { canonical: `/dealerships/${dealer.id}` } };
}

export default async function DealershipProfilePage({ params }: Props) {
  const dealer = await getPublicDealership((await params).id);
  if (!dealer) notFound();
  const vehicles = sortVehicles((await getPublicVehicles()).filter((vehicle) => vehicle.seller.id === dealer.id), "newest");
  return (
    <main id="top">
      <div className="container detail-breadcrumb"><Link href="/dealerships"><ArrowLeft size={17} aria-hidden="true" />All dealerships</Link></div>
      {dealer.cover && <div className="dealer-cover"><Image src={dealer.cover} alt="" fill priority sizes="100vw" unoptimized /></div>}
      <div className="container">
        <div className="dealer-profile-head">
          <div className="dealer-profile-id"><DealerLogo dealer={dealer} /><div><h1>{dealer.name}</h1><p className="muted">{dealer.area}</p><DealershipBadge badge={dealer.badge} /></div></div>
          {(dealer.phone || dealer.whatsapp) && <div className="dealer-profile-actions">
            {dealer.phone && <a className="button button-primary" href={`tel:${dealer.phone.replace(/\s/g, "")}`}><Phone size={18} aria-hidden="true" />Call</a>}
            {dealer.whatsapp && <a className="button button-outline" href={`https://wa.me/${dealer.whatsapp}`} target="_blank" rel="noreferrer"><MessageCircle size={18} aria-hidden="true" />WhatsApp</a>}
          </div>}
        </div>
        <section className="dealer-profile-info" aria-label="About this dealership">
          <div><h2>About</h2>{dealer.description ? <p>{dealer.description}</p> : <p className="muted">This dealership has not added a description.</p>}{!dealer.badge && <p className="notice dealer-status">This dealership has not completed CarMart verification.</p>}</div>
          <div><h2>Contact</h2><SpecificationList items={[["Area", dealer.area], ["Address", dealer.address], ["Phone", dealer.phone], ["Email", dealer.email], ...dealer.branches.map((branch): [string, string] => [branch.name, [branch.address, branch.phone].filter(Boolean).join(". ")])]} /></div>
        </section>
        <section className="dealer-stock" aria-labelledby="stock-title">
          <SectionHeader id="stock-title" title={`${vehicles.length} ${vehicles.length === 1 ? "car" : "cars"} for sale`} href={vehicles.length > 12 ? `/cars?seller=${encodeURIComponent(dealer.name)}` : undefined} linkLabel="Filter this stock" />
          {vehicles.length ? <div className="vehicle-grid">{vehicles.slice(0, 12).map((vehicle) => <VehicleCard key={vehicle.id} vehicle={toCardVehicle(vehicle)} />)}</div> : <EmptyState title="No cars for sale right now" action={<Link href="/cars" className="button button-dark">Browse all cars</Link>}>Check back later, or see what other sellers have.</EmptyState>}
        </section>
      </div>
      <Footer />
    </main>
  );
}
