import { formatPrice, type Vehicle } from "@/lib/vehicles";

export type FilterValues = Record<string, string>;
export const PAGE_SIZE = 24;

export const filterLabels: Record<string, string> = {
  brand: "Make", model: "Model", minYear: "From", maxYear: "To", year: "Year", minPrice: "Min price", maxPrice: "Max price", type: "Body type",
  condition: "Condition", transmission: "Transmission", fuel: "Fuel", maxMileage: "Mileage up to", location: "Location", sellerType: "Seller",
  verified: "Dealership", seller: "Seller",
};
export const filterKeys = Object.keys(filterLabels);

export function filterValueLabel(key: string, value: string) {
  if (key === "minPrice" || key === "maxPrice") return formatPrice(Number(value));
  if (key === "maxMileage") return `${Number(value).toLocaleString("en-US")} km`;
  if (key === "verified") return "Verified only";
  return value;
}

export function matchesFilters(vehicle: Vehicle, values: FilterValues) {
  const words = (values.q || "").toLowerCase().split(/\s+/).filter(Boolean);
  if (words.length) {
    const text = `${vehicle.year} ${vehicle.brand} ${vehicle.model} ${vehicle.trim || ""} ${vehicle.type} ${vehicle.fuel} ${vehicle.location} ${vehicle.seller.name}`.toLowerCase();
    if (!words.every((word) => text.includes(word))) return false;
  }
  for (const key of ["brand", "model", "condition", "transmission", "fuel", "location"] as const) if (values[key] && vehicle[key] !== values[key]) return false;
  // "Electric" used to be a body type, and shared links still use it.
  if (values.type && vehicle.type !== values.type && !(values.type === "Electric" && vehicle.fuel === "Electric")) return false;
  if (values.seller && vehicle.seller.name !== values.seller) return false;
  if (values.sellerType && vehicle.seller.kind !== values.sellerType) return false;
  if (values.verified && !vehicle.seller.verified) return false;
  if (values.year && vehicle.year !== Number(values.year)) return false;
  if (values.minYear && vehicle.year < Number(values.minYear)) return false;
  if (values.maxYear && vehicle.year > Number(values.maxYear)) return false;
  if ((values.minPrice || values.maxPrice) && (vehicle.priceOnRequest || vehicle.price <= 0)) return false;
  if (values.minPrice && vehicle.price < Number(values.minPrice)) return false;
  if (values.maxPrice && vehicle.price > Number(values.maxPrice)) return false;
  if (values.maxMileage && (vehicle.mileage > Number(values.maxMileage) || (vehicle.mileage === 0 && vehicle.condition !== "New"))) return false;
  return true;
}

export function sortVehicles(items: Vehicle[], sort = "featured") {
  const newest = (a: Vehicle, b: Vehicle) => b.createdAt.localeCompare(a.createdAt);
  // Cars without a price or a stated mileage go last instead of pretending to be the lowest.
  const price = (vehicle: Vehicle) => vehicle.priceOnRequest || vehicle.price <= 0 ? null : vehicle.price;
  const mileage = (vehicle: Vehicle) => vehicle.mileage === 0 && vehicle.condition !== "New" ? null : vehicle.mileage;
  const by = (value: (vehicle: Vehicle) => number | null, direction: 1 | -1) => (a: Vehicle, b: Vehicle) => {
    const left = value(a); const right = value(b);
    if (left === null || right === null) return Number(left === null) - Number(right === null) || newest(a, b);
    return (left - right) * direction || newest(a, b);
  };
  const order = sort === "price-asc" ? by(price, 1) : sort === "price-desc" ? by(price, -1) : sort === "mileage-asc" ? by(mileage, 1) : sort === "newest" ? newest
    : (a: Vehicle, b: Vehicle) => Number(Boolean(b.featured)) - Number(Boolean(a.featured)) || newest(a, b);
  return [...items].sort(order);
}

/** Search results only need the card. Leaving out descriptions and extra photos keeps the page small on mobile data. */
export function toCardVehicle(vehicle: Vehicle): Vehicle {
  return { ...vehicle, description: "", features: [], images: vehicle.images.slice(0, 1), seller: { ...vehicle.seller, phone: "", whatsapp: "" } };
}
