import type { CursorVariant } from "@broadsheet/react";

export type Effects = {
  cursor: CursorVariant | "off";
  grid: boolean;
  halftone: boolean;
};

const KEY = "broadsheet-effects";
const defaults: Effects = { cursor: "ink", grid: true, halftone: true };

export function readEffects(): Effects {
  try {
    const stored = localStorage.getItem(KEY);
    const value: unknown = stored === null ? null : JSON.parse(stored);
    if (typeof value !== "object" || value === null || Array.isArray(value)) return defaults;

    return {
      cursor: "cursor" in value && (value.cursor === "off" || value.cursor === "ink" || value.cursor === "guides")
        ? value.cursor : defaults.cursor,
      grid: "grid" in value && typeof value.grid === "boolean" ? value.grid : defaults.grid,
      halftone: "halftone" in value && typeof value.halftone === "boolean" ? value.halftone : defaults.halftone,
    };
  } catch {
    return defaults;
  }
}

export function writeEffects(effects: Effects): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(effects));
  } catch {
    return;
  }
}
