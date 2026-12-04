"use client";

import { Children, useState } from "react";
import type { ComponentProps, CSSProperties, ReactNode } from "react";
import { cn } from "@/lib/utils";
import { Button } from "./button";

export type MarqueeProps = Omit<ComponentProps<"div">, "children"> & {
  children: ReactNode;
  speed?: number;
  reverse?: boolean;
  pauseLabel?: string;
};

function makeInert(element: HTMLUListElement | null) {
  if (element) element.inert = true;
}

export function Marquee({ children, speed = 40, reverse, pauseLabel = "Pause ticker", className, style, ...props }: MarqueeProps) {
  const [paused, setPaused] = useState(false);
  const items = Children.map(children, (child) => child === null ? null : <li>{child}</li>);
  if (!items?.length) return null;

  const seconds = Number.isFinite(speed) && speed > 0 ? speed : 40;
  const marqueeStyle: CSSProperties & { "--bs-marquee-duration": string } = { ...style, "--bs-marquee-duration": `${seconds}s` };

  return (
    <div {...props} data-slot="marquee" data-paused={paused ? "" : undefined} data-reverse={reverse ? "" : undefined}
      className={cn("bs-marquee border-y border-line font-label text-label tracking-label uppercase text-content", className)}
      style={marqueeStyle}>
      <div className="bs-marquee-viewport">
        <div className="bs-marquee-track" data-slot="marquee-track">
          <ul className="bs-marquee-group" role="list">{items}</ul>
          <ul className="bs-marquee-group bs-marquee-copy" data-slot="marquee-copy" role="list" aria-hidden="true" ref={makeInert}>
            {items}
          </ul>
        </div>
      </div>
      <Button className="bs-marquee-pause" type="button" variant="secondary" size="sm" aria-pressed={paused} onClick={() => setPaused(!paused)}>
        {paused ? "Play ticker" : pauseLabel}
      </Button>
    </div>
  );
}
