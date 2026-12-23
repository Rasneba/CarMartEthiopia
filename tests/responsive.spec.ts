import { test, expect } from "@playwright/test";
import { mkdir } from "node:fs/promises";
import path from "node:path";

const widths = [320, 360, 375, 390, 430, 768, 1024, 1440];
const routes = [
  { path: "/", name: "home" },
  { path: "/cars", name: "cars" },
  { path: "/cars/mercedes-g63-2023", name: "vehicle-detail" },
  { path: "/search", name: "search" },
  { path: "/sell", name: "sell" },
  { path: "/favorites", name: "favorites" },
  { path: "/account", name: "account" },
  { path: "/login", name: "login" },
  { path: "/offline", name: "offline" },
];
const screenshotDir = path.resolve("artifacts/screenshots");

for (const width of widths) {
  test(`responsive rendering and screenshots at ${width}px`, async ({ browser }, testInfo) => {
    test.setTimeout(240_000);
    await mkdir(screenshotDir, { recursive: true });
    const context = await browser.newContext({ viewport: { width, height: width < 768 ? 844 : width < 1024 ? 1024 : 900 }, isMobile: width < 768, hasTouch: width < 768, deviceScaleFactor: 1 });
    const page = await context.newPage();
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await page.emulateMedia({ reducedMotion: "reduce" });

    async function capture(route: { path: string; name: string }) {
      errors.length = 0;
      const response = await page.goto(`http://127.0.0.1:3000${route.path}`, { waitUntil: "networkidle" });
      if (!response || response.status() >= 400) throw new Error(`${route.path} returned ${response?.status()}`);
      await page.screenshot({ path: path.join(screenshotDir, `${route.name}-${width}-fold.png`), animations: "disabled" });
      const fullPage = route.name === "home" || width === 390 || (width === 320 && ["cars", "vehicle-detail", "sell"].includes(route.name)) || (width === 1440 && ["dealer", "admin"].includes(route.name));
      if (fullPage) {
        await page.evaluate(async () => {
          for (let y = 0; y < document.body.scrollHeight; y += innerHeight * 0.85) {
            window.scrollTo(0, y);
            await new Promise((resolve) => setTimeout(resolve, 45));
          }
          window.scrollTo(0, 0);
        });
        await page.waitForTimeout(180);
        await page.screenshot({ path: path.join(screenshotDir, `${route.name}-${width}.png`), fullPage: true, animations: "disabled" });
      }
      const metrics = await page.evaluate(() => ({ clientWidth: document.documentElement.clientWidth, scrollWidth: document.documentElement.scrollWidth, innerWidth, title: document.title }));
      expect(metrics.scrollWidth, `${route.path} overflows at ${width}px: ${JSON.stringify(metrics)}`).toBe(metrics.clientWidth);
      expect(metrics.innerWidth, `${route.path} expanded its mobile layout viewport`).toBe(width);
      expect(errors, `${route.path} browser errors`).toEqual([]);
      if (route.name === "vehicle-detail" && width < 1024) {
        const clearance = await page.evaluate(() => ({ priceBottom: document.querySelector<HTMLElement>(".detail-price")!.getBoundingClientRect().bottom, noteBottom: document.querySelector<HTMLElement>(".price-note")!.getBoundingClientRect().bottom, contactTop: document.querySelector<HTMLElement>(".mobile-contact-bar")!.getBoundingClientRect().top }));
        expect(clearance.priceBottom, `${width}px detail price is covered by the contact bar: ${JSON.stringify(clearance)}`).toBeLessThanOrEqual(clearance.contactTop);
        expect(clearance.noteBottom, `${width}px detail price note is covered by the contact bar: ${JSON.stringify(clearance)}`).toBeLessThanOrEqual(clearance.contactTop);
      }
      console.log(`✓ ${width}px ${route.path} — ${metrics.clientWidth}/${metrics.scrollWidth}px`);
    }

    for (const route of routes) await capture(route);
    let auth = await context.request.post("http://127.0.0.1:3000/api/auth/demo", { data: { role: "dealer" } });
    expect(auth.ok()).toBeTruthy();
    await capture({ path: "/dealer", name: "dealer" });
    auth = await context.request.post("http://127.0.0.1:3000/api/auth/demo", { data: { role: "admin" } });
    expect(auth.ok()).toBeTruthy();
    await capture({ path: "/admin", name: "admin" });

    if (width < 1024) await expect(page.locator(".bottom-nav")).toBeVisible();
    else await expect(page.locator(".desktop-header")).toBeVisible();
    await context.close();
    testInfo.attach("viewport", { body: `${width}px completed`, contentType: "text/plain" });
  });
}
