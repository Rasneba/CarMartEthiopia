"use client";

import { FormEvent, useMemo, useRef } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowRight, Check, RotateCcw, Search, ShieldCheck } from "lucide-react";
import { toQuery } from "@/lib/utils";
import type { Vehicle } from "@/lib/vehicles";
import { VehicleFilters, type FilterValues } from "./VehicleFilters";

export function SearchExperience({ catalog }: { catalog: Vehicle[] }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const paramsKey = searchParams.toString();
  const values = useMemo<FilterValues>(() => Object.fromEntries(searchParams.entries()), [paramsKey]); // eslint-disable-line react-hooks/exhaustive-deps
  const valuesRef = useRef(values);
  valuesRef.current = values;

  function update(key: string, value: string) {
    const next = { ...valuesRef.current, [key]: value };
    if (!value) delete next[key];
    valuesRef.current = next;
    router.replace(`/search${toQuery(next)}`, { scroll: false });
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    router.push(`/cars${toQuery(valuesRef.current)}`);
  }

  function clear() {
    valuesRef.current = {};
    router.replace("/search", { scroll: false });
  }

  const activeCount = Object.keys(valuesRef.current).length;
  return (
    <>
      <section className="search-hero"><div className="container"><p className="eyebrow">A MORE CONSIDERED SEARCH</p><h1>What moves <em>you?</em></h1><p>Tell us what matters. We&apos;ll help you find the right vehicle without the noise.</p><div className="search-hero-trust"><span><Check size={16} /> No sign-in required</span><span><ShieldCheck size={16} /> Verified seller listings</span></div></div></section>
      <div className="container search-form-wrap">
        <form className="dedicated-search-form" onSubmit={submit}>
          <div className="dedicated-search-heading"><div><span className="eyebrow">VEHICLE PREFERENCES</span><h2>Build your search</h2></div>{activeCount > 0 && <button type="button" className="clear-search-button" onClick={clear}><RotateCcw size={16} /> Clear all <span>{activeCount}</span></button>}</div>
          <VehicleFilters values={values} onChange={update} idPrefix="search-page" catalog={catalog} />
          <div className="search-form-actions"><p>Your preferences are saved in the URL, so you can refresh or share this search.</p><button className="button button-primary" type="submit"><Search size={19} /> Search vehicles <ArrowRight size={18} /></button></div>
        </form>
        <div className="popular-searches"><span>Popular right now</span><div><Link href="/cars?type=SUV">Luxury SUVs <ArrowRight size={14} /></Link><Link href="/cars?brand=Toyota">Toyota <ArrowRight size={14} /></Link><Link href="/cars?maxPrice=15000000">Under ETB 15M <ArrowRight size={14} /></Link><Link href="/cars?condition=Certified+pre-owned">Certified pre-owned <ArrowRight size={14} /></Link></div></div>
      </div>
    </>
  );
}
