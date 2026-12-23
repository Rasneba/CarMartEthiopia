import type { Metadata } from "next";
import Link from "next/link";
import { WifiOff } from "lucide-react";
import { OfflineActions } from "@/components/OfflineActions";

export const metadata: Metadata = { title: "Offline" };

export default function OfflinePage() {
  return <main className="offline-page" id="top"><section><span className="offline-icon"><WifiOff size={34} /></span><p className="eyebrow">CONNECTION PAUSED</p><h1>You&apos;re off the road.<br /><em>For now.</em></h1><p>Reconnect to search live vehicle listings or manage your account. Previously visited public pages may still be available.</p><OfflineActions /><Link href="/" className="button button-outline">Go to saved homepage</Link><small>Private account, dealer, admin, and draft information is never stored in the public offline cache.</small></section></main>;
}
