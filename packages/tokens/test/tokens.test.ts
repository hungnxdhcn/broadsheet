import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { buildThemeCss, buildTokensCss, buildTwMergeGroups, resolveLiteral } from "../src/build-css.ts";
import { TokenError, parseTokens } from "../src/schema.ts";
import type { Mode } from "../src/schema.ts";

const here = dirname(fileURLToPath(import.meta.url));
const doc: unknown = JSON.parse(readFileSync(resolve(here, "../src/tokens.json"), "utf8"));
const tokens = parseTokens(doc);

const dtcg = (type: string, value: unknown) => ({ $type: type, $value: value });
const broadsheet = (options: Record<string, unknown>) => ({ $extensions: { broadsheet: options } });

/** OKLCH -> linear sRGB (Björn Ottosson's OKLab matrices), clamped to the sRGB gamut. */
function oklchToLinearSrgb([l, c, h]: readonly [number, number, number]): [number, number, number] {
  const hr = (h * Math.PI) / 180;
  const a = c * Math.cos(hr);
  const b = c * Math.sin(hr);
  const l_ = (l + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m_ = (l - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s_ = (l - 0.0894841775 * a - 1.291485548 * b) ** 3;
  const clamp = (x: number): number => Math.min(1, Math.max(0, x));
  return [
    clamp(4.0767416621 * l_ - 3.3077115913 * m_ + 0.2309699292 * s_),
    clamp(-1.2684380046 * l_ + 2.6097574011 * m_ - 0.3413193965 * s_),
    clamp(-0.0041960863 * l_ - 0.7034186147 * m_ + 1.707614701 * s_),
  ];
}

const luminance = (rgb: readonly [number, number, number]): number => 0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2];

function colorOf(path: string, mode: Mode): number {
  const color = resolveLiteral(tokens, path, mode);
  if (typeof color !== "object" || !("colorSpace" in color) || color.colorSpace !== "oklch") {
    throw new Error(`Expected an OKLCH color for ${path}`);
  }
  return luminance(oklchToLinearSrgb(color.components));
}

function contrast(fg: string, bg: string, mode: Mode): number {
  const a = colorOf(fg, mode);
  const b = colorOf(bg, mode);
  const [hi, lo] = a > b ? [a, b] : [b, a];
  return (hi + 0.05) / (lo + 0.05);
}

describe("DTCG boundary", () => {
  it("inherits a group's type and records CSS variable names", () => {
    const records = parseTokens({ semantic: { $type: "number", n: { $value: 1 } } });
    expect(records).toMatchObject([{ path: "semantic.n", cssVar: "--bs-n", type: "number", value: 1 }]);
  });

  it.each([
    { type: "color", value: { colorSpace: "oklch", components: [0.5, 0.1] }, error: /three finite components/ },
    { type: "color", value: { colorSpace: "srgb", components: [0, "0", 0] }, error: /three finite components/ },
    { type: "color", value: { colorSpace: "srgb", components: [0, 0, 0], alpha: -0.5 }, error: /color alpha/ },
    { type: "dimension", value: { value: 1, unit: "miles" }, error: /dimension with unit/ },
    { type: "duration", value: { value: 1, unit: "px" }, error: /duration with unit/ },
    { type: "cubicBezier", value: [0, 1, 0], error: /four finite numbers/ },
    { type: "cubicBezier", value: [0, 1, 1.1, 1], error: /x coordinates/ },
    { type: "fontFamily", value: [], error: /font family/ },
    { type: "fontWeight", value: 0, error: /fontWeight from 1 to 1000/ },
    { type: "number", value: Infinity, error: /finite number/ },
    { type: "shadow", value: [], error: /at least one shadow layer/ },
  ])("rejects malformed $type literals ($error)", ({ type, value, error }) => {
    expect(() => parseTokens({ semantic: { invalid: dtcg(type, value) } })).toThrow(error);
  });

  it("rejects missing and unsupported types", () => {
    expect(() => parseTokens({ group: { orphan: { $value: 1 } } })).toThrow(/no \$type/);
    expect(() => parseTokens({ group: { $type: "typo", invalid: { $value: 1 } } })).toThrow(/unsupported \$type "typo"/);
  });

  it("rejects invalid dark overrides even with custom CSS", () => {
    const invalid = { ...dtcg("number", 0), ...broadsheet({ css: "0", mode: { dark: "wrong" } }) };
    expect(() => parseTokens({ semantic: { invalid } })).toThrow(/semantic\.invalid \(dark\): expected a finite number/);
  });

  it("rejects invalid paths and duplicate CSS variables and Tailwind mappings", () => {
    expect(() => parseTokens({ "semantic.a": dtcg("number", 0) })).toThrow(/invalid token path segment/);
    expect(() => parseTokens({
      semantic: { "a-b": dtcg("number", 0), a: { b: dtcg("number", 1) } },
    })).toThrow(/CSS variable --bs-a-b already used/);

    const mapped = { ...dtcg("number", 0), ...broadsheet({ tailwind: "example" }) };
    expect(() => parseTokens({ semantic: { a: mapped, b: mapped } })).toThrow(/Tailwind name example already used/);
  });

  it("rejects Tailwind mappings on primitive tokens", () => {
    const leaked = { ...dtcg("number", 0), ...broadsheet({ tailwind: "example" }) };
    expect(() => parseTokens({ primitive: { leaked } })).toThrow(/primitive tokens cannot declare tailwind/);
  });

  it("rejects a missing alias target", () => {
    expect(() => parseTokens({ semantic: { a: dtcg("color", "{primitive.nope}") } })).toThrow(
      new TokenError(["semantic.a: alias {primitive.nope} does not exist"]),
    );
  });

  it("rejects circular aliases including dark overrides", () => {
    expect(() => parseTokens({
      semantic: {
        a: { ...dtcg("number", 1), ...broadsheet({ mode: { dark: "{semantic.b}" } }) },
        b: dtcg("number", "{semantic.a}"),
      },
    })).toThrow(/circular alias: semantic\.a -> semantic\.b -> semantic\.a/);
  });

  it("rejects an alias whose type differs from its target", () => {
    expect(() => parseTokens({
      primitive: { d: dtcg("dimension", { value: 1, unit: "px" }) },
      semantic: { c: dtcg("color", "{primitive.d}") },
    })).toThrow(/type color aliases \{primitive\.d\} of type dimension/);
  });

  it("validates the target type of aliases inside shadow layers", () => {
    const px = { value: 1, unit: "px" };
    const layer = { offsetX: px, offsetY: px, blur: px, spread: px, color: "{primitive.d}" };
    expect(() => parseTokens({
      primitive: { d: dtcg("dimension", px) },
      semantic: { shadow: dtcg("shadow", [layer]) },
    })).toThrow(/type color aliases \{primitive\.d\} of type dimension/);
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
    expect(theme).not.toContain("--color-text");
  });
});

describe("Tailwind merge groups", () => {
  it("generates class groups from the shipped theme", () => {
    expect(buildTwMergeGroups(tokens)).toEqual({
      "font-size": [{ text: ["label", "small", "body", "lead", "h2", "h1", "display"] }],
      "font-family": [{ font: ["display", "body", "label"] }],
      shadow: [{ shadow: ["hard-sm", "hard", "hard-lg"] }],
      tracking: [{ tracking: ["label", "display"] }],
      ease: [{ ease: ["out-quint", "press"] }],
    });
  });

  it("derives new suffixes and omits unrelated tokens and empty groups", () => {
    const dimension = dtcg("dimension", { value: 1, unit: "rem" });
    const synthetic = parseTokens({
      semantic: {
        heading: { ...dimension, ...broadsheet({ tailwind: "text-extra-large" }) },
        radius: { ...dimension, ...broadsheet({ tailwind: "radius-pill" }) },
        unmapped: dimension,
      },
    });
    expect(buildTwMergeGroups(synthetic)).toEqual({ "font-size": [{ text: ["extra-large"] }] });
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
