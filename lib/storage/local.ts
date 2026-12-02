import { supabase } from "../supabase";
import { clearResolvedWordCache } from "../dictionary";
import { resetSentinelState } from "../quotaSentinel";
import type {
  QuestionOption,
  MistakeItem,
  VocabItem,
  FavoriteItem,
  ExamDraft,
  PracticeDraft,
  ExamResult,
  HighlightItem,
  LocalLearningState,
  CloudBackupTombstonesV2,
  TombstoneDomain,
} from "@/types/storage";

function isQuotaExceededError(err: unknown): boolean {
  if (typeof err !== "object" || err === null) return false;
  const errObj = err as { name?: unknown; code?: unknown };
  return (
    errObj.name === "QuotaExceededError" ||
    errObj.name === "NS_ERROR_DOM_QUOTA_REACHED" ||
    errObj.code === 22 ||
    errObj.code === 1014
  );
}

/**
 * Resilient Options Parser:
 * Normalizes options whether entered in Supabase Table Editor as:
 * 1. Standard Array: [{"key":"A","text":"..."}, {"key":"B","text":"..."}]
 * 2. Simple Object: {"A":"...", "B":"..."}
 * 3. Array of strings: ["Option A text", "Option B text"]
 */
export function normalizeOptions(raw: unknown): QuestionOption[] {
  if (!raw) return [];
  if (Array.isArray(raw)) {
    return raw.map((item, idx) => {
      if (typeof item === "string") {
        const key = String.fromCharCode(65 + idx);
        return { key, text: item };
      }
      const obj = typeof item === "object" && item !== null ? (item as Record<string, unknown>) : null;
      return {
        key: String(obj?.key || String.fromCharCode(65 + idx)).trim().toUpperCase(),
        text: String(obj?.text || ""),
      };
    });
  }
  if (typeof raw === "object") {
    const obj = raw as Record<string, unknown>;
    const keys = Object.keys(obj).sort();
    return keys.map((k) => ({
      key: k.trim().toUpperCase(),
      text: String(obj[k] || ""),
    }));
  }
  if (typeof raw === "string") {
    try {
      const parsed: unknown = JSON.parse(raw);
      return normalizeOptions(parsed);
    } catch {
      return [];
    }
  }
  return [];
}

const STORAGE_KEY = "enway_local_learning_data";
const LAST_USER_ID_KEY = "enway_last_user_id";
const LEGACY_LAST_RECONCILE_KEY = "enway_last_reconcile_ts";
const LAST_SYNCED_CLOUD_HASH_PREFIX = "enway_last_synced_cloud_hash_";
const HIGHLIGHTS_STORAGE_PREFIX = "enway_highlights_";
const LOGIN_SYNCING_TS_KEY = "enway_login_syncing_ts";
const SYNC_EPOCH_KEY = "enway_local_sync_epoch";
const LOGIN_SYNC_TIMEOUT_MS = 30_000;

const FORBIDDEN_OBJECT_KEYS = new Set(["__proto__", "constructor", "prototype"]);

const MAX_HIGHLIGHTS_PER_PASSAGE = 50;
const MAX_HIGHLIGHT_PASSAGES = 200;
const MAX_HIGHLIGHT_TEXT_LEN = 300;
const MAX_MISTAKE_ITEMS = 5000;
const MAX_FAVORITE_ITEMS = 5000;
const MAX_VOCAB_ITEMS = 2000;
const MAX_VOCAB_WORD_LEN = 64;
const MAX_VOCAB_TRANSLATION_LEN = 500;
const MAX_NOTE_LEN = 1000;
const MAX_EXAM_REMAINING_SECONDS = 36_000;
export const TOMBSTONE_TTL_MS = 90 * 24 * 60 * 60 * 1000;
const MAX_TOMBSTONES_PER_DOMAIN = 1000;
const TOMBSTONE_DOMAINS: TombstoneDomain[] = [
  "mistakes",
  "vocabulary",
  "favorites",
  "examResults",
  "examDrafts",
  "practiceDrafts",
  "highlights",
];

function isPlainRecord(val: unknown): val is Record<string, unknown> {
  return Boolean(val) && typeof val === "object" && !Array.isArray(val);
}

function parseIsoMsSafe(iso?: string): number {
  if (!iso) return 0;
  const ts = Date.parse(iso);
  return Number.isFinite(ts) ? ts : 0;
}

export function makeHighlightTombstoneKey(passageId: string, text: string): string {
  return `${passageId}::${text.trim().toLowerCase()}`;
}

