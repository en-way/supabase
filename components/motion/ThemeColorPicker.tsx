"use client";

import React, { useEffect, useState } from "react";
import { Check } from "lucide-react";
import {
  THEME_COLOR_OPTIONS,
  applyThemeColor,
  getActiveThemeColor,
  subscribeThemeColor,
  type ThemeColorId,
} from "@/lib/themeColor";
import { runViewTransition } from "@/components/motion/ThemeToggle";

export interface ThemeColorPickerProps {
  compact?: boolean;
  className?: string;
  onSelect?: (color: ThemeColorId) => void;
}

export function ThemeColorPicker({
  compact = false,
  className = "",
  onSelect,
}: ThemeColorPickerProps) {
  const [active, setActive] = useState<ThemeColorId>("emerald");

  useEffect(() => {
    setActive(getActiveThemeColor());
    return subscribeThemeColor(setActive);
  }, []);

  const handleChoose = (
    color: ThemeColorId,
    e: React.MouseEvent<HTMLButtonElement>
  ) => {
    if (color === active) {
      onSelect?.(color);
      return;
    }
    runViewTransition(() => {
      applyThemeColor(color, true);
      setActive(color);
    }, e);
    onSelect?.(color);
  };

  if (compact) {
    return (
      <div
        role="radiogroup"
        aria-label="主题配色选择"
        className={`inline-flex items-center gap-2 ${className}`}
      >
        {THEME_COLOR_OPTIONS.map((opt) => {
          const isSelected = active === opt.id;
          return (
            <button
              key={opt.id}
              type="button"
              role="radio"
              aria-checked={isSelected}
              aria-label={`切换主题色：${opt.label}`}
              title={`${opt.label} · ${opt.desc}`}
              onClick={(e) => handleChoose(opt.id, e)}
              className={`relative w-6 h-6 rounded-full ${opt.swatchClass} flex items-center justify-center transition-transform duration-200 ease-bounce-subtle active:scale-90 ${
                isSelected
                  ? "ring-2 ring-offset-2 ring-offset-surface ring-primary scale-110 shadow-1"
                  : "opacity-85 hover:opacity-100 hover:scale-105"
              }`}
            >
              {isSelected && (
                <Check className="w-3.5 h-3.5 text-primary-fg stroke-[2.75] animate-pop" />
              )}
            </button>
          );
        })}
      </div>
    );
  }

  return (
    <div
      role="radiogroup"
      aria-label="主题配色选择"
      className={`grid grid-cols-2 sm:grid-cols-5 gap-2.5 ${className}`}
    >
      {THEME_COLOR_OPTIONS.map((opt) => {
        const isSelected = active === opt.id;
        return (
          <button
            key={opt.id}
            type="button"
            role="radio"
            aria-checked={isSelected}
            onClick={(e) => handleChoose(opt.id, e)}
            className={`group flex items-center gap-2.5 p-2.5 rounded-lg border text-left transition-[transform,background-color,border-color,box-shadow] duration-200 ease-spring active:scale-[0.97] ${
              isSelected
                ? "bg-primary-soft border-primary/50 shadow-1"
                : "bg-surface border-border hover:border-primary/35 hover:bg-surface-2"
            }`}
          >
            <span
              className={`w-7 h-7 rounded-full shrink-0 ${opt.swatchClass} flex items-center justify-center shadow-1 transition-transform duration-200 group-hover:scale-105`}
            >
              {isSelected && (
                <Check className="w-3.5 h-3.5 text-primary-fg stroke-[2.75] animate-pop" />
              )}
            </span>
            <span className="min-w-0">
              <span
                className={`block text-xs font-bold truncate ${
                  isSelected ? "text-primary-soft-fg" : "text-fg"
                }`}
              >
                {opt.label}
              </span>
              <span className="block text-[10px] text-fg-subtle truncate">
                {opt.desc.slice(0, 6)}
              </span>
            </span>
          </button>
        );
      })}
    </div>
  );
}
