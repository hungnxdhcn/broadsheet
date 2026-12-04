"use client";

import { useEffect, useRef } from "react";
import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

export type CursorVariant = "ink" | "guides";
export type CursorProps = Omit<ComponentProps<"div">, "children" | "ref"> & {
  variant?: CursorVariant;
};

type CursorState = "idle" | "link" | "native";
type Point = { x: number; y: number };

const NATIVE = 'input, textarea, select, [contenteditable="true"], [aria-disabled="true"], :disabled';
const LINK = 'a[href], button, [role="button"], summary, label[for], [data-cursor="link"]';

function resolveCursorState(target: Element | null): CursorState {
  if (target?.closest(NATIVE)) return "native";
  return target?.closest(LINK) ? "link" : "idle";
}

function formatCoordinate(value: number) {
  return String(Math.round(value)).padStart(4, "0");
}

export function Cursor({ variant = "ink", className, ...props }: CursorProps) {
  const cursorRef = useRef<HTMLDivElement>(null);
  const labelRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const element = cursorRef.current;
    if (!element) return;

    const cursor = element;
    const label = labelRef.current;
    const root = document.documentElement;
    const fine = window.matchMedia("(hover: hover) and (pointer: fine)");
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    let active: AbortController | undefined;
    let point: Point | undefined;
    let lag: Point = { x: 0, y: 0 };
    let frame = 0;
    let last = 0;

    function place(prefix: "" | "lag-", { x, y }: Point) {
      cursor.style.setProperty(`--bs-cursor-${prefix}x`, `${x}px`);
      cursor.style.setProperty(`--bs-cursor-${prefix}y`, `${y}px`);
    }

    function updateLabel() {
      if (!label || !point || cursor.dataset.state === "native") return;
      const { x, y } = point;
      const flipX = x > window.innerWidth - 180;
      const flipY = y > window.innerHeight - 44;
      label.style.transform = `translate(${x + (flipX ? -16 : 16)}px, ${y + (flipY ? -16 : 16)}px) translate(${flipX ? "-100%" : "0"}, ${flipY ? "-100%" : "0"})`;
      label.textContent = `X ${formatCoordinate(x + window.scrollX)} Y ${formatCoordinate(y + window.scrollY)} ${cursor.dataset.state === "link" ? "LINK" : "PAGE"}`;
    }

    function tick(now: number) {
      frame = 0;
      if (!point) return;
      const k = 1 - Math.exp(-Math.max(0, now - last) / 70);
      last = now;
      lag.x += (point.x - lag.x) * k;
      lag.y += (point.y - lag.y) * k;
      if (Math.abs(point.x - lag.x) > 0.2 || Math.abs(point.y - lag.y) > 0.2) {
        frame = window.requestAnimationFrame(tick);
      } else {
        lag = { ...point };
      }
      place("lag-", lag);
    }

    function over(event: PointerEvent) {
      if (event.pointerType === "touch") return;
      const state = resolveCursorState(event.target instanceof Element ? event.target : null);
      if (cursor.dataset.state !== state) {
        cursor.dataset.state = state;
        updateLabel();
      }
    }

    function move(event: PointerEvent) {
      if (event.pointerType === "touch") return;
      const entering = !point;
      point = { x: event.clientX, y: event.clientY };
      over(event);
      place("", point);
      if (entering) {
        lag = { ...point };
        place("lag-", lag);
        cursor.setAttribute("data-visible", "");
      }
      if (variant === "ink" && !entering && !frame) {
        last = window.performance.now();
        frame = window.requestAnimationFrame(tick);
      }
      updateLabel();
    }

    function press(event: PointerEvent) {
      if (event.pointerType === "touch") return;
      move(event);
      cursor.setAttribute("data-pressed", "");
    }

    function release(event: PointerEvent) {
      if (event.pointerType !== "touch") cursor.removeAttribute("data-pressed");
    }

    function hide() {
      point = undefined;
      window.cancelAnimationFrame(frame);
      frame = 0;
      cursor.removeAttribute("data-visible");
      cursor.removeAttribute("data-pressed");
    }

    function deactivate() {
      if (!active) return;
      active.abort();
      active = undefined;
      if (root.dataset.bsCursor === variant) delete root.dataset.bsCursor;
      hide();
    }

    function sync() {
      if (!fine.matches || reduced.matches) {
        deactivate();
        return;
      }
      if (active) return;
      active = new AbortController();
      root.dataset.bsCursor = variant;
      const options = { signal: active.signal, passive: true, capture: true };
      window.addEventListener("pointermove", move, options);
      window.addEventListener("pointerover", over, options);
      window.addEventListener("pointerdown", press, options);
      window.addEventListener("pointerup", release, options);
      window.addEventListener("pointercancel", release, options);
      window.addEventListener("blur", hide, { ...options, capture: false });
      root.addEventListener("pointerleave", (event) => {
        if (event.pointerType !== "touch") hide();
      }, { ...options, capture: false });
      if (label) {
        window.addEventListener("scroll", updateLabel, options);
        window.addEventListener("resize", updateLabel, options);
      }
    }

    fine.addEventListener("change", sync);
    reduced.addEventListener("change", sync);
    sync();
    return () => {
      fine.removeEventListener("change", sync);
      reduced.removeEventListener("change", sync);
      deactivate();
    };
  }, [variant]);

  return (
    <div
      {...props}
      ref={cursorRef}
      data-slot="cursor"
      data-variant={variant}
      data-state="idle"
      aria-hidden="true"
      className={cn("pointer-events-none fixed inset-0 z-[2147483000] opacity-0", className)}
    >
      {variant === "ink" ? (
        <>
          <div data-slot="cursor-frame" />
          <div data-slot="cursor-dot" />
        </>
      ) : (
        <>
          <div data-slot="cursor-guide-x" />
          <div data-slot="cursor-guide-y" />
          <span ref={labelRef} data-slot="cursor-label" />
        </>
      )}
    </div>
  );
}
