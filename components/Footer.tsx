import Link from "next/link";
import { CONTACT } from "@/lib/contact";
import { MARKETPLACE_NOTICE } from "@/lib/vehicles";
import { Logo } from "./Logo";

export function Footer() {
  return (
    <footer className="footer">
      <div className="container">
        <div className="footer-grid">
          <div className="footer-brand">
            <Logo light />
            <p>Cars for sale from dealerships and private sellers in Ethiopia, priced in birr. {MARKETPLACE_NOTICE}</p>
          </div>
          <nav className="footer-column" aria-label="Buying">
            <h2>Buying</h2>
            <Link href="/cars">All cars</Link><Link href="/search">Detailed search</Link><Link href="/dealerships">Dealerships</Link><Link href="/favorites">Saved cars</Link>
          </nav>
          <nav className="footer-column" aria-label="Selling">
            <h2>Selling</h2>
            <Link href="/sell">List your car</Link><Link href="/dealership">Register a dealership</Link><Link href="/account">Your account</Link>
          </nav>
          <div className="footer-column">
            <h2>Contact</h2>
            <a href={CONTACT.phoneHref}>{CONTACT.phoneDisplay}</a>
            <a href={CONTACT.whatsappUrl} target="_blank" rel="noreferrer">WhatsApp</a>
            <a href={CONTACT.telegramUrl} target="_blank" rel="noreferrer">Telegram</a>
            <a href={CONTACT.instagramUrl} target="_blank" rel="noreferrer">Instagram</a>
            <span>{CONTACT.hours}</span>
          </div>
        </div>
        <div className="footer-bottom"><span>© {new Date().getFullYear()} CarMart Ethiopia</span><Link href="/offline">Using CarMart offline</Link></div>
      </div>
    </footer>
  );
}
