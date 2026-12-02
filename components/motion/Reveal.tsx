"use client";

import React, { useEffect, useRef, useState } from "react";
import { getActiveMotionLevel } from "@/lib/motionPref";

export interface RevealProps extends React.HTMLAttributes<HTMLDivElement> {
  delayMs?: number;
  y?: number;
}

export function Reveal({
  delayMs = 0,
  y = 14,
  className = "",
  style,
  children,
  ...props
}: RevealProps) {
  const ref = useRef<HTMLDivElement>(null);
  const [phase, setPhase] = useState<"hidden" | "entering" | "settled">("hidden");

  useEffect(() => {
    if (getActiveMotionLevel() === "off" || typeof IntersectionObserver === "undefined") {
      setPhase("settled");
      return;
    }
    const node = ref.current;
    if (!node) {
      setPhase("settled");
      return;
    }

    let settleTimer: ReturnType<typeof setTimeout> | null = null;
    const revealNow = () => {
      setPhase("entering");
      settleTimer = setTimeout(() => {
        settleTimer = null;
        setPhase("settled");
      }, Math.max(0, delayMs) + 460);
    };

    const obs = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          revealNow();
          obs.disconnect();
        }
      },
      { rootMargin: "0px 0px -8px 0px", threshold: 0 }
    );
    obs.observe(node);

    return () => {
      obs.disconnect();
      if (settleTimer !== null) clearTimeout(settleTimer);
    };
  }, [delayMs]);

  const motionStyle: React.CSSProperties =
    phase === "settled"
      ? {}
      : {
          transitionProperty: "opacity, transform",
          transitionDuration: "420ms",
          transitionTimingFunction: "cubic-bezier(0.16, 1, 0.3, 1)",
          transitionDelay: `${delayMs}ms`,
          opacity: phase === "entering" ? 1 : 0,
          transform: phase === "entering" ? "translate3d(0, 0, 0)" : `translate3d(0, ${y}px, 0)`,
        };

  return (
    <div ref={ref} style={{ ...motionStyle, ...style }} className={className} {...props}>
      {children}
    </div>
  );
}
