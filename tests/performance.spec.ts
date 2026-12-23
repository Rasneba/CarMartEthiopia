import { test, expect } from "@playwright/test";

const baseURL = process.env.PLAYWRIGHT_BASE_URL || "http://127.0.0.1:3000";
test.skip(process.env.PWA_PRODUCTION !== "1", "Set PWA_PRODUCTION=1 and PLAYWRIGHT_BASE_URL to a running production server");

type VitalsWindow = Window & { __carmartVitals?: { lcp: number; cls: number } };

test("cold throttled mobile production load preserves good LCP, CLS, and progressive images", async ({ browser }) => {
  test.setTimeout(120_000);
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 1 });
  const page = await context.newPage();
  const imageTypes: string[] = [];
  page.on("response", (response) => {
    if (response.url().includes("/_next/image")) imageTypes.push(response.headers()["content-type"] || "unknown");
  });
  const cdp = await context.newCDPSession(page);
  await cdp.send("Network.enable");
  await cdp.send("Network.setCacheDisabled", { cacheDisabled: true });
  await cdp.send("Network.emulateNetworkConditions", { offline: false, latency: 150, downloadThroughput: 1_600_000 / 8, uploadThroughput: 750_000 / 8 });
  await page.addInitScript(() => {
    const vitals = { lcp: 0, cls: 0 };
    Object.assign(window, { __carmartVitals: vitals });
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) {
        const shift = entry as PerformanceEntry & { value: number; hadRecentInput: boolean };
        if (!shift.hadRecentInput) vitals.cls += shift.value;
      }
    }).observe({ type: "layout-shift", buffered: true });
    new PerformanceObserver((list) => {
      const entries = list.getEntries();
      if (entries.length) vitals.lcp = entries[entries.length - 1].startTime;
    }).observe({ type: "largest-contentful-paint", buffered: true });
  });

  await page.goto(baseURL, { waitUntil: "networkidle" });
  await page.evaluate(() => document.fonts.ready);
  const result = await page.evaluate(() => {
    const vitals = (window as unknown as VitalsWindow).__carmartVitals || { lcp: 0, cls: 0 };
    const hero = document.querySelector<HTMLImageElement>(".hero-image");
    const lazy = document.querySelector<HTMLImageElement>(".latest-section img");
    const resources = performance.getEntriesByType("resource") as PerformanceResourceTiming[];
    return {
      ...vitals,
      preloadImages: document.querySelectorAll("link[rel='preload'][as='image']").length,
      heroPriority: hero?.getAttribute("fetchpriority"),
      heroObjectFit: hero ? getComputedStyle(hero).objectFit : "",
      heroLoaded: Boolean(hero?.naturalWidth),
      lazyLoading: lazy?.getAttribute("loading"),
      fontLoaded: document.fonts.check(`16px ${getComputedStyle(document.body).fontFamily.split(",")[0]}`),
      fontFamily: getComputedStyle(document.body).fontFamily,
      serifFamily: getComputedStyle(document.querySelector(".hero h1 em")!).fontFamily,
      scriptKB: Math.round(resources.filter((entry) => entry.initiatorType === "script").reduce((total, entry) => total + entry.transferSize, 0) / 1024),
      imageKB: Math.round(resources.filter((entry) => entry.initiatorType === "image").reduce((total, entry) => total + entry.transferSize, 0) / 1024),
    };
  });
  console.log("Production mobile vitals", result, "optimized image responses", imageTypes);
  expect(result.lcp, "LCP should be at most 2.5 seconds on the throttled cold load").toBeGreaterThan(0);
  expect(result.lcp).toBeLessThanOrEqual(2500);
  expect(result.cls, "Cumulative layout shift should be at most 0.1").toBeLessThanOrEqual(0.1);
  expect(result.preloadImages).toBeLessThanOrEqual(1);
  expect(result.heroPriority).toBe("high");
  expect(result.heroObjectFit).toBe("cover");
  expect(result.heroLoaded).toBeTruthy();
  expect(result.lazyLoading).toBe("lazy");
  expect(result.fontLoaded).toBeTruthy();
  expect(result.fontFamily.toLowerCase()).toContain("manrope");
  expect(result.serifFamily.toLowerCase()).toContain("newsreader");
  expect(imageTypes.length).toBeGreaterThan(0);
  expect(imageTypes.every((type) => /image\/(avif|webp)/.test(type))).toBeTruthy();
  await context.close();
});
