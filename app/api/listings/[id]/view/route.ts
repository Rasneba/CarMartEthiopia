import { noStore } from "@/lib/api";
import { consumeRateLimit } from "@/lib/rateLimit";
import { recordListingView } from "@/lib/repository";

export const runtime = "nodejs";

// Best effort. Counted from the browser so crawlers and link previews are not views.
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    if (/^[a-zA-Z0-9-]{2,70}$/.test(id) && (await consumeRateLimit(request, `listings:view:${id}`, 1, 3600)).allowed) await recordListingView(id);
  } catch { /* A missed view must never surface to a shopper. */ }
  return new Response(null, { status: 204, headers: noStore });
}
