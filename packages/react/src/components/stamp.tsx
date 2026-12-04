import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

/**
 * A rotated rubber-stamp label. Use once per page: it is the deliberate break in the grid.
 */
export function Stamp({ className, children, ...props }: ComponentProps<"span">) {
  return (
    <span
      data-slot="stamp"
      className={cn(
        "inline-block -rotate-6 border-2 border-current px-3 py-1 font-label text-small font-medium uppercase tracking-label text-content-accent",
        className,
      )}
      {...props}
    >
      {children}
    </span>
  );
}
