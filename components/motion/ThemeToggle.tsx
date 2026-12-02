"use client";

import React from "react";
import { Moon, Sun } from "lucide-react";
import { getActiveMotionLevel } from "@/lib/motionPref";

export function runViewTransition(
  applyDom: () => void,
  originEvent?: React.MouseEvent<HTMLElement>
): void {
  if (
    typeof document === "undefined" ||
    getActiveMotionLevel() === "off" ||
    !("startViewTransition" in document)
  ) {
    applyDom();
    return;
  }

  const x = originEvent?.clientX ?? window.innerWidth - 40;
  const y = originEvent?.clientY ?? 32;
  document.documentElement.style.setProperty("--theme-x", `${x}px`);
  document.documentElement.style.setProperty("--theme-y", `${y}px`);

  try {
    (
      document as Document & {
        startViewTransition: (cb: () => void) => { finished: Promise<void> };
      }
    ).startViewTransition(applyDom);
  } catch {
    applyDom();
  }
}

export function toggleThemeWithTransition(
  nextIsDark: boolean,
  applyDom: (isDark: boolean) => void,
  originEvent?: React.MouseEvent<HTMLElement>
): void {
  runViewTransition(() => applyDom(nextIsDark), originEvent);
}

export function ThemeToggleButton({
  isDark,
  onToggle,
  className = "",
}: {
  isDark: boolean;
  onToggle: (e: React.MouseEvent<HTMLButtonElement>) => void;
  className?: string;
}) {
  return (
    <button
      type="button"
      onClick={onToggle}
      title={isDark ? "切换为暖白浅色模式" : "切换为深邃暗色模式"}
      aria-label={isDark ? "切换为暖白浅色模式" : "切换为深邃暗色模式"}
      className={`group relative p-2 rounded-md border border-border bg-surface text-fg-muted hover:text-fg hover:border-primary/40 hover:bg-surface-2 shadow-1 active:scale-[0.94] transition-[transform,background-color,border-color,color] duration-200 ease-spring ${className}`}
    >
      {isDark ? (
        <Sun className="w-4 h-4 text-warning transition-transform duration-300 ease-bounce-subtle group-hover:rotate-45" />
      ) : (
        <Moon className="w-4 h-4 text-primary transition-transform duration-300 ease-bounce-subtle group-hover:-rotate-12" />
      )}
    </button>
  );
}
