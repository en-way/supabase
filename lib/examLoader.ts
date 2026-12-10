import { supabase } from "@/lib/supabase";
import { getCircuitBreakerState } from "@/lib/quotaSentinel";
import type {
  CategoryRecord,
  ExamDetailData,
  ExamLobbyData,
  ExamRecord,
  PassageRecord,
  QuestionRecord,
} from "@/types/exam";

export type { ExamDetailData, ExamLobbyData };

const CACHE_NAME = "enway-static-v3";
const LEGACY_CACHE_NAMES = ["enway-static-v1", "enway-static-v2"];
const hasCacheStorage = typeof window !== "undefined" && "caches" in window;

// Purge legacy caches on client load
if (hasCacheStorage) {
  LEGACY_CACHE_NAMES.forEach((oldName) => {
    caches.delete(oldName).catch(() => {});
  });
}

// In-memory session cache for loaded exam packages (Tier 1: 0ms, LRU capped)
const MAX_EXAM_MEMORY_CACHE = 20;
const examDetailMemoryCache = new Map<string, ExamDetailData>();
let lobbyMemoryCache: ExamLobbyData | null = null;
let hasRevalidatedLobby = false;

function putExamMemoryCache(examId: string, data: ExamDetailData) {
  if (examDetailMemoryCache.has(examId)) {
    examDetailMemoryCache.delete(examId);
  } else if (examDetailMemoryCache.size >= MAX_EXAM_MEMORY_CACHE) {
    const oldestKey = examDetailMemoryCache.keys().next().value;
    if (oldestKey !== undefined) examDetailMemoryCache.delete(oldestKey);
  }
  examDetailMemoryCache.set(examId, data);
}

