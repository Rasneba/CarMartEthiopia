import importedVehicles from "./importedVehicles.json";

export type Vehicle = {
  id: string;
  brand: string;
  model: string;
  year: number;
  price: number;
  mileage: number;
  location: string;
  condition: "New" | "Used" | "Certified pre-owned";
  type: "SUV" | "Sedan" | "Coupe" | "Electric" | "Pickup";
  transmission: string;
  fuel: string;
  drivetrain: string;
  engine: string;
  color: string;
  seats: number;
  description: string;
  features: string[];
  images: string[];
  trim?: string;
  interiorColor?: string;
  importStatus?: string;
  registrationStatus?: string;
  contactPublic?: boolean;
  seller: {
    id?: string;
    name: string;
    kind: "Dealership" | "Private seller";
    verified: boolean;
    responseTime: string;
    memberSince: string;
    phone: string;
    whatsapp: string;
    badge?: string;
  };
  featured?: boolean;
  status?: string;
  moderationStatus?: string;
  lifecycleStatus?: string;
  moderationReason?: string | null;
  priceOnRequest?: boolean;
  createdAt: string;
  updatedAt?: string;
  views: number;
};

export const bodyTypes = ["SUV", "Sedan", "Coupe", "Pickup"] as const;
export const conditions = ["New", "Used", "Certified pre-owned"] as const;
export const transmissions = ["Automatic", "Manual", "CVT", "Dual-clutch"] as const;
export const fuels = ["Petrol", "Diesel", "Hybrid", "Electric"] as const;
export const NO_PHOTO = "/images/no-photo.png";

const demoSeller = (name: string, verified = true) => ({
  name,
  kind: "Dealership" as const,
  verified,
  responseTime: "Usually responds within 1 hour",
  memberSince: "2022",
  // Deliberately non-routable demo contact details. Replace only after seller authorization.
  phone: "+251911000000",
  whatsapp: "251911000000",
});

