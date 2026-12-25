"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Search } from "lucide-react";
import { toQuery } from "@/lib/utils";

const prices = [2, 3, 5, 8, 10, 15, 20, 30];

export function QuickSearch({ makes, models }: { makes: string[]; models: Record<string, string[]> }) {
  const router = useRouter();
  const [brand, setBrand] = useState("");
  const [model, setModel] = useState("");
  const [maxPrice, setMaxPrice] = useState("");

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    router.push(`/cars${toQuery({ brand, model, maxPrice })}`);
  }

  return (
    <form className="quick-search" role="search" aria-label="Search cars" onSubmit={submit}>
      <label className="field"><span>Make</span><select className="select" value={brand} onChange={(event) => { setBrand(event.target.value); setModel(""); }}><option value="">Any make</option>{makes.map((item) => <option key={item}>{item}</option>)}</select></label>
      <label className="field"><span>Model</span><select className="select" value={model} disabled={!brand} onChange={(event) => setModel(event.target.value)}><option value="">{brand ? "Any model" : "Choose a make"}</option>{(models[brand] || []).map((item) => <option key={item}>{item}</option>)}</select></label>
      <label className="field"><span>Price up to</span><select className="select" value={maxPrice} onChange={(event) => setMaxPrice(event.target.value)}><option value="">No limit</option>{prices.map((million) => <option key={million} value={million * 1_000_000}>ETB {million}M</option>)}</select></label>
      <button className="button button-primary" type="submit"><Search size={19} aria-hidden="true" /> Search cars</button>
      <Link href="/search" className="text-link quick-search-more">More search options</Link>
    </form>
  );
}
