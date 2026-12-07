"use client";

import { useCallback, useEffect, useRef } from "react";
import type React from "react";
import { getActiveMotionLevel } from "@/lib/motionPref";

export interface UseDrawerSwipeOptions {
  open?: boolean;
  thresholdY?: number;
  velocityThreshold?: number;
  ratio?: number;
  dismissDelayMs?: number;
  onDismissHaptic?: () => void;
}

/**
 * Zero-rerender downward swipe-to-dismiss hook for bottom sheets/drawers.
 * - Drives GPU transform & backdrop opacity via direct DOM refs + requestAnimationFrame.
 * - Sets `skipExit` when dismissed via swipe so `useMountTransition` unmounts immediately
 *   with zero double-exit pop-back flash.
 * - Excludes interactive buttons, locks swipe axis cleanly, and leaves inline transform
 *   unset when idle so CSS open/close keyframes play cleanly.
 */
export function useDrawerSwipe(options: UseDrawerSwipeOptions = {}) {
  const {
    open = true,
    thresholdY = 92,
    velocityThreshold = 0.45,
    ratio = 1.5,
    dismissDelayMs = 200,
    onDismissHaptic,
  } = options;

  const panelRef = useRef<HTMLDivElement | null>(null);
  const backdropRef = useRef<HTMLDivElement | null>(null);
  const dismissedBySwipeRef = useRef(false);

  // Reset swipe-dismiss flag immediately when re-opening
  if (open && dismissedBySwipeRef.current) {
    dismissedBySwipeRef.current = false;
  }

  const touchStartRef = useRef<{
    x: number;
    y: number;
    lastY: number;
    lastT: number;
    prevY: number;
    prevT: number;
    axis: "none" | "y" | "x";
  } | null>(null);
  const isDismissingRef = useRef(false);
  const rafRef = useRef<number | null>(null);
  const resetTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const dismissTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const hapticRef = useRef(onDismissHaptic);
  hapticRef.current = onDismissHaptic;

  const clearTimers = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (resetTimerRef.current !== null) {
      clearTimeout(resetTimerRef.current);
      resetTimerRef.current = null;
    }
    if (dismissTimerRef.current !== null) {
      clearTimeout(dismissTimerRef.current);
      dismissTimerRef.current = null;
    }
  }, []);

  const clearInlineStyles = useCallback(() => {
    if (panelRef.current) {
      panelRef.current.style.transform = "";
      panelRef.current.style.transition = "";
      panelRef.current.style.willChange = "";
    }
    if (backdropRef.current) {
      backdropRef.current.style.opacity = "";
      backdropRef.current.style.transition = "";
    }
  }, []);

  useEffect(() => {
    if (!open) {
      const wasDismissing = isDismissingRef.current;
      clearTimers();
      touchStartRef.current = null;
      isDismissingRef.current = false;
      if (wasDismissing) {
        dismissedBySwipeRef.current = true;
      }
      // Only clear inline styles when NOT dismissed by swipe (swipe-dismiss unmounts immediately)
      if (!dismissedBySwipeRef.current) {
        clearInlineStyles();
      }
    }
  }, [open, clearTimers, clearInlineStyles]);

  useEffect(() => clearTimers, [clearTimers]);

  const handleDrawerTouchStart = useCallback((e: React.TouchEvent) => {
    if (isDismissingRef.current || e.touches.length !== 1) return;
    if (e.target instanceof Element && e.target.closest("button, a, input, select, textarea")) {
      return;
    }
    if (resetTimerRef.current !== null) {
      clearTimeout(resetTimerRef.current);
      resetTimerRef.current = null;
    }
    const touch = e.touches[0];
    const now = performance.now();
    touchStartRef.current = {
      x: touch.clientX,
      y: touch.clientY,
      lastY: touch.clientY,
      lastT: now,
      prevY: touch.clientY,
      prevT: now,
      axis: "none",
    };
  }, []);

  const handleDrawerTouchMove = useCallback((e: React.TouchEvent) => {
    const st = touchStartRef.current;
    if (!st || isDismissingRef.current || e.touches.length !== 1) return;
    const touch = e.touches[0];
    const now = performance.now();
    if (now - st.lastT >= 12) {
      st.prevY = st.lastY;
      st.prevT = st.lastT;
    }
    st.lastY = touch.clientY;
    st.lastT = now;

    const deltaX = touch.clientX - st.x;
    const deltaY = touch.clientY - st.y;

    if (st.axis === "none") {
      if (Math.abs(deltaX) < 6 && Math.abs(deltaY) < 6) return;
      if (deltaY > 0 && deltaY >= Math.abs(deltaX)) {
        st.axis = "y";
      } else {
        st.axis = "x";
        return;
      }
    }

    if (st.axis !== "y") return;

    const offset = Math.max(0, Math.round(deltaY));
    if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    rafRef.current = requestAnimationFrame(() => {
      rafRef.current = null;
      if (panelRef.current) {
        panelRef.current.style.willChange = "transform";
        panelRef.current.style.transition = "none";
        panelRef.current.style.transform = `translate3d(0, ${offset}px, 0)`;
      }
      if (backdropRef.current) {
        backdropRef.current.style.transition = "none";
        backdropRef.current.style.opacity = String(Math.max(0.15, 1 - offset / 340));
      }
    });
  }, []);

  const snapBack = useCallback(() => {
    if (getActiveMotionLevel() === "off") {
      clearInlineStyles();
      return;
    }
    if (panelRef.current) {
      panelRef.current.style.transition = "transform 220ms cubic-bezier(0.16, 1, 0.3, 1)";
      panelRef.current.style.transform = "translate3d(0, 0, 0)";
    }
    if (backdropRef.current) {
      backdropRef.current.style.transition = "opacity 200ms ease-out";
      backdropRef.current.style.opacity = "1";
    }
    if (resetTimerRef.current !== null) clearTimeout(resetTimerRef.current);
    resetTimerRef.current = setTimeout(() => {
      resetTimerRef.current = null;
      clearInlineStyles();
    }, 230);
  }, [clearInlineStyles]);

  const handleDrawerTouchEnd = useCallback(
    (e: React.TouchEvent, onClose: () => void) => {
      const st = touchStartRef.current;
      touchStartRef.current = null;
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      if (!st || isDismissingRef.current || st.axis !== "y") return;

      const touch = e.changedTouches[0];
      if (!touch) {
        snapBack();
        return;
      }
      const deltaX = touch.clientX - st.x;
      const deltaY = touch.clientY - st.y;
      const now = performance.now();
      const fresh = now - st.lastT <= 100;
      const dt = Math.max(16, st.lastT - st.prevT);
      const velocityY = fresh ? (st.lastY - st.prevY) / dt : 0;

      const shouldDismiss =
        (deltaY >= thresholdY && deltaY > Math.abs(deltaX) * ratio) ||
        (deltaY >= 40 && velocityY >= velocityThreshold && deltaY > Math.abs(deltaX));

      if (shouldDismiss) {
        hapticRef.current?.();
        isDismissingRef.current = true;
        if (getActiveMotionLevel() === "off") {
          isDismissingRef.current = false;
          dismissedBySwipeRef.current = true;
          clearInlineStyles();
          onClose();
          return;
        }
        if (panelRef.current) {
          panelRef.current.style.transition = `transform ${dismissDelayMs}ms cubic-bezier(0.2, 0.8, 0.2, 1)`;
          panelRef.current.style.transform = "translate3d(0, 100%, 0)";
        }
        if (backdropRef.current) {
          backdropRef.current.style.transition = `opacity ${dismissDelayMs}ms ease-out`;
          backdropRef.current.style.opacity = "0";
        }
        if (dismissTimerRef.current !== null) clearTimeout(dismissTimerRef.current);
        dismissTimerRef.current = setTimeout(() => {
          dismissTimerRef.current = null;
          isDismissingRef.current = false;
          dismissedBySwipeRef.current = true;
          onClose();
        }, dismissDelayMs);
      } else {
        snapBack();
      }
    },
    [thresholdY, ratio, velocityThreshold, dismissDelayMs, snapBack, clearInlineStyles]
  );

  const handleDrawerTouchCancel = useCallback(() => {
    const wasDragging = touchStartRef.current?.axis === "y";
    touchStartRef.current = null;
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (wasDragging && !isDismissingRef.current) {
      snapBack();
    }
  }, [snapBack]);

  return {
    panelRef,
    backdropRef,
    skipExit: dismissedBySwipeRef.current,
    handleDrawerTouchStart,
    handleDrawerTouchMove,
    handleDrawerTouchEnd,
    handleDrawerTouchCancel,
  };
}
