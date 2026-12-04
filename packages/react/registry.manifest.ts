export type RegistryItemKind = "registry:ui" | "registry:block" | "registry:lib" | "registry:style";

type RegistryMetadata = {
  name: string;
  title: string;
  description: string;
};

export type RegistryManifestEntry = RegistryMetadata & (
  | { type: Exclude<RegistryItemKind, "registry:style">; files: readonly string[] }
  | { type: "registry:style"; files: readonly []; utilities: string }
);

function component(name: string, title: string, description: string): RegistryManifestEntry {
  return { name, title, description, type: "registry:ui", files: [`src/components/${name}.tsx`] };
}

export const REGISTRY_MANIFEST: readonly RegistryManifestEntry[] = [
  {
    name: "broadsheet-theme",
    type: "registry:style",
    title: "Broadsheet theme",
    description: "Editorial design tokens, dark mode and Tailwind v4 utilities.",
    files: [],
    utilities: "src/utilities.css",
  },
  {
    name: "utils",
    type: "registry:lib",
    title: "Utilities",
    description: "Compose class names and merge Tailwind utilities with Broadsheet token support.",
    files: ["src/lib/utils.ts"],
  },
  component("button", "Button", "An editorial button with primary, secondary and ghost variants."),
  component("input", "Input", "A labeled text field with support for hints and validation errors."),
  component("plate", "Plate", "A bordered editorial surface with optional elevation."),
  component("dialog", "Dialog", "An accessible modal dialog built on Base UI."),
  component("tabs", "Tabs", "An accessible tab list and panels built on Base UI."),
  component("tooltip", "Tooltip", "An accessible tooltip built on Base UI."),
  component("select", "Select", "An accessible single-choice listbox with editorial styling, built on Base UI."),
  component("heading", "Heading", "Editorial headings with display typography."),
  component("kicker", "Kicker", "A compact editorial section label."),
  component("rule", "Rule", "A horizontal divider with editorial weight variants."),
  component("stamp", "Stamp", "A compact bordered label for markers and badges."),
  component("backdrop", "Backdrop", "A decorative page backdrop with paper grain and an optional print grid."),
  component("cursor", "Cursor", "An opt-in pointer overlay with an ink frame or coordinate guides."),
  component("marquee", "Marquee", "A newspaper ticker with a pause control and a static layout for reduced motion."),
  {
    name: "footer",
    type: "registry:block",
    title: "Footer",
    description: "An editorial site footer with a wordmark, link columns and small print. Copy and edit it.",
    files: ["src/blocks/footer.tsx"],
  },
  {
    name: "halftone",
    type: "registry:block",
    title: "Halftone",
    description: "A square-dot canvas field for a positioned hero. Copy and edit it.",
    files: ["src/blocks/halftone.tsx"],
  },
];
