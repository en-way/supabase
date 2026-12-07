"use client";

import { useCallback, useEffect, useRef } from "react";
import type React from "react";
import { getActiveMotionLevel } from "@/lib/motionPref";
import {
  hasActiveDictionaryPopover,
  hasActiveModalOrPopover,
} from "@/hooks/useKeyboardGuard";

export interface UseQuestionSwipeOptions {
  disabled?: boolean;
  /** Allow horizontal swipe inside a role="dialog" modal while still yielding to DictionaryPopover. */
  allowWhenModalOpen?: boolean;
  canGoPrev: boolean;
  canGoNext: boolean;
  onPrev: () => void;
  onNext: () => void;
  thresholdPx?: number;
  velocityThreshold?: number;
}

function isEditableOrScrollableHorizontal(target: EventTarget | null): boolean {
  if (!(target instanceof Element)) return false;
  if (
    target.closest("input, textarea, select, [contenteditable='true'], [data-no-swipe='true']")
  ) {
    return true;
  }
  let node: HTMLElement | null = target instanceof HTMLElement ? target : target.parentElement;
  let depth = 0;
  while (node && depth < 6) {
    if (node.scrollWidth - node.clientWidth > 8) {
      const ovX = window.getComputedStyle(node).overflowX;
      if (ovX === "auto" || ovX === "scroll") {
        return true;
      }
    }
    node = node.parentElement;
    depth++;
  }
  return false;
}

/**
 * Zero-rerender 1:1 follow-finger horizontal swipe hook for mobile question switching.
 * Drives GPU transform/opacity via direct DOM ref + requestAnimationFrame (0 React setState per move).
 */
