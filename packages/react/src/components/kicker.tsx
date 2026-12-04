import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

/** Small mono label that introduces a section, with a short rule in front. */
export function Kicker({ className, children, ...props }: ComponentProps<"p">) {
  return (
    <p
      data-slot="kicker"
      className={cn(
        "m-0 flex items-center gap-3 font-label text-label uppercase tracking-label text-content-accent",
        "before:inline-block before:h-0.5 before:w-8 before:bg-current before:content-['']",
        className,
      )}
      {...props}
    >
      {children}
    </p>
  );
}
