"use client";

import type { LucideIcon } from "lucide-react";
import { useEffect } from "react";

export type DashboardTab = { id: string; label: string; icon: LucideIcon; count?: number };
export type DashboardNotification = { title: string; detail: string };
export type DashboardMessage = { text: string; tone: "success" | "error" } | null;

export function DashboardShell({ label, title, subtitle, tabs, activeTab, onTabChange, actions, notifications = [], message, onDismiss, children }: { label: string; title: string; subtitle?: string; tabs: DashboardTab[]; activeTab: string; onTabChange: (id: string) => void; actions?: React.ReactNode; notifications?: DashboardNotification[]; message?: DashboardMessage; onDismiss?: () => void; children: React.ReactNode }) {
  // Confirmations clear themselves. Errors stay until the person has read them.
  useEffect(() => {
    if (message?.tone !== "success" || !onDismiss) return;
    const timer = window.setTimeout(onDismiss, 6000);
    return () => window.clearTimeout(timer);
  }, [message, onDismiss]);
  const buttons = tabs.map(({ id, label: name, icon: Icon, count }) => <button type="button" key={id} onClick={() => onTabChange(id)} aria-current={activeTab === id ? "page" : undefined}><Icon size={18} aria-hidden="true" /><span>{name}</span>{Boolean(count) && <b aria-label={`${count} waiting`}>{count}</b>}</button>);
  return (
    <div className="container dashboard-app">
      <header className="dashboard-header"><div><h1>{title}</h1>{subtitle && <p>{subtitle}</p>}</div>{actions && <div className="button-row">{actions}</div>}</header>
      <nav className="dashboard-mobile-tabs" aria-label={`${label} sections`}>{buttons}</nav>
      <div className="dashboard-body">
        <nav className="dashboard-sidebar" aria-label={`${label} navigation`}>{buttons}</nav>
        <div className="dashboard-content">
          {message && <div className={`dashboard-notice notice ${message.tone}`} role={message.tone === "error" ? "alert" : "status"}><span>{message.text}</span><button type="button" className="text-button" onClick={onDismiss}>Dismiss</button></div>}
          {activeTab === "overview" && notifications.length > 0 && <section className="dashboard-alerts" aria-labelledby="attention-title"><h2 id="attention-title">Needs your attention</h2><ul>{notifications.map((item) => <li key={`${item.title}-${item.detail}`}><strong>{item.title}</strong><span>{item.detail}</span></li>)}</ul></section>}
          {children}
        </div>
      </div>
    </div>
  );
}
