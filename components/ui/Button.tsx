"use client";

import React, { useCallback } from "react";
import { Loader2 } from "lucide-react";
import { getActiveMotionLevel } from "@/lib/motionPref";

export type ButtonVariant = "primary" | "accent" | "secondary" | "ghost" | "danger";
export type ButtonSize = "sm" | "md";

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary:
    "bg-brand text-primary-fg shadow-brand hover:shadow-brand-lg hover:-translate-y-0.5 border border-transparent btn-sheen",
  accent:
    "bg-warm text-primary-fg shadow-coral hover:-translate-y-0.5 border border-transparent btn-sheen",
  secondary:
    "bg-surface text-fg border border-border hover:bg-surface-2 hover:border-primary/40 shadow-1",
  ghost:
    "bg-transparent text-fg-muted border border-transparent hover:bg-primary-soft/60 hover:text-primary",
  danger:
    "bg-danger text-primary-fg hover:opacity-95 border border-transparent shadow-coral hover:-translate-y-0.5",
};

const SIZE_CLASSES: Record<ButtonSize, string> = {
  sm: "min-h-10 sm:min-h-9 px-3.5 py-1.5 text-xs gap-1.5",
  md: "min-h-11 sm:min-h-10 px-4 py-2 text-xs sm:text-sm gap-2",
};

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
}

export function Button({
  variant = "primary",
  size = "md",
  loading = false,
  disabled,
  className = "",
  children,
  type = "button",
  onPointerDown,
  ...props
}: ButtonProps) {
  const handlePointerDown = useCallback(
    (e: React.PointerEvent<HTMLButtonElement>) => {
      onPointerDown?.(e);
      if (
        disabled ||
        loading ||
        e.button !== 0 ||
        getActiveMotionLevel() !== "full"
      ) {
        return;
      }
      const btn = e.currentTarget;
      const rect = btn.getBoundingClientRect();
      const sizePx = Math.max(rect.width, rect.height);
      const offsetX = e.clientX - rect.left - sizePx / 2;
      const offsetY = e.clientY - rect.top - sizePx / 2;

      window.requestAnimationFrame(() => {
        if (!btn.isConnected) return;
        const span = document.createElement("span");
        span.setAttribute("aria-hidden", "true");
        span.className = "enway-ripple";
        span.style.left = `${offsetX}px`;
        span.style.top = `${offsetY}px`;
        span.style.width = `${sizePx}px`;
        span.style.height = `${sizePx}px`;
        btn.appendChild(span);

        let timerId: ReturnType<typeof setTimeout> | null = null;
        const cleanup = () => {
          if (timerId !== null) {
            clearTimeout(timerId);
            timerId = null;
          }
          if (span.parentNode) span.parentNode.removeChild(span);
        };
        span.addEventListener("animationend", cleanup, { once: true });
        timerId = setTimeout(cleanup, 460);
      });
    },
    [disabled, loading, onPointerDown]
  );

  return (
    <button
      type={type}
      disabled={disabled || loading}
      onPointerDown={handlePointerDown}
      className={`relative overflow-hidden inline-flex items-center justify-center rounded-md font-semibold transition-[transform,opacity,background-color,border-color,color] duration-200 ease-spring active:scale-[0.97] disabled:opacity-50 disabled:cursor-not-allowed disabled:translate-y-0 ${VARIANT_CLASSES[variant]} ${SIZE_CLASSES[size]} ${className}`}
      {...props}
    >
      {loading && <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />}
      {children}
    </button>
  );
}

export interface IconButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
}

export function IconButton({
  variant = "secondary",
  size = "sm",
  className = "",
  children,
  type = "button",
  ...props
}: IconButtonProps) {
  const iconSize = size === "sm" ? "w-10 h-10 sm:w-9 sm:h-9" : "w-11 h-11 sm:w-10 sm:h-10";
  return (
    <button
      type={type}
      className={`inline-flex items-center justify-center rounded-md transition-[transform,opacity,background-color,border-color,color] duration-200 ease-spring active:scale-[0.94] disabled:opacity-50 disabled:cursor-not-allowed ${VARIANT_CLASSES[variant]} ${iconSize} ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}
