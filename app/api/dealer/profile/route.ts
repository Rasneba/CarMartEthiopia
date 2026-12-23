import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { apiError, noStore } from "@/lib/api";
import { updateDealerProfile } from "@/lib/repository";
import { cleanText, isValidEmail, normalizeEmail, normalizeEthiopianPhone } from "@/lib/validation";
import { consumeRateLimit } from "@/lib/rateLimit";
import { logAudit } from "@/lib/audit";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    const limit = await consumeRateLimit(request, "dealer:profile", 30, 3600);
    if (!limit.allowed) return NextResponse.json({ error: "Too many profile updates. Please try again later." }, { status: 429, headers: { ...noStore, "Retry-After": String(limit.retryAfter) } });
    const session = await getSession();
    if (!session || (session.role !== "dealer" && session.role !== "admin")) return NextResponse.json({ error: "Dealer authorization required." }, { status: 403, headers: noStore });
    if (Number(request.headers.get("content-length") || 0) > 12_000) return NextResponse.json({ error: "Request too large." }, { status: 413, headers: noStore });
    let body: Record<string, unknown>;
    try { body = await request.json(); } catch { return NextResponse.json({ error: "Invalid request." }, { status: 400, headers: noStore }); }
    const name = cleanText(body.name, 120);
    const area = cleanText(body.area, 160);
    const phone = normalizeEthiopianPhone(body.phone);
    const email = normalizeEmail(body.email);
    const description = cleanText(body.description, 1000);
    const logoUrl = cleanText(body.logoUrl, 500);
    if (name.length < 2) return NextResponse.json({ error: "Enter the dealership name (2-120 characters)." }, { status: 400, headers: noStore });
    if (area.length < 2) return NextResponse.json({ error: "Enter the dealership location." }, { status: 400, headers: noStore });
    if (!phone) return NextResponse.json({ error: "Enter a valid Ethiopian mobile phone number." }, { status: 400, headers: noStore });
    if (!isValidEmail(email)) return NextResponse.json({ error: "Enter a valid business email address." }, { status: 400, headers: noStore });
    if (logoUrl && !/^https?:\/\/\S+$/i.test(logoUrl)) return NextResponse.json({ error: "Logo URL must start with http:// or https://." }, { status: 400, headers: noStore });
    const profile = await updateDealerProfile(session, { name, area, phone, email, description: description || undefined, logoUrl: logoUrl || undefined });
    await logAudit({ actorUserId: session.subject, action: "dealer.profile_updated", entity: "seller", recordId: profile.id });
    return NextResponse.json({ ok: true, persisted: true, profile }, { headers: noStore });
  } catch (error) {
    return apiError(error, "The dealership profile could not be saved.");
  }
}