export function normalizeTombstones(
  raw: unknown,
  nowMs = Date.now()
): CloudBackupTombstonesV2 {
  const out: CloudBackupTombstonesV2 = {};
  if (!isPlainRecord(raw)) return out;
  const cutoff = nowMs - TOMBSTONE_TTL_MS;

  for (const domain of TOMBSTONE_DOMAINS) {
    const rawDomain = raw[domain];
    if (!isPlainRecord(rawDomain)) continue;
    const entries: Array<[string, string, number]> = [];
    for (const [k, v] of Object.entries(rawDomain)) {
      if (!k || FORBIDDEN_OBJECT_KEYS.has(k) || typeof v !== "string") continue;
      const ts = parseIsoMsSafe(v);
      if (ts <= 0 || ts < cutoff) continue;
      entries.push([k.slice(0, 400), v, ts]);
    }
    if (entries.length === 0) continue;
    entries.sort((a, b) => b[2] - a[2]);
    const capped = entries.slice(0, MAX_TOMBSTONES_PER_DOMAIN).sort((a, b) => a[0].localeCompare(b[0]));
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

function setStateTombstone(
  state: LocalLearningState,
  domain: TombstoneDomain,
  key: string,
  iso = new Date().toISOString()
): void {
  if (!key || FORBIDDEN_OBJECT_KEYS.has(key)) return;
  if (!state.tombstones || typeof state.tombstones !== "object") {
    state.tombstones = {};
  }
  const existing = state.tombstones[domain] || {};
  existing[key.slice(0, 400)] = iso;
  state.tombstones[domain] = existing;
  state.tombstones = normalizeTombstones(state.tombstones);
}

function clearStateTombstone(
  state: LocalLearningState,
  domain: TombstoneDomain,
  key: string
): void {
  if (!key || FORBIDDEN_OBJECT_KEYS.has(key) || !state.tombstones?.[domain]) return;
  if (Object.prototype.hasOwnProperty.call(state.tombstones[domain], key)) {
    delete state.tombstones[domain]![key];
    if (Object.keys(state.tombstones[domain]!).length === 0) {
      delete state.tombstones[domain];
    }
  }
}

function sanitizeStringMap(raw: unknown): Record<string, string> {
  const out: Record<string, string> = {};
  if (!isPlainRecord(raw)) return out;
  for (const [k, v] of Object.entries(raw)) {
    if (FORBIDDEN_OBJECT_KEYS.has(k)) continue;
    if (typeof v === "string") {
      out[k] = v.slice(0, 128);
    }
  }
  return out;
}

export function normalizeLearningState(parsed: unknown): LocalLearningState {
  if (!isPlainRecord(parsed)) {
    return {
      mistakes: [],
      vocabulary: [],
      favorites: [],
      examResults: {},
      examDrafts: {},
      practiceDrafts: {},
    };
  }

  const mistakeById = new Map<string, MistakeItem>();
  if (Array.isArray(parsed.mistakes)) {
    for (const item of parsed.mistakes) {
      if (!isPlainRecord(item) || typeof item.questionId !== "string" || !item.questionId.trim()) {
        continue;
      }
      const qId = item.questionId.trim().slice(0, 128);
      if (!qId || FORBIDDEN_OBJECT_KEYS.has(qId)) continue;
      const normalized: MistakeItem = {
        questionId: qId,
        examId: typeof item.examId === "string" ? item.examId.slice(0, 128) : undefined,
        categoryId: typeof item.categoryId === "string" ? item.categoryId.slice(0, 128) : undefined,
        wrongAnswer:
          typeof item.wrongAnswer === "string" && item.wrongAnswer
            ? item.wrongAnswer.slice(0, 128)
            : "未作答",
        wrongCount:
          typeof item.wrongCount === "number" && Number.isFinite(item.wrongCount) && item.wrongCount > 0
            ? Math.min(10000, Math.floor(item.wrongCount))
            : 1,
        isMastered: Boolean(item.isMastered),
        lastWrongAt: typeof item.lastWrongAt === "string" ? item.lastWrongAt.slice(0, 64) : "",
      };
      if (typeof item.updatedAt === "string" && item.updatedAt) {
        normalized.updatedAt = item.updatedAt.slice(0, 64);
      }
      if (typeof item.stem === "string") normalized.stem = item.stem;
      if (Array.isArray(item.options)) normalized.options = normalizeOptions(item.options);
      if (typeof item.correctAnswer === "string") normalized.correctAnswer = item.correctAnswer;
      if (typeof item.explanation === "string") normalized.explanation = item.explanation;

      const prev = mistakeById.get(qId);
      if (!prev) {
        if (mistakeById.size < MAX_MISTAKE_ITEMS) {
          mistakeById.set(qId, normalized);
        }
      } else {
        const prevTs = parseIsoMsSafe(prev.updatedAt || prev.lastWrongAt);
        const curTs = parseIsoMsSafe(normalized.updatedAt || normalized.lastWrongAt);
        const winner = curTs >= prevTs ? normalized : prev;
        mistakeById.set(qId, {
          ...winner,
          wrongCount: Math.max(prev.wrongCount || 1, normalized.wrongCount || 1),
        });
      }
    }
  }
  const mistakes = Array.from(mistakeById.values());

  const vocabByWord = new Map<string, VocabItem>();
  if (Array.isArray(parsed.vocabulary)) {
    for (const item of parsed.vocabulary) {
      if (!isPlainRecord(item) || typeof item.word !== "string" || !item.word.trim()) {
        continue;
      }
      const cleanWord = item.word.trim().toLowerCase().slice(0, MAX_VOCAB_WORD_LEN);
      if (!cleanWord || FORBIDDEN_OBJECT_KEYS.has(cleanWord)) continue;
      const normalized: VocabItem = {
        word: cleanWord,
        phonetic: typeof item.phonetic === "string" ? item.phonetic.slice(0, 128) : undefined,
        translation:
          typeof item.translation === "string"
            ? item.translation.slice(0, MAX_VOCAB_TRANSLATION_LEN)
            : "",
        context: typeof item.context === "string" ? item.context.slice(0, 500) : undefined,
        addedAt: typeof item.addedAt === "string" ? item.addedAt.slice(0, 64) : "",
        mastered: Boolean(item.mastered),
        reviewCount:
          typeof item.reviewCount === "number" && Number.isFinite(item.reviewCount) && item.reviewCount >= 0
            ? Math.min(100000, Math.floor(item.reviewCount))
            : 0,
        lastReviewedAt:
          typeof item.lastReviewedAt === "string" && item.lastReviewedAt
            ? item.lastReviewedAt.slice(0, 64)
            : undefined,
      };
      const prev = vocabByWord.get(cleanWord);
      if (!prev) {
        if (vocabByWord.size < MAX_VOCAB_ITEMS) {
          vocabByWord.set(cleanWord, normalized);
        }
      } else {
        const prevTs = parseIsoMsSafe(prev.lastReviewedAt || prev.addedAt);
        const curTs = parseIsoMsSafe(normalized.lastReviewedAt || normalized.addedAt);
        const winner = curTs >= prevTs ? normalized : prev;
        vocabByWord.set(cleanWord, {
          ...winner,
          reviewCount: Math.max(prev.reviewCount || 0, normalized.reviewCount || 0),
        });
      }
    }
  }
  const vocabulary = Array.from(vocabByWord.values());

  const favById = new Map<string, FavoriteItem>();
  if (Array.isArray(parsed.favorites)) {
    for (const item of parsed.favorites) {
      if (!isPlainRecord(item) || typeof item.questionId !== "string" || !item.questionId.trim()) {
        continue;
      }
      const qId = item.questionId.trim().slice(0, 128);
      if (!qId || FORBIDDEN_OBJECT_KEYS.has(qId)) continue;
      const normalized: FavoriteItem = {
        questionId: qId,
        examId: typeof item.examId === "string" ? item.examId.slice(0, 128) : "",
        note: typeof item.note === "string" ? item.note.slice(0, MAX_NOTE_LEN) : "",
        addedAt: typeof item.addedAt === "string" ? item.addedAt.slice(0, 64) : "",
      };
      if (typeof item.updatedAt === "string" && item.updatedAt) {
        normalized.updatedAt = item.updatedAt.slice(0, 64);
      }
      if (typeof item.stem === "string") normalized.stem = item.stem;
      if (Array.isArray(item.options)) normalized.options = normalizeOptions(item.options);
      if (typeof item.correctAnswer === "string") normalized.correctAnswer = item.correctAnswer;
      if (typeof item.explanation === "string") normalized.explanation = item.explanation;

      const prev = favById.get(qId);
      if (!prev) {
        if (favById.size < MAX_FAVORITE_ITEMS) {
          favById.set(qId, normalized);
        }
      } else {
        const prevTs = parseIsoMsSafe(prev.updatedAt || prev.addedAt);
        const curTs = parseIsoMsSafe(normalized.updatedAt || normalized.addedAt);
        if (curTs >= prevTs) {
          favById.set(qId, normalized);
        }
      }
    }
  }
  const favorites = Array.from(favById.values());

  const examResults: Record<string, ExamResult> = {};
  if (isPlainRecord(parsed.examResults)) {
    for (const [key, val] of Object.entries(parsed.examResults)) {
      if (FORBIDDEN_OBJECT_KEYS.has(key) || !isPlainRecord(val)) continue;
      const examId = typeof val.examId === "string" && val.examId ? val.examId.slice(0, 128) : key;
      const sanitizedAnswers: Record<string, { userAnswer: string; isCorrect: boolean }> = {};
      if (isPlainRecord(val.answers)) {
        for (const [qId, ansVal] of Object.entries(val.answers)) {
          if (FORBIDDEN_OBJECT_KEYS.has(qId) || !isPlainRecord(ansVal)) continue;
          sanitizedAnswers[qId] = {
            userAnswer: typeof ansVal.userAnswer === "string" ? ansVal.userAnswer.slice(0, 128) : "",
            isCorrect: Boolean(ansVal.isCorrect),
          };
        }
      }
      examResults[key] = {
        examId,
        examTitle: typeof val.examTitle === "string" ? val.examTitle.slice(0, 300) : "",
        score: typeof val.score === "number" && Number.isFinite(val.score) ? val.score : 0,
        totalScore:
          typeof val.totalScore === "number" && Number.isFinite(val.totalScore) ? val.totalScore : 60,
        isPassed: Boolean(val.isPassed),
        durationSeconds:
          typeof val.durationSeconds === "number" && Number.isFinite(val.durationSeconds)
            ? Math.max(0, val.durationSeconds)
            : 0,
        submittedAt: typeof val.submittedAt === "string" ? val.submittedAt.slice(0, 64) : "",
        answers: sanitizedAnswers,
      };
    }
  }

  const examDrafts: Record<string, ExamDraft> = {};
  if (isPlainRecord(parsed.examDrafts)) {
    for (const [key, val] of Object.entries(parsed.examDrafts)) {
      if (FORBIDDEN_OBJECT_KEYS.has(key) || !isPlainRecord(val)) continue;
      examDrafts[key] = {
        examId: typeof val.examId === "string" && val.examId ? val.examId.slice(0, 128) : key,
        answers: sanitizeStringMap(val.answers),
        remainingSeconds:
          typeof val.remainingSeconds === "number" && Number.isFinite(val.remainingSeconds)
            ? Math.min(MAX_EXAM_REMAINING_SECONDS, Math.max(0, Math.floor(val.remainingSeconds)))
            : 4500,
        focusedIndex:
          typeof val.focusedIndex === "number" && Number.isFinite(val.focusedIndex)
            ? Math.max(0, Math.floor(val.focusedIndex))
            : 0,
        lastUpdated: typeof val.lastUpdated === "string" ? val.lastUpdated.slice(0, 64) : "",
      };
    }
  }

  const practiceDrafts: Record<string, PracticeDraft> = {};
  if (isPlainRecord(parsed.practiceDrafts)) {
    for (const [key, val] of Object.entries(parsed.practiceDrafts)) {
      if (FORBIDDEN_OBJECT_KEYS.has(key) || !isPlainRecord(val)) continue;
      const draft: PracticeDraft = {
        examId: typeof val.examId === "string" && val.examId ? val.examId.slice(0, 128) : key,
        answers: sanitizeStringMap(val.answers),
        currentIndex:
          typeof val.currentIndex === "number" && Number.isFinite(val.currentIndex)
            ? Math.max(0, Math.floor(val.currentIndex))
            : 0,
        lastUpdated: typeof val.lastUpdated === "string" ? val.lastUpdated.slice(0, 64) : "",
      };
      if (typeof val.score === "number" && Number.isFinite(val.score)) draft.score = val.score;
      if (typeof val.correctCount === "number" && Number.isFinite(val.correctCount)) {
        draft.correctCount = Math.max(0, Math.floor(val.correctCount));
      }
      if (typeof val.totalQuestions === "number" && Number.isFinite(val.totalQuestions)) {
        draft.totalQuestions = Math.max(0, Math.floor(val.totalQuestions));
      }
      if (typeof val.answeredCount === "number" && Number.isFinite(val.answeredCount)) {
        draft.answeredCount = Math.max(0, Math.floor(val.answeredCount));
      }
      if (val.statsDirty === true) {
        draft.statsDirty = true;
      }
      practiceDrafts[key] = draft;
    }
  }

  const tombstones = normalizeTombstones(parsed.tombstones);

  return {
    mistakes,
    vocabulary,
    favorites,
    examResults,
    examDrafts,
    practiceDrafts,
    ...(hasAnyTombstones(tombstones) ? { tombstones } : {}),
  };
}

export function getLastLocalUserId(): string | null {
  if (typeof window === "undefined") return null;
  try {
    return localStorage.getItem(LAST_USER_ID_KEY) || null;
  } catch {
    return null;
  }
}

export function setLastLocalUserId(userId: string | null): void {
  if (typeof window === "undefined") return;
  try {
    if (userId) {
      localStorage.setItem(LAST_USER_ID_KEY, userId);
    } else {
      localStorage.removeItem(LAST_USER_ID_KEY);
    }
  } catch {}
}

export function getLastReconcileTimestamp(userId?: string | null): number {
  if (typeof window === "undefined") return 0;
  try {
    const key = userId ? `${LEGACY_LAST_RECONCILE_KEY}_${userId}` : LEGACY_LAST_RECONCILE_KEY;
    const raw = localStorage.getItem(key);
    const num = Number(raw || "0");
    return Number.isFinite(num) && num > 0 ? num : 0;
  } catch {
    return 0;
  }
}

export function setLastReconcileTimestamp(userId?: string | null, ts = Date.now()): void {
  if (typeof window === "undefined") return;
  try {
    const key = userId ? `${LEGACY_LAST_RECONCILE_KEY}_${userId}` : LEGACY_LAST_RECONCILE_KEY;
    localStorage.setItem(key, String(ts));
  } catch {}
}

export function clearLastReconcileTimestamp(userId?: string | null): void {
  if (typeof window === "undefined") return;
  try {
    if (userId) {
      localStorage.removeItem(`${LEGACY_LAST_RECONCILE_KEY}_${userId}`);
    }
    localStorage.removeItem(LEGACY_LAST_RECONCILE_KEY);
  } catch {}
}

export function getLastSyncedCloudHash(userId?: string | null): string | null {
  if (typeof window === "undefined") return null;
  const uid = userId || getLastLocalUserId();
  if (!uid) return null;
  try {
    return localStorage.getItem(`${LAST_SYNCED_CLOUD_HASH_PREFIX}${uid}`) || null;
  } catch {
    return null;
  }
}

export function setLastSyncedCloudHash(userId: string | null | undefined, hash: string | null): void {
  if (typeof window === "undefined") return;
  const uid = userId || getLastLocalUserId();
  if (!uid) return;
  try {
    const key = `${LAST_SYNCED_CLOUD_HASH_PREFIX}${uid}`;
    if (hash) {
      localStorage.setItem(key, hash);
    } else {
      localStorage.removeItem(key);
    }
  } catch {}
}

export function clearLastSyncedCloudHash(userId?: string | null): void {
  if (typeof window === "undefined") return;
  try {
    if (userId) {
      localStorage.removeItem(`${LAST_SYNCED_CLOUD_HASH_PREFIX}${userId}`);
      return;
    }
    Object.keys(localStorage).forEach((k) => {
      if (k.startsWith(LAST_SYNCED_CLOUD_HASH_PREFIX)) {
        localStorage.removeItem(k);
      }
    });
  } catch {}
}

function sanitizeHighlightItems(raw: unknown): HighlightItem[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Map<string, HighlightItem>();
  for (const item of raw) {
    if (!isPlainRecord(item)) continue;
    const rawText = typeof item.text === "string" ? item.text.trim() : "";
    if (rawText.length < 2 || rawText.length > MAX_HIGHLIGHT_TEXT_LEN) continue;
    const color = item.color === "green" ? "green" : item.color === "yellow" ? "yellow" : null;
    if (!color) continue;
    const createdAt =
      typeof item.createdAt === "number" && Number.isFinite(item.createdAt)
        ? Math.floor(item.createdAt)
        : 0;
    const id =
      typeof item.id === "string" && item.id.trim()
        ? item.id.trim().slice(0, 64)
        : `${createdAt || Date.now()}_${rawText.slice(0, 12)}`;
    const lowerKey = rawText.toLowerCase();
    const prev = seen.get(lowerKey);
    if (!prev || createdAt >= prev.createdAt) {
      seen.set(lowerKey, { id, text: rawText, color, createdAt });
    }
  }
  return Array.from(seen.values())
    .sort((a, b) => b.createdAt - a.createdAt)
    .slice(0, MAX_HIGHLIGHTS_PER_PASSAGE)
    .sort((a, b) => a.text.toLowerCase().localeCompare(b.text.toLowerCase()));
}

export function normalizeHighlightsMap(raw: unknown): Record<string, HighlightItem[]> {
  const out: Record<string, HighlightItem[]> = {};
  if (!isPlainRecord(raw)) return out;
  let passageCount = 0;
  for (const [passageId, items] of Object.entries(raw)) {
    if (!passageId || FORBIDDEN_OBJECT_KEYS.has(passageId)) continue;
    if (passageCount >= MAX_HIGHLIGHT_PASSAGES) break;
    const sanitized = sanitizeHighlightItems(items);
    if (sanitized.length > 0) {
      out[passageId] = sanitized;
      passageCount += 1;
    }
  }
  return out;
}

export function getPassageHighlights(passageId: string): HighlightItem[] {
  if (typeof window === "undefined" || !passageId || FORBIDDEN_OBJECT_KEYS.has(passageId)) {
    return [];
  }
  try {
    const raw = localStorage.getItem(`${HIGHLIGHTS_STORAGE_PREFIX}${passageId}`);
    if (!raw) return [];
    return sanitizeHighlightItems(JSON.parse(raw));
  } catch {
    return [];
  }
}

export function savePassageHighlights(passageId: string, items: HighlightItem[]): void {
  if (typeof window === "undefined" || !passageId || FORBIDDEN_OBJECT_KEYS.has(passageId)) {
    return;
  }
  try {
    const prevItems = getPassageHighlights(passageId);
    const sanitized = sanitizeHighlightItems(items);
    const key = `${HIGHLIGHTS_STORAGE_PREFIX}${passageId}`;
    if (sanitized.length === 0) {
      localStorage.removeItem(key);
    } else {
      localStorage.setItem(key, JSON.stringify(sanitized));
    }

    // Track highlight deletions / re-additions via tombstones so cloud merge respects removals
    const nextLowerSet = new Set(sanitized.map((h) => h.text.trim().toLowerCase()));
    const removedTexts = prevItems
      .map((h) => h.text.trim().toLowerCase())
      .filter((t) => !nextLowerSet.has(t));
    if (removedTexts.length > 0 || sanitized.length > 0) {
      const state = getLocalState();
      const now = new Date().toISOString();
      let tombstoneChanged = false;
      for (const removed of removedTexts) {
        setStateTombstone(state, "highlights", makeHighlightTombstoneKey(passageId, removed), now);
        tombstoneChanged = true;
      }
      for (const kept of nextLowerSet) {
        const tKey = makeHighlightTombstoneKey(passageId, kept);
        if (state.tombstones?.highlights && Object.prototype.hasOwnProperty.call(state.tombstones.highlights, tKey)) {
          clearStateTombstone(state, "highlights", tKey);
          tombstoneChanged = true;
        }
      }
      if (tombstoneChanged) {
        saveLocalState(state);
        window.dispatchEvent(
          new CustomEvent("enway_highlights_updated", { detail: { passageId } })
        );
        return;
      }
    }
    window.dispatchEvent(
      new CustomEvent("enway_highlights_updated", { detail: { passageId } })
    );
    window.dispatchEvent(new CustomEvent("enway_local_state_updated"));
  } catch {}
}

export function getAllPassageHighlights(): Record<string, HighlightItem[]> {
  const out: Record<string, HighlightItem[]> = {};
  if (typeof window === "undefined") return out;
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (!key || !key.startsWith(HIGHLIGHTS_STORAGE_PREFIX)) continue;
      const passageId = key.slice(HIGHLIGHTS_STORAGE_PREFIX.length);
      if (!passageId || FORBIDDEN_OBJECT_KEYS.has(passageId)) continue;
      const raw = localStorage.getItem(key);
      if (!raw) continue;
      try {
        const sanitized = sanitizeHighlightItems(JSON.parse(raw));
        if (sanitized.length > 0) {
          out[passageId] = sanitized;
        }
      } catch {}
    }
  } catch {}
  return out;
}

