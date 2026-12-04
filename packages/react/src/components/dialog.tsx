import { Dialog as BaseDialog } from "@base-ui/react/dialog";
import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

export const Dialog = BaseDialog.Root;
export const DialogTrigger = BaseDialog.Trigger;

const resolve = <S,>(className: string | ((state: S) => string | undefined) | undefined, state: S): string | undefined =>
  typeof className === "function" ? className(state) : className;

export function DialogClose({ className, ...props }: ComponentProps<typeof BaseDialog.Close>) {
  return <BaseDialog.Close data-slot="dialog-close" className={(state) => resolve(className, state)} {...props} />;
}

/** Portal, scrim and popup in one. Enter and exit are driven by Base UI's data-*-style attributes. */
export function DialogContent({ className, children, ...props }: ComponentProps<typeof BaseDialog.Popup>) {
  return (
    <BaseDialog.Portal>
      <BaseDialog.Backdrop
        data-slot="dialog-backdrop"
        className={cn(
          "fixed inset-0 bg-surface-overlay transition-opacity duration-(--bs-motion-duration-base) ease-out-quint",
          "data-starting-style:opacity-0 data-ending-style:opacity-0 motion-reduce:transition-none",
        )}
      />
      <BaseDialog.Popup
        data-slot="dialog-content"
        className={(state) =>
          cn(
            "fixed top-1/2 left-1/2 box-border w-[min(34rem,calc(100vw-2rem))] max-h-[calc(100dvh-2rem)] -translate-x-1/2 -translate-y-1/2 overflow-y-auto",
            "border border-line bg-surface p-8 text-content shadow-hard-lg",
            "transition-[opacity,translate] duration-(--bs-motion-duration-base) ease-out-quint motion-reduce:transition-none",
            "data-starting-style:translate-y-2 data-starting-style:opacity-0 data-ending-style:translate-y-2 data-ending-style:opacity-0",
            "focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-focus",
            resolve(className, state),
          )
        }
        {...props}
      >
        {children}
      </BaseDialog.Popup>
    </BaseDialog.Portal>
  );
}

export function DialogTitle({ className, ...props }: ComponentProps<typeof BaseDialog.Title>) {
  return (
    <BaseDialog.Title
      data-slot="dialog-title"
      className={(state) => cn("font-display text-h2 leading-none tracking-display text-content", resolve(className, state))}
      {...props}
    />
  );
}

export function DialogDescription({ className, ...props }: ComponentProps<typeof BaseDialog.Description>) {
  return (
    <BaseDialog.Description
      data-slot="dialog-description"
      className={(state) => cn("mt-3 font-body text-body text-content-muted", resolve(className, state))}
      {...props}
    />
  );
}
