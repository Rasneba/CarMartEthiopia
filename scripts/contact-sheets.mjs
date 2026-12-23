import sharp from "sharp";
import { mkdir } from "node:fs/promises";
import path from "node:path";

const widths = [320, 360, 375, 390, 430, 768, 1024, 1440];
const routes = ["home", "cars", "vehicle-detail", "search", "sell", "favorites", "account", "login", "offline", "dealer", "admin"];
const inputDir = path.resolve("artifacts/screenshots");
const outputDir = path.resolve("artifacts/contact-sheets");
await mkdir(outputDir, { recursive: true });

for (const width of widths) {
  const viewportHeight = width < 768 ? 844 : width < 1024 ? 1024 : 900;
  const columns = width < 768 ? 4 : width < 1024 ? 3 : 2;
  const tileWidth = width < 768 ? 200 : width < 1024 ? 260 : 360;
  const imageHeight = Math.round(tileWidth * viewportHeight / width);
  const labelHeight = 34;
  const gap = 12;
  const tiles = [];
  for (const route of routes) {
    const file = path.join(inputDir, `${route}-${width}-fold.png`);
    const image = await sharp(file).resize(tileWidth, imageHeight, { fit: "fill" }).png().toBuffer();
    const label = Buffer.from(`<svg width="${tileWidth}" height="${labelHeight}" xmlns="http://www.w3.org/2000/svg"><rect width="100%" height="100%" fill="#14231f"/><text x="10" y="22" fill="#ffffff" font-family="Arial,sans-serif" font-size="13" font-weight="700">${route} · ${width}px</text></svg>`);
    tiles.push(await sharp({ create: { width: tileWidth, height: labelHeight + imageHeight, channels: 3, background: "#14231f" } }).composite([{ input: label, top: 0, left: 0 }, { input: image, top: labelHeight, left: 0 }]).png().toBuffer());
  }
  const rows = Math.ceil(tiles.length / columns);
  const tileHeight = labelHeight + imageHeight;
  const sheetWidth = gap + columns * (tileWidth + gap);
  const sheetHeight = gap + rows * (tileHeight + gap);
  const composites = tiles.map((input, index) => ({ input, left: gap + (index % columns) * (tileWidth + gap), top: gap + Math.floor(index / columns) * (tileHeight + gap) }));
  const output = path.join(outputDir, `viewport-${width}.jpg`);
  await sharp({ create: { width: sheetWidth, height: sheetHeight, channels: 3, background: "#c9cec9" } }).composite(composites).jpeg({ quality: 88 }).toFile(output);
  console.log(output);
}
