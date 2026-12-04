import twMergeGroups from "@broadsheet/tokens/tw-merge-groups.json" with { type: "json" };
import { describe, expect, it } from "vitest";
import { buttonVariants } from "@/components/button";
import { headingVariants } from "@/components/heading";
import { plateVariants } from "@/components/plate";
import { cn } from "@/lib/utils";

const has = (classes: string, token: string): boolean => classes.split(/\s+/).includes(token);

describe("cn with Broadsheet token utilities", () => {
  it("keeps font family, size, colour and variation axes together on display headings", () => {
    const out = cn(headingVariants({ size: "display" }));
    for (const c of ["font-display", "text-content", "text-display", "text-balance", "font-wonk", "font-semibold", "tracking-display"]) {
      expect(has(out, c), `${c} must survive in: ${out}`).toBe(true);
    }
  });

  it("lets a consumer override the font size without losing the colour", () => {
    const out = cn(headingVariants({ size: "h1" }), "text-h2");
    expect(has(out, "text-h2")).toBe(true);
    expect(has(out, "text-h1")).toBe(false);
    expect(has(out, "text-content")).toBe(true);
  });

  it("replaces one text colour with another", () => {
    const out = cn("text-content", "text-content-muted");
    expect(out).toBe("text-content-muted");
  });

  it("replaces one hard shadow with another", () => {
    const out = cn(plateVariants({ lift: "raised" }), "shadow-hard-lg");
    expect(has(out, "shadow-hard-lg")).toBe(true);
    expect(has(out, "shadow-hard")).toBe(false);
  });

  it("keeps every class on a button variant", () => {
    const out = cn(buttonVariants({ variant: "primary", size: "md" }));
    for (const c of ["font-label", "text-small", "tracking-label", "text-action-content", "bg-action", "shadow-hard", "ease-press"]) {
      expect(has(out, c), `${c} must survive in: ${out}`).toBe(true);
    }
  });

  it("merges every generated token utility only within its class group", () => {
    const groups = [
      ...Object.values(twMergeGroups).map((definitions) =>
        definitions.flatMap((definition) =>
          Object.entries<string[]>(definition).flatMap(([prefix, suffixes]) =>
            suffixes.map((suffix) => `${prefix}-${suffix}`),
          ),
        ),
      ),
      ["font-wonk"],
    ];

    for (const group of groups) {
      for (const earlier of group) {
        for (const later of group) {
          expect(cn(earlier, later), `${later} overrides ${earlier}`).toBe(later);
        }
        for (const otherGroup of groups) {
          if (otherGroup === group) continue;
          for (const later of otherGroup) {
            expect(cn(earlier, later), `${later} coexists with ${earlier}`).toBe(`${earlier} ${later}`);
          }
        }
      }
    }
  });
});
