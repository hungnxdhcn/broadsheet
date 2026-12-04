import { expect, test } from "@playwright/test";
import type { Locator, Page } from "@playwright/test";
import { openEffectsPanel, seedEffectsOff } from "./effects";

test.use({ deviceScaleFactor: 2 });

function dotPixel(canvas: Locator, x: number, y: number) {
  return canvas.evaluate((element: HTMLCanvasElement, { x, y }) => {
    const pixel = element.getContext("2d")?.getImageData(Math.round(x * 2), Math.round(y * 2), 1, 1);
    if (!pixel) throw new Error("Missing canvas context");
    return Array.from(pixel.data);
  }, { x, y });
}

test("the opt-in halftone layer covers the viewport when enabled in the docs", async ({ page }) => {
  await seedEffectsOff(page);
  await page.goto("/");
  const layer = page.locator('[data-slot="halftone"]');
  const canvas = layer.locator("canvas");
  const toggle = page.getByRole("button", { name: "Halftone", exact: true });

  await expect(layer).toHaveCount(0);
  await openEffectsPanel(page);
  await toggle.click();
  await expect(layer).toHaveCSS("position", "fixed");
  await expect(layer).toHaveCSS("pointer-events", "none");

  const viewport = page.viewportSize();
  if (!viewport) throw new Error("Missing viewport");
  expect(await canvas.boundingBox()).toEqual({ x: 0, y: 0, ...viewport });
  await page.evaluate(() => window.scrollTo(0, 600));
  expect(await canvas.boundingBox()).toEqual({ x: 0, y: 0, ...viewport });
  await expect.poll(() => canvas.evaluate((element: HTMLCanvasElement) => element.width / element.clientWidth)).toBe(2);

  await toggle.click();
  await expect(layer).toHaveCount(0);
});

test("reduced motion keeps the dot field static without blocking theme and size updates", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "light", reducedMotion: "reduce" });
  await page.goto("/");
  const canvas = page.locator('[data-slot="halftone"] canvas');
  const pixel = () => dotPixel(canvas, 121, 121);

  await expect.poll(async () => (await pixel())[3]).toBeGreaterThan(0);
  const resting = await pixel();
  await page.mouse.move(121, 121);
  await page.evaluate(() => new Promise<void>((done) => requestAnimationFrame(() => requestAnimationFrame(() => done()))));
  expect(await pixel()).toEqual(resting);

  await page.getByRole("button", { name: "dark", exact: true }).click();
  await expect.poll(pixel).not.toEqual(resting);
  const viewport = page.viewportSize();
  if (!viewport) throw new Error("Missing viewport");
  await page.setViewportSize({ width: viewport.width - 30, height: viewport.height });
  await expect.poll(() => canvas.evaluate((element: HTMLCanvasElement) => element.width)).toBe(2 * (viewport.width - 30));
});

async function strongestDotContrast(
  page: Page, canvas: Locator, { x, y, color }: { x: number; y: number; color: string }, hide: string,
) {
  const before = (await dotPixel(canvas, x, y))[3] ?? 0;
  await page.mouse.move(x, y);
  await expect.poll(async () => (await dotPixel(canvas, x, y))[3]).toBeGreaterThan(before);
  const png = await page.screenshot({
    scale: "device",
    style: `${hide}, [data-slot="cursor"] { visibility: hidden }`,
  });
  const { foreground, backgrounds } = await page.evaluate(async ({ image, x, y, color }) => {
    const blob = await (await fetch(`data:image/png;base64,${image}`)).blob();
    const screenshot = await createImageBitmap(blob);
    const scale = screenshot.width / window.innerWidth;
    const radius = Math.round(2 * scale);
    const size = 2 * radius + 1;
    const swatches = document.createElement("canvas");
    swatches.width = size + 1;
    swatches.height = size;
    const ctx = swatches.getContext("2d");
    if (!ctx) throw new Error("Missing canvas context");
    ctx.drawImage(screenshot, Math.round(x * scale) - radius, Math.round(y * scale) - radius, size, size, 0, 0, size, size);
    ctx.fillStyle = color;
    ctx.fillRect(size, 0, 1, 1);
    const foreground = Array.from(ctx.getImageData(size, 0, 1, 1).data).slice(0, 3);
    const pixels = ctx.getImageData(0, 0, size, size).data;
    const backgrounds = Array.from({ length: size * size }, (_, i) => Array.from(pixels.slice(4 * i, 4 * i + 3)));
    screenshot.close();
    return { foreground, backgrounds };
  }, { image: png.toString("base64"), x, y, color });

  const luminance = (rgb: number[]) => [0.2126, 0.7152, 0.0722].reduce((sum, weight, channel) => {
    const value = rgb[channel]! / 255;
    return sum + weight * (value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4);
  }, 0);
  const ink = luminance(foreground);
  return Math.min(...backgrounds.map((rgb) => {
    const paper = luminance(rgb);
    return (Math.max(ink, paper) + 0.05) / (Math.min(ink, paper) + 0.05);
  }));
}

