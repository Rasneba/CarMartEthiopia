"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import { Search, SlidersHorizontal } from "lucide-react";
import { toQuery } from "@/lib/utils";

export function QuickSearch({ brands }: { brands: string[] }) {
  const router = useRouter();
  const [brand, setBrand] = useState("");
  const [type, setType] = useState("");
  const [maxPrice, setMaxPrice] = useState("");

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    router.push(`/cars${toQuery({ brand, type, maxPrice })}`);
  }

  return (
    <form className="quick-search" id="quick-search" onSubmit={submit} aria-label="Quick vehicle search">
      <div className="quick-search-heading"><div><span className="eyebrow">FIND YOUR NEXT CAR</span><h2>Search the collection</h2></div><SlidersHorizontal size={21} aria-hidden="true" /></div>
      <div className="quick-search-fields">
        <label><span>Brand</span><select value={brand} onChange={(event) => setBrand(event.target.value)}><option value="">All brands</option>{brands.map((item) => <option key={item}>{item}</option>)}</select></label>
        <label><span>Vehicle type</span><select value={type} onChange={(event) => setType(event.target.value)}><option value="">All types</option><option>SUV</option><option>Sedan</option><option>Coupe</option><option>Electric</option><option>Pickup</option></select></label>
        <label><span>Maximum price (ETB)</span><input type="number" inputMode="numeric" min="0" step="100000" placeholder="No maximum" value={maxPrice} onChange={(event) => setMaxPrice(event.target.value)} /></label>
        <button className="button button-primary quick-search-submit" type="submit"><Search size={19} /> Search cars</button>
      </div>
    </form>
  );
}
