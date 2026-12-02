"use client";

import { useCallback, useEffect, useRef } from "react";
import type React from "react";
import { getActiveMotionLevel } from "@/lib/motionPref";

export interface UseQuestionSwipeOptions {
  disabled?: boolean;
  canGoPrev: boolean;
  canGoNext: boolean;
  onPrev: () => void;
  onNext: () => void;
  thresholdPx?: number;
  velocityThreshold?: number;
}

/**
 * Zero-rerender 1:1 follow-finger horizontal swipe hook for mobile question switching.
 * Drives GPU transform/opacity via direct DOM ref + requestAnimationFrame (0 React setState per move).
 */
export function useQuestionSwipe({
  disabled = false,
  canGoPrev,
  canGoNext,
  onPrev,
  onNext,
  thresholdPx = 56,
  velocityThreshold = 0.35,
}: UseQuestionSwipeOptions) {
  const swipeTargetRef = useRef<HTMLDivElement | null>(null);
  const startRef = useRef<{
    x: number;
    y: number;
    t: number;
    axis: "none" | "x" | "y";
    lastDx: number;
  } | null>(null);
  const rafRef = useRef<number | null>(null);
  const settleTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const stateRef = useRef({ disabled, canGoPrev, canGoNext, onPrev, onNext });
  stateRef.current = { disabled, canGoPrev, canGoNext, onPrev, onNext };

  const clearInlineTransform = useCallback(() => {
    const el = swipeTargetRef.current;
    if (!el) return;
    el.style.transform = "";
    el.style.opacity = "";
    el.style.transition = "";
    el.style.willChange = "";
  }, []);

  useEffect(() => {
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
      if (settleTimerRef.current !== null) clearTimeout(settleTimerRef.current);
    };
  }, []);

  const handleSwipeTouchStart = useCallback(
    (e: React.TouchEvent) => {
      if (stateRef.current.disabled || e.touches.length !== 1) {
        startRef.current = null;
        return;
      }
      const touch = e.touches[0];
      if (
        typeof window !== "undefined" &&
        (touch.clientX < 25 || touch.clientX > window.innerWidth - 25)
      ) {
        startRef.current = null;
        return;
      }
      if (settleTimerRef.current !== null) {
        clearTimeout(settleTimerRef.current);
        settleTimerRef.current = null;
      }
      startRef.current = {
        x: touch.clientX,
        y: touch.clientY,
        t: performance.now(),
        axis: "none",
        lastDx: 0,
      };
    },
    []
  );

  const handleSwipeTouchMove = useCallback((e: React.TouchEvent) => {
    const st = startRef.current;
    if (!st || stateRef.current.disabled || e.touches.length !== 1) return;
    if (typeof window !== "undefined" && window.getSelection()?.toString().trim()) {
      startRef.current = null;
      return;
    }

    const touch = e.touches[0];
    const dx = touch.clientX - st.x;
    const dy = touch.clientY - st.y;

    if (st.axis === "none") {
      if (Math.abs(dx) < 10 && Math.abs(dy) < 10) return;
      if (Math.abs(dx) > Math.abs(dy) * 1.35) {
        st.axis = "x";
      } else {
        st.axis = "y";
        return;
      }
    }

    if (st.axis !== "x") return;

    const { canGoNext: hasNext, canGoPrev: hasPrev } = stateRef.current;
    const atEdge = (dx < 0 && !hasNext) || (dx > 0 && !hasPrev);
    const visualDx = atEdge
      ? Math.sign(dx) * Math.min(44, Math.abs(dx) * 0.26)
      : Math.max(-140, Math.min(140, dx * 0.78));
    st.lastDx = dx;

    if (getActiveMotionLevel() === "off") return;

    if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    rafRef.current = requestAnimationFrame(() => {
      rafRef.current = null;
      const el = swipeTargetRef.current;
      if (!el) return;
      el.style.willChange = "transform, opacity";
      el.style.transition = "none";
      el.style.transform = `translate3d(${visualDx.toFixed(1)}px, 0, 0)`;
      if (!atEdge) {
        const opacity = Math.max(0.76, 1 - Math.abs(visualDx) / 520);
        el.style.opacity = opacity.toFixed(3);
      }
    });
  }, []);

  const snapBack = useCallback(() => {
    const el = swipeTargetRef.current;
    if (!el) return;
    if (getActiveMotionLevel() === "off") {
      clearInlineTransform();
      return;
    }
    el.style.transition =
      "transform 220ms cubic-bezier(0.16, 1, 0.3, 1), opacity 180ms ease-out";
    el.style.transform = "translate3d(0, 0, 0)";
    el.style.opacity = "1";
    if (settleTimerRef.current !== null) clearTimeout(settleTimerRef.current);
    settleTimerRef.current = setTimeout(() => {
      settleTimerRef.current = null;
      clearInlineTransform();
    }, 230);
  }, [clearInlineTransform]);

  const handleSwipeTouchEnd = useCallback(
    (e: React.TouchEvent) => {
      const st = startRef.current;
      startRef.current = null;
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      if (!st || st.axis !== "x") {
        clearInlineTransform();
        return;
      }

      const touch = e.changedTouches[0];
      const dx = touch ? touch.clientX - st.x : st.lastDx;
      const elapsed = Math.max(16, performance.now() - st.t);
      const velocity = Math.abs(dx) / elapsed;
      const committed =
        Math.abs(dx) >= thresholdPx || (Math.abs(dx) >= 28 && velocity >= velocityThreshold);

      const { canGoNext: hasNext, canGoPrev: hasPrev, onNext: goNext, onPrev: goPrev } =
        stateRef.current;

      if (committed && dx < 0 && hasNext) {
        clearInlineTransform();
        goNext();
      } else if (committed && dx > 0 && hasPrev) {
        clearInlineTransform();
        goPrev();
      } else {
        snapBack();
      }
    },
    [clearInlineTransform, snapBack, thresholdPx, velocityThreshold]
  );

  const handleSwipeTouchCancel = useCallback(() => {
    startRef.current = null;
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    snapBack();
  }, [snapBack]);

  return {
    swipeTargetRef,
    handleSwipeTouchStart,
    handleSwipeTouchMove,
    handleSwipeTouchEnd,
    handleSwipeTouchCancel,
  };
}
