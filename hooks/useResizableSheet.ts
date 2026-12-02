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
 * 120fps pure-GPU resizable bottom sheet engine with 0 layout reflows during drag:
 * - On drag start, anchors panel to `maxHeightVh` and drives visible height purely via
 *   GPU `translate3d(0, offsetY, 0)` while counter-translating the bottom footer bar so
 *   the CTA button remains flush at viewport bottom without reflowing reading prose.
 * - On release, springs to target offset via GPU transform, then commits exact `dvh` height once.
 * - On swipe-dismiss, sets `skipExit = true` so `useMountTransition` unmounts immediately
 *   with zero double-exit pop-back flash.
 * - Guards against micro-jitter taps, stale release velocity, text selection, and horizontal scroll.
 */
export function useResizableSheet({
  open,
  onClose,
  defaultHeightVh = 62,
  minHeightVh = 35,
  maxHeightVh = 85,
  halfSnapVh = 50,
  expandedSnapVh = 85,
  dismissBelowVh = 30,
  onHaptic,
}: UseResizableSheetOptions) {
  const [heightVh, setHeightVh] = useState(defaultHeightVh);
  const heightVhRef = useRef(defaultHeightVh);
  heightVhRef.current = heightVh;

  const panelRef = useRef<HTMLDivElement | null>(null);
  const footerRef = useRef<HTMLDivElement | null>(null);
  const backdropRef = useRef<HTMLDivElement | null>(null);
  const dismissedBySwipeRef = useRef(false);

  if (open && dismissedBySwipeRef.current) {
    dismissedBySwipeRef.current = false;
  }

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
    engaged: boolean;
    startY: number;
    startHeightPx: number;
    maxPx: number;
    minPx: number;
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

  const clearDragTransforms = useCallback(() => {
    if (panelRef.current) {
      panelRef.current.style.transform = "";
      panelRef.current.style.transition = "";
      panelRef.current.style.willChange = "";
    }
    if (footerRef.current) {
      footerRef.current.style.transform = "";
      footerRef.current.style.transition = "";
      footerRef.current.style.willChange = "";
    }
    if (backdropRef.current) {
      backdropRef.current.style.opacity = "";
      backdropRef.current.style.transition = "";
    }
  }, []);

  useEffect(() => clearTimers, [clearTimers]);

  useEffect(() => {
    if (!open) {
      clearTimers();
      dragRef.current = null;
      isDismissingRef.current = false;
      if (!dismissedBySwipeRef.current) {
        clearDragTransforms();
        if (panelRef.current) {
          panelRef.current.style.height = `${heightVhRef.current}dvh`;
        }
      }
    }
  }, [open, clearTimers, clearDragTransforms]);

  const commitHeightSmoothly = useCallback(
    (targetVh: number, fromGpuDrag: boolean, maxPxForDrag?: number) => {
      const clamped = Math.max(minHeightVh, Math.min(maxHeightVh, Math.round(targetVh)));
      heightVhRef.current = clamped;
      setHeightVh(clamped);

      const panel = panelRef.current;
      const footer = footerRef.current;
      const backdrop = backdropRef.current;
      if (!panel) return;

      if (getActiveMotionLevel() === "off") {
        clearDragTransforms();
        panel.style.height = `${clamped}dvh`;
        return;
      }

      if (fromGpuDrag && typeof maxPxForDrag === "number") {
        const vh = typeof window !== "undefined" ? window.innerHeight || 800 : 800;
        const targetPx = (clamped / 100) * vh;
        const targetOffsetY = Math.max(0, Math.round(maxPxForDrag - targetPx));

        panel.style.transition = "transform 250ms cubic-bezier(0.16, 1, 0.3, 1)";
        panel.style.transform = `translate3d(0, ${targetOffsetY}px, 0)`;
        if (footer) {
          footer.style.transition = "transform 250ms cubic-bezier(0.16, 1, 0.3, 1)";
          footer.style.transform = `translate3d(0, ${-targetOffsetY}px, 0)`;
        }
        if (backdrop) {
          backdrop.style.transition = "opacity 200ms ease-out";
          backdrop.style.opacity = "";
        }

        if (settleTimerRef.current !== null) clearTimeout(settleTimerRef.current);
        settleTimerRef.current = setTimeout(() => {
          settleTimerRef.current = null;
          if (panelRef.current) {
            panelRef.current.style.transition = "none";
            panelRef.current.style.height = `${clamped}dvh`;
            panelRef.current.style.transform = "";
            panelRef.current.style.willChange = "";
          }
          if (footerRef.current) {
            footerRef.current.style.transition = "";
            footerRef.current.style.transform = "";
            footerRef.current.style.willChange = "";
          }
          if (backdropRef.current) {
            backdropRef.current.style.transition = "";
          }
          requestAnimationFrame(() => {
            if (panelRef.current) panelRef.current.style.transition = "";
          });
        }, 260);
        return;
      }

      // Button/double-tap toggle when not mid-drag
      panel.style.transition = "height 260ms cubic-bezier(0.16, 1, 0.3, 1)";
      panel.style.height = `${clamped}dvh`;
      if (settleTimerRef.current !== null) clearTimeout(settleTimerRef.current);
      settleTimerRef.current = setTimeout(() => {
        settleTimerRef.current = null;
        if (panelRef.current) {
          panelRef.current.style.transition = "";
          panelRef.current.style.willChange = "";
        }
      }, 280);
    },
    [minHeightVh, maxHeightVh, clearDragTransforms]
  );

  const dismissSmoothly = useCallback(() => {
    if (isDismissingRef.current) return;
    isDismissingRef.current = true;
    onHapticRef.current?.();

    const panel = panelRef.current;
    const backdrop = backdropRef.current;
    if (getActiveMotionLevel() === "off" || !panel) {
      isDismissingRef.current = false;
      dismissedBySwipeRef.current = true;
      clearDragTransforms();
      onCloseRef.current();
      return;
    }

    panel.style.transition = "transform 200ms cubic-bezier(0.2, 0.8, 0.2, 1)";
    panel.style.transform = "translate3d(0, 100%, 0)";
    if (backdrop) {
      backdrop.style.transition = "opacity 190ms ease-out";
      backdrop.style.opacity = "0";
    }
    if (dismissTimerRef.current !== null) clearTimeout(dismissTimerRef.current);
    dismissTimerRef.current = setTimeout(() => {
      dismissTimerRef.current = null;
      isDismissingRef.current = false;
      dismissedBySwipeRef.current = true;
      onCloseRef.current();
    }, 200);
  }, [clearDragTransforms]);

  const toggleExpand = useCallback(() => {
    const nextVh = heightVhRef.current >= 70 ? halfSnapVh : expandedSnapVh;
    onHapticRef.current?.();
    commitHeightSmoothly(nextVh, false);
  }, [halfSnapVh, expandedSnapVh, commitHeightSmoothly]);

  const startDrag = useCallback(
    (clientY: number, pointerId: number | null, fromScrollArea: boolean) => {
      if (isDismissingRef.current) return;
      if (settleTimerRef.current !== null) {
        clearTimeout(settleTimerRef.current);
        settleTimerRef.current = null;
      }
      const vh = typeof window !== "undefined" ? window.innerHeight || 800 : 800;
      const maxPx = (maxHeightVh / 100) * vh;
      const minPx = (minHeightVh / 100) * vh;
      const currentPx =
        panelRef.current?.getBoundingClientRect().height || (heightVhRef.current / 100) * vh;
      const now = performance.now();
      dragRef.current = {
        active: true,
        engaged: false,
        startY: clientY,
        startHeightPx: Math.min(maxPx, Math.max(minPx, currentPx)),
        maxPx,
        minPx,
        lastY: clientY,
        lastT: now,
        prevY: clientY,
        prevT: now,
        pointerId,
        fromScrollArea,
      };
    },
    [maxHeightVh, minHeightVh]
  );

  const engageGpuDragIfNeeded = useCallback((d: NonNullable<typeof dragRef.current>) => {
    if (d.engaged) return;
    d.engaged = true;
    const panel = panelRef.current;
    const footer = footerRef.current;
    if (!panel) return;
    const initialOffset = Math.max(0, Math.round(d.maxPx - d.startHeightPx));
    panel.style.willChange = "transform";
    panel.style.transition = "none";
    panel.style.height = `${Math.round(d.maxPx)}px`;
    panel.style.transform = `translate3d(0, ${initialOffset}px, 0)`;
    if (footer) {
      footer.style.willChange = "transform";
      footer.style.transition = "none";
      footer.style.transform = `translate3d(0, ${-initialOffset}px, 0)`;
    }
  }, []);

  const moveDrag = useCallback(
    (clientY: number) => {
      const d = dragRef.current;
      if (!d || !d.active || isDismissingRef.current) return;

      const now = performance.now();
      if (now - d.lastT >= 12) {
        d.prevY = d.lastY;
        d.prevT = d.lastT;
      }
      d.lastY = clientY;
      d.lastT = now;

      const deltaY = clientY - d.startY;
      if (!d.engaged && Math.abs(deltaY) < 6) {
        return; // Ignore micro-jitter during tap/double-tap
      }

      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
      rafRef.current = requestAnimationFrame(() => {
        rafRef.current = null;
        const cur = dragRef.current;
        if (!cur || !cur.active) return;
        engageGpuDragIfNeeded(cur);

        const panel = panelRef.current;
        const footer = footerRef.current;
        const backdrop = backdropRef.current;
        if (!panel) return;

        const rawHeightPx = cur.startHeightPx - deltaY;
        const maxOffsetForMin = cur.maxPx - cur.minPx;
        const offsetY = Math.max(0, Math.round(cur.maxPx - rawHeightPx));

        panel.style.transform = `translate3d(0, ${offsetY}px, 0)`;

        if (footer) {
          // Keep footer pinned to viewport bottom while resizing; once below minHeight, let entire sheet slide out together
          const footerCompensate = -Math.min(offsetY, Math.round(maxOffsetForMin));
          footer.style.transform = `translate3d(0, ${footerCompensate}px, 0)`;
        }

        if (backdrop) {
          backdrop.style.transition = "none";
          if (offsetY > maxOffsetForMin) {
            const overflowDown = offsetY - maxOffsetForMin;
            backdrop.style.opacity = String(Math.max(0.15, 1 - overflowDown / 260));
          } else {
            backdrop.style.opacity = "";
          }
        }
      });
    },
    [engageGpuDragIfNeeded]
  );

  const endDrag = useCallback(() => {
    const d = dragRef.current;
    dragRef.current = null;
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (!d || !d.active || isDismissingRef.current) return;

    const deltaY = d.lastY - d.startY;

    // Pure tap / double-tap (never engaged GPU drag)
    if (!d.engaged) {
      if (!d.fromScrollArea && Math.abs(deltaY) < 6) {
        const now = performance.now();
        if (now - lastTapTimeRef.current < 320) {
          lastTapTimeRef.current = 0;
          toggleExpand();
          return;
        }
        lastTapTimeRef.current = now;
      }
      return;
    }

    const vh = typeof window !== "undefined" ? window.innerHeight || 800 : 800;
    const now = performance.now();
    const freshVelocity = now - d.lastT <= 100;
    const dt = Math.max(16, d.lastT - d.prevT);
    const velocityY = freshVelocity ? (d.lastY - d.prevY) / dt : 0;
    const finalHeightPx = d.startHeightPx - deltaY;
    const finalVh = (finalHeightPx / vh) * 100;

    // Fast upward flick -> snap to expanded
    if (velocityY <= -0.48 && deltaY < -20) {
      onHapticRef.current?.();
      commitHeightSmoothly(expandedSnapVh, true, d.maxPx);
      return;
    }

    // Fast downward flick -> collapse from high to half, or dismiss from half/low
    if (velocityY >= 0.48 && deltaY > 24) {
      const startVh = (d.startHeightPx / vh) * 100;
      if (startVh >= 68 && finalVh > dismissBelowVh) {
        onHapticRef.current?.();
        commitHeightSmoothly(halfSnapVh, true, d.maxPx);
      } else {
        dismissSmoothly();
      }
      return;
    }

    // Dragged below dismiss threshold -> dismiss smoothly
    if (finalVh < dismissBelowVh) {
      dismissSmoothly();
      return;
    }

    // Free placement within [minHeightVh, maxHeightVh]
    commitHeightSmoothly(finalVh, true, d.maxPx);
  }, [
    commitHeightSmoothly,
    dismissBelowVh,
    dismissSmoothly,
    expandedSnapVh,
    halfSnapVh,
    toggleExpand,
  ]);

  const handlePointerDown = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if ((e.target as HTMLElement | null)?.closest("button, a, input")) return;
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

  // Pull-down from scrollTop <= 1 in passage body (guarded against text selection & horizontal gestures)
  const scrollPullStartRef = useRef<{ x: number; y: number } | null>(null);
  const handleScrollTouchStart = useCallback((e: React.TouchEvent<HTMLDivElement>) => {
    if (e.touches.length !== 1) return;
    if (typeof window !== "undefined" && window.getSelection()?.toString().trim()) {
      scrollPullStartRef.current = null;
      return;
    }
    if (e.currentTarget.scrollTop <= 1) {
      scrollPullStartRef.current = { x: e.touches[0].clientX, y: e.touches[0].clientY };
    } else {
      scrollPullStartRef.current = null;
    }
  }, []);

  const handleScrollTouchMove = useCallback(
    (e: React.TouchEvent<HTMLDivElement>) => {
      const start = scrollPullStartRef.current;
      if (!start || e.touches.length !== 1) return;
      if (typeof window !== "undefined" && window.getSelection()?.toString().trim()) {
        scrollPullStartRef.current = null;
        return;
      }
      const touch = e.touches[0];
      const dx = touch.clientX - start.x;
      const dy = touch.clientY - start.y;

      if (!dragRef.current?.active) {
        if (dy > 10 && dy > Math.abs(dx) * 1.5 && e.currentTarget.scrollTop <= 1) {
          // Anchor at current touch.clientY to prevent 10px jump on engage
          startDrag(touch.clientY, null, true);
        } else if (dy < -6 || Math.abs(dx) > 12) {
          scrollPullStartRef.current = null;
        }
      } else {
        // Only allow downward shrink/dismiss from scroll body (prevent fighting native scroll up)
        if (dy < 0) {
          return;
        }
        moveDrag(touch.clientY);
      }
    },
    [startDrag, moveDrag]
  );

  const handleScrollTouchEnd = useCallback(() => {
    scrollPullStartRef.current = null;
    if (dragRef.current?.active && dragRef.current.fromScrollArea) {
      endDrag();
    }
  }, [endDrag]);

  return {
    panelRef,
    footerRef,
    backdropRef,
    heightVh,
    isExpanded: heightVh >= 70,
    skipExit: dismissedBySwipeRef.current,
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
