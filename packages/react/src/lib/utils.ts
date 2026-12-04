import { clsx } from "clsx";
import type { ClassValue } from "clsx";
import { extendTailwindMerge } from "tailwind-merge";

/**
 * tailwind-merge only knows Tailwind's default theme. Without these entries it reads
 * `font-wonk` as a font family (dropping `font-display`) and `text-display` as a text
 * colour (dropping `text-content`). Keep this list in sync with the Tailwind-mapped tokens.
 */
const twMerge = extendTailwindMerge({
  extend: {
    classGroups: {
      "font-size": [{ text: ["label", "small", "body", "lead", "h2", "h1", "display"] }],
      "font-family": [{ font: ["display", "body", "label"] }],
      "font-variation": ["font-wonk"],
      shadow: [{ shadow: ["hard-sm", "hard", "hard-lg"] }],
      tracking: [{ tracking: ["label", "display"] }],
      ease: [{ ease: ["press", "out-quint"] }],
    },
  },
});

/** Merge class names, letting later Tailwind utilities win over earlier ones. */
export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}