async function dotOnText(text: Locator) {
  await text.scrollIntoViewIfNeeded();
  return text.evaluate((element) => {
    const range = document.createRange();
    range.selectNodeContents(element);
    const firstLine = () => {
      const line = range.getClientRects()[0];
      if (!line) throw new Error("Missing text bounds");
      return line;
    };
    const nearestDot = (point: number, origin: number) => origin + Math.round((point - origin) / 22) * 22;
    const dotY = (line: DOMRect) => nearestDot(line.top + line.height / 2, (window.scrollY * 0.12) % 22 - 11);
    let line = firstLine();
    if (dotY(line) < line.top || dotY(line) > line.bottom) {
      window.scrollBy(0, Math.round((line.top + line.height / 2 - dotY(line)) / 1.12));
      line = firstLine();
    }
    const x = nearestDot(line.left + line.width / 2, 11);
    const y = dotY(line);
    if (x < line.left || x > line.right || y < line.top || y > line.bottom) {
      throw new Error("The strongest dot does not overlap the text line");
    }
    return { x, y, color: getComputedStyle(element).color };
  });
}

for (const colorScheme of ["light", "dark"] as const) {
  test(`text over the strongest halftone dot keeps AA contrast in ${colorScheme}`, async ({ page, isMobile }) => {
    test.skip(isMobile, "The strongest dots require a fine pointer.");
    await page.emulateMedia({ colorScheme, reducedMotion: "no-preference" });
    await page.goto("/");
    await page.evaluate(() => document.fonts.ready);
    const canvas = page.locator('[data-slot="halftone"] canvas');
    await expect.poll(async () => (await dotPixel(canvas, 11, 11))[3]).toBeGreaterThan(0);

    const samples = {
      body: page.locator(".doc-hero .doc-lead"),
      heading: page.getByRole("heading", { name: "Print, but you can press it." }),
      muted: page.getByText("We send one letter a month. Nothing else."),
    };
    for (const [label, text] of Object.entries(samples)) {
      await page.mouse.move(1, 1);
      await text.evaluate((element) => element.setAttribute("data-contrast-sample", ""));
      const dot = await dotOnText(text);
      const ratio = await strongestDotContrast(page, canvas, dot, "[data-contrast-sample]");
      await text.evaluate((element) => element.removeAttribute("data-contrast-sample"));
      console.log(`${colorScheme} ${label}: ${ratio.toFixed(2)}:1`);
      expect.soft(ratio, `${colorScheme} ${label}`).toBeGreaterThanOrEqual(4.5);
    }

    await page.evaluate(() => window.scrollTo(0, 0));
    const color = await samples.muted.evaluate((element) => getComputedStyle(element).color);
    const ratio = await strongestDotContrast(page, canvas, { x: 385, y: 451, color }, ".doc-page, .doc-effects");
    console.log(`${colorScheme} muted over a grid rule: ${ratio.toFixed(2)}:1`);
    expect(ratio).toBeGreaterThanOrEqual(4.5);
  });
}
