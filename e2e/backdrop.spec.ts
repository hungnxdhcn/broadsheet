import { expect, test } from "@playwright/test";
import { openEffectsPanel, seedEffectsOff } from "./effects";

test("grain follows the theme and the grid is opt-in", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "dark", reducedMotion: "reduce" });
  await seedEffectsOff(page);
  await page.goto("/");

  const grain = page.locator('[data-slot="backdrop-grain"]');
  const grid = page.locator('[data-slot="backdrop-grid"]');
  const toggle = page.getByRole("button", { name: "Grid", exact: true });

  await expect(grain).toHaveCSS("mix-blend-mode", "screen");
  await expect(grain).toHaveCSS("filter", "invert(1)");
  await page.getByRole("button", { name: "light", exact: true }).click();
  await expect(grain).toHaveCSS("mix-blend-mode", "multiply");
  await expect(grain).toHaveCSS("filter", "none");
  await page.getByRole("button", { name: "dark", exact: true }).click();
  await expect(grain).toHaveCSS("filter", "invert(1)");

  await expect(grid).toHaveCount(0);
  await openEffectsPanel(page);
  await toggle.click();
  await expect(toggle).toHaveAttribute("aria-pressed", "true");
  await expect(grid.locator("svg")).toHaveCSS("animation-name", "none");
  await expect(grid).toHaveCSS("pointer-events", "none");
  await expect(grid.locator("span").first()).toHaveCSS("border-top-width", "1px");
  await expect(grid.locator("span").first()).toHaveCSS("border-right-width", "0px");
  await page.emulateMedia({ reducedMotion: "no-preference" });
  if (await page.evaluate(() => CSS.supports("animation-timeline: scroll(root)"))) {
    await expect(grid.locator("svg")).toHaveCSS("animation-timeline", "scroll(root)");
  }
  await toggle.click();
  await expect(grid).toHaveCount(0);
});

test("light print grid at the top of the page", async ({ page, isMobile }) => {
  test.skip(isMobile, "The desktop baseline covers the print grid and its crop marks.");
  await page.emulateMedia({ colorScheme: "light", reducedMotion: "reduce" });
  await seedEffectsOff(page);
  await page.goto("/");
  await page.getByRole("button", { name: "Grid", exact: true }).click();
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.evaluate(() => document.fonts.ready);
  await expect(page).toHaveScreenshot("grid-light.png");
});
