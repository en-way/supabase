/**
 * Enway Client Quota Sentinel (客户端配额熔断守护哨兵)
 * 
 * 核心目标：在前端构建一道主动自愈与防刷防火墙，拦截由于未预料的死循环、
 * 恶性高频重渲染或脚本恶意请求导致的 Supabase 50 万次/月免费配额瞬时耗尽。
 * 
 * 特性：
 * 1. 10 秒滑动窗口速率监测（Sliding Window Rate-Limiter）
 * 2. 双层自适应熔断：
 *    - 10s 内 > 12 次：软限削峰排队（自适应指数退避延迟 300~1000ms）
 *    - 10s 内 > 25 次：硬断路器熔断（直接阻断非特权 API 30 秒，0 网络消耗）
 * 3. 特权白名单豁免：登出（/auth/v1/logout）与关键考场交卷绝对不阻断
 * 4. 每日与会话调用度量统计持久化
 * 5. 全局事件通知（enway_sentinel_alert），联动学员端胶囊与管理看板
 */

export type CircuitBreakerState = "CLOSED" | "OPEN" | "HALF_OPEN";

export interface SentinelStats {
  date: string;
  totalRequests: number;
  throttledRequests: number;
  trippedCount: number;
  blockedRequests: number;
  lastTrippedAt?: string;
}

export interface SentinelAlertDetail {
  state: CircuitBreakerState;
  remainingCooldownSeconds: number;
  currentWindowRps: number;
  stats: SentinelStats;
}

// 阈值配置
const WINDOW_MS = 10_000; // 10秒滑动窗口
const SOFT_LIMIT = 12;    // 软限阈值（开始排队退避）
const HARD_LIMIT = 25;    // 硬限阈值（触发断路熔断）
const COOLDOWN_MS = 30_000; // 熔断冷却时长 30 秒

const STATS_STORAGE_KEY = "enway_sentinel_stats";
const CIRCUIT_STORAGE_KEY = "enway_sentinel_circuit_expires_at";

function getLocalDateKey(now = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

// 内存滑动窗口与状态机
let requestTimestamps: number[] = [];
let failureTimestamps: number[] = [];
const FAILURE_WINDOW_MS = 10_000;
const FAILURE_TRIP_THRESHOLD = 3;
let circuitState: CircuitBreakerState = "CLOSED";
let cooldownExpiresAt = 0;
let cooldownTimer: ReturnType<typeof setTimeout> | null = null;
let halfOpenProbeInFlight = false;
let highPriorityDepth = 0;

/**
 * 在高优先级作用域内执行异步逻辑（如考场离线交卷云同步），使备份请求不受前端熔断阻塞
 */
export async function runWithHighPriority<T>(fn: () => Promise<T>): Promise<T> {
  highPriorityDepth += 1;
  try {
    return await fn();
  } finally {
    highPriorityDepth = Math.max(0, highPriorityDepth - 1);
  }
}

// 内存持久化后备（供 SSR 或 Node 运行时使用）
let memoryStats: SentinelStats = {
  date: getLocalDateKey(),
  totalRequests: 0,
  throttledRequests: 0,
  trippedCount: 0,
  blockedRequests: 0,
};

// 获取今日统计
export function getSentinelStats(): SentinelStats {
  const todayStr = getLocalDateKey();
  if (typeof window === "undefined") {
    if (memoryStats.date !== todayStr) {
      memoryStats = {
        date: todayStr,
        totalRequests: 0,
        throttledRequests: 0,
        trippedCount: 0,
        blockedRequests: 0,
      };
    }
    return memoryStats;
  }

  try {
    const raw = localStorage.getItem(STATS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed.date === todayStr) {
        memoryStats = parsed;
        return parsed;
      }
    }
  } catch {}

  const initial: SentinelStats = {
    date: todayStr,
    totalRequests: 0,
    throttledRequests: 0,
    trippedCount: 0,
    blockedRequests: 0,
  };
  saveSentinelStats(initial);
  return initial;
}