export function useQuestionSwipe({
  disabled = false,
  allowWhenModalOpen = false,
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
    lastX: number;
    lastT: number;
    prevX: number;
    prevT: number;
    axis: "none" | "x" | "y";
    lastDx: number;
    startedOnButton: boolean;
  } | null>(null);
  const rafRef = useRef<number | null>(null);
  const postCommitRafRef = useRef<number | null>(null);
  const settleTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastHorizontalSwipeAtRef = useRef<number>(0);

  const stateRef = useRef({
    disabled,
    allowWhenModalOpen,
    canGoPrev,
    canGoNext,
    onPrev,
    onNext,
  });
  stateRef.current = {
    disabled,
    allowWhenModalOpen,
    canGoPrev,
    canGoNext,
    onPrev,
    onNext,
  };

  const isOverlayBlocking = () =>
    stateRef.current.allowWhenModalOpen
      ? hasActiveDictionaryPopover()
      : hasActiveModalOrPopover();

  const shouldSuppressClick = useCallback(() => {
    const now = typeof performance !== "undefined" ? performance.now() : Date.now();
    return now - lastHorizontalSwipeAtRef.current < 120;
  }, []);

  const clearInlineTransform = useCallback(() => {
    const el = swipeTargetRef.current;
    if (!el) return;
    el.style.transform = "";
    el.style.opacity = "";
    el.style.transition = "";
    el.style.willChange = "";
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

  useEffect(() => {
    if (disabled && startRef.current) {
      const hadAxisX = startRef.current.axis === "x";
      startRef.current = null;
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      if (hadAxisX) snapBack();
    }
  }, [disabled, snapBack]);

  useEffect(() => {
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
      if (postCommitRafRef.current !== null) cancelAnimationFrame(postCommitRafRef.current);
      if (settleTimerRef.current !== null) clearTimeout(settleTimerRef.current);
    };
  }, []);

  const handleSwipeTouchStart = useCallback((e: React.TouchEvent) => {
    if (stateRef.current.disabled || e.touches.length !== 1 || isOverlayBlocking()) {
      startRef.current = null;
      return;
    }
    if (isEditableOrScrollableHorizontal(e.target)) {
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
    if (postCommitRafRef.current !== null) {
      cancelAnimationFrame(postCommitRafRef.current);
      postCommitRafRef.current = null;
    }
    if (settleTimerRef.current !== null) {
      clearTimeout(settleTimerRef.current);
      settleTimerRef.current = null;
    }
    const now = performance.now();
    const startedOnButton = Boolean(
      e.target instanceof Element && e.target.closest("button, a")
    );
    startRef.current = {
      x: touch.clientX,
      y: touch.clientY,
      lastX: touch.clientX,
      lastT: now,
      prevX: touch.clientX,
      prevT: now,
      axis: "none",
      lastDx: 0,
      startedOnButton,
    };
  }, []);

  const handleSwipeTouchMove = useCallback(
    (e: React.TouchEvent) => {
      const st = startRef.current;
      if (!st || stateRef.current.disabled || e.touches.length !== 1) return;
      if (typeof window !== "undefined" && window.getSelection()?.toString().trim()) {
        const hadAxisX = st.axis === "x";
        startRef.current = null;
        if (rafRef.current !== null) {
          cancelAnimationFrame(rafRef.current);
          rafRef.current = null;
        }
        if (hadAxisX) snapBack();
        return;
      }

      const touch = e.touches[0];
      const now = performance.now();
      if (now - st.lastT >= 12) {
        st.prevX = st.lastX;
        st.prevT = st.lastT;
      }
      st.lastX = touch.clientX;
      st.lastT = now;

      const dx = touch.clientX - st.x;
      const dy = touch.clientY - st.y;

      if (st.axis === "none") {
        const minLockPx = st.startedOnButton ? 16 : 10;
        const axisRatio = st.startedOnButton ? 1.55 : 1.35;
        if (Math.abs(dx) < minLockPx && Math.abs(dy) < 10) return;
        if (Math.abs(dx) >= minLockPx && Math.abs(dx) > Math.abs(dy) * axisRatio) {
          st.axis = "x";
        } else if (Math.abs(dy) >= 10) {
          st.axis = "y";
          return;
        } else {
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
        // Always update opacity (reset to 1 at edge so reversing into edge never leaves opacity dimmed)
        el.style.opacity = atEdge
          ? "1"
          : Math.max(0.76, 1 - Math.abs(visualDx) / 520).toFixed(3);
      });
    },
    [snapBack]
  );

  const handleSwipeTouchEnd = useCallback(
    (e: React.TouchEvent) => {
      const st = startRef.current;
      startRef.current = null;
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      if (!st || st.axis !== "x") {
        return;
      }
      lastHorizontalSwipeAtRef.current =
        typeof performance !== "undefined" ? performance.now() : Date.now();
      if (stateRef.current.disabled || isOverlayBlocking()) {
        snapBack();
        return;
      }

      const touch = e.changedTouches[0];
      const dx = touch ? touch.clientX - st.x : st.lastDx;
      const now = performance.now();
      const recentFresh = now - st.lastT <= 100;
      const dt = Math.max(16, st.lastT - st.prevT);
      const recentVelocity = recentFresh ? Math.abs(st.lastX - st.prevX) / dt : 0;
      const committed =
        Math.abs(dx) >= thresholdPx ||
        (Math.abs(dx) >= 28 && recentVelocity >= velocityThreshold);

      const { canGoNext: hasNext, canGoPrev: hasPrev, onNext: goNext, onPrev: goPrev } =
        stateRef.current;

      if (committed && dx < 0 && hasNext) {
        // Clear inline styles after React commits the new keyed card to avoid 1-frame snap-back flash
        goNext();
        if (postCommitRafRef.current !== null) cancelAnimationFrame(postCommitRafRef.current);
        postCommitRafRef.current = requestAnimationFrame(() => {
          postCommitRafRef.current = null;
          clearInlineTransform();
        });
      } else if (committed && dx > 0 && hasPrev) {
        goPrev();
        if (postCommitRafRef.current !== null) cancelAnimationFrame(postCommitRafRef.current);
        postCommitRafRef.current = requestAnimationFrame(() => {
          postCommitRafRef.current = null;
          clearInlineTransform();
        });
      } else {
        snapBack();
      }
    },
    [clearInlineTransform, snapBack, thresholdPx, velocityThreshold]
  );

  const handleSwipeTouchCancel = useCallback(() => {
    const hadAxisX = startRef.current?.axis === "x";
    startRef.current = null;
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (hadAxisX) {
      lastHorizontalSwipeAtRef.current =
        typeof performance !== "undefined" ? performance.now() : Date.now();
      snapBack();
    }
  }, [snapBack]);

  return {
    swipeTargetRef,
    shouldSuppressClick,
    handleSwipeTouchStart,
    handleSwipeTouchMove,
    handleSwipeTouchEnd,
    handleSwipeTouchCancel,
  };
}
