"use client";

import Image from "next/image";
import { useRef, useState } from "react";
import { Camera, Check, ChevronLeft, ChevronRight, Share2 } from "lucide-react";
import type { Vehicle } from "@/lib/vehicles";
import { FavoriteButton } from "./FavoriteButton";

export function VehicleGallery({ vehicle }: { vehicle: Vehicle }) {
  const track = useRef<HTMLDivElement>(null);
  const [current, setCurrent] = useState(0);
  const [shared, setShared] = useState(false);
  const name = `${vehicle.brand} ${vehicle.model}`;

  function goTo(index: number) {
    const next = Math.max(0, Math.min(vehicle.images.length - 1, index));
    track.current?.scrollTo({ left: next * track.current.clientWidth, behavior: "smooth" });
    setCurrent(next);
  }

  async function share() {
    const data = { title: name, text: `${name} — ${vehicle.location}`, url: window.location.href };
    try {
      if (navigator.share) await navigator.share(data);
      else if (navigator.clipboard) await navigator.clipboard.writeText(window.location.href);
      else {
        const input = document.createElement("textarea");
        input.value = window.location.href;
        document.body.appendChild(input);
        input.select();
        document.execCommand("copy");
        input.remove();
      }
      setShared(true);
      window.setTimeout(() => setShared(false), 2200);
    } catch (error) {
      if ((error as DOMException).name !== "AbortError") setShared(false);
    }
  }

  return (
    <div className="vehicle-gallery">
      <div className="gallery-viewport">
      <div className="gallery-track" ref={track} onScroll={(event) => { const element = event.currentTarget; setCurrent(Math.round(element.scrollLeft / element.clientWidth)); }} tabIndex={0} role="region" aria-label={`${name} image gallery. Swipe or use the image buttons.`}>
        {vehicle.images.map((image, index) => <figure className="gallery-slide" key={image} aria-label={`Image ${index + 1} of ${vehicle.images.length}`}><Image src={image} alt={`${name}, view ${index + 1}`} fill unoptimized={image.startsWith("/api/")} priority={index === 0} loading={index === 0 ? "eager" : "lazy"} sizes="(max-width: 1023px) 100vw, 70vw" className="gallery-image" /></figure>)}
      </div>
      <div className="gallery-actions"><FavoriteButton vehicleId={vehicle.id} vehicleName={name} /><button type="button" className="gallery-share" onClick={share} aria-label={`Share ${name}`}>{shared ? <Check size={20} /> : <Share2 size={20} />}</button></div>
      <span className="gallery-count" aria-live="polite"><Camera size={15} /> {current + 1} / {vehicle.images.length}</span>
      {vehicle.images.length > 1 && <div className="gallery-arrows"><button type="button" className="icon-button" onClick={() => goTo(current - 1)} disabled={current === 0} aria-label="Previous vehicle image"><ChevronLeft size={21} /></button><button type="button" className="icon-button" onClick={() => goTo(current + 1)} disabled={current === vehicle.images.length - 1} aria-label="Next vehicle image"><ChevronRight size={21} /></button></div>}
      <span className="sr-only" aria-live="polite">{shared ? "Link copied or shared" : ""}</span>
      </div>
      {vehicle.images.length > 1 && <div className="gallery-thumbnails" aria-label="Choose vehicle image">{vehicle.images.map((image, index) => <button type="button" key={image} className={current === index ? "active" : ""} onClick={() => goTo(index)} aria-label={`Show image ${index + 1}`} aria-current={current === index ? "true" : undefined}><Image src={image} alt="" fill unoptimized={image.startsWith("/api/")} sizes="88px" /></button>)}</div>}
    </div>
  );
}
