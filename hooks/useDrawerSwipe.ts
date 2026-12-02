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
 * Drives GPU transform & backdrop opacity via direct DOM refs + requestAnimationFrame.
 * Leaves inline transform unset when idle so CSS open/close keyframe animations play cleanly.
 */
export function useDrawerSwipe(options: UseDrawerSwipeOptions = {}) {
  const {
    open = true,
    thresholdY = 92,
    velocityThreshold = 0.45,
    ratio = 1.6,
    dismissDelayMs = 200,
    onDismissHaptic,
  } = options;

  const panelRef = useRef<HTMLDivElement | null>(null);
  const backdropRef = useRef<HTMLDivElement | null>(null);

  const touchStartRef = useRef<{ x: number; y: number; t: number; dragging: boolean } | null>(null);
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
      clearTimers();
      touchStartRef.current = null;
      isDismissingRef.current = false;
      clearInlineStyles();
    }
  }, [open, clearTimers, clearInlineStyles]);

  useEffect(() => clearTimers, [clearTimers]);

  const handleDrawerTouchStart = useCallback((e: React.TouchEvent) => {
    if (isDismissingRef.current || e.touches.length !== 1) return;
    if (resetTimerRef.current !== null) {
      clearTimeout(resetTimerRef.current);
      resetTimerRef.current = null;
    }
    const touch = e.touches[0];
    touchStartRef.current = {
      x: touch.clientX,
      y: touch.clientY,
      t: performance.now(),
      dragging: false,
    };
  }, []);

  const handleDrawerTouchMove = useCallback((e: React.TouchEvent) => {
    const st = touchStartRef.current;
    if (!st || isDismissingRef.current || e.touches.length !== 1) return;
    const touch = e.touches[0];
    const deltaX = touch.clientX - st.x;
    const deltaY = touch.clientY - st.y;

    if (deltaY > 4 && deltaY >= Math.abs(deltaX)) {
      st.dragging = true;
      const offset = Math.round(deltaY);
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
          backdropRef.current.style.opacity = String(Math.max(0.18, 1 - offset / 340));
        }
      });
    } else if (st.dragging && deltaY <= 0) {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
      rafRef.current = requestAnimationFrame(() => {
        rafRef.current = null;
        if (panelRef.current) {
          panelRef.current.style.transform = "translate3d(0, 0, 0)";
        }
        if (backdropRef.current) {
          backdropRef.current.style.opacity = "1";
        }
      });
    }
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
      if (!st || isDismissingRef.current || !st.dragging) return;

      const touch = e.changedTouches[0];
      if (!touch) {
        snapBack();
        return;
      }
      const deltaX = touch.clientX - st.x;
      const deltaY = touch.clientY - st.y;
      const elapsed = Math.max(16, performance.now() - st.t);
      const velocityY = deltaY / elapsed;

      const shouldDismiss =
        (deltaY >= thresholdY && deltaY > Math.abs(deltaX) * ratio) ||
        (deltaY >= 40 && velocityY >= velocityThreshold && deltaY > Math.abs(deltaX));

      if (shouldDismiss) {
        hapticRef.current?.();
        isDismissingRef.current = true;
        if (getActiveMotionLevel() === "off") {
          isDismissingRef.current = false;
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
          onClose();
        }, dismissDelayMs);
      } else {
        snapBack();
      }
    },
    [thresholdY, ratio, velocityThreshold, dismissDelayMs, snapBack, clearInlineStyles]
  );

  const handleDrawerTouchCancel = useCallback(() => {
    touchStartRef.current = null;
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (!isDismissingRef.current) {
      snapBack();
    }
  }, [snapBack]);

  return {
    panelRef,
    backdropRef,
    handleDrawerTouchStart,
    handleDrawerTouchMove,
    handleDrawerTouchEnd,
    handleDrawerTouchCancel,
  };
}
