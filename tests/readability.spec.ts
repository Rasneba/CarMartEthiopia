import { test, expect } from "@playwright/test";

const baseURL = process.env.PLAYWRIGHT_BASE_URL || "http://127.0.0.1:3000";
const floors: Record<string, Array<[string, number]>> = {
  "/": [[".section-header .eyebrow", 10.5], [".vehicle-card-specs", 12], [".category-copy small", 11.5]],
  "/cars": [[".demo-notice", 12], [".vehicle-card-specs", 12], [".vehicle-card-location", 12], [".verified-mini", 11]],
  "/cars/mercedes-g63-2023": [[".price-note", 12], [".contact-action", 11.5], [".seller-demo-note", 12], [".key-specs span", 11.5]],
  "/sell": [[".wizard-demo-footer", 12], [".draft-status", 11.5], [".wizard-card-heading .eyebrow", 10.5]],
  "/dealer": [[".dashboard-stat-card p", 12], [".dashboard-stat-card small", 11.5], [".dashboard-mini-list strong", 12], [".status-badge", 11], [".dashboard-demo-footer", 12]],
  "/admin": [[".admin-authorization-note p", 12], [".admin-queue-list strong", 12], [".admin-queue-list .button", 12], [".dashboard-demo-footer", 12]],
};

test("essential reading text meets its size floor at every required viewport", async ({ browser }) => {
  test.setTimeout(240_000);
  const failures: unknown[] = [];
  for (const width of [320, 360, 375, 390, 430, 768, 1024, 1440]) {
    const context = await browser.newContext({ viewport: { width, height: 900 }, isMobile: width < 768, hasTouch: width < 768, reducedMotion: "reduce" });
    const page = await context.newPage();
    for (const [route, selectors] of Object.entries(floors)) {
      if (route === "/dealer") await context.request.post(`${baseURL}/api/auth/demo`, { data: { role: "dealer" } });
      if (route === "/admin") await context.request.post(`${baseURL}/api/auth/demo`, { data: { role: "admin" } });
      await page.goto(baseURL + route, { waitUntil: "networkidle" });
      for (const [selector, floor] of selectors) {
        const sizes = await page.locator(selector).evaluateAll((elements) => elements.filter((element) => {
          const style = getComputedStyle(element);
          const rect = element.getBoundingClientRect();
          return style.display !== "none" && style.visibility !== "hidden" && rect.width > 0 && rect.height > 0;
        }).map((element) => parseFloat(getComputedStyle(element).fontSize)));
        for (const size of sizes) if (size < floor - 0.01) failures.push({ width, route, selector, floor, size });
      }
    }
    await context.close();
    console.log(`✓ readability ${width}px complete`);
  }
  expect(failures, JSON.stringify(failures, null, 2)).toEqual([]);
});
