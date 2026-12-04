import { Tooltip as BaseTooltip } from "@base-ui/react/tooltip";
import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

export const TooltipProvider = BaseTooltip.Provider;
export const Tooltip = BaseTooltip.Root;
export const TooltipTrigger = BaseTooltip.Trigger;

type ContentProps = ComponentProps<typeof BaseTooltip.Popup> & {
  side?: ComponentProps<typeof BaseTooltip.Positioner>["side"];
  sideOffset?: number;
};

export function TooltipContent({ className, side = "top", sideOffset = 8, children, ...props }: ContentProps) {
  return (
    <BaseTooltip.Portal>
      <BaseTooltip.Positioner side={side} sideOffset={sideOffset}>
        <BaseTooltip.Popup
          data-slot="tooltip-content"
          className={(state) =>
            cn(
              "box-border max-w-64 border border-line bg-surface-inverse px-3 py-2 font-label text-label uppercase tracking-label text-content-inverse shadow-hard-sm",
              "transition-opacity duration-(--bs-motion-duration-fast) motion-reduce:transition-none",
              "data-starting-style:opacity-0 data-ending-style:opacity-0",
              typeof className === "function" ? className(state) : className,
            )
          }
          {...props}
        >
          {children}
        </BaseTooltip.Popup>
      </BaseTooltip.Positioner>
    </BaseTooltip.Portal>
  );
}
