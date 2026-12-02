import React from "react";

export type BadgeTone =
  | "neutral"
  | "primary"
  | "brand"
  | "violet"
  | "coral"
  | "lime"
  | "sky"
  | "success"
  | "danger"
  | "warning"
  | "info";

const TONE_CLASSES: Record<BadgeTone, string> = {
  neutral: "bg-surface-2 text-fg-muted border-border",
  primary: "bg-primary-soft text-primary-soft-fg border-primary/25",
  brand: "bg-brand text-primary-fg border-transparent shadow-1",
  violet: "bg-accent-violet-soft text-accent-violet-strong border-accent-violet/25",
  coral: "bg-accent-coral-soft text-accent-coral-strong border-accent-coral/25",
  lime: "bg-accent-lime-soft text-accent-lime-strong border-accent-lime/25",
  sky: "bg-accent-sky-soft text-accent-sky-strong border-accent-sky/25",
  success: "bg-success-soft text-success border-success/25",
  danger: "bg-danger-soft text-danger border-danger/25",
  warning: "bg-warning-soft text-warning border-warning/25",
  info: "bg-info-soft text-info border-info/25",
};

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  tone?: BadgeTone;
}

export function Badge({
  tone = "neutral",
  className = "",
  children,
  ...props
}: BadgeProps) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-sm border px-2 py-0.5 text-[11px] font-semibold leading-normal transition-colors duration-200 ${TONE_CLASSES[tone]} ${className}`}
      {...props}
    >
      {children}
    </span>
  );
}