export function clearAllPassageHighlights(emitEvent = false): void {
  if (typeof window === "undefined") return;
  try {
    const keysToRemove: string[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key && key.startsWith(HIGHLIGHTS_STORAGE_PREFIX)) {
        keysToRemove.push(key);
      }
    }
    keysToRemove.forEach((k) => localStorage.removeItem(k));
    if (emitEvent) {
      window.dispatchEvent(new CustomEvent("enway_highlights_updated"));
      window.dispatchEvent(new CustomEvent("enway_local_state_updated"));
    }
  } catch {}
}

export function replaceAllPassageHighlights(
  highlightsMap: Record<string, HighlightItem[]>,
  emitEvent = true
): boolean {
  if (typeof window === "undefined") return false;
  const normalized = normalizeHighlightsMap(highlightsMap);
  const previousSnapshot = getAllPassageHighlights();
  try {
    clearAllPassageHighlights(false);
    for (const [passageId, items] of Object.entries(normalized)) {
      if (items.length > 0) {
        localStorage.setItem(`${HIGHLIGHTS_STORAGE_PREFIX}${passageId}`, JSON.stringify(items));
      }
    }
    if (emitEvent) {
      window.dispatchEvent(new CustomEvent("enway_highlights_updated"));
      window.dispatchEvent(new CustomEvent("enway_local_state_updated"));
    }
    return true;
  } catch {
    // Roll back to previous highlights so localStorage is never left in a torn state
    try {
      clearAllPassageHighlights(false);
      for (const [passageId, items] of Object.entries(previousSnapshot)) {
        if (items.length > 0) {
          localStorage.setItem(`${HIGHLIGHTS_STORAGE_PREFIX}${passageId}`, JSON.stringify(items));
        }
      }
    } catch {}
    return false;
  }
}

