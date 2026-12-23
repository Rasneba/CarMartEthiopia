import Link from "next/link";
import { ArrowUpRight } from "lucide-react";

export function SectionHeader({ eyebrow, title, href, linkLabel = "View all" }: { eyebrow?: string; title: string; href?: string; linkLabel?: string }) {
  return (
    <div className="section-header">
      <div>
        {eyebrow && <p className="eyebrow">{eyebrow}</p>}
        <h2>{title}</h2>
      </div>
      {href && <Link href={href} className="text-link">{linkLabel}<ArrowUpRight size={17} aria-hidden="true" /></Link>}
    </div>
  );
}
