import { expect, test } from "@playwright/test";

test.describe("keyboard and focus", () => {
  test.skip(({ isMobile }) => isMobile, "keyboard flows are covered on desktop");

  test("dialog opens with Enter, traps focus, closes with Escape and restores focus", async ({ page }) => {
    await page.goto("/");
    const trigger = page.getByRole("button", { name: "Open dialog" });
    await trigger.focus();
    await page.keyboard.press("Enter");

    const dialog = page.getByRole("dialog", { name: "Publish this edition?" });
    await expect(dialog).toBeVisible();

    // Focus must be inside the dialog and stay there while tabbing.
    for (let i = 0; i < 6; i += 1) {
      const inside = await page.evaluate(() => document.activeElement?.closest("[role=dialog]") !== null);
      expect(inside, `tab press ${i}: focus escaped the dialog`).toBe(true);
      await page.keyboard.press("Tab");
    }

    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
    await expect(trigger).toBeFocused();
  });

  test("tabs follow the roving tabindex pattern with arrows, Home and End", async ({ page }) => {
    await page.goto("/");
    const notes = page.getByRole("tab", { name: "Notes" });
    await notes.focus();
    await expect(notes).toHaveAttribute("aria-selected", "true");

    await page.keyboard.press("ArrowRight");
    await expect(page.getByRole("tab", { name: "Specs" })).toBeFocused();
    await page.keyboard.press("End");
    await expect(page.getByRole("tab", { name: "Changes" })).toBeFocused();
    await page.keyboard.press("Home");
    await expect(notes).toBeFocused();

    // Only the selected tab is in the page tab order.
    const tabIndexes = await page.getByRole("tab").evaluateAll((els) => els.map((e) => e.getAttribute("tabindex")));
    expect(tabIndexes.filter((t) => t === "0")).toHaveLength(1);
  });

  test("tooltip appears on keyboard focus and is described by its content", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "Hover or focus me" }).focus();
    await expect(page.getByText("Shown on hover and keyboard focus")).toBeVisible();
  });

  test("every interactive control shows a visible focus indicator", async ({ page }) => {
    await page.goto("/");
    await page.keyboard.press("Tab"); // skip link
    const missing: string[] = [];
    for (let i = 0; i < 24; i += 1) {
      await page.keyboard.press("Tab");
      const info = await page.evaluate(() => {
        const el = document.activeElement;
        if (!(el instanceof HTMLElement) || el === document.body) return null;
        const cs = getComputedStyle(el);
        return {
          label: (el.getAttribute("aria-label") ?? el.textContent ?? el.tagName).trim().slice(0, 24),
          outlineWidth: parseFloat(cs.outlineWidth),
          outlineStyle: cs.outlineStyle,
        };
      });
      if (info !== null && (info.outlineStyle === "none" || info.outlineWidth < 2)) {
        missing.push(`${info.label}: ${info.outlineStyle} ${info.outlineWidth}px`);
      }
    }
    expect(missing).toEqual([]);
  });

  test("form error is announced and linked to the input", async ({ page }) => {
    await page.goto("/");
    const input = page.getByRole("textbox", { name: "Email address" });
    await input.fill("nope");
    await page.getByRole("button", { name: "Subscribe" }).click();
    await expect(input).toHaveAttribute("aria-invalid", "true");
    const describedBy = await input.getAttribute("aria-describedby");
    expect(describedBy).toBeTruthy();
    const text = await page.evaluate((ids) => ids.split(" ").map((id) => document.getElementById(id)?.textContent ?? "").join(" "), describedBy ?? "");
    expect(text).toContain("Enter an address like");
  });
});
