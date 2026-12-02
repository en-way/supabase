"use client";

import { useEffect, useState } from "react";
import { getActiveMotionLevel } from "@/lib/motionPref";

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
