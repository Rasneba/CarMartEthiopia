import { randomUUID } from "node:crypto";
import { cache } from "react";
import { query, table, transaction, type DbRow, type QueryExecutor } from "@/lib/db";
import type { Actor } from "@/lib/actor";
import type { Vehicle } from "@/lib/vehicles";
import { getDealershipMembership } from "@/lib/dealerships";

const publicListing = "l.status='Active' AND l.moderation_status='Approved' AND l.lifecycle_status='Published' AND s.status='Approved' AND s.verification_status='Verified'";
const listingFrom = `FROM ${table("listings")} l JOIN ${table("sellers")} s ON s.id=l.seller_id LEFT JOIN ${table("dealerships")} d ON d.seller_id=s.id LEFT JOIN ${table("users")} au ON au.id=l.assigned_staff_user_id`;
const listingSelect = `SELECT l.*,s.name AS seller_name,s.kind AS seller_kind,s.verified AS seller_verified,s.response_time AS seller_response_time,s.member_since AS seller_member_since,
  s.phone AS seller_phone,s.whatsapp AS seller_whatsapp,d.status AS dealership_status,d.verification_level AS dealership_level,au.name AS assigned_staff_name,
  (SELECT count(*)::int FROM ${table("inquiries")} i WHERE i.listing_id=l.id) AS inquiry_count ${listingFrom}`;

type ListingRow = DbRow & {
  id: string; seller_id: string; brand: string; model: string; year: number; price: number | string; mileage: number;
  location: string; condition: Vehicle["condition"]; type: Vehicle["type"]; transmission: string; fuel: string; drivetrain: string;
  engine: string; color: string; seats: number; description: string; features: unknown; status: string; moderation_status: string;
  moderation_reason: string | null; lifecycle_status: string; trim: string | null; interior_color: string | null;
  import_status: string | null; registration_status: string | null; ownership_evidence: string | null; inspection_documents: string | null;
  price_usd: number | string | null; price_on_request: boolean; submitted_at: Date | string | null; published_at: Date | string | null;
  featured: boolean; views: number | string; created_at: Date | string; updated_at: Date | string;
  seller_name: string; seller_kind: Vehicle["seller"]["kind"]; seller_verified: boolean; seller_response_time: string;
  seller_member_since: string; seller_phone: string; seller_whatsapp: string; inquiry_count: number;
  dealership_status: string | null; dealership_level: string | null; assigned_staff_user_id: string | null; assigned_staff_name: string | null;
};
type PhotoRow = DbRow & { id: string; listing_id: string; position: number; source_url: string | null; has_data: boolean };

export type StoredListing = {
  vehicle: Vehicle;
  sellerId: string;
  status: string;
  moderationStatus: string;
  moderationReason: string | null;
  lifecycleStatus: string;
  createdAt: string;
  updatedAt: string;
  inquiryCount: number;
  assignedStaffUserId: string | null;
  assignedStaffName: string | null;
};
export type DealerInventoryItem = { vehicle: Vehicle; status: string; moderationStatus: string; moderationReason: string | null; lifecycleStatus: string; price: number; mileage: number; views: number; inquiries: number; assignedStaffUserId: string | null; assignedStaffName: string | null };
export type DealerStaffOption = { userId: string; fullName: string; role: string };
export type DealerInquiry = { id: string; buyer: string; contact: string; vehicle: string; message: string; time: string; status: string; response: string | null };
export type AdminListingRecord = { vehicle: Vehicle; status: string; availability: string; lifecycleStatus: string; moderationReason: string | null; submitted: string };
export type AdminDealerRecord = { id: string; name: string; area: string; initials: string; status: string; verificationStatus: string; document: string; documentName: string | null; description: string | null; phone: string; email: string };
export type AdminUserRecord = { id: string; name: string; email: string; role: string; status: string; joined: string };
export type AdminInquiryRecord = { id: string; vehicle: string; buyer: string; message: string; status: string; contact: string };
export type NewListingInput = {
  brand: string; model: string; year: number; mileage: number; type: Vehicle["type"]; condition: Vehicle["condition"];
  transmission: string; fuel: string; drivetrain: string; engine: string; color: string; seats: number; description: string;
  features: string[]; price: number | null; priceOnRequest?: boolean; priceUsd?: number | null; trim?: string; interiorColor?: string;
  importStatus?: string; registrationStatus?: string; ownershipEvidence?: string; inspectionDocuments?: string;
  location: string; sellerName: string; phone: string; email: string; sellerType: Vehicle["seller"]["kind"];
};
export type NewListingPhoto = { clientId: string; mimeType: string; data: Uint8Array };

export class RepositoryError extends Error {
  constructor(message: string, public readonly status = 400) { super(message); }
}

function iso(value: Date | string) {
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? new Date(0).toISOString() : date.toISOString();
}

