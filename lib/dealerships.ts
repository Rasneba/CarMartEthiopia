import { createHash, createHmac, randomUUID, timingSafeEqual } from "node:crypto";
import { query, table, transaction, type DbRow, type QueryExecutor } from "@/lib/db";
import type { Actor } from "@/lib/actor";
import { cleanText, initialsFor, isValidEmail, normalizeEmail, normalizeEthiopianPhone, phoneDigits } from "@/lib/validation";
import { logAudit } from "@/lib/audit";
import { dealershipDocumentTypes, documentLabel as metaDocumentLabel, requiredDocumentTypes, type DealershipDocumentType } from "@/lib/dealershipMeta";

export class DealershipError extends Error {
  constructor(message: string, public readonly status = 400) { super(message); }
}

export type DealershipStatus = "Draft" | "Submitted" | "Under Review" | "More Information Required" | "Approved" | "Rejected" | "Suspended" | "Expired";
export type DealershipRole = "Owner" | "Manager" | "Sales Staff";
export type DealershipVerificationLevel = "None" | "Verified Dealership" | "Premium Verified Dealer";
export type { DealershipDocumentType };
export { dealershipDocumentTypes, requiredDocumentTypes };

export type DealershipRecord = {
  id: string; sellerId: string | null; ownerUserId: string;
  legalName: string; tradeName: string | null; tin: string | null; licenseNumber: string | null; legalForm: string | null;
  licenseIssueDate: string | null; licenseExpiryDate: string | null; issuingAuthority: string | null;
  region: string | null; city: string | null; subCity: string | null; address: string | null;
  businessPhone: string | null; businessEmail: string | null;
  status: DealershipStatus; verificationLevel: DealershipVerificationLevel;
  representativeName: string | null; representativePhone: string | null; representativeEmail: string | null;
  representativePosition: string | null; representativeFaydaStatus: string; representativeUserId: string | null;
  authorizationConfirmed: boolean; consentAt: string | null; submittedAt: string | null; reviewedAt: string | null;
  reviewedBy: string | null; identityReviewedAt: string | null; identityReviewedBy: string | null; identityReviewNote: string | null;
  rejectionReason: string | null; expiresAt: string | null; createdAt: string; updatedAt: string;
};

export type DealershipDocumentRecord = {
  id: string; dealershipId: string; type: DealershipDocumentType; label: string; name: string; mimeType: string;
  sizeBytes: number; checksum: string; status: string; reviewNote: string | null; uploadedBy: string | null;
  createdAt: string; signedUrl: string;
};

export type DealershipStaffRecord = {
  id: string; dealershipId: string; userId: string | null; fullName: string; phone: string; email: string | null;
  role: "Manager" | "Sales Staff"; status: string; createdAt: string;
};

export type DealershipLocationRecord = {
  id: string; dealershipId: string; name: string; region: string | null; city: string | null; subCity: string | null;
  address: string; phone: string | null; email: string | null; isPrimary: boolean; verified: boolean; status: string;
  badge: string | null; createdAt: string;
};

export type DealershipHistoryRecord = { id: string; action: string; statusFrom: string | null; statusTo: string; reason: string | null; reviewerId: string | null; createdAt: string };
export type DealershipAuditRecord = { id: string; action: string; detail: string | null; actorUserId: string | null; createdAt: string };
export type DealershipLicenseRecord = { id: string; licenseNumber: string; issueDate: string | null; expiryDate: string | null; issuingAuthority: string | null; createdAt: string };

export type DealershipPermissions = {
  canManageProfile: boolean; canManageStaff: boolean; canManageListings: boolean; canManageEnquiries: boolean;
  canManageBranches: boolean; canUploadDocuments: boolean; canViewDocuments: boolean;
};

export type DealershipWorkspace = {
  dealership: DealershipRecord;
  membershipRole: DealershipRole;
  documents: DealershipDocumentRecord[];
  missingDocuments: DealershipDocumentType[];
  staff: DealershipStaffRecord[];
  locations: DealershipLocationRecord[];
  verifications: DealershipHistoryRecord[];
  licenseHistory: DealershipLicenseRecord[];
  auditLogs: DealershipAuditRecord[];
  permissions: DealershipPermissions;
  inventorySummary: { total: number; active: number; pending: number; sold: number };
  licenseDaysRemaining: number | null;
  reminder: string;
  badge: string | null;
};

export type AdminDealershipRecord = {
  dealership: DealershipRecord;
  ownerName: string; ownerEmail: string; ownerPhone: string | null;
  documents: DealershipDocumentRecord[];
  missingDocuments: DealershipDocumentType[];
  staffCount: number; locationCount: number; verifiedBranchCount: number;
  listingCount: number;
  verifications: DealershipHistoryRecord[];
  locations: DealershipLocationRecord[];
};

type DealershipRow = DbRow & {
  id: string; seller_id: string | null; owner_user_id: string; legal_name: string; trade_name: string | null;
  tin: string | null; license_number: string | null; legal_form: string | null;
  license_issue_date: Date | string | null; license_expiry_date: Date | string | null; issuing_authority: string | null;
  region: string | null; city: string | null; sub_city: string | null; address: string | null;
  business_phone: string | null; business_email: string | null; status: DealershipStatus; verification_level: DealershipVerificationLevel;
  representative_name: string | null; representative_phone: string | null; representative_email: string | null;
  representative_position: string | null; representative_fayda_status: string; representative_user_id: string | null;
  authorization_confirmed: boolean; consent_at: Date | string | null; submitted_at: Date | string | null;
  reviewed_at: Date | string | null; reviewed_by: string | null; identity_reviewed_at: Date | string | null;
  identity_reviewed_by: string | null; identity_review_note: string | null; rejection_reason: string | null;
  expires_at: Date | string | null; created_at: Date | string; updated_at: Date | string;
};
type DocumentRow = DbRow & {
  id: string; dealership_id: string; type: DealershipDocumentType; name: string; mime_type: string; size_bytes: number;
  checksum: string; status: string; review_note: string | null; uploaded_by: string | null; created_at: Date | string;
};

/* ---------- normalization and validation ---------- */

export function normalizeTin(value: unknown) {
  return String(value ?? "").replace(/[\s-]/g, "");
}

export function tinError(value: unknown) {
  const tin = normalizeTin(value);
  if (!tin) return "TIN number is required.";
  if (!/^\d{10}$/.test(tin)) return "TIN must contain exactly 10 digits. Format validation does not confirm official tax registration.";
  return "";
}

export function normalizeLicenseNumber(value: unknown) {
  return String(value ?? "").trim().toUpperCase().replace(/\s+/g, " ");
}

export function licenseNumberError(value: unknown) {
  const license = normalizeLicenseNumber(value);
  if (!license) return "Trade license number is required.";
  if (!/^[A-Z0-9][A-Z0-9/-]{3,39}$/.test(license)) return "Enter a valid trade license number (4-40 letters, digits, / or -).";
  return "";
}

export function normalizeDateInput(value: unknown): string | null | undefined {
  const text = String(value ?? "").trim();
  if (!text) return null;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(text)) return undefined;
  const parsed = new Date(`${text}T00:00:00.000Z`);
  if (Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== text) return undefined;
  return text;
}

function dateOnly(value: unknown): string | null {
  if (!value) return null;
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  const match = String(value).match(/^(\d{4}-\d{2}-\d{2})/);
  return match ? match[1] : null;
}