export function setLoginSyncInProgress(active: boolean): void {
  if (typeof window === "undefined") return;
  try {
    if (active) {
      localStorage.setItem(LOGIN_SYNCING_TS_KEY, String(Date.now()));
    } else {
      localStorage.removeItem(LOGIN_SYNCING_TS_KEY);
    }
    sessionStorage.removeItem(LOGIN_SYNCING_TS_KEY);
  } catch {}
  window.dispatchEvent(new CustomEvent("enway_login_sync_changed", { detail: { active } }));
}

export function isLoginSyncInProgress(): boolean {
  if (typeof window === "undefined") return false;
  try {
    const raw = localStorage.getItem(LOGIN_SYNCING_TS_KEY) ?? sessionStorage.getItem(LOGIN_SYNCING_TS_KEY);
    if (!raw) return false;
    const ts = Number(raw);
    if (!Number.isFinite(ts) || Date.now() - ts >= LOGIN_SYNC_TIMEOUT_MS) {
      localStorage.removeItem(LOGIN_SYNCING_TS_KEY);
      sessionStorage.removeItem(LOGIN_SYNCING_TS_KEY);
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

// ------------------- In-Memory Write-Through Cache & Debounced Draft Flush -------------------
let cachedRawStateString: string | null | undefined = undefined;
let cachedParsedState: LocalLearningState | null = null;
let pendingDraftState: LocalLearningState | null = null;
let pendingDraftTimer: ReturnType<typeof setTimeout> | null = null;
let lifecycleFlushBound = false;

const DRAFT_DEBOUNCE_MS = 300;

function invalidateLocalStateCache(): void {
  cachedRawStateString = undefined;
  cachedParsedState = null;
}

function cancelPendingDraftFlush(): void {
  if (pendingDraftTimer !== null) {
    clearTimeout(pendingDraftTimer);
    pendingDraftTimer = null;
  }
  pendingDraftState = null;
}

function bindLifecycleDraftFlush(): void {
  if (lifecycleFlushBound || typeof window === "undefined") return;
  lifecycleFlushBound = true;
  const flushNow = () => {
    flushPendingDrafts();
  };
  window.addEventListener("pagehide", flushNow);
  window.addEventListener("beforeunload", flushNow);
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") {
      flushNow();
    }
  });
  window.addEventListener("storage", (e: StorageEvent) => {
    if (e.key === null || e.key === STORAGE_KEY || e.key === SYNC_EPOCH_KEY) {
      cancelPendingDraftFlush();
      invalidateLocalStateCache();
    }
  });
}

