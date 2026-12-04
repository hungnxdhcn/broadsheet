import { Select as BaseSelect } from "@base-ui/react/select";
import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

const resolve = <S,>(className: string | ((state: S) => string | undefined) | undefined, state: S): string | undefined =>
  typeof className === "function" ? className(state) : className;

/**
 * Non-modal by default. A select is a choice, not a dialog, so it should not lock page scroll
 * or block pointer input on the rest of the page.
 */
export const Select: typeof BaseSelect.Root = function Select<Value, Multiple extends boolean | undefined = false>({
  modal = false,
  ...props
}: BaseSelect.Root.Props<Value, Multiple>) {
  return <BaseSelect.Root<Value, Multiple> modal={modal} {...props} />;
};

export function SelectLabel({ className, ...props }: ComponentProps<typeof BaseSelect.Label>) {
  return (
    <BaseSelect.Label
      data-slot="select-label"
      className={(state) => cn("font-label text-label uppercase tracking-label text-content", resolve(className, state))}
      {...props}
    />
  );
}

export function SelectTrigger({ className, children, ...props }: ComponentProps<typeof BaseSelect.Trigger>) {
  return (
    <BaseSelect.Trigger
      data-slot="select-trigger"
      className={(state) =>
        cn(
          "box-border inline-flex min-h-11 w-full min-w-48 cursor-pointer items-center justify-between gap-3 border border-line bg-surface px-3 py-2 text-left font-body text-body text-content shadow-hard-sm",
          "transition-[background-color,box-shadow] duration-(--bs-motion-duration-fast) motion-reduce:transition-none",
          "hover:bg-surface-raised data-popup-open:bg-surface-raised",
          "focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-focus",
          "data-invalid:border-content-danger data-invalid:text-content-danger",
          "data-disabled:cursor-not-allowed data-disabled:opacity-50 data-disabled:shadow-none",
          resolve(className, state),
        )
      }
      {...props}
    >
      {children}
      <BaseSelect.Icon data-slot="select-icon" className="flex shrink-0 text-content-muted">
        <svg aria-hidden="true" width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M1.5 4 6 8.5 10.5 4" />
        </svg>
      </BaseSelect.Icon>
    </BaseSelect.Trigger>
  );
}

export function SelectValue({ className, ...props }: ComponentProps<typeof BaseSelect.Value>) {
  return (
    <BaseSelect.Value
      data-slot="select-value"
      className={(state) => cn("min-w-0 truncate", resolve(className, state))}
      {...props}
    />
  );
}

type SelectContentProps = ComponentProps<typeof BaseSelect.Popup> & {
  side?: ComponentProps<typeof BaseSelect.Positioner>["side"];
  align?: ComponentProps<typeof BaseSelect.Positioner>["align"];
  sideOffset?: number;
};

/** Portal, positioner, popup and list. Items are placed inside as children. */
export function SelectContent({ className, children, side = "bottom", align = "start", sideOffset = 6, ...props }: SelectContentProps) {
  return (
    <BaseSelect.Portal>
      <BaseSelect.Positioner side={side} align={align} sideOffset={sideOffset} alignItemWithTrigger={false} className="z-50">
        <BaseSelect.Popup
          data-slot="select-content"
          className={(state) =>
            cn(
              "box-border min-w-(--anchor-width) max-w-(--available-width) origin-(--transform-origin) border border-line bg-surface-raised text-content shadow-hard",
              "transition-[opacity,translate] duration-(--bs-motion-duration-fast) ease-out-quint motion-reduce:transition-none",
              "data-starting-style:-translate-y-1 data-starting-style:opacity-0 data-ending-style:-translate-y-1 data-ending-style:opacity-0",
              resolve(className, state),
            )
          }
          {...props}
        >
          <BaseSelect.List
            data-slot="select-list"
            className="m-0 box-border max-h-(--available-height) list-none overflow-y-auto p-1 outline-none"
          >
            {children}
          </BaseSelect.List>
        </BaseSelect.Popup>
      </BaseSelect.Positioner>
    </BaseSelect.Portal>
  );
}

export function SelectItem({ className, children, ...props }: ComponentProps<typeof BaseSelect.Item>) {
  return (
    <BaseSelect.Item
      data-slot="select-item"
      className={(state) =>
        cn(
          "relative box-border flex min-h-11 cursor-pointer select-none items-center gap-3 py-2 pr-9 pl-3 font-body text-body text-content outline-none",
          "data-highlighted:bg-surface-inverse data-highlighted:text-content-inverse",
          "data-disabled:cursor-not-allowed data-disabled:opacity-50",
          resolve(className, state),
        )
      }
      {...props}
    >
      <BaseSelect.ItemText className="min-w-0 truncate">{children}</BaseSelect.ItemText>
      <BaseSelect.ItemIndicator data-slot="select-item-indicator" className="absolute right-3 flex">
        <svg aria-hidden="true" width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M2 6.5 4.5 9 10 3" />
        </svg>
      </BaseSelect.ItemIndicator>
    </BaseSelect.Item>
  );
}
