import { defineConfig } from "tsdown";

export default defineConfig({
  entry: {
    index: "src/index.ts",
    button: "src/components/button.tsx",
    input: "src/components/input.tsx",
    plate: "src/components/plate.tsx",
    dialog: "src/components/dialog.tsx",
    tabs: "src/components/tabs.tsx",
    tooltip: "src/components/tooltip.tsx",
    select: "src/components/select.tsx",
    heading: "src/components/heading.tsx",
    kicker: "src/components/kicker.tsx",
    rule: "src/components/rule.tsx",
    stamp: "src/components/stamp.tsx",
    backdrop: "src/components/backdrop.tsx",
    cursor: "src/components/cursor.tsx",
    marquee: "src/components/marquee.tsx",
  },
  format: ["esm"],
  platform: "browser",
  dts: true,
  clean: true,
  treeshake: true,
  tsconfig: "tsconfig.json",
  deps: { neverBundle: ["react", "react-dom", "react/jsx-runtime", "@base-ui/react"] },
});