const demoVehicles: Vehicle[] = [
  {
    id: "mercedes-g63-2023",
    brand: "Mercedes-Benz",
    model: "G 63 AMG",
    year: 2023,
    price: 24500000,
    mileage: 12400,
    location: "Bole, Addis Ababa",
    condition: "Certified pre-owned",
    type: "SUV",
    transmission: "Automatic",
    fuel: "Petrol",
    drivetrain: "4WD",
    engine: "4.0L V8 Biturbo",
    color: "Obsidian Black",
    seats: 5,
    description: "An exceptional G 63 presented in Obsidian Black with a meticulously maintained service history. This demonstration listing showcases the detail, photography, and verification standards of CarMart Ethiopia.",
    features: ["AMG performance exhaust", "Burmester surround sound", "Panoramic sunroof", "Heated leather seats", "360° camera", "Adaptive suspension", "LED Intelligent Light", "Keyless-Go"],
    images: ["/images/hero-g-wagon.jpg", "/images/g-wagon-interior.jpg"],
    seller: demoSeller("Bole Motors"),
    featured: true,
    createdAt: "2026-12-16",
    views: 1284,
  },
  {
    id: "toyota-land-cruiser-2022",
    brand: "Toyota",
    model: "Land Cruiser V8",
    year: 2022,
    price: 14800000,
    mileage: 28500,
    location: "CMC, Addis Ababa",
    condition: "Used",
    type: "SUV",
    transmission: "Automatic",
    fuel: "Petrol",
    drivetrain: "4WD",
    engine: "4.6L V8",
    color: "Pearl White",
    seats: 7,
    description: "A capable and comfortable Land Cruiser V8 with seven seats, full service records, and a carefully inspected drivetrain. Ideal for both city driving and longer highland journeys.",
    features: ["Seven seats", "Leather upholstery", "Rear entertainment", "Cool box", "Parking sensors", "Cruise control", "Alloy wheels", "Dual-zone climate"],
    images: ["/images/vehicle-land-cruiser.jpg"],
    seller: demoSeller("Merkato Auto House"),
    featured: true,
    createdAt: "2026-12-17",
    views: 968,
  },
  {
    id: "bmw-m4-2024",
    brand: "BMW",
    model: "M4 Competition",
    year: 2024,
    price: 16200000,
    mileage: 8200,
    location: "Old Airport, Addis Ababa",
    condition: "Used",
    type: "Coupe",
    transmission: "Automatic",
    fuel: "Petrol",
    drivetrain: "RWD",
    engine: "3.0L TwinPower Turbo",
    color: "Frozen Grey",
    seats: 4,
    description: "A focused performance coupe with precise handling and everyday usability. Low mileage, balanced tires, and a complete digital service history.",
    features: ["M Sport seats", "Harman Kardon audio", "Laser headlights", "Head-up display", "Wireless charging", "M Drive Professional", "Carbon trim", "Parking assistant"],
    images: ["/images/vehicle-bmw.jpg"],
    seller: demoSeller("Summit Auto Gallery"),
    featured: true,
    createdAt: "2026-12-15",
    views: 1107,
  },
  {
    id: "range-rover-2022",
    brand: "Land Rover",
    model: "Range Rover Autobiography",
    year: 2022,
    price: 18900000,
    mileage: 31200,
    location: "Bole, Addis Ababa",
    condition: "Certified pre-owned",
    type: "SUV",
    transmission: "Automatic",
    fuel: "Petrol",
    drivetrain: "4WD",
    engine: "3.0L Inline-6",
    color: "Santorini Black",
    seats: 5,
    description: "Modern luxury with effortless all-terrain capability. Presented with a quiet cabin, air suspension, and an extensive comfort specification.",
    features: ["Meridian sound", "Air suspension", "Soft-close doors", "Massaging front seats", "Panoramic roof", "Terrain Response 2", "Four-zone climate", "Configurable cabin lighting"],
    images: ["/images/vehicle-range-rover.jpg"],
    seller: demoSeller("CarMart Certified"),
    featured: true,
    createdAt: "2026-12-14",
    views: 842,
  },
  {
    id: "audi-a8-2022",
    brand: "Audi",
    model: "A8 L 55 TFSI",
    year: 2022,
    price: 11500000,
    mileage: 35900,
    location: "Kazanchis, Addis Ababa",
    condition: "Used",
    type: "Sedan",
    transmission: "Automatic",
    fuel: "Petrol",
    drivetrain: "AWD",
    engine: "3.0L V6 Turbo",
    color: "Glacier White",
    seats: 5,
    description: "A serene, long-wheelbase executive saloon with rear-seat comfort and quattro confidence. Regularly serviced and non-accident declared by the seller.",
    features: ["Quattro all-wheel drive", "Matrix LED headlights", "Bang & Olufsen audio", "Rear seat remote", "Ventilated seats", "Adaptive air suspension", "Four-zone climate", "Night vision"],
    images: ["/images/vehicle-sedan.jpg"],
    seller: demoSeller("Kazanchis Motors"),
    createdAt: "2026-12-13",
    views: 634,
  },
  {
    id: "mercedes-amg-gt-2021",
    brand: "Mercedes-Benz",
    model: "AMG GT 63",
    year: 2021,
    price: 17400000,
    mileage: 19800,
    location: "Bole, Addis Ababa",
    condition: "Used",
    type: "Coupe",
    transmission: "Automatic",
    fuel: "Petrol",
    drivetrain: "AWD",
    engine: "4.0L V8 Biturbo",
    color: "Selenite Grey",
    seats: 4,
    description: "Handcrafted performance wrapped in an elegant grand-touring body. A demonstration vehicle with a detailed specification and gallery-ready presentation.",
    features: ["AMG Ride Control", "Burmester audio", "AMG performance seats", "Head-up display", "Burmester surround", "Active rear steering", "Panoramic roof", "Drive modes"],
    images: ["/images/vehicle-sports.jpg"],
    seller: demoSeller("Bole Motors"),
    featured: true,
    createdAt: "2026-12-12",
    views: 779,
  },
  {
    id: "lincoln-navigator-2023",
    brand: "Lincoln",
    model: "Navigator L Reserve",
    year: 2023,
    price: 13600000,
    mileage: 22100,
    location: "Sar Bet, Addis Ababa",
    condition: "Used",
    type: "SUV",
    transmission: "Automatic",
    fuel: "Petrol",
    drivetrain: "4WD",
    engine: "3.5L V6 EcoBoost",
    color: "White Platinum",
    seats: 7,
    description: "Spacious three-row luxury with a refined ride and comprehensive driver assistance. A distinctive option for families seeking comfort without compromise.",
    features: ["Revel audio", "30-way perfect position seats", "Panoramic vista roof", "BlueCruise ready", "Power running boards", "Tri-zone climate", "Wireless phone charging", "Heated second row"],
    images: ["/images/vehicle-suv.jpg"],
    seller: demoSeller("Sar Bet Auto"),
    createdAt: "2026-12-11",
    views: 455,
  },
  {
    id: "lexus-lx600-2023",
    brand: "Lexus",
    model: "LX 600",
    year: 2023,
    price: 19800000,
    mileage: 16700,
    location: "Old Airport, Addis Ababa",
    condition: "Certified pre-owned",
    type: "SUV",
    transmission: "Automatic",
    fuel: "Petrol",
    drivetrain: "4WD",
    engine: "3.4L V6 Twin-Turbo",
    color: "Sonics Quartz",
    seats: 7,
    description: "Luxury and durability in equal measure. This LX 600 combines a quiet, crafted interior with proven four-wheel-drive hardware.",
    features: ["Mark Levinson audio", "Semi-aniline leather", "Multi-terrain select", "Head-up display", "Digital rearview mirror", "Three-row seating", "Panoramic view monitor", "Power tailgate"],
    images: ["/images/vehicle-lexus.jpg"],
    seller: demoSeller("Summit Auto Gallery"),
    featured: true,
    createdAt: "2026-12-10",
    views: 1023,
  },
  {
    id: "porsche-911-2021",
    brand: "Porsche",
    model: "911 Carrera S",
    year: 2021,
    price: 15900000,
    mileage: 14300,
    location: "Bole, Addis Ababa",
    condition: "Used",
    type: "Coupe",
    transmission: "Automatic",
    fuel: "Petrol",
    drivetrain: "RWD",
    engine: "3.0L Flat-6 Twin-Turbo",
    color: "GT Silver",
    seats: 4,
    description: "An iconic sports car with everyday usability and superb service records. Finished in GT Silver with a carefully optioned cabin.",
    features: ["Sport Chrono", "BOSE surround sound", "Sports exhaust", "Adaptive sport seats", "PASM suspension", "Lane keep assist", "Heated steering wheel", "20/21-inch wheels"],
    images: ["/images/vehicle-porsche.jpg"],
    seller: demoSeller("CarMart Certified"),
    createdAt: "2026-12-09",
    views: 891,
  },
];

