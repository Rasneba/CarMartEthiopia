import Link from "next/link";
import type { Vehicle } from "@/lib/vehicles";
import { DealershipBadge } from "./DealershipBadge";

export function sellerStatus(seller: Vehicle["seller"]) {
  if (seller.badge) return null;
  return seller.kind === "Dealership" ? "This dealership has not completed CarMart verification." : "Private seller. CarMart does not verify private sellers.";
}

export function SellerProfile({ seller, compact = false }: { seller: Vehicle["seller"]; compact?: boolean }) {
  const profile = seller.kind === "Dealership" && seller.id ? `/dealerships/${seller.id}` : null;
  if (compact) return (
    <div className="panel-seller"><p>{seller.kind}</p><strong>{profile ? <Link href={profile}>{seller.name}</Link> : seller.name}</strong><DealershipBadge badge={seller.badge} /></div>
  );
  return (
    <div className="seller-card">
      <div><h3>{seller.name}</h3><p>{seller.kind}</p><DealershipBadge badge={seller.badge} />{!seller.badge && <p>{sellerStatus(seller)}</p>}</div>
      <div className="button-row">
        {profile && <Link href={profile} className="button button-outline">View dealership</Link>}
        <Link href={`/cars?seller=${encodeURIComponent(seller.name)}`} className="button button-outline">More from this seller</Link>
      </div>
    </div>
  );
}
