"use client";

import { useEffect, useRef, useState } from "react";
import { RefreshCw, ShieldCheck, AlertCircle } from "lucide-react";

interface TurnstileRenderOptions {
  sitekey: string;
  action?: string;
  theme?: "light" | "dark" | "auto";
  language?: string;
  size?: "normal" | "compact" | "flexible";
  callback?: (token: string) => void;
  "expired-callback"?: () => void;
  "timeout-callback"?: () => void;
  "error-callback"?: (errorCode?: string | number) => void;
}

interface TurnstileApi {
  render: (
    container: HTMLElement,
    options: TurnstileRenderOptions
  ) => string;
  reset: (widgetId?: string) => void;
  remove: (widgetId?: string) => void;
}

declare global {
  interface Window {
    turnstile?: TurnstileApi;
  }
}

const TURNSTILE_SCRIPT_ID = "cf-turnstile-api-script";
const TURNSTILE_SCRIPT_SRC =
  "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
const TURNSTILE_LOAD_TIMEOUT_MS = 15000;

let turnstileLoadPromise: Promise<TurnstileApi> | null = null;

function loadTurnstileScript(): Promise<TurnstileApi> {
  if (typeof window === "undefined") {
    return Promise.reject(new Error("Turnstile unavailable on server"));
  }
  if (window.turnstile) {
    return Promise.resolve(window.turnstile);
  }
  if (turnstileLoadPromise) {
    return turnstileLoadPromise;
  }

  turnstileLoadPromise = new Promise<TurnstileApi>((resolve, reject) => {
    let settled = false;
    let timeoutId: ReturnType<typeof setTimeout> | null = null;
    const existing = document.getElementById(
      TURNSTILE_SCRIPT_ID
    ) as HTMLScriptElement | null;
    const targetScript = existing || document.createElement("script");

    const cleanup = () => {
      if (timeoutId !== null) {
        clearTimeout(timeoutId);
        timeoutId = null;
      }
      targetScript.removeEventListener("load", onLoad);
      targetScript.removeEventListener("error", onError);
    };

    const failAndReset = (message: string) => {
      if (settled) return;
      settled = true;
      cleanup();
      turnstileLoadPromise = null;
      if (targetScript.parentNode) {
        targetScript.remove();
      }
      reject(new Error(message));
    };

    const onLoad = () => {
      if (settled) return;
      if (window.turnstile) {
        settled = true;
        cleanup();
        resolve(window.turnstile);
      } else {
        failAndReset("Turnstile API failed to initialize");
      }
    };

    const onError = () => {
      failAndReset("Failed to load Cloudflare Turnstile script");
    };

    timeoutId = setTimeout(() => {
      failAndReset("Cloudflare Turnstile script load timed out");
    }, TURNSTILE_LOAD_TIMEOUT_MS);

    if (existing) {
      if (window.turnstile) {
        settled = true;
        cleanup();
        resolve(window.turnstile);
        return;
      }
      existing.addEventListener("load", onLoad, { once: true });
      existing.addEventListener("error", onError, { once: true });
      return;
    }

    targetScript.id = TURNSTILE_SCRIPT_ID;
    targetScript.src = TURNSTILE_SCRIPT_SRC;
    targetScript.async = true;
    targetScript.defer = true;
    targetScript.addEventListener("load", onLoad, { once: true });
    targetScript.addEventListener("error", onError, { once: true });
    document.head.appendChild(targetScript);
  });

  return turnstileLoadPromise;
}

interface TurnstileWidgetProps {
  siteKey: string;
  action?: "login" | "register" | "forgot_password";
  resetSeq: number;
  onTokenChange: (token: string | null) => void;
}

