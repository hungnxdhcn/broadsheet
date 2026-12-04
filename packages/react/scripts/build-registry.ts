import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join, posix, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { registryItemCssVarsSchema, registryItemSchema, registrySchema } from "shadcn/schema";
import ts from "typescript";
import { buildThemeCss, buildTokensCss, buildTwMergeGroups } from "../../tokens/src/build-css.ts";
import { parseTokens } from "../../tokens/src/schema.ts";
import packageJson from "../package.json" with { type: "json" };
import { REGISTRY_MANIFEST } from "../registry.manifest.ts";
import type { RegistryManifestEntry } from "../registry.manifest.ts";

type RegistryItem = ReturnType<typeof registryItemSchema.parse>;
type RegistryFile = NonNullable<RegistryItem["files"]>[number];

type Css = { [key: string]: string | Css };
type CssNode =
  | { type: "comment" }
  | { type: "decl"; prop: string; value: string; important?: boolean }
  | { type: "rule"; selector: string; nodes: CssNode[] }
  | { type: "atrule"; name: string; params: string; nodes?: CssNode[] };

const root = new URL("../", import.meta.url);
const tokensRoot = new URL("../../tokens/", import.meta.url);
const defaultOutput = fileURLToPath(new URL("../../../apps/docs/public/r/", import.meta.url));
const npmVersions = new Map(Object.entries({ ...packageJson.peerDependencies, ...packageJson.dependencies }));
const itemSchemaUrl = "https://ui.shadcn.com/schema/registry-item.json";
const registrySchemaUrl = "https://ui.shadcn.com/schema/registry.json";
const mergeGroupsImport = "@broadsheet/tokens/tw-merge-groups.json";
const requireFromShadcn = createRequire(import.meta.resolve("shadcn"));
const postcss: { parse(source: string): { nodes: CssNode[] } } = requireFromShadcn("postcss");

function cssRules(nodes: readonly CssNode[]): Css {
  const entries = new Map<string, string | Css>();
  for (const node of nodes) {
    if (node.type === "comment") continue;
    const key = node.type === "decl" ? node.prop
      : node.type === "rule" ? node.selector
      : `@${node.name}${node.params ? ` ${node.params}` : ""}`;
    if (entries.has(key)) {
      throw new Error(`Duplicate CSS key cannot be represented in a shadcn item: ${key}`);
    }
    entries.set(key, node.type === "decl"
      ? `${node.value}${node.important ? " !important" : ""}`
      : cssRules(node.nodes ?? []));
  }
  return Object.fromEntries(entries);
}

function compileTheme(utilities: string, tokens: ReturnType<typeof parseTokens>): Pick<RegistryItem, "css" | "cssVars"> {
  const { "@theme inline": theme, "@utility reveal": reveal, ...css } = cssRules(postcss.parse(
    `${buildTokensCss(tokens)}\n${buildThemeCss(tokens)}\n${readFileSync(new URL(utilities, root), "utf8")}`,
  ).nodes);
  if (!theme || typeof theme === "string" || !reveal || typeof reveal === "string") {
    throw new Error("Expected @theme inline and @utility reveal in the Broadsheet CSS");
  }
  const supportRules = Object.entries(reveal);
  const [supports, motion] = supportRules[0] ?? [];
  const motionSafe = motion && typeof motion !== "string" ? motion["@media (prefers-reduced-motion: no-preference)"] : undefined;
  const animation = motionSafe && typeof motionSafe !== "string" ? motionSafe.animation : undefined;
  if (supportRules.length !== 1 || !supports?.startsWith("@supports ") || typeof motionSafe !== "object"
    || typeof motion !== "object" || Object.keys(motion).length !== 1 || typeof animation !== "string") {
    throw new Error("Expected reveal declarations guarded by feature support and reduced-motion preference");
  }

  // shadcn merges theme declarations through cssVars and can only write one nested level inside @utility.
  const condition = supports.slice("@supports ".length).replace(/:\s*/g, ":").replace(/\s+/g, "_");
  css["@utility reveal"] = { [`@apply motion-safe:supports-[${condition}]:bs-reveal-motion`]: {} };
  css["@utility bs-reveal-motion"] = { ...motionSafe, animation: "var(--animate-bs-reveal)" };
  return {
    css,
    cssVars: registryItemCssVarsSchema.parse({ theme: { ...theme, "--animate-bs-reveal": animation } }),
  };
}

function registryBaseUrl(value: string | undefined): URL | undefined {
  if (value === undefined) return undefined;
  const url = URL.parse(value);
  if (!url || !["http:", "https:"].includes(url.protocol) || url.username || url.password || url.search || url.hash) {
    throw new Error("--base-url / REGISTRY_BASE_URL must be an HTTP(S) registry directory URL");
  }
  if (url.pathname === "/") url.pathname = "/r/";
  else if (!url.pathname.endsWith("/")) url.pathname += "/";
  return url;
}

