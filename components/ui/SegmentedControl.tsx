"use client";

import React, { useEffect, useLayoutEffect, useRef, useState } from "react";

export interface SegmentedOption<T extends string> {
  value: T;
  label: React.ReactNode;
}

export interface SegmentedControlProps<T extends string> {
  value: T;
  onChange: (value: T) => void;
  options: Array<SegmentedOption<T>>;
  className?: string;
  size?: "sm" | "md";
  fullWidthOnMobile?: boolean;
}

export function SegmentedControl<T extends string>({
  value,
  onChange,
  options,
  className = "",
  size = "sm",
  fullWidthOnMobile = false,
}: SegmentedControlProps<T>) {
  const containerRef = useRef<HTMLDivElement>(null);
  const itemRefs = useRef<Map<string, HTMLButtonElement>>(new Map());
  const valueRef = useRef(value);
  valueRef.current = value;
  const [pill, setPill] = useState<{ left: number; width: number } | null>(null);

  const optionsSig = options.map((o) => o.value).join("|");

  const measurePill = () => {
    const container = containerRef.current;
    const activeEl = itemRefs.current.get(valueRef.current);
    if (!container || !activeEl) return;
    const nextLeft = activeEl.offsetLeft;
    const nextWidth = activeEl.offsetWidth;
    setPill((prev) =>
      prev && prev.left === nextLeft && prev.width === nextWidth
        ? prev
        : { left: nextLeft, width: nextWidth }
    );
  };

  useLayoutEffect(() => {
    measurePill();
  }, [value, optionsSig, size]);

  useEffect(() => {
    const container = containerRef.current;
    if (typeof ResizeObserver === "undefined" || !container) return;
    const ro = new ResizeObserver(measurePill);
    ro.observe(container);
    return () => ro.disconnect();
  }, []);

  return (
    <div
      ref={containerRef}
      role="tablist"
      className={`relative ${
        fullWidthOnMobile ? "flex w-full sm:inline-flex sm:w-auto" : "inline-flex"
      } items-center rounded-md bg-surface-2 p-1 border border-border [contain:layout_style] ${
        size === "sm" ? "min-h-10 sm:min-h-9" : ""
      } ${className}`}
    >
      {pill && (
        <span
          aria-hidden="true"
          className="absolute top-1 bottom-1 left-0 rounded-sm bg-brand shadow-1 pointer-events-none transition-[transform,width] duration-300 ease-spring will-change-transform"
          style={{
            width: pill.width,
            transform: `translate3d(${pill.left}px, 0, 0)`,
          }}
        />
      )}
      {options.map((opt) => {
        const active = opt.value === value;
        return (
          <button
            key={opt.value}
            ref={(el) => {
              if (el) itemRefs.current.set(opt.value, el);
              else itemRefs.current.delete(opt.value);
            }}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(opt.value)}
            className={`relative z-10 ${
              fullWidthOnMobile ? "flex-1 sm:flex-initial min-h-[34px] sm:min-h-[28px]" : ""
            } inline-flex items-center justify-center gap-1.5 rounded-sm font-semibold transition-colors duration-200 whitespace-nowrap ${
              size === "sm" ? "px-2.5 py-1 text-xs" : "px-3.5 py-1.5 text-xs sm:text-sm"
            } ${active ? "text-primary-fg" : "text-fg-muted hover:text-fg"}`}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}
