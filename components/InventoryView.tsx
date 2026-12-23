"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { ArrowUpDown, ChevronDown, Search, SearchX, SlidersHorizontal, X } from "lucide-react";
import { MARKETPLACE_NOTICE, formatPrice, type Vehicle } from "@/lib/vehicles";
import { cn, toQuery } from "@/lib/utils";
import { VehicleCard, VehicleCardSkeleton } from "./VehicleCard";
import { MobileSheet } from "./MobileSheet";
import { VehicleFilters, type FilterValues } from "./VehicleFilters";

const filterLabels: Record<string, string> = { brand: "Brand", model: "Model", type: "Type", minPrice: "Min", maxPrice: "Max", year: "Year", location: "Location", condition: "Condition", seller: "Seller" };
const filterKeys = Object.keys(filterLabels);

function matchesFilters(vehicle: Vehicle, values: FilterValues) {
  const query = (values.q || "").toLowerCase().trim();
  if (query && !`${vehicle.brand} ${vehicle.model} ${vehicle.type} ${vehicle.location}`.toLowerCase().includes(query)) return false;
  if (values.brand && vehicle.brand !== values.brand) return false;
  if (values.model && vehicle.model !== values.model) return false;
  if (values.type && vehicle.type !== values.type) return false;
  if (values.condition && vehicle.condition !== values.condition) return false;
  if (values.location && vehicle.location !== values.location) return false;
  if (values.seller && vehicle.seller.name !== values.seller) return false;
  if (values.year && vehicle.year !== Number(values.year)) return false;
  if (values.minPrice && vehicle.price < Number(values.minPrice)) return false;
  if (values.maxPrice && vehicle.price > Number(values.maxPrice)) return false;
  return true;
}

function sortedVehicles(items: Vehicle[], sort: string) {
  return [...items].sort((a, b) => {
    if (sort === "price-asc") return a.price - b.price;
    if (sort === "price-desc") return b.price - a.price;
    if (sort === "mileage-asc") return a.mileage - b.mileage;
    if (sort === "newest") return b.createdAt.localeCompare(a.createdAt);
    return Number(Boolean(b.featured)) - Number(Boolean(a.featured)) || b.createdAt.localeCompare(a.createdAt);
  });
}

