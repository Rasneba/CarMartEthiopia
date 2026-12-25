import { test, expect } from "@playwright/test";

const baseURL = process.env.PLAYWRIGHT_BASE_URL || "http://127.0.0.1:3000";
const production = process.env.PWA_PRODUCTION === "1";
test.skip(!production, "Set PWA_PRODUCTION=1 and PLAYWRIGHT_BASE_URL to a running production server");

test("production service worker serves safe public offline content and bypasses private data", async ({ browser }) => {
  test.setTimeout(120_000);
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  const page = await context.newPage();
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));

  await page.goto(baseURL, { waitUntil: "networkidle" });
  await page.evaluate(() => navigator.serviceWorker.ready);
  if (!await page.evaluate(() => Boolean(navigator.serviceWorker.controller))) await page.reload({ waitUntil: "networkidle" });
  await page.waitForFunction(() => Boolean(navigator.serviceWorker.controller));
  await page.reload({ waitUntil: "networkidle" });
  expect(await page.evaluate(async () => Boolean(await caches.match(window.location.href)))).toBeTruthy();

  await context.setOffline(true);
  await page.goto(baseURL, { waitUntil: "domcontentloaded" });
  await expect(page.getByRole("heading", { name: /Cars for sale\s*in Ethiopia/ })).toBeVisible();
  await page.goto(`${baseURL}/cars?brand=Toyota`, { waitUntil: "domcontentloaded" });
  await expect(page.getByRole("heading", { name: /You are offline/ })).toBeVisible();
  await expect(page.getByText(/Account, dealership, and draft pages are never kept/)).toBeVisible();
  await context.setOffline(false);

  const auth = await context.request.post(`${baseURL}/api/auth/register`, {
    data: { fullName: "PWA Buyer", email: "pwa.buyer@example.com", phone: "0911556677", password: "password123", confirmPassword: "password123", accountType: "buyer" },
  });
  expect(auth.status()).toBe(201);
  await page.goto(`${baseURL}/account`, { waitUntil: "networkidle" });
  await expect(page.getByRole("heading", { name: "PWA Buyer" })).toBeVisible();
  const cachedUrls = await page.evaluate(async () => {
    const names = await caches.keys();
    const entries = await Promise.all(names.map(async (name) => (await (await caches.open(name)).keys()).map((request) => request.url)));
    return entries.flat();
  });
  const privateUrls = cachedUrls.filter((url) => {
    const path = new URL(url).pathname;
    return ["/api/", "/admin", "/dealer", "/account", "/login", "/sell", "/favorites"].some((prefix) => path.startsWith(prefix));
  });
  expect(privateUrls, `Private URLs found in Cache Storage: ${privateUrls.join(", ")}`).toEqual([]);
  expect(errors).toEqual([]);
  console.log(`✓ Offline homepage and fallback verified; ${cachedUrls.length} public cache entries, 0 private URLs`);
  await context.close();
});
