"use client";

import { useEffect, useRef } from "react";
import { getActiveMotionLevel } from "@/lib/motionPref";

export function ConfettiBurst({
  active,
  celebrationKey,
}: {
  active: boolean;
  celebrationKey?: string;
}) {
  const firedRef = useRef<string | null>(null);

  useEffect(() => {
    if (!active) return;
    const key = celebrationKey || "default";
    if (firedRef.current === key) return;
    if (getActiveMotionLevel() !== "full") return;
    firedRef.current = key;

    let cancelled = false;
    import("canvas-confetti")
      .then((mod) => {
        if (cancelled) return;
        const confetti = mod.default;
        const colors = ["#4F46E5", "#8B5CF6", "#F95C42", "#0EA5E9", "#84CC16"];
        confetti({
          particleCount: 55,
          spread: 68,
          origin: { y: 0.62, x: 0.28 },
          colors,
          disableForReducedMotion: true,
        });
        setTimeout(() => {
          if (cancelled) return;
          confetti({
            particleCount: 55,
            spread: 68,
            origin: { y: 0.62, x: 0.72 },
            colors,
            disableForReducedMotion: true,
          });
        }, 180);
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, [active, celebrationKey]);

  return null;
}