async function fetchWithTimeout(
  url: string,
  init: RequestInit = {},
  timeoutMs = 8000
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Reads a cached Response object from browser CacheStorage
 */
async function getCachedResponse(url: string): Promise<Response | null> {
  if (!hasCacheStorage) return null;
  try {
    const cache = await caches.open(CACHE_NAME);
    const match = await cache.match(url);
    return match || null;
  } catch {
    return null;
  }
}

/**
 * Stores a Response object into browser CacheStorage
 */
async function putCachedResponse(url: string, res: Response): Promise<void> {
  if (!hasCacheStorage) return;
  try {
    const cache = await caches.open(CACHE_NAME);
    await cache.put(url, res);
  } catch {
    // QuotaExceededError or private browsing restrictions, non-fatal
  }
}

/**
 * Validates that a response is legitimate JSON rather than an HTML SPA fallback
 */
function isJsonResponse(res: Response): boolean {
  if (!res.ok) return false;
  const ct = (res.headers.get("content-type") || "").toLowerCase();
  // Reject HTML fallback (e.g. Cloudflare SPA 404 rewrite returning index.html)
  if (ct.includes("text/html") || ct.includes("text/plain")) return false;
  return ct.includes("application/json") || ct === "";
}

let hasCheckedVersion = false;
let lastVersionCheckTime = 0;
let activeExamVersion = "";
const VERSION_CHECK_THROTTLE_MS = 10 * 60 * 1000; // 10 minutes throttle
const VERSION_CHECK_TIMEOUT_MS = 1500;

let cacheEpoch = 0;
let revalidateTimer: ReturnType<typeof setTimeout> | null = null;
let pendingVersionCheck: Promise<boolean> | null = null;
let pendingLobbyFetch: Promise<ExamLobbyData> | null = null;
const pendingExamFetches = new Map<string, Promise<ExamDetailData | null>>();
const prefetchedExamIds = new Set<string>();
const MAX_CONCURRENT_PREFETCHES = 2;
let activePrefetchCount = 0;

interface NetworkInformationLike {
  saveData?: boolean;
  effectiveType?: string;
}

function canSpeculativelyPrefetch(): boolean {
  if (typeof window === "undefined") return false;
  if (typeof navigator !== "undefined") {
    if (navigator.onLine === false) return false;
    const conn = (navigator as Navigator & { connection?: NetworkInformationLike }).connection;
    if (conn?.saveData) return false;
    if (conn?.effectiveType === "2g" || conn?.effectiveType === "slow-2g") return false;
  }
  if (getCircuitBreakerState().state === "OPEN") return false;
  return true;
}

/**
 * Seeds Tier-1 lobby memory cache from build-time static props without overwriting fresher runtime data.
 */
export function seedLobbyMemoryCache(data: ExamLobbyData): void {
  if (!lobbyMemoryCache && data.categories.length > 0 && data.exams.length > 0) {
    lobbyMemoryCache = data;
  }
}

function safeGetItem(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function safeSetItem(key: string, value: string): void {
  try {
    localStorage.setItem(key, value);
  } catch {
    // Ignore storage access errors in restricted environments
  }
}

function getCurrentExamVersion(): string {
  return activeExamVersion || safeGetItem("enway_exam_version") || "";
}

function withVersionQuery(url: string): string {
  const version = getCurrentExamVersion();
  if (!version) return url;
  const sep = url.includes("?") ? "&" : "?";
  return `${url}${sep}v=${encodeURIComponent(version)}`;
}

async function purgeExamCaches(): Promise<boolean> {
  const clearInMemory = () => {
    cacheEpoch += 1;
    if (revalidateTimer !== null) {
      clearTimeout(revalidateTimer);
      revalidateTimer = null;
    }
    lobbyMemoryCache = null;
    hasRevalidatedLobby = false;
    pendingLobbyFetch = null;
    examDetailMemoryCache.clear();
    pendingExamFetches.clear();
    prefetchedExamIds.clear();
  };

  clearInMemory();
  if (!hasCacheStorage) return false;
  try {
    return await caches.delete(CACHE_NAME);
  } catch {
    return false;
  } finally {
    clearInMemory();
  }
}

/**
 * Checks /data/version.json to determine if the static exam mirror has updated.
 * If a new version hash is detected, automatically purges stale CacheStorage.
 */
export async function checkAndUpdateExamVersion(force = false): Promise<boolean> {
  if (typeof window === "undefined") return false;
  if (pendingVersionCheck) return pendingVersionCheck;

  const now = Date.now();
  if (!force && hasCheckedVersion && now - lastVersionCheckTime < VERSION_CHECK_THROTTLE_MS) {
    return false;
  }

  pendingVersionCheck = (async () => {
    const controller = typeof AbortController !== "undefined" ? new AbortController() : null;
    const timeoutId = controller
      ? setTimeout(() => controller.abort(), VERSION_CHECK_TIMEOUT_MS)
      : null;
    try {
      const res = await fetch("/data/version.json", {
        cache: "no-cache",
        signal: controller?.signal,
      });
      if (!isJsonResponse(res)) return false;
      const payload = await res.json();
      const version = typeof payload?.version === "string" ? payload.version.trim() : "";
      if (!version) return false;

      hasCheckedVersion = true;
      lastVersionCheckTime = Date.now();
      activeExamVersion = version;

      const storedVersion = safeGetItem("enway_exam_version");
      if (storedVersion !== version) {
        if (storedVersion) {
          console.log(`[ExamLoader] Upgrading exam mirror cache: ${storedVersion} -> ${version}`);
        }
        await purgeExamCaches();
        safeSetItem("enway_exam_version", version);
        if (storedVersion) {
          window.dispatchEvent(new CustomEvent("enway_exam_version_updated", { detail: { version } }));
          return true;
        }
        return false;
      }

      return false;
    } catch {
      return false;
    } finally {
      if (timeoutId !== null) clearTimeout(timeoutId);
      pendingVersionCheck = null;
    }
  })();

  return pendingVersionCheck;
}

function triggerBackgroundVersionCheck(): void {
  if (typeof window === "undefined" || hasCheckedVersion) return;
  void checkAndUpdateExamVersion(false).catch(() => {});
}

// Background foreground wake-up listener for PWA and mobile tabs
if (typeof window !== "undefined") {
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") {
      checkAndUpdateExamVersion(false).catch(() => {});
    }
  });
}

/**
 * Background silent revalidation for lobby metadata
 */
