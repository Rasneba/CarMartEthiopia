import { chromium } from "@playwright/test";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";

const baseURL = process.env.PLAYWRIGHT_BASE_URL || "http://127.0.0.1:3000";
const output = path.resolve("artifacts/screenshots");
await mkdir(output, { recursive: true });
const widths = (process.env.VIEWPORTS || "320,360,375,390,430,768,1024,1440").split(",").map(Number);
const routes = (process.env.ROUTES || "/").split(",");
const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH || undefined,
  headless: true,
  args: ["--no-sandbox", "--disable-dev-shm-usage"],
});
const report = [];
try {
  for (const width of widths) {
    const height = width < 768 ? 844 : width < 1024 ? 1024 : 900;
    const context = await browser.newContext({
      viewport: { width, height },
      deviceScaleFactor: 1,
      isMobile: width < 768,
      hasTouch: width < 768,
    });
    if (process.env.AUTH_ROLE) {
      const auth = await context.request.post(baseURL + "/api/auth/demo", { data: { role: process.env.AUTH_ROLE } });
      if (!auth.ok()) throw new Error(`Demo authentication failed: ${auth.status()} ${await auth.text()}`);
    }
    const page = await context.newPage();
    const errors = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await page.emulateMedia({ reducedMotion: "reduce" });
    for (const route of routes) {
      const name = route === "/" ? "home" : route.replaceAll("/", "-").replace(/^-|-$/g, "") || "page";
      const response = await page.goto(baseURL + route, { waitUntil: "networkidle" });
      await page.screenshot({ path: path.join(output, `${name}-${width}-fold.png`), animations: "disabled" });
      await page.screenshot({ path: path.join(output, `${name}-${width}.png`), fullPage: true, animations: "disabled" });
      const metrics = await page.evaluate(() => {
        const offenders = [...document.querySelectorAll("body *")]
          .filter((element) => {
            const style = getComputedStyle(element);
            if (style.position === "fixed" || style.display === "none" || style.visibility === "hidden") return false;
            const rect = element.getBoundingClientRect();
            return rect.width > 0 && (rect.right > innerWidth + 2 || rect.left < -2);
          })
          .slice(0, 12)
          .map((element) => ({ tag: element.tagName, class: element.className?.toString().slice(0, 100), rect: element.getBoundingClientRect().toJSON() }));
        return {
          title: document.title,
          viewport: innerWidth,
          documentWidth: document.documentElement.scrollWidth,
          bodyWidth: document.body.scrollWidth,
          horizontalOverflow: document.documentElement.scrollWidth > innerWidth + 1,
          offenders,
        };
      });
      const result = { width, route, status: response?.status(), errors, ...metrics };
      report.push(result);
      console.log(JSON.stringify(result));
    }
    await context.close();
  }
} finally {
  await browser.close();
  await writeFile(path.join(output, "report.json"), JSON.stringify(report, null, 2));
}
if (report.some((item) => item.horizontalOverflow || item.errors.length || (item.status && item.status >= 400))) process.exitCode = 1;
