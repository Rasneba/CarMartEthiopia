import Link from "next/link";

/** Real links, so pages can be shared and the browser's Back button returns to the same place. */
export function Pagination({ page, pages, hrefFor }: { page: number; pages: number; hrefFor: (page: number) => string }) {
  if (pages < 2) return null;
  return (
    <nav className="pagination" aria-label="Pages">
      {page > 1 ? <Link href={hrefFor(page - 1)} rel="prev">Previous</Link> : <span className="disabled">Previous</span>}
      {Array.from({ length: pages }, (_, index) => index + 1).filter((item) => item === 1 || item === pages || Math.abs(item - page) <= 1).map((item, index, list) => (
        <span key={item} style={{ display: "contents" }}>
          {index > 0 && item - list[index - 1] > 1 && <span aria-hidden="true">…</span>}
          {item === page ? <span aria-current="page">{item}</span> : <Link href={hrefFor(item)} aria-label={`Page ${item}`}>{item}</Link>}
        </span>
      ))}
      {page < pages ? <Link href={hrefFor(page + 1)} rel="next">Next</Link> : <span className="disabled">Next</span>}
    </nav>
  );
}
