"use client";

import Link from "next/link";
import { useState } from "react";
import { Bell, ExternalLink, ShieldCheck, X } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { Logo } from "./Logo";

export type DashboardTab = { id: string; label: string; icon: LucideIcon };
export type DashboardNotification = { title: string; detail: string };

export function DashboardShell({ role, title, subtitle, tabs, activeTab, onTabChange, actions, notifications = [], children }: { role: "Dealer" | "Admin" | "Dealership"; title: string; subtitle: string; tabs: DashboardTab[]; activeTab: string; onTabChange: (id: string) => void; actions?: React.ReactNode; notifications?: DashboardNotification[]; children: React.ReactNode }) {
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  return (
    <div className="dashboard-app">
      <aside className="dashboard-sidebar"><div className="dashboard-sidebar-brand"><Logo light compact /></div><div className="dashboard-portal-label">{role.toUpperCase()} PORTAL</div><nav aria-label={`${role} dashboard navigation`}>{tabs.map(({ id, label, icon: Icon }) => <button type="button" key={id} className={cn(activeTab === id && "active")} onClick={() => onTabChange(id)} aria-current={activeTab === id ? "page" : undefined}><Icon size={19} /><span>{label}</span></button>)}</nav><div className="dashboard-sidebar-bottom"><Link href="/"><ExternalLink size={17} /> View marketplace</Link><div><ShieldCheck size={18} /><span><strong>{role} workspace</strong><small>Server-verified session</small></span></div></div></aside>
      <div className="dashboard-main">
        <header className="dashboard-header"><div><p className="eyebrow">{role.toUpperCase()} WORKSPACE</p><h1>{title}</h1><p>{subtitle}</p></div><div className="dashboard-header-actions">{actions}<div className="dashboard-notifications"><button type="button" className="icon-button" onClick={() => setNotificationsOpen((current) => !current)} aria-label="Open notifications" aria-expanded={notificationsOpen}><Bell size={20} />{notifications.length > 0 && <span>{notifications.length}</span>}</button>{notificationsOpen && <div className="notification-popover"><div><strong>Notifications</strong><button type="button" className="icon-button" onClick={() => setNotificationsOpen(false)} aria-label="Close notifications"><X size={18} /></button></div>{notifications.length ? notifications.map((notification) => <p key={`${notification.title}-${notification.detail}`}><strong>{notification.title}</strong><span>{notification.detail}</span></p>) : <p><strong>No new notifications</strong><span>Your workspace is up to date.</span></p>}<small>Loaded from saved marketplace records</small></div>}</div></div></header>
        <nav className="dashboard-mobile-tabs" aria-label={`${role} dashboard sections`}>{tabs.map(({ id, label, icon: Icon }) => <button type="button" key={id} className={cn(activeTab === id && "active")} onClick={() => onTabChange(id)} aria-current={activeTab === id ? "page" : undefined}><Icon size={17} /><span>{label}</span></button>)}</nav>
        <div className="dashboard-content">{children}</div>
        <footer className="dashboard-demo-footer">Persistent workspace · authorized changes are saved to PostgreSQL.</footer>
      </div>
    </div>
  );
}
