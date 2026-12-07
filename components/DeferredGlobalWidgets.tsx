"use client";

import { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import { usePathname } from "next/navigation";
import { getCircuitBreakerState } from "@/lib/quotaSentinel";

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

  useEffect(() => {
    if (typeof window === "undefined") return;

    // Wake SentinelAlertCapsule immediately if a circuit breaker is already active or trips before idle mount.
    // SentinelAlertCapsule hydrates the live state from getCircuitBreakerState() on mount (zero replay race).
    const initialCircuit = getCircuitBreakerState();
    if (initialCircuit.state !== "CLOSED" && initialCircuit.remainingCooldown > 0) {
      setSentinelNeeded(true);
    }

    const onEarlySentinelAlert = () => {
      setSentinelNeeded(true);
      window.removeEventListener("enway_sentinel_alert", onEarlySentinelAlert);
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

  return (
    <>
      {idleReady && <NetworkStatusIndicator />}
      {(idleReady || sentinelNeeded) && <SentinelAlertCapsule />}
      {idleReady && !isLogin && <PresenceProvider />}
    </>
  );
}
