import { Button as BaseButton } from "@base-ui/react/button";
import { cva } from "class-variance-authority";
import type { VariantProps } from "class-variance-authority";
import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

export const buttonVariants = cva(
  [
    "box-border inline-flex cursor-pointer select-none items-center justify-center gap-2 border border-line font-label uppercase tracking-label",
    "transition-[transform,box-shadow,background-color] duration-(--bs-motion-duration-fast) ease-press",
    "focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-focus",
    "motion-reduce:transition-none",
    "data-disabled:cursor-not-allowed data-disabled:opacity-50 data-disabled:shadow-none",
  ],
  {
    variants: {
      variant: {
        primary:
          "bg-action text-action-content shadow-hard hover:bg-action-hover active:translate-x-1 active:translate-y-1 active:shadow-none",
        secondary:
          "bg-surface text-content shadow-hard hover:bg-surface-raised active:translate-x-1 active:translate-y-1 active:shadow-none",
        ghost:
          "border-transparent bg-transparent text-content underline decoration-2 underline-offset-4 hover:decoration-action",
      },
      size: {
        sm: "min-h-9 px-3 text-label",
        md: "min-h-11 px-5 text-small",
        lg: "min-h-14 px-7 text-body",
      },
    },
    defaultVariants: { variant: "primary", size: "md" },
  },
);

export type ButtonProps = ComponentProps<typeof BaseButton> & VariantProps<typeof buttonVariants>;

export function Button({ className, variant, size, ...props }: ButtonProps) {
  return (
    <BaseButton
      data-slot="button"
      className={(state) =>
        cn(buttonVariants({ variant, size }), typeof className === "function" ? className(state) : className)
      }
      {...props}
    />
  );
}
