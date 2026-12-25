"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { CircleUserRound, Heart, Home, Plus, Search } from "lucide-react";
import { cn } from "@/lib/utils";
import { useFavorites } from "./FavoritesProvider";

const items = [
  { href: "/", label: "Home", icon: Home, match: [] },
  { href: "/cars", label: "Browse", icon: Search, match: ["/cars", "/search"] },
  { href: "/sell", label: "Sell", icon: Plus, match: ["/sell"] },
  { href: "/favorites", label: "Saved", icon: Heart, match: ["/favorites"] },
  { href: "/account", label: "Account", icon: CircleUserRound, match: ["/account", "/login", "/dealer", "/dealership", "/admin"] },
];

export function BottomNav() {
  const pathname = usePathname();
  const { favorites, ready } = useFavorites();
  return (
    <nav className="bottom-nav" aria-label="Quick navigation">
      {items.map(({ href, label, icon: Icon, match }) => {
        const active = href === "/" ? pathname === "/" : match.some((path) => pathname === path || pathname.startsWith(`${path}/`));
        return (
          <Link key={href} href={href} className={cn("bottom-nav-item", active && "active")} aria-current={active ? "page" : undefined}>
            <span className="bottom-nav-icon">
              <Icon size={22} strokeWidth={active ? 2.2 : 1.8} aria-hidden="true" />
              {label === "Saved" && ready && favorites.length > 0 && <span className="nav-count">{favorites.length}</span>}
            </span>
            <span>{label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
