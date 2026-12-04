import react from "@vitejs/plugin-react";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";

// Registry blocks import `@/…` like the copy-in source does, so the docs resolve them to the package source.
const reactSource = fileURLToPath(new URL("../../packages/react/src/", import.meta.url));

export default defineConfig({
  plugins: [react()],
  resolve: { alias: [{ find: /^@\/(.*)$/, replacement: `${reactSource}$1` }] },
  server: { port: 5173, strictPort: true },
});
