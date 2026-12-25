"use client";

import Link from "next/link";

export default function ErrorPage({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return <main id="top"><div className="container message-page" role="alert"><h1>This page could not load</h1><p>The problem is on our side. Try again in a moment.</p><div className="button-row"><button type="button" className="button button-primary" onClick={reset}>Try again</button><Link href="/" className="button button-outline">Go to the homepage</Link></div></div></main>;
}
