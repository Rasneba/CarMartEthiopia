"use client";

import Image from "next/image";
import { useRef, useState } from "react";
import { Check, ChevronLeft, ChevronRight, Share2 } from "lucide-react";
import { vehicleTitle, type Vehicle } from "@/lib/vehicles";
import { FavoriteButton } from "./FavoriteButton";

export function VehicleGallery({ vehicle }: { vehicle: Vehicle }) {
  const track = useRef<HTMLDivElement>(null);
  const [current, setCurrent] = useState(0);
  const [shared, setShared] = useState(false);
  const title = vehicleTitle(vehicle);
  const total = vehicle.images.length;

  function goTo(index: number) {
    const next = Math.max(0, Math.min(total - 1, index));
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    track.current?.scrollTo({ left: next * track.current.clientWidth, behavior: reduced ? "auto" : "smooth" });
    setCurrent(next);
  }

  async function share() {
    const url = window.location.href;
    try {
      if (navigator.share) await navigator.share({ title, url });
      else await navigator.clipboard.writeText(url);
      setShared(true);
      window.setTimeout(() => setShared(false), 2200);
    } catch { setShared(false); /* The buyer closed the share sheet, or the browser refused clipboard access. */ }
  }

  return (
    <div className="vehicle-gallery">
      <div className="gallery-viewport">
        <div className="gallery-track" ref={track} tabIndex={0} role="region" aria-label={`Photos of ${title}`}
          onScroll={(event) => setCurrent(Math.round(event.currentTarget.scrollLeft / event.currentTarget.clientWidth))}
          onKeyDown={(event) => { if (event.key === "ArrowRight") { event.preventDefault(); goTo(current + 1); } if (event.key === "ArrowLeft") { event.preventDefault(); goTo(current - 1); } }}>
          {vehicle.images.map((image, index) => <figure className="gallery-slide" key={image}><Image src={image} alt={`${title}, photo ${index + 1} of ${total}`} fill unoptimized={image.startsWith("/api/")} priority={index === 0} loading={index === 0 ? "eager" : "lazy"} sizes="(max-width: 1023px) 100vw, 900px" className="gallery-image" /></figure>)}
        </div>
        <div className="gallery-actions"><FavoriteButton vehicleId={vehicle.id} vehicleName={`${vehicle.brand} ${vehicle.model}`} /><button type="button" className="gallery-share" onClick={share} aria-label={`Share ${title}`}>{shared ? <Check size={20} aria-hidden="true" /> : <Share2 size={20} aria-hidden="true" />}</button></div>
        <span className="gallery-count" aria-live="polite">{current + 1} / {total}</span>
        {total > 1 && <div className="gallery-arrows"><button type="button" className="icon-button" onClick={() => goTo(current - 1)} disabled={current === 0} aria-label="Previous photo"><ChevronLeft size={21} aria-hidden="true" /></button><button type="button" className="icon-button" onClick={() => goTo(current + 1)} disabled={current === total - 1} aria-label="Next photo"><ChevronRight size={21} aria-hidden="true" /></button></div>}
        <span className="sr-only" role="status">{shared ? "Link ready to share" : ""}</span>
      </div>
      {total > 1 && <div className="gallery-thumbnails" role="group" aria-label="Choose a photo">{vehicle.images.map((image, index) => <button type="button" key={image} className={current === index ? "active" : undefined} onClick={() => goTo(index)} aria-label={`Show photo ${index + 1}`} aria-current={current === index ? "true" : undefined}><Image src={image} alt="" fill unoptimized={image.startsWith("/api/")} sizes="96px" /></button>)}</div>}
    </div>
  );
}