export function TurnstileWidget({
  siteKey,
  action = "login",
  resetSeq,
  onTokenChange,
}: TurnstileWidgetProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const widgetIdRef = useRef<string | null>(null);
  const onTokenChangeRef = useRef(onTokenChange);
  onTokenChangeRef.current = onTokenChange;

  const [status, setStatus] = useState<"loading" | "ready" | "verified" | "error">("loading");
  const [errorDetail, setErrorDetail] = useState<string>("");
  const [manualReloadKey, setManualReloadKey] = useState(0);

  useEffect(() => {
    if (!siteKey) return;
    let cancelled = false;
    setStatus("loading");
    setErrorDetail("");
    onTokenChangeRef.current(null);

    loadTurnstileScript()
      .then((api) => {
        if (cancelled || !containerRef.current) return;

        if (widgetIdRef.current !== null) {
          try {
            api.remove(widgetIdRef.current);
          } catch {}
          widgetIdRef.current = null;
        }
        containerRef.current.innerHTML = "";

        const isDark = document.documentElement.classList.contains("dark");
        const id = api.render(containerRef.current, {
          sitekey: siteKey,
          action,
          theme: isDark ? "dark" : "light",
          language: "zh-cn",
          size: "flexible",
          callback: (token: string) => {
            if (cancelled) return;
            setStatus("verified");
            setErrorDetail("");
            onTokenChangeRef.current(token);
          },
          "expired-callback": () => {
            if (cancelled) return;
            setStatus("ready");
            onTokenChangeRef.current(null);
            if (widgetIdRef.current && window.turnstile) {
              try {
                window.turnstile.reset(widgetIdRef.current);
              } catch {}
            }
          },
          "timeout-callback": () => {
            if (cancelled) return;
            setStatus("ready");
            onTokenChangeRef.current(null);
            if (widgetIdRef.current && window.turnstile) {
              try {
                window.turnstile.reset(widgetIdRef.current);
              } catch {}
            }
          },
          "error-callback": (code?: string | number) => {
            if (cancelled) return;
            setStatus("error");
            setErrorDetail(
              code ? `人机验证加载异常（错误码 ${code}），请点击重试` : "人机验证异常，请点击重试"
            );
            onTokenChangeRef.current(null);
          },
        });
        widgetIdRef.current = id;
        setStatus("ready");
      })
      .catch(() => {
        if (cancelled) return;
        setStatus("error");
        setErrorDetail("人机验证加载失败，请检查网络后重试");
        onTokenChangeRef.current(null);
      });

    return () => {
      cancelled = true;
      if (widgetIdRef.current !== null && window.turnstile) {
        try {
          window.turnstile.remove(widgetIdRef.current);
        } catch {}
      }
      widgetIdRef.current = null;
    };
  }, [siteKey, action, manualReloadKey]);

  const initialResetSeqRef = useRef(resetSeq);
  useEffect(() => {
    if (resetSeq === initialResetSeqRef.current) return;
    initialResetSeqRef.current = resetSeq;
    onTokenChangeRef.current(null);
    if (widgetIdRef.current !== null && window.turnstile) {
      try {
        window.turnstile.reset(widgetIdRef.current);
        setStatus("ready");
        setErrorDetail("");
        return;
      } catch {}
    }
    setManualReloadKey((k) => k + 1);
  }, [resetSeq]);

  if (!siteKey) return null;

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between text-[11px] text-fg-muted">
        <span className="inline-flex items-center gap-1 font-medium">
          <ShieldCheck className="w-3.5 h-3.5 text-primary" />
          <span>安全人机校验</span>
        </span>
        {status === "verified" && (
          <span className="text-success font-semibold">校验已通过</span>
        )}
        {status === "loading" && (
          <span className="text-fg-subtle">正在加载校验组件...</span>
        )}
      </div>

      <div className="min-h-[65px] w-full rounded-xl bg-surface-2/60 border border-border/80 flex items-center justify-center p-1 overflow-hidden">
        <div ref={containerRef} className="w-full" />
      </div>

      {status === "error" && (
        <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-danger-soft border border-danger/30 text-danger text-[11px]">
          <span className="inline-flex items-center gap-1.5">
            <AlertCircle className="w-3.5 h-3.5 shrink-0" />
            <span>{errorDetail || "人机校验加载失败，请重试"}</span>
          </span>
          <button
            type="button"
            onClick={() => setManualReloadKey((k) => k + 1)}
            className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-surface text-fg border border-border font-semibold hover:bg-surface-2 transition-colors shrink-0"
          >
            <RefreshCw className="w-3 h-3" />
            <span>重试</span>
          </button>
        </div>
      )}
    </div>
  );
}
