import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { apiError, noStore } from "@/lib/api";
import { canViewDealershipDocument, getDealershipDocumentForDownload, verifyDocumentSignature } from "@/lib/dealerships";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    if (!/^[a-zA-Z0-9-]{2,70}$/.test(id)) return NextResponse.json({ error: "Invalid document identifier." }, { status: 400, headers: noStore });
    const url = new URL(request.url);
    const signed = verifyDocumentSignature(id, url.searchParams.get("expires"), url.searchParams.get("signature"));
    const document = await getDealershipDocumentForDownload(id);
    if (!document) return NextResponse.json({ error: "Document not found." }, { status: 404, headers: noStore });
    if (!signed) {
      const session = await getSession();
      if (!session || !(await canViewDealershipDocument(session, document.dealershipId))) {
        return NextResponse.json({ error: "You are not authorized to view this dealership document." }, { status: 403, headers: noStore });
      }
    }
    const safeName = document.name.replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 120) || "dealership-document";
    return new NextResponse(Buffer.from(document.data), {
      headers: {
        "Content-Type": document.mimeType,
        "Content-Length": String(document.data.byteLength),
        "Content-Disposition": `inline; filename="${safeName}"`,
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    return apiError(error, "The dealership document could not be loaded.");
  }
}
