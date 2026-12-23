import { NextResponse } from "next/server";
import { getSession, requireRole } from "@/lib/auth";
import { apiError, noStore } from "@/lib/api";
import { getDealerDocument, saveDealerDocument } from "@/lib/repository";
import { consumeRateLimit } from "@/lib/rateLimit";
import { logAudit } from "@/lib/audit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const maximumBytes = 2_000_000;

function signatureMatches(data: Uint8Array, mimeType: string) {
  if (mimeType === "application/pdf") return String.fromCharCode(...data.slice(0, 4)) === "%PDF";
  if (mimeType === "image/jpeg") return data[0] === 0xff && data[1] === 0xd8 && data[2] === 0xff;
  if (mimeType === "image/png") return data.length >= 8 && data[0] === 0x89 && data[1] === 0x50 && data[2] === 0x4e && data[3] === 0x47 && data[4] === 0x0d && data[5] === 0x0a && data[6] === 0x1a && data[7] === 0x0a;
  if (mimeType === "image/webp") return String.fromCharCode(...data.slice(0, 4)) === "RIFF" && String.fromCharCode(...data.slice(8, 12)) === "WEBP";
  return false;
}

export async function GET(request: Request) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Sign in to view verification documents." }, { status: 401, headers: noStore });
  if (session.role !== "admin" && session.role !== "dealer") return NextResponse.json({ error: "Document access is restricted." }, { status: 403, headers: noStore });
  const sellerId = new URL(request.url).searchParams.get("sellerId") || undefined;
  const document = await getDealerDocument(session, sellerId);
  if (!document) return NextResponse.json({ error: "No verification document is available." }, { status: 404, headers: noStore });
  return new NextResponse(Buffer.from(document.data), {
    headers: {
      "Content-Type": document.mimeType,
      "Content-Length": String(document.data.byteLength),
      "Content-Disposition": `inline; filename="${document.name.replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 120)}"`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}

export async function POST(request: Request) {
  try {
    const limit = await consumeRateLimit(request, "dealer:document", 12, 3600);
    if (!limit.allowed) return NextResponse.json({ error: "Too many upload attempts. Please try again later." }, { status: 429, headers: { ...noStore, "Retry-After": String(limit.retryAfter) } });
    const session = await requireRole("dealer");
    if (!session) return NextResponse.json({ error: "Dealer authorization required." }, { status: 403, headers: noStore });
    if (Number(request.headers.get("content-length") || 0) > maximumBytes + 200_000) return NextResponse.json({ error: "Document must be 2 MB or smaller." }, { status: 413, headers: noStore });
    let data: FormData;
    try { data = await request.formData(); } catch { return NextResponse.json({ error: "Invalid multipart upload." }, { status: 400, headers: noStore }); }
    const file = data.get("document");
    if (!file || typeof file === "string") return NextResponse.json({ error: "Attach a verification document." }, { status: 400, headers: noStore });
    const mimeType = file.type.toLowerCase();
    if (!["application/pdf", "image/jpeg", "image/png", "image/webp"].includes(mimeType)) return NextResponse.json({ error: "Document must be PDF, JPEG, PNG, or WebP." }, { status: 415, headers: noStore });
    if (file.size === 0 || file.size > maximumBytes) return NextResponse.json({ error: "Document must be between 1 byte and 2 MB." }, { status: 413, headers: noStore });
    const bytes = new Uint8Array(await file.arrayBuffer());
    if (!signatureMatches(bytes, mimeType)) return NextResponse.json({ error: "File contents do not match the declared document type." }, { status: 415, headers: noStore });
    const name = (file.name || "dealer-verification-document").replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 120);
    const result = await saveDealerDocument(session, name, mimeType, bytes);
    await logAudit({ actorUserId: session.subject, action: "dealer.document_uploaded", entity: "seller", recordId: result.id, metadata: { mimeType, size: bytes.byteLength } });
    return NextResponse.json({ ok: true, persisted: true, ...result }, { status: 201, headers: noStore });
  } catch (error) {
    return apiError(error, "The verification document could not be saved.");
  }
}