export function flushPendingDrafts(): void {
  if (pendingDraftTimer !== null) {
    clearTimeout(pendingDraftTimer);
    pendingDraftTimer = null;
  }
  if (!pendingDraftState) return;
  const stateToPersist = pendingDraftState;
  pendingDraftState = null;
  saveLocalStateWithMeta(stateToPersist);
}

function scheduleDebouncedDraftSave(state: LocalLearningState): void {
  if (typeof window === "undefined") return;
  bindLifecycleDraftFlush();
  cachedParsedState = state;
  pendingDraftState = state;
  if (pendingDraftTimer !== null) {
    clearTimeout(pendingDraftTimer);
  }
  pendingDraftTimer = setTimeout(() => {
    pendingDraftTimer = null;
    const toWrite = pendingDraftState;
    pendingDraftState = null;
    if (toWrite) {
      saveLocalStateWithMeta(toWrite);
    }
  }, DRAFT_DEBOUNCE_MS);
}

export function getLocalState(): LocalLearningState {
  const defaultState: LocalLearningState = {
    mistakes: [],
    vocabulary: [],
    favorites: [],
    examResults: {},
    examDrafts: {},
    practiceDrafts: {},
  };
  if (typeof window === "undefined") {
    return defaultState;
  }
  bindLifecycleDraftFlush();
  if (pendingDraftState !== null) {
    return pendingDraftState;
  }
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      cachedRawStateString = null;
      cachedParsedState = null;
      return defaultState;
    }
    if (raw === cachedRawStateString && cachedParsedState !== null) {
      return cachedParsedState;
    }
    const parsed = JSON.parse(raw);
    const normalized = normalizeLearningState(parsed);
    cachedRawStateString = raw;
    cachedParsedState = normalized;
    return normalized;
  } catch (e) {
    console.error("Error reading local state", e);
    invalidateLocalStateCache();
    return defaultState;
  }
}

export function saveLocalStateWithMeta(
  state: LocalLearningState
): { ok: boolean; degraded: boolean } {
  if (typeof window === "undefined") return { ok: false, degraded: false };
  bindLifecycleDraftFlush();
  // Any immediate write supersedes any older pending debounced draft
  cancelPendingDraftFlush();
  try {
    const serialized = JSON.stringify(state);
    localStorage.setItem(STORAGE_KEY, serialized);
    cachedRawStateString = serialized;
    cachedParsedState = state;
    window.dispatchEvent(new CustomEvent("enway_local_state_updated"));
    return { ok: true, degraded: false };
  } catch (e: unknown) {
    console.error("Error saving local state", e);
    // If QuotaExceededError, attempt graceful degradation by pruning ephemeral drafts
    if (isQuotaExceededError(e)) {
      try {
        console.warn("[Storage] QuotaExceededError caught. Attempting graceful pruning of ephemeral drafts to protect core mistake/vocab data.");
        const fallbackState = {
          ...state,
          examDrafts: {},
          practiceDrafts: {},
        };
        const fallbackSerialized = JSON.stringify(fallbackState);
        localStorage.setItem(STORAGE_KEY, fallbackSerialized);
        cachedRawStateString = fallbackSerialized;
        cachedParsedState = fallbackState;
        window.dispatchEvent(new CustomEvent("enway_local_state_updated"));
        return { ok: true, degraded: true };
      } catch (innerErr) {
        console.error("[Storage] Fatal storage quota exhausted:", innerErr);
        invalidateLocalStateCache();
        window.dispatchEvent(new CustomEvent("enway_storage_quota_error"));
      }
    }
    return { ok: false, degraded: false };
  }
}

