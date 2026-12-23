import Link from "next/link";
import { ArrowUpRight, AtSign, MapPin, MessageCircle, Phone, Send } from "lucide-react";
import { Logo } from "./Logo";
import { MARKETPLACE_NOTICE } from "@/lib/vehicles";
import { CONTACT } from "@/lib/contact";

export function Footer() {
  return (
    <footer className="footer">
      <div className="container">
        <div className="footer-grid">
          <div className="footer-brand">
            <Logo light />
            <p>A considered marketplace for exceptional vehicles in Ethiopia, connecting serious buyers with verified sellers.</p>
            <span className="footer-location"><MapPin size={16} /> Addis Ababa, Ethiopia</span>
          </div>
          <div className="footer-column"><h3>Explore</h3><Link href="/cars">All vehicles</Link><Link href="/search">Advanced search</Link><Link href="/#brands">Popular brands</Link><Link href="/favorites">Saved vehicles</Link></div>
          <div className="footer-column"><h3>Marketplace</h3><Link href="/sell">Sell your vehicle</Link><Link href="/dealer">Dealer portal</Link><Link href="/#dealerships">Verified dealers</Link><Link href="/account">My account</Link></div>
          <div className="footer-column"><h3>Contact</h3><a href={CONTACT.whatsappUrl} target="_blank" rel="noreferrer"><MessageCircle size={15} /> WhatsApp {CONTACT.phoneDisplay}</a><a href={CONTACT.telegramUrl} target="_blank" rel="noreferrer"><Send size={15} /> Telegram {CONTACT.telegramHandle}</a><a href={CONTACT.instagramUrl} target="_blank" rel="noreferrer"><AtSign size={15} /> Instagram {CONTACT.instagramHandle}</a><a href={CONTACT.phoneHref}><Phone size={15} /> {CONTACT.phoneDisplay}</a><span>{CONTACT.hours}</span><div className="footer-socials"><a href={CONTACT.instagramUrl} target="_blank" rel="noreferrer" aria-label="Instagram"><span aria-hidden="true">IG</span></a><a href={CONTACT.telegramUrl} target="_blank" rel="noreferrer" aria-label="Telegram"><span aria-hidden="true">TG</span></a><a href={CONTACT.whatsappUrl} target="_blank" rel="noreferrer" aria-label="WhatsApp"><span aria-hidden="true">WA</span></a></div></div>
        </div>
        <div className="footer-demo">{MARKETPLACE_NOTICE}</div>
        <div className="footer-bottom"><span>© 2026 CarMart Ethiopia</span><div><Link href="/offline">Offline information</Link><Link href="/admin">Admin</Link></div><Link href="#top" className="back-to-top">Back to top <ArrowUpRight size={15} /></Link></div>
      </div>
    </footer>
  );
}
