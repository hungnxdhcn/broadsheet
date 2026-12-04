import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { once } from "node:events";
import { appendFile, mkdir, mkdtemp, readFile, readdir, rm, stat, writeFile } from "node:fs/promises";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import docsPackage from "../apps/docs/package.json" with { type: "json" };
import reactPackage from "../packages/react/package.json" with { type: "json" };
import rootPackage from "../package.json" with { type: "json" };

const root = fileURLToPath(new URL("../", import.meta.url));
const run = promisify(execFile);
const viteDependencies = Object.fromEntries(
  ["@types/react", "@types/react-dom", "typescript", "vite", "@vitejs/plugin-react"]
    .map((name) => [name, docsPackage.devDependencies[name]]),
);
const themeOverride = ":root {\n  --bs-action-primary: oklch(0.45 0.16 250);\n}\n";
const dialog = `
  <Dialog>
    <DialogTrigger render={<Button />}>Open</DialogTrigger>
    <DialogContent>
      <DialogTitle>Consumer dialog</DialogTitle>
    </DialogContent>
  </Dialog>
`;

async function scaffold(app, name, dependencies, useRegistry = false) {
  const tailwindVersion = reactPackage.devDependencies.tailwindcss;
  const files = {
    "package.json": JSON.stringify({
      name, private: true, type: "module", packageManager: rootPackage.packageManager,
      dependencies: {
        react: docsPackage.dependencies.react,
        "react-dom": docsPackage.dependencies["react-dom"],
        ...dependencies,
      },
      devDependencies: {
        ...viteDependencies,
        ...(useRegistry ? { "@tailwindcss/vite": tailwindVersion, tailwindcss: tailwindVersion } : {}),
      },
    }, null, 2),
    "pnpm-workspace.yaml": "allowBuilds:\n  esbuild: true\n  \"@tailwindcss/oxide\": true\n  \"@parcel/watcher\": false\n",
    "tsconfig.json": JSON.stringify({
      compilerOptions: {
        target: "ES2022", module: "ESNext", moduleResolution: "Bundler",
        jsx: "react-jsx", strict: true, skipLibCheck: true,
        ...(useRegistry ? { paths: { "@/*": ["./src/*"] } } : {}),
      },
      include: ["src"],
    }, null, 2),
    "vite.config.mjs": `import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";
${useRegistry ? `import { fileURLToPath } from "node:url";
import tailwindcss from "@tailwindcss/vite";

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
});` : "export default defineConfig({ plugins: [react()] });"}
`,
    "index.html": `<!doctype html>
<html lang="en">
  <head><meta charset="utf-8"><title>Broadsheet smoke test</title></head>
  <body><div id="root"></div><script type="module" src="/src/main.tsx"></script></body>
</html>
`,
    "src/main.tsx": `import { createRoot } from "react-dom/client";
import { App } from "./App";

createRoot(document.getElementById("root")!).render(<App />);
`,
  };
  await mkdir(join(app, "src"), { recursive: true });
  await Promise.all(Object.entries(files).map(([name, text]) => writeFile(join(app, name), text)));
}

async function install(app) {
  await run("pnpm", ["install", "--prefer-offline", "--no-frozen-lockfile"], { cwd: app });
}

async function verifyBuild(app) {
  await run("pnpm", ["exec", "tsc", "--noEmit"], { cwd: app });
  await run("pnpm", ["exec", "vite", "build"], { cwd: app });
  const assets = join(app, "dist/assets");
  const files = (await readdir(assets)).filter((file) => file.endsWith(".css"));
  const css = (await Promise.all(files.map((file) => readFile(join(assets, file), "utf8")))).join("\n");
  assert(/--bs-surface-default\s*:/.test(css), "Built CSS is missing Broadsheet tokens");
  assert(/--bs-action-primary\s*:\s*oklch\((?:0?\.45|45%)\s+0?\.16\s+250\)/.test(css),
    "Built CSS is missing the consumer override");
  return css;
}

