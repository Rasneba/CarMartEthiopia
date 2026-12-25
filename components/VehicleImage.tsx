"use client";

import Image from "next/image";
import { useState } from "react";
import { cn } from "@/lib/utils";

/**
 * Sellers upload both landscape and portrait phone photos. Everything is shown
 * whole by default. Only photos close to the frame's own shape fill it, so a
 * portrait photo is never cut down to a bumper.
 */
export function VehicleImage({ src, alt, sizes, priority = false }: { src: string; alt: string; sizes: string; priority?: boolean }) {
  const [wide, setWide] = useState(false);
  return (
    <Image src={src} alt={alt} fill sizes={sizes} priority={priority} unoptimized={src.startsWith("/api/")} className={cn("vehicle-image", wide && "is-wide")}
      onLoad={(event) => { const ratio = event.currentTarget.naturalWidth / event.currentTarget.naturalHeight; setWide(ratio > 1.15 && ratio < 1.6); }} />
  );
}
