import React from "react";

export type CardAccent = "brand" | "violet" | "coral" | "lime" | "sky";

const ACCENT_BAR_CLASSES: Record<CardAccent, string> = {
  brand: "bg-brand",
  violet: "bg-brand-wide",
  coral: "bg-warm",
  lime: "bg-lime",
  sky: "bg-fresh",
};

export interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  interactive?: boolean;
  accent?: CardAccent;
}

export function Card({
  interactive = false,
  accent,
  className = "",
  children,
  ...props
}: CardProps) {
  return (
    <div
      className={`relative bg-surface text-fg border border-border rounded-lg shadow-card ${
        accent ? "overflow-hidden" : ""
      } ${interactive ? "card-vivid-hover" : ""} ${className}`}
      {...props}
    >
      {accent && (
        <div
          aria-hidden="true"
          className={`absolute top-0 inset-x-0 h-[3px] ${ACCENT_BAR_CLASSES[accent]}`}
        />
      )}
      {children}
    </div>
  );
}

export function Panel({
  className = "",
  children,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={`bg-surface-2 text-fg border border-border rounded-lg ${className}`}
      {...props}
    >
      {children}
    </div>
  );
}
