"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type React from "react";
import { getActiveMotionLevel } from "@/lib/motionPref";

export interface UseResizableSheetOptions {
  open: boolean;
  onClose: () => void;
  defaultHeightVh?: number;
  minHeightVh?: number;
  maxHeightVh?: number;
  halfSnapVh?: number;
  expandedSnapVh?: number;
  dismissBelowVh?: number;
  onHaptic?: () => void;
}

/**
 * Native-feeling resizable bottom sheet engine with 0 React re-renders during drag:
 * - Free vertical drag resize between minHeightVh (35%) and maxHeightVh (92%)
 * - Supports both Touch and Pointer/Mouse dragging on the top handle bar
 * - Supports pull-down from the top of the scroll container (scrollTop <= 0)
 * - Fast flick snaps to expanded (88%) or half (52%) or dismisses smoothly
 * - Slow release rests at exact custom height (or dismisses if dragged below 30%)
 * - Double-tap handle / button toggles half <-> expanded cleanly
 */
export function useResizableSheet({
  open,
  onClose,
  defaultHeightVh = 62,
  minHeightVh = 35,
  maxHeightVh = 92,
  halfSnapVh = 52,
  expandedSnapVh = 88,
  dismissBelowVh = 30,
  onHaptic,
}: UseResizableSheetOptions) {
  const [heightVh, setHeightVh] = useState(defaultHeightVh);
  const heightVhRef = useRef(defaultHeightVh);
  heightVhRef.current = heightVh;

  const panelRef = useRef<HTMLDivElement | null>(null);
  const backdropRef = useRef<HTMLDivElement | null>(null);
  const rafRef = useRef<number | null>(null);
  const settleTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const dismissTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isDismissingRef = useRef(false);
  const lastTapTimeRef = useRef(0);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  const onHapticRef = useRef(onHaptic);
  onHapticRef.current = onHaptic;

  const dragRef = useRef<{
    active: boolean;
    startY: number;
    startHeightPx: number;
    lastY: number;
    lastT: number;
    prevY: number;
    prevT: number;
    pointerId: number | null;
    fromScrollArea: boolean;
  } | null>(null);

  const clearTimers = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (settleTimerRef.current !== null) {
      clearTimeout(settleTimerRef.current);
      settleTimerRef.current = null;
    }
    if (dismissTimerRef.current !== null) {
      clearTimeout(dismissTimerRef.current);
      dismissTimerRef.current = null;
    }
  }, []);

  useEffect(() => clearTimers, [clearTimers]);

  useEffect(() => {
    if (!open) {
      clearTimers();
      dragRef.current = null;
      isDismissingRef.current = false;
      if (panelRef.current) {
        panelRef.current.style.transform = "";
        panelRef.current.style.transition = "";
      }
      if (backdropRef.current) {
        backdropRef.current.style.opacity = "";
        backdropRef.current.style.transition = "";
      }
    }
  }, [open, clearTimers]);

  const animateToHeightVh = useCallback((targetVh: number) => {
    const clamped = Math.max(minHeightVh, Math.min(maxHeightVh, Math.round(targetVh)));
    heightVhRef.current = clamped;
    setHeightVh(clamped);

    const panel = panelRef.current;
    const backdrop = backdropRef.current;
    if (!panel) return;

    if (getActiveMotionLevel() === "off") {
      panel.style.transition = "";
      panel.style.transform = "";
      panel.style.height = `${clamped}dvh`;
      if (backdrop) {
        backdrop.style.transition = "";
        backdrop.style.opacity = "";
      }
      return;
    }

    panel.style.transition =
      "height 260ms cubic-bezier(0.16, 1, 0.3, 1), transform 220ms cubic-bezier(0.16, 1, 0.3, 1)";
    panel.style.height = `${clamped}dvh`;
    panel.style.transform = "";
    if (backdrop) {
      backdrop.style.transition = "opacity 200ms ease-out";
      backdrop.style.opacity = "";
    }

    if (settleTimerRef.current !== null) clearTimeout(settleTimerRef.current);
    settleTimerRef.current = setTimeout(() => {
      settleTimerRef.current = null;
      if (panelRef.current) {
        panelRef.current.style.transition = "";
        panelRef.current.style.willChange = "";
      }
      if (backdropRef.current) {
        backdropRef.current.style.transition = "";
      }
    }, 280);
  }, [minHeightVh, maxHeightVh]);

  const dismissSmoothly = useCallback(() => {
    if (isDismissingRef.current) return;
    isDismissingRef.current = true;
    onHapticRef.current?.();

    const panel = panelRef.current;
    const backdrop = backdropRef.current;
    if (getActiveMotionLevel() === "off" || !panel) {
      isDismissingRef.current = false;
      onCloseRef.current();
      return;
    }

    panel.style.transition = "transform 210ms cubic-bezier(0.2, 0.8, 0.2, 1)";
    panel.style.transform = "translate3d(0, 100%, 0)";
    if (backdrop) {
      backdrop.style.transition = "opacity 200ms ease-out";
      backdrop.style.opacity = "0";
    }
    if (dismissTimerRef.current !== null) clearTimeout(dismissTimerRef.current);
    dismissTimerRef.current = setTimeout(() => {
      dismissTimerRef.current = null;
      isDismissingRef.current = false;
      onCloseRef.current();
    }, 210);
  }, []);

  const toggleExpand = useCallback(() => {
    const nextVh = heightVhRef.current >= 72 ? halfSnapVh : expandedSnapVh;
    onHapticRef.current?.();
    animateToHeightVh(nextVh);
  }, [halfSnapVh, expandedSnapVh, animateToHeightVh]);

  const startDrag = useCallback((clientY: number, pointerId: number | null, fromScrollArea: boolean) => {
    if (isDismissingRef.current) return;
    if (settleTimerRef.current !== null) {
      clearTimeout(settleTimerRef.current);
      settleTimerRef.current = null;
    }
    const vh = typeof window !== "undefined" ? window.innerHeight || 800 : 800;
    const currentPx = panelRef.current?.getBoundingClientRect().height || (heightVhRef.current / 100) * vh;
    const now = performance.now();
    dragRef.current = {
      active: true,
      startY: clientY,
      startHeightPx: currentPx,
      lastY: clientY,
      lastT: now,
      prevY: clientY,
      prevT: now,
      pointerId,
      fromScrollArea,
    };
  }, []);

  const moveDrag = useCallback((clientY: number) => {
    const d = dragRef.current;
    if (!d || !d.active || isDismissingRef.current) return;

    const now = performance.now();
    if (now - d.lastT >= 12) {
      d.prevY = d.lastY;
      d.prevT = d.lastT;
    }
    d.lastY = clientY;
    d.lastT = now;

    const vh = typeof window !== "undefined" ? window.innerHeight || 800 : 800;
    const deltaY = clientY - d.startY; // positive = dragging down, negative = dragging up
    const rawHeightPx = d.startHeightPx - deltaY;
    const minPx = (minHeightVh / 100) * vh;
    const maxPx = (maxHeightVh / 100) * vh;

    if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    rafRef.current = requestAnimationFrame(() => {
      rafRef.current = null;
      const panel = panelRef.current;
      const backdrop = backdropRef.current;
      if (!panel) return;
      panel.style.willChange = "height, transform";
      panel.style.transition = "none";

      if (rawHeightPx >= minPx) {
        const clampedPx = Math.min(maxPx, rawHeightPx);
        panel.style.height = `${Math.round(clampedPx)}px`;
        panel.style.transform = "";
        if (backdrop) {
          backdrop.style.transition = "none";
          backdrop.style.opacity = "";
        }
      } else {
        // Below minHeight: hold at minHeight and smoothly translate downward toward dismiss
        const overflowDown = minPx - rawHeightPx;
        panel.style.height = `${Math.round(minPx)}px`;
        panel.style.transform = `translate3d(0, ${Math.round(overflowDown)}px, 0)`;
        if (backdrop) {
          backdrop.style.transition = "none";
          backdrop.style.opacity = String(Math.max(0.15, 1 - overflowDown / 260));
        }
      }
    });
  }, [minHeightVh, maxHeightVh]);

  const endDrag = useCallback(() => {
    const d = dragRef.current;
    dragRef.current = null;
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (!d || !d.active || isDismissingRef.current) return;

    const vh = typeof window !== "undefined" ? window.innerHeight || 800 : 800;
    const deltaY = d.lastY - d.startY;
    const dt = Math.max(16, d.lastT - d.prevT);
    const velocityY = (d.lastY - d.prevY) / dt; // px/ms; >0 downward, <0 upward
    const finalHeightPx = d.startHeightPx - deltaY;
    const finalVh = (finalHeightPx / vh) * 100;

    // Detect double-tap on handle (minimal movement)
    if (!d.fromScrollArea && Math.abs(deltaY) < 6) {
      const now = performance.now();
      if (now - lastTapTimeRef.current < 320) {
        lastTapTimeRef.current = 0;
        toggleExpand();
        return;
      }
      lastTapTimeRef.current = now;
      return;
    }

    // Fast upward flick -> snap to expanded
    if (velocityY <= -0.48 && deltaY < -20) {
      onHapticRef.current?.();
      animateToHeightVh(expandedSnapVh);
      return;
    }

    // Fast downward flick -> collapse from high to half, or dismiss from half/low
    if (velocityY >= 0.48 && deltaY > 24) {
      const startVh = (d.startHeightPx / vh) * 100;
      if (startVh >= 70 && finalVh > dismissBelowVh) {
        onHapticRef.current?.();
        animateToHeightVh(halfSnapVh);
      } else {
        dismissSmoothly();
      }
      return;
    }

    // Dragged below dismiss threshold -> dismiss
    if (finalVh < dismissBelowVh) {
      dismissSmoothly();
      return;
    }

    // Otherwise stay at the user's chosen height (free placement within min..max)
    animateToHeightVh(finalVh);
  }, [animateToHeightVh, dismissBelowVh, dismissSmoothly, expandedSnapVh, halfSnapVh, toggleExpand]);

  // Unified Pointer handlers for the top grab handle (works on both touch mobile and mouse desktop)
  const handlePointerDown = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      // Ignore taps on interactive buttons inside header (zoom in/out, expand toggle)
      if ((e.target as HTMLElement).closest("button")) return;
      if (e.button !== 0 && e.pointerType === "mouse") return;
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {}
      startDrag(e.clientY, e.pointerId, false);
    },
    [startDrag]
  );

  const handlePointerMove = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (!dragRef.current?.active || dragRef.current.pointerId !== e.pointerId) return;
      moveDrag(e.clientY);
    },
    [moveDrag]
  );

  const handlePointerUp = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (!dragRef.current?.active || dragRef.current.pointerId !== e.pointerId) return;
      try {
        e.currentTarget.releasePointerCapture(e.pointerId);
      } catch {}
      endDrag();
    },
    [endDrag]
  );

  const handlePointerCancel = useCallback(() => {
    if (!dragRef.current?.active) return;
    endDrag();
  }, [endDrag]);

  // Optional pull-down-from-top gesture on scroll body when scrollTop === 0
  const scrollPullStartYRef = useRef<number | null>(null);
  const handleScrollTouchStart = useCallback(
    (e: React.TouchEvent<HTMLDivElement>) => {
      if (e.touches.length !== 1) return;
      if (e.currentTarget.scrollTop <= 1) {
        scrollPullStartYRef.current = e.touches[0].clientY;
      } else {
        scrollPullStartYRef.current = null;
      }
    },
    []
  );

  const handleScrollTouchMove = useCallback(
    (e: React.TouchEvent<HTMLDivElement>) => {
      if (scrollPullStartYRef.current === null || e.touches.length !== 1) return;
      const y = e.touches[0].clientY;
      const dy = y - scrollPullStartYRef.current;
      if (!dragRef.current?.active) {
        if (dy > 10 && e.currentTarget.scrollTop <= 1) {
          startDrag(scrollPullStartYRef.current, null, true);
          moveDrag(y);
        } else if (dy < -6) {
          scrollPullStartYRef.current = null;
        }
      } else {
        moveDrag(y);
      }
    },
    [startDrag, moveDrag]
  );

  const handleScrollTouchEnd = useCallback(() => {
    scrollPullStartYRef.current = null;
    if (dragRef.current?.active && dragRef.current.fromScrollArea) {
      endDrag();
    }
  }, [endDrag]);

  return {
    panelRef,
    backdropRef,
    heightVh,
    isExpanded: heightVh >= 72,
    toggleExpand,
    handlePointerDown,
    handlePointerMove,
    handlePointerUp,
    handlePointerCancel,
    handleScrollTouchStart,
    handleScrollTouchMove,
    handleScrollTouchEnd,
  };
}
