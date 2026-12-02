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

function formatNum(val: number, decimals: number): string {
  return decimals > 0 ? val.toFixed(decimals) : Math.round(val).toLocaleString("en-US");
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
  const currentValRef = useRef<number>(safeTarget);
  const hasMountedRef = useRef(false);
  const [formatted, setFormatted] = useState<string>(() =>
    formatNum(safeTarget, decimals)
  );

  useEffect(() => {
    const startVal = hasMountedRef.current ? currentValRef.current : 0;
    hasMountedRef.current = true;

    if (getActiveMotionLevel() === "off" || durationMs <= 0) {
      currentValRef.current = safeTarget;
      setFormatted(formatNum(safeTarget, decimals));
      return;
    }

    const diff = safeTarget - startVal;
    if (Math.abs(diff) < 0.0001) {
      currentValRef.current = safeTarget;
      setFormatted(formatNum(safeTarget, decimals));
      return;
    }

    let rafId = 0;
    const startTime = performance.now();
    let lastFormatted = formatNum(startVal, decimals);
    setFormatted(lastFormatted);

    const step = (now: number) => {
      const progress = Math.min(1, (now - startTime) / durationMs);
      const eased = 1 - Math.pow(1 - progress, 3);
      const next = progress < 1 ? startVal + diff * eased : safeTarget;
      currentValRef.current = next;

      const nextStr = formatNum(next, decimals);
      if (nextStr !== lastFormatted) {
        lastFormatted = nextStr;
        setFormatted(nextStr);
      }

      if (progress < 1) {
        rafId = window.requestAnimationFrame(step);
      }
    };

    rafId = window.requestAnimationFrame(step);
    return () => {
      window.cancelAnimationFrame(rafId);
    };
  }, [safeTarget, decimals, durationMs]);

  return (
    <span className={`font-mono tabular-nums ${className}`}>
      {prefix}
      {formatted}
      {suffix}
    </span>
  );
}
