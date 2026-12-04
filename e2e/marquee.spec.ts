import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

test("the ticker runs, then pauses and plays on request", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("/");
  const ticker = page.getByRole("region", { name: "Broadsheet ticker" });
  const track = ticker.locator('[data-slot="marquee-track"]');
  const pause = ticker.getByRole("button", { name: "Pause ticker" });
  await expect(track).toHaveCSS("animation-name", "bs-marquee-scroll");
  await expect(track).toHaveCSS("animation-duration", "40s");
  await expect(track).toHaveCSS("animation-play-state", "running");

  await pause.click();
  const play = ticker.getByRole("button", { name: "Play ticker" });
  await expect(play).toHaveAttribute("aria-pressed", "true");
  await expect(ticker).toHaveAttribute("data-paused", "");
  await page.mouse.move(1, 1);
  await expect(track).toHaveCSS("animation-play-state", "paused");

  await play.press("Enter");
  await expect(pause).toHaveAttribute("aria-pressed", "false");
  await expect(ticker).not.toHaveAttribute("data-paused");
  await expect(track).toHaveCSS("animation-play-state", "running");
});

test("hover pauses the ticker while the pointer is over it", async ({ page, isMobile }) => {
  test.skip(isMobile, "Hover requires a mouse.");
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("/");
  const ticker = page.getByRole("region", { name: "Broadsheet ticker" });
  const track = ticker.locator('[data-slot="marquee-track"]');
  await expect(track).toHaveCSS("animation-play-state", "running");
  await ticker.hover();
  await expect(track).toHaveCSS("animation-play-state", "paused");
  await page.mouse.move(1, 1);
  await expect(track).toHaveCSS("animation-play-state", "running");
});

test("only the original ticker group is accessible and its keyboard focus pauses motion", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("/");
  const ticker = page.getByRole("region", { name: "Broadsheet ticker" });
  const track = ticker.locator('[data-slot="marquee-track"]');
  const duplicate = ticker.locator('[data-slot="marquee-copy"]');
  const originalLink = ticker.getByRole("link", { name: "Tokens on top" });
  await expect(duplicate).toBeVisible();
  await expect(duplicate).toHaveAttribute("inert", "");
  await expect(duplicate).toHaveAttribute("aria-hidden", "true");
  expect((await ticker.ariaSnapshot()).match(/Tokens on top/gi)).toHaveLength(1);

  await originalLink.focus();
  await expect(originalLink).toBeFocused();
  await expect(track).toHaveCSS("animation-play-state", "paused");
  await expect(originalLink).toBeInViewport();
  await duplicate.locator("a").evaluate((link) => link.focus());
  await expect(originalLink).toBeFocused();

  const pause = ticker.getByRole("button", { name: "Pause ticker" });
  await page.keyboard.press("Tab");
  await expect(pause).toBeFocused();
  await expect(track).toHaveCSS("animation-play-state", "running");

  const results = await new AxeBuilder({ page }).include('[data-slot="marquee"]')
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"]).analyze();
  expect(results.violations).toEqual([]);
});

test("reduced motion gives readers one static set of ticker items", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  const ticker = page.getByRole("region", { name: "Broadsheet ticker" });
  await expect(ticker.locator('[data-slot="marquee-track"]')).toHaveCSS("animation-name", "none");
  await expect(ticker.locator('[data-slot="marquee-copy"]')).toBeHidden();
  await expect(ticker.getByRole("button", { name: "Pause ticker" })).toHaveCount(0);
  await expect(ticker.getByRole("link", { name: "Tokens on top" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Print, but you can press it." })).toHaveCSS("text-wrap-style", "balance");
});
