import { cleanText } from "@/lib/validation";
import type { NewListingPhoto } from "@/lib/repository";

export const maximumTotalBytes = 4_000_000;

/** A validation failure that names the form field it belongs to. */
export class ListingInputError extends Error {
  constructor(message: string, public status = 400, public field?: string) { super(message); }
}

export function imageSignatureMatches(data: Uint8Array, mimeType: string) {
  if (mimeType === "image/jpeg") return data[0] === 0xff && data[1] === 0xd8 && data[2] === 0xff;
  if (mimeType === "image/png") return data.length >= 8 && data[0] === 0x89 && data[1] === 0x50 && data[2] === 0x4e && data[3] === 0x47 && data[4] === 0x0d && data[5] === 0x0a && data[6] === 0x1a && data[7] === 0x0a;
  if (mimeType === "image/webp") return String.fromCharCode(...data.slice(0, 4)) === "RIFF" && String.fromCharCode(...data.slice(8, 12)) === "WEBP";
  return false;
}

const requiredVehicleFields = ["brand", "model", "year", "mileage", "type", "condition", "transmission", "fuel", "drivetrain", "engine", "color", "seats", "description", "location"];
const maximumLengths: Record<string, number> = { brand: 80, model: 100, trim: 80, transmission: 60, fuel: 60, drivetrain: 60, engine: 120, color: 80, interiorColor: 80, location: 160, importStatus: 120, registrationStatus: 120, ownershipEvidence: 160, inspectionDocuments: 160 };

/** Validates the vehicle part of a listing. Shared by creating and editing. */
export function parseVehicleFields(data: FormData, currentType?: string) {
  for (const field of requiredVehicleFields) if (!String(data.get(field) || "").trim()) throw new ListingInputError(`Missing required field: ${field}`, 400, field);
  const priceOnRequest = String(data.get("priceOnRequest") || "").toLowerCase() === "true";
  if (!priceOnRequest && !String(data.get("price") || "").trim()) throw new ListingInputError("Missing required field: price", 400, "price");
  for (const [field, maximum] of Object.entries(maximumLengths)) {
    if (String(data.get(field) || "").trim().length > maximum) throw new ListingInputError(`${field} is too long.`, 400, field);
  }
  const year = Number(data.get("year"));
  const mileage = Number(data.get("mileage"));
  const price = priceOnRequest ? null : Number(data.get("price"));
  const seats = Number(data.get("seats"));
  const description = cleanText(data.get("description"), 1000);
  const type = String(data.get("type") || "");
  const condition = String(data.get("condition") || "");
  if (!Number.isInteger(year) || year < 1990 || year > new Date().getFullYear() + 1) throw new ListingInputError("Invalid vehicle year.", 400, "year");
  if (!Number.isSafeInteger(mileage) || mileage < 0 || mileage > 2_000_000) throw new ListingInputError("Invalid mileage.", 400, "mileage");
  if (!priceOnRequest && (!Number.isSafeInteger(price) || Number(price) < 1000)) throw new ListingInputError("Invalid price.", 400, "price");
  if (!Number.isInteger(seats) || seats < 1 || seats > 12) throw new ListingInputError("Invalid seat count.", 400, "seats");
  if (!["SUV", "Sedan", "Coupe", "Electric", "Pickup"].includes(type) && type !== currentType) throw new ListingInputError("Invalid vehicle type.", 400, "type");
  if (!["New", "Used", "Certified pre-owned"].includes(condition)) throw new ListingInputError("Invalid vehicle condition.", 400, "condition");
  if (description.length < 20) throw new ListingInputError("Description must contain 20-1,000 characters.", 400, "description");
  const features = String(data.get("features") || "").split(",").map((feature) => feature.trim()).filter(Boolean).slice(0, 30);
  if (features.some((feature) => feature.length > 120)) throw new ListingInputError("Each feature must be 120 characters or fewer.", 400, "features");
  const optional = (field: string, maximum: number) => cleanText(data.get(field), maximum) || undefined;
  return {
    brand: cleanText(data.get("brand"), 80), model: cleanText(data.get("model"), 100), trim: optional("trim", 80),
    year, mileage, price, priceOnRequest, seats, description, features,
    type: type as "SUV" | "Sedan" | "Coupe" | "Electric" | "Pickup", condition: condition as "New" | "Used" | "Certified pre-owned",
    transmission: cleanText(data.get("transmission"), 60), fuel: cleanText(data.get("fuel"), 60), drivetrain: cleanText(data.get("drivetrain"), 60),
    engine: cleanText(data.get("engine"), 120), color: cleanText(data.get("color"), 80), interiorColor: optional("interiorColor", 80),
    location: cleanText(data.get("location"), 160), importStatus: optional("importStatus", 120), registrationStatus: optional("registrationStatus", 120),
    contactPublic: String(data.get("contactPublic") || "").toLowerCase() === "true",
  };
}

export async function parsePhotos(data: FormData, minimum: number): Promise<NewListingPhoto[]> {
  const files = data.getAll("photos").filter((value): value is File => typeof File !== "undefined" && value instanceof File);
  if (files.length < minimum || files.length > 8) throw new ListingInputError("Attach between one and eight photos.", 400, "photos");
  if (files.reduce((total, file) => total + file.size, 0) > maximumTotalBytes) throw new ListingInputError("Compressed photos must total 4 MB or less.", 413, "photos");
  const photos: NewListingPhoto[] = [];
  const clientIds = new Set<string>();
  for (const photo of files) {
    const mimeType = photo.type.toLowerCase();
    if (!["image/webp", "image/jpeg", "image/png"].includes(mimeType)) throw new ListingInputError("Every photo must be WebP, JPEG, or PNG.", 415, "photos");
    if (photo.size === 0 || photo.size > 2.5 * 1024 * 1024) throw new ListingInputError(`${photo.name} exceeds the 2.5 MB compressed-photo limit.`, 413, "photos");
    const clientId = photo.name.replace(/\.[^/.]+$/, "");
    if (!/^[a-zA-Z0-9.-]{2,80}$/.test(clientId) || clientIds.has(clientId)) throw new ListingInputError("Photo identifiers must be unique and valid.", 400, "photos");
    clientIds.add(clientId);
    const bytes = new Uint8Array(await photo.arrayBuffer());
    if (!imageSignatureMatches(bytes, mimeType)) throw new ListingInputError(`${photo.name} does not match its declared image format.`, 415, "photos");
    photos.push({ clientId, mimeType, data: bytes });
  }
  return photos;
}
