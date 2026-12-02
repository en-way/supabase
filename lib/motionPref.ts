export type MotionLevel = "full" | "lite" | "off";

export const MOTION_STORAGE_KEY = "enway_motion";
export const MOTION_EVENT_NAME = "enway_motion_changed";

function detectLowEndDevice(): boolean {
  if (typeof navigator === "undefined") return false;
  const cores = typeof navigator.hardwareConcurrency === "number" ? navigator.hardwareConcurrency : 8;
  const mem =
    typeof (navigator as Navigator & { deviceMemory?: number }).deviceMemory === "number"
      ? (navigator as Navigator & { deviceMemory?: number }).deviceMemory!
      : 8;
  return cores <= 4 || mem <= 4;
}

export function getSavedMotionPref(): MotionLevel | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(MOTION_STORAGE_KEY);
    if (raw === "full" || raw === "lite" || raw === "off") return raw;
  } catch {}
  return null;
}

export function resolveMotionLevel(): MotionLevel {
  if (typeof window === "undefined") return "full";
  const saved = getSavedMotionPref();
  if (saved) return saved;
  try {
    if (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      return "off";
    }
  } catch {}
  return detectLowEndDevice() ? "lite" : "full";
}

export function getActiveMotionLevel(): MotionLevel {
  if (typeof document !== "undefined") {
    const attr = document.documentElement.dataset.motion;
    if (attr === "full" || attr === "lite" || attr === "off") return attr;
  }
  return resolveMotionLevel();
}

export function isValidMotionLevel(value: string | null | undefined): value is MotionLevel {
  return value === "full" || value === "lite" || value === "off";
}

export function applyMotionLevel(level: MotionLevel, persist = true): void {
  const safeLevel: MotionLevel = isValidMotionLevel(level) ? level : "full";
  if (typeof document !== "undefined") {
    document.documentElement.dataset.motion = safeLevel;
  }
  if (persist && typeof window !== "undefined") {
    try {
      localStorage.setItem(MOTION_STORAGE_KEY, safeLevel);
    } catch {}
  }
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent(MOTION_EVENT_NAME, { detail: { level: safeLevel } }));
  }
}

export function subscribeMotionLevel(listener: (level: MotionLevel) => void): () => void {
  if (typeof window === "undefined") return () => {};
  const handleCustom = (e: Event) => {
    const detailLevel = (e as CustomEvent<{ level?: string }>).detail?.level;
    listener(isValidMotionLevel(detailLevel) ? detailLevel : getActiveMotionLevel());
  };
  const handleStorage = (e: StorageEvent) => {
    if (e.key === null || e.key === MOTION_STORAGE_KEY) {
      const next = resolveMotionLevel();
      if (typeof document !== "undefined") {
        document.documentElement.dataset.motion = next;
      }
      listener(next);
    }
  };
  window.addEventListener(MOTION_EVENT_NAME, handleCustom);
  window.addEventListener("storage", handleStorage);
  return () => {
    window.removeEventListener(MOTION_EVENT_NAME, handleCustom);
    window.removeEventListener("storage", handleStorage);
  };
}
