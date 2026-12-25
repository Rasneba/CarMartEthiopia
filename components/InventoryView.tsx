"use client";

import { FormEvent, useEffect, useMemo, useState, useTransition } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { LayoutGrid, List, Search, SlidersHorizontal, X } from "lucide-react";
import { PAGE_SIZE, filterKeys, filterLabels, filterValueLabel, matchesFilters, sortVehicles, type FilterValues } from "@/lib/search";
import { cn, toQuery } from "@/lib/utils";
import { locationLabel, type Vehicle } from "@/lib/vehicles";
import { EmptyState } from "./EmptyState";
import { MobileSheet } from "./MobileSheet";
import { Pagination } from "./Pagination";
import { VehicleCard } from "./VehicleCard";
import { VehicleFilters } from "./VehicleFilters";

const cars = (count: number) => `${count} ${count === 1 ? "car" : "cars"}`;

export function InventoryView({ vehicles }: { vehicles: Vehicle[] }) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const values = useMemo<FilterValues>(() => Object.fromEntries(searchParams.entries()), [searchParams]);
  const [query, setQuery] = useState(values.q || "");
  const [filterOpen, setFilterOpen] = useState(false);
  const [draft, setDraft] = useState<FilterValues>(values);
  const [pending, startTransition] = useTransition();

  useEffect(() => { setQuery(values.q || ""); }, [values.q]);

  const filtered = useMemo(() => sortVehicles(vehicles.filter((vehicle) => matchesFilters(vehicle, values)), values.sort), [values, vehicles]);
  const activeFilters = filterKeys.filter((key) => Boolean(values[key]));
  const draftCount = vehicles.filter((vehicle) => matchesFilters(vehicle, draft)).length;
  const pages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const page = Math.min(pages, Math.max(1, Math.trunc(Number(values.page)) || 1));
  const listView = values.view === "list";
  const start = (page - 1) * PAGE_SIZE;

  // Any new search starts on the first page.
  function navigate(changes: FilterValues, base: FilterValues = values) {
    const next = { ...base, ...changes, page: "" };
    startTransition(() => router.push(`${pathname}${toQuery(next)}`, { scroll: false }));
  }

  function clearAll() {
    setQuery("");
    navigate({}, { sort: values.sort || "", view: values.view || "" });
  }

  function submitSearch(event: FormEvent) {
    event.preventDefault();
    navigate({ q: query.trim() });
  }

  return (
    <div className="container">
      <div className="page-intro"><h1>Cars for sale in Ethiopia</h1></div>
      <div className="inventory-layout">
        <aside className="inventory-sidebar" aria-label="Filters">
          <div className="filter-heading"><h2>Filters</h2>{activeFilters.length > 0 && <button type="button" className="text-button" onClick={clearAll}>Clear all</button>}</div>
          <VehicleFilters values={values} onChange={(changes) => navigate(changes)} idPrefix="sidebar" catalog={vehicles} />
        </aside>
        <div>
          <form className="inventory-toolbar" onSubmit={submitSearch} role="search">
            <label className="inventory-search-input"><span className="sr-only">Search by make, model, or location</span><Search size={19} aria-hidden="true" /><input className="input" type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Make, model, or location" enterKeyHint="search" /></label>
            <button type="button" className="button button-outline inventory-tool" onClick={() => { setDraft({ ...values }); setFilterOpen(true); }} aria-haspopup="dialog"><SlidersHorizontal size={18} aria-hidden="true" />Filters{activeFilters.length > 0 && <b>{activeFilters.length}</b>}</button>
            <label className="sort-tool"><span className="sr-only">Sort cars</span><select className="select" value={values.sort || "featured"} onChange={(event) => navigate({ sort: event.target.value })}><option value="featured">Featured first</option><option value="newest">Newest first</option><option value="price-asc">Price: low to high</option><option value="price-desc">Price: high to low</option><option value="mileage-asc">Lowest mileage</option></select></label>
            <div className="view-toggle" role="group" aria-label="Layout"><button type="button" aria-pressed={!listView} aria-label="Grid view" onClick={() => navigate({ view: "" })}><LayoutGrid size={19} aria-hidden="true" /></button><button type="button" aria-pressed={listView} aria-label="List view" onClick={() => navigate({ view: "list" })}><List size={20} aria-hidden="true" /></button></div>
          </form>
          {(activeFilters.length > 0 || values.q) && <div className="active-filters" aria-label="Active filters">
            {values.q && <button type="button" className="filter-chip" onClick={() => { setQuery(""); navigate({ q: "" }); }} aria-label={`Remove search ${values.q}`}><span>“{values.q}”</span><X size={14} aria-hidden="true" /></button>}
            {activeFilters.map((key) => <button type="button" className="filter-chip" key={key} onClick={() => navigate(key === "brand" ? { brand: "", model: "" } : { [key]: "" })} aria-label={`Remove ${filterLabels[key]} ${filterValueLabel(key, values[key])}`}><span>{filterLabels[key]}: {key === "location" ? locationLabel(values[key]) : filterValueLabel(key, values[key])}</span><X size={14} aria-hidden="true" /></button>)}
            <button type="button" className="text-button" onClick={clearAll}>Clear all</button>
          </div>}
          <section className="inventory-results" aria-label="Results" aria-busy={pending}>
            {filtered.length > 0 && <div className="results-summary"><p role="status">{pages > 1 ? `${start + 1} to ${Math.min(start + PAGE_SIZE, filtered.length)} of ${cars(filtered.length)}` : cars(filtered.length)}</p><span>Prices in Ethiopian birr</span></div>}
            {filtered.length === 0 ? <EmptyState title="No cars match this search" action={<button type="button" className="button button-dark" onClick={clearAll}>Clear search</button>}>Remove a filter, widen the price or year range, or try another make.</EmptyState> : <>
              <div className={cn("vehicle-grid", listView && "is-list")}>{filtered.slice(start, start + PAGE_SIZE).map((vehicle, index) => <VehicleCard vehicle={vehicle} key={vehicle.id} priority={index === 0} />)}</div>
              <Pagination page={page} pages={pages} hrefFor={(target) => `${pathname}${toQuery({ ...values, page: target > 1 ? target : "" })}`} />
            </>}
          </section>
        </div>
      </div>
      <MobileSheet open={filterOpen} onClose={() => setFilterOpen(false)} title="Filters" className="filter-sheet" footer={<><button type="button" className="button button-ghost" onClick={() => setDraft({ q: draft.q || "", sort: draft.sort || "", view: draft.view || "" })}>Clear all</button><button type="button" className="button button-primary" onClick={() => { navigate({}, draft); setFilterOpen(false); }}>Show {cars(draftCount)}</button></>}>
        <label className="field drawer-keyword"><span>Keyword</span><input className="input" type="search" value={draft.q || ""} onChange={(event) => setDraft((current) => ({ ...current, q: event.target.value }))} placeholder="Make, model, or location" /></label>
        <VehicleFilters values={draft} onChange={(changes) => setDraft((current) => ({ ...current, ...changes }))} idPrefix="drawer" catalog={vehicles} />
      </MobileSheet>
    </div>
  );
}