async function smokeNpm(temp) {
  await run("pnpm", ["--filter", "@broadsheet/react", "pack", "--pack-destination", temp], { cwd: root });
  const tarballs = (await readdir(temp)).filter((file) => file.endsWith(".tgz"));
  assert.equal(tarballs.length, 1, "Expected one @broadsheet/react tarball");
  const app = join(temp, "npm-app");
  await scaffold(app, "broadsheet-npm-consumer", { "@broadsheet/react": `file:../${tarballs[0]}` });
  await writeFile(join(app, "src/theme-override.css"), themeOverride);
  await writeFile(join(app, "src/App.tsx"), `import { Button, Dialog, DialogTrigger, DialogContent, DialogTitle, Heading, Plate, Select, SelectContent, SelectItem, SelectValue } from "@broadsheet/react";
import { Backdrop } from "@broadsheet/react/backdrop";
import { Cursor } from "@broadsheet/react/cursor";
import { Marquee } from "@broadsheet/react/marquee";
import { Stamp } from "@broadsheet/react/stamp";
import { SelectTrigger as SubpathSelectTrigger } from "@broadsheet/react/select";
import "@broadsheet/react/styles.css";
import "./theme-override.css";

export function App() {
  return (
    <Plate>
      <Backdrop grid />
      <Cursor />
      <Heading level={1}>Broadsheet</Heading>
      <Marquee><span>Morning edition</span><span>Weekend edition</span></Marquee>
      <Stamp>Smoke test</Stamp>
      <Select defaultValue="morning" items={[{ label: "Morning", value: "morning" }]}>
        <SubpathSelectTrigger><SelectValue /></SubpathSelectTrigger>
        <SelectContent>
          <SelectItem value="morning">Morning</SelectItem>
        </SelectContent>
      </Select>${dialog}
    </Plate>
  );
}
`);
  await install(app);
  const built = await verifyBuild(app);
  assert(/\[data-bs-cursor[=\]]/.test(built), "Built CSS is missing the cursor rules");
  assert(/@keyframes bs-marquee-scroll\b/.test(built), "Built CSS is missing the ticker animation");
}

