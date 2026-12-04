declare const tokenPathBrand: unique symbol;
declare const cssVarNameBrand: unique symbol;

export type TokenPath = string & { readonly [tokenPathBrand]: true };
export type CssVarName = `--bs-${string}` & { readonly [cssVarNameBrand]: true };
export type Mode = "light" | "dark";

export type Alias = { readonly target: TokenPath; readonly cssVar: CssVarName };
type Value<T> = T | Alias;
export type Color = {
  readonly colorSpace: "oklch" | "srgb";
  readonly components: readonly [number, number, number];
  readonly alpha?: number;
};
type UnitValue<U> = { readonly value: number; readonly unit: U };
type Dimension = UnitValue<"px" | "rem" | "em">;
type Duration = UnitValue<"ms" | "s">;
type CubicBezier = readonly [number, number, number, number];
type FontFamily = string | readonly string[];
type ShadowLayer = {
  readonly color: Value<Color>;
  readonly offsetX: Value<Dimension>;
  readonly offsetY: Value<Dimension>;
  readonly blur: Value<Dimension>;
  readonly spread: Value<Dimension>;
};
type Shadow = ShadowLayer | readonly ShadowLayer[];

const FONT_WEIGHTS = {
  thin: 100,
  hairline: 100,
  "extra-light": 200,
  "ultra-light": 200,
  light: 300,
  normal: 400,
  regular: 400,
  book: 400,
  medium: 500,
  "semi-bold": 600,
  "demi-bold": 600,
  bold: 700,
  "extra-bold": 800,
  "ultra-bold": 800,
  black: 900,
  heavy: 900,
  "extra-black": 950,
  "ultra-black": 950,
} as const;

type FontWeight = number | keyof typeof FONT_WEIGHTS;
export const fontWeightNumber = (weight: FontWeight): number =>
  typeof weight === "number" ? weight : FONT_WEIGHTS[weight];

export class TokenError extends Error {
  readonly problems: readonly string[];

  constructor(problems: readonly string[]) {
    super(`Invalid design tokens:\n - ${problems.join("\n - ")}`);
    this.name = "TokenError";
    this.problems = problems;
  }
}

type JsonRecord = Readonly<Record<string, unknown>>;
type Reader<T> = (raw: unknown, where: string) => T;

const isRecord = (value: unknown): value is JsonRecord =>
  typeof value === "object" && value !== null && !Array.isArray(value);
const isArray: (value: unknown) => value is readonly unknown[] = Array.isArray;
const isFiniteNumber = (value: unknown): value is number =>
  typeof value === "number" && Number.isFinite(value);
const isText = (value: unknown): value is string =>
  typeof value === "string" && value.trim().length > 0;
const hasKey = <T extends object>(record: T, key: PropertyKey): key is keyof T =>
  Object.hasOwn(record, key);

const invalid = (where: string, reason: string): never => {
  throw new TokenError([`${where}: ${reason}`]);
};

const isTokenPath = (value: string): value is TokenPath =>
  /^[\w-]+(?:\.[\w-]+)*$/.test(value);
const isCssVarName = (value: string): value is CssVarName =>
  /^--bs-[\w-]+$/.test(value);

function tokenPath(value: string, where: string): TokenPath {
  if (!isTokenPath(value)) return invalid(where, `invalid token path ${JSON.stringify(value)}`);
  return value;
}

function cssVarName(path: TokenPath): CssVarName {
  const name = `--bs-${path.replace(/^(primitive|semantic)(\.|$)/, "").replaceAll(".", "-")}`;
  if (!isCssVarName(name)) return invalid(path, `invalid CSS variable name ${name}`);
  return name;
}

function parseValue<T>(raw: unknown, where: string, read: Reader<T>): Value<T> {
  const match = typeof raw === "string" ? /^\{([^{}]*)\}$/.exec(raw) : null;
  if (match) {
    const target = tokenPath(match[1] ?? "", where);
    return { target, cssVar: cssVarName(target) };
  }
  return read(raw, where);
}

