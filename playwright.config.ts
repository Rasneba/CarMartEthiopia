import { defineConfig, devices } from "@playwright/test";
import { tmpdir } from "node:os";
import { join } from "node:path";

const externalServer = Boolean(process.env.PLAYWRIGHT_BASE_URL) || process.env.PWA_PRODUCTION === "1";
const baseURL = process.env.PLAYWRIGHT_BASE_URL || "http://127.0.0.1:3000";
const pglitePath = join(tmpdir(), "carmart-ethiopia-playwright-pglite").replace(/\\/g, "/");

if (!externalServer) {
  process.env.DATABASE_URL = `pglite://${pglitePath}`;
  process.env.DB_SCHEMA = "carmart_browser";
  process.env.AUTH_SECRET = "playwright-only-secret-not-for-deployment";
  process.env.ENABLE_DEMO_AUTH = "true";
  process.env.ENABLE_DEMO_LISTINGS = "true";
}

export default defineConfig({
  testDir: "./tests",
  outputDir: join(tmpdir(), "carmart-ethiopia-playwright-results"),
  fullyParallel: false,
  workers: 1,
  timeout: 45_000,
  expect: { timeout: 8_000 },
  reporter: [["list"], ["html", { open: "never" }]],
  use: {
    baseURL,
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    launchOptions: {
      executablePath: process.env.CHROME_PATH || undefined,
      args: ["--no-sandbox", "--disable-dev-shm-usage"],
    },
    ...devices["Desktop Chrome"],
  },
  webServer: externalServer ? undefined : {
    command: "node scripts/browser-db-reset.mjs && npm run db:migrate && npm run db:seed && npm run dev",
    url: baseURL,
    reuseExistingServer: false,
    timeout: 120_000,
  },
});
