"use client";

import React, { useEffect, useId, useState } from "react";
import { getActiveMotionLevel } from "@/lib/motionPref";

export type RingTone = "brand" | "success" | "warning" | "danger" | "coral" | "sky";

export interface RingProgressProps {
  value: number;
  max?: number;
  size?: number;
  strokeWidth?: number;
  tone?: RingTone;
  trackClassName?: string;
  className?: string;
  children?: React.ReactNode;
}

const GRADIENT_STOPS: Record<RingTone, [string, string]> = {
  brand: ["rgb(var(--primary))", "rgb(var(--accent-violet))"],
  success: ["rgb(var(--success))", "rgb(var(--accent-sky))"],
  warning: ["rgb(var(--warning))", "rgb(var(--accent-coral))"],
  danger: ["rgb(var(--danger))", "rgb(var(--accent-coral))"],
  coral: ["rgb(var(--accent-coral))", "rgb(var(--accent-violet))"],
  sky: ["rgb(var(--accent-sky))", "rgb(var(--primary))"],
};

export function RingProgress({
  value,
  max = 100,
  size = 88,
  strokeWidth = 7,
  tone = "brand",
  trackClassName = "stroke-surface-3",
  className = "",
  children,
}: RingProgressProps) {
  const rawId = useId();
  const gradId = `enway-ring-${rawId.replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const safeMax = max > 0 ? max : 100;
  const pct = Math.max(0, Math.min(100, (value / safeMax) * 100));
  const [renderedPct, setRenderedPct] = useState<number>(0);

  useEffect(() => {
    if (getActiveMotionLevel() === "off") {
      setRenderedPct(pct);
      return;
    }
    let raf2 = 0;
    const raf1 = window.requestAnimationFrame(() => {
      raf2 = window.requestAnimationFrame(() => {
        setRenderedPct(pct);
      });
    });
    return () => {
      window.cancelAnimationFrame(raf1);
      if (raf2) window.cancelAnimationFrame(raf2);
    };
  }, [pct]);

  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference * (1 - renderedPct / 100);
  const [stopA, stopB] = GRADIENT_STOPS[tone];

  return (
    <div
      className={`relative inline-flex items-center justify-center shrink-0 ${className}`}
      style={{ width: size, height: size }}
      role="progressbar"
      aria-valuenow={Math.round(pct)}
      aria-valuemin={0}
      aria-valuemax={100}
    >
      <svg width={size} height={size} className="-rotate-90" aria-hidden="true">
        <defs>
          <linearGradient id={gradId} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor={stopA} />
            <stop offset="100%" stopColor={stopB} />
          </linearGradient>
        </defs>
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          strokeWidth={strokeWidth}
          className={trackClassName}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={`url(#${gradId})`}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          style={{
            transition: "stroke-dashoffset 800ms cubic-bezier(0.16, 1, 0.3, 1)",
          }}
        />
      </svg>
      {children && (
        <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
          {children}
        </div>
      )}
    </div>
  );
}
