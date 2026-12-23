import { NextResponse } from "next/server";
import { apiError, noStore } from "@/lib/api";
import { getSession } from "@/lib/auth";
import { getFaydaVerificationForUser } from "@/lib/fayda-server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const session = await getSession();
    if (!session) return NextResponse.json({ error: "Sign in to view Fayda verification evidence." }, { status: 401, headers: noStore });
    const { id } = await params;
    const record = await getFaydaVerificationForUser(session.subject);
    if (!record || record.id !== id) return NextResponse.json({ error: "Fayda verification evidence not found." }, { status: 404, headers: noStore });
    if (!record.evidenceUrl) return NextResponse.json({ error: "No evidence document available for this verification." }, { status: 404, headers: noStore });
    return NextResponse.json({ ok: true, evidenceUrl: record.evidenceUrl, verificationStatus: record.verificationStatus, verifiedAt: record.verifiedAt }, { headers: noStore });
  } catch (error) {
    return apiError(error, "Fayda verification evidence could not be loaded.");
  }
}
