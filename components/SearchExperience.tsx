"use client";

import { FormEvent, useMemo } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Search } from "lucide-react";
import { matchesFilters, type FilterValues } from "@/lib/search";
import { toQuery } from "@/lib/utils";
import type { Vehicle } from "@/lib/vehicles";
import { VehicleFilters } from "./VehicleFilters";

export function SearchExperience({ catalog }: { catalog: Vehicle[] }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const values = useMemo<FilterValues>(() => Object.fromEntries(searchParams.entries()), [searchParams]);
  const count = catalog.filter((vehicle) => matchesFilters(vehicle, values)).length;

  function submit(event: FormEvent) {
    event.preventDefault();
    router.push(`/cars${toQuery(values)}`);
  }

  return (
    <div className="container search-page">
      <div className="page-intro"><h1>Search cars</h1><p>Leave anything you do not mind about empty. The page address keeps your search, so you can save or share it.</p></div>
      <form className="search-form" onSubmit={submit}>
        <VehicleFilters values={values} onChange={(changes) => router.replace(`/search${toQuery({ ...values, ...changes })}`, { scroll: false })} idPrefix="search" catalog={catalog} />
        <div className="button-row search-actions">
          <button className="button button-primary" type="submit"><Search size={19} aria-hidden="true" />Show {count} {count === 1 ? "car" : "cars"}</button>
          {Object.keys(values).length > 0 && <button type="button" className="button button-ghost" onClick={() => router.replace("/search", { scroll: false })}>Clear all</button>}
        </div>
      </form>
    </div>
  );
}
