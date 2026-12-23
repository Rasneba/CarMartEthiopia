import Image from "next/image";
import Link from "next/link";
import { cn } from "@/lib/utils";

export function Logo({ light = false, compact = false, className }: { light?: boolean; compact?: boolean; className?: string }) {
  return (
    <Link href="/" className={cn("brand", light && "brand-light", compact && "brand-compact", className)} aria-label="CarMart Ethiopia home">
      <Image className="brand-mark" src={light ? "/images/carmart-mark-light.png" : "/images/carmart-mark.png"} alt="" width={44} height={44} sizes="44px" />
      <span className="brand-type">
        <span className="brand-country">ETHIOPIA</span>
        <span className="brand-name">CARMART</span>
      </span>
    </Link>
  );
}
