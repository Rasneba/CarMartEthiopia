import Link from "next/link";

export function SectionHeader({ id, title, detail, href, linkLabel = "View all" }: { id?: string; title: string; detail?: string; href?: string; linkLabel?: string }) {
  return (
    <div className="section-header">
      <div><h2 id={id}>{title}</h2>{detail && <p>{detail}</p>}</div>
      {href && <Link href={href} className="text-link">{linkLabel}</Link>}
    </div>
  );
}
