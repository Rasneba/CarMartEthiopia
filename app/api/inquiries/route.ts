import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { apiError, noStore } from "@/lib/api";
import { createInquiry } from "@/lib/repository";
import { consumeRateLimit } from "@/lib/rateLimit";
import { logAudit } from "@/lib/audit";
import { cleanText, isValidEmail, normalizeEmail, normalizeEthiopianPhone } from "@/lib/validation";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    const limit = await consumeRateLimit(request, "inquiries:create", 30, 3600);
    if (!limit.allowed) return NextResponse.json({ error: "Too many inquiries submitted. Please try again later." }, { status: 429, headers: { ...noStore, "Retry-After": String(limit.retryAfter) } });
    if (Number(request.headers.get("content-length") || 0) > 16_000) return NextResponse.json({ error: "Inquiry is too large." }, { status: 413, headers: noStore });
    let body: Record<string, unknown>;
    try { body = await request.json(); } catch { return NextResponse.json({ error: "Invalid request body." }, { status: 400, headers: noStore }); }
    if (body.website) return NextResponse.json({ ok: true, persisted: false, delivered: false, reference: "CM-ACCEPTED" }, { headers: noStore });
    const vehicleId = String(body.vehicleId || "");
    const name = cleanText(body.name, 80);
    const contact = cleanText(body.contact, 120);
    const message = cleanText(body.message, 1200);
    const rawEmail = cleanText(body.email, 254);
    const rawPhone = cleanText(body.phone, 40);
    if (!/^[a-zA-Z0-9-]{2,70}$/.test(vehicleId)) return NextResponse.json({ error: "Invalid vehicle reference." }, { status: 400, headers: noStore });
    if (name.length < 2 || name.length > 80) return NextResponse.json({ error: "Enter a name between 2 and 80 characters." }, { status: 400, headers: noStore });
    if (contact.length < 5 || contact.length > 120) return NextResponse.json({ error: "Enter a valid phone number or email address." }, { status: 400, headers: noStore });
    if (message.length < 10 || message.length > 1200) return NextResponse.json({ error: "Message must be between 10 and 1,200 characters." }, { status: 400, headers: noStore });
    let email = rawEmail ? normalizeEmail(rawEmail) : "";
    if (email && !isValidEmail(email)) return NextResponse.json({ error: "Enter a valid email address." }, { status: 400, headers: noStore });
    let phone = rawPhone ? normalizeEthiopianPhone(rawPhone) || "" : "";
    if (rawPhone && !phone) return NextResponse.json({ error: "Enter a valid Ethiopian mobile number." }, { status: 400, headers: noStore });
    if (!email && contact.includes("@")) {
      email = normalizeEmail(contact);
      if (!isValidEmail(email)) return NextResponse.json({ error: "Enter a valid email address." }, { status: 400, headers: noStore });
    }
    if (!phone && !contact.includes("@")) phone = normalizeEthiopianPhone(contact) || contact;
    if (!email && !phone) return NextResponse.json({ error: "Enter a phone number or email address." }, { status: 400, headers: noStore });
    const session = await getSession();
    const inquiry = await createInquiry({ vehicleId, name, contact, email: email || undefined, phone: phone || undefined, message }, session);
    await logAudit({ actorUserId: session?.subject || null, action: "inquiry.created", entity: "inquiry", recordId: inquiry.id, metadata: { vehicleId } });
    return NextResponse.json({ ok: true, persisted: true, delivered: false, ...inquiry }, { status: 201, headers: noStore });
  } catch (error) {
    return apiError(error, "The inquiry could not be saved. Please try again.");
  }
}
