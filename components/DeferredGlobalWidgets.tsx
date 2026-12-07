"use client";

import { useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { usePathname } from "next/navigation";
import type { SentinelAlertDetail } from "@/lib/quotaSentinel";

const NetworkStatusIndicator = dynamic(
  () => import("@/components/NetworkStatusIndicator"),
  { ssr: false }
);

const SentinelAlertCapsule = dynamic(
  () => import("@/components/SentinelAlertCapsule"),
  { ssr: false }
);

const PresenceProvider = dynamic(
  () => import("@/components/PresenceProvider"),
  { ssr: false }
);

export default function DeferredGlobalWidgets() {
  const pathname = usePathname();
  const isLogin =
    pathname === "/login" || pathname === "/login/" || Boolean(pathname?.startsWith("/login"));

  const [idleReady, setIdleReady] = useState(false);
  const [sentinelNeeded, setSentinelNeeded] = useState(false);
  const pendingSentinelEventRef = useRef<SentinelAlertDetail | null>(null);

  useEffect(() => {
    if (typeof window === "undefined") return;

    // Capture any early quota-sentinel alert fired before idle mount so zero alerts are ever missed
    const onEarlySentinelAlert = (e: Event) => {
      const detail = (e as CustomEvent<SentinelAlertDetail>).detail;
      if (detail) {
        pendingSentinelEventRef.current = detail;
        setSentinelNeeded(true);
      }
    };
    window.addEventListener("enway_sentinel_alert", onEarlySentinelAlert);

    type IdleWindow = Window & {
      requestIdleCallback?: (cb: () => void, opts?: { timeout?: number }) => number;
      cancelIdleCallback?: (id: number) => void;
    };
    const w = window as IdleWindow;
    let idleId: number | null = null;
    let timerId: ReturnType<typeof setTimeout> | null = null;

    const markReady = () => setIdleReady(true);
    if (typeof w.requestIdleCallback === "function") {
      idleId = w.requestIdleCallback(markReady, { timeout: 2000 });
    } else {
      timerId = setTimeout(markReady, 1200);
    }

    return () => {
      window.removeEventListener("enway_sentinel_alert", onEarlySentinelAlert);
      if (idleId !== null) w.cancelIdleCallback?.(idleId);
      if (timerId !== null) clearTimeout(timerId);
    };
  }, []);

  // Re-dispatch early sentinel alert once SentinelAlertCapsule mounts
  useEffect(() => {
    if (!sentinelNeeded && !idleReady) return;
    const queued = pendingSentinelEventRef.current;
    if (!queued) return;
    const timer = setTimeout(() => {
      if (pendingSentinelEventRef.current === queued) {
        pendingSentinelEventRef.current = null;
        window.dispatchEvent(
          new CustomEvent("enway_sentinel_alert", { detail: queued })
        );
      }
    }, 120);
    return () => clearTimeout(timer);
  }, [sentinelNeeded, idleReady]);

  return (
    <>
      {idleReady && <NetworkStatusIndicator />}
      {(idleReady || sentinelNeeded) && <SentinelAlertCapsule />}
      {idleReady && !isLogin && <PresenceProvider />}
    </>
  );
}
