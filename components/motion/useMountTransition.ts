"use client";

import { useEffect, useState } from "react";
import { getActiveMotionLevel } from "@/lib/motionPref";

export function useMountTransition(open: boolean, unmountDelayMs = 200): {
  mounted: boolean;
  exiting: boolean;
} {
  const [mounted, setMounted] = useState(open);

  useEffect(() => {
    if (open) {
      setMounted(true);
      return;
    }
    if (!mounted) return;
    if (getActiveMotionLevel() === "off") {
      setMounted(false);
      return;
    }
    const timer = setTimeout(() => {
      setMounted(false);
    }, unmountDelayMs);
    return () => clearTimeout(timer);
  }, [open, mounted, unmountDelayMs]);

  return {
    mounted: open || mounted,
    exiting: !open && mounted,
  };
}
