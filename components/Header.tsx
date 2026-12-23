"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { ArrowUpRight, Building2, Download, Heart, LayoutDashboard, Menu, Search, ShieldCheck, X } from "lucide-react";
import { Logo } from "./Logo";
import { useFavorites } from "./FavoritesProvider";
import { cn } from "@/lib/utils";

const menuLinks = [
  { href: "/", label: "Home", detail: "Editorial overview" },
  { href: "/cars", label: "Inventory", detail: "Browse available vehicles" },
  { href: "/sell", label: "Sell a vehicle", detail: "Create a listing" },
  { href: "/favorites", label: "Saved", detail: "Your shortlist" },
  { href: "/account", label: "Account", detail: "Sign in or manage access" },
];

export function Header() {
  const [open, setOpen] = useState(false);
  const menuButton = useRef<HTMLButtonElement>(null);
  const menuPanel = useRef<HTMLDivElement>(null);
  const pathname = usePathname();
  const { favorites, ready } = useFavorites();

  useEffect(() => setOpen(false), [pathname]);
  useEffect(() => {
    if (!open) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
      if (event.key === "Tab" && menuPanel.current) {
        const focusable = [...menuPanel.current.querySelectorAll<HTMLElement>("button:not(:disabled), a[href], input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex='0']")].filter((element) => element.offsetParent !== null);
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus(); }
        else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
      }
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener("keydown", onKey);
      menuButton.current?.focus();
    };
  }, [open]);

  return (
    <>
      <div className="desktop-announcement">
        <div className="container announcement-inner">
          <span>CarMart Ethiopia</span>
          <span><ShieldCheck size={14} aria-hidden="true" /> Verified sellers <i /> Clear ETB pricing <i /> Addis Ababa</span>
        </div>
      </div>
      <header className="mobile-header">
        <Logo compact />
        <div className="mobile-header-actions">
          <Link href="/search" className="icon-button" aria-label="Search vehicles"><Search size={21} /></Link>
          <Link href="/favorites" className="icon-button header-favorite" aria-label={`Saved vehicles${ready && favorites.length ? `, ${favorites.length} saved` : ""}`}>
            <Heart size={21} />{ready && favorites.length > 0 && <span className="header-count">{favorites.length}</span>}
          </Link>
          <button ref={menuButton} type="button" className="icon-button" aria-label="Open navigation menu" aria-expanded={open} aria-controls="mobile-menu" onClick={() => setOpen(true)}><Menu size={23} /></button>
        </div>
      </header>
      <header className="desktop-header">
        <div className="container desktop-header-inner">
          <Logo />
          <nav className="desktop-nav" aria-label="Desktop primary navigation">
            <Link href="/cars" className={pathname.startsWith("/cars") || pathname.startsWith("/search") ? "active" : ""}>Inventory</Link>
            <Link href="/#brands">Brands</Link>
            <Link href="/#dealerships">Dealers</Link>
            <Link href="/sell" className={pathname.startsWith("/sell") ? "active" : ""}>Sell</Link>
          </nav>
          <div className="desktop-actions">
            <Link href="/search" className="icon-button" aria-label="Search vehicles"><Search size={20} /></Link>
            <Link href="/favorites" className="icon-button" aria-label="Saved vehicles"><Heart size={20} />{ready && favorites.length > 0 && <span className="header-count">{favorites.length}</span>}</Link>
            <span className="action-divider" />
            <Link href="/account" className="button button-outline button-small">Account <ArrowUpRight size={16} /></Link>
          </div>
        </div>
      </header>
      {open && (
        <div className="menu-layer" id="mobile-menu">
          <button className="menu-backdrop" aria-label="Close navigation menu" onClick={() => setOpen(false)} />
          <div ref={menuPanel} className="menu-panel" role="dialog" aria-modal="true" aria-label="Navigation menu">
            <div className="menu-panel-header"><Logo compact /><button className="icon-button" onClick={() => setOpen(false)} aria-label="Close navigation menu" autoFocus><X size={23} /></button></div>
            <nav className="menu-links" aria-label="Mobile menu">
              {menuLinks.map((link, index) => (
                <Link href={link.href} key={link.href} className={cn("menu-link", (link.href === "/" ? pathname === "/" : pathname.startsWith(link.href)) && "active")}>
                  <span className="menu-index">0{index + 1}</span>
                  <span><strong>{link.label}</strong><small>{link.detail}</small></span>
                  <ArrowUpRight size={19} />
                </Link>
              ))}
            </nav>
            <div className="menu-workspace">
              <p className="eyebrow">WORKSPACES</p>
              <Link href="/dealer"><LayoutDashboard size={18} /> Dealer dashboard <ArrowUpRight size={16} /></Link>
              <Link href="/dealership"><Building2 size={18} /> Dealership verification <ArrowUpRight size={16} /></Link>
              <Link href="/admin"><ShieldCheck size={18} /> Admin dashboard <ArrowUpRight size={16} /></Link>
              <Link href="/admin/dealerships"><Building2 size={18} /> Dealership KYB review <ArrowUpRight size={16} /></Link>
              <Link href="/account#install"><Download size={18} /> Install mobile app <ArrowUpRight size={16} /></Link>
            </div>
            <div className="menu-trust"><ShieldCheck size={19} /><p><strong>Buy with confidence</strong><br />Verified sellers and clear listing details.</p></div>
          </div>
        </div>
      )}
    </>
  );
}
