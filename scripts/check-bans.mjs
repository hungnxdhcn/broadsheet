import { readdirSync, readFileSync } from "node:fs";
import { extname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
const sourceDirs = ["packages/react/src", "apps/docs/src"];
const sourceExtensions = new Set([".ts", ".tsx", ".css"]);
const rawColor = /#[\da-f]{3,8}(?![\w-])|\b(?:rgba?|hsla?|oklch)\s*\(/gi;
const grainSvg = /url\("data:image\/svg\+xml;utf8,<svg\b[^"\r\n]*<\/svg>"\)/g;
const rules = [
  ["gradient", /\b(?:(?:repeating-)?(?:linear|radial|conic)-gradient|bg-(?:gradient|linear|radial)-[\w/-]*)/gi],
  ["glassmorphism", /\bbackdrop-(?:blur|filter)(?:-[\w/-]+)?\b/gi],
  ["rounded corner", /(?<![\w-])rounded(?:-[trbles]{1,2})?(?:-(?:xs|sm|md|lg|xl|\d+xl|full))?(?![\w-])/g],
  ["generic font", /\b(?:Inter|Space\s+Grotesk|Roboto|Arial)\b/gi],
];
const radiusDeclaration = /\bborder-radius\s*:\s*([^;}\]"'`]+)/gi;
const zeroRadius = /^[+-]?(?:0+(?:\.0+)?|\.0+)(?:[a-z]+|%)?$/i;
const filler = /\b(?:elevate|unlock|seamless|next-level|empower)\b/gi;

let filesChecked = 0;
let violations = 0;

for (const dir of sourceDirs) {
  const files = readdirSync(join(root, dir), { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile() && sourceExtensions.has(extname(entry.name)))
    .map((entry) => join(entry.parentPath, entry.name))
    .sort();

  for (const file of files) {
    filesChecked += 1;
    const path = relative(root, file);
    const source = readFileSync(file, "utf8");
    const matches = [];
    const colors = path === join("packages/react/src", "utilities.css")
      ? source.replace(grainSvg, (uri) => " ".repeat(uri.length))
      : source;

    for (const match of colors.matchAll(rawColor)) matches.push(["raw color", match]);
    for (const [rule, pattern] of rules) {
      for (const match of source.matchAll(pattern)) matches.push([rule, match]);
    }
    for (const match of source.matchAll(radiusDeclaration)) {
      const value = match[1].replace(/\/\*[\s\S]*?\*\//g, " ").replace(/!\s*important\s*$/i, "").trim();
      if (!value.split(/[\s/]+/).every((part) => zeroRadius.test(part))) {
        matches.push(["rounded corner", match]);
      }
    }
    if (dir === "apps/docs/src" && extname(file) !== ".css") {
      for (const match of source.matchAll(filler)) matches.push(["marketing filler", match]);
    }
    for (const [rule, match] of matches.sort((a, b) => a[1].index - b[1].index)) {
      const line = source.slice(0, match.index).split("\n").length;
      console.error(`${path}:${line}: ${rule} — ${match[0].trim().replace(/\s+/g, " ")}`);
      violations += 1;
    }
  }
}

if (violations > 0) {
  process.exitCode = 1;
} else {
  console.log(`check-bans: OK (${filesChecked} files checked)`);
}
