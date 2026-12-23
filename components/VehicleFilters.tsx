"use client";

import { locations, type Vehicle } from "@/lib/vehicles";
import { SearchableSelect } from "./SearchableSelect";

export type FilterValues = Record<string, string>;
export function VehicleFilters({ values, onChange, idPrefix = "filter", catalog }: { values: FilterValues; onChange: (key: string, value: string) => void; idPrefix?: string; catalog: Vehicle[] }) {
  const availableBrands = [...new Set(catalog.map((vehicle) => vehicle.brand))].sort();
  const availableModels = [...new Set(catalog.filter((vehicle) => !values.brand || vehicle.brand === values.brand).map((vehicle) => vehicle.model))].sort();
  const models = availableModels;
  return (
    <div className="vehicle-filters" data-prefix={idPrefix}>
      <div className="form-grid filter-grid">
        <SearchableSelect label="Brand" value={values.brand || ""} options={availableBrands} onChange={(value) => { onChange("brand", value); onChange("model", ""); }} placeholder="All brands" />
        <SearchableSelect label="Model" value={values.model || ""} options={models} onChange={(value) => onChange("model", value)} placeholder={values.brand ? "All models" : "All models"} />
        <label className="field"><span>Vehicle type</span><select className="select" value={values.type || ""} onChange={(event) => onChange("type", event.target.value)}><option value="">All types</option><option>SUV</option><option>Sedan</option><option>Coupe</option><option>Electric</option><option>Pickup</option></select></label>
        <label className="field"><span>Condition</span><select className="select" value={values.condition || ""} onChange={(event) => onChange("condition", event.target.value)}><option value="">Any condition</option><option>New</option><option>Used</option><option>Certified pre-owned</option></select></label>
      </div>
      <fieldset className="filter-fieldset"><legend>Price range (ETB)</legend><div className="form-grid filter-price-grid"><label className="field"><span>Minimum price</span><div className="input-prefix"><span>ETB</span><input className="input" type="number" inputMode="numeric" min="0" step="100000" placeholder="0" value={values.minPrice || ""} onChange={(event) => onChange("minPrice", event.target.value)} /></div></label><label className="field"><span>Maximum price</span><div className="input-prefix"><span>ETB</span><input className="input" type="number" inputMode="numeric" min="0" step="100000" placeholder="Any" value={values.maxPrice || ""} onChange={(event) => onChange("maxPrice", event.target.value)} /></div></label></div></fieldset>
      <div className="form-grid filter-grid">
        <label className="field"><span>Year</span><select className="select" value={values.year || ""} onChange={(event) => onChange("year", event.target.value)}><option value="">Any year</option>{Array.from({ length: 12 }, (_, index) => 2026 - index).map((year) => <option key={year}>{year}</option>)}</select></label>
        <label className="field"><span>Location</span><select className="select" value={values.location || ""} onChange={(event) => onChange("location", event.target.value)}><option value="">All locations</option>{locations.map((location) => <option key={location}>{location}</option>)}</select></label>
      </div>
    </div>
  );
}
