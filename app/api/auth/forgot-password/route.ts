import { NextResponse } from "next/server";
import { apiError, noStore } from "@/lib/api";
import { requestPasswordReset } from "@/lib/accounts";
import { consumeRateLimit } from "@/lib/rateLimit";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    const limit = await consumeRateLimit(request, "auth:forgot", 5, 3600);
    if (!limit.allowed) return NextResponse.json({ error: "Too many password reset requests. Please try again later." }, { status: 429, headers: { ...noStore, "Retry-After": String(limit.retryAfter) } });
    if (Number(request.headers.get("content-length") || 0) > 2000) return NextResponse.json({ error: "Request too large." }, { status: 413, headers: noStore });
    let body: Record<string, unknown>;
    try { body = await request.json(); } catch { return NextResponse.json({ error: "Invalid request." }, { status: 400, headers: noStore }); }
    const result = await requestPasswordReset(body.identifier ?? body.email ?? body.phone);
    const payload: Record<string, unknown> = {
      ok: true,
      message: "If an account exists for that email or phone, password reset instructions are sent when email delivery is configured.",
    };
    if (result.developmentToken) payload.developmentResetToken = result.developmentToken;
    return NextResponse.json(payload, { headers: noStore });
  } catch (error) {
    return apiError(error, "Password reset could not be requested. Please try again.");
  }
}
