import type { Metadata } from "next";
import Link from "next/link";
import { OfflineActions } from "@/components/OfflineActions";

export const metadata: Metadata = { title: "Offline" };

export default function OfflinePage() {
  return <main id="top"><div className="container message-page"><h1>You are offline</h1><p>Pages you opened recently may still load. Reconnect to search cars, message a seller, or manage your account.</p><OfflineActions /><p className="muted">Account, dealership, and draft pages are never kept in the offline copy.</p></div></main>;
}
