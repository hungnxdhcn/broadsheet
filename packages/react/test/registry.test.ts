import { execFile, execFileSync } from "node:child_process";
import { once } from "node:events";
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { resolveRegistryItems } from "shadcn/registry";
import { registryItemSchema, registrySchema } from "shadcn/schema";
import { compile } from "tailwindcss";
import ts from "typescript";
import { beforeAll, describe, expect, it } from "vitest";
import { parseTokens } from "../../tokens/src/schema.ts";
import packageJson from "../package.json" with { type: "json" };
import { REGISTRY_MANIFEST } from "../registry.manifest.ts";
import { compileRegistry } from "../scripts/build-registry.ts";

const root = new URL("../", import.meta.url);
const output = new URL("../../../apps/docs/public/r/", import.meta.url);
const itemNames = REGISTRY_MANIFEST.map(({ name }) => name);
const env = { ...process.env };
delete env.REGISTRY_BASE_URL;

function readJson(source: URL): unknown {
  return JSON.parse(readFileSync(source, "utf8"));
}

function item(name: string) {
  return registryItemSchema.parse(readJson(new URL(`${name}.json`, output)));
}

describe("Broadsheet shadcn registry", () => {
  beforeAll(() => {
    execFileSync(process.execPath, ["scripts/build-registry.ts"], { cwd: root, env });
  }, 15_000);

  it("writes a flat schema-valid index and all manifest items without embedding index contents", () => {
    const raw = readJson(new URL("registry.json", output));
    const registry = registrySchema.parse(raw);
    expect(registry.$schema).toBe("https://ui.shadcn.com/schema/registry.json");
    expect(registry.name).toBe("broadsheet");
    expect(JSON.stringify(raw)).not.toContain('"content":');
    expect(registry.items.map(({ name }) => name)).toEqual(itemNames);
    expect(readdirSync(output).sort()).toEqual([...itemNames, "registry"].map((name) => `${name}.json`).sort());

    for (const entry of REGISTRY_MANIFEST) {
      const emitted = item(entry.name);
      expect(emitted).toMatchObject({
        $schema: "https://ui.shadcn.com/schema/registry-item.json",
        name: entry.name,
        type: entry.type,
        title: entry.title,
        description: entry.description,
      });
      expect(emitted.files?.map(({ path }) => path)).toEqual(entry.files);
      for (const file of emitted.files ?? []) {
        expect(file.type).toBe(entry.type);
        expect(file.content?.trim()).toBeTruthy();
      }
      const dependencies = entry.type === "registry:ui" || entry.type === "registry:block"
        ? ["@broadsheet/broadsheet-theme", "@broadsheet/utils"]
        : [];
      if (entry.name === "marquee") dependencies.push("@broadsheet/button");
      expect(emitted.registryDependencies).toEqual(dependencies);
    }
  });

  it("derives versioned npm packages from imports and emits a standalone, type-safe utils module", () => {
    const { dependencies } = packageJson;
    expect(item("dialog").dependencies).toEqual(
      [`@base-ui/react@${dependencies["@base-ui/react"]}`, `react@${packageJson.peerDependencies.react}`],
    );
    expect(item("plate").dependencies).toEqual([
      `class-variance-authority@${dependencies["class-variance-authority"]}`,
      `react@${packageJson.peerDependencies.react}`,
    ]);

    const utils = item("utils");
    expect(utils.dependencies).toEqual([`clsx@${dependencies.clsx}`, `tailwind-merge@${dependencies["tailwind-merge"]}`]);
    const content = utils.files?.[0]?.content;
    expect(content).toContain("const twMergeGroups =");
    expect(content).not.toContain("@broadsheet/tokens");
    const filename = fileURLToPath(new URL("src/lib/utils.ts", root));
    const options: ts.CompilerOptions = {
      strict: true, noEmit: true, skipLibCheck: true, types: [],
      module: ts.ModuleKind.NodeNext, target: ts.ScriptTarget.ESNext,
    };
    const host = ts.createCompilerHost(options);
    const readFile = host.readFile;
    host.readFile = (file) => file === filename ? content : readFile(file);
    const program = ts.createProgram([filename], options, host);
    expect(ts.getPreEmitDiagnostics(program).map(({ messageText }) =>
      ts.flattenDiagnosticMessageText(messageText, "\n"))).toEqual([]);
  });

  it("provides all semantic tokens, both dark scopes, theme aliases and shared utilities", () => {
    const { css, cssVars } = item("broadsheet-theme");
    const tokens = parseTokens(readJson(new URL("../tokens/src/tokens.json", root)));
    for (const token of tokens) {
      expect(css?.[":root"]?.[token.cssVar]).toEqual(expect.any(String));
      if (token.tailwind) expect(cssVars?.theme?.[`--${token.tailwind}`]).toBe(`var(${token.cssVar})`);
      if (token.dark) expect(css?.['[data-theme="dark"]']?.[token.cssVar]).not.toBe(css?.[":root"]?.[token.cssVar]);
    }
    expect(css?.[":root"]?.["color-scheme"]).toBe("light");
    expect(css?.['[data-theme="dark"]']?.["color-scheme"]).toBe("dark");
    expect(css?.["@media (prefers-color-scheme: dark)"]?.[':root:not([data-theme="light"])']).toEqual(
      css?.['[data-theme="dark"]'],
    );
    expect(css?.["@utility font-wonk"]?.["font-variation-settings"]).toContain('"WONK" 1');
    expect(css?.["@utility texture-grain"]?.["background-image"]).toContain("data:image/svg+xml");
    expect(css?.["@utility reveal"]).toBeDefined();
    expect(css?.["@keyframes bs-reveal"]).toEqual({
      from: { translate: "0 1.25rem" },
      to: { translate: "0 0" },
    });
  });

  it("resolves namespace and direct URL dependencies, and shadcn add merges the theme into existing CSS", async () => {
    const urlItems = new Map<string, string>();
    const server = createServer((request, response) => {
      const filename = request.url?.match(/^\/r\/([a-z-]+\.json)$/)?.[1];
      if (!filename || ![...itemNames, "registry"].includes(filename.slice(0, -5))) {
        response.writeHead(404).end();
        return;
      }
      const body = urlItems.get(filename) ?? readFileSync(new URL(filename, output));
      response.writeHead(200, { "content-type": "application/json" }).end(body);
    });
    const project = mkdtempSync(join(tmpdir(), "broadsheet-registry-"));
    try {
      server.listen(0, "127.0.0.1");
      await once(server, "listening");
      const address = server.address();
      if (!address || typeof address === "string") throw new Error("Missing registry server address");
      const base = `http://127.0.0.1:${address.port}/r`;
      const registries = { "@broadsheet": `${base}/{name}.json` };
      const expectedPaths = ["src/components/button.tsx", "src/lib/utils.ts"].sort();
      const namespaced = await resolveRegistryItems(["@broadsheet/button"], { config: { registries } });
      expect(namespaced?.files?.map(({ path }) => path).sort()).toEqual(expectedPaths);
      expect(namespaced?.css).toHaveProperty(["@utility font-wonk"]);

      const fromEnv = compileRegistry([], base);
      expect(fromEnv.items.find(({ name }) => name === "button")?.registryDependencies)
        .toEqual([`${base}/broadsheet-theme.json`, `${base}/utils.json`]);
      const fromFlag = compileRegistry(["--base-url", base], "https://example.com/ignored");
      for (const emitted of fromFlag.items) urlItems.set(`${emitted.name}.json`, JSON.stringify(emitted));
      const direct = await resolveRegistryItems([`${base}/button.json`]);
      expect(direct?.files?.map(({ path }) => path).sort()).toEqual(expectedPaths);
      expect(direct?.cssVars?.theme?.["--font-display"]).toBe("var(--bs-font-display)");

      mkdirSync(join(project, "src/styles"), { recursive: true });
      writeFileSync(join(project, "package.json"), JSON.stringify({
        name: "broadsheet-registry-consumer", private: true, dependencies: { tailwindcss: "^4.0.0" },
      }));
      writeFileSync(join(project, "tsconfig.json"), JSON.stringify({
        compilerOptions: { paths: { "@/*": ["./src/*"] } },
      }));
      writeFileSync(join(project, "components.json"), JSON.stringify({
        $schema: "https://ui.shadcn.com/schema.json", style: "new-york", rsc: false, tsx: true,
        tailwind: { config: "", css: "src/styles/globals.css", baseColor: "neutral", cssVariables: true },
        aliases: { components: "@/components", utils: "@/lib/utils", ui: "@/components/ui", lib: "@/lib" },
        registries,
      }));
      const stylesheet = join(project, "src/styles/globals.css");
      writeFileSync(stylesheet, '@import "tailwindcss";\n\n:root { --consumer-token: 1; }\n');
      const cli = fileURLToPath(import.meta.resolve("shadcn"));
      const runCli = (...args: string[]) => promisify(execFile)(process.execPath, [cli, "add", ...args, "-c", project]);
      const preview = await runCli(`${base}/button.json`, "--dry-run");
      expect(preview.stdout).toContain("src/components/ui/button.tsx");
      expect(preview.stdout).toContain("src/lib/utils.ts");
      await runCli(`${base}/broadsheet-theme.json`, "-y");
      const css = readFileSync(stylesheet, "utf8");
      expect(css).toContain("--consumer-token: 1");
      expect(css).toContain("--bs-surface-default:");
      expect(css).toContain('[data-theme="dark"]');
      expect(css).toContain("@media (prefers-color-scheme: dark)");
      expect(css).toContain("@theme inline");
      expect(css).toContain("@utility font-wonk");
      expect(css).toContain("@utility texture-grain");
      expect(css).toContain("@utility reveal");
      const compiled = await compile(css, {
        base: dirname(stylesheet),
        async loadStylesheet(id, base) {
          const path = id === "tailwindcss"
            ? fileURLToPath(import.meta.resolve("tailwindcss/index.css"))
            : resolve(base, id);
          return { path, base: dirname(path), content: readFileSync(path, "utf8") };
        },
      });
      const built = compiled.build(["bg-surface", "font-display", "font-wonk", "texture-grain", "reveal"]);
      expect(built).toMatch(/\.bg-surface\s*\{\s*background-color: var\(--bs-surface-default\)/);
      expect(built).toMatch(/\.font-display\s*\{\s*font-family: var\(--bs-font-display\)/);
      expect(built).toContain(".font-wonk");
      expect(built).toContain(".texture-grain");
      expect(built).toMatch(
        /@media \(prefers-reduced-motion: no-preference\)\s*\{\s*@supports \(animation-timeline:\s*view\(\)\) and \(animation-range:\s*0% 100%\)\s*\{\s*\.reveal/,
      );
      expect(built).toContain("@keyframes bs-reveal");
    } finally {
      server.close();
      rmSync(project, { recursive: true, force: true });
    }
  }, 30_000);
});
