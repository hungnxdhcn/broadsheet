import twMergeGroups from "@broadsheet/tokens/tw-merge-groups.json" with { type: "json" };
import { clsx } from "clsx";
import type { ClassValue } from "clsx";
import { extendTailwindMerge } from "tailwind-merge";

const twMerge = extendTailwindMerge<"font-variation">({
  extend: {
    classGroups: {
      ...twMergeGroups,
      "font-variation": ["font-wonk"],
    },
  },
});

/** Merge class names, letting later Tailwind utilities win over earlier ones. */
export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}
