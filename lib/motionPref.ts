export type MotionLevel = "full" | "lite" | "off";

export const MOTION_STORAGE_KEY = "enway_motion";
export const MOTION_EVENT_NAME = "enway_motion_changed";

/**
 * Full motion is unconditionally enabled across all devices and OS settings.
 * Compatibility exports remain intact for motion/gesture consumers.
 */
export function getSavedMotionPref(): MotionLevel | null {
  return "full";
}

export function resolveMotionLevel(): MotionLevel {
  return "full";
}

export function getActiveMotionLevel(): MotionLevel {
  return "full";
}

export function isValidMotionLevel(value: string | null | undefined): value is MotionLevel {
  return value === "full" || value === "lite" || value === "off";
}

export function applyMotionLevel(_level: MotionLevel = "full", _persist = false): void {
  if (typeof document !== "undefined") {
    document.documentElement.dataset.motion = "full";
  }
  if (typeof window !== "undefined") {
    try {
      localStorage.removeItem(MOTION_STORAGE_KEY);
    } catch {}
    window.dispatchEvent(new CustomEvent(MOTION_EVENT_NAME, { detail: { level: "full" } }));
  }
}

export function subscribeMotionLevel(_listener: (level: MotionLevel) => void): () => void {
  return () => {};
}
