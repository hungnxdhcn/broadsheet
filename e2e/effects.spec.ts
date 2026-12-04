import { expect, test } from "@playwright/test";
import { openEffectsPanel } from "./effects";

test("first visit enables the effects and narrow screens start collapsed", async ({ page, isMobile }) => {
  await page.goto("/");

  const panel = page.getByRole("complementary", { name: "Effects" });
  const toggle = panel.getByRole("button", { name: isMobile ? "Effects" : "Hide effects", exact: true });
  await expect(toggle).toHaveAttribute("aria-expanded", String(!isMobile));
  await expect(page.locator("html[data-bs-cursor=ink]")).toHaveCount(isMobile ? 0 : 1);
  for (const effect of ["backdrop-grain", "backdrop-grid", "halftone"]) {
    await expect(page.locator(`[data-slot="${effect}"]`)).toBeVisible();
  }
  await openEffectsPanel(page);
  for (const label of ["Ink", "Grid", "Halftone"]) {
    await expect(panel.getByRole("button", { name: label, exact: true })).toHaveAttribute("aria-pressed", "true");
  }
});

test("keyboard opens and collapses the panel without losing focus", async ({ page, isMobile }) => {
  await page.goto("/");
  const panel = page.getByRole("complementary", { name: "Effects" });
  const toggle = panel.getByRole("button", { name: /^(Hide )?effects$/i });
  await toggle.focus();
  if (isMobile) await page.keyboard.press("Enter");
  await expect(panel.getByRole("group", { name: "Cursor" })).toBeVisible();
  await page.keyboard.press("Space");
  await expect(toggle).toHaveAttribute("aria-expanded", "false");
  await expect(toggle).toBeFocused();
  await expect(panel.getByRole("button", { name: "Ink" })).toHaveCount(0);
  await page.keyboard.press("Enter");
  await expect(toggle).toHaveAttribute("aria-expanded", "true");
  await page.keyboard.press("Tab");
  await expect(panel.getByRole("button", { name: "Off", exact: true })).toBeFocused();
});

test("the panel turns effects off and on and remembers choices across reloads", async ({ page }) => {
  await page.goto("/");
  const panel = await openEffectsPanel(page);
  const off = panel.getByRole("button", { name: "Off", exact: true });
  const grid = panel.getByRole("button", { name: "Grid", exact: true });
  const halftone = panel.getByRole("button", { name: "Halftone", exact: true });

  for (const control of [off, grid, halftone]) await control.click();
  await expect(page.locator('[data-slot="cursor"], [data-slot="backdrop-grid"], [data-slot="halftone"]')).toHaveCount(0);
  await page.reload();
  await openEffectsPanel(page);
  await expect(off).toHaveAttribute("aria-pressed", "true");
  for (const control of [grid, halftone]) await expect(control).toHaveAttribute("aria-pressed", "false");
  await expect(page.locator('[data-slot="backdrop-grain"]')).toBeVisible();
  await expect(page.locator('[data-slot="cursor"], [data-slot="backdrop-grid"], [data-slot="halftone"]')).toHaveCount(0);

  const guides = panel.getByRole("button", { name: "Guides", exact: true });
  for (const control of [guides, grid, halftone]) await control.click();
  await page.reload();
  await openEffectsPanel(page);
  for (const control of [guides, grid, halftone]) await expect(control).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator('[data-slot="backdrop-grid"]')).toBeVisible();
  await expect(page.locator('[data-slot="halftone"]')).toBeVisible();
});

test("blocked storage falls back to defaults and controls still work", async ({ page }) => {
  await page.addInitScript(() => {
    for (const method of ["getItem", "setItem"] as const) {
      Storage.prototype[method] = () => { throw new DOMException("Storage is blocked", "SecurityError"); };
    }
  });
  await page.goto("/");
  const panel = await openEffectsPanel(page);
  const grid = panel.getByRole("button", { name: "Grid", exact: true });
  await expect(grid).toHaveAttribute("aria-pressed", "true");
  await grid.click();
  await expect(page.locator('[data-slot="backdrop-grid"]')).toHaveCount(0);
  await page.reload();
  await openEffectsPanel(page);
  await expect(grid).toHaveAttribute("aria-pressed", "true");
});

test("light hero with default effects", async ({ page, isMobile }) => {
  test.skip(isMobile, "The desktop baseline covers the expanded panel and stationary wallpaper.");
  await page.emulateMedia({ colorScheme: "light", reducedMotion: "reduce" });
  await page.goto("/");
  await page.evaluate(() => document.fonts.ready);
  const canvas = page.locator('[data-slot="halftone"] canvas');
  await expect.poll(() => canvas.evaluate((el: HTMLCanvasElement) =>
    el.getContext("2d")?.getImageData(11, 11, 1, 1).data[3] ?? 0,
  )).toBeGreaterThan(0);
  await expect(page).toHaveScreenshot("hero-effects-light.png");
});
