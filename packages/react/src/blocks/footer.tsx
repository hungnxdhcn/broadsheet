import type { ComponentProps, ReactNode } from "react";
import { cn } from "@/lib/utils";

export type FooterLink = { readonly label: string; readonly href: string };
export type FooterColumn = { readonly title: string; readonly links: readonly FooterLink[] };

export type FooterProps = Omit<ComponentProps<"footer">, "children"> & {
  /** Wordmark or name of the site. */
  brand: ReactNode;
  tagline?: ReactNode;
  columns?: readonly FooterColumn[];
  /** Small print under a hairline rule, such as licence or typefaces. */
  legal?: ReactNode;
};

/**
 * A registry block, not an npm export. Copy it into your app and edit the content directly.
 * It depends only on the theme and `utils`, so it stays self-contained after install.
 */
export function Footer({ brand, tagline, columns = [], legal, className, ...props }: FooterProps) {
  return (
    <footer
      data-slot="footer"
      className={cn("box-border border-t-2 border-line bg-surface-raised px-6 py-12 text-content", className)}
      {...props}
    >
      <div className="mx-auto flex max-w-6xl flex-col gap-10 md:flex-row md:justify-between">
        <div className="flex max-w-md flex-col gap-3">
          <p className="m-0 font-display text-h2 leading-none tracking-display text-content">{brand}</p>
          {tagline ? <p className="m-0 font-body text-small text-content-muted">{tagline}</p> : null}
        </div>
        {columns.length > 0 ? (
          <div className="flex flex-wrap gap-x-12 gap-y-8">
            {columns.map((column) => (
              <nav key={column.title} aria-label={column.title} className="flex flex-col gap-3">
                <p className="m-0 font-label text-label uppercase tracking-label text-content">{column.title}</p>
                <ul className="m-0 flex list-none flex-col gap-2 p-0">
                  {column.links.map((link) => (
                    <li key={`${link.label}-${link.href}`}>
                      <a
                        data-slot="footer-link"
                        href={link.href}
                        className={cn(
                          "font-body text-body text-content underline decoration-line decoration-2 underline-offset-4",
                          "hover:decoration-content focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-focus",
                        )}
                      >
                        {link.label}
                      </a>
                    </li>
                  ))}
                </ul>
              </nav>
            ))}
          </div>
        ) : null}
      </div>
      {legal ? (
        <div className="mx-auto mt-12 flex max-w-6xl flex-wrap gap-x-6 gap-y-2 border-t border-line pt-6 font-label text-label uppercase tracking-label text-content-muted">
          {legal}
        </div>
      ) : null}
    </footer>
  );
}