function revalidateLobbyInBackground() {
  if (typeof window === "undefined") return;
  const startEpoch = cacheEpoch;
  if (revalidateTimer !== null) {
    clearTimeout(revalidateTimer);
  }
  revalidateTimer = setTimeout(async () => {
    revalidateTimer = null;
    if (startEpoch !== cacheEpoch) return;
    try {
      const [catRes, examRes] = await Promise.all([
        fetchWithTimeout(withVersionQuery("/data/categories.json"), { cache: "reload" }),
        fetchWithTimeout(withVersionQuery("/data/exams.json"), { cache: "reload" }),
      ]);
      if (startEpoch !== cacheEpoch) return;
      if (isJsonResponse(catRes) && isJsonResponse(examRes)) {
        const catClone = catRes.clone();
        const examClone = examRes.clone();
        const categories = await catRes.json();
        const exams = await examRes.json();
        if (!Array.isArray(categories) || !Array.isArray(exams)) return;
        if (startEpoch !== cacheEpoch) return;

        await Promise.all([
          putCachedResponse("/data/categories.json", catClone),
          putCachedResponse("/data/exams.json", examClone),
        ]);
        if (startEpoch !== cacheEpoch) return;

        lobbyMemoryCache = { categories, exams };
        window.dispatchEvent(
          new CustomEvent("enway_lobby_revalidated", {
            detail: { categories, exams },
          })
        );
      }
    } catch {
      // Offline / network failure during silent background revalidate is safe to ignore
    }
  }, 1000);
}

/**
 * Loads exam lobby data (categories + approved exams).
 * Priority: 
 *   Tier 1: In-memory cache & Browser CacheStorage (0ms, 0 network, offline ready)
 *   Tier 2: Cloudflare Pages static CDN -> update CacheStorage
 *   Tier 3: Supabase fallback
 */
export async function fetchExamLobbyData(): Promise<ExamLobbyData> {
  if (pendingLobbyFetch) {
    return pendingLobbyFetch;
  }

  // Non-blocking background version check (SWR): never stall first paint on version.json RTT
  triggerBackgroundVersionCheck();

  // Tier 1a: Instant memory cache (including build-time seeded metadata)
  if (lobbyMemoryCache) {
    if (!hasRevalidatedLobby) {
      hasRevalidatedLobby = true;
      revalidateLobbyInBackground();
    }
    return lobbyMemoryCache;
  }

  const startEpoch = cacheEpoch;
  const task = (async (): Promise<ExamLobbyData> => {
    // Tier 1b: Check browser persistent CacheStorage
    try {
      const [cachedCat, cachedExam] = await Promise.all([
        getCachedResponse("/data/categories.json"),
        getCachedResponse("/data/exams.json"),
      ]);

      if (cachedCat && cachedExam) {
        const categories = await cachedCat.json();
        const exams = await cachedExam.json();
        if (Array.isArray(categories) && Array.isArray(exams)) {
          const result: ExamLobbyData = {
            categories: categories as CategoryRecord[],
            exams: exams as ExamRecord[],
          };
          if (startEpoch === cacheEpoch) {
            lobbyMemoryCache = result;
            // Silent background revalidation (at most once per session)
            if (!hasRevalidatedLobby) {
              hasRevalidatedLobby = true;
              revalidateLobbyInBackground();
            }
          }
          return result;
        }
      }
    } catch (err) {
      console.warn("[ExamLoader] CacheStorage lookup failed:", err);
    }

    // 2. Tier 2: Fetch from Cloudflare Pages static CDN (CacheStorage miss bypasses stale browser HTTP cache)
    try {
      const fetchCacheMode: RequestCache = getCurrentExamVersion() ? "reload" : "no-store";
      const [catRes, examRes] = await Promise.all([
        fetchWithTimeout(withVersionQuery("/data/categories.json"), { cache: fetchCacheMode }),
        fetchWithTimeout(withVersionQuery("/data/exams.json"), { cache: fetchCacheMode }),
      ]);

      if (isJsonResponse(catRes) && isJsonResponse(examRes)) {
        const catClone = catRes.clone();
        const examClone = examRes.clone();
        const categories = await catRes.json();
        const exams = await examRes.json();
        if (Array.isArray(categories) && Array.isArray(exams)) {
          const result: ExamLobbyData = {
            categories: categories as CategoryRecord[],
            exams: exams as ExamRecord[],
          };
          if (startEpoch === cacheEpoch) {
            putCachedResponse("/data/categories.json", catClone);
            putCachedResponse("/data/exams.json", examClone);
            lobbyMemoryCache = result;
          }
          return result;
        }
      }
    } catch (e) {
      console.warn("[ExamLoader] Static lobby cache miss or network failure, falling back to Supabase:", e);
    }

    // 3. Tier 3: Fallback to Supabase PostgREST with explicit fields
    try {
      const [catRes, examRes] = await Promise.all([
        supabase.from("categories").select("id, name, description, sort_order").order("sort_order"),
        supabase
          .from("exams")
          .select(`
            id, category_id, title, year, exam_type, duration_minutes, total_score, pass_score,
            questions(count),
            passages(count)
          `)
          .eq("is_published", true)
          .in("approval_status", ["approved", "pending_delete"])
          .order("year", { ascending: false }),
      ]);

      if (catRes.error) throw catRes.error;
      if (examRes.error) throw examRes.error;

      const result: ExamLobbyData = {
        categories: (catRes.data || []) as CategoryRecord[],
        exams: (examRes.data || []) as ExamRecord[],
      };
      if (startEpoch === cacheEpoch && (result.categories.length > 0 || result.exams.length > 0)) {
        lobbyMemoryCache = result;
      }
      return result;
    } catch (err) {
      console.warn("[ExamLoader] Supabase fallback query failed:", err);
      return { categories: [], exams: [] };
    }
  })();

  pendingLobbyFetch = task;
  try {
    return await task;
  } finally {
    if (pendingLobbyFetch === task) {
      pendingLobbyFetch = null;
    }
  }
}

