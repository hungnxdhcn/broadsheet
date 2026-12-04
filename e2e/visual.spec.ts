import { expect, test } from "@playwright/test";
import { seedEffectsOff } from "./effects";

test.beforeEach(async ({ page }) => {
  await seedEffectsOff(page);
});

for (const scheme of ["light", "dark"] as const) {
  test(`full page, ${scheme}`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: scheme, reducedMotion: "reduce" });
    await page.goto("/");
    await page.evaluate(() => document.fonts.ready);
    await expect(page).toHaveScreenshot(`page-${scheme}.png`, { fullPage: true });
  });
}

test("dialog open, light", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "light", reducedMotion: "reduce" });
  await page.goto("/");
  await page.evaluate(() => document.fonts.ready);
  await page.getByRole("button", { name: "Open dialog" }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await expect(page).toHaveScreenshot("dialog-light.png");
});
