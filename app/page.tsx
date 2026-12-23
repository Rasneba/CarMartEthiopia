import Image from "next/image";
import Link from "next/link";
import { ArrowRight, ArrowUpRight, BadgeCheck, Check, ChevronRight, Gauge, MapPin, Search, ShieldCheck, Sparkles, Star } from "lucide-react";
import { QuickSearch } from "@/components/QuickSearch";
import { SectionHeader } from "@/components/SectionHeader";
import { VehicleCarousel } from "@/components/VehicleCarousel";
import { VehicleCard } from "@/components/VehicleCard";
import { Footer } from "@/components/Footer";
import { getPublicDealerships, getPublicVehicles } from "@/lib/repository";

const categories = [
  { name: "SUV", note: "Space for every journey", image: "/images/vehicle-range-rover.jpg", href: "/cars?type=SUV" },
  { name: "Sedan", note: "Refined every day", image: "/images/vehicle-sedan.jpg", href: "/cars?type=Sedan" },
  { name: "Coupe", note: "Pure driving pleasure", image: "/images/vehicle-porsche.jpg", href: "/cars?type=Coupe" },
  { name: "Certified", note: "Inspected with confidence", image: "/images/vehicle-lexus.jpg", href: "/cars?condition=Certified+pre-owned" },
];

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const vehicles = await getPublicVehicles();
  const dealerships = await getPublicDealerships();
  const brands = [...new Set(vehicles.map((vehicle) => vehicle.brand))].sort();
  const featured = vehicles.filter((vehicle) => vehicle.featured);
  const latest = [...vehicles].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 3);
  return (
    <main id="top">
      <section className="hero" aria-labelledby="hero-title">
        <div className="hero-media">
          <Image src="/images/hero-g-wagon.jpg" alt="Black luxury SUV on a highland road near Addis Ababa" fill priority fetchPriority="high" sizes="(max-width: 767px) 100vw, 58vw" className="hero-image" />
          <div className="hero-media-overlay" />
          <div className="hero-image-caption"><span>Addis Ababa / Ethiopia</span><span><MapPin size={13} /> Curated inventory</span></div>
        </div>
        <div className="hero-copy">
          <p className="eyebrow hero-eyebrow">Ethiopia Luxury Motors</p>
          <h1 id="hero-title">The right car.<br /><em>Presented properly.</em></h1>
          <p className="hero-tagline">A premium marketplace for verified sellers, considered listings, and confident vehicle buying across Ethiopia.</p>
          <div className="hero-buttons"><Link href="#quick-search" className="button button-primary"><Search size={18} /> Search inventory</Link><Link href="/sell" className="button button-ghost">List a vehicle <ArrowUpRight size={17} /></Link></div>
          <div className="hero-trust" aria-label="Marketplace benefits"><span><ShieldCheck size={17} /> Verified sellers</span><span><Sparkles size={16} /> Curated listings</span><span><Check size={17} /> Clear ETB pricing</span></div>
        </div>
      </section>

      <div className="container quick-search-wrap"><QuickSearch brands={brands} /></div>

      <section className="section featured-section" aria-labelledby="featured-title">
        <div className="container"><SectionHeader eyebrow="HANDPICKED FOR YOU" title="Featured vehicles" href="/cars" linkLabel="Explore all" /></div>
        <VehicleCarousel vehicles={featured} />
      </section>

      <section className="section brands-section" id="brands" aria-labelledby="brands-title">
        <div className="container"><SectionHeader eyebrow="NAMES YOU TRUST" title="Popular brands" href="/cars" linkLabel="All inventory" />
          <div className="brand-grid">{brands.map((brand) => <Link href={`/cars?brand=${encodeURIComponent(brand)}`} className="brand-tile" key={brand}><span className="brand-monogram">{brand.split(" ").map((word) => word[0]).join("").slice(0, 2)}</span><span>{brand}</span><small>{vehicles.filter((vehicle) => vehicle.brand === brand).length} vehicles</small></Link>)}</div>
        </div>
      </section>

      <section className="section category-section" aria-labelledby="category-title">
        <div className="container"><SectionHeader eyebrow="FIND YOUR PERFECT MATCH" title="Browse by category" />
          <div className="category-grid">{categories.map((category) => <Link href={category.href} className="category-card" key={category.name}><Image src={category.image} alt="" fill sizes="(max-width: 767px) 46vw, 25vw" /><span className="category-shade" /><span className="category-copy"><strong>{category.name}</strong><small>{category.note}</small></span><span className="category-arrow"><ChevronRight size={18} /></span></Link>)}</div>
        </div>
      </section>

      <section className="section latest-section" aria-labelledby="latest-title">
        <div className="container"><SectionHeader eyebrow="FRESH TO THE MARKET" title="Latest arrivals" href="/cars?sort=newest" linkLabel="View newest" /><div className="latest-grid">{latest.map((vehicle) => <VehicleCard vehicle={vehicle} key={vehicle.id} />)}</div></div>
      </section>

      <section className="section dealers-section" id="dealerships" aria-labelledby="dealers-title">
        <div className="container"><SectionHeader eyebrow="TRUST, VERIFIED" title="Verified dealerships" href="/cars" linkLabel="Meet our sellers" />
          <div className="dealer-grid">{dealerships.map((dealer) => <article className="dealer-card" key={dealer.name}><div className="dealer-card-top"><span className="dealer-avatar">{dealer.initials}</span><span className="dealer-verified"><BadgeCheck size={17} /> Verified</span></div><h3>{dealer.name}</h3><p><MapPin size={14} /> {dealer.area}</p><div className="dealer-card-bottom"><span><Star size={15} fill="currentColor" /> {dealer.rating}</span><span>{dealer.listings} listings</span><Link href={`/cars?seller=${encodeURIComponent(dealer.name)}`} aria-label={`View ${dealer.name} inventory`}><ArrowUpRight size={19} /></Link></div></article>)}</div>
          <div className="trust-note"><ShieldCheck size={22} /><div><strong>Confidence at every step</strong><p>We review seller identity and listing information before verification. Always inspect a vehicle and its documents before purchase.</p></div></div>
        </div>
      </section>

      <section className="sell-cta-section">
        <div className="container sell-cta">
          <div className="sell-cta-copy"><p className="eyebrow">READY FOR A NEW CHAPTER?</p><h2>Your car deserves<br /><em>an exceptional audience.</em></h2><p>Create a beautiful listing from your phone. Save your progress and publish when you&apos;re ready.</p><Link href="/sell" className="button button-brass">Start selling <ArrowRight size={18} /></Link><span className="sell-cta-note"><Check size={15} /> Free to list <i /> Autosave drafts</span></div>
          <div className="sell-cta-visual"><Image src="/images/vehicle-suv.jpg" alt="Luxury SUV ready for its next owner" fill sizes="(max-width: 767px) 100vw, 45vw" /><span><Gauge size={20} /><strong>Simple. Secure.</strong><small>Sell on your terms</small></span></div>
        </div>
      </section>
      <Footer />
    </main>
  );
}
