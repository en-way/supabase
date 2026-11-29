import { useEffect } from "react";

let activeLockCount = 0;
let savedBodyOverflow = "";

/**
 * Locks document.body vertical scrolling while a modal or mobile bottom drawer is open.
 * Uses reference counting so nested overlays never prematurely unlock or trap overflow.
 */
export function useBodyScrollLock(locked: boolean): void {
  useEffect(() => {
    if (!locked) return;
    if (activeLockCount === 0) {
      savedBodyOverflow = document.body.style.overflow;
      document.body.style.overflow = "hidden";
    }
    activeLockCount += 1;
    return () => {
      activeLockCount = Math.max(0, activeLockCount - 1);
      if (activeLockCount === 0) {
        document.body.style.overflow = savedBodyOverflow;
      }
    };
  }, [locked]);
}