const readers = {
  color(raw: unknown, where: string): Color {
    if (!isRecord(raw) || (raw.colorSpace !== "oklch" && raw.colorSpace !== "srgb")) {
      return invalid(where, "expected a color with colorSpace oklch or srgb");
    }
    if (!isArray(raw.components) || raw.components.length !== 3) {
      return invalid(where, "color needs three finite components");
    }
    const [a, b, c] = raw.components;
    if (!isFiniteNumber(a) || !isFiniteNumber(b) || !isFiniteNumber(c)) {
      return invalid(where, "color needs three finite components");
    }
    const { colorSpace, alpha } = raw;
    const components: Color["components"] = [a, b, c];
    if (alpha === undefined) return { colorSpace, components };
    if (!isFiniteNumber(alpha) || alpha < 0 || alpha > 1) {
      return invalid(where, "color alpha must be between 0 and 1");
    }
    return { colorSpace, components, alpha };
  },
  dimension(raw: unknown, where: string): Dimension {
    if (!isRecord(raw) || !isFiniteNumber(raw.value) ||
        (raw.unit !== "px" && raw.unit !== "rem" && raw.unit !== "em")) {
      return invalid(where, "expected a finite dimension with unit px, rem, or em");
    }
    return { value: raw.value, unit: raw.unit };
  },
  duration(raw: unknown, where: string): Duration {
    if (!isRecord(raw) || !isFiniteNumber(raw.value) || raw.value < 0 ||
        (raw.unit !== "ms" && raw.unit !== "s")) {
      return invalid(where, "expected a nonnegative finite duration with unit ms or s");
    }
    return { value: raw.value, unit: raw.unit };
  },
  cubicBezier(raw: unknown, where: string): CubicBezier {
    if (!isArray(raw) || raw.length !== 4) return invalid(where, "cubicBezier needs four finite numbers");
    const [x1, y1, x2, y2] = raw;
    if (!isFiniteNumber(x1) || !isFiniteNumber(x2) || !isFiniteNumber(y1) || !isFiniteNumber(y2)) {
      return invalid(where, "cubicBezier needs four finite numbers");
    }
    if (x1 < 0 || x1 > 1 || x2 < 0 || x2 > 1) return invalid(where, "cubicBezier x coordinates must be between 0 and 1");
    return [x1, y1, x2, y2];
  },
  fontFamily(raw: unknown, where: string): FontFamily {
    if (isText(raw)) return raw;
    if (isArray(raw) && raw.length > 0 && raw.every(isText)) return [...raw];
    return invalid(where, "expected a nonempty font family string or array of strings");
  },
  fontWeight(raw: unknown, where: string): FontWeight {
    if (isFiniteNumber(raw) && raw >= 1 && raw <= 1000) return raw;
    if (typeof raw === "string" && hasKey(FONT_WEIGHTS, raw)) return raw;
    return invalid(where, "expected a fontWeight from 1 to 1000 or a DTCG weight name");
  },
  number(raw: unknown, where: string): number {
    if (isFiniteNumber(raw)) return raw;
    return invalid(where, "expected a finite number");
  },
  shadow(raw: unknown, where: string): Shadow {
    if (!isArray(raw)) return readShadowLayer(raw, where);
    if (raw.length === 0) return invalid(where, "expected at least one shadow layer");
    return raw.map((layer, index) => readShadowLayer(layer, `${where}[${index}]`));
  },
};

function readShadowLayer(raw: unknown, where: string): ShadowLayer {
  if (!isRecord(raw)) return invalid(where, "expected a shadow layer object");
  return {
    color: parseValue(raw.color, `${where}.color`, readers.color),
    offsetX: parseValue(raw.offsetX, `${where}.offsetX`, readers.dimension),
    offsetY: parseValue(raw.offsetY, `${where}.offsetY`, readers.dimension),
    blur: parseValue(raw.blur, `${where}.blur`, readers.dimension),
    spread: parseValue(raw.spread, `${where}.spread`, readers.dimension),
  };
}

type TokenType = keyof typeof readers;
type LiteralFor<T extends TokenType> = ReturnType<(typeof readers)[T]>;

export type TokenLiteral = LiteralFor<TokenType>;
export type TypedToken = {
  [T in TokenType]: {
    readonly type: T;
    readonly value: Value<LiteralFor<T>>;
    readonly dark?: Value<LiteralFor<T>>;
  };
}[TokenType];
export type TokenRecord = TypedToken & {
  readonly path: TokenPath;
  readonly cssVar: CssVarName;
  readonly description?: string;
  readonly tailwind?: string;
  readonly css?: string;
};

export function isAlias(value: Value<TokenLiteral>): value is Alias {
  return isRecord(value) && "target" in value;
}

export function valueForMode<T>(token: { readonly value: T; readonly dark?: T }, mode: Mode): T {
  return mode === "dark" ? token.dark ?? token.value : token.value;
}

export function shadowLayers(value: Shadow): readonly ShadowLayer[] {
  return "offsetX" in value ? [value] : value;
}

type Reference = { readonly target: TokenPath; readonly type: TokenType };

export function aliasesOf(token: TypedToken, mode: Mode): readonly Reference[] {
  const value = valueForMode<Value<TokenLiteral>>(token, mode);
  if (isAlias(value)) return [{ target: value.target, type: token.type }];
  if (token.type !== "shadow") return [];
  const shadow = valueForMode(token, mode);
  if (isAlias(shadow)) return [];
  return shadowLayers(shadow).flatMap((layer) => {
    const fields = [
      [layer.color, "color"],
      [layer.offsetX, "dimension"],
      [layer.offsetY, "dimension"],
      [layer.blur, "dimension"],
      [layer.spread, "dimension"],
    ] as const;
    return fields.flatMap(([field, type]) => isAlias(field) ? [{ target: field.target, type }] : []);
  });
}

