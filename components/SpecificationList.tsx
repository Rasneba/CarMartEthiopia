export type Specification = [label: string, value: string | number | null | undefined];

/** Leaves out anything the seller did not state instead of showing a placeholder. */
export function SpecificationList({ items }: { items: Specification[] }) {
  return <dl className="technical-list">{items.filter(([, value]) => value !== null && value !== undefined && String(value).trim()).map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>;
}