function saveSentinelStats(stats: SentinelStats) {
  memoryStats = stats;
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(STATS_STORAGE_KEY, JSON.stringify(stats));
  } catch {}
}

function mutateStats(updater: (stats: SentinelStats) => void) {
  const stats = getSentinelStats();
  updater(stats);
  saveSentinelStats(stats);
}

// 派发状态更新事件
function emitSentinelAlert() {
  if (typeof window === "undefined") return;
  const now = Date.now();
  const remaining = Math.max(0, Math.ceil((cooldownExpiresAt - now) / 1000));
  const recentCount = getActiveWindowCount(now);
  const detail: SentinelAlertDetail = {
    state: circuitState,
    remainingCooldownSeconds: remaining,
    currentWindowRps: Number((recentCount / (WINDOW_MS / 1000)).toFixed(1)),
    stats: getSentinelStats(),
  };

  window.dispatchEvent(new CustomEvent("enway_sentinel_alert", { detail }));
}

function persistCircuitExpiry(expiresAt: number) {
  if (typeof window === "undefined") return;
  try {
    if (expiresAt > 0) {
      localStorage.setItem(CIRCUIT_STORAGE_KEY, String(expiresAt));
    } else {
      localStorage.removeItem(CIRCUIT_STORAGE_KEY);
    }
  } catch {}
}

function scheduleHalfOpenTransition(delayMs: number) {
  if (cooldownTimer) clearTimeout(cooldownTimer);
  cooldownTimer = setTimeout(() => {
    cooldownTimer = null;
    if (circuitState === "OPEN") {
      circuitState = "HALF_OPEN";
      halfOpenProbeInFlight = false;
      emitSentinelAlert();
    }
  }, Math.max(0, delayMs));
}

function syncCircuitFromStorage(now: number) {
  if (typeof window === "undefined") return;
  try {
    const raw = localStorage.getItem(CIRCUIT_STORAGE_KEY);
    const rawExpires = raw ? Number(raw) : 0;
    if (Number.isFinite(rawExpires) && rawExpires > now) {
      const clampedExpires = Math.min(rawExpires, now + COOLDOWN_MS);
      if (clampedExpires !== rawExpires) {
        persistCircuitExpiry(clampedExpires);
      }
      if (clampedExpires > cooldownExpiresAt || circuitState !== "OPEN") {
        cooldownExpiresAt = clampedExpires;
        circuitState = "OPEN";
        halfOpenProbeInFlight = false;
        scheduleHalfOpenTransition(clampedExpires - now);
      }
    } else if ((!raw || rawExpires === 0) && circuitState !== "CLOSED") {
      circuitState = "CLOSED";
      cooldownExpiresAt = 0;
      halfOpenProbeInFlight = false;
      if (cooldownTimer) {
        clearTimeout(cooldownTimer);
        cooldownTimer = null;
      }
    } else if (circuitState === "OPEN" && now >= cooldownExpiresAt) {
      circuitState = "HALF_OPEN";
      halfOpenProbeInFlight = false;
      if (cooldownTimer) {
        clearTimeout(cooldownTimer);
        cooldownTimer = null;
      }
    }
  } catch {}
}

if (typeof window !== "undefined") {
  window.addEventListener("storage", (e: StorageEvent) => {
    if (e.key === null || e.key === CIRCUIT_STORAGE_KEY) {
      syncCircuitFromStorage(Date.now());
      emitSentinelAlert();
    }
  });
}

// 计算滑动窗口内请求数
function getActiveWindowCount(now: number): number {
  const cutoff = now - WINDOW_MS;
  requestTimestamps = requestTimestamps.filter((t) => t > cutoff);
  return requestTimestamps.length;
}

