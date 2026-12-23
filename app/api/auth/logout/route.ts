import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { cookieName, cookieOptions, demoCookieName, revokeSessionToken } from "@/lib/auth";
import { noStore } from "@/lib/api";

export const runtime = "nodejs";

async function signOut() {
  const store = await cookies();
  const token = store.get(cookieName)?.value;
  if (token) await revokeSessionToken(token);
  const response = NextResponse.json({ ok: true }, { headers: noStore });
  response.cookies.set(cookieName, "", cookieOptions(0));
  response.cookies.set(demoCookieName, "", cookieOptions(0));
  return response;
}

export async function POST() {
  return signOut();
}

export async function DELETE() {
  return signOut();
}