function iso(value: unknown): string | null {
  if (!value) return null;
  const date = value instanceof Date ? value : new Date(String(value));
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

function todayUtc() {
  return new Date().toISOString().slice(0, 10);
}

function nameTokens(name: string) {
  const ignored = new Set(["plc", "sc", "llc", "ltd", "limited", "private", "pvt", "share", "company", "the", "and"]);
  return name.toLowerCase().replace(/[^a-z0-9\s]/g, " ").split(/\s+/).filter((token) => token.length > 1 && !ignored.has(token));
}

export function businessNamesConsistent(legalName: string, tradeName: string) {
  const a = new Set(nameTokens(legalName));
  const b = nameTokens(tradeName);
  if (!a.size || !b.length) return true;
  return b.some((token) => a.has(token));
}

/* ---------- signed URLs ---------- */

function signingSecret() {
  return process.env.AUTH_SECRET || "local-demo-secret-change-in-production";
}

export function documentSignedUrl(documentId: string, expiresInSeconds = 600) {
  const expires = Math.floor(Date.now() / 1000) + expiresInSeconds;
  const signature = createHmac("sha256", signingSecret()).update(`${documentId}.${expires}`).digest("base64url");
  return `/api/dealerships/documents/${encodeURIComponent(documentId)}?expires=${expires}&signature=${signature}`;
}

export function verifyDocumentSignature(documentId: string, expires: string | null, signature: string | null) {
  if (!expires || !signature) return false;
  const expiresNumber = Number(expires);
  if (!Number.isSafeInteger(expiresNumber) || expiresNumber < Math.floor(Date.now() / 1000)) return false;
  const expected = createHmac("sha256", signingSecret()).update(`${documentId}.${expiresNumber}`).digest("base64url");
  const provided = Buffer.from(signature);
  const target = Buffer.from(expected);
  return provided.length === target.length && timingSafeEqual(provided, target);
}

/* ---------- mapping ---------- */

function mapDealership(row: DealershipRow): DealershipRecord {
  return {
    id: row.id, sellerId: row.seller_id, ownerUserId: row.owner_user_id,
    legalName: row.legal_name, tradeName: row.trade_name ?? null, tin: row.tin ?? null,
    licenseNumber: row.license_number ?? null, legalForm: row.legal_form ?? null,
    licenseIssueDate: dateOnly(row.license_issue_date), licenseExpiryDate: dateOnly(row.license_expiry_date),
    issuingAuthority: row.issuing_authority ?? null, region: row.region ?? null, city: row.city ?? null,
    subCity: row.sub_city ?? null, address: row.address ?? null,
    businessPhone: row.business_phone ?? null, businessEmail: row.business_email ?? null,
    status: row.status, verificationLevel: row.verification_level,
    representativeName: row.representative_name ?? null, representativePhone: row.representative_phone ?? null,
    representativeEmail: row.representative_email ?? null, representativePosition: row.representative_position ?? null,
    representativeFaydaStatus: row.representative_fayda_status, representativeUserId: row.representative_user_id ?? null,
    authorizationConfirmed: Boolean(row.authorization_confirmed), consentAt: iso(row.consent_at),
    submittedAt: iso(row.submitted_at), reviewedAt: iso(row.reviewed_at), reviewedBy: row.reviewed_by ?? null,
    identityReviewedAt: iso(row.identity_reviewed_at), identityReviewedBy: row.identity_reviewed_by ?? null,
    identityReviewNote: row.identity_review_note ?? null, rejectionReason: row.rejection_reason ?? null,
    expiresAt: iso(row.expires_at), createdAt: iso(row.created_at) || new Date().toISOString(),
    updatedAt: iso(row.updated_at) || new Date().toISOString(),
  };
}

function documentLabel(type: string) {
  return metaDocumentLabel(type);
}

function mapDocument(row: DocumentRow): DealershipDocumentRecord {
  return {
    id: row.id, dealershipId: row.dealership_id, type: row.type, label: documentLabel(row.type), name: row.name,
    mimeType: row.mime_type, sizeBytes: Number(row.size_bytes), checksum: row.checksum, status: row.status,
    reviewNote: row.review_note ?? null, uploadedBy: row.uploaded_by ?? null,
    createdAt: iso(row.created_at) || new Date().toISOString(), signedUrl: documentSignedUrl(row.id),
  };
}

function mapStaff(row: DbRow & DealershipStaffRow): DealershipStaffRecord {
  return {
    id: row.id, dealershipId: row.dealership_id, userId: row.user_id ?? null, fullName: row.full_name,
    phone: row.phone, email: row.email ?? null, role: row.role, status: row.status,
    createdAt: iso(row.created_at) || new Date().toISOString(),
  };
}
type DealershipStaffRow = {
  id: string; dealership_id: string; user_id: string | null; full_name: string; phone: string; email: string | null;
  role: "Manager" | "Sales Staff"; status: string; created_at: Date | string;
};

function mapLocation(row: DbRow & DealershipLocationRow): DealershipLocationRecord {
  const verified = Boolean(row.verified);
  return {
    id: row.id, dealershipId: row.dealership_id, name: row.name, region: row.region ?? null, city: row.city ?? null,
    subCity: row.sub_city ?? null, address: row.address, phone: row.phone ?? null, email: row.email ?? null,
    isPrimary: Boolean(row.is_primary), verified, status: row.status,
    badge: verified ? "Verified Dealer Branch" : null,
    createdAt: iso(row.created_at) || new Date().toISOString(),
  };
}
type DealershipLocationRow = {
  id: string; dealership_id: string; name: string; region: string | null; city: string | null; sub_city: string | null;
  address: string; phone: string | null; email: string | null; is_primary: boolean; verified: boolean; status: string;
  created_at: Date | string;
};

function mapHistory(row: DbRow & { id: string; action: string; status_from: string | null; status_to: string; reason: string | null; reviewer_id: string | null; created_at: Date | string }): DealershipHistoryRecord {
  return { id: row.id, action: row.action, statusFrom: row.status_from, statusTo: row.status_to, reason: row.reason, reviewerId: row.reviewer_id, createdAt: iso(row.created_at) || new Date().toISOString() };
}

/* ---------- audit ---------- */

async function writeDealershipAudit(executor: QueryExecutor, dealershipId: string, actorUserId: string | null, action: string, detail: string | null, metadata: Record<string, unknown> = {}) {
  await executor.query(
    `INSERT INTO ${table("dealership_audit_logs")} (dealership_id,actor_user_id,action,detail,metadata) VALUES ($1,$2,$3,$4,$5::jsonb)`,
    [dealershipId, actorUserId, action, detail, JSON.stringify(metadata)],
  );
}

async function writeVerification(executor: QueryExecutor, dealershipId: string, action: string, statusFrom: string | null, statusTo: string, reason: string | null, reviewerId: string | null, metadata: Record<string, unknown> = {}) {
  await executor.query(
    `INSERT INTO ${table("dealership_verifications")} (id,dealership_id,action,status_from,status_to,reason,reviewer_id,metadata) VALUES ($1,$2,$3,$4,$5,$6,$7,$8::jsonb)`,
    [randomUUID(), dealershipId, action, statusFrom, statusTo, reason, reviewerId, JSON.stringify(metadata)],
  );
}

/* ---------- membership and permissions ---------- */

export type DealershipMembership = { dealership: DealershipRecord; role: DealershipRole };

/** Addis Ababa is both a city and a region, so the same name must not appear twice. */
function publicArea({ subCity, city, region, address }: { subCity?: string | null; city?: string | null; region?: string | null; address?: string | null }) {
  const parts = [subCity, city, region].map((part) => (part || "").trim()).filter(Boolean);
  return parts.filter((part, index) => parts.findIndex((other) => other.toLowerCase() === part.toLowerCase()) === index).join(", ") || address || "Addis Ababa";
}

export async function getDealershipMembership(actor: Actor): Promise<DealershipMembership | null> {
  const owned = await query<DealershipRow>(`SELECT * FROM ${table("dealerships")} WHERE owner_user_id=$1 ORDER BY created_at ASC LIMIT 1`, [actor.subject]);
  if (owned.rows[0]) return { dealership: mapDealership(owned.rows[0]), role: "Owner" };
  const ownerRecord = await query<DealershipRow & { membership_role: string }>(
    `SELECT d.*,coalesce(o.role,'Owner') AS membership_role FROM ${table("dealership_owners")} o JOIN ${table("dealerships")} d ON d.id=o.dealership_id WHERE o.user_id=$1 ORDER BY o.is_primary DESC,d.created_at ASC LIMIT 1`,
    [actor.subject],
  );
  if (ownerRecord.rows[0]) {
    const role = ownerRecord.rows[0].membership_role === "Manager" ? "Manager" : "Owner";
    return { dealership: mapDealership(ownerRecord.rows[0]), role };
  }
  const staff = await query<DealershipRow & { membership_role: string }>(
    `SELECT d.*,s.role AS membership_role FROM ${table("dealership_staff")} s JOIN ${table("dealerships")} d ON d.id=s.dealership_id WHERE s.user_id=$1 AND s.status='Active' ORDER BY d.created_at ASC LIMIT 1`,
    [actor.subject],
  );
  if (staff.rows[0]) {
    const role: DealershipRole = staff.rows[0].membership_role === "Manager" ? "Manager" : "Sales Staff";
    return { dealership: mapDealership(staff.rows[0]), role };
  }
  return null;
}

export async function canAccessDealerWorkspace(actor: Actor) {
  if (actor.role === "admin" || actor.role === "dealer" || actor.accountType === "individual_seller") return true;
  return Boolean(await getDealershipMembership(actor));
}

export function permissionsFor(role: DealershipRole): DealershipPermissions {
  if (role === "Owner") return { canManageProfile: true, canManageStaff: true, canManageListings: true, canManageEnquiries: true, canManageBranches: true, canUploadDocuments: true, canViewDocuments: true };
  if (role === "Manager") return { canManageProfile: false, canManageStaff: true, canManageListings: true, canManageEnquiries: true, canManageBranches: true, canUploadDocuments: true, canViewDocuments: true };
  return { canManageProfile: false, canManageStaff: false, canManageListings: true, canManageEnquiries: true, canManageBranches: false, canUploadDocuments: false, canViewDocuments: false };
}

async function requireMember(actor: Actor, roles: DealershipRole[]) {
  const membership = await getDealershipMembership(actor);
  if (!membership) throw new DealershipError("Dealership membership authorization required.", 403);
  if (!roles.includes(membership.role)) throw new DealershipError("Your dealership role does not allow this action.", 403);
  return membership;
}

/* ---------- document helpers ---------- */

async function listDocuments(dealershipId: string, executor?: QueryExecutor): Promise<DealershipDocumentRecord[]> {
  const sql = `SELECT id,dealership_id,type,name,mime_type,size_bytes,checksum,status,review_note,uploaded_by,created_at FROM ${table("dealership_documents")} WHERE dealership_id=$1 ORDER BY created_at DESC`;
  const rows = executor ? (await executor.query<DocumentRow>(sql, [dealershipId])).rows : (await query<DocumentRow>(sql, [dealershipId])).rows;
  return rows.map(mapDocument);
}

export function missingRequiredDocuments(documents: { type: string; status: string }[]) {
  const present = new Set(documents.filter((doc) => doc.status !== "Rejected").map((doc) => doc.type));
  return requiredDocumentTypes.filter((type) => !present.has(type));
}

async function resolveOwnerEmail(dealership: DealershipRecord, executor?: QueryExecutor) {
  const sql = `SELECT email FROM ${table("users")} WHERE id=$1`;
  const rows = executor ? (await executor.query<{ email: string }>(sql, [dealership.ownerUserId])).rows : (await query<{ email: string }>(sql, [dealership.ownerUserId])).rows;
  return rows[0]?.email || "";
}

export function submissionErrors(dealership: DealershipRecord, documents: { type: string; status: string }[], options: { nameConsistencyConfirmed: boolean; ownerEmail: string }) {
  const errors: string[] = [];
  if (dealership.legalName.trim().length < 2) errors.push("Registered business name is required.");
  if (!dealership.tradeName || dealership.tradeName.trim().length < 2) errors.push("Trade name is required.");
  const tin = tinError(dealership.tin);
  if (tin) errors.push(tin);
  const license = licenseNumberError(dealership.licenseNumber);
  if (license) errors.push(license);
  if (!dealership.legalForm) errors.push("Business legal form is required.");
  if (!dealership.licenseIssueDate) errors.push("License issue date is required.");
  if (!dealership.licenseExpiryDate) errors.push("License expiry date is required.");
  if (dealership.licenseIssueDate && dealership.licenseExpiryDate && dealership.licenseExpiryDate < dealership.licenseIssueDate) errors.push("License expiry date must be after the issue date.");
  if (dealership.licenseExpiryDate && dealership.licenseExpiryDate < todayUtc()) errors.push("The trade license has expired. Upload a current license before submitting.");
  if (!dealership.issuingAuthority) errors.push("License issuing authority is required.");
  if (!dealership.region || !dealership.city) errors.push("Business region and city are required.");
  if (!dealership.address || dealership.address.trim().length < 4) errors.push("Physical business address is required.");
  if (!dealership.businessPhone) errors.push("A valid Ethiopian business phone number is required.");
  if (!dealership.businessEmail || !isValidEmail(dealership.businessEmail)) errors.push("A valid business email address is required.");
  if (!dealership.representativeName || dealership.representativeName.trim().length < 2) errors.push("Authorized representative full name is required.");
  if (!dealership.representativePhone) errors.push("A valid Ethiopian mobile number for the representative is required.");
  if (!dealership.representativeEmail || !isValidEmail(dealership.representativeEmail)) errors.push("A valid representative email address is required.");
  if (!dealership.representativePosition) errors.push("Representative position in the company is required.");
  if (!dealership.authorizationConfirmed) errors.push("Confirm the representative is authorized to act for the dealership.");
  if (dealership.tradeName && dealership.legalName && !businessNamesConsistent(dealership.legalName, dealership.tradeName) && !options.nameConsistencyConfirmed) {
    errors.push("The trade name does not share a clear term with the registered business name. Confirm the name consistency or correct the details.");
  }
  const missing = missingRequiredDocuments(documents);
  if (missing.length) errors.push(`Upload the following documents: ${missing.map(documentLabel).join(", ")}.`);
  const representativeDiffers = Boolean(dealership.representativeEmail && options.ownerEmail && dealership.representativeEmail.toLowerCase() !== options.ownerEmail.toLowerCase());
  if (representativeDiffers && !documents.some((doc) => doc.type === "representative_authorization" && doc.status !== "Rejected")) {
    errors.push("Upload the representative authorization document because the representative is not the account owner.");
  }
  return errors;
}

async function assertNoDuplicates(tin: string | null, licenseNumber: string | null, excludeId: string | null, executor?: QueryExecutor) {
  const run = async <T extends DbRow>(sql: string, params: unknown[]) => executor ? (await executor.query<T>(sql, params)).rows : (await query<T>(sql, params)).rows;
  if (tin) {
    const existing = await run<{ id: string }>(`SELECT id FROM ${table("dealerships")} WHERE lower(tin)=lower($1) AND status <> 'Rejected' AND id <> $2 LIMIT 1`, [tin, excludeId || ""]);
    if (existing[0]) throw new DealershipError("A dealership with this TIN already exists. Duplicate TIN registration is not allowed.", 409);
  }
  if (licenseNumber) {
    const existing = await run<{ id: string }>(`SELECT id FROM ${table("dealerships")} WHERE lower(license_number)=lower($1) AND status <> 'Rejected' AND id <> $2 LIMIT 1`, [licenseNumber, excludeId || ""]);
    if (existing[0]) throw new DealershipError("A dealership with this trade license number already exists.", 409);
  }
}

/* ---------- registration ---------- */

type DraftInput = Record<string, unknown>;

function has(input: DraftInput, key: string) {
  return Object.prototype.hasOwnProperty.call(input, key);
}

export async function saveDealershipDraft(actor: Actor, input: DraftInput) {
  if (actor.role !== "dealer" && actor.role !== "admin") throw new DealershipError("Register a dealer account before completing dealership onboarding.", 403);
  const existingMembership = await getDealershipMembership(actor);
  if (existingMembership && existingMembership.role !== "Owner") throw new DealershipError("Only the dealership owner can edit business registration details.", 403);

  const existing = existingMembership?.dealership || null;

  const legalName = cleanText(has(input, "legalName") ? input.legalName : existing?.legalName, 160);
  if (legalName.length < 2) throw new DealershipError("Enter the registered business name (2-160 characters).", 400);
  const tradeNameRaw = has(input, "tradeName") ? cleanText(input.tradeName, 160) : existing?.tradeName || "";
  const legalForm = cleanText(has(input, "legalForm") ? input.legalForm : existing?.legalForm, 80) || null;
  const tinRaw = has(input, "tin") ? normalizeTin(input.tin) : existing?.tin || "";
  const tin = tinRaw || null;
  if (tin) { const error = tinError(tin); if (error) throw new DealershipError(error, 400); }
  const licenseNumberRaw = has(input, "licenseNumber") ? normalizeLicenseNumber(input.licenseNumber) : existing?.licenseNumber || "";
  const licenseNumber = licenseNumberRaw || null;
  if (licenseNumber) { const error = licenseNumberError(licenseNumber); if (error) throw new DealershipError(error, 400); }

  const issueRaw = has(input, "licenseIssueDate") ? normalizeDateInput(input.licenseIssueDate) : existing?.licenseIssueDate ?? null;
  if (issueRaw === undefined) throw new DealershipError("License issue date must be a valid YYYY-MM-DD date.", 400);
  const expiryRaw = has(input, "licenseExpiryDate") ? normalizeDateInput(input.licenseExpiryDate) : existing?.licenseExpiryDate ?? null;
  if (expiryRaw === undefined) throw new DealershipError("License expiry date must be a valid YYYY-MM-DD date.", 400);

  const issuingAuthority = cleanText(has(input, "issuingAuthority") ? input.issuingAuthority : existing?.issuingAuthority, 160) || null;
  const region = cleanText(has(input, "region") ? input.region : existing?.region, 100) || null;
  const city = cleanText(has(input, "city") ? input.city : existing?.city, 100) || null;
  const subCity = cleanText(has(input, "subCity") ? input.subCity : existing?.subCity, 120) || null;
  const address = cleanText(has(input, "address") ? input.address : existing?.address, 300) || null;

  let businessPhone: string | null = existing?.businessPhone || null;
  if (has(input, "businessPhone")) {
    const raw = String(input.businessPhone ?? "").trim();
    businessPhone = raw ? normalizeEthiopianPhone(raw) : null;
    if (raw && !businessPhone) throw new DealershipError("Enter a valid Ethiopian business phone number, for example 0911 123 456.", 400);
  }
  let businessEmail: string | null = existing?.businessEmail || null;
  if (has(input, "businessEmail")) {
    const value = normalizeEmail(input.businessEmail);
    if (value && !isValidEmail(value)) throw new DealershipError("Enter a valid business email address.", 400);
    businessEmail = value || null;
  }

  const representativeName = cleanText(has(input, "representativeName") ? input.representativeName : existing?.representativeName, 120) || null;
  let representativePhone: string | null = existing?.representativePhone || null;
  if (has(input, "representativePhone")) {
    const raw = String(input.representativePhone ?? "").trim();
    representativePhone = raw ? normalizeEthiopianPhone(raw) : null;
    if (raw && !representativePhone) throw new DealershipError("Enter a valid Ethiopian mobile number for the representative.", 400);
  }
  let representativeEmail: string | null = existing?.representativeEmail || null;
  if (has(input, "representativeEmail")) {
    const value = normalizeEmail(input.representativeEmail);
    if (value && !isValidEmail(value)) throw new DealershipError("Enter a valid representative email address.", 400);
    representativeEmail = value || null;
  }
  const representativePosition = cleanText(has(input, "representativePosition") ? input.representativePosition : existing?.representativePosition, 120) || null;
  const authorizationConfirmed = has(input, "authorizationConfirmed") ? input.authorizationConfirmed === true : Boolean(existing?.authorizationConfirmed);
  let representativeFaydaStatus = existing?.representativeFaydaStatus || "Unverified";
  if (has(input, "representativeFaydaStatus") && representativeFaydaStatus !== "Verified") {
    representativeFaydaStatus = input.representativeFaydaStatus === "Pending" ? "Pending" : "Unverified";
  }
  if (!has(input, "representativeFaydaStatus") && authorizationConfirmed && representativeName && representativePhone && representativeEmail && representativePosition && representativeFaydaStatus === "Unverified") representativeFaydaStatus = "Pending";

  if (tin || licenseNumber) await assertNoDuplicates(tin, licenseNumber, existing?.id || null);

  const auditMeta = { legalName, tradeName: tradeNameRaw || null, status: existing?.status || "Draft" };

  const dealership = await transaction(async (executor) => {
    let sellerId = existing?.sellerId || null;
    let dealershipId = existing?.id || null;
    if (!sellerId) {
      const sellerRows = await executor.query<{ id: string }>(`SELECT id FROM ${table("sellers")} WHERE user_id=$1 FOR UPDATE`, [actor.subject]);
      if (sellerRows.rows[0]) {
        sellerId = sellerRows.rows[0].id;
      } else {
        sellerId = randomUUID();
        const sellerName = tradeNameRaw || legalName;
        const area = publicArea({ subCity, city, region, address });
        await executor.query(
          `INSERT INTO ${table("sellers")} (id,user_id,name,kind,verified,phone,whatsapp,email,area,initials,status,verification_status,description)
           VALUES ($1,$2,$3,'Dealership',false,$4,$5,$6,$7,$8,'Pending','Pending',$9)`,
          [sellerId, actor.subject, sellerName, businessPhone || representativePhone || "+251900000000", phoneDigits(businessPhone || representativePhone || "251900000000"), businessEmail || representativeEmail || "dealer@example.com", area, initialsFor(sellerName), "Dealership business verification in progress."],
        );
      }
    }

    if (!dealershipId) {
      dealershipId = randomUUID();
      await executor.query(
        `INSERT INTO ${table("dealerships")} (id,seller_id,owner_user_id,legal_name,trade_name,tin,license_number,legal_form,license_issue_date,license_expiry_date,issuing_authority,region,city,sub_city,address,business_phone,business_email,status,representative_name,representative_phone,representative_email,representative_position,representative_fayda_status,representative_user_id,authorization_confirmed)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,'Draft',$18,$19,$20,$21,$22,$23,$24)`,
        [dealershipId, sellerId, actor.subject, legalName, tradeNameRaw || null, tin, licenseNumber, legalForm, issueRaw, expiryRaw, issuingAuthority, region, city, subCity, address, businessPhone, businessEmail, representativeName, representativePhone, representativeEmail, representativePosition, representativeFaydaStatus, actor.subject, authorizationConfirmed],
      );
      await executor.query(
        `INSERT INTO ${table("dealership_owners")} (id,dealership_id,user_id,full_name,phone,email,role,fayda_status,is_primary) VALUES ($1,$2,$3,$4,$5,$6,'Owner',$7,true) ON CONFLICT (dealership_id,user_id) DO NOTHING`,
        [randomUUID(), dealershipId, actor.subject, representativeName || legalName, representativePhone || businessPhone || "", representativeEmail || businessEmail || "", representativeFaydaStatus],
      );
    } else {
      await executor.query(
        `UPDATE ${table("dealerships")} SET legal_name=$2,trade_name=$3,tin=$4,license_number=$5,legal_form=$6,license_issue_date=$7,license_expiry_date=$8,issuing_authority=$9,region=$10,city=$11,sub_city=$12,address=$13,business_phone=$14,business_email=$15,
           status=CASE WHEN status IN ('Rejected','Expired') THEN 'Draft' ELSE status END,
           rejection_reason=CASE WHEN status IN ('Rejected','Expired') THEN NULL ELSE rejection_reason END,
           representative_name=$16,representative_phone=$17,representative_email=$18,representative_position=$19,representative_fayda_status=$20,authorization_confirmed=$21,updated_at=now()
         WHERE id=$1`,
        [dealershipId, legalName, tradeNameRaw || null, tin, licenseNumber, legalForm, issueRaw, expiryRaw, issuingAuthority, region, city, subCity, address, businessPhone, businessEmail, representativeName, representativePhone, representativeEmail, representativePosition, representativeFaydaStatus, authorizationConfirmed],
      );
      await executor.query(
        `UPDATE ${table("dealership_owners")} SET full_name=coalesce($3,full_name),phone=coalesce($4,phone),email=coalesce($5,email),updated_at=now() WHERE dealership_id=$1 AND user_id=$2`,
        [dealershipId, actor.subject, representativeName, representativePhone, representativeEmail],
      );
    }

    const sellerName = tradeNameRaw || legalName;
    const sellerArea = publicArea({ subCity, city, region, address });
    if (sellerId) {
      await executor.query(
        `UPDATE ${table("sellers")} SET name=$2,kind='Dealership',phone=coalesce($3,phone),whatsapp=coalesce($4,whatsapp),email=coalesce($5,email),area=$6,initials=$7,updated_at=now() WHERE id=$1`,
        [sellerId, sellerName, businessPhone, businessPhone ? phoneDigits(businessPhone) : null, businessEmail, sellerArea, initialsFor(sellerName)],
      );
    }
    await writeDealershipAudit(executor, dealershipId, actor.subject, "dealership.draft_saved", `${legalName} saved as ${existing ? "update" : "new registration"}`, auditMeta);
    const result = await executor.query<DealershipRow>(`SELECT * FROM ${table("dealerships")} WHERE id=$1`, [dealershipId]);
    return mapDealership(result.rows[0]);
  }).catch((error: unknown) => {
    const code = (error as { code?: string }).code;
    if (code === "23505") {
      const constraint = String((error as { constraint?: string }).constraint || "");
      if (constraint.includes("tin")) throw new DealershipError("A dealership with this TIN already exists. Duplicate TIN registration is not allowed.", 409);
      throw new DealershipError("A dealership with this trade license number already exists.", 409);
    }
    throw error;
  });

  await logAudit({ actorUserId: actor.subject, action: "dealership.draft_saved", entity: "dealership", recordId: dealership.id, metadata: { legalName: dealership.legalName } });
  return dealership;
}

export async function submitDealership(actor: Actor, consent: boolean, nameConsistencyConfirmed: boolean) {
  const membership = await requireMember(actor, ["Owner"]);
  if (consent !== true) throw new DealershipError("Consent to business verification is required before submitting.", 400);
  const dealership = membership.dealership;
  const documents = await listDocuments(dealership.id);
  const ownerEmail = await resolveOwnerEmail(dealership);
  const errors = submissionErrors(dealership, documents, { nameConsistencyConfirmed, ownerEmail });
  if (errors.length) throw new DealershipError(errors.join(" "), 400);
  await assertNoDuplicates(dealership.tin, dealership.licenseNumber, dealership.id);

  const updated = await transaction(async (executor) => {
    const locked = await executor.query<DealershipRow>(`SELECT * FROM ${table("dealerships")} WHERE id=$1 FOR UPDATE`, [dealership.id]);
    const current = locked.rows[0];
    if (!current) throw new DealershipError("Dealership not found.", 404);
    if (["Approved", "Suspended"].includes(current.status)) throw new DealershipError("An approved or suspended dealership cannot be submitted again.", 400);
    await executor.query(
      `UPDATE ${table("dealerships")} SET status='Submitted',consent_at=now(),submitted_at=now(),rejection_reason=NULL,expires_at=NULL,updated_at=now() WHERE id=$1`,
      [dealership.id],
    );
    await writeVerification(executor, dealership.id, "submitted", current.status, "Submitted", null, actor.subject, { documentCount: documents.length });
    await writeDealershipAudit(executor, dealership.id, actor.subject, "dealership.submitted", "Registration submitted for administrative verification", { documents: documents.length });
    if (current.seller_id) {
      await executor.query(`UPDATE ${table("sellers")} SET status='Pending',verified=false,verification_status='Pending',moderation_reason=NULL,updated_at=now() WHERE id=$1`, [current.seller_id]);
    }
    await executor.query(
      `INSERT INTO ${table("dealership_license_history")} (dealership_id,license_number,issue_date,expiry_date,issuing_authority,recorded_by)
       SELECT $1,$2,$3,$4,$5,$6 WHERE NOT EXISTS (
         SELECT 1 FROM ${table("dealership_license_history")} h WHERE h.dealership_id=$1 AND h.license_number=$2 AND h.expiry_date=$4
       )`,
      [dealership.id, dealership.licenseNumber, dealership.licenseIssueDate, dealership.licenseExpiryDate, dealership.issuingAuthority, actor.subject],
    );
    const result = await executor.query<DealershipRow>(`SELECT * FROM ${table("dealerships")} WHERE id=$1`, [dealership.id]);
    return mapDealership(result.rows[0]);
  });

  await logAudit({ actorUserId: actor.subject, action: "dealership.submitted", entity: "dealership", recordId: dealership.id });
  return updated;
}

/* ---------- documents ---------- */

const allowedDocumentMime = ["application/pdf", "image/jpeg", "image/png"];
export const maximumDocumentBytes = 4_000_000;

export function documentSignatureMatches(data: Uint8Array, mimeType: string) {
  if (mimeType === "application/pdf") return data.length >= 5 && String.fromCharCode(...data.slice(0, 4)) === "%PDF";
  if (mimeType === "image/jpeg") return data.length >= 3 && data[0] === 0xff && data[1] === 0xd8 && data[2] === 0xff;
  if (mimeType === "image/png") return data.length >= 8 && data[0] === 0x89 && data[1] === 0x50 && data[2] === 0x4e && data[3] === 0x47 && data[4] === 0x0d && data[5] === 0x0a && data[6] === 0x1a && data[7] === 0x0a;
  return false;
}

export async function saveDealershipDocument(actor: Actor, typeInput: unknown, nameInput: unknown, mimeTypeInput: unknown, data: Uint8Array) {
  const membership = await requireMember(actor, ["Owner", "Manager"]);
  const type = String(typeInput || "") as DealershipDocumentType;
  if (!dealershipDocumentTypes.some((entry) => entry.type === type)) throw new DealershipError("Select a valid document type.", 400);
  const mimeType = String(mimeTypeInput || "").toLowerCase();
  if (!allowedDocumentMime.includes(mimeType)) throw new DealershipError("Documents must be PDF, JPG, or PNG.", 415);
  if (!data.byteLength || data.byteLength > maximumDocumentBytes) throw new DealershipError("Document must be between 1 byte and 4 MB.", 413);
  if (!documentSignatureMatches(data, mimeType)) throw new DealershipError("File contents do not match the declared document type.", 415);
  const name = String(nameInput || "dealership-document").replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 120);
  const checksum = createHash("sha256").update(data).digest("hex");
  const id = randomUUID();
  await transaction(async (executor) => {
    await executor.query(
      `INSERT INTO ${table("dealership_documents")} (id,dealership_id,type,name,mime_type,size_bytes,checksum,data,uploaded_by) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
      [id, membership.dealership.id, type, name, mimeType, data.byteLength, checksum, data, actor.subject],
    );
    await writeDealershipAudit(executor, membership.dealership.id, actor.subject, "dealership.document_uploaded", `${documentLabel(type)} uploaded`, { documentId: id, type, mimeType, size: data.byteLength });
  });
  await logAudit({ actorUserId: actor.subject, action: "dealership.document_uploaded", entity: "dealership", recordId: membership.dealership.id, metadata: { documentId: id, type } });
  return { id, dealershipId: membership.dealership.id, type, label: documentLabel(type), name, mimeType, sizeBytes: data.byteLength, checksum, status: "Pending", reviewNote: null, uploadedBy: actor.subject, createdAt: new Date().toISOString(), signedUrl: documentSignedUrl(id) } satisfies DealershipDocumentRecord;
}

export async function canViewDealershipDocument(actor: Actor, dealershipId: string) {
  if (actor.role === "admin") return true;
  const membership = await getDealershipMembership(actor);
  if (!membership || membership.dealership.id !== dealershipId) return false;
  return membership.role === "Owner" || membership.role === "Manager";
}

export async function getDealershipDocumentForDownload(id: string) {
  const result = await query<DbRow & { id: string; dealership_id: string; name: string; mime_type: string; data: Uint8Array }>(
    `SELECT id,dealership_id,name,mime_type,data FROM ${table("dealership_documents")} WHERE id=$1`,
    [id],
  );
  const row = result.rows[0];
  if (!row) return null;
  return { id: row.id, dealershipId: row.dealership_id, name: row.name, mimeType: row.mime_type, data: row.data };
}

export async function deleteDealershipDocument(actor: Actor, id: string) {
  const membership = await requireMember(actor, ["Owner", "Manager"]);
  return transaction(async (executor) => {
    const doc = await executor.query<{ id: string; type: string }>(`SELECT id,type FROM ${table("dealership_documents")} WHERE id=$1 AND dealership_id=$2 FOR UPDATE`, [id, membership.dealership.id]);
    if (!doc.rows[0]) return null;
    await executor.query(`DELETE FROM ${table("dealership_documents")} WHERE id=$1`, [id]);
    await writeDealershipAudit(executor, membership.dealership.id, actor.subject, "dealership.document_removed", `${documentLabel(doc.rows[0].type)} removed`, { documentId: id });
    return { ok: true, id };
  });
}

/* ---------- deletes and staff ---------- */

export async function addDealershipStaff(actor: Actor, input: Record<string, unknown>) {
  const membership = await requireMember(actor, ["Owner", "Manager"]);
  const fullName = cleanText(input.fullName, 120);
  if (fullName.length < 2) throw new DealershipError("Enter the staff member's full name.", 400);
  const phone = normalizeEthiopianPhone(input.phone);
  if (!phone) throw new DealershipError("Enter a valid Ethiopian mobile number for the staff member.", 400);
  const emailRaw = normalizeEmail(input.email);
  if (emailRaw && !isValidEmail(emailRaw)) throw new DealershipError("Enter a valid staff email address.", 400);
  const role = String(input.role || "Sales Staff");
  if (!["Manager", "Sales Staff"].includes(role)) throw new DealershipError("Select Manager or Sales Staff.", 400);
  if (membership.role === "Manager" && role !== "Sales Staff") throw new DealershipError("Managers can only invite sales staff. Ask the owner to add managers.", 403);
  const email = emailRaw || null;

  const staff = await transaction(async (executor) => {
    const existingUser = await executor.query<{ id: string; email: string; status: string }>(`SELECT id,email,status FROM ${table("users")} WHERE phone=$1 LIMIT 1`, [phone]);
    const userId = existingUser.rows[0]?.id || null;
    if (userId && userId === membership.dealership.ownerUserId) throw new DealershipError("The dealership owner already has full access.", 409);
    if (userId) {
      const duplicateUser = await executor.query(`SELECT 1 FROM ${table("dealership_staff")} WHERE dealership_id=$1 AND user_id=$2`, [membership.dealership.id, userId]);
      if (duplicateUser.rowCount) throw new DealershipError("This person is already a staff member of this dealership.", 409);
    }
    const duplicatePhone = await executor.query(`SELECT 1 FROM ${table("dealership_staff")} WHERE dealership_id=$1 AND phone=$2`, [membership.dealership.id, phone]);
    if (duplicatePhone.rowCount) throw new DealershipError("A staff member with this phone number already exists.", 409);
    const id = randomUUID();
    const status = userId && existingUser.rows[0]?.status === "Active" ? "Active" : "Invited";
    await executor.query(
      `INSERT INTO ${table("dealership_staff")} (id,dealership_id,user_id,full_name,phone,email,role,status,invited_by) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
      [id, membership.dealership.id, userId, fullName, phone, email, role, status, actor.subject],
    );
    await writeDealershipAudit(executor, membership.dealership.id, actor.subject, "dealership.staff_added", `${fullName} added as ${role}`, { staffId: id, role, status });
    return { id, dealershipId: membership.dealership.id, userId, fullName, phone, email, role: role as "Manager" | "Sales Staff", status, createdAt: new Date().toISOString() } satisfies DealershipStaffRecord;
  });
  await logAudit({ actorUserId: actor.subject, action: "dealership.staff_added", entity: "dealership", recordId: membership.dealership.id, metadata: { staffId: staff.id, role } });
  return staff;
}

