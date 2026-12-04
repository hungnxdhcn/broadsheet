import { cva } from "class-variance-authority";
import type { VariantProps } from "class-variance-authority";
import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

export const ruleVariants = cva("m-0 w-full border-0 border-line", {
  variants: {
    weight: {
      hairline: "border-t",
      rule: "border-t-2",
      double: "h-1 border-y",
    },
  },
  defaultVariants: { weight: "hairline" },
});

export type RuleProps = ComponentProps<"hr"> & VariantProps<typeof ruleVariants>;

/** A printed rule. Renders an `<hr>`, which carries the separator role. */
export function Rule({ className, weight, ...props }: RuleProps) {
  return <hr data-slot="rule" className={cn(ruleVariants({ weight }), className)} {...props} />;
}
