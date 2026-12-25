"use client";

import Link from "next/link";
import type { Vehicle } from "@/lib/vehicles";
import { EmptyState } from "./EmptyState";
import { useFavorites } from "./FavoritesProvider";
import { LoadingState } from "./LoadingState";
import { VehicleCard } from "./VehicleCard";

export function FavoritesView({ vehicles }: { vehicles: Vehicle[] }) {
  const { favorites, ready, clearFavorites, storageLabel } = useFavorites();
  const saved = vehicles.filter((vehicle) => favorites.includes(vehicle.id));
  return (
    <div className="container favorites-page">
      <div className="account-head"><div><h1>Saved cars</h1><p>{storageLabel}</p></div>{saved.length > 0 && <button type="button" className="button button-outline" onClick={() => { if (window.confirm("Remove all saved cars?")) clearFavorites(); }}>Clear all</button>}</div>
      <div aria-live="polite">{!ready ? <LoadingState count={3} label="Loading saved cars" /> : saved.length === 0 ? <EmptyState title="No saved cars yet" action={<Link href="/cars" className="button button-primary">Browse cars</Link>}>Tap the heart on a car to keep it here.</EmptyState> : <div className="vehicle-grid">{saved.map((vehicle) => <VehicleCard vehicle={vehicle} key={vehicle.id} />)}</div>}</div>
    </div>
  );
}
