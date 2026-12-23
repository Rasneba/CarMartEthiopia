import { query, table } from "@/lib/db";

export async function logAudit(input: { actorUserId?: string | null; action: string; entity?: string; recordId?: string | null; ipHash?: string; metadata?: Record<string, unknown> }) {
  try {
    await query(
      `INSERT INTO ${table("audit_events")} (actor_user_id, action, entity, record_id, ip_hash, metadata) VALUES ($1,$2,$3,$4,$5,$6::jsonb)`,
      [input.actorUserId || null, input.action, input.entity || null, input.recordId || null, input.ipHash || null, JSON.stringify(input.metadata || {})],
    );
  } catch (error) {
    console.error("Audit event could not be recorded:", error instanceof Error ? error.message : "unknown error");
  }
}
