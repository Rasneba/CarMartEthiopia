import { NextResponse } from "next/server";
import { cookieName, cookieOptions, createDemoSession, demoCookieName, type DemoRole } from "@/lib/auth";

const roles: DemoRole[] = ["customer", "dealer", "admin"];

export async function POST(request: Request) {
  let body: { role?: string };
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Invalid request." }, { status: 400 }); }
  if (!roles.includes(body.role as DemoRole)) return NextResponse.json({ error: "Invalid demo role." }, { status: 400 });
  try {
    const token = await createDemoSession(body.role as DemoRole);
    const response = NextResponse.json({ ok: true, role: body.role, demo: true }, { headers: { "Cache-Control": "no-store" } });
    response.cookies.set(demoCookieName, token, { ...cookieOptions(60 * 60 * 2), httpOnly: true });
    response.cookies.set(cookieName, "", cookieOptions(0));
    return response;
  } catch (error) {
    const disabled = error instanceof Error && error.message.includes("disabled");
    if (!disabled) console.error("Demo sign-in could not be completed.");
    return NextResponse.json({ error: disabled ? "Demo authentication is not enabled on this server." : "Demo sign-in is temporarily unavailable. Check the database configuration." }, { status: disabled ? 403 : 503, headers: { "Cache-Control": "no-store" } });
  }
}

export async function DELETE() {
  const response = NextResponse.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
  response.cookies.set(demoCookieName, "", cookieOptions(0));
  return response;
}
