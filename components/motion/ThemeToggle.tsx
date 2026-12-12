"use client";

import React from "react";
import { flushSync } from "react-dom";
import { Moon, Sun } from "lucide-react";
import { getActiveMotionLevel } from "@/lib/motionPref";

type ViewTransitionLike = {
  ready?: Promise<void>;
  finished?: Promise<void>;
  skipTransition?: () => void;
};

let activeViewTransition: ViewTransitionLike | null = null;

export function runViewTransition(
  applyDom: () => void,
  originEvent?: React.MouseEvent<HTMLElement>
): void {
  const commit = () => {
    try {
      flushSync(applyDom);
    } catch {
      applyDom();
    }
  };

  if (
    typeof document === "undefined" ||
    getActiveMotionLevel() === "off" ||
    !("startViewTransition" in document)
  ) {
    applyDom();
    return;
  }

  // Cancel any in-flight transition cleanly before starting a new one (prevents rapid-click AbortError)
  if (activeViewTransition) {
    try {
      activeViewTransition.skipTransition?.();
    } catch {}
    activeViewTransition = null;
  }

  // Derive ripple center: keyboard Enter/Space produces clientX=0, clientY=0 -> fall back to button center
  let x = window.innerWidth - 40;
  let y = 32;
  if (originEvent) {
    if (originEvent.clientX !== 0 || originEvent.clientY !== 0) {
      x = originEvent.clientX;
      y = originEvent.clientY;
    } else if (originEvent.currentTarget) {
      const rect = originEvent.currentTarget.getBoundingClientRect();
      x = rect.left + rect.width / 2;
      y = rect.top + rect.height / 2;
    }
  }

  const root = document.documentElement;
  root.style.setProperty("--theme-x", `${Math.round(x)}px`);
  root.style.setProperty("--theme-y", `${Math.round(y)}px`);
  // Disable body/header CSS color transitions during snapshot capture so ::view-transition-new(root) captures final colors at t=0
  root.classList.add("theme-switching");

  try {
    const vt = (
      document as Document & {
        startViewTransition: (cb: () => void) => ViewTransitionLike;
      }
    ).startViewTransition(commit);

    activeViewTransition = vt;
    vt.ready?.catch(() => {});
    vt.finished
      ?.catch(() => {})
      .finally(() => {
        if (activeViewTransition === vt) {
          activeViewTransition = null;
          root.classList.remove("theme-switching");
        }
      });
  } catch {
    root.classList.remove("theme-switching");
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
      title={isDark ? "切换为浅色模式" : "切换为深色模式"}
      aria-label={isDark ? "切换为浅色模式" : "切换为深色模式"}
      className={`group relative w-9 h-9 inline-flex items-center justify-center p-0 rounded-md border border-border bg-surface text-fg-muted hover:text-fg hover:border-primary/40 hover:bg-surface-2 shadow-1 active:scale-[0.94] transition-[transform,background-color,border-color,color] duration-200 ease-spring shrink-0 ${className}`}
    >
      {isDark ? (
        <Sun className="w-4 h-4 text-warning transition-transform duration-300 ease-bounce-subtle group-hover:rotate-45" />
      ) : (
        <Moon className="w-4 h-4 text-primary transition-transform duration-300 ease-bounce-subtle group-hover:-rotate-12" />
      )}
    </button>
  );
}