export async function updateDealershipStaff(actor: Actor, id: string, action: string) {
  const membership = await requireMember(actor, ["Owner", "Manager"]);
  if (!/^[a-zA-Z0-9-]{2,70}$/.test(id)) throw new DealershipError("Invalid staff record.", 400);
  return transaction(async (executor) => {
    const rows = await executor.query<DealershipStaffRow>(`SELECT * FROM ${table("dealership_staff")} WHERE id=$1 AND dealership_id=$2 FOR UPDATE`, [id, membership.dealership.id]);
    const staff = rows.rows[0];
    if (!staff) return null;
    if (membership.role === "Manager" && staff.role !== "Sales Staff") throw new DealershipError("Managers cannot modify another manager or owner-level access.", 403);
    if (action === "activate" || action === "suspend" || action === "remove") {
      if (action === "remove") {
        await executor.query(`DELETE FROM ${table("dealership_staff")} WHERE id=$1`, [id]);
        await writeDealershipAudit(executor, membership.dealership.id, actor.subject, "dealership.staff_removed", `${staff.full_name} removed from staff`, { staffId: id });
        return { ok: true, id, removed: true };
      }
      const status = action === "activate" ? "Active" : "Suspended";
      await executor.query(`UPDATE ${table("dealership_staff")} SET status=$2,updated_at=now() WHERE id=$1`, [id, status]);
      if (action === "suspend" && staff.user_id) {
        await executor.query(`UPDATE ${table("sessions")} SET revoked_at=now() WHERE user_id=$1 AND revoked_at IS NULL`, [staff.user_id]);
      }
      await writeDealershipAudit(executor, membership.dealership.id, actor.subject, `dealership.staff_${status === "Active" ? "activated" : "suspended"}`, `${staff.full_name} marked ${status}`, { staffId: id, status });
      return { id, status };
    }
    throw new DealershipError("Invalid staff action.", 400);
  });
}