/**
 * Loads full exam details (exam info + passages + questions).
 * Tier 1: In-memory cache (0ms).
 * Tier 2: Browser persistent CacheStorage (0 network, 100% offline capable).
 * Tier 3: Cloudflare Pages static CDN mirror (/data/exams/{id}.json) (15ms, 0 Supabase DB quota).
 * Tier 4: Falls back to Supabase PostgREST if not present in static mirror.
 */
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function fetchExamDetailWithFallback(examId: string): Promise<ExamDetailData | null> {
  if (!examId || !UUID_RE.test(examId)) return null;

  const pending = pendingExamFetches.get(examId);
  if (pending) {
    return pending;
  }

  const staticUrl = `/data/exams/${encodeURIComponent(examId)}.json`;

  // Non-blocking background version check (SWR): serve warm Tier 1/2 cache in 0ms
  triggerBackgroundVersionCheck();

  // Tier 1: Synchronous in-memory cache hit
  const memHit = examDetailMemoryCache.get(examId);
  if (memHit) {
    return memHit;
  }

  const task = (async (): Promise<ExamDetailData | null> => {
    const startEpoch = cacheEpoch;

    // Tier 2: Browser persistent CacheStorage
    try {
      const cachedRes = await getCachedResponse(staticUrl);
      if (cachedRes) {
        const data: ExamDetailData = await cachedRes.json();
        if (data && data.exam && Array.isArray(data.passages) && Array.isArray(data.questions)) {
          data.fromStaticMirror = true;
          if (startEpoch === cacheEpoch) {
            putExamMemoryCache(examId, data);
          }
          return data;
        }
      }
    } catch (err) {
      console.warn(`[ExamLoader] Error reading CacheStorage for ${staticUrl}:`, err);
    }

    // 3. Tier 3: Try Cloudflare Pages static CDN mirror (versioned URL + reload bypasses stale HTTP disk cache)
    try {
      const fetchCacheMode: RequestCache = getCurrentExamVersion() ? "reload" : "no-store";
      const res = await fetchWithTimeout(withVersionQuery(staticUrl), {
        cache: fetchCacheMode,
      });
      if (isJsonResponse(res)) {
        const clone = res.clone();
        const data: ExamDetailData = await res.json();
        if (data && data.exam && Array.isArray(data.passages) && Array.isArray(data.questions)) {
          data.fromStaticMirror = true;
          if (startEpoch === cacheEpoch) {
            putCachedResponse(staticUrl, clone);
            putExamMemoryCache(examId, data);
          }
          return data;
        }
      }
    } catch {
      console.warn(`[ExamLoader] Static exam ${staticUrl} not found or network offline, trying Supabase...`);
    }

    // Tier 4: Fallback to Supabase PostgREST with explicit column projection
    try {
      const { data: examData, error: examErr } = await supabase
        .from("exams")
        .select("id, category_id, title, year, exam_type, duration_minutes, total_score, pass_score")
        .eq("id", examId)
        .eq("is_published", true)
        .in("approval_status", ["approved", "pending_delete"])
        .single();
      if (examErr) throw examErr;
      if (!examData) return null;

      const [pRes, qRes] = await Promise.all([
        supabase
          .from("passages")
          .select("id, exam_id, category_id, section_type, title, content, sort_order")
          .eq("exam_id", examId)
          .order("sort_order"),
        supabase
          .from("questions")
          .select("id, exam_id, passage_id, category_id, q_type, stem, options, correct_answer, explanation, points, sort_order")
          .eq("exam_id", examId)
          .order("sort_order"),
      ]);

      if (pRes.error) throw pRes.error;
      if (qRes.error) throw qRes.error;

      const result: ExamDetailData = {
        exam: examData as ExamRecord,
        passages: (pRes.data || []) as PassageRecord[],
        questions: (qRes.data || []) as QuestionRecord[],
        fromStaticMirror: false,
      };

      if (startEpoch === cacheEpoch) {
        putExamMemoryCache(examId, result);
      }
      return result;
    } catch (err) {
      console.error(`[ExamLoader] Failed to load exam ${examId} from Supabase:`, err);
      return null;
    }
  })();

  pendingExamFetches.set(examId, task);
  try {
    return await task;
  } finally {
    if (pendingExamFetches.get(examId) === task) {
      pendingExamFetches.delete(examId);
    }
  }
}

