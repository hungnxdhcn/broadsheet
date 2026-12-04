import { useId } from "react";
import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

export type BackdropProps = ComponentProps<"div"> & {
  grain?: boolean;
  grid?: boolean;
};

const crops = [
  "top-3.5 left-3.5 border-t border-l",
  "top-3.5 right-3.5 border-t border-r",
  "bottom-3.5 left-3.5 border-b border-l",
  "bottom-3.5 right-3.5 border-b border-r",
];

export function Backdrop({ grain = true, grid = false, className, ...props }: BackdropProps) {
  const minor = `${useId()}-minor`;
  const major = `${minor}-major`;

  return (
    <div {...props} data-slot="backdrop" aria-hidden="true" className={cn("pointer-events-none fixed inset-0 -z-10 overflow-hidden", className)}>
      {grain && <div data-slot="backdrop-grain" className="bs-backdrop-grain texture-grain absolute inset-0" />}
      {grid && (
        <div data-slot="backdrop-grid" className="absolute inset-0 text-line">
          <svg className="bs-backdrop-grid absolute top-0 left-0 h-[calc(100%+192px)] w-full opacity-10">
            <defs>
              <pattern id={minor} width="48" height="48" patternUnits="userSpaceOnUse">
                <path d="M48 .5H.5V48" fill="none" stroke="currentColor" />
              </pattern>
              <pattern id={major} width="192" height="192" patternUnits="userSpaceOnUse">
                <rect width="192" height="192" fill={`url(#${minor})`} />
                <path d="M192 1H1V192" fill="none" stroke="currentColor" strokeWidth="2" />
              </pattern>
            </defs>
            <rect width="100%" height="100%" fill={`url(#${major})`} />
          </svg>
          {crops.map((position) => (
            <span key={position} className={cn("absolute box-border size-[18px] border-0 border-solid border-current opacity-70", position)} />
          ))}
        </div>
      )}
    </div>
  );
}
