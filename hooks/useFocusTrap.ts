"use client";

import { useEffect, type RefObject } from "react";

const FOCUSABLE_SELECTOR =
  'a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])';

function getFocusableElements(container: HTMLElement): HTMLElement[] {
  return Array.from(container.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)).filter(
    (el) => el.offsetParent !== null && getComputedStyle(el).visibility !== "hidden"
  );
}

/**
 * Lightweight zero-dependency focus trap for modals & drawers:
 * - Saves trigger focus on open, moves focus inside the panel, wraps Tab/Shift+Tab,
 *   and restores previous focus when closed.
 */
export function useFocusTrap(
  open: boolean,
  containerRef: RefObject<HTMLElement | null>
): void {
  useEffect(() => {
    if (!open || typeof document === "undefined") return;

    const prevFocused = document.activeElement as HTMLElement | null;
    const container = containerRef.current;

    const rafId = requestAnimationFrame(() => {
      const el = containerRef.current;
      if (!el) return;
      if (el.contains(document.activeElement)) return;
      const focusables = getFocusableElements(el);
      if (focusables.length > 0) {
        focusables[0].focus({ preventScroll: true });
      } else {
        if (!el.hasAttribute("tabindex")) {
          el.setAttribute("tabindex", "-1");
        }
        el.focus({ preventScroll: true });
      }
    });

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key !== "Tab") return;
      const el = containerRef.current;
      if (!el) return;
      const focusables = getFocusableElements(el);
      if (focusables.length === 0) {
        e.preventDefault();
        return;
      }
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      const active = document.activeElement as HTMLElement | null;

      if (e.shiftKey) {
        if (!active || active === first || !el.contains(active)) {
          e.preventDefault();
          last.focus();
        }
      } else {
        if (!active || active === last || !el.contains(active)) {
          e.preventDefault();
          first.focus();
        }
      }
    };

    document.addEventListener("keydown", handleKeyDown, true);
    return () => {
      cancelAnimationFrame(rafId);
      document.removeEventListener("keydown", handleKeyDown, true);
      if (prevFocused && prevFocused.isConnected && (!container || !container.contains(prevFocused))) {
        try {
          prevFocused.focus({ preventScroll: true });
        } catch {}
      }
    };
  }, [open, containerRef]);
}