function modulePath(path: string): string {
  return path.replace(/^src\//, "").replace(/\.[cm]?tsx?$/, "");
}

function indexModules(): Map<string, string> {
  const modules = new Map<string, string>();
  const names = new Set<string>();
  for (const { name, files } of REGISTRY_MANIFEST) {
    if (names.has(name)) throw new Error(`Duplicate registry item: ${name}`);
    names.add(name);
    for (const file of files) {
      const path = modulePath(file);
      if (modules.has(path)) throw new Error(`Duplicate registry source: ${file}`);
      modules.set(path, name);
    }
  }
  for (const dir of ["components", "blocks"]) {
    const unlisted = readdirSync(new URL(`src/${dir}/`, root)).filter((file) =>
      file.endsWith(".tsx") && !modules.has(modulePath(`${dir}/${file}`)));
    if (unlisted.length) throw new Error(`Sources missing from registry manifest: ${unlisted.map((file) => `src/${dir}/${file}`).join(", ")}`);
  }
  return modules;
}

function inlineMergeGroups(tokens: ReturnType<typeof parseTokens>): string {
  const groups = buildTwMergeGroups(tokens);
  const generated = new URL("dist/tw-merge-groups.json", tokensRoot);
  const built: unknown = existsSync(generated) ? JSON.parse(readFileSync(generated, "utf8")) : undefined;
  const current = JSON.stringify(groups);
  const payload = JSON.stringify(built) === current ? built as typeof groups : groups;
  const declarations = Object.entries(payload).map(([name, values]) =>
    `  ${JSON.stringify(name)}: Array.of(${values.map((value) => JSON.stringify(value)).join(", ")}),`);
  return `const twMergeGroups = {\n${declarations.join("\n")}\n} as const;`;
}

function compileItem(
  entry: RegistryManifestEntry,
  modules: ReadonlyMap<string, string>,
  tokens: ReturnType<typeof parseTokens>,
  baseUrl: URL | undefined,
): RegistryItem {
  const dependencies = new Set<string>();
  const itemDependencies = new Set<string>();
  if (entry.type === "registry:ui" || entry.type === "registry:block") itemDependencies.add("broadsheet-theme");

  const files: RegistryFile[] = [];
  for (const path of entry.files) {
    let content = readFileSync(new URL(path, root), "utf8");
    const source = ts.createSourceFile(path, content, ts.ScriptTarget.Latest);
    let inlineImport: ts.ImportDeclaration | undefined;
    for (const statement of source.statements) {
      if (!ts.isImportDeclaration(statement) || !ts.isStringLiteral(statement.moduleSpecifier)) continue;
      const specifier = statement.moduleSpecifier.text;
      if (specifier === mergeGroupsImport && path === "src/lib/utils.ts") {
        if (inlineImport || statement.importClause?.name?.text !== "twMergeGroups") {
          throw new Error(`Expected a single default twMergeGroups import in ${path}`);
        }
        inlineImport = statement;
        continue;
      }

      const internal = specifier.startsWith("@/") ? specifier.slice(2)
        : specifier.startsWith(".") ? posix.normalize(posix.join(posix.dirname(path), specifier))
        : undefined;
      if (internal !== undefined) {
        const name = modules.get(modulePath(internal));
        if (name === undefined) throw new Error(`No registry item for ${specifier} imported by ${path}`);
        if (name !== entry.name) itemDependencies.add(name);
        continue;
      }

      const name = specifier.split("/").slice(0, specifier.startsWith("@") ? 2 : 1).join("/");
      const version = npmVersions.get(name);
      if (!version || version.startsWith("workspace:")) {
        throw new Error(`No publishable npm version for ${specifier} imported by ${path}`);
      }
      dependencies.add(`${name}@${version}`);
    }
    if (inlineImport) {
      content = `${content.slice(0, inlineImport.getStart(source))}${inlineMergeGroups(tokens)}${content.slice(inlineImport.end)}`;
    }
    if (!content.trim()) throw new Error(`Empty registry source: ${path}`);
    files.push({ path, type: entry.type, content });
  }

  return registryItemSchema.parse({
    $schema: itemSchemaUrl,
    name: entry.name,
    type: entry.type,
    title: entry.title,
    description: entry.description,
    dependencies: [...dependencies].sort(),
    registryDependencies: [...itemDependencies].map((name) =>
      baseUrl ? new URL(`${name}.json`, baseUrl).href : `@broadsheet/${name}`),
    files,
    ...(entry.type === "registry:style" && compileTheme(entry.utilities, tokens)),
  });
}

export function compileRegistry(args: string[], envBaseUrl?: string) {
  const { values } = parseArgs({
    args,
    options: { "base-url": { type: "string" }, output: { type: "string" } },
  });
  const baseUrl = registryBaseUrl(values["base-url"] ?? envBaseUrl);
  const tokenSource: unknown = JSON.parse(readFileSync(new URL("src/tokens.json", tokensRoot), "utf8"));
  const tokens = parseTokens(tokenSource);
  const modules = indexModules();
  const items = REGISTRY_MANIFEST.map((entry) => compileItem(entry, modules, tokens, baseUrl));
  const registry = {
    $schema: registrySchemaUrl,
    name: "broadsheet",
    homepage: baseUrl ? new URL("..", baseUrl).href : "https://www.npmjs.com/package/@broadsheet/react",
    items: items.map(({ $schema, css, cssVars, files, ...item }) => ({
      ...item, files: files?.map(({ content, ...file }) => file),
    })),
  };
  registrySchema.parse(registry);
  return { registry, items, outputPath: values.output };
}

if (import.meta.main) {
  const { registry, items, outputPath } = compileRegistry(process.argv.slice(2), process.env.REGISTRY_BASE_URL);
  const output = resolve(outputPath ?? defaultOutput);
  mkdirSync(output, { recursive: true });
  for (const item of items) {
    writeFileSync(join(output, `${item.name}.json`), `${JSON.stringify(item, null, 2)}\n`);
  }
  writeFileSync(join(output, "registry.json"), `${JSON.stringify(registry, null, 2)}\n`);
  console.log(`Built ${items.length} shadcn registry items in ${output}`);
}
