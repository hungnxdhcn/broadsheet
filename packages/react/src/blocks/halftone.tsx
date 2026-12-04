"use client";

import { useEffect, useRef } from "react";
import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

export type HalftoneProps = Omit<ComponentProps<"div">, "children">;

const STEP = 22;
const RADIUS = 170;

type Point = { x: number; y: number };

export function Halftone({ className, ...props }: HalftoneProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const element = canvasRef.current;
    const ctx = element?.getContext("2d");
    if (!element || !ctx) return;

    const canvas = element;
    const context = ctx;
    const root = document.documentElement;
    const fine = window.matchMedia("(hover: hover) and (pointer: fine)");
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    const dark = window.matchMedia("(prefers-color-scheme: dark)");
    let pointer: Point | undefined;
    let frame = 0;

    function draw() {
      frame = 0;
      const width = canvas.clientWidth;
      const height = canvas.clientHeight;
      if (!width || !height) return;

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const pixelsWide = Math.round(width * dpr);
      const pixelsHigh = Math.round(height * dpr);
      if (canvas.width !== pixelsWide) canvas.width = pixelsWide;
      if (canvas.height !== pixelsHigh) canvas.height = pixelsHigh;
      context.setTransform(pixelsWide / width, 0, 0, pixelsHigh / height, 0, 0);
      context.clearRect(0, 0, width, height);

      const styles = window.getComputedStyle(canvas);
      const muted = styles.getPropertyValue("--bs-content-muted").trim();
      const accent = styles.getPropertyValue("--bs-action-primary").trim();
      if (!muted || !accent) return;

      let local: Point | undefined;
      if (pointer && !reduced.matches && fine.matches) {
        const bounds = canvas.getBoundingClientRect();
        if (bounds.width && bounds.height) {
          local = {
            x: (pointer.x - bounds.left) * width / bounds.width,
            y: (pointer.y - bounds.top) * height / bounds.height,
          };
        }
      }

      const shift = reduced.matches ? 0 : (window.scrollY * 0.12) % STEP;
      let color = muted;
      context.fillStyle = color;
      for (let y = shift - STEP / 2; y < height + STEP / 2; y += STEP) {
        for (let x = STEP / 2; x < width + STEP / 2; x += STEP) {
          const proximity = local ? Math.max(0, 1 - Math.hypot(x - local.x, y - local.y) / RADIUS) : 0;
          const energy = proximity * proximity * (3 - 2 * proximity);
          const size = 2 + 7 * energy;
          const nextColor = energy > 0.45 ? accent : muted;
          if (nextColor !== color) {
            color = nextColor;
            context.fillStyle = color;
          }
          context.globalAlpha = 0.035 + 0.015 * energy;
          context.fillRect(x - size / 2, y - size / 2, size, size);
        }
      }
      context.globalAlpha = 1;
    }

    function schedule() {
      if (!frame) frame = window.requestAnimationFrame(draw);
    }

    function move(event: PointerEvent) {
      if (event.pointerType === "touch" || !fine.matches || reduced.matches) return;
      pointer = { x: event.clientX, y: event.clientY };
      schedule();
    }

    function resetPointer() {
      pointer = undefined;
      schedule();
    }

    const listeners = new AbortController();
    const options = { signal: listeners.signal, passive: true };
    window.addEventListener("pointermove", move, { ...options, capture: true });
    window.addEventListener("scroll", () => {
      if (!reduced.matches) schedule();
    }, { ...options, capture: true });
    window.addEventListener("resize", schedule, options);
    window.addEventListener("blur", resetPointer, options);
    root.addEventListener("pointerleave", (event) => {
      if (event.pointerType !== "touch" && pointer) resetPointer();
    }, options);
    fine.addEventListener("change", resetPointer, options);
    reduced.addEventListener("change", resetPointer, options);
    dark.addEventListener("change", schedule, options);

    const resize = new ResizeObserver(schedule);
    resize.observe(canvas);
    const theme = new MutationObserver(schedule);
    for (let ancestor: Element | null = canvas; ancestor; ancestor = ancestor.parentElement) {
      theme.observe(ancestor, { attributes: true, attributeFilter: ["data-theme"] });
    }

    return () => {
      listeners.abort();
      resize.disconnect();
      theme.disconnect();
      window.cancelAnimationFrame(frame);
    };
  }, []);

  return (
    <div {...props} data-slot="halftone" aria-hidden="true" className={cn("pointer-events-none absolute inset-0 overflow-hidden", className)}>
      <canvas ref={canvasRef} className="block size-full" />
    </div>
  );
}