// 触发熔断断路
function tripCircuitBreaker(countBlocked = false) {
  circuitState = "OPEN";
  halfOpenProbeInFlight = false;
  cooldownExpiresAt = Date.now() + COOLDOWN_MS;
  persistCircuitExpiry(cooldownExpiresAt);
  mutateStats((s) => {
    s.trippedCount += 1;
    if (countBlocked) s.blockedRequests += 1;
    s.lastTrippedAt = new Date().toISOString();
  });

  emitSentinelAlert();
  scheduleHalfOpenTransition(COOLDOWN_MS);
}

// 手动或自动重置哨兵状态
export function resetSentinelState(clearStats = false) {
  circuitState = "CLOSED";
  cooldownExpiresAt = 0;
  halfOpenProbeInFlight = false;
  requestTimestamps = [];
  failureTimestamps = [];
  if (cooldownTimer) {
    clearTimeout(cooldownTimer);
    cooldownTimer = null;
  }
  persistCircuitExpiry(0);
  if (clearStats && typeof window !== "undefined") {
    try {
      localStorage.removeItem(STATS_STORAGE_KEY);
    } catch {}
  }
  emitSentinelAlert();
}

/**
 * 判断请求是否属于特权豁免通道（例如账号安全登出、正式交卷）
 */
function getRequestMethod(input: RequestInfo | URL, init?: RequestInit): string {
  const raw =
    init?.method ||
    (typeof Request !== "undefined" && input instanceof Request ? input.method : "GET");
  return (raw || "GET").toUpperCase();
}

function isIdempotentMethod(method: string): boolean {
  return method === "GET" || method === "HEAD";
}

function getRequestSignal(input: RequestInfo | URL, init?: RequestInit): AbortSignal | undefined {
  if (init?.signal) return init.signal;
  if (typeof Request !== "undefined" && input instanceof Request && input.signal) {
    return input.signal;
  }
  return undefined;
}

function createAbortError(): Error {
  if (typeof DOMException !== "undefined") {
    return new DOMException("The operation was aborted.", "AbortError");
  }
  const err = new Error("The operation was aborted.");
  err.name = "AbortError";
  return err;
}

function isAbortError(err: unknown, signal?: AbortSignal): boolean {
  if (signal?.aborted) return true;
  if (typeof err === "object" && err !== null && "name" in err) {
    return (err as { name?: unknown }).name === "AbortError";
  }
  return false;
}

function sleepWithAbort(ms: number, signal?: AbortSignal): Promise<void> {
  if (signal?.aborted) {
    return Promise.reject(createAbortError());
  }
  return new Promise((resolve, reject) => {
    const onAbort = () => {
      clearTimeout(timer);
      reject(createAbortError());
    };
    const timer = setTimeout(() => {
      if (signal) {
        signal.removeEventListener("abort", onAbort);
      }
      resolve();
    }, ms);
    if (signal) {
      signal.addEventListener("abort", onAbort, { once: true });
    }
  });
}

