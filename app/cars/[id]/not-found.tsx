import Link from "next/link";
import { Footer } from "@/components/Footer";

export default function VehicleNotFound() {
  return <main id="top"><div className="container message-page"><h1>This car is no longer available</h1><p>It may have been sold or removed by the seller.</p><div className="button-row"><Link href="/cars" className="button button-primary">Browse all cars</Link><Link href="/search" className="button button-outline">Search cars</Link></div></div><Footer /></main>;
}
