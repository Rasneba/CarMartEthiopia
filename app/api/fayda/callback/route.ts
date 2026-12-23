import { NextResponse } from "next/server";
import { apiError, noStore } from "@/lib/api";
import { requireRole } from "@/lib/auth";
import { consumeRateLimit } from "@/lib/rateLimit";
import { completeFaydaVerification } from "@/lib/fayda-server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const session = await requireRole("admin");
    if (!session) return NextResponse.json({ error: "Administrator authorization required." }, { status: 403, headers: noStore });
    const limit = await consumeRateLimit(request, "fayda:callback", 60, 900);
    if (!limit.allowed) {
      return NextResponse.json({ error: "Too many Fayda callback requests. Please slow down." }, { status: 429, headers: { ...noStore, "Retry-After": String(limit.retryAfter) } });
    }
    if (Number(request.headers.get("content-length") || 0) > 4000) {
      return NextResponse.json({ error: "Request too large." }, { status: 413, headers: noStore });
    }
    let body: Record<string, unknown>;
    try { body = await request.json(); } catch { return NextResponse.json({ error: "Invalid request." }, { status: 400, headers: noStore }); }
    const verificationId = String(body.verificationId ?? body.id ?? "");
    const verified = body.verified === true;
    const faydaId = String(body.faydaId ?? body.national_id ?? "");
    const fullName = String(body.fullName ?? body.full_name ?? "");
    const dateOfBirth = String(body.dateOfBirth ?? body.date_of_birth ?? "") || undefined;
    if (!verificationId) return NextResponse.json({ error: "Verification identifier is required." }, { status: 400, headers: noStore });
    if (verified && (!faydaId || !fullName)) {
      return NextResponse.json({ error: "Fayda ID and full name are required for verified results." }, { status: 400, headers: noStore });
    }
    const result = await completeFaydaVerification(verificationId, { faydaId, fullName, dateOfBirth, verified }, session.subject);
    return NextResponse.json({ ok: true, persisted: true, ...result }, { headers: noStore });
  } catch (error) {
    return apiError(error, "Fayda verification callback could not be processed.");
  }
}
