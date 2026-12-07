"use client";

import React, { useEffect, useLayoutEffect, useState } from "react";
import dynamic from "next/dynamic";
import { usePathname } from "next/navigation";
import Navbar from "@/components/Navbar";
import MobileTabBar from "@/components/MobileTabBar";
import { PageTransition } from "@/components/motion/PageTransition";
import { syncThemeFromPreferences } from "@/lib/themeColor";

const DictionaryPopover = dynamic(
  () => import("@/components/DictionaryPopover"),
  { ssr: false }
);

const useIsomorphicLayoutEffect =
  typeof window !== "undefined" ? useLayoutEffect : useEffect;

export default function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const isLogin =
    pathname === "/login" || pathname === "/login/" || pathname?.startsWith("/login");
  const isAdmin =
    pathname === "/admin" || pathname === "/admin/" || pathname?.startsWith("/admin");
  const isExam =
    pathname === "/exam" || pathname === "/exam/" || pathname?.startsWith("/exam");
  const isPractice =
    pathname === "/practice" || pathname === "/practice/" || pathname?.startsWith("/practice");
  const isMistakes =
    pathname === "/mistakes" || pathname === "/mistakes/" || pathname?.startsWith("/mistakes");
  const isVocabulary =
    pathname === "/vocabulary" || pathname === "/vocabulary/" || pathname?.startsWith("/vocabulary");
  const isImmersive = Boolean(isLogin || isExam || isPractice);
  const enableDictionary = !isLogin && !isAdmin;
  const isImmediateDictionaryRoute = Boolean(
    isPractice || isExam || isMistakes || isVocabulary
  );
  const [idleDictionaryReady, setIdleDictionaryReady] = useState(false);

  useEffect(() => {
    if (!enableDictionary || isImmediateDictionaryRoute || idleDictionaryReady) return;
    if (typeof window === "undefined") return;
    type IdleWindow = Window & {
      requestIdleCallback?: (cb: () => void, opts?: { timeout?: number }) => number;
      cancelIdleCallback?: (id: number) => void;
    };
    const w = window as IdleWindow;
    const activate = () => setIdleDictionaryReady(true);
    if (typeof w.requestIdleCallback === "function") {
      const id = w.requestIdleCallback(activate, { timeout: 2500 });
      return () => w.cancelIdleCallback?.(id);
    }
    const timer = setTimeout(activate, 1500);
    return () => clearTimeout(timer);
  }, [enableDictionary, isImmediateDictionaryRoute, idleDictionaryReady]);

  const shouldMountDictionary =
    enableDictionary && (isImmediateDictionaryRoute || idleDictionaryReady);

  useEffect(() => {
    document.body.dataset.chrome = isImmersive ? "immersive" : "default";
    return () => {
      delete document.body.dataset.chrome;
    };
  }, [isImmersive]);

  // Synchronize theme color & dark mode BEFORE paint and before child useEffects (eliminates /login -> /profile FOUC & stale picker)
  useIsomorphicLayoutEffect(() => {
    syncThemeFromPreferences(Boolean(isLogin));
  }, [isLogin]);

  // Lazy-wake offline submission queue ONLY if queued tasks actually exist (keeps submissionQueue + cloud.ts out of Shared Layout)
  useEffect(() => {
    if (isLogin || typeof window === "undefined") return;
    try {
      const raw = localStorage.getItem("enway_offline_submission_tasks");
      if (raw && raw.length > 2) {
        const timer = setTimeout(() => {
          import("@/lib/submissionQueue")
            .then((m) => m.flushSubmissionQueue())
            .catch(() => {});
        }, 2500);
        return () => clearTimeout(timer);
      }
    } catch {}
  }, [isLogin]);

  return (
    <>
      {!isLogin && <Navbar />}
      <main
        className={`flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 pt-4 sm:pt-6 ${
          isImmersive
            ? "pb-6"
            : "pb-[calc(var(--bottom-nav-h)+var(--safe-bottom)+1rem)] md:pb-6"
        }`}
      >
        <PageTransition immersive={isImmersive}>{children}</PageTransition>
      </main>
      <MobileTabBar />
      {shouldMountDictionary && <DictionaryPopover />}
    </>
  );
}
