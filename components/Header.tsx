"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { CircleUserRound, Heart, Menu, Search, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { useFavorites } from "./FavoritesProvider";
import { Logo } from "./Logo";

export type HeaderUser = { role: string; accountType: string } | null;

const mainLinks = [
  { href: "/cars", label: "Browse cars", match: ["/cars", "/search"] },
  { href: "/dealerships", label: "Dealerships", match: ["/dealerships"] },
  { href: "/sell", label: "Sell a car", match: ["/sell"] },
];

function workspaceLinks(user: HeaderUser) {
  if (user?.role === "admin") return [{ href: "/admin", label: "Marketplace admin" }, { href: "/admin/dealerships", label: "Dealership reviews" }];
  if (user?.role === "dealer") return [{ href: "/dealer", label: "Inventory and inquiries" }, { href: "/dealership", label: "Dealership verification" }];
  if (user?.accountType === "individual_seller") return [{ href: "/dealer", label: "My listings and inquiries" }];
  return [];
}

export function Header({ user = null }: { user?: HeaderUser }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const { favorites, ready } = useFavorites();
  const menuButton = useRef<HTMLButtonElement>(null);
  const menuPanel = useRef<HTMLDivElement>(null);
  const savedCount = ready ? favorites.length : 0;
  const isActive = (match: string[]) => match.some((path) => pathname === path || pathname.startsWith(`${path}/`));

  useEffect(() => { setOpen(false); }, [pathname]);

  useEffect(() => {
    if (!open) return;
    const previous = document.body.style.overflow;
    const trigger = menuButton.current;
    document.body.style.overflow = "hidden";
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
      if (event.key !== "Tab" || !menuPanel.current) return;
      const focusable = [...menuPanel.current.querySelectorAll<HTMLElement>("button:not(:disabled), a[href]")].filter((element) => element.offsetParent !== null);
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener("keydown", onKey);
      trigger?.focus();
    };
  }, [open]);

  return (
    <>
      <header className="site-header">
        <div className="container site-header-inner">
          <Logo />
          <nav className="desktop-nav" aria-label="Main">
            {mainLinks.map((link) => <Link key={link.href} href={link.href} className={isActive(link.match) ? "active" : undefined} aria-current={isActive(link.match) ? "page" : undefined}>{link.label}</Link>)}
          </nav>
          <div className="header-actions">
            <Link href="/search" className="icon-button" aria-label="Search cars"><Search size={21} aria-hidden="true" /></Link>
            <Link href="/favorites" className="icon-button" aria-label={savedCount ? `Saved cars, ${savedCount} saved` : "Saved cars"}>
              <Heart size={21} aria-hidden="true" />{savedCount > 0 && <span className="header-count" aria-hidden="true">{savedCount}</span>}
            </Link>
            <Link href={user ? "/account" : "/login"} className="header-account"><CircleUserRound size={20} aria-hidden="true" />{user ? "Account" : "Sign in"}</Link>
            <Link href="/sell" className="button button-primary button-small">List your car</Link>
            <button ref={menuButton} type="button" className="icon-button menu-button" aria-label="Open navigation menu" aria-expanded={open} aria-controls="mobile-menu" onClick={() => setOpen(true)}><Menu size={23} aria-hidden="true" /></button>
          </div>
        </div>
      </header>
      {open && (
        <div className="menu-layer" id="mobile-menu">
          <button type="button" className="menu-backdrop" aria-label="Close navigation menu" tabIndex={-1} onClick={() => setOpen(false)} />
          <div ref={menuPanel} className="menu-panel" role="dialog" aria-modal="true" aria-label="Navigation menu">
            <div className="menu-panel-header"><Logo /><button type="button" className="icon-button" onClick={() => setOpen(false)} aria-label="Close navigation menu" autoFocus><X size={23} aria-hidden="true" /></button></div>
            <nav aria-label="Menu">
              {mainLinks.map((link) => <Link key={link.href} href={link.href} className={cn("menu-link", isActive(link.match) && "active")}>{link.label}</Link>)}
              <Link href="/favorites" className={cn("menu-link", pathname === "/favorites" && "active")}>Saved cars{savedCount > 0 && <small>{savedCount}</small>}</Link>
              <Link href={user ? "/account" : "/login"} className={cn("menu-link", (pathname === "/account" || pathname === "/login") && "active")}>{user ? "Account" : "Sign in or register"}</Link>
            </nav>
            <div className="menu-workspace">
              {workspaceLinks(user).map((link) => <Link key={link.href} href={link.href}>{link.label}</Link>)}
              <Link href="/account#install">Install the app</Link>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
