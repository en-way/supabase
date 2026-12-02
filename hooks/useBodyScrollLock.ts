import { useEffect } from "react";

let activeLockCount = 0;
let savedBodyOverflow = "";
let savedBodyPaddingRight = "";

/**
 * Locks document.body vertical scrolling while a modal or mobile bottom drawer is open.
 * Uses reference counting so nested overlays never prematurely unlock, and compensates
 * desktop scrollbar width to prevent horizontal layout shift.
 */
export function useBodyScrollLock(locked: boolean): void {
  useEffect(() => {
    if (!locked) return;
    if (activeLockCount === 0) {
      savedBodyOverflow = document.body.style.overflow;
      savedBodyPaddingRight = document.body.style.paddingRight;
      const scrollbarWidth = window.innerWidth - document.documentElement.clientWidth;
      if (scrollbarWidth > 0) {
        const computedPr = parseFloat(window.getComputedStyle(document.body).paddingRight) || 0;
        document.body.style.paddingRight = `${computedPr + scrollbarWidth}px`;
      }
      document.body.style.overflow = "hidden";
    }
    activeLockCount += 1;
    return () => {
      activeLockCount = Math.max(0, activeLockCount - 1);
      if (activeLockCount === 0) {
        document.body.style.overflow = savedBodyOverflow;
        document.body.style.paddingRight = savedBodyPaddingRight;
      }
    };
  }, [locked]);
}
