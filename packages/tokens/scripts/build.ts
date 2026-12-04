import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { buildThemeCss, buildTokensCss, buildTwMergeGroups } from "../src/build-css.ts";
import { TokenError, parseTokens } from "../src/schema.ts";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const dist = resolve(root, "dist");

try {
  const doc: unknown = JSON.parse(readFileSync(resolve(root, "src/tokens.json"), "utf8"));
  const tokens = parseTokens(doc);
  mkdirSync(dist, { recursive: true });
  writeFileSync(resolve(dist, "tokens.css"), buildTokensCss(tokens));
  writeFileSync(resolve(dist, "theme.css"), buildThemeCss(tokens));
  writeFileSync(resolve(dist, "tokens.json"), `${JSON.stringify(doc, null, 2)}\n`);
  writeFileSync(resolve(dist, "tw-merge-groups.json"), `${JSON.stringify(buildTwMergeGroups(tokens), null, 2)}\n`);
  console.log(`@broadsheet/tokens: wrote ${tokens.length} tokens to ${dist}`);
} catch (error) {
  if (error instanceof TokenError) {
    console.error(error.message);
    process.exit(1);
  }
  throw error;
}
