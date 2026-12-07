"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { getActiveMotionLevel } from "@/lib/motionPref";

export function useBackdropGuard(open: boolean, guardMs = 260): () => boolean {
  const prevOpenRef = useRef(false);
  const openedAtRef = useRef(0);
  if (open && !prevOpenRef.current) {
    openedAtRef.current =
      typeof performance !== "undefined" ? performance.now() : Date.now();
  }
  prevOpenRef.current = open;
  return useCallback(() => {
    const now =
      typeof performance !== "undefined" ? performance.now() : Date.now();
    return now - openedAtRef.current >= guardMs;
  }, [guardMs]);
}

export function useMountTransition(
  open: boolean,
  unmountDelayMs = 200,
  skipExit = false
): {
  mounted: boolean;
  exiting: boolean;
} {
  const [mounted, setMounted] = useState(open);

  const instantClose = !open && (skipExit || getActiveMotionLevel() === "off");

  useEffect(() => {
    if (open) {
      setMounted(true);
      return;
    }
    if (!mounted) return;
    if (instantClose) {
      setMounted(false);
      return;
    }
    const timer = setTimeout(() => {
      setMounted(false);
    }, unmountDelayMs);
    return () => clearTimeout(timer);
  }, [open, mounted, unmountDelayMs, instantClose]);

  if (instantClose) {
    return { mounted: false, exiting: false };
  }

  return {
    mounted: open || mounted,
    exiting: !open && mounted,
  };
}