const imported = importedVehicles as Vehicle[];
export const vehicles: Vehicle[] = [...demoVehicles, ...imported];

export const brands = [...new Set([...["Mercedes-Benz", "Toyota", "BMW", "Land Rover", "Lexus", "Porsche", "Audi", "Lincoln"], ...imported.map((vehicle) => vehicle.brand)])].sort();
export const locations = [...new Set(["Bole, Addis Ababa", "Old Airport, Addis Ababa", "CMC, Addis Ababa", "Kazanchis, Addis Ababa", "Sar Bet, Addis Ababa", "Adama", "Hawassa", "Bahir Dar", ...imported.map((vehicle) => vehicle.location)])];
export const modelsByBrand: Record<string, string[]> = {
  "Mercedes-Benz": ["G 63 AMG", "AMG GT 63", "S 500", "GLE 450"],
  Toyota: ["Land Cruiser V8", "Land Cruiser 300", "RAV4 Hybrid", "Prado"],
  BMW: ["M4 Competition", "X5", "7 Series", "M8"],
  "Land Rover": ["Range Rover Autobiography", "Defender", "Discovery", "Range Rover Sport"],
  Lexus: ["LX 600", "RX 350", "ES 300h", "GX 460"],
  Porsche: ["911 Carrera S", "Cayenne", "Panamera", "Taycan"],
  Audi: ["A8 L 55 TFSI", "Q7", "RS 6", "e-tron GT"],
  Lincoln: ["Navigator L Reserve", "Aviator", "Corsair"],
};
for (const vehicle of imported) {
  const models = modelsByBrand[vehicle.brand] || (modelsByBrand[vehicle.brand] = []);
  if (!models.includes(vehicle.model)) models.push(vehicle.model);
}

export function getVehicle(id: string) {
  return vehicles.find((vehicle) => vehicle.id === id);
}

export function formatPrice(price: number, onRequest = false) {
  if (onRequest || price <= 0) return "Price on request";
  return `ETB ${new Intl.NumberFormat("en-US").format(price)}`;
}

export function formatMileage(mileage: number) {
  return `${new Intl.NumberFormat("en-US").format(mileage)} km`;
}

/** A used car recorded with 0 km means the seller did not state the mileage. */
export function mileageLabel(vehicle: Pick<Vehicle, "mileage" | "condition">) {
  if (vehicle.mileage > 0) return formatMileage(vehicle.mileage);
  return vehicle.condition === "New" ? "0 km" : "Mileage not stated";
}

export function vehicleTitle(vehicle: Pick<Vehicle, "year" | "brand" | "model" | "trim">) {
  return `${vehicle.year} ${vehicle.brand} ${vehicle.model}${vehicle.trim ? ` ${vehicle.trim}` : ""}`;
}

/** Omits the country because every listing on the marketplace is in Ethiopia. */
export function locationLabel(location: string) {
  return location.replace(/,\s*Ethiopia$/i, "");
}

export function formatDate(value: string) {
  return new Date(value).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
}

// The Telegram import filled gaps with defaults: seat counts the posts never
// mentioned and one identical equipment list. Those are not facts about the car.
const importedFeatureDefaults = "Air conditioning|Power windows|Bluetooth connectivity|Reverse camera|Alloy wheels|Cruise control";
const isImported = (vehicle: Pick<Vehicle, "id">) => vehicle.id.startsWith("tg-");

export function statedFeatures(vehicle: Vehicle) {
  if (isImported(vehicle) && [...vehicle.features].sort().join("|") === importedFeatureDefaults.split("|").sort().join("|")) return [];
  return vehicle.features;
}

export function statedSeats(vehicle: Vehicle) {
  return isImported(vehicle) ? null : vehicle.seats;
}

export function statedColor(vehicle: Vehicle) {
  return /^(as shown|clean)$/i.test(vehicle.color.trim()) ? null : vehicle.color;
}

export const MARKETPLACE_NOTICE = "Sellers write their own listings. Inspect the vehicle and check its ownership documents before you pay.";
