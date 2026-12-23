import { NextResponse } from "next/server";
import { apiError, noStore } from "@/lib/api";
import { resetPassword } from "@/lib/accounts";
import { consumeRateLimit } from "@/lib/rateLimit";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    const limit = await consumeRateLimit(request, "auth:reset", 10, 3600);
    if (!limit.allowed) return NextResponse.json({ error: "Too many password reset attempts. Please try again later." }, { status: 429, headers: { ...noStore, "Retry-After": String(limit.retryAfter) } });
    if (Number(request.headers.get("content-length") || 0) > 4000) return NextResponse.json({ error: "Request too large." }, { status: 413, headers: noStore });
    let body: Record<string, unknown>;
    try { body = await request.json(); } catch { return NextResponse.json({ error: "Invalid request." }, { status: 400, headers: noStore }); }
    await resetPassword(body.token, body.password, body.confirmPassword);
    return NextResponse.json({ ok: true }, { headers: noStore });
  } catch (error) {
    return apiError(error, "Password could not be reset. Please try again.");
  }
}
