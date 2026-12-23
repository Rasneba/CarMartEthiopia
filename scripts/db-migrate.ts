import { loadLocalEnv } from "./load-env";

async function main() {
  loadLocalEnv();
  const { databaseSchema, closeDatabase } = await import("@/lib/db");
  const { applyMigrations, tableCounts } = await import("@/lib/migrations");
  const schema = databaseSchema();
  const result = await applyMigrations(schema);
  const counts = await tableCounts();
  console.log(`Applied ${result.files.length} additive migration file(s) to schema ${schema} (version ${result.version}). Seed scripts were NOT run.`);
  for (const row of counts) console.log(`  ${row.table_name}: ${row.records}`);
  await closeDatabase();
}

main().catch((error) => {
  console.error("Database migration failed:", error instanceof Error ? error.message : "unknown error");
  process.exitCode = 1;
}).finally(async () => {
  const { closeDatabase } = await import("@/lib/db");
  await closeDatabase().catch(() => undefined);
});