/* ---------- branches ---------- */

export async function saveDealershipLocation(actor: Actor, input: Record<string, unknown>) {
  const membership = await requireMember(actor, ["Owner", "Manager"]);
  const locationId = String(input.id || "").trim();
  const name = cleanText(input.name, 120);
  if (name.length < 2) throw new DealershipError("Enter a branch or showroom name.", 400);
  const region = cleanText(input.region, 100) || null;
  const city = cleanText(input.city, 100) || null;
  const subCity = cleanText(input.subCity, 120) || null;
  const address = cleanText(input.address, 300);
  if (address.length < 4) throw new DealershipError("Enter the branch physical address.", 400);
  let phone: string | null = null;
  if (String(input.phone ?? "").trim()) {
    phone = normalizeEthiopianPhone(input.phone);
    if (!phone) throw new DealershipError("Enter a valid Ethiopian branch phone number.", 400);
  }
  const email = normalizeEmail(input.email) || null;
  if (email && !isValidEmail(email)) throw new DealershipError("Enter a valid branch email address.", 400);
  const isPrimary = input.isPrimary === true;
  const status = input.status === "Inactive" ? "Inactive" : "Active";

  return transaction(async (executor) => {
    let id = locationId;
    if (id) {
      if (!/^[a-zA-Z0-9-]{2,70}$/.test(id)) throw new DealershipError("Invalid branch identifier.", 400);
      const owned = await executor.query<{ id: string }>(`SELECT id FROM ${table("dealership_locations")} WHERE id=$1 AND dealership_id=$2 FOR UPDATE`, [id, membership.dealership.id]);
      if (!owned.rowCount) throw new DealershipError("Branch not found.", 404);
      await executor.query(
        `UPDATE ${table("dealership_locations")} SET name=$2,region=$3,city=$4,sub_city=$5,address=$6,phone=$7,email=$8,is_primary=$9,status=$10,updated_at=now() WHERE id=$1`,
        [id, name, region, city, subCity, address, phone, email, isPrimary, status],
      );
    } else {
      id = randomUUID();
      await executor.query(
        `INSERT INTO ${table("dealership_locations")} (id,dealership_id,name,region,city,sub_city,address,phone,email,is_primary,status) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)`,
        [id, membership.dealership.id, name, region, city, subCity, address, phone, email, isPrimary, status],
      );
      const first = await executor.query<{ count: number }>(`SELECT count(*)::int AS count FROM ${table("dealership_locations")} WHERE dealership_id=$1`, [membership.dealership.id]);
      if (Number(first.rows[0]?.count || 0) <= 1) await executor.query(`UPDATE ${table("dealership_locations")} SET is_primary=true WHERE id=$1`, [id]);
    }
    if (isPrimary) await executor.query(`UPDATE ${table("dealership_locations")} SET is_primary=false WHERE dealership_id=$1 AND id<>$2`, [membership.dealership.id, id]);
    await writeDealershipAudit(executor, membership.dealership.id, actor.subject, locationId ? "dealership.branch_updated" : "dealership.branch_added", `${name} saved`, { locationId: id });
    const rows = await executor.query<DealershipLocationRow>(`SELECT * FROM ${table("dealership_locations")} WHERE id=$1`, [id]);
    return mapLocation(rows.rows[0]);
  });
}

