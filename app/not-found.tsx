import Link from "next/link";

export default function NotFound() {
  return <main id="top"><div className="container message-page"><h1>Page not found</h1><p>The address may be wrong, or the page may have been removed.</p><div className="button-row"><Link href="/cars" className="button button-primary">Browse cars</Link><Link href="/" className="button button-outline">Go to the homepage</Link></div></div></main>;
}
