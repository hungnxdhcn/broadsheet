/**
 * Broadsheet token compiler.
 *
 * Reads a DTCG (2025.10) token document and emits:
 *  - tokens.css: CSS custom properties (primitives, semantic light, dark overrides)
 *  - theme.css:  a Tailwind v4 `@theme inline` block mapping semantic tokens to utilities
 *
 * Every alias is emitted as `var(--bs-*)`, never as a copied literal, so a mode
 * override on any ancestor element re-resolves everything that depends on it.
 */

export type Mode = "light" | "dark";

export type TokenValue = string | number | readonly unknown[] | { readonly [key: string]: unknown };

export interface BroadsheetExtension {
  /** Tailwind theme variable name without leading dashes, e.g. `color-surface`. */
  readonly tailwind?: string;
  /** Verbatim CSS used instead of the formatted value (for clamp() and similar). */
  readonly css?: string;
  /** Per-mode overrides. Light is the base `$value`. */
  readonly mode?: { readonly dark?: TokenValue };
}

export interface Token {
  readonly path: string;
  readonly type: string;
  readonly value: TokenValue;
  readonly description: string | undefined;
  readonly ext: BroadsheetExtension;
}

export type TokenDocument = { readonly [key: string]: unknown };

export class TokenError extends Error {
  readonly problems: readonly string[];
  constructor(problems: readonly string[]) {
    super(`Invalid design tokens:\n - ${problems.join("\n - ")}`);
    this.name = "TokenError";
    this.problems = problems;
  }
}

const ALIAS = /^\{([^{}]+)\}$/;
const PREFIX = "bs";
const GENERIC_FAMILIES = new Set([
  "serif",
  "sans-serif",
  "monospace",
  "cursive",
  "fantasy",
  "system-ui",
  "ui-serif",
  "ui-sans-serif",
  "ui-monospace",
  "ui-rounded",
  "-apple-system",
]);

const isRecord = (v: unknown): v is { readonly [key: string]: unknown } =>
  typeof v === "object" && v !== null && !Array.isArray(v);

export const aliasTarget = (v: unknown): string | undefined => {
  if (typeof v !== "string") return undefined;
  const m = ALIAS.exec(v);
  return m ? m[1] : undefined;
};

/** Flatten a DTCG document into tokens, inheriting `$type` from ancestor groups. */
export function flatten(doc: TokenDocument): Token[] {
  const out: Token[] = [];
  const problems: string[] = [];

  const walk = (node: { readonly [key: string]: unknown }, path: string[], inherited: string | undefined): void => {
    const groupType = typeof node["$type"] === "string" ? node["$type"] : inherited;
    if ("$value" in node) {
      const type = groupType;
      const here = path.join(".");
      if (type === undefined) {
        problems.push(`${here}: no $type on token or any ancestor group`);
        return;
      }
      const rawExt = isRecord(node["$extensions"]) ? node["$extensions"]["broadsheet"] : undefined;
      out.push({
        path: here,
        type,
        value: node["$value"] as TokenValue,
        description: typeof node["$description"] === "string" ? node["$description"] : undefined,
        ext: isRecord(rawExt) ? (rawExt as BroadsheetExtension) : {},
      });
      return;
    }
    for (const [key, child] of Object.entries(node)) {
      if (key.startsWith("$")) continue;
      if (isRecord(child)) walk(child, [...path, key], groupType);
    }
  };

  walk(doc as { readonly [key: string]: unknown }, [], undefined);
  if (problems.length > 0) throw new TokenError(problems);
  return out;
}

/** `semantic.surface.default` -> `--bs-surface-default`; `primitive.color.ink.900` -> `--bs-color-ink-900`. */
export function cssVarName(path: string): string {
  const segments = path.split(".");
  const head = segments[0];
  const rest = head === "primitive" || head === "semantic" ? segments.slice(1) : segments;
  return `--${PREFIX}-${rest.join("-")}`;
}

const collectAliases = (value: unknown, into: string[]): void => {
  const direct = aliasTarget(value);
  if (direct !== undefined) {
    into.push(direct);
    return;
  }
  if (Array.isArray(value)) value.forEach((item) => collectAliases(item, into));
  else if (isRecord(value)) Object.values(value).forEach((item) => collectAliases(item, into));
};

const valuesOf = (token: Token): TokenValue[] => {
  const vals: TokenValue[] = [token.value];
  if (token.ext.mode?.dark !== undefined) vals.push(token.ext.mode.dark);
  return vals;
};

