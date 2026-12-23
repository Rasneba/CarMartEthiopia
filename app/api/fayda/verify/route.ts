import { NextResponse } from "next/server";
import { apiError, noStore } from "@/lib/api";
import { consumeRateLimit } from "@/lib/rateLimit";
import { getSession } from "@/lib/auth";
import { initiateFaydaVerification } from "@/lib/fayda-server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const session = await getSession();
    if (!session) return NextResponse.json({ error: "Sign in to request Fayda identity verification." }, { status: 401, headers: noStore });
    const limit = await consumeRateLimit(request, "fayda:verify", 5, 3600);
    if (!limit.allowed) {
      return NextResponse.json({ error: "Too many Fayda verification requests. Please try again later." }, { status: 429, headers: { ...noStore, "Retry-After": String(limit.retryAfter) } });
    }
    if (Number(request.headers.get("content-length") || 0) > 4000) {
      return NextResponse.json({ error: "Request too large." }, { status: 413, headers: noStore });
    }
    let body: Record<string, unknown>;
    try { body = await request.json(); } catch { return NextResponse.json({ error: "Invalid request." }, { status: 400, headers: noStore }); }
    const nationalId = String(body.nationalId ?? "").trim();
    const fullName = String(body.fullName ?? "").trim();
    const dateOfBirth = String(body.dateOfBirth ?? "").trim() || undefined;
    if (!nationalId) return NextResponse.json({ error: "Fayda national ID is required." }, { status: 400, headers: noStore });
    if (!fullName) return NextResponse.json({ error: "Full name is required." }, { status: 400, headers: noStore });
    const result = await initiateFaydaVerification(session.subject, { nationalId, fullName, dateOfBirth });
    return NextResponse.json({ ok: true, persisted: true, ...result }, { headers: noStore });
  } catch (error) {
    return apiError(error, "Fayda verification request could not be started.");
  }
}