export function saveLocalState(state: LocalLearningState): boolean {
  return saveLocalStateWithMeta(state).ok;
}

export function getLocalSyncEpoch(): number {
  if (typeof window === "undefined") return 0;
  try {
    const num = Number(localStorage.getItem(SYNC_EPOCH_KEY) || "0");
    return Number.isFinite(num) && num > 0 ? num : 0;
  } catch {
    return 0;
  }
}

export function bumpLocalSyncEpoch(emitEvent = true): number {
  if (typeof window === "undefined") return 0;
  const next = Math.max(Date.now(), getLocalSyncEpoch() + 1);
  try {
    localStorage.setItem(SYNC_EPOCH_KEY, String(next));
  } catch {}
  if (emitEvent) {
    window.dispatchEvent(new CustomEvent("enway_local_state_updated"));
  }
  return next;
}

export function readRawLocalStateString(): string | null {
  if (typeof window === "undefined") return null;
  flushPendingDrafts();
  try {
    return localStorage.getItem(STORAGE_KEY);
  } catch {
    return null;
  }
}

export function restoreRawLocalStateString(raw: string | null): void {
  if (typeof window === "undefined") return;
  cancelPendingDraftFlush();
  invalidateLocalStateCache();
  try {
    if (raw === null) {
      localStorage.removeItem(STORAGE_KEY);
    } else {
      localStorage.setItem(STORAGE_KEY, raw);
    }
  } catch {}
}

export function subscribeLocalState(listener: (state: LocalLearningState) => void): () => void {
  if (typeof window === "undefined") return () => {};

  const handleLocalUpdate = () => {
    listener(getLocalState());
  };

  const handleStorageUpdate = (e: StorageEvent) => {
    if (
      e.key === null ||
      e.key === STORAGE_KEY ||
      e.key === SYNC_EPOCH_KEY ||
      e.key.startsWith(HIGHLIGHTS_STORAGE_PREFIX)
    ) {
      invalidateLocalStateCache();
      listener(getLocalState());
    }
  };

  window.addEventListener("enway_local_state_updated", handleLocalUpdate);
  window.addEventListener("storage", handleStorageUpdate);

  return () => {
    window.removeEventListener("enway_local_state_updated", handleLocalUpdate);
    window.removeEventListener("storage", handleStorageUpdate);
  };
}

// ------------------- Mistake Book (Index-only Lean Footprint) -------------------
export function recordMistakesBatch(
  items: Array<{
    questionId: string;
    examId?: string;
    categoryId?: string;
    wrongAnswer: string;
  }>
) {
  const validItems = items.filter((it) => Boolean(it?.questionId));
  if (validItems.length === 0) return;

  const state = getLocalState();
  if (!Array.isArray(state.mistakes)) state.mistakes = [];
  const now = new Date().toISOString();

  for (const item of validItems) {
    clearStateTombstone(state, "mistakes", item.questionId);
    const existingIndex = state.mistakes.findIndex((m) => m && m.questionId === item.questionId);
    if (existingIndex >= 0) {
      state.mistakes[existingIndex].wrongCount = (state.mistakes[existingIndex].wrongCount || 1) + 1;
      state.mistakes[existingIndex].wrongAnswer = item.wrongAnswer || "未作答";
      state.mistakes[existingIndex].lastWrongAt = now;
      state.mistakes[existingIndex].updatedAt = now;
      state.mistakes[existingIndex].isMastered = false;
      if (item.examId) state.mistakes[existingIndex].examId = item.examId;
      if (item.categoryId) state.mistakes[existingIndex].categoryId = item.categoryId;
    } else {
      state.mistakes.unshift({
        questionId: item.questionId,
        examId: item.examId,
        categoryId: item.categoryId,
        wrongAnswer: item.wrongAnswer || "未作答",
        wrongCount: 1,
        isMastered: false,
        lastWrongAt: now,
        updatedAt: now,
      });
    }
  }

  state.mistakes = state.mistakes
    .filter((m) => m && m.questionId)
    .map((m) => ({
      questionId: m.questionId,
      examId: m.examId,
      categoryId: m.categoryId,
      wrongAnswer: m.wrongAnswer || "未作答",
      wrongCount: m.wrongCount || 1,
      isMastered: !!m.isMastered,
      lastWrongAt: m.lastWrongAt || now,
      ...(m.updatedAt ? { updatedAt: m.updatedAt } : {}),
    }));

  saveLocalState(state);
}

export function recordMistake(item: {
  questionId: string;
  examId?: string;
  categoryId?: string;
  wrongAnswer: string;
}) {
  if (!item?.questionId) return;
  recordMistakesBatch([item]);
}

export function toggleMistakeMastered(questionId: string, isMastered?: boolean) {
  if (!questionId) return;
  const state = getLocalState();
  if (!Array.isArray(state.mistakes)) return;
  const target = state.mistakes.find((m) => m && m.questionId === questionId);
  if (target) {
    target.isMastered = isMastered !== undefined ? isMastered : !target.isMastered;
    target.updatedAt = new Date().toISOString();
    saveLocalState(state);
  }
}

export function removeMistake(questionId: string) {
  if (!questionId) return;
  const state = getLocalState();
  if (!Array.isArray(state.mistakes)) return;
  state.mistakes = state.mistakes.filter((m) => m && m.questionId !== questionId);
  setStateTombstone(state, "mistakes", questionId);
  saveLocalState(state);
}

// ------------------- Vocabulary -------------------
export function addVocab(word: string, translation: string, phonetic?: string, context?: string) {
  if (!word) return;
  const state = getLocalState();
  if (!Array.isArray(state.vocabulary)) state.vocabulary = [];
  const cleanWord = word.trim().toLowerCase().slice(0, MAX_VOCAB_WORD_LEN);
  if (!cleanWord) return;
  const exists = state.vocabulary.some((v) => v && v.word && v.word.toLowerCase() === cleanWord);
  if (!exists && state.vocabulary.length < MAX_VOCAB_ITEMS) {
    clearStateTombstone(state, "vocabulary", cleanWord);
    state.vocabulary.unshift({
      word: cleanWord,
      translation: (translation || "").slice(0, MAX_VOCAB_TRANSLATION_LEN),
      phonetic: phonetic ? phonetic.slice(0, 128) : undefined,
      context: context ? context.slice(0, 500) : undefined,
      addedAt: new Date().toISOString(),
    });
    saveLocalState(state);
  }
}