export async function deleteDealershipLocation(actor: Actor, id: string) {
  const membership = await requireMember(actor, ["Owner", "Manager"]);
  if (!/^[a-zA-Z0-9-]{2,70}$/.test(id)) throw new DealershipError("Invalid branch identifier.", 400);
  return transaction(async (executor) => {
    const rows = await executor.query<{ id: string; name: string }>(`SELECT id,name FROM ${table("dealership_locations")} WHERE id=$1 AND dealership_id=$2 FOR UPDATE`, [id, membership.dealership.id]);
    if (!rows.rows[0]) return null;
    await executor.query(`DELETE FROM ${table("dealership_locations")} WHERE id=$1`, [id]);
    await writeDealershipAudit(executor, membership.dealership.id, actor.subject, "dealership.branch_removed", `${rows.rows[0].name} removed`, { locationId: id });
    return { ok: true, id };
  });
}

/* ---------- expiry ---------- */

async function expireOne(dealershipId: string) {
  return transaction(async (executor) => {
    const rows = await executor.query<DealershipRow>(`SELECT * FROM ${table("dealerships")} WHERE id=$1 FOR UPDATE`, [dealershipId]);
    const current = rows.rows[0];
    if (!current || current.status !== "Approved") return false;
    const expiry = dateOnly(current.license_expiry_date);
    if (!expiry || expiry >= todayUtc()) return false;
    await executor.query(`UPDATE ${table("dealerships")} SET status='Expired',expires_at=now(),updated_at=now() WHERE id=$1`, [dealershipId]);
    if (current.seller_id) await executor.query(`UPDATE ${table("sellers")} SET status='Pending',verified=false,verification_status='Expired',updated_at=now() WHERE id=$1`, [current.seller_id]);
    await writeVerification(executor, dealershipId, "expired", "Approved", "Expired", "Trade license expiry reached; renewal required.", null, { expiry });
    await writeDealershipAudit(executor, dealershipId, null, "dealership.expired", `Trade license expired on ${expiry}`);
    return true;
  });
}

