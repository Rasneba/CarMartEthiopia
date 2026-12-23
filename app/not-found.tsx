import Link from "next/link";
import { ArrowLeft, SearchX } from "lucide-react";

export default function NotFound() {
  return <main className="offline-page" id="top"><section><span className="offline-icon"><SearchX size={34} /></span><p className="eyebrow">404 · WRONG TURN</p><h1>This road leads<br /><em>nowhere.</em></h1><p>The vehicle or page you requested could not be found. It may have been sold, moved, or removed.</p><Link href="/cars" className="button button-primary"><ArrowLeft size={18} /> Back to the collection</Link><Link href="/" className="button button-outline">Return home</Link></section></main>;
}
