import Link from "next/link";
import { formatDate, locationLabel, mileageLabel, vehicleTitle, type Vehicle } from "@/lib/vehicles";
import { DealershipBadge } from "./DealershipBadge";
import { FavoriteButton } from "./FavoriteButton";
import { PriceDisplay } from "./PriceDisplay";
import { VehicleImage } from "./VehicleImage";

const cardSizes = "(max-width: 559px) 94vw, (max-width: 1023px) 46vw, (max-width: 1439px) 30vw, 420px";

export function VehicleCard({ vehicle, priority = false }: { vehicle: Vehicle; priority?: boolean }) {
  const title = vehicleTitle(vehicle);
  const name = `${vehicle.brand} ${vehicle.model}`;
  return (
    <article className="vehicle-card" data-testid="vehicle-card">
      <div className="vehicle-media"><VehicleImage src={vehicle.images[0]} alt="" sizes={cardSizes} priority={priority} /></div>
      <div className="vehicle-card-body">
        <h3><Link href={`/cars/${vehicle.id}`} className="vehicle-title-link">{title}</Link></h3>
        <PriceDisplay price={vehicle.price} onRequest={vehicle.priceOnRequest} />
        <ul className="vehicle-card-specs" aria-label="Key details"><li>{vehicle.condition}</li><li>{mileageLabel(vehicle)}</li><li>{vehicle.transmission}</li><li>{vehicle.fuel}</li></ul>
        <div className="vehicle-card-meta">
          <span className="vehicle-card-location">{locationLabel(vehicle.location)}</span>
          <span>{vehicle.seller.badge ? <DealershipBadge badge={vehicle.seller.badge} small /> : vehicle.seller.kind}<time dateTime={vehicle.createdAt}>{formatDate(vehicle.createdAt)}</time></span>
        </div>
      </div>
      <FavoriteButton vehicleId={vehicle.id} vehicleName={name} className="card-favorite" />
    </article>
  );
}

export function VehicleCardSkeleton() {
  return <div className="vehicle-card" aria-hidden="true"><div className="vehicle-media skeleton" /><div className="vehicle-card-body"><div className="skeleton skeleton-line title" /><div className="skeleton skeleton-line price" /><div className="skeleton skeleton-line" /></div></div>;
}