function parseToken(type: TokenType, node: JsonRecord, path: TokenPath): TokenRecord {
  const extensions = node.$extensions;
  if (extensions !== undefined && !isRecord(extensions)) return invalid(path, "expected a $extensions object");
  const ext = extensions?.broadsheet;
  if (ext !== undefined && !isRecord(ext)) return invalid(path, "expected a broadsheet extension object");
  const { tailwind, css, mode } = ext ?? {};
  const { $description: description } = node;
  if (description !== undefined && typeof description !== "string") return invalid(path, "expected a string $description");
  if (tailwind !== undefined) {
    if (path.startsWith("primitive.")) return invalid(path, "primitive tokens cannot declare tailwind mappings");
    if (typeof tailwind !== "string" || !/^[\w][\w-]*$/.test(tailwind)) return invalid(path, "invalid Tailwind name");
  }
  if (css !== undefined && !isText(css)) return invalid(path, "expected a nonempty broadsheet css string");
  if (mode !== undefined && !isRecord(mode)) return invalid(path, "expected a broadsheet mode object");

  const metadata = { path, cssVar: cssVarName(path), description, tailwind, css };
  const read = <T extends TokenType>(type: T, reader: Reader<LiteralFor<T>>) => ({
    ...metadata,
    type,
    value: parseValue(node.$value, path, reader),
    dark: mode?.dark === undefined ? undefined : parseValue(mode.dark, `${path} (dark)`, reader),
  });
  switch (type) {
    case "color": return read(type, readers.color);
    case "dimension": return read(type, readers.dimension);
    case "duration": return read(type, readers.duration);
    case "cubicBezier": return read(type, readers.cubicBezier);
    case "fontFamily": return read(type, readers.fontFamily);
    case "fontWeight": return read(type, readers.fontWeight);
    case "number": return read(type, readers.number);
    case "shadow": return read(type, readers.shadow);
  }
}

function validateGraph(tokens: readonly TokenRecord[]): void {
  const problems: string[] = [];
  const byPath = new Map<TokenPath, TokenRecord>();
  const byCssVar = new Map<CssVarName, TokenPath>();
  const byTailwind = new Map<string, TokenPath>();
  for (const token of tokens) {
    const { path, cssVar, tailwind } = token;
    if (byPath.has(path)) problems.push(`${path}: duplicate token path`);
    byPath.set(path, token);

    const cssClash = byCssVar.get(cssVar);
    if (cssClash !== undefined) problems.push(`${path}: CSS variable ${cssVar} already used by ${cssClash}`);
    byCssVar.set(cssVar, path);

    if (tailwind !== undefined) {
      const tailwindClash = byTailwind.get(tailwind);
      if (tailwindClash !== undefined) problems.push(`${path}: Tailwind name ${tailwind} already used by ${tailwindClash}`);
      byTailwind.set(tailwind, path);
    }
  }

  const edges = new Map<TokenPath, Set<TokenPath>>();
  for (const token of tokens) {
    const targets = new Set<TokenPath>();
    edges.set(token.path, targets);
    const references = [...aliasesOf(token, "light"), ...(token.dark === undefined ? [] : aliasesOf(token, "dark"))];
    for (const { target, type } of references) {
      const referenced = byPath.get(target);
      if (referenced === undefined) problems.push(`${token.path}: alias {${target}} does not exist`);
      else if (referenced.type !== type) problems.push(`${token.path}: type ${type} aliases {${target}} of type ${referenced.type}`);
      else targets.add(target);
    }
  }

  const visiting = new Set<TokenPath>();
  const visited = new Set<TokenPath>();
  const visit = (path: TokenPath): void => {
    if (visited.has(path)) return;
    if (visiting.has(path)) {
      const trail = [...visiting];
      problems.push(`circular alias: ${[...trail.slice(trail.indexOf(path)), path].join(" -> ")}`);
      return;
    }
    visiting.add(path);
    for (const target of edges.get(path) ?? []) visit(target);
    visiting.delete(path);
    visited.add(path);
  };
  for (const path of byPath.keys()) visit(path);

  if (problems.length > 0) throw new TokenError(problems);
}

export function parseTokens(document: unknown): TokenRecord[] {
  if (!isRecord(document)) return invalid("<root>", "expected a token document object");

  const tokens: TokenRecord[] = [];
  const walk = (node: JsonRecord, path: string, inherited?: TokenType): void => {
    const where = path || "<root>";
    const declared = node.$type;
    let type = inherited;
    if (declared !== undefined) {
      if (typeof declared !== "string" || !hasKey(readers, declared)) {
        return invalid(where, `unsupported $type ${JSON.stringify(declared)}`);
      }
      type = declared;
    }
    if ("$value" in node) {
      if (type === undefined) return invalid(where, "no $type on token or any ancestor group");
      tokens.push(parseToken(type, node, tokenPath(path, where)));
      return;
    }
    for (const [key, child] of Object.entries(node)) {
      if (key.startsWith("$")) continue;
      const childPath = path ? `${path}.${key}` : key;
      if (!/^[\w-]+$/.test(key)) return invalid(childPath, `invalid token path segment ${JSON.stringify(key)}`);
      if (!isRecord(child)) return invalid(childPath, "expected a token or group object");
      walk(child, childPath, type);
    }
  };

  walk(document, "");
  validateGraph(tokens);
  return tokens;
}