async function smokeRegistry(temp) {
  const output = join(temp, "r");
  const server = createServer(async (request, response) => {
    const file = request.url?.match(/^\/r\/([a-z-]+\.json)$/)?.[1];
    if (!file) {
      response.writeHead(404).end();
      return;
    }
    try {
      const body = await readFile(join(output, file));
      response.writeHead(200, { "content-type": "application/json" }).end(body);
    } catch (error) {
      response.writeHead(error.code === "ENOENT" ? 404 : 500).end();
    }
  });
  try {
    server.listen(0, "127.0.0.1");
    await once(server, "listening");
    const address = server.address();
    assert(address && typeof address === "object", "Expected a TCP registry server");
    const base = `http://127.0.0.1:${address.port}/r`;
    await run(process.execPath, ["packages/react/scripts/build-registry.ts", "--base-url", base, "--output", output], { cwd: root });

    const app = join(temp, "registry-app");
    const stylesheet = join(app, "src/index.css");
    await scaffold(app, "broadsheet-registry-consumer", {}, true);
    await writeFile(stylesheet, '@import "tailwindcss";\n');
    await writeFile(join(app, "components.json"), JSON.stringify({
      $schema: "https://ui.shadcn.com/schema.json", style: "new-york", rsc: false, tsx: true,
      tailwind: { config: "", css: "src/index.css", baseColor: "neutral", cssVariables: true },
      aliases: { components: "@/components", ui: "@/components/ui", utils: "@/lib/utils", lib: "@/lib" },
    }, null, 2));
    await install(app);
    await run(join(root, "packages/react/node_modules/.bin/shadcn"), [
      "add", `${base}/button.json`, `${base}/dialog.json`, `${base}/select.json`, `${base}/footer.json`,
      `${base}/backdrop.json`, `${base}/cursor.json`, `${base}/halftone.json`, `${base}/marquee.json`, "--yes", "--cwd", app,
    ], { cwd: app });

    for (const file of ["src/components/ui/button.tsx", "src/components/ui/dialog.tsx", "src/components/ui/select.tsx",
      "src/components/ui/backdrop.tsx", "src/components/ui/cursor.tsx", "src/components/ui/marquee.tsx", "src/components/footer.tsx",
      "src/components/halftone.tsx", "src/lib/utils.ts"]) {
      assert((await stat(join(app, file))).isFile(), `Registry did not install ${file}`);
    }
    const css = await readFile(stylesheet, "utf8");
    for (const marker of ["--bs-surface-default:", "@theme inline", "@utility font-wonk", "@utility texture-grain",
      "@utility reveal", ".bs-backdrop-grain", "@keyframes bs-grid-drift"]) {
      assert(css.includes(marker), `Registry did not merge ${marker} into src/index.css`);
    }
    assert(!(await readFile(join(app, "package.json"), "utf8")).includes('"@broadsheet/tokens"'),
      "Registry consumer unexpectedly depends on @broadsheet/tokens");
    await appendFile(stylesheet, `\n${themeOverride}`);
    await writeFile(join(app, "src/App.tsx"), `import { Button } from "@/components/ui/button";
import { Dialog, DialogTrigger, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Backdrop } from "@/components/ui/backdrop";
import { Cursor } from "@/components/ui/cursor";
import { Marquee } from "@/components/ui/marquee";
import { Footer } from "@/components/footer";
import { Halftone } from "@/components/halftone";
import "./index.css";

export function App() {
  return (
    <main className="relative">
      <Backdrop grid />
      <Cursor variant="guides" />
      <Halftone />
      <h1 className="font-wonk">Broadsheet</h1>
      <Marquee><span>Morning edition</span><span>Weekend edition</span></Marquee>
      <Select defaultValue="morning" items={[{ label: "Morning", value: "morning" }]}>
        <SelectTrigger><SelectValue /></SelectTrigger>
        <SelectContent>
          <SelectItem value="morning">Morning</SelectItem>
        </SelectContent>
      </Select>${dialog}
      <Footer brand="Broadsheet" legal="Smoke test" />
    </main>
  );
}
`);
    const built = await verifyBuild(app);
    assert(/\.font-wonk\b/.test(built), "Built CSS is missing the registry utility");
    assert(/animation-timeline:\s*scroll\(root\)/.test(built), "Built CSS is missing the backdrop scroll timeline");
    assert(/\[data-slot=["']?cursor-label["']?\]/.test(built), "Built CSS is missing the cursor label");
    assert(/@keyframes bs-marquee-scroll\b/.test(built), "Built CSS is missing the registry ticker animation");
    assert(/background-color:\s*var\(--bs-action-primary\)/.test(built), "Built CSS does not use the action token");
  } finally {
    await server[Symbol.asyncDispose]();
  }
}

async function main() {
  await stat(join(root, "packages/react/dist/index.js")).catch((error) => {
    if (error.code !== "ENOENT") throw error;
    throw new Error("Run pnpm build before pnpm smoke:consumer");
  });
  const temp = await mkdtemp(join(tmpdir(), "broadsheet-smoke-"));
  const start = performance.now();
  try {
    for (const [label, smoke] of [["npm tarball", smokeNpm], ["shadcn registry", smokeRegistry]]) {
      const channelStart = performance.now();
      try {
        await smoke(temp);
      } catch (error) {
        throw new Error(`${label} consumer failed`, { cause: error });
      }
      console.log(`smoke:consumer: ${label} passed (${((performance.now() - channelStart) / 1000).toFixed(2)}s)`);
    }
  } finally {
    await rm(temp, { recursive: true, force: true });
  }
  console.log(`smoke:consumer: both channels passed (${((performance.now() - start) / 1000).toFixed(2)}s)`);
}

await main();