function isExemptRequest(input: RequestInfo | URL, init?: RequestInit): boolean {
  try {
    const urlStr = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
    const baseOrigin = typeof window !== "undefined" ? window.location.origin : "https://enway.local";
    const parsedUrl = new URL(urlStr, baseOrigin);
    const pathname = parsedUrl.pathname;
    const method = getRequestMethod(input, init);
    // 1. 退出登录与应急账号安全 RPC（改密、登录设备管理、撤销改密申请不受熔断阻断）
    if (pathname === "/auth/v1/logout") {
      return true;
    }
    if (
      method === "POST" &&
      (pathname === "/rest/v1/rpc/change_own_password" ||
        pathname === "/rest/v1/rpc/revoke_my_login_session" ||
        pathname === "/rest/v1/rpc/get_my_login_sessions" ||
        pathname === "/rest/v1/rpc/cancel_own_password_reset_request")
    ) {
      return true;
    }
    // 2. 高优先级考场离线交卷云备份作用域（放行备份读写、元数据校验及过期 JWT 刷新，不放行无关并发请求）
    if (highPriorityDepth > 0) {
      if (
        (method === "GET" || method === "POST" || method === "PUT" || method === "PATCH") &&
        pathname.startsWith("/storage/v1/object/user-backups/")
      ) {
        return true;
      }
      if (
        (method === "GET" || method === "POST" || method === "PUT" || method === "PATCH") &&
        pathname === "/rest/v1/user_backups"
      ) {
        return true;
      }
      if (
        method === "POST" &&
        (pathname === "/rest/v1/rpc/prepare_user_backup_upload" ||
          pathname === "/rest/v1/rpc/commit_user_backup_metadata" ||
          pathname === "/rest/v1/rpc/release_user_backup_lease")
      ) {
        return true;
      }
      if (
        method === "POST" &&
        pathname === "/auth/v1/token" &&
        parsedUrl.searchParams.get("grant_type") === "refresh_token"
      ) {
        return true;
      }
    }
    // 3. 携带了高优先级标头的关键请求（大小写不敏感）
    if (typeof Request !== "undefined" && input instanceof Request) {
      if ((input.headers.get("x-enway-priority") || "").toLowerCase() === "high") return true;
    }
    const headers = init?.headers;
    if (headers) {
      if (typeof Headers !== "undefined" && headers instanceof Headers) {
        if ((headers.get("x-enway-priority") || "").toLowerCase() === "high") return true;
      } else if (Array.isArray(headers)) {
        if (headers.some(([k, v]) => k.toLowerCase() === "x-enway-priority" && String(v).toLowerCase() === "high")) {
          return true;
        }
      } else if (typeof headers === "object") {
        if (
          Object.entries(headers as Record<string, unknown>).some(
            ([k, v]) => k.toLowerCase() === "x-enway-priority" && String(v).toLowerCase() === "high"
          )
        ) {
          return true;
        }
      }
    }
  } catch {}
  return false;
}

function parseRetryAfterMs(headerVal: string | null): number | null {
  if (!headerVal) return null;
  const trimmed = headerVal.trim();
  if (!trimmed) return null;
  if (/^\d+$/.test(trimmed)) {
    const parsedSec = parseInt(trimmed, 10);
    return Math.min(30, Math.max(1, parsedSec)) * 1000;
  }
  const targetMs = Date.parse(trimmed);
  if (!Number.isNaN(targetMs)) {
    const delta = targetMs - Date.now();
    if (delta > 0) {
      return Math.min(30_000, Math.max(1000, delta));
    }
  }
  return null;
}

/**
 * 专供 Supabase client 使用的全局 fetch 拦截代理
 */
