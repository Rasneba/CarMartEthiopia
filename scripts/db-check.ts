import { loadLocalEnv } from "./load-env";

function redactedError(error: unknown) {
  let message = error instanceof Error ? error.message : String(error);
  const connection = process.env.DATABASE_URL || "";
  if (connection) message = message.split(connection).join("<redacted>");
  try {
    const url = new URL(connection);
    for (const secret of [url.password, url.username, url.host]) if (secret) message = message.split(secret).join("<redacted>");
  } catch { /* The full connection string was already redacted. */ }
  return message;
}

async function main() {
  loadLocalEnv();
  const { closeDatabase, query } = await import("@/lib/db");
  try {
    const result = await query<{ database: string; role: string }>("SELECT current_database() AS database, current_user AS role");
    console.log(`Database connection OK: ${result.rows[0].database} (${result.rows[0].role})`);
  } finally {
    await closeDatabase();
  }
}

main().catch((error) => {
  const code = typeof error === "object" && error && "code" in error ? String(error.code) : "UNKNOWN";
  console.error(`Database connection failed (${code}): ${redactedError(error)}`);
  process.exitCode = 1;
});
