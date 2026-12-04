import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";
import { openEffectsPanel, seedEffectsOff } from "./effects";

const TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"];

async function scan(page: Page, disableRules: string[] = []): Promise<string[]> {
  const results = await new AxeBuilder({ page }).withTags(TAGS).disableRules(disableRules).analyze();
  return results.violations.map((v) => `${v.id} (${v.impact ?? "n/a"}): ${v.nodes.map((n) => n.target.join(" ")).join(" | ")}`);
}

for (const scheme of ["light", "dark"] as const) {
  test.describe(`axe, ${scheme} scheme`, () => {
    test.use({ colorScheme: scheme });

    test("page has no violations", async ({ page }) => {
      await seedEffectsOff(page);
      await page.goto("/");
      await page.evaluate(() => document.fonts.ready);
      expect(await scan(page)).toEqual([]);
    });

    test("page with the cursor, grid and halftone enabled has no violations", async ({ page, isMobile }) => {
      await page.goto("/");
      await openEffectsPanel(page);
      await expect(page.locator("html[data-bs-cursor=ink]")).toHaveCount(isMobile ? 0 : 1);
      await expect(page.locator('[data-slot="backdrop-grid"]')).toBeVisible();
      await expect(page.locator('[data-slot="halftone"] canvas')).toBeVisible();
      await page.evaluate(() => document.fonts.ready);
      expect(await scan(page)).toEqual([]);
    });

    test("page with an open dialog has no violations", async ({ page }) => {
      await seedEffectsOff(page);
      await page.goto("/");
      await page.getByRole("button", { name: "Open dialog" }).click();
      const dialog = page.getByRole("dialog");
      await expect(dialog).toBeVisible();
      await expect(dialog).toHaveCSS("opacity", "1");
      expect(await scan(page)).toEqual([]);
    });

    // An open select is portaled and keeps Base UI's visually hidden focus guards (aria-hidden, tabindex 0).
    // Those guards are focus sentinels, not reachable content, and the listbox sits outside any landmark.
    // Both rules are skipped only for this state. Everything else still runs, and the closed page is scanned in full.
    test("page with an open select has no violations beyond Base UI's portal sentinels", async ({ page }) => {
      await seedEffectsOff(page);
      await page.goto("/");
      await page.getByRole("combobox", { name: "Edition" }).click();
      await expect(page.getByRole("listbox")).toBeVisible();
      expect(await scan(page, ["aria-hidden-focus", "region"])).toEqual([]);
    });

    test("form in its error state has no violations", async ({ page }) => {
      await seedEffectsOff(page);
      await page.goto("/");
      await page.getByRole("textbox", { name: "Email address" }).fill("not-an-email");
      await page.getByRole("button", { name: "Subscribe" }).click();
      await expect(page.getByText("Enter an address like")).toBeVisible();
      expect(await scan(page)).toEqual([]);
    });
  });
}
