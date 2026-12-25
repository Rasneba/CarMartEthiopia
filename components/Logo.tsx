import Image from "next/image";
import Link from "next/link";
import { cn } from "@/lib/utils";

export function Logo({ light = false, className }: { light?: boolean; className?: string }) {
  return (
    <Link href="/" className={cn("brand", light && "brand-light", className)}>
      <Image className="brand-mark" src={light ? "/images/carmart-mark-light.png" : "/images/carmart-mark.png"} alt="" width={36} height={36} sizes="36px" />
      <span>
        <span className="brand-name">CarMart</span>{" "}
        <span className="brand-country">Ethiopia</span>{" "}
        <span className="sr-only">home</span>
      </span>
    </Link>
  );
}