export function removeVocab(word: string) {
  if (!word) return;
  const state = getLocalState();
  if (!Array.isArray(state.vocabulary)) return;
  const cleanWord = word.trim().toLowerCase();
  state.vocabulary = state.vocabulary.filter((v) => v && v.word && v.word.toLowerCase() !== cleanWord);
  setStateTombstone(state, "vocabulary", cleanWord);
  saveLocalState(state);
}

export function toggleVocabMastery(word: string, forceMastered?: boolean) {
  if (!word) return;
  const state = getLocalState();
  if (!Array.isArray(state.vocabulary)) return;
  const cleanWord = word.trim().toLowerCase();
  const item = state.vocabulary.find((v) => v && v.word && v.word.toLowerCase() === cleanWord);
  if (item) {
    item.mastered = typeof forceMastered === "boolean" ? forceMastered : !item.mastered;
    item.reviewCount = (item.reviewCount || 0) + 1;
    item.lastReviewedAt = new Date().toISOString();
    saveLocalState(state);
  }
}

export function resetAllVocabMastery() {
  const state = getLocalState();
  if (!Array.isArray(state.vocabulary)) return;
  const now = new Date().toISOString();
  state.vocabulary.forEach((v) => {
    if (v) {
      v.mastered = false;
      v.lastReviewedAt = now;
    }
  });
  saveLocalState(state);
}

// ------------------- Favorites -------------------
export function toggleFavorite(item: Partial<FavoriteItem> & { questionId: string }) {
  if (!item?.questionId) return;
  const state = getLocalState();
  if (!Array.isArray(state.favorites)) state.favorites = [];
  const now = new Date().toISOString();
  const index = state.favorites.findIndex((f) => f && f.questionId === item.questionId);
  if (index >= 0) {
    state.favorites.splice(index, 1);
    setStateTombstone(state, "favorites", item.questionId, now);
  } else {
    clearStateTombstone(state, "favorites", item.questionId);
    // Keep favorite item lightweight to avoid exceeding 5MB LocalStorage quota
    state.favorites.unshift({
      questionId: item.questionId,
      examId: item.examId || "",
      note: (item.note || "").slice(0, MAX_NOTE_LEN),
      addedAt: now,
      updatedAt: now,
    });
  }
  saveLocalState(state);
}

export function updateFavoriteNote(questionId: string, note: string) {
  if (!questionId) return;
  const state = getLocalState();
  if (!Array.isArray(state.favorites)) return;
  const target = state.favorites.find((f) => f && f.questionId === questionId);
  if (target) {
    target.note = (note || "").slice(0, MAX_NOTE_LEN);
    target.updatedAt = new Date().toISOString();
    saveLocalState(state);
  }
}

function isSafeMapKey(key: string): boolean {
  return Boolean(key) && !FORBIDDEN_OBJECT_KEYS.has(key);
}

// ------------------- Exam Drafts (Auto-Save Resilience) -------------------
function buildUpdatedExamDraftState(
  examId: string,
  answers: Record<string, string>,
  remainingSeconds: number,
  focusedIndex?: number
): LocalLearningState {
  const state = getLocalState();
  if (!state.examDrafts || typeof state.examDrafts !== "object") {
    state.examDrafts = {};
  }
  clearStateTombstone(state, "examDrafts", examId);
  state.examDrafts[examId] = {
    examId,
    answers: sanitizeStringMap(answers),
    remainingSeconds: typeof remainingSeconds === "number" ? remainingSeconds : 3600,
    focusedIndex: typeof focusedIndex === "number" ? focusedIndex : 0,
    lastUpdated: new Date().toISOString(),
  };
  return state;
}

export function saveExamDraft(
  examId: string,
  answers: Record<string, string>,
  remainingSeconds: number,
  focusedIndex?: number
) {
  if (!isSafeMapKey(examId)) return;
  saveLocalState(buildUpdatedExamDraftState(examId, answers, remainingSeconds, focusedIndex));
}

export function saveExamDraftDebounced(
  examId: string,
  answers: Record<string, string>,
  remainingSeconds: number,
  focusedIndex?: number
) {
  if (!isSafeMapKey(examId)) return;
  scheduleDebouncedDraftSave(
    buildUpdatedExamDraftState(examId, answers, remainingSeconds, focusedIndex)
  );
}

export function getExamDraft(examId: string): ExamDraft | null {
  if (!isSafeMapKey(examId)) return null;
  const state = getLocalState();
  if (!state.examDrafts || !Object.prototype.hasOwnProperty.call(state.examDrafts, examId)) {
    return null;
  }
  return state.examDrafts[examId] || null;
}

export function clearExamDraft(examId: string) {
  if (!isSafeMapKey(examId)) return;
  const state = getLocalState();
  if (state.examDrafts && Object.prototype.hasOwnProperty.call(state.examDrafts, examId)) {
    delete state.examDrafts[examId];
    setStateTombstone(state, "examDrafts", examId);
    saveLocalState(state);
  }
}

// ------------------- Practice Drafts (Smart Practice Resume) -------------------
function buildUpdatedPracticeDraftState(
  examId: string,
  answers: Record<string, string>,
  currentIndex: number,
  stats?: { score?: number; correctCount?: number; totalQuestions?: number; answeredCount?: number }
): LocalLearningState {
  const state = getLocalState();
  if (!state.practiceDrafts || typeof state.practiceDrafts !== "object") {
    state.practiceDrafts = {};
  }
  clearStateTombstone(state, "practiceDrafts", examId);
  state.practiceDrafts[examId] = {
    examId,
    answers: sanitizeStringMap(answers),
    currentIndex: typeof currentIndex === "number" ? currentIndex : 0,
    lastUpdated: new Date().toISOString(),
    ...(stats || {}),
    statsDirty: false,
  };
  return state;
}

export function savePracticeDraft(
  examId: string,
  answers: Record<string, string>,
  currentIndex: number,
  stats?: { score?: number; correctCount?: number; totalQuestions?: number; answeredCount?: number }
) {
  if (!isSafeMapKey(examId)) return;
  saveLocalState(buildUpdatedPracticeDraftState(examId, answers, currentIndex, stats));
}

export function savePracticeDraftDebounced(
  examId: string,
  answers: Record<string, string>,
  currentIndex: number,
  stats?: { score?: number; correctCount?: number; totalQuestions?: number; answeredCount?: number }
) {
  if (!isSafeMapKey(examId)) return;
  scheduleDebouncedDraftSave(buildUpdatedPracticeDraftState(examId, answers, currentIndex, stats));
}

