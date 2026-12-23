"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Heart, Home, CircleUserRound, Search, Plus } from "lucide-react";
import { cn } from "@/lib/utils";
import { useFavorites } from "./FavoritesProvider";

const items = [
  { href: "/", label: "Home", icon: Home },
  { href: "/cars", label: "Inventory", icon: Search },
  { href: "/sell", label: "Sell", icon: Plus, sell: true },
  { href: "/favorites", label: "Saved", icon: Heart },
  { href: "/account", label: "Account", icon: CircleUserRound },
];

export function BottomNav() {
  const pathname = usePathname();
  const { favorites, ready } = useFavorites();
  return (
    <nav className="bottom-nav" aria-label="Mobile primary navigation">
      {items.map(({ href, label, icon: Icon, sell }) => {
        const active = href === "/" ? pathname === "/" : pathname.startsWith(href) || (href === "/cars" && pathname.startsWith("/search"));
        return (
          <Link key={href} href={href} className={cn("bottom-nav-item", active && "active", sell && "bottom-nav-sell")} aria-current={active ? "page" : undefined}>
            <span className="bottom-nav-icon">
              <Icon size={sell ? 23 : 21} strokeWidth={active ? 2.3 : 1.8} aria-hidden="true" />
              {label === "Saved" && ready && favorites.length > 0 && <span className="nav-count">{favorites.length}</span>}
            </span>
            <span>{label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
