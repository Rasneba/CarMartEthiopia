import { NextResponse } from "next/server";
import { requireDemoRole } from "@/lib/auth";
import { apiError, noStore } from "@/lib/api";
import { clearFavorites, getFavoriteIds, setFavorite, syncFavorites } from "@/lib/repository";

export const runtime = "nodejs";

async function actor() {
  return requireDemoRole("customer", "dealer", "admin");
}

export async function GET() {
  try {
    const session = await actor();
    if (!session) return NextResponse.json({ error: "Sign in to sync favorites." }, { status: 401, headers: noStore });
    return NextResponse.json({ favorites: await getFavoriteIds(session.subject) }, { headers: noStore });
  } catch (error) { return apiError(error, "Favorites could not be loaded."); }
}

export async function PUT(request: Request) {
  try {
    const session = await actor();
    if (!session) return NextResponse.json({ error: "Sign in to sync favorites." }, { status: 401, headers: noStore });
    const body = await request.json() as { ids?: unknown };
    if (!Array.isArray(body.ids) || body.ids.some((id) => typeof id !== "string") || body.ids.length > 100) return NextResponse.json({ error: "Invalid favorites list." }, { status: 400, headers: noStore });
    return NextResponse.json({ favorites: await syncFavorites(session.subject, body.ids) }, { headers: noStore });
  } catch (error) { return apiError(error, "Favorites could not be synced."); }
}

export async function POST(request: Request) {
  try {
    const session = await actor();
    if (!session) return NextResponse.json({ error: "Sign in to sync favorites." }, { status: 401, headers: noStore });
    const body = await request.json() as { id?: unknown; favorite?: unknown };
    if (typeof body.id !== "string" || typeof body.favorite !== "boolean") return NextResponse.json({ error: "Invalid favorite update." }, { status: 400, headers: noStore });
    await setFavorite(session.subject, body.id, body.favorite);
    return NextResponse.json({ ok: true, persisted: true, favorites: await getFavoriteIds(session.subject) }, { headers: noStore });
  } catch (error) { return apiError(error, "The favorite could not be saved."); }
}

export async function DELETE() {
  try {
    const session = await actor();
    if (!session) return NextResponse.json({ error: "Sign in to sync favorites." }, { status: 401, headers: noStore });
    await clearFavorites(session.subject);
    return NextResponse.json({ ok: true, persisted: true, favorites: [] }, { headers: noStore });
  } catch (error) { return apiError(error, "Favorites could not be cleared."); }
}
