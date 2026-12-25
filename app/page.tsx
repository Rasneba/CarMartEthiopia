import Image from "next/image";
import Link from "next/link";
import { DealershipCard } from "@/components/DealershipCard";
import { Footer } from "@/components/Footer";
import { QuickSearch } from "@/components/QuickSearch";
import { SectionHeader } from "@/components/SectionHeader";
import { VehicleCard } from "@/components/VehicleCard";
import { getPublicDealerships, getPublicVehicles } from "@/lib/repository";
import { sortVehicles, toCardVehicle } from "@/lib/search";
import type { Vehicle } from "@/lib/vehicles";

export const dynamic = "force-dynamic";

const advice = [
  { title: "See the car first", text: "Meet the seller, inspect the car in daylight, and take a mechanic if you can. Do not send a deposit for a car you have not seen." },
  { title: "Match the numbers", text: "Compare the chassis and engine numbers on the car with the ownership book (libre)." },
  { title: "Check duty and debts", text: "Ask for customs and tax documents, and confirm that no bank or court holds a claim on the car." },
  { title: "Pay on transfer", text: "Sign a written agreement and complete the ownership transfer before you hand over the full price." },
];

function countBy(vehicles: Vehicle[], pick: (vehicle: Vehicle) => string) {
  const counts = new Map<string, number>();
  for (const vehicle of vehicles) counts.set(pick(vehicle), (counts.get(pick(vehicle)) || 0) + 1);
  return [...counts].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
}

const cars = (count: number) => `${count} ${count === 1 ? "car" : "cars"}`;

export default async function HomePage() {
  const [vehicles, allDealerships] = await Promise.all([getPublicVehicles(), getPublicDealerships()]);
  const makes = countBy(vehicles, (vehicle) => vehicle.brand);
  const models = Object.fromEntries(makes.map(([make]) => [make, [...new Set(vehicles.filter((vehicle) => vehicle.brand === make).map((vehicle) => vehicle.model))].sort()]));
  const featured = sortVehicles(vehicles.filter((vehicle) => vehicle.featured), "newest").slice(0, 6);
  const shown = new Set(featured.map((vehicle) => vehicle.id));
  const recent = sortVehicles(vehicles, "newest").filter((vehicle) => !shown.has(vehicle.id)).slice(0, 8);
  const electric = vehicles.filter((vehicle) => vehicle.fuel === "Electric");
  const types = [
    ...countBy(vehicles.filter((vehicle) => vehicle.type !== "Electric"), (vehicle) => vehicle.type).map(([name, count]) => ({ name, count, href: `/cars?type=${encodeURIComponent(name)}`, cars: vehicles.filter((vehicle) => vehicle.type === name) })),
    ...(electric.length ? [{ name: "Electric", count: electric.length, href: "/cars?fuel=Electric", cars: electric }] : []),
  ].slice(0, 4).reduce<{ name: string; count: number; href: string; image: string }[]>((tiles, { cars: matching, ...tile }) => {
    // One car can match two tiles, so each tile takes a photo the others have not used.
    const image = (matching.find((vehicle) => !tiles.some((used) => used.image === vehicle.images[0])) || matching[0]).images[0];
    return [...tiles, { ...tile, image }];
  }, []);
  const verified = allDealerships.filter((dealer) => dealer.badge);
  const dealerships = (verified.length ? verified : allDealerships).slice(0, 4);

  return (
    <main id="top">
      <section className="hero" aria-labelledby="hero-title">
        <div className="hero-media"><Image src="/images/hero-g-wagon.jpg" alt="" fill priority fetchPriority="high" sizes="100vw" className="hero-image" /></div>
        <div className="hero-copy"><div className="container">
          <h1 id="hero-title">Cars for sale{" "}<br />in Ethiopia</h1>
          <p>Prices in birr. You deal with the seller directly.</p>
        </div></div>
      </section>
      <div className="container quick-search-wrap"><QuickSearch makes={makes.map(([make]) => make).sort()} models={models} /></div>

      {featured.length > 0 && <section className="section" aria-labelledby="featured-title"><div className="container">
        <SectionHeader id="featured-title" title="Featured cars" href="/cars" linkLabel={`All ${vehicles.length} cars`} />
        <div className="vehicle-grid">{featured.map((vehicle) => <VehicleCard key={vehicle.id} vehicle={toCardVehicle(vehicle)} />)}</div>
      </div></section>}

      {makes.length > 0 && <section className="section" id="brands" aria-labelledby="makes-title"><div className="container">
        <SectionHeader id="makes-title" title="Browse by make" />
        <div className="make-list">{makes.map(([make, count]) => <Link key={make} href={`/cars?brand=${encodeURIComponent(make)}`}>{make}<span>{count}</span></Link>)}</div>
      </div></section>}

      {types.length > 1 && <section className="section" aria-labelledby="types-title"><div className="container">
        <SectionHeader id="types-title" title="Browse by type" />
        <div className="type-grid">{types.map((type) => <Link key={type.name} href={type.href} className="type-card"><span className="type-card-media"><Image src={type.image} alt="" fill sizes="(max-width: 767px) 46vw, 320px" unoptimized={type.image.startsWith("/api/")} /></span><strong>{type.name}</strong><small>{cars(type.count)}</small></Link>)}</div>
      </div></section>}

      {recent.length > 0 && <section className="section latest-section" aria-labelledby="recent-title"><div className="container">
        <SectionHeader id="recent-title" title="Recently listed" href="/cars?sort=newest" linkLabel="View newest" />
        <div className="vehicle-grid four">{recent.map((vehicle) => <VehicleCard key={vehicle.id} vehicle={toCardVehicle(vehicle)} />)}</div>
      </div></section>}

      {dealerships.length > 0 && <section className="section" id="dealerships" aria-labelledby="dealers-title"><div className="container">
        <SectionHeader id="dealers-title" title={verified.length ? "Verified dealerships" : "Dealerships"} detail={verified.length ? "CarMart reviewed the trade license, TIN, and representative of each of these businesses." : undefined} href="/dealerships" linkLabel="All dealerships" />
        <div className="dealer-list">{dealerships.map((dealer) => <DealershipCard key={dealer.id} dealer={dealer} />)}</div>
      </div></section>}

      <section className="section sell-section" aria-label="Selling on CarMart"><div className="container sell-columns">
        <div><h2>Sell your car</h2><p>List it yourself from your phone. Your draft is saved as you go.</p>
          <ol><li>Enter the car&apos;s details and price.</li><li>Add up to eight photos.</li><li>CarMart checks the listing, then publishes it.</li></ol>
          <Link href="/sell" className="button button-primary">List your car</Link></div>
        <div><h2>Register a dealership</h2><p>Get a public profile, manage stock and staff, and answer buyers in one place.</p>
          <ol><li>Enter your business details and TIN.</li><li>Upload your trade license and registration documents.</li><li>CarMart reviews them. The verified badge appears only after approval.</li></ol>
          <Link href="/dealership" className="button button-outline">Register a dealership</Link></div>
      </div></section>

      <section className="section" aria-labelledby="advice-title"><div className="container">
        <SectionHeader id="advice-title" title="Before you pay" />
        <div className="advice-grid">{advice.map((item) => <div key={item.title}><h3>{item.title}</h3><p>{item.text}</p></div>)}</div>
      </div></section>
      <Footer />
    </main>
  );
}