/** Throws a single TokenError listing every integrity problem found. */
export function validate(tokens: readonly Token[]): void {
  const problems: string[] = [];
  const byPath = new Map<string, Token>();
  for (const t of tokens) {
    if (byPath.has(t.path)) problems.push(`${t.path}: duplicate token path`);
    byPath.set(t.path, t);
  }

  const seenVars = new Map<string, string>();
  const seenTailwind = new Map<string, string>();
  for (const t of tokens) {
    const name = cssVarName(t.path);
    const clash = seenVars.get(name);
    if (clash !== undefined) problems.push(`${t.path}: CSS variable ${name} already used by ${clash}`);
    seenVars.set(name, t.path);

    if (t.ext.tailwind !== undefined) {
      const other = seenTailwind.get(t.ext.tailwind);
      if (other !== undefined) problems.push(`${t.path}: Tailwind name ${t.ext.tailwind} already used by ${other}`);
      seenTailwind.set(t.ext.tailwind, t.path);
    }

    for (const value of valuesOf(t)) {
      const targets: string[] = [];
      collectAliases(value, targets);
      for (const target of targets) {
        if (!byPath.has(target)) problems.push(`${t.path}: alias {${target}} does not exist`);
      }
      const top = aliasTarget(value);
      if (top !== undefined) {
        const targetToken = byPath.get(top);
        if (targetToken !== undefined && targetToken.type !== t.type) {
          problems.push(`${t.path}: type ${t.type} aliases {${top}} of type ${targetToken.type}`);
        }
      }
    }
  }

  // Cycle detection over the alias graph.
  const edges = new Map<string, string[]>();
  for (const t of tokens) {
    const targets: string[] = [];
    valuesOf(t).forEach((v) => collectAliases(v, targets));
    edges.set(t.path, targets);
  }
  const state = new Map<string, 1 | 2>();
  const visit = (path: string, trail: string[]): void => {
    if (state.get(path) === 2) return;
    if (state.get(path) === 1) {
      problems.push(`circular alias: ${[...trail, path].join(" -> ")}`);
      return;
    }
    state.set(path, 1);
    for (const next of edges.get(path) ?? []) if (byPath.has(next)) visit(next, [...trail, path]);
    state.set(path, 2);
  };
  for (const t of tokens) visit(t.path, []);

  if (problems.length > 0) throw new TokenError(problems);
}

const trim = (n: number): string => {
  const s = Number(n.toFixed(5)).toString();
  return s === "-0" ? "0" : s;
};

const fmtUnit = (v: unknown, where: string): string => {
  if (isRecord(v) && typeof v["value"] === "number" && typeof v["unit"] === "string") {
    return `${trim(v["value"])}${v["unit"]}`;
  }
  throw new TokenError([`${where}: expected { value, unit }`]);
};

const fmtColorLiteral = (v: unknown, where: string): string => {
  if (isRecord(v) && Array.isArray(v["components"]) && typeof v["colorSpace"] === "string") {
    const comps = v["components"] as unknown[];
    if (!comps.every((c): c is number => typeof c === "number")) throw new TokenError([`${where}: color components must be numbers`]);
    const alpha = typeof v["alpha"] === "number" && v["alpha"] < 1 ? ` / ${trim(v["alpha"])}` : "";
    if (v["colorSpace"] === "oklch") return `oklch(${comps.map(trim).join(" ")}${alpha})`;
    if (v["colorSpace"] === "srgb") return `color(srgb ${comps.map(trim).join(" ")}${alpha})`;
    throw new TokenError([`${where}: unsupported colorSpace ${String(v["colorSpace"])}`]);
  }
  throw new TokenError([`${where}: expected a DTCG color object`]);
};

const fmtFamily = (name: string): string => (GENERIC_FAMILIES.has(name) ? name : `"${name.replace(/"/g, '\\"')}"`);

