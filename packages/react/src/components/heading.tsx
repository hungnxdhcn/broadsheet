import { cva } from "class-variance-authority";
import type { VariantProps } from "class-variance-authority";
import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

export const headingVariants = cva("m-0 text-balance font-display text-content", {
  variants: {
    size: {
      display: "text-display leading-[0.9] tracking-display font-wonk font-semibold",
      h1: "text-h1 leading-[0.95] tracking-display font-wonk font-semibold",
      h2: "text-h2 leading-none tracking-display font-semibold",
      h3: "text-lead leading-tight font-semibold",
    },
  },
  defaultVariants: { size: "h2" },
});

export type HeadingProps = ComponentProps<"h2"> &
  VariantProps<typeof headingVariants> & { level?: 1 | 2 | 3 | 4 | 5 | 6 };

/** Semantic level and visual size are independent: `level` picks the element, `size` the look. */
export function Heading({ level = 2, size, className, ...props }: HeadingProps) {
  const Tag = `h${level}` as const;
  return <Tag data-slot="heading" className={cn(headingVariants({ size }), className)} {...props} />;
}
