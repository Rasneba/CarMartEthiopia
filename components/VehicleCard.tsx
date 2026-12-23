import Image from "next/image";
import Link from "next/link";
import { BadgeCheck, CalendarDays, Gauge, MapPin } from "lucide-react";
import { formatMileage, formatPrice, type Vehicle } from "@/lib/vehicles";
import { FavoriteButton } from "./FavoriteButton";
import { cn } from "@/lib/utils";

export function VehicleCard({ vehicle, priority = false, className }: { vehicle: Vehicle; priority?: boolean; className?: string }) {
  const name = `${vehicle.brand} ${vehicle.model}`;
  return (
    <article className={cn("vehicle-card", className)} data-testid="vehicle-card">
      <div className="vehicle-media">
        <Link href={`/cars/${vehicle.id}`} aria-label={`View ${name}`} tabIndex={-1}>
          <Image src={vehicle.images[0]} alt={name} fill unoptimized={vehicle.images[0].startsWith("/api/")} priority={priority} sizes="(max-width: 599px) 92vw, (max-width: 1023px) 46vw, (max-width: 1439px) 31vw, 400px" className="vehicle-image" />
        </Link>
        <span className="vehicle-badge">{vehicle.condition === "Certified pre-owned" ? "Certified" : vehicle.condition}</span>
        <FavoriteButton vehicleId={vehicle.id} vehicleName={name} className="card-favorite" />
      </div>
      <div className="vehicle-card-body">
        <div className="vehicle-card-kicker"><span>{vehicle.year}</span><span>{vehicle.type}</span>{vehicle.seller.verified && <span className="verified-mini"><BadgeCheck size={14} /> {vehicle.seller.badge || "Verified"}</span>}</div>
        <Link href={`/cars/${vehicle.id}`} className="vehicle-title-link"><h3>{vehicle.brand} {vehicle.model}</h3></Link>
        <p className="vehicle-price">{formatPrice(vehicle.price, vehicle.priceOnRequest)}</p>
        <div className="vehicle-card-specs"><span><CalendarDays size={15} />{vehicle.year}</span><span><Gauge size={15} />{formatMileage(vehicle.mileage)}</span></div>
        <div className="vehicle-card-location"><MapPin size={15} /><span>{vehicle.location}</span></div>
      </div>
    </article>
  );
}

export function VehicleCardSkeleton() {
  return <div className="vehicle-card skeleton-card" aria-hidden="true"><div className="skeleton skeleton-media" /><div className="vehicle-card-body"><div className="skeleton skeleton-line short" /><div className="skeleton skeleton-line title" /><div className="skeleton skeleton-line price" /><div className="skeleton skeleton-line" /></div></div>;
}
