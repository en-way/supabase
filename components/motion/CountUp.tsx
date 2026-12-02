"use client";

import { useEffect, useRef, useState } from "react";
import { getActiveMotionLevel } from "@/lib/motionPref";

export interface CountUpProps {
  value: number;
  decimals?: number;
  durationMs?: number;
  suffix?: string;
  prefix?: string;
  className?: string;
}

export function CountUp({
  value,
  decimals = 0,
  durationMs = 700,
  suffix = "",
  prefix = "",
  className = "",
}: CountUpProps) {
  const safeTarget = Number.isFinite(value) ? value : 0;
  const [display, setDisplay] = useState<number>(safeTarget);
  const prevRef = useRef<number>(0);

  useEffect(() => {
    if (getActiveMotionLevel() === "off" || durationMs <= 0) {
      prevRef.current = safeTarget;
      setDisplay(safeTarget);
      return;
    }
    const startVal = prevRef.current;
    const diff = safeTarget - startVal;
    if (Math.abs(diff) < 0.0001) {
      setDisplay(safeTarget);
      return;
    }

    let rafId = 0;
    const startTime = performance.now();

    const step = (now: number) => {
      const progress = Math.min(1, (now - startTime) / durationMs);
      const eased = 1 - Math.pow(1 - progress, 3);
      const next = startVal + diff * eased;
      setDisplay(next);
      if (progress < 1) {
        rafId = window.requestAnimationFrame(step);
      } else {
        prevRef.current = safeTarget;
        setDisplay(safeTarget);
      }
    };

    rafId = window.requestAnimationFrame(step);
    return () => {
      window.cancelAnimationFrame(rafId);
      prevRef.current = safeTarget;
    };
  }, [safeTarget, durationMs]);

  const formatted =
    decimals > 0
      ? display.toFixed(decimals)
      : Math.round(display).toLocaleString();

  return (
    <span className={`font-mono tabular-nums ${className}`}>
      {prefix}
      {formatted}
      {suffix}
    </span>
  );
}