/** Format any value; aliases become `var(--bs-*)`. */
function fmt(type: string, value: unknown, where: string): string {
  const target = aliasTarget(value);
  if (target !== undefined) return `var(${cssVarName(target)})`;
  switch (type) {
    case "color":
      return fmtColorLiteral(value, where);
    case "dimension":
    case "duration":
      return fmtUnit(value, where);
    case "cubicBezier":
      if (Array.isArray(value) && value.length === 4 && value.every((n): n is number => typeof n === "number")) {
        return `cubic-bezier(${value.map(trim).join(", ")})`;
      }
      throw new TokenError([`${where}: cubicBezier needs 4 numbers`]);
    case "fontFamily":
      if (Array.isArray(value) && value.every((n): n is string => typeof n === "string")) return value.map(fmtFamily).join(", ");
      if (typeof value === "string") return fmtFamily(value);
      throw new TokenError([`${where}: fontFamily needs string[]`]);
    case "fontWeight":
    case "number":
      if (typeof value === "number") return trim(value);
      throw new TokenError([`${where}: expected number`]);
    case "shadow": {
      const layers = Array.isArray(value) ? value : [value];
      return layers
        .map((l, i) => {
          if (!isRecord(l)) throw new TokenError([`${where}[${i}]: expected shadow object`]);
          return [
            fmt("dimension", l["offsetX"], `${where}.offsetX`),
            fmt("dimension", l["offsetY"], `${where}.offsetY`),
            fmt("dimension", l["blur"], `${where}.blur`),
            fmt("dimension", l["spread"], `${where}.spread`),
            fmt("color", l["color"], `${where}.color`),
          ].join(" ");
        })
        .join(", ");
    }
    default:
      if (typeof value === "string") return value;
      throw new TokenError([`${where}: unsupported token type ${type}`]);
  }
}

const declare = (token: Token, value: TokenValue): string => {
  const css = typeof token.ext.css === "string" && aliasTarget(value) === undefined ? token.ext.css : undefined;
  return `  ${cssVarName(token.path)}: ${css ?? fmt(token.type, value, token.path)};`;
};

const header = "/* Generated by @broadsheet/tokens. Do not edit by hand. */\n";

/** Tokens whose value depends (transitively) on a token that has a dark override. */
function dependentsOfOverridden(tokens: readonly Token[]): Set<string> {
  const byPath = new Map(tokens.map((t) => [t.path, t] as const));
  const overridden = new Set(tokens.filter((t) => t.ext.mode?.dark !== undefined).map((t) => t.path));
  const memo = new Map<string, boolean>();
  const depends = (path: string): boolean => {
    const cached = memo.get(path);
    if (cached !== undefined) return cached;
    memo.set(path, false);
    const t = byPath.get(path);
    if (t === undefined) return false;
    const targets: string[] = [];
    collectAliases(t.value, targets);
    const result = targets.some((x) => overridden.has(x) || depends(x));
    memo.set(path, result);
    return result;
  };
  const out = new Set<string>();
  for (const t of tokens) if (!overridden.has(t.path) && depends(t.path)) out.add(t.path);
  return out;
}

export function buildTokensCss(tokens: readonly Token[]): string {
  validate(tokens);
  const light = tokens.map((t) => declare(t, t.value));
  const dark = tokens.filter((t) => t.ext.mode?.dark !== undefined).map((t) => declare(t, t.ext.mode?.dark as TokenValue));
  const dependents = dependentsOfOverridden(tokens);
  // Re-declare dependents inside the dark scope so var() substitution happens there, not on :root.
  const darkDependents = tokens.filter((t) => dependents.has(t.path)).map((t) => declare(t, t.value));
  const darkBody = [...dark, ...darkDependents].join("\n");

  return [
    header,
    ":root {\n  color-scheme: light;\n" + light.join("\n") + "\n}",
    `[data-theme="dark"] {\n  color-scheme: dark;\n${darkBody}\n}`,
    `@media (prefers-color-scheme: dark) {\n  :root:not([data-theme="light"]) {\n    color-scheme: dark;\n${darkBody
      .split("\n")
      .map((l) => `  ${l}`)
      .join("\n")}\n  }\n}`,
    "",
  ].join("\n");
}

export function buildThemeCss(tokens: readonly Token[]): string {
  validate(tokens);
  const lines = tokens
    .filter((t) => t.ext.tailwind !== undefined)
    .map((t) => `  --${t.ext.tailwind}: var(${cssVarName(t.path)});`);
  return [
    header,
    "/* Maps semantic tokens to Tailwind v4 utilities. `inline` makes utilities read the variable",
    "   on the styled element, so [data-theme] on any ancestor switches modes correctly. */",
    "@theme inline {",
    ...lines,
    "}",
    "",
  ].join("\n");
}

/** Resolve a token to a literal value for a mode, following aliases. */
export function resolveLiteral(tokens: readonly Token[], path: string, mode: Mode): unknown {
  const byPath = new Map(tokens.map((t) => [t.path, t] as const));
  const step = (p: string, depth: number): unknown => {
    if (depth > 32) throw new TokenError([`alias chain too deep at ${p}`]);
    const t = byPath.get(p);
    if (t === undefined) throw new TokenError([`unknown token ${p}`]);
    const raw = mode === "dark" && t.ext.mode?.dark !== undefined ? t.ext.mode.dark : t.value;
    const next = aliasTarget(raw);
    return next === undefined ? raw : step(next, depth + 1);
  };
  return step(path, 0);
}