export async function expireDueDealerships() {
  const due = await query<{ id: string }>(`SELECT id FROM ${table("dealerships")} WHERE status='Approved' AND license_expiry_date IS NOT NULL AND license_expiry_date < CURRENT_DATE`);
  for (const row of due.rows) await expireOne(row.id);
}

/* ---------- workspace ---------- */

export async function getDealershipWorkspace(actor: Actor): Promise<DealershipWorkspace | null> {
  const membership = await getDealershipMembership(actor);
  if (!membership) return null;
  if (membership.dealership.status === "Approved") await expireOne(membership.dealership.id);
  const fresh = await query<DealershipRow>(`SELECT * FROM ${table("dealerships")} WHERE id=$1`, [membership.dealership.id]);
  const dealership = fresh.rows[0] ? mapDealership(fresh.rows[0]) : membership.dealership;
  const documents = await listDocuments(dealership.id);
  const missingDocuments = missingRequiredDocuments(documents);
  const staffRows = await query<DbRow & DealershipStaffRow>(`SELECT id,dealership_id,user_id,full_name,phone,email,role,status,created_at FROM ${table("dealership_staff")} WHERE dealership_id=$1 ORDER BY created_at DESC`, [dealership.id]);
  const locationRows = await query<DbRow & DealershipLocationRow>(`SELECT * FROM ${table("dealership_locations")} WHERE dealership_id=$1 ORDER BY is_primary DESC,name ASC`, [dealership.id]);
  const historyRows = await query<DbRow & { id: string; action: string; status_from: string | null; status_to: string; reason: string | null; reviewer_id: string | null; created_at: Date | string }>(`SELECT id,action,status_from,status_to,reason,reviewer_id,created_at FROM ${table("dealership_verifications")} WHERE dealership_id=$1 ORDER BY created_at DESC LIMIT 50`, [dealership.id]);
  const auditRows = await query<DbRow & { id: string; action: string; detail: string | null; actor_user_id: string | null; created_at: Date | string }>(`SELECT id::text AS id,action,detail,actor_user_id,created_at FROM ${table("dealership_audit_logs")} WHERE dealership_id=$1 ORDER BY created_at DESC LIMIT 50`, [dealership.id]);
  const licenseRows = await query<DbRow & { id: string; license_number: string; issue_date: Date | string | null; expiry_date: Date | string | null; issuing_authority: string | null; created_at: Date | string }>(`SELECT id::text AS id,license_number,issue_date,expiry_date,issuing_authority,created_at FROM ${table("dealership_license_history")} WHERE dealership_id=$1 ORDER BY created_at DESC`, [dealership.id]);
  const inventory = await query<{ total: number; active: number; pending: number; sold: number }>(
    `SELECT count(*)::int AS total,
       count(*) FILTER (WHERE status='Active')::int AS active,
       count(*) FILTER (WHERE moderation_status='Pending')::int AS pending,
       count(*) FILTER (WHERE status='Sold')::int AS sold
     FROM ${table("listings")} WHERE seller_id=$1`,
    [dealership.sellerId || ""],
  );
  const counts = inventory.rows[0] || { total: 0, active: 0, pending: 0, sold: 0 };

  let licenseDaysRemaining: number | null = null;
  if (dealership.licenseExpiryDate) {
    const expiry = new Date(`${dealership.licenseExpiryDate}T00:00:00.000Z`).getTime();
    const today = new Date(`${todayUtc()}T00:00:00.000Z`).getTime();
    licenseDaysRemaining = Math.ceil((expiry - today) / 86_400_000);
  }
  let reminder = "";
  if (dealership.status === "Expired") reminder = "The trade license has expired. Upload a renewed license and resubmit for verification.";
  else if (licenseDaysRemaining !== null && licenseDaysRemaining < 0) reminder = "The trade license expiry date has passed. Renewal is required.";
  else if (licenseDaysRemaining !== null && licenseDaysRemaining <= 45) reminder = `The trade license expires in ${licenseDaysRemaining} day${licenseDaysRemaining === 1 ? "" : "s"}. Prepare your renewal documents.`;

  const badge = dealership.status === "Approved"
    ? (dealership.verificationLevel === "Premium Verified Dealer" ? "Premium Verified Dealer" : "Verified Dealership")
    : null;

  return {
    dealership, membershipRole: membership.role, documents, missingDocuments,
    staff: staffRows.rows.map(mapStaff),
    locations: locationRows.rows.map(mapLocation),
    verifications: historyRows.rows.map(mapHistory),
    licenseHistory: licenseRows.rows.map((row) => ({ id: row.id, licenseNumber: row.license_number, issueDate: dateOnly(row.issue_date), expiryDate: dateOnly(row.expiry_date), issuingAuthority: row.issuing_authority ?? null, createdAt: iso(row.created_at) || new Date().toISOString() })),
    auditLogs: auditRows.rows.map((row) => ({ id: row.id, action: row.action, detail: row.detail ?? null, actorUserId: row.actor_user_id ?? null, createdAt: iso(row.created_at) || new Date().toISOString() })),
    permissions: permissionsFor(membership.role),
    inventorySummary: { total: Number(counts.total), active: Number(counts.active), pending: Number(counts.pending), sold: Number(counts.sold) },
    licenseDaysRemaining, reminder, badge,
  };
}

