import React from "react";

export interface ProgressBarProps {
  value: number;
  max?: number;
  tone?: "primary" | "success" | "warning" | "danger" | "sky" | "coral";
  shimmer?: boolean;
  className?: string;
}

const TONE_FILL: Record<NonNullable<ProgressBarProps["tone"]>, string> = {
  primary: "bg-brand",
  success: "bg-lime",
  warning: "bg-warm",
  danger: "bg-danger",
  sky: "bg-fresh",
  coral: "bg-warm",
};

export function ProgressBar({
  value,
  max = 100,
  tone = "primary",
  shimmer = true,
  className = "",
}: ProgressBarProps) {
  const safeMax = Number.isFinite(max) && max > 0 ? max : 100;
  const safeVal = Number.isFinite(value) ? value : 0;
  const pct = Math.max(0, Math.min(100, (safeVal / safeMax) * 100));
  const scaleX = pct / 100;

  return (
    <div
      role="progressbar"
      aria-valuenow={Math.round(pct)}
      aria-valuemin={0}
      aria-valuemax={100}
      className={`w-full h-2 rounded-full bg-surface-3 overflow-hidden ${className}`}
    >
      <div
        className={`h-full w-full rounded-full origin-left transition-transform duration-300 ease-spring ${TONE_FILL[tone]} ${
          shimmer && pct > 0 ? "progress-shimmer" : ""
        }`}
        style={{ transform: `scaleX(${scaleX})` }}
      />
    </div>
  );
}
