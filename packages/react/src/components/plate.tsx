import { cva } from "class-variance-authority";
import type { VariantProps } from "class-variance-authority";
import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

export const plateVariants = cva("box-border border border-line p-6", {
  variants: {
    tone: {
      paper: "bg-surface-raised text-content",
      inverse: "bg-surface-inverse text-content-inverse",
    },
    lift: {
      flat: "",
      raised: "shadow-hard",
      high: "shadow-hard-lg",
    },
  },
  defaultVariants: { tone: "paper", lift: "raised" },
});

export type PlateProps = ComponentProps<"div"> & VariantProps<typeof plateVariants>;

/** A printed card: hairline border, hard offset shadow, square corners. */
export function Plate({ className, tone, lift, ...props }: PlateProps) {
  return <div data-slot="plate" className={cn(plateVariants({ tone, lift }), className)} {...props} />;
}
