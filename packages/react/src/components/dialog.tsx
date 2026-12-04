"use client";

import { Dialog as BaseDialog } from "@base-ui/react/dialog";
import { createContext, useContext } from "react";
import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

const TrapFocusContext = createContext(false);

export const Dialog: typeof BaseDialog.Root = function Dialog<Payload>({ modal = true, ...props }: BaseDialog.Root.Props<Payload>) {
  return (
    <TrapFocusContext.Provider value={modal !== false}>
      <BaseDialog.Root modal={modal} {...props} />
    </TrapFocusContext.Provider>
  );
};

export const DialogTrigger = BaseDialog.Trigger;

const resolve = <S,>(className: string | ((state: S) => string | undefined) | undefined, state: S): string | undefined =>
  typeof className === "function" ? className(state) : className;

const implicitTabStops = 'details:not(:has(> summary)), audio[controls], video[controls], [contenteditable]:not([contenteditable="false"])';
const tabStops = `a[href], button, input, select, textarea, iframe, details > summary:first-of-type, [tabindex], ${implicitTabStops}`;
type TabStop = HTMLElement | SVGElement;

const tabOrder = (element: TabStop) => element.tabIndex > 0 ? element.tabIndex : Number.MAX_SAFE_INTEGER;

function getTabStops(popup: HTMLElement) {
  const view = popup.ownerDocument.defaultView;
  if (!view) return [];
  const stops = Array.from(popup.querySelectorAll<TabStop>(tabStops))
    .filter((element) => {
      if (element.matches(':disabled, input[type="hidden"], [data-base-ui-focus-guard]') || element.closest("[inert]")) {
        return false;
      }
      const { visibility } = view.getComputedStyle(element);
      return visibility === "visible" && element.getClientRects().length > 0 &&
        (element.tabIndex >= 0 || (!element.hasAttribute("tabindex") && element.matches(implicitTabStops))) &&
        (!element.matches("[contenteditable]") || element.hasAttribute("tabindex") || !element.parentElement?.isContentEditable);
    });
  const checkedRadios = stops.filter((element) => element.matches('input[type="radio"]:checked'));
  return stops
    .filter((element) => !checkedRadios.some((checked) => checked !== element && sameRadioGroup(checked, element)))
    .sort((a, b) => tabOrder(a) - tabOrder(b));
}

function sameRadioGroup(a: Element, b: Element) {
  return a instanceof HTMLInputElement && b instanceof HTMLInputElement &&
    a.type === "radio" && b.type === "radio" && a.name !== "" && a.name === b.name && a.form === b.form;
}

export function DialogClose({ className, ...props }: ComponentProps<typeof BaseDialog.Close>) {
  return <BaseDialog.Close data-slot="dialog-close" className={(state) => resolve(className, state)} {...props} />;
}

/** Portal, scrim and popup in one. Enter and exit are driven by Base UI's data-*-style attributes. */
export function DialogContent({ className, children, onKeyDown, ...props }: ComponentProps<typeof BaseDialog.Popup>) {
  const trapFocus = useContext(TrapFocusContext);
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
        onKeyDown={(event) => {
          onKeyDown?.(event);
          if (!trapFocus || event.defaultPrevented || event.key !== "Tab" || event.ctrlKey || event.altKey || event.metaKey) return;

          const popup = event.currentTarget;
          const active = popup.ownerDocument.activeElement;
          if (!active || !popup.contains(active)) return;

          const stops = getTabStops(popup);
          const first = stops[0];
          const last = stops.at(-1);
          const boundary = event.shiftKey ? first : last;
          if (boundary && active !== popup && active !== boundary) {
            const index = stops.findIndex((stop) => stop === active);
            const onward = index < 0 ? [] : event.shiftKey ? stops.slice(0, index) : stops.slice(index + 1);
            if (!sameRadioGroup(boundary, active) || onward.some((stop) => !sameRadioGroup(stop, active))) return;
          }

          event.preventDefault();
          (event.shiftKey ? last ?? popup : first ?? popup).focus();
        }}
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
