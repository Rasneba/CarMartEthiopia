import { readdir, readFile } from "node:fs/promises";
import { execSql, query, table, transaction, isPGlite, type QueryExecutor } from "@/lib/db";

export async function applyMigrations(schema: string) {
  const files = (await readdir(new URL("../db/migrations/", import.meta.url))).filter((name) => name.endsWith(".sql")).sort();
  return transaction(async (executor) => {
    if (!isPGlite()) await executor.query("SELECT pg_advisory_xact_lock(hashtext($1))", [`carmart-ethiopia:${schema}`]);
    await execSql(`CREATE SCHEMA IF NOT EXISTS "${schema}"`, executor);
    for (const file of files) {
      const sql = await readFile(new URL(`../db/migrations/${file}`, import.meta.url), "utf8");
      await execSql(sql.replaceAll("__SCHEMA__", `"${schema}"`), executor);
    }
    let version = 0;
    try {
      const applied = await executor.query<{ version: number }>(`SELECT max(version)::int AS version FROM ${table("schema_migrations")}`);
      version = Number(applied.rows[0]?.version || 0);
    } catch { /* The first migration creates schema_migrations. */ }
    return { files, version };
  });
}

export async function tableCounts(executor?: QueryExecutor) {
  const sql = `
    SELECT 'users' AS table_name, count(*)::int AS records FROM ${table("users")}
    UNION ALL SELECT 'sellers', count(*)::int FROM ${table("sellers")}
    UNION ALL SELECT 'listings', count(*)::int FROM ${table("listings")}
    UNION ALL SELECT 'photos', count(*)::int FROM ${table("listing_photos")}
    UNION ALL SELECT 'inquiries', count(*)::int FROM ${table("inquiries")}
    ORDER BY table_name
  `;
  return executor ? (await executor.query<{ table_name: string; records: number }>(sql)).rows : (await query<{ table_name: string; records: number }>(sql)).rows;
}