/* ---------- admin review ---------- */

export async function getAdminDealerships(actor: Actor): Promise<AdminDealershipRecord[]> {
  if (actor.role !== "admin") throw new DealershipError("Administrator authorization required.", 403);
  await expireDueDealerships();
  const rows = await query<DealershipRow & { owner_name: string | null; owner_email: string; owner_phone: string | null }>(
    `SELECT d.*,u.name AS owner_name,u.email AS owner_email,u.phone AS owner_phone FROM ${table("dealerships")} d JOIN ${table("users")} u ON u.id=d.owner_user_id ORDER BY d.submitted_at DESC NULLS LAST,d.created_at DESC`,
  );
  const results: AdminDealershipRecord[] = [];
  for (const row of rows.rows) {
    const dealership = mapDealership(row);
    const documents = await listDocuments(dealership.id);
    const staffCount = await query<{ count: number }>(`SELECT count(*)::int AS count FROM ${table("dealership_staff")} WHERE dealership_id=$1`, [dealership.id]);
    const locationRows = await query<DbRow & DealershipLocationRow>(`SELECT * FROM ${table("dealership_locations")} WHERE dealership_id=$1 ORDER BY is_primary DESC,name ASC`, [dealership.id]);
    const listingCount = await query<{ count: number }>(`SELECT count(*)::int AS count FROM ${table("listings")} WHERE seller_id=$1`, [dealership.sellerId || ""]);
    const historyRows = await query<DbRow & { id: string; action: string; status_from: string | null; status_to: string; reason: string | null; reviewer_id: string | null; created_at: Date | string }>(`SELECT id,action,status_from,status_to,reason,reviewer_id,created_at FROM ${table("dealership_verifications")} WHERE dealership_id=$1 ORDER BY created_at DESC LIMIT 25`, [dealership.id]);
    const locations = locationRows.rows.map(mapLocation);
    results.push({
      dealership, ownerName: row.owner_name || "Dealership owner", ownerEmail: row.owner_email, ownerPhone: row.owner_phone ?? null,
      documents, missingDocuments: missingRequiredDocuments(documents), staffCount: Number(staffCount.rows[0]?.count || 0),
      locationCount: locations.length, verifiedBranchCount: locations.filter((location) => location.verified).length,
      listingCount: Number(listingCount.rows[0]?.count || 0), verifications: historyRows.rows.map(mapHistory), locations,
    });
  }
  return results;
}

async function syncSeller(executor: QueryExecutor, dealership: DealershipRecord, values: { status: "Pending" | "Approved" | "Rejected"; verified: boolean; verificationStatus: string }) {
  if (!dealership.sellerId) return;
  const area = publicArea(dealership);
  await executor.query(
    `UPDATE ${table("sellers")} SET status=$2,verified=$3,verification_status=$4,name=coalesce($5,name),phone=coalesce($6,phone),whatsapp=coalesce($7,whatsapp),email=coalesce($8,email),area=$9,updated_at=now() WHERE id=$1`,
    [dealership.sellerId, values.status, values.verified, values.verificationStatus, dealership.tradeName || dealership.legalName, dealership.businessPhone, dealership.businessPhone ? phoneDigits(dealership.businessPhone) : null, dealership.businessEmail, area],
  );
}

export type ReviewInput = {
  reason?: unknown; identityConfirmed?: unknown; verificationLevel?: unknown; locationId?: unknown;
  documentId?: unknown; documentStatus?: unknown; note?: unknown;
};

