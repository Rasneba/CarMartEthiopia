import { NextResponse } from "next/server";
import { RepositoryError } from "@/lib/repository";

export const noStore = { "Cache-Control": "no-store" } as const;

function redactedMessage(error: unknown) {
  let message = error instanceof Error ? error.message : String(error);
  const connection = process.env.DATABASE_URL;
  if (connection) {
    message = message.split(connection).join("<redacted>");
    try {
      const url = new URL(connection);
      for (const secret of [url.password, url.username]) if (secret) message = message.split(secret).join("<redacted>");
    } catch { /* The full connection string was already redacted. */ }
  }
  return message;
}

export function apiError(error: unknown, fallback = "The request could not be completed.") {
  const candidate = (error as { status?: unknown } | null)?.status;
  const status = error instanceof RepositoryError ? error.status : typeof candidate === "number" && candidate >= 400 && candidate < 600 ? candidate : 500;
  if (status >= 500) console.error(`API error: ${redactedMessage(error)}`);
  return NextResponse.json({ error: status >= 500 ? fallback : redactedMessage(error) }, { status, headers: noStore });
}
