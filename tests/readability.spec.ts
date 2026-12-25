import { test, expect } from "@playwright/test";

const baseURL = process.env.PLAYWRIGHT_BASE_URL || "http://127.0.0.1:3000";
const floors: Record<string, Array<[string, number]>> = {
  "/": [[".vehicle-card-specs", 12], [".vehicle-card h3", 15], [".bottom-nav a", 12], [".footer a", 14]],
  "/cars": [[".vehicle-card-specs", 12], [".vehicle-card-location", 12], [".select", 16]],
  "/cars/mercedes-g63-2023": [[".price-note", 12], [".contact-actions .button", 14], [".detail-description", 16], [".detail-price", 24]],
  "/sell": [[".draft-status", 12], [".input", 16], [".field label", 14]],
  "/dealer": [[".dashboard-stats *", 12], [".row-main p", 13], [".status-badge", 12]],
  "/admin": [[".dashboard-stats *", 12], [".row-main p", 13], [".status-badge", 12]],
};

test("essential reading text meets its size floor at every required viewport", async ({ browser }) => {
  test.setTimeout(240_000);
  const failures: unknown[] = [];
  const seen = new Map<string, number>();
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
        // A selector that matches nothing would pass without checking anything.
        seen.set(`${route} ${selector}`, (seen.get(`${route} ${selector}`) || 0) + sizes.length);
        for (const size of sizes) if (size < floor - 0.01) failures.push({ width, route, selector, floor, size });
      }
    }
    await context.close();
    console.log(`✓ readability ${width}px complete`);
  }
  expect([...seen].filter(([, count]) => count === 0).map(([name]) => name), "selectors that matched nothing").toEqual([]);
  expect(failures, JSON.stringify(failures, null, 2)).toEqual([]);
});