export async function reviewDealership(actor: Actor, id: string, action: string, input: ReviewInput = {}) {
  if (actor.role !== "admin") throw new DealershipError("Administrator authorization required.", 403);
  if (!/^[a-zA-Z0-9-]{2,70}$/.test(id)) throw new DealershipError("Invalid dealership identifier.", 400);
  const reason = cleanText(input.reason, 500);
  const note = cleanText(input.note, 500);

  const result = await transaction(async (executor) => {
    const rows = await executor.query<DealershipRow>(`SELECT * FROM ${table("dealerships")} WHERE id=$1 FOR UPDATE`, [id]);
    const current = rows.rows[0];
    if (!current) return null;
    const dealership = mapDealership(current);
    const statusFrom = current.status;
    let statusTo = statusFrom;
    let verificationLevel: DealershipVerificationLevel = current.verification_level;

    if (action === "review") {
      statusTo = "Under Review";
      await executor.query(`UPDATE ${table("dealerships")} SET status='Under Review',reviewed_by=$2,reviewed_at=now(),updated_at=now() WHERE id=$1`, [id, actor.subject]);
      await syncSeller(executor, dealership, { status: "Pending", verified: false, verificationStatus: "Under Review" });
      await writeVerification(executor, id, "under_review", statusFrom, statusTo, reason || null, actor.subject);
    } else if (action === "request_info") {
      if (reason.length < 5) throw new DealershipError("Describe the additional information or documents required (5-500 characters).", 400);
      statusTo = "More Information Required";
      await executor.query(`UPDATE ${table("dealerships")} SET status='More Information Required',rejection_reason=$2,reviewed_by=$3,reviewed_at=now(),updated_at=now() WHERE id=$1`, [id, reason, actor.subject]);
      await syncSeller(executor, dealership, { status: "Pending", verified: false, verificationStatus: "Pending" });
      await writeVerification(executor, id, "more_information_required", statusFrom, statusTo, reason, actor.subject);
    } else if (action === "approve") {
      if (input.identityConfirmed !== true) throw new DealershipError("Confirm that the authorized representative's identity evidence was reviewed before approving.", 400);
      const requestedLevel = String(input.verificationLevel || "Verified Dealership");
      if (!["Verified Dealership", "Premium Verified Dealer"].includes(requestedLevel)) throw new DealershipError("Invalid verification level.", 400);
      if (!dealership.licenseExpiryDate || dealership.licenseExpiryDate < todayUtc()) throw new DealershipError("A current, unexpired trade license is required before approval.", 400);
      const docs = await listDocuments(id, executor);
      const ownerEmail = await resolveOwnerEmail(dealership, executor);
      const missing = missingRequiredDocuments(docs);
      if (missing.length) throw new DealershipError(`Cannot approve until required documents are uploaded: ${missing.map(documentLabel).join(", ")}.`, 400);
      const identityErrors = tinError(dealership.tin) || licenseNumberError(dealership.licenseNumber);
      if (identityErrors) throw new DealershipError(identityErrors, 400);
      await assertNoDuplicates(dealership.tin, dealership.licenseNumber, id, executor);
      statusTo = "Approved";
      verificationLevel = requestedLevel as DealershipVerificationLevel;
      const expiryTimestamp = `${dealership.licenseExpiryDate}T23:59:59.000Z`;
      await executor.query(
        `UPDATE ${table("dealerships")} SET status='Approved',verification_level=$2,reviewed_by=$3,reviewed_at=now(),identity_reviewed_by=$3,identity_reviewed_at=now(),identity_review_note=$4,representative_fayda_status=CASE WHEN EXISTS (SELECT 1 FROM ${table("users")} u WHERE u.id=owner_user_id AND u.fayda_verified_at IS NOT NULL) THEN 'Verified' ELSE representative_fayda_status END,rejection_reason=NULL,authorization_confirmed=true,expires_at=$5,updated_at=now() WHERE id=$1`,
        [id, verificationLevel, actor.subject, note || "Representative identity evidence reviewed manually by administrator.", expiryTimestamp],
      );
      await executor.query(`UPDATE ${table("dealership_documents")} SET status='Accepted',updated_at=now() WHERE dealership_id=$1 AND status='Pending'`, [id]);
      await syncSeller(executor, dealership, { status: "Approved", verified: true, verificationStatus: "Verified" });
      await executor.query(
        `INSERT INTO ${table("dealership_license_history")} (dealership_id,license_number,issue_date,expiry_date,issuing_authority,recorded_by)
         SELECT $1,$2,$3,$4,$5,$6 WHERE NOT EXISTS (SELECT 1 FROM ${table("dealership_license_history")} h WHERE h.dealership_id=$1 AND h.license_number=$2 AND h.expiry_date=$4)`,
        [id, dealership.licenseNumber, dealership.licenseIssueDate, dealership.licenseExpiryDate, dealership.issuingAuthority, actor.subject],
      );
      await executor.query(`UPDATE ${table("dealership_owners")} SET fayda_status='Verified',updated_at=now() WHERE dealership_id=$1 AND user_id=$2 AND EXISTS (SELECT 1 FROM ${table("users")} u WHERE u.id=$2 AND u.fayda_verified_at IS NOT NULL)`, [id, dealership.ownerUserId]);
      await writeVerification(executor, id, "approved", statusFrom, statusTo, reason || null, actor.subject, { verificationLevel, ownerEmail, identityConfirmed: true });
    } else if (action === "reject") {
      if (reason.length < 5) throw new DealershipError("A rejection reason of 5-500 characters is required.", 400);
      statusTo = "Rejected";
      verificationLevel = "None";
      await executor.query(`UPDATE ${table("dealerships")} SET status='Rejected',verification_level='None',rejection_reason=$2,reviewed_by=$3,reviewed_at=now(),expires_at=NULL,updated_at=now() WHERE id=$1`, [id, reason, actor.subject]);
      await syncSeller(executor, dealership, { status: "Rejected", verified: false, verificationStatus: "Rejected" });
      await writeVerification(executor, id, "rejected", statusFrom, statusTo, reason, actor.subject);
    } else if (action === "suspend") {
      if (reason.length < 5) throw new DealershipError("A suspension reason of 5-500 characters is required.", 400);
      statusTo = "Suspended";
      await executor.query(`UPDATE ${table("dealerships")} SET status='Suspended',rejection_reason=$2,reviewed_by=$3,reviewed_at=now(),updated_at=now() WHERE id=$1`, [id, reason, actor.subject]);
      await syncSeller(executor, dealership, { status: "Pending", verified: false, verificationStatus: "Suspended" });
      await writeVerification(executor, id, "suspended", statusFrom, statusTo, reason, actor.subject);
    } else if (action === "reactivate") {
      if (dealership.licenseExpiryDate && dealership.licenseExpiryDate < todayUtc()) throw new DealershipError("Renew the expired trade license before reactivating the dealership.", 400);
      const docs = await listDocuments(id, executor);
      const ready = missingRequiredDocuments(docs).length === 0;
      statusTo = ready && dealership.verificationLevel !== "None" ? "Approved" : "Submitted";
      if (statusTo === "Approved") {
        await executor.query(`UPDATE ${table("dealerships")} SET status='Approved',rejection_reason=NULL,expires_at=$3,reviewed_by=$2,reviewed_at=now(),updated_at=now() WHERE id=$1`, [id, actor.subject, dealership.licenseExpiryDate ? `${dealership.licenseExpiryDate}T23:59:59.000Z` : dealership.expiresAt]);
        await syncSeller(executor, dealership, { status: "Approved", verified: true, verificationStatus: "Verified" });
      } else {
        await executor.query(`UPDATE ${table("dealerships")} SET status='Submitted',rejection_reason=NULL,submitted_at=now(),reviewed_by=$2,reviewed_at=now(),updated_at=now() WHERE id=$1`, [id, actor.subject]);
        await syncSeller(executor, dealership, { status: "Pending", verified: false, verificationStatus: "Pending" });
      }
      await writeVerification(executor, id, "reactivated", statusFrom, statusTo, reason || null, actor.subject);
    } else if (action === "expire") {
      statusTo = "Expired";
      await executor.query(`UPDATE ${table("dealerships")} SET status='Expired',expires_at=now(),reviewed_by=$2,reviewed_at=now(),updated_at=now() WHERE id=$1`, [id, actor.subject]);
      await syncSeller(executor, dealership, { status: "Pending", verified: false, verificationStatus: "Expired" });
      await writeVerification(executor, id, "expired", statusFrom, statusTo, reason || "Marked expired by administrator.", actor.subject);
    } else if (action === "verify_branch" || action === "unverify_branch") {
      const locationId = String(input.locationId || "");
      if (!/^[a-zA-Z0-9-]{2,70}$/.test(locationId)) throw new DealershipError("Invalid branch identifier.", 400);
      const verified = action === "verify_branch";
      const updatedLocation = await executor.query<{ id: string; name: string }>(
        `UPDATE ${table("dealership_locations")} SET verified=$3,updated_at=now() WHERE id=$1 AND dealership_id=$2 RETURNING id,name`,
        [locationId, id, verified],
      );
      if (!updatedLocation.rows[0]) throw new DealershipError("Branch not found for this dealership.", 404);
      if (verified && current.status !== "Approved") throw new DealershipError("Approve the dealership before issuing a Verified Dealer Branch badge.", 400);
      await writeDealershipAudit(executor, id, actor.subject, verified ? "dealership.branch_verified" : "dealership.branch_unverified", `${updatedLocation.rows[0].name} ${verified ? "verified" : "unverified"}`, { locationId, verified });
      const result = await executor.query<DealershipRow>(`SELECT * FROM ${table("dealerships")} WHERE id=$1`, [id]);
      return { dealership: mapDealership(result.rows[0]), statusFrom, statusTo: statusFrom, action, branch: { id: locationId, verified } };
    } else if (action === "document_review") {
      const documentId = String(input.documentId || "");
      if (!/^[a-zA-Z0-9-]{2,70}$/.test(documentId)) throw new DealershipError("Invalid document identifier.", 400);
      const documentStatus = String(input.documentStatus || "");
      if (!["Accepted", "Rejected", "Pending"].includes(documentStatus)) throw new DealershipError("Invalid document review status.", 400);
      if (documentStatus === "Rejected" && note.length < 5) throw new DealershipError("Add a note explaining why the document was rejected.", 400);
      const updatedDoc = await executor.query<{ id: string; type: string; name: string }>(
        `UPDATE ${table("dealership_documents")} SET status=$3,review_note=$4,updated_at=now() WHERE id=$1 AND dealership_id=$2 RETURNING id,type,name`,
        [documentId, id, documentStatus, note || null],
      );
      if (!updatedDoc.rows[0]) throw new DealershipError("Document not found for this dealership.", 404);
      await writeDealershipAudit(executor, id, actor.subject, "dealership.document_reviewed", `${documentLabel(updatedDoc.rows[0].type)} marked ${documentStatus}`, { documentId, documentStatus });
      const result = await executor.query<DealershipRow>(`SELECT * FROM ${table("dealerships")} WHERE id=$1`, [id]);
      return { dealership: mapDealership(result.rows[0]), statusFrom, statusTo: statusFrom, action, document: { id: documentId, status: documentStatus } };
    } else {
      throw new DealershipError("Invalid dealership review action.", 400);
    }

    await writeDealershipAudit(executor, id, actor.subject, `dealership.${action}`, reason || `${statusFrom} → ${statusTo}`, { statusFrom, statusTo, verificationLevel });
    const updated = await executor.query<DealershipRow>(`SELECT * FROM ${table("dealerships")} WHERE id=$1`, [id]);
    return { dealership: mapDealership(updated.rows[0]), statusFrom, statusTo, action };
  });

  if (!result) return null;
  await logAudit({ actorUserId: actor.subject, action: `dealership.${action}`, entity: "dealership", recordId: id, metadata: { statusFrom: result.statusFrom, statusTo: result.statusTo } });
  return result;
}
