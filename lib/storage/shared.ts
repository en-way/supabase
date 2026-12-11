import type {
  CloudBackupTombstonesV2,
  LocalLearningState,
  TombstoneDomain,
} from "@/types/storage";

export const FORBIDDEN_OBJECT_KEYS = new Set(["__proto__", "constructor", "prototype"]);
// Tombstone maps hold domain keys including real English words like "prototype" / "constructor".
// Only "__proto__" triggers the Object.prototype setter on plain objects; reads always use hasOwn/getOwn.
export const TOMBSTONE_FORBIDDEN_KEYS = new Set(["__proto__"]);

export const TOMBSTONE_TTL_MS = 90 * 24 * 60 * 60 * 1000;
export const MAX_TOMBSTONES_PER_DOMAIN = 5000;

export const TOMBSTONE_DOMAINS: TombstoneDomain[] = [
  "mistakes",
  "vocabulary",
  "favorites",
  "examResults",
  "examDrafts",
  "practiceDrafts",
  "highlights",
];

export function isPlainRecord(val: unknown): val is Record<string, unknown> {
  return Boolean(val) && typeof val === "object" && !Array.isArray(val);
}

export function hasOwn<T>(obj: Record<string, T> | undefined | null, key: string): boolean {
  return Boolean(obj) && Object.prototype.hasOwnProperty.call(obj, key);
}

export function getOwn<T>(obj: Record<string, T> | undefined | null, key: string): T | undefined {
  return hasOwn(obj, key) ? obj![key] : undefined;
}

export function parseIsoMs(iso?: string): number {
  if (!iso) return 0;
  const ts = Date.parse(iso);
  return Number.isFinite(ts) ? ts : 0;
}

/**
 * Generates an ISO timestamp strictly newer than any known prior timestamp for the record,
 * preventing a slower local device clock from having its edits/deletes overwritten by a faster device.
 */
export function nextMonotonicIso(...prevTimestamps: Array<string | number | undefined>): string {
  let maxPrev = 0;
  for (const prev of prevTimestamps) {
    if (typeof prev === "number") {
      if (Number.isFinite(prev) && prev > maxPrev) maxPrev = prev;
    } else if (typeof prev === "string" && prev) {
      const parsed = parseIsoMs(prev);
      if (parsed > maxPrev) maxPrev = parsed;
    }
  }
  const now = Date.now();
  return new Date(maxPrev >= now ? maxPrev + 1 : now).toISOString();
}

export function getErrorMessage(err: unknown, fallback: string): string {
  if (err instanceof Error && err.message) return err.message;
  if (typeof err === "object" && err !== null && "message" in err) {
    const msg = (err as { message?: unknown }).message;
    if (typeof msg === "string" && msg) return msg;
  }
  return fallback;
}

export function makeHighlightTombstoneKey(passageId: string, text: string): string {
  return `${passageId}::${text.trim().toLowerCase()}`;
}

export function normalizeTombstones(
  raw: unknown,
  nowMs = Date.now(),
  referenceNowMs?: number
): CloudBackupTombstonesV2 {
  const out: CloudBackupTombstonesV2 = {};
  if (!isPlainRecord(raw)) return out;
  // Cap cutoff clock by referenceNowMs when provided so a single far-future device clock cannot purge tombstones
  const effectiveNow =
    typeof referenceNowMs === "number" && Number.isFinite(referenceNowMs) && referenceNowMs > 0
      ? Math.min(nowMs, referenceNowMs)
      : nowMs;
  const cutoff = effectiveNow - TOMBSTONE_TTL_MS;

  for (const domain of TOMBSTONE_DOMAINS) {
    const rawDomain = raw[domain];
    if (!isPlainRecord(rawDomain)) continue;
    const entries: Array<[string, string, number]> = [];
    for (const [k, v] of Object.entries(rawDomain)) {
      if (!k || TOMBSTONE_FORBIDDEN_KEYS.has(k) || typeof v !== "string") continue;
      const ts = parseIsoMs(v);
      if (ts <= 0 || ts < cutoff) continue;
      entries.push([k.slice(0, 400), v, ts]);
    }
    if (entries.length === 0) continue;
    entries.sort((a, b) => b[2] - a[2]);
    const capped = entries
      .slice(0, MAX_TOMBSTONES_PER_DOMAIN)
      .sort((a, b) => a[0].localeCompare(b[0]));
    const domainMap: Record<string, string> = {};
    for (const [k, iso] of capped) {
      domainMap[k] = iso;
    }
    out[domain] = domainMap;
  }
  return out;
}

export function hasAnyTombstones(tombstones?: CloudBackupTombstonesV2): boolean {
  if (!tombstones) return false;
  return TOMBSTONE_DOMAINS.some((d) => {
    const map = tombstones[d];
    return Boolean(map && Object.keys(map).length > 0);
  });
}

export function cloneLearningState(state: LocalLearningState): LocalLearningState {
  if (typeof structuredClone === "function") {
    try {
      return structuredClone(state);
    } catch {
      // Fallback below
    }
  }
  try {
    return JSON.parse(JSON.stringify(state)) as LocalLearningState;
  } catch {
    return { ...state };
  }
}
