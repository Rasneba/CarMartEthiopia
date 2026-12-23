"use client";

import { useRef } from "react";
import { ArrowLeft, ArrowRight } from "lucide-react";
import type { Vehicle } from "@/lib/vehicles";
import { VehicleCard } from "./VehicleCard";

export function VehicleCarousel({ vehicles }: { vehicles: Vehicle[] }) {
  const track = useRef<HTMLDivElement>(null);
  const scroll = (direction: number) => track.current?.scrollBy({ left: direction * Math.min(track.current.clientWidth * 0.82, 380), behavior: "smooth" });
  return (
    <div className="carousel-wrap">
      <div className="carousel-actions"><button className="icon-button" onClick={() => scroll(-1)} aria-label="Previous featured vehicles"><ArrowLeft size={20} /></button><button className="icon-button" onClick={() => scroll(1)} aria-label="Next featured vehicles"><ArrowRight size={20} /></button></div>
      <div className="vehicle-carousel" ref={track} tabIndex={0} role="region" aria-label="Featured vehicles. Swipe horizontally to see more.">
        {vehicles.map((vehicle) => <VehicleCard vehicle={vehicle} key={vehicle.id} className="carousel-card" />)}
      </div>
      <p className="swipe-hint" aria-hidden="true"><span /> Swipe to explore <span /></p>
    </div>
  );
}
