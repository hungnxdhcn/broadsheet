import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { TokenError, buildThemeCss, buildTokensCss, cssVarName, flatten, resolveLiteral, validate } from "../src/build-css.ts";
import type { Mode, Token, TokenDocument } from "../src/build-css.ts";

const here = dirname(fileURLToPath(import.meta.url));
const doc = JSON.parse(readFileSync(resolve(here, "../src/tokens.json"), "utf8")) as TokenDocument;
const tokens = flatten(doc);

/** OKLCH -> linear sRGB (Björn Ottosson's OKLab matrices), clamped to the sRGB gamut. */
function oklchToLinearSrgb([l, c, h]: readonly number[]): [number, number, number] {
  const hr = ((h ?? 0) * Math.PI) / 180;
  const a = (c ?? 0) * Math.cos(hr);
  const b = (c ?? 0) * Math.sin(hr);
  const L = l ?? 0;
  const l_ = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m_ = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s_ = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  const clamp = (x: number): number => Math.min(1, Math.max(0, x));
  return [
    clamp(4.0767416621 * l_ - 3.3077115913 * m_ + 0.2309699292 * s_),
    clamp(-1.2684380046 * l_ + 2.6097574011 * m_ - 0.3413193965 * s_),
    clamp(-0.0041960863 * l_ - 0.7034186147 * m_ + 1.707614701 * s_),
  ];
}

const luminance = (rgb: readonly [number, number, number]): number => 0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2];

function colorOf(path: string, mode: Mode): number {
  const v = resolveLiteral(tokens, path, mode) as { components: number[] };
  return luminance(oklchToLinearSrgb(v.components));
}

function contrast(fg: string, bg: string, mode: Mode): number {
  const a = colorOf(fg, mode);
  const b = colorOf(bg, mode);
  const [hi, lo] = a > b ? [a, b] : [b, a];
  return (hi + 0.05) / (lo + 0.05);
}

describe("token integrity", () => {
  it("validates the shipped document", () => {
    expect(() => validate(tokens)).not.toThrow();
  });

  it("every Tailwind-mapped token has a unique name that avoids the `text` colour namespace", () => {
    const names = tokens.map((t) => t.ext.tailwind).filter((n): n is string => n !== undefined);
    expect(new Set(names).size).toBe(names.length);
    expect(names.filter((n) => n.startsWith("color-text"))).toEqual([]);
  });

  it("components can never reach primitives: no Tailwind mapping for primitive tokens", () => {
    const leaked = tokens.filter((t) => t.path.startsWith("primitive.") && t.ext.tailwind !== undefined);
    expect(leaked.map((t) => t.path)).toEqual([]);
  });

  it("rejects an alias to a missing token", () => {
    const bad: Token[] = [
      { path: "semantic.a", type: "color", value: "{primitive.nope}", description: undefined, ext: {} },
    ];
    expect(() => validate(bad)).toThrow(TokenError);
    expect(() => validate(bad)).toThrow(/does not exist/);
  });

  it("rejects circular aliases", () => {
    const bad: Token[] = [
      { path: "semantic.a", type: "color", value: "{semantic.b}", description: undefined, ext: {} },
      { path: "semantic.b", type: "color", value: "{semantic.a}", description: undefined, ext: {} },
    ];
    expect(() => validate(bad)).toThrow(/circular alias/);
  });

  it("rejects an alias whose type differs from its target", () => {
    const bad: Token[] = [
      { path: "primitive.d", type: "dimension", value: { value: 1, unit: "px" }, description: undefined, ext: {} },
      { path: "semantic.c", type: "color", value: "{primitive.d}", description: undefined, ext: {} },
    ];
    expect(() => validate(bad)).toThrow(/aliases \{primitive\.d\} of type dimension/);
  });

  it("rejects a token with no $type anywhere in its ancestry", () => {
    expect(() => flatten({ group: { orphan: { $value: 1 } } })).toThrow(/no \$type/);
  });
});

describe("generated CSS", () => {
  const css = buildTokensCss(tokens);

  it("emits aliases as var() references, never copied literals", () => {
    expect(css).toContain("--bs-surface-default: var(--bs-color-paper-100);");
    expect(css).toContain("--bs-shadow-hard: 4px 4px 0px 0px var(--bs-line-default);");
  });

  it("emits dark mode for an explicit attribute and for the OS preference", () => {
    expect(css).toContain('[data-theme="dark"] {');
    expect(css).toContain('@media (prefers-color-scheme: dark) {\n  :root:not([data-theme="light"])');
  });

  it("re-declares shadows in the dark scope so subtree theming works", () => {
    const darkBlock = css.slice(css.indexOf('[data-theme="dark"] {'), css.indexOf("@media"));
    expect(darkBlock).toContain("--bs-shadow-hard:");
    expect(darkBlock).toContain("--bs-surface-default: var(--bs-color-night-900);");
  });

  it("keeps fluid type as clamp()", () => {
    expect(css).toMatch(/--bs-text-display: clamp\(/);
  });

  it("maps semantic tokens to Tailwind utilities with @theme inline", () => {
    const theme = buildThemeCss(tokens);
    expect(theme).toContain("@theme inline {");
    expect(theme).toContain("--color-surface: var(--bs-surface-default);");
    expect(theme).not.toContain("--bs-color-paper");
  });

  it("derives CSS variable names from paths", () => {
    expect(cssVarName("semantic.content.muted")).toBe("--bs-content-muted");
    expect(cssVarName("primitive.color.ink.900")).toBe("--bs-color-ink-900");
  });
});

describe.each<Mode>(["light", "dark"])("WCAG 2.2 contrast in %s mode", (mode) => {
  const textPairs: Array<[string, string, number]> = [
    ["semantic.content.default", "semantic.surface.default", 7],
    ["semantic.content.default", "semantic.surface.raised", 7],
    ["semantic.content.muted", "semantic.surface.default", 4.5],
    ["semantic.content.muted", "semantic.surface.raised", 4.5],
    ["semantic.content.accent", "semantic.surface.default", 4.5],
    ["semantic.content.accent", "semantic.surface.raised", 4.5],
    ["semantic.content.danger", "semantic.surface.default", 4.5],
    ["semantic.content.inverse", "semantic.surface.inverse", 7],
    ["semantic.action.primary-content", "semantic.action.primary", 4.5],
    ["semantic.action.primary-content", "semantic.action.primary-hover", 4.5],
  ];
  const uiPairs: Array<[string, string, number]> = [
    ["semantic.focus.ring", "semantic.surface.default", 3],
    ["semantic.focus.ring", "semantic.surface.raised", 3],
    ["semantic.line.default", "semantic.surface.default", 3],
  ];

  it.each(textPairs)("text %s on %s is at least %d:1", (fg, bg, min) => {
    expect(contrast(fg, bg, mode)).toBeGreaterThanOrEqual(min);
  });

  it.each(uiPairs)("UI %s against %s is at least %d:1", (fg, bg, min) => {
    expect(contrast(fg, bg, mode)).toBeGreaterThanOrEqual(min);
  });
});
