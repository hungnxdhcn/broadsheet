import { expect, test } from "@playwright/test";

test.describe("theming", () => {
  test("explicit dark choice applies, persists across reload, and system can be restored", async ({ page }) => {
    await page.emulateMedia({ colorScheme: "light" });
    await page.goto("/");
    const bg = () => page.evaluate(() => getComputedStyle(document.documentElement).backgroundColor);
    const lightBg = await bg();

    await page.getByRole("button", { name: "dark", exact: true }).click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
    const darkBg = await bg();
    expect(darkBg).not.toBe(lightBg);

    await page.reload();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
    expect(await bg()).toBe(darkBg);

    await page.getByRole("button", { name: "system", exact: true }).click();
    await expect(page.locator("html")).not.toHaveAttribute("data-theme", /.*/);
    expect(await bg()).toBe(lightBg);
  });

  test("follows the OS preference when no choice is stored", async ({ page }) => {
    await page.emulateMedia({ colorScheme: "dark" });
    await page.goto("/");
    const scheme = await page.evaluate(() => getComputedStyle(document.documentElement).colorScheme);
    expect(scheme).toBe("dark");
  });

  test("a dark subtree inside a light page re-resolves colours AND hard shadows", async ({ page }) => {
    await page.emulateMedia({ colorScheme: "light" });
    await page.goto("/");
    const result = await page.evaluate(() => {
      const host = document.createElement("div");
      host.dataset["theme"] = "dark";
      host.innerHTML = '<div id="probe" class="x"></div>';
      document.body.append(host);
      const probe = host.querySelector<HTMLElement>("#probe");
      if (probe === null) throw new Error("probe missing");
      probe.style.boxShadow = "var(--bs-shadow-hard)";
      probe.style.background = "var(--bs-surface-default)";
      const cs = getComputedStyle(probe);
      const rootLine = getComputedStyle(document.documentElement).getPropertyValue("--bs-line-default").trim();
      return { shadow: cs.boxShadow, background: cs.backgroundColor, rootLine };
    });
    // The page is light, so its line colour is near-black. A dark subtree must paint a LIGHT shadow.
    expect(result.shadow).not.toContain("rgb(0, 0, 0)");
    const shadowChannels = (/rgb\((\d+), (\d+), (\d+)\)/.exec(result.shadow) ?? []).slice(1).map(Number);
    expect(Math.min(...shadowChannels)).toBeGreaterThan(200);
    const bgChannels = (/rgb\((\d+), (\d+), (\d+)\)/.exec(result.background) ?? []).slice(1).map(Number);
    expect(Math.max(...bgChannels)).toBeLessThan(60);
  });
});

test.describe("motion", () => {
  test("reveal animation is never attached when the user prefers reduced motion", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/");
    const names = await page.locator(".reveal").evaluateAll((els) => els.map((e) => getComputedStyle(e).animationName));
    expect(names.length).toBeGreaterThan(0);
    expect(names.every((n) => n === "none")).toBe(true);
    const opacities = await page.locator(".reveal").evaluateAll((els) => els.map((e) => getComputedStyle(e).opacity));
    expect(opacities.every((o) => o === "1")).toBe(true);
  });

  test("content is visible without JavaScript-driven animation", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Buttons" })).toBeVisible();
    const opacities = await page.locator(".reveal").evaluateAll((els) => els.map((e) => getComputedStyle(e).opacity));
    expect(opacities.length).toBeGreaterThan(0);
    expect(opacities.every((opacity) => opacity === "1")).toBe(true);
  });
});
