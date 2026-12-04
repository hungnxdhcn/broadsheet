import { expect, test } from "@playwright/test";
import type { Locator, Page } from "@playwright/test";

test.use({ deviceScaleFactor: 2 });

async function sampleDots(canvas: Locator) {
  return canvas.evaluate((element: HTMLCanvasElement) => {
    const context = element.getContext("2d");
    const swatches = document.createElement("canvas");
    swatches.width = 2;
    swatches.height = 1;
    const paint = swatches.getContext("2d");
    if (!context || !paint) throw new Error("Missing canvas context");

    const origin = 180;
    const size = 72;
    const pixels = context.getImageData(origin, origin, size, size).data;
    let dot = 0;
    for (let i = 3; i < pixels.length; i += 4) {
      if (pixels[i]! > pixels[dot + 3]!) dot = i - 3;
    }

    const styles = getComputedStyle(element);
    paint.fillStyle = styles.getPropertyValue("--bs-surface-default").trim();
    paint.fillRect(0, 0, 1, 1);
    paint.drawImage(element, origin + (dot / 4) % size, origin + Math.floor(dot / 4 / size), 1, 1, 0, 0, 1, 1);
    paint.fillStyle = getComputedStyle(document.body).color;
    paint.fillRect(1, 0, 1, 1);
    const colors = paint.getImageData(0, 0, 2, 1).data;
    const luminance = (offset: number) => [0.2126, 0.7152, 0.0722].reduce((sum, weight, channel) => {
      const value = colors[offset + channel]! / 255;
      return sum + weight * (value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4);
    }, 0);
    const background = luminance(0);
    const foreground = luminance(4);
    return {
      alpha: pixels[dot + 3]!,
      rgb: Array.from(pixels.slice(dot, dot + 3)),
      contrast: (Math.max(background, foreground) + 0.05) / (Math.min(background, foreground) + 0.05),
    };
  });
}

async function moveOverDots(page: Page, canvas: Locator) {
  const box = await canvas.boundingBox();
  if (!box) throw new Error("Missing canvas bounds");
  await page.mouse.move(box.x + 110, box.y + 110);
}

test("the opt-in halftone stays in the hero and reacts to a fine pointer", async ({ page, isMobile }) => {
  test.skip(isMobile, "The animated specimen requires a fine pointer.");
  await page.emulateMedia({ colorScheme: "light", reducedMotion: "no-preference" });
  await page.goto("/");
  const hero = page.getByRole("region", { name: "Print, but you can press it." });
  const canvas = hero.locator('[data-slot="halftone"] canvas');
  const toggle = page.getByRole("button", { name: "Halftone", exact: true });

  await expect(canvas).toHaveCount(0);
  await toggle.click();
  await page.evaluate(() => window.scrollTo(0, 0));
  await expect.poll(() => canvas.evaluate((element: HTMLCanvasElement) => element.width / element.clientWidth)).toBe(2);
  expect(await canvas.boundingBox()).toEqual(await hero.boundingBox());
  await expect.poll(async () => (await sampleDots(canvas)).alpha).toBeGreaterThan(0);
  const resting = await sampleDots(canvas);

  await moveOverDots(page, canvas);
  await expect.poll(async () => (await sampleDots(canvas)).alpha).toBeGreaterThan(resting.alpha);
  const light = await sampleDots(canvas);
  expect(light.contrast).toBeGreaterThanOrEqual(4.5);

  await page.getByRole("button", { name: "dark", exact: true }).click();
  await moveOverDots(page, canvas);
  await expect.poll(async () => (await sampleDots(canvas)).rgb).not.toEqual(light.rgb);
  await expect.poll(async () => (await sampleDots(canvas)).alpha).toBeGreaterThan(resting.alpha);
  expect((await sampleDots(canvas)).contrast).toBeGreaterThanOrEqual(4.5);

  await toggle.click();
  await expect(canvas).toHaveCount(0);
});

test("reduced motion keeps the dot field static without blocking theme and size updates", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "light", reducedMotion: "reduce" });
  await page.goto("/");
  await page.getByRole("button", { name: "Halftone", exact: true }).click();
  await page.evaluate(() => window.scrollTo(0, 0));
  const hero = page.getByRole("region", { name: "Print, but you can press it." });
  const canvas = hero.locator('[data-slot="halftone"] canvas');

  await expect.poll(async () => (await sampleDots(canvas)).alpha).toBeGreaterThan(0);
  const resting = await sampleDots(canvas);
  await moveOverDots(page, canvas);
  await page.evaluate(() => new Promise<void>((done) => requestAnimationFrame(() => requestAnimationFrame(() => done()))));
  expect(await sampleDots(canvas)).toEqual(resting);

  await page.getByRole("button", { name: "dark", exact: true }).click();
  await expect.poll(async () => (await sampleDots(canvas)).rgb).not.toEqual(resting.rgb);
  const width = await canvas.evaluate((element: HTMLCanvasElement) => element.width);
  await hero.evaluate((element: HTMLElement) => { element.style.width = "90%"; });
  await expect.poll(() => canvas.evaluate((element: HTMLCanvasElement) => element.width)).toBeLessThan(width);
});
