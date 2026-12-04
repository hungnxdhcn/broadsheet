import { Field as BaseField } from "@base-ui/react/field";
import { Input as BaseInput } from "@base-ui/react/input";
import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

export function Input({ className, ...props }: ComponentProps<typeof BaseInput>) {
  return (
    <BaseInput
      data-slot="input"
      className={(state) =>
        cn(
          "box-border min-h-11 w-full border border-line bg-surface px-3 py-2 font-body text-body text-content shadow-hard-sm",
          "placeholder:text-content-muted",
          "focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-focus",
          "data-invalid:border-content-danger data-invalid:text-content-danger",
          "data-disabled:cursor-not-allowed data-disabled:opacity-50 data-disabled:shadow-none",
          typeof className === "function" ? className(state) : className,
        )
      }
      {...props}
    />
  );
}

/** Wires label, control, description and error together with the right ARIA relationships. */
export function Field({ className, ...props }: ComponentProps<typeof BaseField.Root>) {
  return (
    <BaseField.Root
      data-slot="field"
      className={(state) => cn("flex flex-col gap-2", typeof className === "function" ? className(state) : className)}
      {...props}
    />
  );
}

export function FieldLabel({ className, ...props }: ComponentProps<typeof BaseField.Label>) {
  return (
    <BaseField.Label
      data-slot="field-label"
      className={(state) =>
        cn("font-label text-label uppercase tracking-label text-content", typeof className === "function" ? className(state) : className)
      }
      {...props}
    />
  );
}

export function FieldDescription({ className, ...props }: ComponentProps<typeof BaseField.Description>) {
  return (
    <BaseField.Description
      data-slot="field-description"
      className={(state) => cn("text-small text-content-muted", typeof className === "function" ? className(state) : className)}
      {...props}
    />
  );
}

export function FieldError({ className, ...props }: ComponentProps<typeof BaseField.Error>) {
  return (
    <BaseField.Error
      data-slot="field-error"
      className={(state) =>
        cn("text-small font-semibold text-content-danger", typeof className === "function" ? className(state) : className)
      }
      {...props}
    />
  );
}
