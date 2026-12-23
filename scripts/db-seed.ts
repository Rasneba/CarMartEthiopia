import { loadLocalEnv } from "./load-env";

async function main() {
  loadLocalEnv();
  const databaseUrl = process.env.DATABASE_URL || "";
  const disposable = databaseUrl.startsWith("pglite://");
  const allowRemote = process.env.ALLOW_REMOTE_SEED === "true";
  if ((!disposable && !allowRemote) || process.env.VERCEL_ENV) {
    throw new Error("Seeding is disabled for remote/live databases. Only disposable pglite:// local databases may be seeded unless ALLOW_REMOTE_SEED=true is explicitly set.");
  }
  const { closeDatabase, databaseSchema } = await import("@/lib/db");
  const { seedDatabase } = await import("@/lib/seed");
  await seedDatabase();
  console.log(`Non-destructive seed complete for schema ${databaseSchema()}.`);
  await closeDatabase();
}

main().catch((error) => {
  console.error("Database seed failed:", error instanceof Error ? error.message : "unknown error");
  process.exitCode = 1;
});