export function getPracticeDraft(examId: string): PracticeDraft | null {
  if (!isSafeMapKey(examId)) return null;
  const state = getLocalState();
  if (!state.practiceDrafts || !Object.prototype.hasOwnProperty.call(state.practiceDrafts, examId)) {
    return null;
  }
  return state.practiceDrafts[examId] || null;
}

export function clearPracticeDraft(examId: string) {
  if (!isSafeMapKey(examId)) return;
  const state = getLocalState();
  if (state.practiceDrafts && Object.prototype.hasOwnProperty.call(state.practiceDrafts, examId)) {
    delete state.practiceDrafts[examId];
    setStateTombstone(state, "practiceDrafts", examId);
    saveLocalState(state);
  }
}

// ------------------- Activity Presence Throttled Touch -------------------
const PRESENCE_TOUCH_KEY = "enway_last_presence_touch";
const PRESENCE_TOUCH_THROTTLE_MS = 18 * 60 * 1000;
let inFlightPresenceTouch: Promise<void> | null = null;

export function touchUserActivityThrottled(): Promise<void> {
  if (typeof window === "undefined") return Promise.resolve();
  if (inFlightPresenceTouch) return inFlightPresenceTouch;

  inFlightPresenceTouch = (async () => {
    const now = Date.now();
    try {
      const last = Number(localStorage.getItem(PRESENCE_TOUCH_KEY) || "0");
      if (now - last < PRESENCE_TOUCH_THROTTLE_MS) return;
      const { data: { session } } = await supabase.auth.getSession();
      if (!session?.user) return;
      localStorage.setItem(PRESENCE_TOUCH_KEY, String(now));
      await supabase.rpc("touch_user_activity");
    } catch {
    } finally {
      inFlightPresenceTouch = null;
    }
  })();

  return inFlightPresenceTouch;
}

// ------------------- Exam Results (Latest Overwrite) -------------------
export function saveExamResult(result: ExamResult) {
  if (!result?.examId || !isSafeMapKey(result.examId)) return;
  const state = getLocalState();
  if (!state.examResults || typeof state.examResults !== "object") {
    state.examResults = {};
  }
  if (!state.examDrafts || typeof state.examDrafts !== "object") {
    state.examDrafts = {};
  }
  clearStateTombstone(state, "examResults", result.examId);
  state.examResults[result.examId] = result;
  // Clear draft once submitted
  delete state.examDrafts[result.examId];
  saveLocalState(state);

  // Touch active timestamp on exam submission with 18-min cross-tab throttle
  touchUserActivityThrottled().catch(() => {});
}

export function getExamResult(examId: string): ExamResult | null {
  if (!isSafeMapKey(examId)) return null;
  const state = getLocalState();
  if (!state.examResults || !Object.prototype.hasOwnProperty.call(state.examResults, examId)) {
    return null;
  }
  return state.examResults[examId] || null;
}

export function clearExamResult(examId: string) {
  if (!isSafeMapKey(examId)) return;
  const state = getLocalState();
  if (state.examResults && Object.prototype.hasOwnProperty.call(state.examResults, examId)) {
    delete state.examResults[examId];
    setStateTombstone(state, "examResults", examId);
    saveLocalState(state);
  }
}

// ------------------- Clear Local Data & Shared-Device Session Isolation -------------------
export function clearAllUserSessionArtifacts(): void {
  cancelPendingDraftFlush();
  clearLocalData("all");
  invalidateLocalStateCache();
  setLastLocalUserId(null);
  clearResolvedWordCache();
  resetSentinelState(true);
  if (typeof window === "undefined") return;
  try {
    const localKeysToRemove: string[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (
        k &&
        (k === PRESENCE_TOUCH_KEY ||
          k === LEGACY_LAST_RECONCILE_KEY ||
          k.startsWith(`${LEGACY_LAST_RECONCILE_KEY}_`) ||
          k.startsWith(LAST_SYNCED_CLOUD_HASH_PREFIX) ||
          k === SYNC_EPOCH_KEY ||
          k === "enway_dismissed_announcement_ts")
      ) {
        localKeysToRemove.push(k);
      }
    }
    localKeysToRemove.forEach((k) => localStorage.removeItem(k));
  } catch {}
  try {
    sessionStorage.removeItem("enway_cached_nav_announcement");
    sessionStorage.removeItem("enway_last_silent_backup");
    sessionStorage.removeItem("enway_login_sync_warning");
    Object.keys(sessionStorage).forEach((k) => {
      if (k.startsWith("enway_cached_nav_profile_")) {
        sessionStorage.removeItem(k);
      }
    });
  } catch {}
  try {
    delete document.documentElement.dataset.authHint;
  } catch {}
}

export function clearLocalData(
  scope: "all" | "mistakes" | "vocab" | "examDrafts" | "practiceDrafts" | "drafts"
) {
  flushPendingDrafts();
  const state = getLocalState();
  const now = new Date().toISOString();
  if (scope === "all") {
    clearAllPassageHighlights(false);
    clearLastSyncedCloudHash();
    saveLocalState({ mistakes: [], vocabulary: [], favorites: [], examResults: {}, examDrafts: {}, practiceDrafts: {} });
    if (typeof window !== "undefined") {
      window.dispatchEvent(new CustomEvent("enway_highlights_updated"));
    }
    bumpLocalSyncEpoch(true);
  } else if (scope === "mistakes") {
    for (const m of state.mistakes || []) {
      if (m?.questionId) setStateTombstone(state, "mistakes", m.questionId, now);
    }
    state.mistakes = [];
    saveLocalState(state);
    bumpLocalSyncEpoch(true);
  } else if (scope === "vocab") {
    for (const v of state.vocabulary || []) {
      if (v?.word) setStateTombstone(state, "vocabulary", v.word.trim().toLowerCase(), now);
    }
    state.vocabulary = [];
    saveLocalState(state);
    bumpLocalSyncEpoch(true);
  } else if (scope === "examDrafts") {
    for (const examId of Object.keys(state.examDrafts || {})) {
      setStateTombstone(state, "examDrafts", examId, now);
    }
    state.examDrafts = {};
    saveLocalState(state);
    bumpLocalSyncEpoch(true);
  } else if (scope === "practiceDrafts") {
    for (const examId of Object.keys(state.practiceDrafts || {})) {
      setStateTombstone(state, "practiceDrafts", examId, now);
    }
    state.practiceDrafts = {};
    saveLocalState(state);
    bumpLocalSyncEpoch(true);
  } else if (scope === "drafts") {
    for (const examId of Object.keys(state.examDrafts || {})) {
      setStateTombstone(state, "examDrafts", examId, now);
    }
    for (const examId of Object.keys(state.practiceDrafts || {})) {
      setStateTombstone(state, "practiceDrafts", examId, now);
    }
    state.examDrafts = {};
    state.practiceDrafts = {};
    saveLocalState(state);
    bumpLocalSyncEpoch(true);
  }
}
