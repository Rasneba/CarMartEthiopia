"use client";

import { useId } from "react";
import type { FilterValues } from "@/lib/search";
import { locationLabel, type Vehicle } from "@/lib/vehicles";
import { SearchableSelect } from "./SearchableSelect";

const priceSteps = [1, 2, 3, 4, 5, 6, 8, 10, 12, 15, 20, 25, 30, 40, 50].map((million) => million * 1_000_000);
const mileageSteps = [10_000, 25_000, 50_000, 75_000, 100_000, 150_000, 200_000];
const birr = (value: number) => value % 1_000_000 === 0 ? `ETB ${value / 1_000_000}M` : `ETB ${value.toLocaleString("en-US")}`;

type SelectProps = { label: string; value?: string; onChange: (value: string) => void; any: string; options: Array<{ value: string; label: string }>; hideLabel?: boolean };

function FilterSelect({ label, value = "", onChange, any, options, hideLabel }: SelectProps) {
  const id = useId();
  // Keeps a value that came from a shared link but is no longer in the list.
  const missing = value && !options.some((option) => option.value === value);
  return (
    <div className="field">
      <label htmlFor={id} className={hideLabel ? "sr-only" : undefined}>{label}</label>
      <select id={id} className="select" value={value} onChange={(event) => onChange(event.target.value)}>
        <option value="">{any}</option>
        {missing && <option value={value}>{value}</option>}
        {options.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
      </select>
    </div>
  );
}

const plain = (values: string[]) => values.map((value) => ({ value, label: value }));

export function VehicleFilters({ values, onChange, idPrefix = "filter", catalog }: { values: FilterValues; onChange: (changes: FilterValues) => void; idPrefix?: string; catalog: Vehicle[] }) {
  const unique = (pick: (vehicle: Vehicle) => string, source = catalog) => [...new Set(source.map(pick).filter(Boolean))].sort((a, b) => a.localeCompare(b));
  const years = [...new Set(catalog.map((vehicle) => vehicle.year))].sort((a, b) => b - a).map((year) => ({ value: String(year), label: String(year) }));
  const prices = priceSteps.map((price) => ({ value: String(price), label: birr(price) }));
  const single = (key: string) => (value: string) => onChange({ [key]: value });
  const hasVerified = catalog.some((vehicle) => vehicle.seller.verified);
  return (
    <div className="vehicle-filters">
      <SearchableSelect id={`${idPrefix}-brand`} label="Make" value={values.brand || ""} options={unique((vehicle) => vehicle.brand)} onChange={(value) => onChange({ brand: value, model: "" })} placeholder="Any make" />
      <SearchableSelect id={`${idPrefix}-model`} label="Model" value={values.model || ""} options={unique((vehicle) => vehicle.model, catalog.filter((vehicle) => !values.brand || vehicle.brand === values.brand))} onChange={single("model")} placeholder="Any model" />
      <fieldset className="filter-pair"><legend>Price</legend><div>
        <FilterSelect label="Minimum price" hideLabel value={values.minPrice} onChange={single("minPrice")} any="No min" options={prices} />
        <FilterSelect label="Maximum price" hideLabel value={values.maxPrice} onChange={single("maxPrice")} any="No max" options={prices} />
      </div></fieldset>
      <fieldset className="filter-pair"><legend>Year</legend><div>
        <FilterSelect label="From year" hideLabel value={values.minYear} onChange={single("minYear")} any="From" options={years} />
        <FilterSelect label="To year" hideLabel value={values.maxYear} onChange={single("maxYear")} any="To" options={years} />
      </div></fieldset>
      <FilterSelect label="Body type" value={values.type} onChange={single("type")} any="Any body type" options={plain(unique((vehicle) => vehicle.type))} />
      <FilterSelect label="Condition" value={values.condition} onChange={single("condition")} any="Any condition" options={plain(unique((vehicle) => vehicle.condition))} />
      <FilterSelect label="Transmission" value={values.transmission} onChange={single("transmission")} any="Any transmission" options={plain(unique((vehicle) => vehicle.transmission))} />
      <FilterSelect label="Fuel" value={values.fuel} onChange={single("fuel")} any="Any fuel" options={plain(unique((vehicle) => vehicle.fuel))} />
      <FilterSelect label="Mileage" value={values.maxMileage} onChange={single("maxMileage")} any="Any mileage" options={mileageSteps.map((value) => ({ value: String(value), label: `Up to ${value.toLocaleString("en-US")} km` }))} />
      <FilterSelect label="Location" value={values.location} onChange={single("location")} any="Any location" options={unique((vehicle) => vehicle.location).map((value) => ({ value, label: locationLabel(value) }))} />
      <FilterSelect label="Seller type" value={values.sellerType} onChange={single("sellerType")} any="Any seller" options={plain(["Dealership", "Private seller"])} />
      <label className="checkbox-label"><input type="checkbox" checked={Boolean(values.verified)} disabled={!hasVerified && !values.verified} onChange={(event) => onChange({ verified: event.target.checked ? "1" : "" })} /><span>Verified dealerships only{!hasVerified && <small className="field-hint"><br />No current listing is from a verified dealership.</small>}</span></label>
    </div>
  );
}
