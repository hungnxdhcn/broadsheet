import type { Page } from "@playwright/test";

export async function seedEffectsOff(page: Page) {
  await page.addInitScript(() => {
    localStorage.setItem("broadsheet-effects", JSON.stringify({ cursor: "off", grid: false, halftone: false }));
  });
}

export async function openEffectsPanel(page: Page) {
  const panel = page.getByRole("complementary", { name: "Effects" });
  const toggle = panel.getByRole("button", { name: /^(Hide )?effects$/i });
  if (await toggle.getAttribute("aria-expanded") === "false") await toggle.click();
  return panel;
}
