"use client";

import Link from "next/link";
import { Heart, Search, Trash2 } from "lucide-react";
import { useFavorites } from "./FavoritesProvider";
import type { Vehicle } from "@/lib/vehicles";
import { VehicleCard, VehicleCardSkeleton } from "./VehicleCard";

export function FavoritesView({ vehicles }: { vehicles: Vehicle[] }) {
  const { favorites, ready, clearFavorites, storageLabel } = useFavorites();
  const saved = vehicles.filter((vehicle) => favorites.includes(vehicle.id));
  return (
    <>
      <section className="simple-hero"><div className="container"><p className="eyebrow">YOUR PERSONAL SHORTLIST</p><div className="simple-hero-row"><div><h1>Saved <em>vehicles.</em></h1><p>Keep the cars that catch your eye close at hand.</p></div>{saved.length > 0 && <button className="button button-ghost" onClick={() => { if (window.confirm("Remove all saved vehicles?")) clearFavorites(); }}><Trash2 size={17} /> Clear all</button>}</div></div></section>
      <section className="container favorites-content" aria-live="polite">
        {!ready ? <div className="inventory-grid">{Array.from({ length: 3 }, (_, index) => <VehicleCardSkeleton key={index} />)}</div> : saved.length === 0 ? <div className="empty-state favorites-empty"><span><Heart size={30} /></span><p className="eyebrow">YOUR SHORTLIST AWAITS</p><h2>Save something exceptional.</h2><p>Tap the heart on any vehicle to keep it here. {storageLabel}.</p><Link href="/cars" className="button button-primary"><Search size={18} /> Explore vehicles</Link></div> : <><div className="results-summary"><p><strong>{saved.length}</strong> saved {saved.length === 1 ? "vehicle" : "vehicles"}</p><span>{storageLabel}</span></div><div className="inventory-grid">{saved.map((vehicle) => <VehicleCard vehicle={vehicle} key={vehicle.id} />)}</div></>}
      </section>
    </>
  );
}