function relativeTime(value: Date | string) {
  const timestamp = new Date(iso(value)).getTime();
  const minutes = Math.max(0, Math.floor((Date.now() - timestamp) / 60_000));
  if (minutes < 1) return "Just now";
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} hour${hours === 1 ? "" : "s"} ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days} day${days === 1 ? "" : "s"} ago`;
  return new Date(timestamp).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric", timeZone: "UTC" });
}

function stringArray(value: unknown): string[] {
  if (Array.isArray(value)) return value.filter((item): item is string => typeof item === "string");
  if (typeof value === "string") {
    try { return stringArray(JSON.parse(value)); } catch { return []; }
  }
  return [];
}

const placeholderContacts = new Set(["251911000000", "251911111111", "251900000000"]);
function publicContact(value: unknown) {
  const digits = String(value || "").replace(/\D/g, "");
  if (digits.length < 9 || placeholderContacts.has(digits)) return "";
  return digits.startsWith("251") ? digits : `251${digits.replace(/^0/, "")}`;
}

function sellerVerificationBadge(row: ListingRow) {
  if (!row.seller_verified) return "";
  if (row.seller_kind === "Private seller") return "Verified Individual Seller";
  if (row.dealership_status === "Approved") return row.dealership_level === "Premium Verified Dealer" ? "Premium Verified Dealer" : "Verified Dealership";
  return "Verified Dealership";
}

function mapVehicle(row: ListingRow, photos: PhotoRow[]): Vehicle {
  const images = photos.sort((a, b) => a.position - b.position).map((photo) => photo.source_url || `/api/listings/${row.id}/photos/${photo.id}`);
  const whatsapp = publicContact(row.seller_whatsapp);
  const phone = publicContact(row.seller_phone);
  return {
    id: row.id, brand: row.brand, model: row.model, year: Number(row.year), price: row.price_on_request ? 0 : Number(row.price ?? 0), priceOnRequest: Boolean(row.price_on_request), mileage: Number(row.mileage),
    location: row.location, condition: row.condition, type: row.type, transmission: row.transmission, fuel: row.fuel,
    drivetrain: row.drivetrain, engine: row.engine, color: row.color, seats: Number(row.seats), description: row.description,
    features: stringArray(row.features), images: images.length ? images : ["/images/vehicle-suv.jpg"],
    seller: {
      name: row.seller_name, kind: row.seller_kind, verified: row.seller_verified, responseTime: row.seller_response_time,
      memberSince: row.seller_member_since, phone: phone ? `+${phone}` : "", whatsapp,
      badge: sellerVerificationBadge(row),
    },
    featured: row.featured, status: row.status, moderationStatus: row.moderation_status, lifecycleStatus: row.lifecycle_status, moderationReason: row.moderation_reason, createdAt: iso(row.created_at), views: Number(row.views),
  };
}

async function fetchListings(where = "", params: unknown[] = []): Promise<StoredListing[]> {
  const result = await query<ListingRow>(`${listingSelect} ${where} ORDER BY l.created_at DESC`, params);
  if (!result.rows.length) return [];
  const photoResult = await query<PhotoRow>(
    `SELECT p.id,p.listing_id,p.position,p.source_url,(p.data IS NOT NULL) AS has_data FROM ${table("listing_photos")} p
     JOIN ${table("listings")} l ON l.id=p.listing_id JOIN ${table("sellers")} s ON s.id=l.seller_id ${where} ORDER BY p.listing_id,p.position`,
    params,
  );
  const grouped = new Map<string, PhotoRow[]>();
  for (const photo of photoResult.rows) grouped.set(photo.listing_id, [...(grouped.get(photo.listing_id) || []), photo]);
  return result.rows.map((row) => ({
    vehicle: mapVehicle(row, grouped.get(row.id) || []), sellerId: row.seller_id, status: row.status,
    moderationStatus: row.moderation_status, moderationReason: row.moderation_reason, lifecycleStatus: row.lifecycle_status, createdAt: iso(row.created_at),
    updatedAt: iso(row.updated_at), inquiryCount: Number(row.inquiry_count), assignedStaffUserId: row.assigned_staff_user_id || null, assignedStaffName: row.assigned_staff_name || null,
  }));
}

export const getPublicVehicles = cache(async (): Promise<Vehicle[]> => {
  const listings = await fetchListings(`WHERE ${publicListing}`);
  return listings.map((listing) => listing.vehicle);
});

export const getPublicDealerships = cache(async () => {
  const result = await query<DbRow & { id: string; name: string; area: string; initials: string; rating: number | string; listings: number }>(
    `SELECT s.id,s.name,s.area,s.initials,s.rating,count(l.id)::int AS listings FROM ${table("sellers")} s
     LEFT JOIN ${table("listings")} l ON l.seller_id=s.id AND l.status='Active' AND l.moderation_status='Approved' AND l.lifecycle_status='Published'
     WHERE s.status='Approved' AND s.verified=true AND s.verification_status='Verified' GROUP BY s.id ORDER BY s.rating DESC,s.name LIMIT 6`,
  );
  return result.rows.map((row) => ({ name: row.name, area: row.area, initials: row.initials, rating: Number(row.rating).toFixed(1), listings: Number(row.listings) }));
});

export async function getVehicleForActor(id: string, actor: Actor | null) {
  const where = actor
    ? `WHERE l.id=$1 AND (${publicListing} OR s.user_id=$2 OR $3='admin'
        OR EXISTS (SELECT 1 FROM ${table("dealerships")} d WHERE d.seller_id=s.id AND d.owner_user_id=$2)
        OR EXISTS (SELECT 1 FROM ${table("dealership_staff")} ds JOIN ${table("dealerships")} d2 ON d2.id=ds.dealership_id
          WHERE d2.seller_id=s.id AND ds.user_id=$2 AND ds.status='Active' AND (ds.role='Manager' OR l.assigned_staff_user_id=$2)))`
    : `WHERE l.id=$1 AND ${publicListing}`;
  const listings = await fetchListings(where, actor ? [id, actor.subject, actor.role] : [id]);
  return listings[0]?.vehicle || null;
}

export async function getAuthorizedPhoto(listingId: string, photoId: string, actor: Actor | null) {
  const visibility = actor
    ? `(${publicListing} OR s.user_id=$3 OR $4='admin'
        OR EXISTS (SELECT 1 FROM ${table("dealerships")} d WHERE d.seller_id=s.id AND d.owner_user_id=$3)
        OR EXISTS (SELECT 1 FROM ${table("dealership_staff")} ds JOIN ${table("dealerships")} d2 ON d2.id=ds.dealership_id
          WHERE d2.seller_id=s.id AND ds.user_id=$3 AND ds.status='Active' AND (ds.role='Manager' OR l.assigned_staff_user_id=$3)))`
    : publicListing;
  const params = actor ? [listingId, photoId, actor.subject, actor.role] : [listingId, photoId];
  const result = await query<DbRow & { mime_type: string; data: Uint8Array }>(
    `SELECT p.mime_type,p.data FROM ${table("listing_photos")} p JOIN ${table("listings")} l ON l.id=p.listing_id
     JOIN ${table("sellers")} s ON s.id=l.seller_id WHERE l.id=$1 AND p.id=$2 AND p.data IS NOT NULL AND ${visibility}`,
    params,
  );
  return result.rows[0] || null;
}

export type DealerProfile = {
  id: string; name: string; kind: string; status: string; verificationStatus: string; email: string; phone: string; whatsapp: string;
  area: string; description: string | null; logoUrl: string | null; documentName: string | null; moderationReason: string | null;
};

type SellerProfileRow = DbRow & {
  id: string; name: string; kind: string; status: string; verification_status: string; email: string; phone: string; whatsapp: string;
  area: string; description: string | null; logo_url: string | null; document_name: string | null; moderation_reason: string | null;
};

function mapDealerProfile(row: SellerProfileRow): DealerProfile {
  return { id: row.id, name: row.name, kind: row.kind, status: row.status, verificationStatus: row.verification_status, email: row.email, phone: row.phone, whatsapp: row.whatsapp, area: row.area, description: row.description, logoUrl: row.logo_url, documentName: row.document_name, moderationReason: row.moderation_reason };
}

export async function getDealerData(actor: Actor) {
  if (!['dealer', 'admin'].includes(actor.role)) {
    const accessMembership = await getDealershipMembership(actor);
    if (!accessMembership) throw new RepositoryError("Dealer authorization required.", 403);
  }
  const membership = await getDealershipMembership(actor);
  let where = "";
  let params: unknown[] = [];
  let seller: DealerProfile | null = null;
  let membershipRole: string | null = null;
  if (actor.role === "admin") {
    where = "";
    params = [];
  } else if (membership?.dealership.sellerId) {
    membershipRole = membership.role;
    if (membership.role === "Sales Staff") {
      where = "WHERE s.id=$1 AND l.assigned_staff_user_id=$2";
      params = [membership.dealership.sellerId, actor.subject];
    } else {
      where = "WHERE s.id=$1";
      params = [membership.dealership.sellerId];
    }
    const sellerResult = await query<SellerProfileRow>(`SELECT id,name,kind,status,verification_status,email,phone,whatsapp,area,description,logo_url,document_name,moderation_reason FROM ${table("sellers")} WHERE id=$1`, [membership.dealership.sellerId]);
    seller = sellerResult.rows[0] ? mapDealerProfile(sellerResult.rows[0]) : null;
  } else if (actor.role === "dealer") {
    where = "WHERE s.user_id=$1";
    params = [actor.subject];
    const sellerResult = await query<SellerProfileRow>(`SELECT id,name,kind,status,verification_status,email,phone,whatsapp,area,description,logo_url,document_name,moderation_reason FROM ${table("sellers")} WHERE user_id=$1`, [actor.subject]);
    seller = sellerResult.rows[0] ? mapDealerProfile(sellerResult.rows[0]) : null;
  } else {
    throw new RepositoryError("Dealer authorization required.", 403);
  }
  const listings = await fetchListings(where, params);
  const inquiryResult = await query<DbRow & { id: string; buyer_name: string; buyer_contact: string; brand: string; model: string; message: string; status: string; response_text: string | null; created_at: Date | string }>(
    `SELECT i.id,i.buyer_name,i.buyer_contact,i.message,i.status,i.response_text,i.created_at,l.brand,l.model FROM ${table("inquiries")} i
     JOIN ${table("listings")} l ON l.id=i.listing_id JOIN ${table("sellers")} s ON s.id=l.seller_id ${where} ORDER BY i.created_at DESC`,
    params,
  );
  const staff = membership?.dealership.id
    ? (await query<DbRow & { user_id: string; full_name: string; role: string }>(
        `SELECT user_id,full_name,role FROM ${table("dealership_staff")} WHERE dealership_id=$1 AND status='Active' AND user_id IS NOT NULL ORDER BY full_name ASC`,
        [membership.dealership.id],
      )).rows.map<DealerStaffOption>((row) => ({ userId: row.user_id, fullName: row.full_name, role: row.role }))
    : [];
  return {
    inventory: listings.map<DealerInventoryItem>((listing) => ({ vehicle: listing.vehicle, status: listing.status, moderationStatus: listing.moderationStatus, moderationReason: listing.moderationReason, lifecycleStatus: listing.lifecycleStatus, price: listing.vehicle.price, mileage: listing.vehicle.mileage, views: listing.vehicle.views, inquiries: listing.inquiryCount, assignedStaffUserId: listing.assignedStaffUserId, assignedStaffName: listing.assignedStaffName })),
    inquiries: inquiryResult.rows.map<DealerInquiry>((row) => ({ id: row.id, buyer: row.buyer_name, contact: row.buyer_contact, vehicle: `${row.brand} ${row.model}`, message: row.message, time: relativeTime(row.created_at), status: row.status, response: row.response_text })),
    sellerName: actor.role === "admin" ? "Marketplace inventory" : seller?.name || listings[0]?.vehicle.seller.name || "Your dealership",
    seller,
    membershipRole,
    staff,
  };
}

export async function getAdminData(actor: Actor) {
  if (actor.role !== "admin") throw new RepositoryError("Administrator authorization required.", 403);
  const listings = await fetchListings();
  const sellers = await query<DbRow & { id: string; name: string; area: string; initials: string; status: string; email: string; verification_status: string; document_name: string | null; description: string | null; phone: string }>(`SELECT id,name,area,initials,status,email,verification_status,document_name,description,phone FROM ${table("sellers")} ORDER BY created_at`);
  const users = await query<DbRow & { id: string; name: string; email: string; role: string; status: string; created_at: Date | string }>(`SELECT id,name,email,role,status,created_at FROM ${table("users")} ORDER BY created_at`);
  const inquiries = await query<DbRow & { id: string; buyer_name: string; buyer_contact: string; brand: string; model: string; message: string; status: string }>(`SELECT i.id,i.buyer_name,i.buyer_contact,i.message,i.status,l.brand,l.model FROM ${table("inquiries")} i JOIN ${table("listings")} l ON l.id=i.listing_id ORDER BY i.created_at DESC`);
  return {
    listings: listings.map<AdminListingRecord>((listing) => ({ vehicle: listing.vehicle, status: listing.moderationStatus, availability: listing.status, lifecycleStatus: listing.lifecycleStatus, moderationReason: listing.moderationReason, submitted: relativeTime(listing.createdAt) })),
    dealers: sellers.rows.map<AdminDealerRecord>((row) => ({ id: row.id, name: row.name, area: row.area, initials: row.initials, status: row.status, verificationStatus: row.verification_status, document: row.document_name ? `Uploaded verification document: ${row.document_name}` : "No verification document uploaded", documentName: row.document_name, description: row.description, phone: row.phone, email: row.email })),
    users: users.rows.map<AdminUserRecord>((row) => ({ id: row.id, name: row.name, email: row.email, role: row.role[0].toUpperCase() + row.role.slice(1), status: row.status, joined: new Date(iso(row.created_at)).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric", timeZone: "UTC" }) })),
    inquiries: inquiries.rows.map<AdminInquiryRecord>((row) => ({ id: row.id, vehicle: `${row.brand} ${row.model}`, buyer: row.buyer_name, message: row.message, status: row.status === "New" ? "Open" : row.status, contact: row.buyer_contact })),
  };
}

export async function getAccountData(actor: Actor) {
  const favorites = await query<DbRow & { count: number }>(`SELECT count(*)::int AS count FROM ${table("favorites")} f JOIN ${table("listings")} l ON l.id=f.listing_id JOIN ${table("sellers")} s ON s.id=l.seller_id WHERE f.user_id=$1 AND ${publicListing}`, [actor.subject]);
  const inquiries = await query<DbRow & { count: number }>(`SELECT count(*)::int AS count FROM ${table("inquiries")} WHERE buyer_user_id=$1`, [actor.subject]);
  return { favorites: Number(favorites.rows[0]?.count || 0), inquiries: Number(inquiries.rows[0]?.count || 0) };
}

export async function getFavoriteIds(userId: string) {
  const result = await query<DbRow & { listing_id: string }>(`SELECT f.listing_id FROM ${table("favorites")} f JOIN ${table("listings")} l ON l.id=f.listing_id JOIN ${table("sellers")} s ON s.id=l.seller_id WHERE f.user_id=$1 AND ${publicListing} ORDER BY f.created_at DESC`, [userId]);
  return result.rows.map((row) => row.listing_id);
}

export async function syncFavorites(userId: string, ids: string[]) {
  const unique = [...new Set(ids.filter((id) => /^[a-zA-Z0-9-]{2,70}$/.test(id)))].slice(0, 100);
  await transaction(async (executor) => {
    for (const id of unique) {
      await executor.query(`INSERT INTO ${table("favorites")} (user_id,listing_id) SELECT $1,l.id FROM ${table("listings")} l JOIN ${table("sellers")} s ON s.id=l.seller_id WHERE l.id=$2 AND ${publicListing} ON CONFLICT DO NOTHING`, [userId, id]);
    }
  });
  return getFavoriteIds(userId);
}

export async function setFavorite(userId: string, id: string, favorite: boolean) {
  if (!/^[a-zA-Z0-9-]{2,70}$/.test(id)) throw new RepositoryError("Invalid vehicle identifier.");
  if (!favorite) {
    await query(`DELETE FROM ${table("favorites")} WHERE user_id=$1 AND listing_id=$2`, [userId, id]);
    return true;
  }
  const result = await query(`INSERT INTO ${table("favorites")} (user_id,listing_id) SELECT $1,l.id FROM ${table("listings")} l JOIN ${table("sellers")} s ON s.id=l.seller_id WHERE l.id=$2 AND ${publicListing} ON CONFLICT DO NOTHING RETURNING listing_id`, [userId, id]);
  if (!result.rowCount) {
    const existing = await query(`SELECT 1 AS present FROM ${table("favorites")} WHERE user_id=$1 AND listing_id=$2`, [userId, id]);
    if (!existing.rowCount) throw new RepositoryError("Vehicle not found.", 404);
  }
  return true;
}

export async function clearFavorites(userId: string) {
  await query(`DELETE FROM ${table("favorites")} WHERE user_id=$1`, [userId]);
}

export async function createInquiry(input: { vehicleId: string; name: string; contact: string; email?: string; phone?: string; message: string }, actor: Actor | null) {
  const vehicle = await query<DbRow & { id: string }>(`SELECT l.id FROM ${table("listings")} l JOIN ${table("sellers")} s ON s.id=l.seller_id WHERE l.id=$1 AND ${publicListing}`, [input.vehicleId]);
  if (!vehicle.rowCount) throw new RepositoryError("Vehicle not found.", 404);
  const id = randomUUID();
  const email = input.email?.trim().toLowerCase() || (input.contact.includes("@") ? input.contact.trim().toLowerCase() : null);
  const phone = input.phone?.trim() || (!input.contact.includes("@") ? input.contact.trim() : null);
  await query(`INSERT INTO ${table("inquiries")} (id,listing_id,buyer_user_id,buyer_name,buyer_contact,buyer_email,buyer_phone,message) VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`, [id, input.vehicleId, actor?.subject || null, input.name, input.contact, email, phone, input.message]);
  return { id, reference: `CM-${id.slice(0, 8).toUpperCase()}` };
}

const listingAccess = `($2='admin' OR s.user_id=$3
  OR EXISTS (SELECT 1 FROM ${table("dealerships")} d WHERE d.seller_id=s.id AND d.owner_user_id=$3)
  OR EXISTS (SELECT 1 FROM ${table("dealership_staff")} ds JOIN ${table("dealerships")} d2 ON d2.id=ds.dealership_id
    WHERE d2.seller_id=s.id AND ds.user_id=$3 AND ds.status='Active' AND (ds.role='Manager' OR l.assigned_staff_user_id=$3)))`;

async function ownedListing(executor: QueryExecutor, actor: Actor, id: string) {
  const result = await executor.query<DbRow & { id: string; status: string; moderation_status: string }>(
    `SELECT l.id,l.status,l.moderation_status FROM ${table("listings")} l JOIN ${table("sellers")} s ON s.id=l.seller_id WHERE l.id=$1 AND ${listingAccess} FOR UPDATE OF l`,
    [id, actor.role, actor.subject],
  );
  return result.rows[0] || null;
}

async function canCreateListing(actor: Actor) {
  if (actor.role === "admin" || actor.role === "dealer" || actor.accountType === "individual_seller") return true;
  return Boolean(await getDealershipMembership(actor));
}

export async function createListing(actor: Actor, input: NewListingInput, photos: NewListingPhoto[], coverId: string) {
  if (!(await canCreateListing(actor))) throw new RepositoryError("An individual seller or dealer account is required to save a listing.", 403);
  if (!photos.length || photos.length > 8) throw new RepositoryError("Attach between one and eight photos.");
  if (!photos.some((photo) => photo.clientId === coverId)) throw new RepositoryError("The selected cover photo is missing.");
  const id = randomUUID();
  const priceValue = input.priceOnRequest ? null : input.price;
  if (!input.priceOnRequest && (!Number.isSafeInteger(priceValue) || Number(priceValue) < 1000)) throw new RepositoryError("Enter a valid price of at least ETB 1,000 or mark price on request.");
  const membership = await getDealershipMembership(actor);
  await transaction(async (executor) => {
    let sellerId = membership?.dealership.sellerId || null;
    let assignedStaffUserId: string | null = membership?.role === "Sales Staff" ? actor.subject : null;
    if (sellerId) {
      const exists = await executor.query<{ id: string }>(`SELECT id FROM ${table("sellers")} WHERE id=$1 FOR UPDATE`, [sellerId]);
      if (!exists.rowCount) sellerId = null;
    }
    if (!sellerId) {
      assignedStaffUserId = null;
      let seller = await executor.query<DbRow & { id: string }>(`SELECT id FROM ${table("sellers")} WHERE user_id=$1 FOR UPDATE`, [actor.subject]);
      if (!seller.rowCount) {
        const newSellerId = randomUUID();
        await executor.query(`INSERT INTO ${table("sellers")} (id,user_id,name,kind,phone,whatsapp,email,initials,status,verification_status) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,'Pending','Pending')`, [newSellerId, actor.subject, input.sellerName, input.sellerType, input.phone, input.phone.replace(/\D/g, ""), input.email, input.sellerName.split(/\s+/).map((part) => part[0]).join("").slice(0, 2).toUpperCase()]);
        seller = { rows: [{ id: newSellerId }], rowCount: 1 };
      } else {
        await executor.query(`UPDATE ${table("sellers")} SET name=$2,kind=$3,phone=$4,whatsapp=$5,email=$6,updated_at=now() WHERE id=$1`, [seller.rows[0].id, input.sellerName, input.sellerType, input.phone, input.phone.replace(/\D/g, ""), input.email]);
      }
      sellerId = seller.rows[0].id;
    }
    await executor.query(
      `INSERT INTO ${table("listings")} (id,seller_id,brand,model,trim,year,price,price_usd,price_on_request,mileage,location,condition,type,transmission,fuel,drivetrain,engine,color,interior_color,seats,description,features,import_status,registration_status,ownership_evidence,inspection_documents,status,moderation_status,lifecycle_status,submitted_at,assigned_staff_user_id)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22::jsonb,$23,$24,$25,$26,'Pending','Pending','Pending Review',now(),$27)`,
      [id, sellerId, input.brand, input.model, input.trim || null, input.year, priceValue, input.priceUsd ?? null, Boolean(input.priceOnRequest), input.mileage, input.location, input.condition, input.type, input.transmission, input.fuel, input.drivetrain, input.engine, input.color, input.interiorColor || null, input.seats, input.description, JSON.stringify(input.features), input.importStatus || null, input.registrationStatus || null, input.ownershipEvidence || null, input.inspectionDocuments || null, assignedStaffUserId],
    );
    const ordered = photos.map((photo, index) => ({ photo, index })).sort((a, b) => Number(b.photo.clientId === coverId) - Number(a.photo.clientId === coverId) || a.index - b.index);
    for (const [position, entry] of ordered.entries()) {
      await executor.query(`INSERT INTO ${table("listing_photos")} (id,listing_id,position,mime_type,data) VALUES ($1,$2,$3,$4,$5)`, [randomUUID(), id, position, entry.photo.mimeType, entry.photo.data]);
    }
  });
  return { id, reference: `CM-${id.slice(0, 8).toUpperCase()}`, photoCount: photos.length };
}

export async function updateDealerListing(actor: Actor, id: string, action: "availability" | "edit" | "resubmit", values: { status?: string; price?: number; mileage?: number; assignedStaffUserId?: string | null; hasAssignment?: boolean }) {
  const assignmentMembership = action === "edit" && values.hasAssignment ? await getDealershipMembership(actor) : null;
  return transaction(async (executor) => {
    if (action === "resubmit") {
      const updated = await executor.query<DbRow & { id: string }>(
        `UPDATE ${table("listings")} l SET status='Pending',moderation_status='Pending',moderation_reason=NULL,lifecycle_status='Pending Review',submitted_at=now(),updated_at=now()
         FROM ${table("sellers")} s WHERE l.id=$1 AND l.seller_id=s.id AND l.moderation_status='Rejected' AND ${listingAccess} RETURNING l.id`,
        [id, actor.role, actor.subject],
      );
      return updated.rowCount ? { status: "Pending", moderationStatus: "Pending", lifecycleStatus: "Pending Review" } : null;
    }
    if (!await ownedListing(executor, actor, id)) return null;
    if (action === "availability") {
      const status = values.status;
      if (!status) throw new RepositoryError("Availability status is required.");
      const updated = await executor.query<DbRow & { lifecycle_status: string }>(
        `UPDATE ${table("listings")} SET status=$2,
           lifecycle_status = CASE
             WHEN $2='Sold' THEN 'Sold' WHEN $2='Reserved' THEN 'Reserved' WHEN $2='Pending' THEN 'Pending Review'
             WHEN $2 IN ('Unavailable','Archived') THEN 'Archived'
             WHEN $2='Active' AND moderation_status='Approved' THEN 'Published'
             ELSE lifecycle_status END,
           updated_at=now() WHERE id=$1 RETURNING lifecycle_status`,
        [id, status],
      );
      return { status, lifecycleStatus: updated.rows[0]?.lifecycle_status };
    }
    let assignedStaffUserId: string | null = null;
    let assignedStaffName: string | null = null;
    if (values.hasAssignment) {
      if (!assignmentMembership || !["Owner", "Manager"].includes(assignmentMembership.role)) throw new RepositoryError("Only the dealership owner or manager can assign listings to staff.", 403);
      if (values.assignedStaffUserId) {
        const staff = await executor.query<DbRow & { user_id: string; full_name: string }>(
          `SELECT user_id,full_name FROM ${table("dealership_staff")} WHERE dealership_id=$1 AND user_id=$2 AND status='Active' AND role='Sales Staff'`,
          [assignmentMembership.dealership.id, values.assignedStaffUserId],
        );
        if (!staff.rows[0]) throw new RepositoryError("Select an active staff member from this dealership.", 400);
        assignedStaffUserId = staff.rows[0].user_id;
        assignedStaffName = staff.rows[0].full_name;
      }
      await executor.query(`UPDATE ${table("listings")} SET assigned_staff_user_id=$2,updated_at=now() WHERE id=$1`, [id, assignedStaffUserId]);
    }
    if (action === "edit") {
      await executor.query(`UPDATE ${table("listings")} SET price=$2,mileage=$3,updated_at=now() WHERE id=$1`, [id, values.price, values.mileage]);
      return { price: values.price, mileage: values.mileage, ...(values.hasAssignment ? { assignedStaffUserId, assignedStaffName } : {}) };
    }
    return values.hasAssignment ? { assignedStaffUserId, assignedStaffName } : { ok: true };
  });
}

export async function deleteListingPhoto(actor: Actor, listingId: string, photoId: string) {
  return transaction(async (executor) => {
    if (!await ownedListing(executor, actor, listingId)) return null;
    const countResult = await executor.query<{ count: number }>(`SELECT count(*)::int AS count FROM ${table("listing_photos")} WHERE listing_id=$1`, [listingId]);
    const count = Number(countResult.rows[0]?.count || 0);
    if (count <= 1) throw new RepositoryError("A listing must keep at least one photograph.");
    const removed = await executor.query(`DELETE FROM ${table("listing_photos")} WHERE listing_id=$1 AND id=$2 RETURNING id`, [listingId, photoId]);
    if (!removed.rowCount) return null;
    const remaining = await executor.query<{ id: string }>(`SELECT id FROM ${table("listing_photos")} WHERE listing_id=$1 ORDER BY position`, [listingId]);
    for (const [index, row] of remaining.rows.entries()) {
      await executor.query(`UPDATE ${table("listing_photos")} SET position=$3 WHERE listing_id=$1 AND id=$2`, [listingId, row.id, 1_000_000 + index]);
    }
    for (const [index, row] of remaining.rows.entries()) {
      await executor.query(`UPDATE ${table("listing_photos")} SET position=$3 WHERE listing_id=$1 AND id=$2`, [listingId, row.id, index]);
    }
    return { ok: true };
  });
}

export async function respondToInquiry(actor: Actor, id: string, message: string) {
  return transaction(async (executor) => {
    const owned = await executor.query<DbRow & { id: string }>(
      `SELECT i.id FROM ${table("inquiries")} i JOIN ${table("listings")} l ON l.id=i.listing_id JOIN ${table("sellers")} s ON s.id=l.seller_id
       WHERE i.id=$1 AND ($2='admin' OR s.user_id=$3
         OR EXISTS (SELECT 1 FROM ${table("dealerships")} d WHERE d.seller_id=s.id AND d.owner_user_id=$3)
         OR EXISTS (SELECT 1 FROM ${table("dealership_staff")} ds JOIN ${table("dealerships")} d2 ON d2.id=ds.dealership_id
           WHERE d2.seller_id=s.id AND ds.user_id=$3 AND ds.status='Active' AND (ds.role='Manager' OR l.assigned_staff_user_id=$3))) FOR UPDATE OF i`,
      [id, actor.role, actor.subject],
    );
    if (!owned.rowCount) return null;
    await executor.query(`UPDATE ${table("inquiries")} SET response_text=$2,status='Replied',updated_at=now() WHERE id=$1`, [id, message]);
    return { id, status: "Replied" };
  });
}

export async function getDealerProfile(actor: Actor) {
  if (actor.role !== "dealer") throw new RepositoryError("Dealer authorization required.", 403);
  const result = await query<SellerProfileRow>(`SELECT id,name,kind,status,verification_status,email,phone,whatsapp,area,description,logo_url,document_name,moderation_reason FROM ${table("sellers")} WHERE user_id=$1`, [actor.subject]);
  return result.rows[0] ? mapDealerProfile(result.rows[0]) : null;
}

export async function updateDealerProfile(actor: Actor, input: { name: string; area: string; phone: string; email: string; description?: string; logoUrl?: string }) {
  const membership = await getDealershipMembership(actor);
  if (membership && membership.role !== "Owner") throw new RepositoryError("Only the dealership owner can update the dealership profile.", 403);
  const sellerId = membership?.role === "Owner" ? membership.dealership.sellerId : null;
  if (actor.role !== "dealer" && !sellerId) throw new RepositoryError("Dealer authorization required.", 403);
  const where = sellerId ? "id=$1" : "user_id=$1";
  const key = sellerId || actor.subject;
  const result = await query<SellerProfileRow>(
    `UPDATE ${table("sellers")} SET name=$2,area=$3,phone=$4,whatsapp=$5,email=$6,description=$7,logo_url=$8,
       status=CASE WHEN status='Rejected' THEN 'Pending' ELSE status END,
       verification_status=CASE WHEN verification_status='Rejected' THEN 'Pending' ELSE verification_status END,
       moderation_reason=CASE WHEN status='Rejected' THEN NULL ELSE moderation_reason END,updated_at=now()
     WHERE ${where}
     RETURNING id,name,kind,status,verification_status,email,phone,whatsapp,area,description,logo_url,document_name,moderation_reason`,
    [key, input.name, input.area, input.phone, input.phone.replace(/\D/g, ""), input.email, input.description || null, input.logoUrl || null],
  );
  if (!result.rows[0]) throw new RepositoryError("Dealer profile not found.", 404);
  return mapDealerProfile(result.rows[0]);
}

export async function saveDealerDocument(actor: Actor, name: string, mimeType: string, data: Uint8Array) {
  if (actor.role !== "dealer") throw new RepositoryError("Dealer authorization required.", 403);
  const result = await query<DbRow & { id: string }>(`UPDATE ${table("sellers")} SET document_name=$2,document_mime=$3,document_data=$4,updated_at=now() WHERE user_id=$1 RETURNING id`, [actor.subject, name, mimeType, data]);
  if (!result.rows[0]) throw new RepositoryError("Dealer profile not found.", 404);
  return { id: result.rows[0].id, documentName: name };
}

export async function getDealerDocument(actor: Actor, sellerId?: string) {
  const id = actor.role === "admin" ? String(sellerId || "") : "";
  if (!/^[a-zA-Z0-9-]{2,70}$/.test(id) && actor.role === "admin") return null;
  const params = actor.role === "admin" ? [id] : [actor.subject];
  const where = actor.role === "admin" ? "id=$1" : "user_id=$1";
  const result = await query<DbRow & { document_name: string | null; document_mime: string | null; document_data: Uint8Array | null }>(`SELECT document_name,document_mime,document_data FROM ${table("sellers")} WHERE ${where}`, params);
  const row = result.rows[0];
  if (!row || !row.document_data || !row.document_mime) return null;
  return { name: row.document_name || "dealer-verification-document", mimeType: row.document_mime, data: row.document_data };
}

export async function moderate(actor: Actor, entity: string, id: string, action: string, reason: string) {
  if (actor.role !== "admin") throw new RepositoryError("Administrator authorization required.", 403);
  return transaction(async (executor) => {
    let status = "";
    if (entity === "listing") {
      const record = await executor.query<DbRow & { id: string }>(`SELECT id FROM ${table("listings")} WHERE id=$1 FOR UPDATE`, [id]);
      if (!record.rowCount) return null;
      status = action === "approve" ? "Approved" : "Rejected";
      await executor.query(
        `UPDATE ${table("listings")} SET moderation_status=$2,moderation_reason=$3,
           lifecycle_status=CASE WHEN $4='approve' THEN 'Published' ELSE 'Rejected' END,
           published_at=CASE WHEN $4='approve' THEN now() ELSE published_at END,
           status=CASE WHEN $4='approve' AND status='Pending' THEN 'Active' WHEN $4='reject' THEN 'Unavailable' ELSE status END,updated_at=now() WHERE id=$1`,
        [id, status, reason || null, action],
      );
    } else if (entity === "dealer") {
      const record = await executor.query<DbRow & { id: string }>(`SELECT id FROM ${table("sellers")} WHERE id=$1 FOR UPDATE`, [id]);
      if (!record.rowCount) return null;
      if (action === "review") {
        status = "Pending";
        await executor.query(`UPDATE ${table("sellers")} SET status='Pending',verified=false,verification_status='Under Review',moderation_reason=$2,reviewed_by=$3,reviewed_at=now(),updated_at=now() WHERE id=$1`, [id, reason || null, actor.subject]);
      } else if (action === "approve") {
        status = "Approved";
        await executor.query(`UPDATE ${table("sellers")} SET status='Approved',verified=true,verification_status='Verified',moderation_reason=$2,reviewed_by=$3,reviewed_at=now(),updated_at=now() WHERE id=$1`, [id, reason || null, actor.subject]);
      } else {
        status = "Rejected";
        await executor.query(`UPDATE ${table("sellers")} SET status='Rejected',verified=false,verification_status='Rejected',moderation_reason=$2,reviewed_by=$3,reviewed_at=now(),updated_at=now() WHERE id=$1`, [id, reason || null, actor.subject]);
      }
    } else if (entity === "user") {
      const record = await executor.query<DbRow & { id: string }>(`SELECT id FROM ${table("users")} WHERE id=$1 FOR UPDATE`, [id]);
      if (!record.rowCount) return null;
      if (id === actor.subject && action === "suspend") throw new RepositoryError("You cannot suspend your own administrator account.");
      status = action === "suspend" ? "Suspended" : "Active";
      await executor.query(`UPDATE ${table("users")} SET status=$2,updated_at=now() WHERE id=$1`, [id, status]);
      if (action === "suspend") await executor.query(`UPDATE ${table("sessions")} SET revoked_at=now() WHERE user_id=$1 AND revoked_at IS NULL`, [id]);
    } else if (entity === "inquiry") {
      const record = await executor.query<DbRow & { id: string }>(`SELECT id FROM ${table("inquiries")} WHERE id=$1 FOR UPDATE`, [id]);
      if (!record.rowCount) return null;
      status = action === "flag" ? "Flagged" : "Resolved";
      await executor.query(`UPDATE ${table("inquiries")} SET status=$2,updated_at=now() WHERE id=$1`, [id, status]);
    } else throw new RepositoryError("Invalid moderation entity.");
    await executor.query(`INSERT INTO ${table("moderation_log")} (entity,record_id,action,reason,moderator_id) VALUES ($1,$2,$3,$4,$5)`, [entity, id, action, reason || null, actor.subject]);
    return { entity, id, action, status };
  });
}