export function InventoryView({ vehicles }: { vehicles: Vehicle[] }) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const paramsKey = searchParams.toString();
  const values = useMemo<FilterValues>(() => Object.fromEntries(searchParams.entries()), [paramsKey]); // eslint-disable-line react-hooks/exhaustive-deps
  const [query, setQuery] = useState(values.q || "");
  const [filterOpen, setFilterOpen] = useState(false);
  const [draft, setDraft] = useState<FilterValues>(values);
  const [visibleCount, setVisibleCount] = useState(6);
  const [loading, setLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);

  useEffect(() => { setQuery(values.q || ""); setVisibleCount(6); }, [paramsKey]); // eslint-disable-line react-hooks/exhaustive-deps

  const filtered = useMemo(() => sortedVehicles(vehicles.filter((vehicle) => matchesFilters(vehicle, values)), values.sort || "featured"), [values, vehicles]);
  const activeFilters = filterKeys.filter((key) => Boolean(values[key]));
  const draftCount = vehicles.filter((vehicle) => matchesFilters(vehicle, draft)).length;

  function navigate(next: FilterValues) {
    setLoading(true);
    setVisibleCount(6);
    router.push(`${pathname}${toQuery(next)}`, { scroll: false });
    window.setTimeout(() => setLoading(false), 420);
  }

  function submitSearch(event: FormEvent) {
    event.preventDefault();
    navigate({ ...values, q: query.trim() });
  }

  function removeFilter(key: string) {
    const next = { ...values };
    delete next[key];
    if (key === "brand") delete next.model;
    navigate(next);
  }

  function clearFilters() {
    const next: FilterValues = {};
    if (values.q) next.q = values.q;
    if (values.sort) next.sort = values.sort;
    navigate(next);
  }

  function loadMore() {
    setLoadingMore(true);
    window.setTimeout(() => { setVisibleCount((count) => count + 3); setLoadingMore(false); }, 450);
  }

  return (
    <>
      <section className="inventory-intro"><div className="container"><p className="eyebrow">THE COLLECTION</p><div className="inventory-title-row"><div><h1>Exceptional vehicles.<br /><em>Ready for the road.</em></h1><p>Considered listings from trusted sellers across Ethiopia. Filter by make, condition, and location to find the right match.</p></div><span className="inventory-count"><strong>{vehicles.length}</strong> vehicles</span></div></div></section>
      <div className="inventory-sticky">
        <div className="container">
          <form className="inventory-search-row" onSubmit={submitSearch} role="search">
            <label className="inventory-search-input"><span className="sr-only">Search vehicles</span><Search size={19} aria-hidden="true" /><input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Brand, model, or keyword" enterKeyHint="search" /></label>
            <button type="button" className={cn("inventory-tool", activeFilters.length > 0 && "has-filters")} onClick={() => { setDraft({ ...values }); setFilterOpen(true); }} aria-haspopup="dialog"><SlidersHorizontal size={18} /><span>Filters</span>{activeFilters.length > 0 && <b>{activeFilters.length}</b>}</button>
            <label className="inventory-tool sort-tool"><ArrowUpDown size={18} aria-hidden="true" /><span className="sr-only">Sort vehicles</span><select value={values.sort || "featured"} onChange={(event) => navigate({ ...values, sort: event.target.value })} aria-label="Sort vehicles"><option value="featured">Featured</option><option value="newest">Newest</option><option value="price-asc">Price: low to high</option><option value="price-desc">Price: high to low</option><option value="mileage-asc">Lowest mileage</option></select><ChevronDown size={15} aria-hidden="true" /></label>
          </form>
          {(activeFilters.length > 0 || values.q) && <div className="active-filters" aria-label="Active filters">
            {values.q && <button className="filter-chip query-chip" onClick={() => { setQuery(""); removeFilter("q"); }}><span>Search: “{values.q}”</span><X size={14} /></button>}
            {activeFilters.map((key) => <button className="filter-chip" key={key} onClick={() => removeFilter(key)} aria-label={`Remove ${filterLabels[key]} filter ${values[key]}`}><span>{filterLabels[key]}: <strong>{key === "minPrice" || key === "maxPrice" ? formatPrice(Number(values[key])) : values[key]}</strong></span><X size={14} /></button>)}
            <button className="clear-filters" onClick={clearFilters}>Clear filters</button>
          </div>}
        </div>
      </div>
      <section className="container inventory-results" aria-live="polite" aria-busy={loading}>
        <div className="results-summary"><p><strong>{filtered.length}</strong> {filtered.length === 1 ? "vehicle" : "vehicles"} available</p><span>Prices shown in Ethiopian Birr</span></div>
        <p className="demo-notice">{MARKETPLACE_NOTICE}</p>
        {loading ? <div className="inventory-grid">{Array.from({ length: 6 }, (_, index) => <VehicleCardSkeleton key={index} />)}</div> : filtered.length === 0 ? <div className="empty-state"><span><SearchX size={30} /></span><p className="eyebrow">NO EXACT MATCHES</p><h2>Refine your search.</h2><p>Try removing a filter or searching by a different brand, model, or location.</p><button className="button button-primary" onClick={() => { setQuery(""); navigate({}); }}>Clear search</button></div> : <>
          <div className="inventory-grid">{filtered.slice(0, visibleCount).map((vehicle, index) => <VehicleCard vehicle={vehicle} key={vehicle.id} priority={index === 0} />)}{loadingMore && <><VehicleCardSkeleton /><VehicleCardSkeleton /></>}</div>
          {visibleCount < filtered.length && <div className="load-more-wrap"><p>Showing {Math.min(visibleCount, filtered.length)} of {filtered.length} vehicles</p><div className="pagination-track"><span style={{ width: `${Math.min(100, visibleCount / filtered.length * 100)}%` }} /></div><button className="button button-outline" onClick={loadMore} disabled={loadingMore}>{loadingMore ? "Loading vehicles…" : "Load more vehicles"}</button></div>}
        </>}
      </section>
      <MobileSheet open={filterOpen} onClose={() => setFilterOpen(false)} title="Find your vehicle" eyebrow="REFINE YOUR SEARCH" className="filter-sheet" footer={<><button type="button" className="button button-ghost" onClick={() => setDraft({ q: draft.q || "", sort: draft.sort || "" })}>Clear filters</button><button type="button" className="button button-primary" onClick={() => { navigate(draft); setFilterOpen(false); }}>Show {draftCount} {draftCount === 1 ? "vehicle" : "vehicles"}</button></>}>
        <label className="field drawer-keyword"><span>Keyword</span><div className="input-with-icon"><Search size={18} /><input className="input" type="search" value={draft.q || ""} onChange={(event) => setDraft((current) => ({ ...current, q: event.target.value }))} placeholder="Brand, model, or keyword" /></div></label>
        <VehicleFilters values={draft} onChange={(key, value) => setDraft((current) => ({ ...current, [key]: value }))} idPrefix="drawer" catalog={vehicles} />
        <p className="filter-privacy-note">Your search is stored only in this page URL. No account information is included.</p>
      </MobileSheet>
    </>
  );
}
