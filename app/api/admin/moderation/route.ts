import { NextResponse } from "next/server";
import { requireRole } from "@/lib/auth";
import { apiError, noStore } from "@/lib/api";
import { moderate } from "@/lib/repository";
import { consumeRateLimit } from "@/lib/rateLimit";

const allowed: Record<string, string[]> = { listing: ["approve", "reject"], dealer: ["approve", "reject", "review"], user: ["suspend", "activate"], inquiry: ["flag", "resolve"] };
export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    const session = await requireRole("admin");
    if (!session) return NextResponse.json({ error: "Administrator authorization required." }, { status: 403, headers: noStore });
    const limit = await consumeRateLimit(request, "admin:moderation", 120, 900);
    if (!limit.allowed) return NextResponse.json({ error: "Too many moderation actions. Please slow down." }, { status: 429, headers: { ...noStore, "Retry-After": String(limit.retryAfter) } });
    if (Number(request.headers.get("content-length") || 0) > 5000) return NextResponse.json({ error: "Request too large." }, { status: 413, headers: noStore });
    let body: Record<string, unknown>;
    try { body = await request.json(); } catch { return NextResponse.json({ error: "Invalid request." }, { status: 400, headers: noStore }); }
    const entity = String(body.entity || "");
    const action = String(body.action || "");
    const id = String(body.id || "");
    const reason = String(body.reason || "").trim();
    if (!allowed[entity]?.includes(action)) return NextResponse.json({ error: "Invalid moderation action." }, { status: 400, headers: noStore });
    if (!/^[a-zA-Z0-9-]{2,70}$/.test(id)) return NextResponse.json({ error: "Invalid record identifier." }, { status: 400, headers: noStore });
    if (["reject", "suspend", "flag"].includes(action) && (reason.length < 5 || reason.length > 500)) return NextResponse.json({ error: "A reason of 5-500 characters is required." }, { status: 400, headers: noStore });
    if (reason.length > 500) return NextResponse.json({ error: "Reason is too long." }, { status: 400, headers: noStore });
    const result = await moderate(session, entity, id, action, reason);
    if (!result) return NextResponse.json({ error: "Record not found." }, { status: 404, headers: noStore });
    return NextResponse.json({ ok: true, persisted: true, ...result, moderatedBy: session.subject }, { headers: noStore });
  } catch (error) {
    return apiError(error, "The moderation decision could not be saved.");
  }
}
