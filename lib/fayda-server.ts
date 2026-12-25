import { randomUUID } from "node:crypto";
import { query, table } from "@/lib/db";
import { logAudit } from "@/lib/audit";
import type { FaydaVerificationResult } from "@/lib/fayda";

export type FaydaVerificationRecord = {
  id: string;
  userId: string;
  faydaId: string | null;
  fullName: string | null;
  dateOfBirth: string | null;
  verificationStatus: "Pending" | "Verified" | "Rejected" | "Expired";
  evidenceUrl: string | null;
  verifiedAt: string | null;
  createdAt: string;
};

// The audit log keeps only enough of the number to match a case. The full value stays in fayda_verifications.
const maskNationalId = (value: string) => value ? `***${value.slice(-4)}` : "";

export async function initiateFaydaVerification(userId: string, input: { nationalId: string; fullName: string; dateOfBirth?: string }) {
  const id = randomUUID();
  const evidenceUrl = `/api/fayda/evidence/${id}`;

  await query(
    `INSERT INTO ${table("fayda_verifications")} (id,user_id,fayda_id,full_name,date_of_birth,verification_status,evidence_url,created_at,updated_at)
     VALUES ($1,$2,$3,$4,$5,'Pending',$6,now(),now())`,
    [id, userId, input.nationalId, input.fullName, input.dateOfBirth || null, evidenceUrl],
  );

  const faydaBaseUrl = process.env.FAYDA_API_BASE_URL;
  const faydaApiKey = process.env.FAYDA_API_KEY;

  if (!faydaBaseUrl || !faydaApiKey) {
    await logAudit({ actorUserId: userId, action: "fayda.initiated", entity: "fayda_verification", recordId: id, metadata: { nationalId: maskNationalId(input.nationalId), mode: "offline_pending_admin_review" } });
    return { id, status: "Pending", evidenceUrl, note: "Fayda API not configured. Verification will be completed by administrative review." };
  }

  try {
    const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";
    const response = await fetch(`${faydaBaseUrl}/verify`, {
      method: "POST",
      headers: { Authorization: `Bearer ${faydaApiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({ national_id: input.nationalId, full_name: input.fullName, date_of_birth: input.dateOfBirth, callback_url: `${siteUrl}/api/fayda/callback` }),
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || `Fayda verification request failed (${response.status}).`);

    await query(`UPDATE ${table("fayda_verifications")} SET verification_status='Pending',updated_at=now() WHERE id=$1`, [id]);
    await logAudit({ actorUserId: userId, action: "fayda.initiated", entity: "fayda_verification", recordId: id, metadata: { nationalId: maskNationalId(input.nationalId), mode: "api", reference: data.reference || data.transaction_id || null } });
    return { id, status: "Pending", evidenceUrl, reference: data.reference || data.transaction_id || null };
  } catch (error) {
    await query(`UPDATE ${table("fayda_verifications")} SET verification_status='Rejected',updated_at=now() WHERE id=$1`, [id]);
    await logAudit({ actorUserId: userId, action: "fayda.initiation_failed", entity: "fayda_verification", recordId: id, metadata: { nationalId: maskNationalId(input.nationalId), error: error instanceof Error ? error.message : "unknown error" } });
    throw error;
  }
}

export async function completeFaydaVerification(verificationId: string, result: FaydaVerificationResult, actorUserId: string) {
  type FaydaRow = { id: string; user_id: string; fayda_id: string | null; verification_status: string };
  const existing = await query<FaydaRow>(
    `SELECT id,user_id,fayda_id,verification_status FROM ${table("fayda_verifications")} WHERE id=$1 FOR UPDATE`,
    [verificationId],
  );
  const row = existing.rows[0];
  if (!row) throw new Error("Fayda verification record not found.");
  if (row.verification_status !== "Pending") throw new Error("Fayda verification has already been processed.");

  const status = result.verified ? "Verified" : "Rejected";
  await query(
    `UPDATE ${table("fayda_verifications")} SET fayda_id=$2,full_name=$3,date_of_birth=$4,verification_status=$5,verified_at=$6,evidence_url=coalesce($7,evidence_url),updated_at=now() WHERE id=$1`,
    [verificationId, result.faydaId, result.fullName, result.dateOfBirth || null, status, result.verified ? new Date().toISOString() : null, result.evidenceUrl],
  );

  if (status === "Verified") {
    await query(`UPDATE ${table("users")} SET fayda_id=$2,fayda_verified_at=now(),updated_at=now() WHERE id=$1`, [row.user_id, result.faydaId]);
    await logAudit({ actorUserId: actorUserId, action: "fayda.verified", entity: "fayda_verification", recordId: verificationId, metadata: { userId: row.user_id, faydaId: maskNationalId(result.faydaId) } });
  } else {
    await logAudit({ actorUserId: actorUserId, action: "fayda.rejected", entity: "fayda_verification", recordId: verificationId, metadata: { userId: row.user_id, faydaId: maskNationalId(result.faydaId) } });
  }

  return { id: verificationId, userId: row.user_id, faydaId: result.faydaId, fullName: result.fullName, verificationStatus: status, verifiedAt: result.verified ? new Date().toISOString() : null };
}

export async function getFaydaVerificationForUser(userId: string): Promise<FaydaVerificationRecord | null> {
  type FaydaRow = { id: string; user_id: string; fayda_id: string | null; full_name: string | null; date_of_birth: Date | string | null; verification_status: string; evidence_url: string | null; verified_at: Date | string | null; created_at: Date | string };
  const result = await query<FaydaRow>(
    `SELECT id,user_id,fayda_id,full_name,date_of_birth,verification_status,evidence_url,verified_at,created_at FROM ${table("fayda_verifications")} WHERE user_id=$1 ORDER BY created_at DESC LIMIT 1`,
    [userId],
  );
  const row = result.rows[0];
  if (!row) return null;
  return {
    id: row.id, userId: row.user_id, faydaId: row.fayda_id ?? null, fullName: row.full_name ?? null,
    dateOfBirth: row.date_of_birth ? String(row.date_of_birth).slice(0, 10) : null,
    verificationStatus: row.verification_status as FaydaVerificationRecord["verificationStatus"],
    evidenceUrl: row.evidence_url ?? null,
    verifiedAt: row.verified_at ? new Date(row.verified_at).toISOString() : null,
    createdAt: new Date(row.created_at).toISOString(),
  };
}

export async function mapFaydaVerificationStatus(actor: { subject: string; role: string }) {
  const record = await getFaydaVerificationForUser(actor.subject);
  const userResult = await query<{ fayda_id: string | null; fayda_verified_at: string | null }>(
    `SELECT fayda_id,fayda_verified_at FROM ${table("users")} WHERE id=$1`,
    [actor.subject],
  );
  const user = userResult.rows[0];
  const verified = Boolean(user?.fayda_verified_at);
  return { record, faydaId: user?.fayda_id ?? null, verified, verificationStatus: record?.verificationStatus || (verified ? "Verified" : "Unverified") };
}