/**
 * Low-priority intent prefetch for static exam JSON (Tier 2 CacheStorage -> Tier 3 Cloudflare Pages CDN ONLY).
 * Strictly zero Supabase fallback, respects offline/saveData/2g/QuotaSentinel, deduplicated & concurrency-capped.
 */
export function prefetchExamDetail(examId: string): void {
  if (!examId || !UUID_RE.test(examId)) return;
  if (
    examDetailMemoryCache.has(examId) ||
    pendingExamFetches.has(examId) ||
    prefetchedExamIds.has(examId)
  ) {
    return;
  }
  if (activePrefetchCount >= MAX_CONCURRENT_PREFETCHES) return;
  if (!canSpeculativelyPrefetch()) return;

  prefetchedExamIds.add(examId);
  activePrefetchCount += 1;
  const startEpoch = cacheEpoch;
  const staticUrl = `/data/exams/${encodeURIComponent(examId)}.json`;

  void (async () => {
    try {
      // 1. Warm Tier 1 memory from Tier 2 CacheStorage if already persisted
      const cachedRes = await getCachedResponse(staticUrl);
      if (cachedRes) {
        const data: ExamDetailData = await cachedRes.json();
        if (data && data.exam && Array.isArray(data.passages) && Array.isArray(data.questions)) {
          data.fromStaticMirror = true;
          if (startEpoch === cacheEpoch) {
            putExamMemoryCache(examId, data);
          }
          return;
        }
      }

      if (!canSpeculativelyPrefetch() || startEpoch !== cacheEpoch) return;

      // 2. Low-priority static CDN fetch (never falls back to Supabase)
      const fetchCacheMode: RequestCache = getCurrentExamVersion() ? "default" : "no-cache";
      const res = await fetchWithTimeout(
        withVersionQuery(staticUrl),
        { cache: fetchCacheMode, priority: "low" } as RequestInit,
        6000
      );
      if (startEpoch !== cacheEpoch || !isJsonResponse(res)) return;
      const clone = res.clone();
      const data: ExamDetailData = await res.json();
      if (data && data.exam && Array.isArray(data.passages) && Array.isArray(data.questions)) {
        data.fromStaticMirror = true;
        if (startEpoch === cacheEpoch) {
          void putCachedResponse(staticUrl, clone);
          putExamMemoryCache(examId, data);
        }
      }
    } catch {
      // Speculative prefetch failure is completely silent; allow future retry on real navigation or hover
      if (startEpoch === cacheEpoch) {
        prefetchedExamIds.delete(examId);
      }
    } finally {
      activePrefetchCount = Math.max(0, activePrefetchCount - 1);
    }
  })();
}

/**
 * Manually invalidates or clears the static cache
 */
export async function clearStaticExamCache(): Promise<boolean> {
  const purged = await purgeExamCaches();
  await checkAndUpdateExamVersion(true).catch(() => false);
  return purged;
}
