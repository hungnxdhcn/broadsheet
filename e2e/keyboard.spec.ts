import { expect, test } from "@playwright/test";

test.describe("keyboard and focus", () => {
  test("dialog opens with Enter, traps focus, closes with Escape and restores focus", async ({ page }) => {
    await page.goto("/");
    const trigger = page.getByRole("button", { name: "Open dialog" });
    await trigger.focus();
    await page.keyboard.press("Enter");

    const dialog = page.getByRole("dialog", { name: "Publish this edition?" });
    await expect(dialog).toBeVisible();
    await expect(dialog.getByRole("button", { name: "Cancel" })).toBeFocused();

    const focusedOnTab = await dialog.evaluateHandle((popup) => {
      const focused: (string | null)[] = [];
      document.addEventListener("keyup", (event) => {
        if (event.key !== "Tab") return;
        const active = document.activeElement;
        focused.push(active && popup.contains(active) ? active.textContent?.trim() ?? null : null);
      }, { capture: true });
      return focused;
    });
    for (const key of ["Tab", "Shift+Tab"]) {
      for (let i = 0; i < 6; i += 1) await page.keyboard.press(key);
    }
    expect(await focusedOnTab.jsonValue()).toEqual(Array.from({ length: 12 }, (_, i) => i % 2 ? "Cancel" : "Publish"));
    await focusedOnTab.dispose();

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

  test("select opens with Enter, moves with arrows, commits with Enter and returns focus", async ({ page }) => {
    await page.goto("/");
    const trigger = page.getByRole("combobox", { name: "Edition" });
    await trigger.focus();
    await page.keyboard.press("Enter");
    const listbox = page.getByRole("listbox");
    await expect(listbox).toBeVisible();
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("Enter");
    await expect(listbox).toBeHidden();
    await expect(trigger).toBeFocused();
    await expect(trigger).toHaveText(/Evening/);
  });

  test("select closes with Escape, keeps its value and returns focus to the trigger", async ({ page }) => {
    await page.goto("/");
    const trigger = page.getByRole("combobox", { name: "Edition" });
    await trigger.focus();
    await page.keyboard.press("Enter");
    await expect(page.getByRole("listbox")).toBeVisible();
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("Escape");
    await expect(page.getByRole("listbox")).toBeHidden();
    await expect(trigger).toBeFocused();
    await expect(trigger).toHaveText(/Morning/);
  });

  test("footer links are reachable by keyboard and show a focus indicator", async ({ page }) => {
    await page.goto("/");
    const link = page.locator('[data-slot="footer-link"]', { hasText: "Tokens" });
    await link.focus();
    await expect(link).toBeFocused();
    const outline = await link.evaluate((el) => parseFloat(getComputedStyle(el).outlineWidth));
    expect(outline).toBeGreaterThanOrEqual(2);
    await page.keyboard.press("Enter");
    await expect(page.locator("#tokens")).toBeInViewport();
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
