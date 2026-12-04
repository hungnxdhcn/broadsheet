import { Tabs as BaseTabs } from "@base-ui/react/tabs";
import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

const resolve = <S,>(className: string | ((state: S) => string | undefined) | undefined, state: S): string | undefined =>
  typeof className === "function" ? className(state) : className;

export function Tabs({ className, ...props }: ComponentProps<typeof BaseTabs.Root>) {
  return <BaseTabs.Root data-slot="tabs" className={(state) => cn("flex flex-col", resolve(className, state))} {...props} />;
}

export function TabsList({ className, ...props }: ComponentProps<typeof BaseTabs.List>) {
  return (
    <BaseTabs.List
      data-slot="tabs-list"
      className={(state) => cn("flex flex-wrap border-b-2 border-line", resolve(className, state))}
      {...props}
    />
  );
}

export function TabsTab({ className, ...props }: ComponentProps<typeof BaseTabs.Tab>) {
  return (
    <BaseTabs.Tab
      data-slot="tabs-tab"
      className={(state) =>
        cn(
          "box-border min-h-11 cursor-pointer border-0 bg-transparent px-5 font-label text-small uppercase tracking-label text-content",
          "transition-colors duration-(--bs-motion-duration-fast) motion-reduce:transition-none",
          "hover:bg-surface-raised",
          "data-active:bg-surface-inverse data-active:text-content-inverse",
          "focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-focus",
          "data-disabled:cursor-not-allowed data-disabled:opacity-50",
          resolve(className, state),
        )
      }
      {...props}
    />
  );
}

export function TabsPanel({ className, ...props }: ComponentProps<typeof BaseTabs.Panel>) {
  return (
    <BaseTabs.Panel
      data-slot="tabs-panel"
      className={(state) =>
        cn(
          "pt-6 font-body text-body text-content",
          "focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-focus",
          resolve(className, state),
        )
      }
      {...props}
    />
  );
}