export async function sentinelFetch(
  input: RequestInfo | URL,
  init?: RequestInit
): Promise<Response> {
  const now = Date.now();
  syncCircuitFromStorage(now);
  const isExempt = isExemptRequest(input, init);

  // 1. 如果断路器处于 OPEN 状态
  if (circuitState === "OPEN") {
    if (now >= cooldownExpiresAt) {
      // 冷却期满，转为半开嗅探状态
      circuitState = "HALF_OPEN";
      halfOpenProbeInFlight = false;
      emitSentinelAlert();
    } else if (!isExempt) {
      // 拦截并阻断请求，直接返回合成的 429 响应，杜绝物理打到 Supabase 云端
      mutateStats((s) => {
        s.blockedRequests += 1;
      });
      emitSentinelAlert();

      const remainingSec = Math.ceil((cooldownExpiresAt - now) / 1000);
      return new Response(
        JSON.stringify({
          error: "Client Quota Sentinel Tripped",
          message: `客户端流量防刷保护生效中：检测到异常高频请求，已暂时挂起网络同步（还剩 ${remainingSec} 秒）。`,
          sentinel_blocked: true,
        }),
        {
          status: 429,
          headers: {
            "Content-Type": "application/json",
            "Retry-After": String(remainingSec),
          },
        }
      );
    }
  }

  // 1b. 半开（HALF_OPEN）单飞探针锁定：仅放行 1 个探测请求，其余并发请求就地拦阻
  let isHalfOpenProbe = false;
  if (circuitState === "HALF_OPEN" && !isExempt) {
    if (halfOpenProbeInFlight) {
      mutateStats((s) => {
        s.blockedRequests += 1;
      });
      emitSentinelAlert();

      return new Response(
        JSON.stringify({
          error: "Client Quota Sentinel Probing",
          message: "客户端断路器半开探测中，请稍候自动恢复。",
          sentinel_blocked: true,
        }),
        {
          status: 429,
          headers: {
            "Content-Type": "application/json",
            "Retry-After": "3",
          },
        }
      );
    }
    halfOpenProbeInFlight = true;
    isHalfOpenProbe = true;
  }

  try {
    // 2. 记录请求与滑动窗口速率监测（豁免请求与半开探针不重复触发窗口惩罚）
    if (!isExempt && !isHalfOpenProbe) {
      getActiveWindowCount(now);
      requestTimestamps.push(now);
      const windowCount = requestTimestamps.length;

      // 二级硬熔断：10s 内请求超 25 次
      if (windowCount > HARD_LIMIT) {
        console.warn(
          `[Sentinel] ⚠️ 触发断路器硬熔断！10秒内发起 ${windowCount} 次 API 请求，进入 30 秒保护冷静期。`
        );
        tripCircuitBreaker(true);

        return new Response(
          JSON.stringify({
            error: "Client Quota Sentinel Tripped",
            message: "请求过于频繁，云端通信已暂停 30 秒，请稍后重试。",
            sentinel_blocked: true,
          }),
          {
            status: 429,
            headers: {
              "Content-Type": "application/json",
              "Retry-After": "30",
            },
          }
        );
      }

      // 一级软限削峰：10s 内请求超 12 次，执行微排队退避延迟
      if (windowCount > SOFT_LIMIT) {
        mutateStats((s) => {
          s.throttledRequests += 1;
        });
        const excess = windowCount - SOFT_LIMIT;
        const backoffMs = Math.min(1000, excess * 150 + Math.floor(Math.random() * 100));
        await sleepWithAbort(backoffMs, getRequestSignal(input, init));
        syncCircuitFromStorage(Date.now());
        if (circuitState === "OPEN") {
          mutateStats((s) => {
            s.blockedRequests += 1;
          });
          emitSentinelAlert();
          const remainingSec = Math.max(1, Math.ceil((cooldownExpiresAt - Date.now()) / 1000));
          return new Response(
            JSON.stringify({
              error: "Client Quota Sentinel Tripped",
              message: `客户端流量防刷保护生效中：已暂停云端通信（还剩 ${remainingSec} 秒）。`,
              sentinel_blocked: true,
            }),
            {
              status: 429,
              headers: {
                "Content-Type": "application/json",
                "Retry-After": String(remainingSec),
              },
            }
          );
        }
      }
    }

    // 3. 执行物理网络请求（仅针对幂等 GET/HEAD 请求执行指数退避重试；429/503/504 重试耗尽立即熔断）
    const method = getRequestMethod(input, init);
    const canAutoRetry = isIdempotentMethod(method);
    const signal = getRequestSignal(input, init);
    // 针对云端存档下载强制 bypass 浏览器 HTTP 缓存，避免合并读到陈旧 backup.json (P1-3)
    let effectiveInit = init;
    if (method === "GET") {
      try {
        const urlStr = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
        const baseOrigin = typeof window !== "undefined" ? window.location.origin : "https://enway.local";
        const parsedPath = new URL(urlStr, baseOrigin).pathname;
        if (parsedPath.startsWith("/storage/v1/object/user-backups/")) {
          effectiveInit = { ...(init || {}), cache: "no-store" };
        }
      } catch {}
    }
    const MAX_EXTERNAL_RETRIES = 2;
    let attempt = 0;

    while (true) {
      if (signal?.aborted) {
        throw createAbortError();
      }
      try {
        const res = await fetch(input, effectiveInit);
        mutateStats((s) => {
          s.totalRequests += 1;
        });

        // 半开嗅探请求：仅真正非 429 且非 5xx 响应才安全闭合；否则立刻重新跳闸回 OPEN
        if (isHalfOpenProbe) {
          const isHealthy = res.status < 500 && res.status !== 429;
          if (isHealthy) {
            circuitState = "CLOSED";
            cooldownExpiresAt = 0;
            requestTimestamps = [];
            persistCircuitExpiry(0);
            emitSentinelAlert();
          } else {
            tripCircuitBreaker(false);
          }
          return res;
        }

        // 如果遇到云端 429/503/504
        if (res.status === 429 || res.status === 503 || res.status === 504) {
          if (canAutoRetry && attempt < MAX_EXTERNAL_RETRIES) {
            let delayMs = 1000 * Math.pow(2, attempt) + Math.floor(Math.random() * 500);
            const parsedRetryAfter = parseRetryAfterMs(res.headers?.get ? res.headers.get("Retry-After") : null);
            if (parsedRetryAfter !== null) {
              delayMs = parsedRetryAfter;
            }
            attempt++;
            await sleepWithAbort(delayMs, signal);
            syncCircuitFromStorage(Date.now());
            if (!isExempt && circuitState === "OPEN") {
              return res;
            }
            continue;
          }

          // 重试耗尽（或非幂等请求不可重试）：仅在线且 10s 内连续失败达阈值时触发全局熔断，避免单次瞬断或登录抖动误杀全站
          if (!isExempt && (typeof navigator === "undefined" || navigator.onLine !== false)) {
            const failNow = Date.now();
            failureTimestamps = failureTimestamps.filter((ts) => failNow - ts < FAILURE_WINDOW_MS);
            failureTimestamps.push(failNow);
            if (failureTimestamps.length >= FAILURE_TRIP_THRESHOLD) {
              failureTimestamps = [];
              tripCircuitBreaker(false);
            }
          }
          return res;
        }

        if (res.status < 500 && res.status !== 429) {
          failureTimestamps = [];
        }
        return res;
      } catch (err) {
        if (isAbortError(err, signal)) {
          throw err;
        }

        mutateStats((s) => {
          s.totalRequests += 1;
        });

        if (isHalfOpenProbe) {
          tripCircuitBreaker(false);
          throw err;
        }

        if (canAutoRetry && attempt < MAX_EXTERNAL_RETRIES) {
          const backoff = 1000 * Math.pow(2, attempt) + Math.floor(Math.random() * 500);
          attempt++;
          await sleepWithAbort(backoff, signal);
          syncCircuitFromStorage(Date.now());
          if (!isExempt && circuitState === "OPEN") {
            throw err;
          }
          continue;
        }
        if (!isExempt && (typeof navigator === "undefined" || navigator.onLine !== false)) {
          const failNow = Date.now();
          failureTimestamps = failureTimestamps.filter((ts) => failNow - ts < FAILURE_WINDOW_MS);
          failureTimestamps.push(failNow);
          if (failureTimestamps.length >= FAILURE_TRIP_THRESHOLD) {
            failureTimestamps = [];
            tripCircuitBreaker(false);
          }
        }
        throw err;
      }
    }
  } finally {
    if (isHalfOpenProbe) {
      halfOpenProbeInFlight = false;
    }
  }
}

/**
 * 快捷读取当前断路器状态
 */
export function getCircuitBreakerState(): {
  state: CircuitBreakerState;
  remainingCooldown: number;
  recentRps: number;
} {
  const now = Date.now();
  syncCircuitFromStorage(now);
  const count = getActiveWindowCount(now);
  const remaining = Math.max(0, Math.ceil((cooldownExpiresAt - now) / 1000));
  return {
    state: circuitState,
    remainingCooldown: remaining,
    recentRps: Number((count / (WINDOW_MS / 1000)).toFixed(1)),
  };
}
