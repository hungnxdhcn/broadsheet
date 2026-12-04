import { expect, test } from "@playwright/test";
import type { Locator, Page } from "@playwright/test";
import { seedEffectsOff } from "./effects";

async function moveTo(page: Page, target: Locator) {
  await target.scrollIntoViewIfNeeded();
  const box = await target.boundingBox();
  if (!box) throw new Error("Missing pointer target bounds");
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
}

test("the stylesheet leaves the system cursor alone without a mounted cursor", async ({ page }) => {
  await seedEffectsOff(page);
  await page.goto("/");
  await expect(page.locator("html[data-bs-cursor]")).toHaveCount(0);
  await expect(page.locator('a[href="#components"]').filter({ hasText: "See the specimens" })).toHaveCSS("cursor", "pointer");
});

test("ink responds to mouse movement and press while native targets keep their cursor", async ({ page, isMobile }) => {
  test.skip(isMobile, "Ink expects a fine pointer that can hover.");
  await seedEffectsOff(page);
  await page.goto("/");
  await page.getByRole("button", { name: "Ink", exact: true }).click();
  await expect(page.locator("html")).toHaveAttribute("data-bs-cursor", "ink");
  const cursor = page.locator('[data-slot="cursor"]');
  const frame = cursor.locator('[data-slot="cursor-frame"]');
  const link = page.locator('a[href="#components"]').filter({ hasText: "See the specimens" });

  await moveTo(page, link);
  await expect(cursor).toHaveAttribute("data-state", "link");
  await expect(cursor).toHaveCSS("opacity", "1");
  await expect(frame).toHaveCSS("width", "56px");
  await expect(link).toHaveCSS("cursor", "none");

  const primary = page.getByRole("button", { name: "Primary", exact: true });
  await moveTo(page, primary);
  await page.mouse.down();
  await expect(cursor).toHaveAttribute("data-pressed", "");
  await expect(frame).toHaveCSS("width", "22px");
  await page.mouse.up();
  await expect(cursor).not.toHaveAttribute("data-pressed");

  const email = page.getByRole("textbox", { name: "Email address" });
  await moveTo(page, email);
  await expect(cursor).toHaveAttribute("data-state", "native");
  await expect(cursor).toHaveCSS("opacity", "0");
  await expect(email).toHaveCSS("cursor", "text");

  await moveTo(page, page.getByRole("heading", { name: "Buttons" }));
  await expect(cursor).toHaveAttribute("data-state", "idle");
  await expect(frame).toHaveCSS("width", "28px");
  const disabled = page.getByRole("button", { name: "Disabled", exact: true });
  await expect(disabled).toHaveAttribute("aria-disabled", "true");
  await expect(disabled).not.toHaveAttribute("disabled");
  await moveTo(page, disabled.locator("span"));
  await expect(cursor).toHaveAttribute("data-state", "native");
  await expect(cursor).toHaveCSS("opacity", "0");
  await expect(disabled.locator("span")).toHaveCSS("cursor", "not-allowed");

  await page.getByRole("button", { name: "Off", exact: true }).click();
  await expect(page.locator("html[data-bs-cursor]")).toHaveCount(0);
  await expect(cursor).toHaveCount(0);
  await expect(link).toHaveCSS("cursor", "pointer");
});

test("guides report page coordinates and keep the system cursor", async ({ page, isMobile }) => {
  test.skip(isMobile, "Guides expect a fine pointer that can hover.");
  await page.goto("/");
  await page.getByRole("button", { name: "Guides", exact: true }).click();
  await page.evaluate(() => window.scrollTo(0, 50));
  await page.mouse.move(15, 140);
  const label = page.locator('[data-slot="cursor-label"]');
  await expect(label).toHaveText("X 0015 Y 0190 PAGE");
  await expect(label).toHaveCSS("position", "absolute");
  await expect(page.locator('[data-slot="cursor-guide-x"]')).toHaveCSS("height", "1px");

  const link = page.locator('a[href="#components"]').filter({ hasText: "See the specimens" });
  await moveTo(page, link);
  await expect(label).toHaveText(/X \d{4} Y \d{4} LINK/);
  await expect(link).toHaveCSS("cursor", "pointer");
});

test("ink does not replace the pointer under reduced motion or on touch", async ({ page, isMobile }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  const active = page.locator("html[data-bs-cursor]");
  const cursor = page.locator('[data-slot="cursor"]');
  await expect(active).toHaveCount(0);
  await expect(cursor).toHaveCSS("opacity", "0");

  await page.emulateMedia({ reducedMotion: "no-preference" });
  await expect(active).toHaveCount(isMobile ? 0 : 1);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(active).toHaveCount(0);
});
