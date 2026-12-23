import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { apiError, noStore } from "@/lib/api";
import { consumeRateLimit } from "@/lib/rateLimit";
import { deleteDealershipDocument, getDealershipWorkspace, maximumDocumentBytes, saveDealershipDocument } from "@/lib/dealerships";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const session = await getSession();
    if (!session) return NextResponse.json({ error: "Sign in to view dealership documents." }, { status: 401, headers: noStore });
    const workspace = await getDealershipWorkspace(session);
    if (!workspace || !workspace.permissions.canViewDocuments) return NextResponse.json({ error: "Document access is restricted." }, { status: 403, headers: noStore });
    return NextResponse.json({ ok: true, documents: workspace.documents, missing: workspace.missingDocuments }, { headers: noStore });
  } catch (error) {
    return apiError(error, "Dealership documents could not be loaded.");
  }
}

export async function POST(request: Request) {
  try {
    const limit = await consumeRateLimit(request, "dealership:document", 40, 3600);
    if (!limit.allowed) return NextResponse.json({ error: "Too many document uploads. Please try again later." }, { status: 429, headers: { ...noStore, "Retry-After": String(limit.retryAfter) } });
    const session = await getSession();
    if (!session) return NextResponse.json({ error: "Sign in to upload dealership documents." }, { status: 401, headers: noStore });
    if (Number(request.headers.get("content-length") || 0) > maximumDocumentBytes + 200_000) return NextResponse.json({ error: "Document must be 4 MB or smaller." }, { status: 413, headers: noStore });
    let data: FormData;
    try { data = await request.formData(); } catch { return NextResponse.json({ error: "Invalid multipart upload." }, { status: 400, headers: noStore }); }
    const file = data.get("document");
    if (!file || typeof file === "string") return NextResponse.json({ error: "Attach a business verification document." }, { status: 400, headers: noStore });
    const bytes = new Uint8Array(await file.arrayBuffer());
    const document = await saveDealershipDocument(session, data.get("type"), file.name || "dealership-document", file.type, bytes);
    return NextResponse.json({ ok: true, persisted: true, document }, { status: 201, headers: noStore });
  } catch (error) {
    return apiError(error, "The dealership document could not be saved.");
  }
}

export async function DELETE(request: Request) {
  try {
    const limit = await consumeRateLimit(request, "dealership:document-delete", 30, 3600);
    if (!limit.allowed) return NextResponse.json({ error: "Too many document changes. Please try again later." }, { status: 429, headers: { ...noStore, "Retry-After": String(limit.retryAfter) } });
    const session = await getSession();
    if (!session) return NextResponse.json({ error: "Sign in to manage dealership documents." }, { status: 401, headers: noStore });
    if (Number(request.headers.get("content-length") || 0) > 2000) return NextResponse.json({ error: "Request too large." }, { status: 413, headers: noStore });
    let body: Record<string, unknown>;
    try { body = await request.json(); } catch { return NextResponse.json({ error: "Invalid request." }, { status: 400, headers: noStore }); }
    const result = await deleteDealershipDocument(session, String(body.id || ""));
    if (!result) return NextResponse.json({ error: "Document not found." }, { status: 404, headers: noStore });
    return NextResponse.json({ ...result, persisted: true }, { headers: noStore });
  } catch (error) {
    return apiError(error, "The dealership document could not be removed.");
  }
}
