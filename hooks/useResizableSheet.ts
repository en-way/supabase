"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import type React from "react";
import { getActiveMotionLevel } from "@/lib/motionPref";

export interface UseResizableSheetOptions {
  open: boolean;
  onClose: () => void;
  panelHeightVh?: number;
  defaultVisibleVh?: number;
  minVisibleVh?: number;
  maxVisibleVh?: number;
  halfSnapVh?: number;
  expandedSnapVh?: number;
  dismissBelowVh?: number;
  onHaptic?: () => void;
}

/**
 * 120fps pure-GPU continuous resizable bottom sheet engine:
 * - Panel DOM height stays fixed at `panelHeightVh` (92dvh) FOREVER — zero CSS `height` mutation!
 * - Visible sheet height is controlled exclusively via GPU `translate3d(0, offsetY, 0)` on `panelRef`,
 *   with inverse `translate3d(0, -offsetY, 0)` on `footerRef` so the bottom action bar stays flush
 *   at the viewport edge at every single pixel from 24% to 92% screen height.
 * - Release in [24%, 92%] rests at the EXACT finger release position (zero snap-away, zero jump!).
 * - Supports both native TouchEvents (120Hz unthrottled on iOS/Android) and MouseEvents (desktop).
 */
export function useResizableSheet({
  open,
  onClose,
  panelHeightVh = 92,
  defaultVisibleVh = 58,
  minVisibleVh = 24,
  maxVisibleVh = 92,
  halfSnapVh = 50,
  expandedSnapVh = 90,
  dismissBelowVh = 19,
  onHaptic,
}: UseResizableSheetOptions) {
  const [isExpanded, setIsExpanded] = useState(defaultVisibleVh >= 72);
  const visibleVhRef = useRef(defaultVisibleVh);
  const currentOffsetYRef = useRef(0);

  const panelRef = useRef<HTMLDivElement | null>(null);
  const footerRef = useRef<HTMLDivElement | null>(null);
  const scrollBodyRef = useRef<HTMLDivElement | null>(null);
  const backdropRef = useRef<HTMLDivElement | null>(null);
  const dismissedBySwipeRef = useRef(false);

  if (open && dismissedBySwipeRef.current) {
    dismissedBySwipeRef.current = false;
  }

  const rafRef = useRef<number | null>(null);
  const animTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const dismissTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const mouseCleanupRef = useRef<(() => void) | null>(null);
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
    startOffsetY: number;
    panelH: number;
    maxResizeOffsetY: number;
    lastY: number;
    lastT: number;
    prevY: number;
    prevT: number;
    fromScrollArea: boolean;
  } | null>(null);

  const clearTimers = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (animTimerRef.current !== null) {
      clearTimeout(animTimerRef.current);
      animTimerRef.current = null;
    }
    if (dismissTimerRef.current !== null) {
      clearTimeout(dismissTimerRef.current);
      dismissTimerRef.current = null;
    }
    if (mouseCleanupRef.current) {
      mouseCleanupRef.current();
      mouseCleanupRef.current = null;
    }
  }, []);

  useEffect(() => clearTimers, [clearTimers]);

  const getPanelMetrics = useCallback(() => {
    const vh =
      typeof window !== "undefined"
        ? Math.round(window.visualViewport?.height || window.innerHeight || 800)
        : 800;
    const panelH =
      panelRef.current?.offsetHeight || Math.round((panelHeightVh / 100) * vh);
    const minPx = (minVisibleVh / 100) * vh;
    const maxPx = Math.min(panelH, (maxVisibleVh / 100) * vh);
    const minOffsetY = Math.max(0, Math.round(panelH - maxPx));
    const maxResizeOffsetY = Math.max(minOffsetY, Math.round(panelH - minPx));
    return { vh, panelH, minOffsetY, maxResizeOffsetY };
  }, [panelHeightVh, minVisibleVh, maxVisibleVh]);

  const vhToOffsetY = useCallback(
    (targetVh: number) => {
      const { vh, panelH, minOffsetY, maxResizeOffsetY } = getPanelMetrics();
      const clampedVh = Math.max(minVisibleVh, Math.min(maxVisibleVh, targetVh));
      const targetPx = (clampedVh / 100) * vh;
      return Math.max(minOffsetY, Math.min(maxResizeOffsetY, Math.round(panelH - targetPx)));
    },
    [getPanelMetrics, minVisibleVh, maxVisibleVh]
  );

  const syncScrollPadding = useCallback((offsetY: number) => {
    if (scrollBodyRef.current) {
      // Reserve extra 56px below text so the final lines clear both the counter-translated footer and floating back-to-top pill
      scrollBodyRef.current.style.paddingBottom = `${Math.max(24, Math.round(offsetY) + 56)}px`;
    }
  }, []);

  const applyImmediateTransform = useCallback(
    (offsetY: number, maxResizeOffsetY: number, updateBackdrop: boolean) => {
      const panel = panelRef.current;
      const footer = footerRef.current;
      const backdrop = backdropRef.current;
      if (!panel) return;

      const clampedTop = Math.max(0, Math.round(offsetY));
      currentOffsetYRef.current = clampedTop;
      panel.style.transform = `translate3d(0, ${clampedTop}px, 0)`;

      if (footer) {
        const footerShift = -Math.min(clampedTop, maxResizeOffsetY);
        footer.style.transform = `translate3d(0, ${footerShift}px, 0)`;
      }

      if (updateBackdrop && backdrop) {
        backdrop.style.transition = "none";
        if (clampedTop > maxResizeOffsetY) {
          const overflow = clampedTop - maxResizeOffsetY;
          backdrop.style.opacity = String(Math.max(0.12, 1 - overflow / 240));
        } else {
          backdrop.style.opacity = "1";
        }
      }
    },
    []
  );

  const animateToOffset = useCallback(
    (targetOffsetY: number, targetVh: number) => {
      if (isDismissingRef.current) return;
      const { maxResizeOffsetY } = getPanelMetrics();
      const panel = panelRef.current;
      const footer = footerRef.current;
      const backdrop = backdropRef.current;
      const rounded = Math.max(0, Math.min(maxResizeOffsetY, Math.round(targetOffsetY)));
      visibleVhRef.current = targetVh;
      currentOffsetYRef.current = rounded;
      setIsExpanded(targetVh >= 72);
      syncScrollPadding(rounded);

      if (!panel) return;
      if (getActiveMotionLevel() === "off") {
        panel.style.transition = "none";
        panel.style.transform = `translate3d(0, ${rounded}px, 0)`;
        if (footer) {
          footer.style.transition = "none";
          footer.style.transform = `translate3d(0, ${-rounded}px, 0)`;
        }
        if (backdrop) {
          backdrop.style.transition = "none";
          backdrop.style.opacity = "1";
        }
        return;
      }

      panel.style.willChange = "transform";
      panel.style.transition = "transform 280ms cubic-bezier(0.16, 1, 0.3, 1)";
      panel.style.transform = `translate3d(0, ${rounded}px, 0)`;

      if (footer) {
        footer.style.willChange = "transform";
        footer.style.transition = "transform 280ms cubic-bezier(0.16, 1, 0.3, 1)";
        footer.style.transform = `translate3d(0, ${-rounded}px, 0)`;
      }
      if (backdrop) {
        backdrop.style.transition = "opacity 200ms ease-out";
        backdrop.style.opacity = "1";
      }

      if (animTimerRef.current !== null) clearTimeout(animTimerRef.current);
      animTimerRef.current = setTimeout(() => {
        animTimerRef.current = null;
        if (panelRef.current) {
          panelRef.current.style.transition = "";
          panelRef.current.style.willChange = "";
        }
        if (footerRef.current) {
          footerRef.current.style.transition = "";
          footerRef.current.style.willChange = "";
        }
        if (backdropRef.current) {
          backdropRef.current.style.transition = "";
        }
      }, 290);
    },
    [getPanelMetrics, syncScrollPadding]
  );

  // Smooth GPU-only open entrance & button/backdrop close exit (never fights CSS keyframes!)
  useLayoutEffect(() => {
    const panel = panelRef.current;
    const footer = footerRef.current;
    const backdrop = backdropRef.current;

    if (!open) {
      // Immediately clear all timers, leaked mouse listeners, and active drag state on external close
      const wasDismissing = isDismissingRef.current;
      clearTimers();
      dragRef.current = null;
      scrollPullStartRef.current = null;
      isDismissingRef.current = false;
      if (wasDismissing) {
        dismissedBySwipeRef.current = true;
      }
      if (!panel) return;
      if (!dismissedBySwipeRef.current) {
        const { panelH } = getPanelMetrics();
        if (getActiveMotionLevel() !== "off") {
          panel.style.willChange = "transform";
          panel.style.transition = "transform 210ms cubic-bezier(0.4, 0, 1, 1)";
          panel.style.transform = `translate3d(0, ${panelH}px, 0)`;
          if (backdrop) {
            backdrop.style.transition = "opacity 190ms ease-out";
            backdrop.style.opacity = "0";
          }
        }
      }
      return;
    }

    if (!panel) return;

    clearTimers();
    dragRef.current = null;
    scrollPullStartRef.current = null;
    isDismissingRef.current = false;
    const { panelH } = getPanelMetrics();
    const targetOffset = vhToOffsetY(visibleVhRef.current);
    syncScrollPadding(targetOffset);
    setIsExpanded(visibleVhRef.current >= 72);

    if (getActiveMotionLevel() === "off") {
      currentOffsetYRef.current = targetOffset;
      panel.style.transition = "none";
      panel.style.transform = `translate3d(0, ${targetOffset}px, 0)`;
      if (footer) {
        footer.style.transition = "none";
        footer.style.transform = `translate3d(0, ${-targetOffset}px, 0)`;
      }
      if (backdrop) {
        backdrop.style.transition = "none";
        backdrop.style.opacity = "1";
      }
      return;
    }

    // Position off-screen below on frame 0, flush layout once so transition never coalesces, then spring to targetOffset on frame 1
    panel.style.willChange = "transform";
    panel.style.transition = "none";
    panel.style.transform = `translate3d(0, ${panelH}px, 0)`;
    if (footer) {
      footer.style.transition = "none";
      footer.style.transform = `translate3d(0, ${-targetOffset}px, 0)`;
    }
    if (backdrop) {
      backdrop.style.transition = "none";
      backdrop.style.opacity = "0";
    }
    void panel.offsetHeight;

    const id = requestAnimationFrame(() => {
      if (!panelRef.current) return;
      currentOffsetYRef.current = targetOffset;
      panelRef.current.style.transition = "transform 300ms cubic-bezier(0.16, 1, 0.3, 1)";
      panelRef.current.style.transform = `translate3d(0, ${targetOffset}px, 0)`;
      if (backdropRef.current) {
        backdropRef.current.style.transition = "opacity 220ms ease-out";
        backdropRef.current.style.opacity = "1";
      }
      if (animTimerRef.current !== null) clearTimeout(animTimerRef.current);
      animTimerRef.current = setTimeout(() => {
        animTimerRef.current = null;
        if (panelRef.current) {
          panelRef.current.style.transition = "";
          panelRef.current.style.willChange = "";
        }
      }, 310);
    });
    return () => cancelAnimationFrame(id);
  }, [open, clearTimers, getPanelMetrics, vhToOffsetY, syncScrollPadding]);

  const dismissSmoothly = useCallback(() => {
    if (isDismissingRef.current) return;
    isDismissingRef.current = true;
    onHapticRef.current?.();

    const panel = panelRef.current;
    const backdrop = backdropRef.current;
    if (getActiveMotionLevel() === "off" || !panel) {
      isDismissingRef.current = false;
      dismissedBySwipeRef.current = true;
      onCloseRef.current();
      return;
    }

    const { panelH } = getPanelMetrics();
    panel.style.willChange = "transform";
    panel.style.transition = "transform 200ms cubic-bezier(0.2, 0.8, 0.2, 1)";
    panel.style.transform = `translate3d(0, ${panelH}px, 0)`;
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
  }, [getPanelMetrics]);

  const toggleExpand = useCallback(() => {
    if (isDismissingRef.current) return;
    const nextVh = visibleVhRef.current >= 72 ? halfSnapVh : expandedSnapVh;
    onHapticRef.current?.();
    animateToOffset(vhToOffsetY(nextVh), nextVh);
  }, [halfSnapVh, expandedSnapVh, animateToOffset, vhToOffsetY]);

  const startDrag = useCallback(
    (clientY: number, fromScrollArea: boolean) => {
      if (isDismissingRef.current) return;
      if (animTimerRef.current !== null) {
        clearTimeout(animTimerRef.current);
        animTimerRef.current = null;
      }
      const { panelH, maxResizeOffsetY } = getPanelMetrics();
      const now = performance.now();
      dragRef.current = {
        active: true,
        engaged: false,
        startY: clientY,
        startOffsetY: currentOffsetYRef.current,
        panelH,
        maxResizeOffsetY,
        lastY: clientY,
        lastT: now,
        prevY: clientY,
        prevT: now,
        fromScrollArea,
      };
    },
    [getPanelMetrics]
  );

  const moveDrag = useCallback(
    (clientY: number) => {
      const d = dragRef.current;
      if (!d || !d.active || isDismissingRef.current) return;

      const now = performance.now();
      if (now - d.lastT >= 8) {
        d.prevY = d.lastY;
        d.prevT = d.lastT;
      }
      d.lastY = clientY;
      d.lastT = now;

      const deltaY = clientY - d.startY;
      if (!d.engaged && Math.abs(deltaY) < 4) return;
      d.engaged = true;

      const nextOffset = Math.max(0, d.startOffsetY + deltaY);

      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
      rafRef.current = requestAnimationFrame(() => {
        rafRef.current = null;
        const cur = dragRef.current;
        if (!cur || !cur.active) return;
        if (panelRef.current) {
          panelRef.current.style.willChange = "transform";
          panelRef.current.style.transition = "none";
        }
        if (footerRef.current) {
          footerRef.current.style.willChange = "transform";
          footerRef.current.style.transition = "none";
        }
        applyImmediateTransform(nextOffset, cur.maxResizeOffsetY, true);
      });
    },
    [applyImmediateTransform]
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

    // Pure tap / double-tap without drag engagement
    if (!d.engaged) {
      if (!d.fromScrollArea && Math.abs(deltaY) < 5) {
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

    const { vh, minOffsetY, maxResizeOffsetY } = getPanelMetrics();
    const now = performance.now();
    const fresh = now - d.lastT <= 90;
    const dt = Math.max(12, d.lastT - d.prevT);
    const velocityY = fresh ? (d.lastY - d.prevY) / dt : 0; // px/ms

    const finalOffset = Math.max(0, d.startOffsetY + deltaY);
    const finalVisiblePx = Math.max(0, d.panelH - finalOffset);
    const finalVh = (finalVisiblePx / vh) * 100;

    // Deliberate fast upward flick -> expand smoothly
    if (velocityY <= -0.68 && deltaY < -36) {
      onHapticRef.current?.();
      animateToOffset(vhToOffsetY(expandedSnapVh), expandedSnapVh);
      return;
    }

    // Deliberate fast downward flick -> dismiss smoothly
    if (velocityY >= 0.68 && deltaY > 36) {
      dismissSmoothly();
      return;
    }

    // Dragged below dismiss threshold -> dismiss smoothly
    if (finalVh < dismissBelowVh) {
      dismissSmoothly();
      return;
    }

    // If slightly pulled between dismissBelowVh and minVisibleVh, gently clamp to minVisibleVh
    if (finalOffset > maxResizeOffsetY) {
      animateToOffset(maxResizeOffsetY, minVisibleVh);
      return;
    }

    // Otherwise stay at the EXACT pixel where the user released their finger (ZERO jump / ZERO snap!)
    const clampedOffset = Math.max(minOffsetY, Math.min(maxResizeOffsetY, Math.round(finalOffset)));
    const exactVh = Math.max(minVisibleVh, Math.min(maxVisibleVh, (d.panelH - clampedOffset) / vh * 100));
    visibleVhRef.current = exactVh;
    currentOffsetYRef.current = clampedOffset;
    setIsExpanded(exactVh >= 72);
    syncScrollPadding(clampedOffset);

    if (panelRef.current) {
      panelRef.current.style.transition = "";
      panelRef.current.style.willChange = "";
      panelRef.current.style.transform = `translate3d(0, ${clampedOffset}px, 0)`;
    }
    if (footerRef.current) {
      footerRef.current.style.transition = "";
      footerRef.current.style.willChange = "";
      footerRef.current.style.transform = `translate3d(0, ${-clampedOffset}px, 0)`;
    }
    if (backdropRef.current) {
      backdropRef.current.style.transition = "";
      backdropRef.current.style.opacity = "1";
    }
  }, [
    animateToOffset,
    dismissBelowVh,
    dismissSmoothly,
    expandedSnapVh,
    getPanelMetrics,
    maxVisibleVh,
    minVisibleVh,
    syncScrollPadding,
    toggleExpand,
    vhToOffsetY,
  ]);

  // Native Touch handlers on handle bar (unthrottled 120Hz on iOS Safari & Android Chrome/WebView)
  const handleTouchStart = useCallback(
    (e: React.TouchEvent<HTMLDivElement>) => {
      if (e.touches.length !== 1) return;
      if (e.target instanceof Element && e.target.closest("button, a, input")) return;
      startDrag(e.touches[0].clientY, false);
    },
    [startDrag]
  );

  const handleTouchMove = useCallback(
    (e: React.TouchEvent<HTMLDivElement>) => {
      if (!dragRef.current?.active || e.touches.length !== 1) return;
      moveDrag(e.touches[0].clientY);
    },
    [moveDrag]
  );

  const handleTouchEnd = useCallback(() => {
    if (!dragRef.current?.active) return;
    endDrag();
  }, [endDrag]);

  // Re-sync offset on viewport resize / visualViewport resize (iOS/Android URL bar collapse/expand) while open
  useEffect(() => {
    if (!open || typeof window === "undefined") return;
    const onResize = () => {
      if (dragRef.current?.active || isDismissingRef.current) return;
      const { maxResizeOffsetY } = getPanelMetrics();
      const target = vhToOffsetY(visibleVhRef.current);
      syncScrollPadding(target);
      applyImmediateTransform(target, maxResizeOffsetY, false);
    };
    window.addEventListener("resize", onResize, { passive: true });
    const vv = window.visualViewport;
    vv?.addEventListener("resize", onResize);
    return () => {
      window.removeEventListener("resize", onResize);
      vv?.removeEventListener("resize", onResize);
    };
  }, [open, getPanelMetrics, vhToOffsetY, syncScrollPadding, applyImmediateTransform]);

  // Native non-passive touchmove interceptor on scrollBodyRef to prevent iOS rubber-band double-travel while dragging sheet
  useEffect(() => {
    if (!open) return;
    const el = scrollBodyRef.current;
    if (!el) return;
    const onNativeTouchMove = (ev: TouchEvent) => {
      if (dragRef.current?.active && dragRef.current.fromScrollArea && ev.cancelable) {
        ev.preventDefault();
      }
    };
    el.addEventListener("touchmove", onNativeTouchMove, { passive: false });
    return () => {
      el.removeEventListener("touchmove", onNativeTouchMove);
    };
  }, [open]);

  // Mouse drag handlers on handle bar (for desktop preview & automated pointer drag testing)
  const handleMouseDown = useCallback(
    (e: React.MouseEvent<HTMLDivElement>) => {
      if (e.button !== 0) return;
      if (e.target instanceof Element && e.target.closest("button, a, input")) return;
      e.preventDefault();
      if (mouseCleanupRef.current) {
        mouseCleanupRef.current();
        mouseCleanupRef.current = null;
      }
      startDrag(e.clientY, false);

      const onWinMove = (ev: MouseEvent) => moveDrag(ev.clientY);
      const cleanup = () => {
        window.removeEventListener("mousemove", onWinMove);
        window.removeEventListener("mouseup", onWinUp);
        if (mouseCleanupRef.current === cleanup) {
          mouseCleanupRef.current = null;
        }
      };
      const onWinUp = () => {
        cleanup();
        endDrag();
      };
      mouseCleanupRef.current = cleanup;
      window.addEventListener("mousemove", onWinMove);
      window.addEventListener("mouseup", onWinUp);
    },
    [startDrag, moveDrag, endDrag]
  );

  // Pull-down from top of scroll container (0 <= scrollTop <= 1, guarded against iOS negative rubber-band & text selection)
  const scrollPullStartRef = useRef<{ x: number; y: number } | null>(null);
  const handleScrollTouchStart = useCallback((e: React.TouchEvent<HTMLDivElement>) => {
    if (e.touches.length !== 1) return;
    if (typeof window !== "undefined" && window.getSelection()?.toString().trim()) {
      scrollPullStartRef.current = null;
      return;
    }
    const top = e.currentTarget.scrollTop;
    if (top >= 0 && top <= 1) {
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
        const top = e.currentTarget.scrollTop;
        if (dy > 10 && dy > Math.abs(dx) * 1.5 && top >= 0 && top <= 1) {
          startDrag(touch.clientY, true);
        } else if (dy < -6 || Math.abs(dx) > 12) {
          scrollPullStartRef.current = null;
        }
      } else {
        if (dy <= 0) {
          // Smoothly return panel to startOffsetY instead of freezing mid-drag when user reverses upward
          moveDrag(dragRef.current.startY);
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
    scrollBodyRef,
    backdropRef,
    isExpanded,
    skipExit: dismissedBySwipeRef.current,
    toggleExpand,
    handleTouchStart,
    handleTouchMove,
    handleTouchEnd,
    handleMouseDown,
    handleScrollTouchStart,
    handleScrollTouchMove,
    handleScrollTouchEnd,
  };
}
