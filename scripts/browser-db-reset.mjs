import { rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

const databasePath = join(tmpdir(), "carmart-ethiopia-playwright-pglite");
const expected = `pglite://${databasePath.replace(/\\/g, "/")}`;
if (process.env.DATABASE_URL !== expected) {
  throw new Error("Refusing to reset anything except the disposable Playwright PGlite database.");
}
await rm(databasePath, { recursive: true, force: true });
