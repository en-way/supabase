import { supabase } from "../supabase";
import { forceRevokedLocalSignOut } from "../authSession";
import { sanitizeClientErrorMessage } from "../errorSanitizer";
import { computeDataHash } from "../dataHash";
import type {
  CloudBackupActionResult,
  CloudBackupDataV2,
  CloudBackupExamDraftV2,
  CloudBackupInfo,
  CloudBackupPayloadV2,
  CloudBackupPracticeDraftV2,
  CloudBackupSummary,
  DownloadBackupOptions,
  ExamDraft,
  HighlightItem,
  LocalLearningState,
  PracticeDraft,
  SanitizedLearningBackup,
  UploadBackupOptions,
} from "@/types/storage";
import {
  bumpLocalSyncEpoch,
  flushPendingDrafts,
  getAllPassageHighlights,
  getLastLocalUserId,
  getLastSyncedCloudHash,
  getLocalState,
  getLocalSyncEpoch,
  hasAnyTombstones,
  normalizeHighlightsMap,
  normalizeLearningState,
  normalizeTombstones,
  readRawLocalStateString,
  replaceAllPassageHighlights,
  restoreRawLocalStateString,
  saveLocalStateWithMeta,
  setLastLocalUserId,
  setLastSyncedCloudHash,
  touchUserActivityThrottled,
} from "./local";
import { mergeLearningBackupDataV2 } from "./merge";
import { FORBIDDEN_OBJECT_KEYS as FORBIDDEN_KEYS, getErrorMessage, isPlainRecord } from "./shared";
import {
  classifyCloudSyncStatus,
  countSummaryRecords,
  evaluateOverwriteShrinkRisk,
  isDefinitiveStorageRejection,
} from "./syncState";

export {
  classifyCloudSyncStatus,
  countSummaryRecords,
  evaluateOverwriteShrinkRisk,
  isDefinitiveStorageRejection,
};

// ------------------- Cloud Backup V2 via Supabase 1GB Storage -------------------

export const CLOUD_BACKUP_SCHEMA_VERSION = 2 as const;
const MAX_COMPRESSED_BACKUP_BYTES = 2 * 1024 * 1024;
const MAX_DECOMPRESSED_BACKUP_BYTES = 5 * 1024 * 1024;
const LEGACY_V1_MESSAGE =
  "旧版存档已停用，点击「升级云端存档」即可重新备份";

const DATA_HASH_RE = /^([0-9a-f]{64}|hash-[0-9a-f]{16})$/;
const CROSS_TAB_LOCK_KEY = "enway_cloud_sync_tab_lock";
const CROSS_TAB_LOCK_TTL_MS = 25_000;
const CLIENT_LEASE_DEADLINE_MS = 45_000;

let syncMutexTail: Promise<void> = Promise.resolve();
let activeDownloadKey: string | null = null;
let activeDownloadPromise: Promise<CloudBackupActionResult> | null = null;

async function withCrossTabSyncLock<T>(
  executor: () => Promise<T>,
  onBusy: () => T
): Promise<T> {
  if (typeof window === "undefined") {
    return executor();
  }
  const navLocks =
    typeof navigator !== "undefined" &&
    "locks" in navigator &&
    typeof navigator.locks?.request === "function"
      ? navigator.locks
      : null;

  if (navLocks) {
    return navLocks.request("enway_cloud_backup_sync", () => executor());
  }

  // Fallback cross-tab lease lock via localStorage when navigator.locks is unavailable
  const lockToken = `${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
  const deadline = Date.now() + CROSS_TAB_LOCK_TTL_MS + 2_000;
  let acquired = false;
  while (Date.now() < deadline) {
    try {
      const raw = localStorage.getItem(CROSS_TAB_LOCK_KEY);
      let parsed: { token?: string; expiresAt?: number } | null = null;
      if (raw) {
        try {
          parsed = JSON.parse(raw) as { token?: string; expiresAt?: number };
        } catch {
          // Remove corrupted lock key instead of bypassing unlocked
          localStorage.removeItem(CROSS_TAB_LOCK_KEY);
          parsed = null;
        }
      }
      if (!parsed || !parsed.expiresAt || parsed.expiresAt <= Date.now()) {
        localStorage.setItem(
          CROSS_TAB_LOCK_KEY,
          JSON.stringify({ token: lockToken, expiresAt: Date.now() + CROSS_TAB_LOCK_TTL_MS })
        );
        // Brief settle to detect concurrent multi-tab TOCTOU overwrite
        await new Promise((resolve) => setTimeout(resolve, 40));
        const verify = localStorage.getItem(CROSS_TAB_LOCK_KEY);
        if (verify && verify.includes(lockToken)) {
          acquired = true;
          break;
        }
      }
    } catch {
      return onBusy();
    }
    await new Promise((resolve) => setTimeout(resolve, 120));
  }

  if (!acquired) {
    return onBusy();
  }

  try {
    return await executor();
  } finally {
    try {
      const current = localStorage.getItem(CROSS_TAB_LOCK_KEY);
      if (current && current.includes(lockToken)) {
        localStorage.removeItem(CROSS_TAB_LOCK_KEY);
      }
    } catch {}
  }
}

/**
 * 串行化云同步操作：
 * - 绝不把新的 upload 合并到已采集旧本地快照的在途 upload Promise（防止退出备份丢数 P1-2）
 * - 仅允许同账号、同世代且同参的 download 复用在途 Promise
 */
function runSerializedSyncOp(
  kind: "upload" | "download",
  opKey: string,
  executor: () => Promise<CloudBackupActionResult>
): Promise<CloudBackupActionResult> {
  if (kind === "download" && activeDownloadPromise && activeDownloadKey === opKey) {
    return activeDownloadPromise;
  }

  const runPromise = syncMutexTail.then(async () => {
    try {
      return await withCrossTabSyncLock(
        async () => {
          return await executor();
        },
        () => ({
          success: false,
          error: "另一标签页正在同步云端存档，请稍候几秒再试",
        })
      );
    } finally {
      if (kind === "download" && activeDownloadPromise === runPromise) {
        activeDownloadKey = null;
        activeDownloadPromise = null;
      }
    }
  });

  if (kind === "download") {
    activeDownloadKey = opKey;
    activeDownloadPromise = runPromise;
  }

  syncMutexTail = runPromise.then(
    () => undefined,
    () => undefined
  );
  return runPromise;
}

function toSafeNonNegInt(val: unknown): number | undefined {
  if (typeof val !== "number" || !Number.isFinite(val) || val < 0) return undefined;
  return Math.min(1_000_000, Math.floor(val));
}

export function sanitizeCloudBackupSummary(raw: unknown): CloudBackupSummary | undefined {
  if (!isPlainRecord(raw)) return undefined;
  const out: CloudBackupSummary = {};
  if (typeof raw.schemaVersion === "number" && Number.isFinite(raw.schemaVersion)) {
    out.schemaVersion = Math.floor(raw.schemaVersion);
  }
  const fields = [
    "practiceExamsCount",
    "practiceAnsweredCount",
    "examDraftsCount",
    "mistakesCount",
    "vocabCount",
    "favoritesCount",
    "examsCount",
    "highlightsCount",
  ] as const;
  for (const field of fields) {
    const n = toSafeNonNegInt(raw[field]);
    if (n !== undefined) {
      out[field] = n;
    }
  }
  if (typeof raw.storageType === "string" && raw.storageType.length <= 64) {
    out.storageType = raw.storageType;
  }
  if (typeof raw.backedUpAt === "string" && raw.backedUpAt.length <= 64) {
    out.backedUpAt = raw.backedUpAt;
  }
  if (typeof raw.dataHash === "string" && DATA_HASH_RE.test(raw.dataHash.trim())) {
    out.dataHash = raw.dataHash.trim();
  }
  return out;
}

async function assertSameActiveUser(expectedUserId: string): Promise<boolean> {
  const localUid = getLastLocalUserId();
  if (localUid && localUid !== expectedUserId) {
    return false;
  }
  try {
    const {
      data: { session },
    } = await supabase.auth.getSession();
    if (!session?.user || session.user.id !== expectedUserId) {
      return false;
    }
  } catch {
    return false;
  }
  return true;
}

async function readStreamWithLimit(
  stream: ReadableStream<Uint8Array>,
  maxBytes: number
): Promise<string> {
  const reader = stream.getReader();
  const decoder = new TextDecoder("utf-8");
  const chunks: string[] = [];
  let totalBytes = 0;

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (!value) continue;
      totalBytes += value.byteLength;
      if (totalBytes > maxBytes) {
        try {
          await reader.cancel("Backup payload exceeds decompressed size limit");
        } catch {}
        throw new Error("CLOUD_BACKUP_TOO_LARGE");
      }
      chunks.push(decoder.decode(value, { stream: true }));
    }
    chunks.push(decoder.decode());
    return chunks.join("");
  } finally {
    try {
      reader.releaseLock();
    } catch {}
  }
}

/**
 * 构建确定性、全量化的 V2 研习数据包（纳入精读进度、模考草稿、模考成绩、错题、生词、收藏、原文高亮与可选删除墓碑）。
 * 同步保留 getSanitizedLearningBackup 导出名以兼容历史调用点。
 */
export function buildCloudBackupDataV2(
  state?: LocalLearningState,
  highlights?: Record<string, HighlightItem[]>
): CloudBackupDataV2 {
  if (!state) flushPendingDrafts();
  const targetState = state ?? getLocalState();
  const targetHighlights = normalizeHighlightsMap(highlights ?? getAllPassageHighlights());

  const practiceDrafts: Record<string, CloudBackupPracticeDraftV2> = {};
  for (const [examId, draft] of Object.entries(targetState.practiceDrafts || {})) {
    if (!examId || FORBIDDEN_KEYS.has(examId) || !draft) continue;
    const answers: Record<string, string> = {};
    for (const [qId, ans] of Object.entries(draft.answers || {})) {
      if (!qId || FORBIDDEN_KEYS.has(qId) || typeof ans !== "string") continue;
      answers[qId] = ans;
    }
    const clean: CloudBackupPracticeDraftV2 = {
      examId: draft.examId || examId,
      answers,
      currentIndex:
        typeof draft.currentIndex === "number" && Number.isFinite(draft.currentIndex)
          ? Math.max(0, Math.floor(draft.currentIndex))
          : 0,
      updatedAt: draft.lastUpdated || "",
    };
    if (draft.statsDirty === true) {
      clean.statsDirty = true;
    } else {
      if (typeof draft.score === "number" && Number.isFinite(draft.score)) {
        clean.score = draft.score;
      }
      if (typeof draft.correctCount === "number" && Number.isFinite(draft.correctCount)) {
        clean.correctCount = Math.max(0, Math.floor(draft.correctCount));
      }
    }
    if (typeof draft.totalQuestions === "number" && Number.isFinite(draft.totalQuestions)) {
      clean.totalQuestions = Math.max(0, Math.floor(draft.totalQuestions));
    }
    if (typeof draft.answeredCount === "number" && Number.isFinite(draft.answeredCount)) {
      clean.answeredCount = Math.max(0, Math.floor(draft.answeredCount));
    }
    practiceDrafts[examId] = clean;
  }

  const examDrafts: Record<string, CloudBackupExamDraftV2> = {};
  for (const [examId, draft] of Object.entries(targetState.examDrafts || {})) {
    if (!examId || FORBIDDEN_KEYS.has(examId) || !draft) continue;
    const answers: Record<string, string> = {};
    for (const [qId, ans] of Object.entries(draft.answers || {})) {
      if (!qId || FORBIDDEN_KEYS.has(qId) || typeof ans !== "string") continue;
      answers[qId] = ans;
    }
    examDrafts[examId] = {
      examId: draft.examId || examId,
      answers,
      remainingSeconds:
        typeof draft.remainingSeconds === "number" && Number.isFinite(draft.remainingSeconds)
          ? Math.max(0, Math.floor(draft.remainingSeconds))
          : 4500,
      focusedIndex:
        typeof draft.focusedIndex === "number" && Number.isFinite(draft.focusedIndex)
          ? Math.max(0, Math.floor(draft.focusedIndex))
          : 0,
      updatedAt: draft.lastUpdated || "",
    };
  }

  const mistakes = (targetState.mistakes || [])
    .filter((m) => Boolean(m?.questionId))
    .map((m) => ({
      questionId: m.questionId,
      examId: m.examId || "",
      categoryId: m.categoryId || "",
      wrongAnswer: m.wrongAnswer || "未作答",
      wrongCount: m.wrongCount || 1,
      isMastered: !!m.isMastered,
      lastWrongAt: m.lastWrongAt || "",
      ...(m.updatedAt ? { updatedAt: m.updatedAt } : {}),
    }))
    .sort((a, b) => a.questionId.localeCompare(b.questionId));

  const vocabulary = (targetState.vocabulary || [])
    .filter((v) => Boolean(v?.word && v.word.trim()))
    .map((v) => ({
      word: v.word.trim().toLowerCase(),
      phonetic: v.phonetic || "",
      translation: v.translation || "",
      context: v.context || "",
      addedAt: v.addedAt || "",
      mastered: !!v.mastered,
      reviewCount: v.reviewCount || 0,
      lastReviewedAt: v.lastReviewedAt || "",
    }))
    .sort((a, b) => a.word.localeCompare(b.word));

  const favorites = (targetState.favorites || [])
    .filter((f) => Boolean(f?.questionId))
    .map((f) => ({
      questionId: f.questionId,
      examId: f.examId || "",
      note: f.note || "",
      addedAt: f.addedAt || "",
      ...(f.updatedAt ? { updatedAt: f.updatedAt } : {}),
    }))
    .sort((a, b) => a.questionId.localeCompare(b.questionId));

  const tombstones = normalizeTombstones(targetState.tombstones);

  return {
    practiceDrafts,
    examDrafts,
    examResults: targetState.examResults || {},
    mistakes,
    vocabulary,
    favorites,
    highlights: targetHighlights,
    ...(hasAnyTombstones(tombstones) ? { tombstones } : {}),
  };
}

export function summarizeLocalBackupData(): CloudBackupSummary {
  return {
    schemaVersion: CLOUD_BACKUP_SCHEMA_VERSION,
    ...summarizeCloudBackupDataV2(buildCloudBackupDataV2()),
  };
}

export function getSanitizedLearningBackup(
  state: LocalLearningState
): SanitizedLearningBackup {
  return buildCloudBackupDataV2(state);
}

export function summarizeCloudBackupDataV2(data: CloudBackupDataV2): {
  practiceExamsCount: number;
  practiceAnsweredCount: number;
  examDraftsCount: number;
  examsCount: number;
  mistakesCount: number;
  vocabCount: number;
  favoritesCount: number;
  highlightsCount: number;
} {
  let practiceExamsCount = 0;
  let practiceAnsweredCount = 0;
  for (const draft of Object.values(data.practiceDrafts || {})) {
    const count = Object.keys(draft.answers || {}).length;
    if (count > 0) {
      practiceExamsCount += 1;
      practiceAnsweredCount += count;
    }
  }
  let highlightsCount = 0;
  for (const items of Object.values(data.highlights || {})) {
    highlightsCount += items.length;
  }
  return {
    practiceExamsCount,
    practiceAnsweredCount,
    examDraftsCount: Object.keys(data.examDrafts || {}).length,
    examsCount: Object.keys(data.examResults || {}).length,
    mistakesCount: data.mistakes.length,
    vocabCount: data.vocabulary.length,
    favoritesCount: data.favorites.length,
    highlightsCount,
  };
}

export async function computeLocalBackupHashV2(
  state?: LocalLearningState,
  highlights?: Record<string, HighlightItem[]>
): Promise<string> {
  const data = buildCloudBackupDataV2(state, highlights);
  return computeDataHash(data);
}

function normalizeCloudBackupDataV2(rawData: unknown): CloudBackupDataV2 {
  if (!isPlainRecord(rawData)) {
    return buildCloudBackupDataV2(
      {
        mistakes: [],
        vocabulary: [],
        favorites: [],
        examResults: {},
        examDrafts: {},
        practiceDrafts: {},
      },
      {}
    );
  }

  // Map V2 updatedAt -> lastUpdated for normalizeLearningState reuse
  const rawPracticeDrafts: Record<string, unknown> = {};
  if (isPlainRecord(rawData.practiceDrafts)) {
    for (const [k, v] of Object.entries(rawData.practiceDrafts)) {
      if (!k || FORBIDDEN_KEYS.has(k) || !isPlainRecord(v)) continue;
      rawPracticeDrafts[k] = {
        ...v,
        lastUpdated:
          typeof v.updatedAt === "string"
            ? v.updatedAt
            : typeof v.lastUpdated === "string"
              ? v.lastUpdated
              : "",
      };
    }
  }

  const rawExamDrafts: Record<string, unknown> = {};
  if (isPlainRecord(rawData.examDrafts)) {
    for (const [k, v] of Object.entries(rawData.examDrafts)) {
      if (!k || FORBIDDEN_KEYS.has(k) || !isPlainRecord(v)) continue;
      rawExamDrafts[k] = {
        ...v,
        lastUpdated:
          typeof v.updatedAt === "string"
            ? v.updatedAt
            : typeof v.lastUpdated === "string"
              ? v.lastUpdated
              : "",
      };
    }
  }

  const normalizedState = normalizeLearningState({
    ...rawData,
    practiceDrafts: rawPracticeDrafts,
    examDrafts: rawExamDrafts,
  });
  const normalizedHighlights = normalizeHighlightsMap(rawData.highlights);
  return buildCloudBackupDataV2(normalizedState, normalizedHighlights);
}

function applyCloudBackupDataV2ToLocal(data: CloudBackupDataV2): {
  ok: boolean;
  degraded: boolean;
} {
  const examDrafts: Record<string, ExamDraft> = {};
  for (const [examId, d] of Object.entries(data.examDrafts || {})) {
    if (!examId || FORBIDDEN_KEYS.has(examId)) continue;
    examDrafts[examId] = {
      examId: d.examId || examId,
      answers: d.answers || {},
      remainingSeconds: d.remainingSeconds,
      focusedIndex: d.focusedIndex,
      lastUpdated: d.updatedAt || "",
    };
  }

  const practiceDrafts: Record<string, PracticeDraft> = {};
  for (const [examId, d] of Object.entries(data.practiceDrafts || {})) {
    if (!examId || FORBIDDEN_KEYS.has(examId)) continue;
    practiceDrafts[examId] = {
      examId: d.examId || examId,
      answers: d.answers || {},
      currentIndex: d.currentIndex,
      lastUpdated: d.updatedAt || "",
      ...(d.statsDirty
        ? { statsDirty: true }
        : {
            ...(typeof d.score === "number" ? { score: d.score } : {}),
            ...(typeof d.correctCount === "number" ? { correctCount: d.correctCount } : {}),
          }),
      ...(typeof d.totalQuestions === "number" ? { totalQuestions: d.totalQuestions } : {}),
      ...(typeof d.answeredCount === "number" ? { answeredCount: d.answeredCount } : {}),
    };
  }

  const tombstones = normalizeTombstones(data.tombstones);

  const nextState: LocalLearningState = {
    mistakes: data.mistakes.map((m) => ({
      questionId: m.questionId,
      examId: m.examId || undefined,
      categoryId: m.categoryId || undefined,
      wrongAnswer: m.wrongAnswer || "未作答",
      wrongCount: m.wrongCount || 1,
      isMastered: !!m.isMastered,
      lastWrongAt: m.lastWrongAt || "",
      ...(m.updatedAt ? { updatedAt: m.updatedAt } : {}),
    })),
    vocabulary: data.vocabulary.map((v) => ({
      word: v.word,
      phonetic: v.phonetic || undefined,
      translation: v.translation || "",
      context: v.context || undefined,
      addedAt: v.addedAt || "",
      mastered: !!v.mastered,
      reviewCount: v.reviewCount || 0,
      lastReviewedAt: v.lastReviewedAt || undefined,
    })),
    favorites: data.favorites.map((f) => ({
      questionId: f.questionId,
      examId: f.examId || "",
      note: f.note || "",
      addedAt: f.addedAt || "",
      ...(f.updatedAt ? { updatedAt: f.updatedAt } : {}),
    })),
    examResults: data.examResults || {},
    examDrafts,
    practiceDrafts,
    ...(hasAnyTombstones(tombstones) ? { tombstones } : {}),
  };

  // Snapshot BOTH previous local state string and highlights so QuotaExceeded degraded/failed write leaves zero torn state (P2-3)
  const previousRawState = readRawLocalStateString();
  const previousHighlights = getAllPassageHighlights();
  const highlightsOk = replaceAllPassageHighlights(data.highlights || {}, false);
  if (!highlightsOk) {
    return { ok: false, degraded: false };
  }
  const stateRes = saveLocalStateWithMeta(nextState);
  if (!stateRes.ok || stateRes.degraded) {
    restoreRawLocalStateString(previousRawState);
    replaceAllPassageHighlights(previousHighlights, false);
    if (typeof window !== "undefined") {
      window.dispatchEvent(new CustomEvent("enway_local_state_updated"));
    }
    return { ok: false, degraded: stateRes.degraded };
  }
  bumpLocalSyncEpoch(true);
  return stateRes;
}

async function fetchSingleCloudPayloadV2(
  userId: string,
  cacheNonce: string
): Promise<
  | { ok: true; data: CloudBackupDataV2; dataHash: string }
  | { ok: false; legacyV1?: boolean; notFound?: boolean; error: string }
> {
  const filePath = `${userId}/backup.json`;
  const { data: fileBlob, error: storageErr } = await supabase.storage
    .from("user-backups")
    .download(filePath, { cacheNonce } as Parameters<
      ReturnType<typeof supabase.storage.from>["download"]
    >[1]);

  if (storageErr || !fileBlob) {
    const errObj =
      typeof storageErr === "object" && storageErr !== null
        ? (storageErr as { statusCode?: unknown; status?: unknown; message?: string })
        : null;
    const statusCode = errObj?.statusCode ?? errObj?.status;
    const errMsg = errObj?.message || "";
    const isNotFound =
      !storageErr ||
      String(statusCode) === "404" ||
      /not found|object not found/i.test(errMsg);
    return {
      ok: false,
      notFound: isNotFound,
      error: isNotFound
        ? "云端暂无备份文件"
        : sanitizeClientErrorMessage(storageErr, "下载云端备份失败，请稍后重试"),
    };
  }

  let text = "";
  const buffer = await fileBlob.slice(0, 2).arrayBuffer();
  const header = new Uint8Array(buffer);
  const isGzip = header[0] === 0x1f && header[1] === 0x8b;

  if (fileBlob.size > (isGzip ? MAX_COMPRESSED_BACKUP_BYTES : MAX_DECOMPRESSED_BACKUP_BYTES)) {
    return { ok: false, error: "云端备份文件体积超出安全上限，已中止下载恢复" };
  }

  if (isGzip) {
    if (typeof DecompressionStream === "undefined") {
      return { ok: false, error: "当前浏览器版本过低，暂无法解析云端存档，请升级浏览器后重试" };
    }
    try {
      const stream = fileBlob.stream().pipeThrough(new DecompressionStream("gzip"));
      text = await readStreamWithLimit(stream, MAX_DECOMPRESSED_BACKUP_BYTES);
    } catch (decompErr: unknown) {
      if (decompErr instanceof Error && decompErr.message === "CLOUD_BACKUP_TOO_LARGE") {
        return { ok: false, error: "云端备份解压后体积超过 5MB 安全上限，已中止恢复" };
      }
      return { ok: false, error: "云端备份文件解压失败或已损坏" };
    }
  } else {
    try {
      text = await readStreamWithLimit(fileBlob.stream(), MAX_DECOMPRESSED_BACKUP_BYTES);
    } catch (readErr: unknown) {
      if (readErr instanceof Error && readErr.message === "CLOUD_BACKUP_TOO_LARGE") {
        return { ok: false, error: "云端备份体积超过 5MB 安全上限，已中止恢复" };
      }
      return { ok: false, error: "云端备份文件读取失败或已损坏" };
    }
  }

  if (!text) {
    return { ok: false, error: "云端存档内容为空" };
  }

  let parsedRaw: unknown;
  try {
    parsedRaw = JSON.parse(text);
  } catch {
    return { ok: false, error: "云端存档 JSON 解析失败或已损坏" };
  }

  if (!isPlainRecord(parsedRaw)) {
    return { ok: false, error: "云端存档格式异常" };
  }

  if (parsedRaw.schemaVersion !== CLOUD_BACKUP_SCHEMA_VERSION || !isPlainRecord(parsedRaw.data)) {
    return {
      ok: false,
      legacyV1: true,
      error: LEGACY_V1_MESSAGE,
    };
  }

  const normalizedData = normalizeCloudBackupDataV2(parsedRaw.data);
  const dataHash = await computeDataHash(normalizedData);
  return { ok: true, data: normalizedData, dataHash };
}

async function downloadAndParseCloudPayloadV2(
  userId: string,
  expectedHash?: string
): Promise<
  | { ok: true; data: CloudBackupDataV2; dataHash: string }
  | { ok: false; legacyV1?: boolean; notFound?: boolean; error: string }
> {
  const initialNonce = expectedHash || `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const first = await fetchSingleCloudPayloadV2(userId, initialNonce);
  if (!first.ok || !expectedHash || first.dataHash === expectedHash) {
    return first;
  }

  // Hash mismatch against user_backups metadata: retry once with fresh random cacheNonce
  // to defeat any intermediate HTTP cache; if both fresh reads match, accept Storage blob as newer uncommitted drift.
  const freshNonce = `retry_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
  const second = await fetchSingleCloudPayloadV2(userId, freshNonce);
  if (!second.ok) {
    return {
      ok: false,
      error: "云端存档校验不一致，已中止同步以保护数据，请稍后重试",
    };
  }
  if (second.dataHash === expectedHash || second.dataHash === first.dataHash) {
    return second;
  }
  return {
    ok: false,
    error: "检测到云端存档正被另一台设备并发更新，请稍后重试",
  };
}

interface PrepareRpcResponse {
  ok: boolean;
  code?: "CONFLICT" | "LEASE_BUSY" | "RATE_LIMITED";
  lease_token?: string;
  drift_token?: string;
  uncommitted_drift?: boolean;
  expires_in_seconds?: number;
  retry_after_seconds?: number;
  current_hash?: string | null;
  current_version?: number;
  updated_at?: string;
  summary?: unknown;
}

interface CommitRpcResponse {
  ok: boolean;
  code?: "CONFLICT" | "LEASE_LOST" | "RATE_LIMITED";
  retry_after_seconds?: number;
  version?: number;
  updated_at?: string;
  summary?: unknown;
  current_hash?: string | null;
  current_version?: number;
}

function buildCloudInfoFromRpcConflict(res: {
  current_hash?: string | null;
  current_version?: number;
  updated_at?: string;
  summary?: unknown;
  drift_token?: string | null;
}): CloudBackupInfo {
  const summary = sanitizeCloudBackupSummary(res.summary);
  const schemaVersion = summary?.schemaVersion;
  return {
    exists: true,
    schemaVersion,
    isLegacyV1: schemaVersion !== CLOUD_BACKUP_SCHEMA_VERSION,
    summary,
    updatedAt: typeof res.updated_at === "string" ? res.updated_at : undefined,
    version: typeof res.current_version === "number" ? res.current_version : undefined,
    dataHash:
      (typeof res.current_hash === "string" && res.current_hash) || summary?.dataHash,
    driftToken:
      typeof res.drift_token === "string" && res.drift_token ? res.drift_token : undefined,
  };
}

export async function uploadBackupToCloud(
  options?: UploadBackupOptions
): Promise<CloudBackupActionResult> {
  const force = Boolean(options?.force);
  const onConflict = options?.onConflict ?? "merge";
  const expectedCloudHash = options?.expectedCloudHash;
  const ackDriftToken = options?.ackDriftToken;
  const opKey = `upload:${force ? "1" : "0"}:${onConflict}`;
  return runSerializedSyncOp("upload", opKey, () =>
    executeUploadBackupToCloud({ force, onConflict, expectedCloudHash, ackDriftToken })
  );
}

async function executeUploadBackupToCloud(
  options?: UploadBackupOptions
): Promise<CloudBackupActionResult> {
  const force = Boolean(options?.force);
  const onConflict = options?.onConflict ?? "merge";
  const explicitExpectedHash = options?.expectedCloudHash;

  try {
    const {
      data: { session },
      error: sessionErr,
    } = await supabase.auth.getSession();
    if (sessionErr || !session?.user) {
      return { success: false, error: "未登录，无法备份到云端" };
    }
    const user = session.user;
    const lastLocalUid = getLastLocalUserId();
    if (lastLocalUid && lastLocalUid !== user.id) {
      return { success: false, error: "账号切换尚未完成，已拦截跨账号覆盖云端备份" };
    }
    if (!lastLocalUid) {
      setLastLocalUserId(user.id);
    }

    let backupData = buildCloudBackupDataV2();
    let localDataHash = await computeDataHash(backupData);
    let didMerge = false;

    const cloudInfo = await fetchCloudBackupInfo();
    if (cloudInfo.error) {
      if (!(force && onConflict === "overwrite")) {
        return {
          success: false,
          error: `云端存档状态预检失败，已中止上传以防误覆盖多端数据 (${cloudInfo.error})`,
        };
      }
      console.warn(
        "[Storage Backup] Explicit force overwrite bypassing failed pre-check:",
        cloudInfo.error
      );
    }

    if (
      !force &&
      cloudInfo.exists &&
      !cloudInfo.isLegacyV1 &&
      cloudInfo.dataHash &&
      cloudInfo.dataHash === localDataHash
    ) {
      if (await assertSameActiveUser(user.id)) {
        setLastSyncedCloudHash(user.id, localDataHash);
      }
      return {
        success: true,
        isIdentical: true,
        message: "本地与云端存档一致，无需重复上传",
      };
    }

    // Multi-device conflict detection: another device updated cloud since our last sync
    const lastSyncedHash = getLastSyncedCloudHash(user.id);
    const hasRemoteDivergence = Boolean(
      cloudInfo.exists &&
        !cloudInfo.isLegacyV1 &&
        cloudInfo.dataHash &&
        cloudInfo.dataHash !== localDataHash &&
        cloudInfo.dataHash !== lastSyncedHash
    );

    if (hasRemoteDivergence && onConflict === "prompt") {
      return {
        success: false,
        conflict: true,
        cloudInfo,
        message: "检测到云端存在另一台设备的更新，请选择「先与云端智能合并再上传」或「强制用本机覆盖云端」。",
      };
    }

    let expectedHashForCas: string | null =
      explicitExpectedHash ??
      (cloudInfo.exists && !cloudInfo.isLegacyV1 && cloudInfo.dataHash
        ? cloudInfo.dataHash
        : null);

    // If user explicitly chose "overwrite" from conflict modal with expectedCloudHash,
    // keep rpcForce=false so a 3rd concurrent device update is still caught by CAS.
    const rpcForce = force || (onConflict === "overwrite" && !explicitExpectedHash);

    const mergeWithRemote = async (remoteExpectedHash?: string): Promise<CloudBackupActionResult | null> => {
      const downloaded = await downloadAndParseCloudPayloadV2(user.id, remoteExpectedHash);
      if (downloaded.ok) {
        if (!(await assertSameActiveUser(user.id))) {
          return { success: false, error: "同步期间检测到账号切换，已安全中止合并写入" };
        }
        const freshLocalData = buildCloudBackupDataV2();
        const mergedData = mergeLearningBackupDataV2(freshLocalData, downloaded.data);
        const saveRes = applyCloudBackupDataV2ToLocal(mergedData);
        if (!saveRes.ok || saveRes.degraded) {
          return {
            success: false,
            error: "浏览器本地存储空间不足，无法完整保存合并结果，已中止上传以防覆盖云端草稿",
          };
        }
        backupData = mergedData;
        localDataHash = await computeDataHash(mergedData);
        didMerge = true;
        expectedHashForCas = remoteExpectedHash || downloaded.dataHash;

        // Only short-circuit when DB metadata ALSO matches the downloaded blob;
        // otherwise continue to commit so half-success metadata drift self-heals instead of looping forever.
        if (
          !force &&
          localDataHash === downloaded.dataHash &&
          remoteExpectedHash === downloaded.dataHash
        ) {
          if (await assertSameActiveUser(user.id)) {
            setLastSyncedCloudHash(user.id, downloaded.dataHash);
          }
          return {
            success: true,
            isIdentical: true,
            merged: true,
            message: "已与云端智能合并，当前数据与云端一致，无需重复上传！",
          };
        }
        return null;
      }
      if (downloaded.legacyV1 || (downloaded.notFound && !remoteExpectedHash)) {
        return null;
      }
      return {
        success: false,
        error: `合并前拉取云端存档失败，已中止覆盖以防丢数 (${downloaded.error})`,
      };
    };

    if (hasRemoteDivergence && onConflict === "merge") {
      const earlyResult = await mergeWithRemote(cloudInfo.dataHash);
      if (earlyResult) return earlyResult;
    }

    // Step 1: Acquire server-side CAS upload lease BEFORE touching Storage
    let leaseToken: string | null = null;
    let leaseAcquiredAt = 0;
    let ackDriftToken: string | null = options?.ackDriftToken ?? null;
    let conflictMergeCount = 0;

    for (let prepAttempt = 0; prepAttempt < 5; prepAttempt++) {
      if (!(await assertSameActiveUser(user.id))) {
        return { success: false, error: "上传前检测到账号状态变更，已安全中止" };
      }

      const { data: prepRaw, error: prepErr } = await supabase.rpc(
        "prepare_user_backup_upload",
        {
          p_expected_hash: expectedHashForCas,
          p_force: rpcForce,
          p_ack_drift_token: ackDriftToken,
        }
      );

      if (prepErr) {
        if (/SESSION_REVOKED/i.test(prepErr.message || "")) {
          void forceRevokedLocalSignOut();
          return { success: false, error: "当前设备登录会话已失效或已被远程下线，请重新登录" };
        }
        return {
          success: false,
          error: sanitizeClientErrorMessage(prepErr, "云端上传预检失败，请稍后重试"),
        };
      }

      const prep = prepRaw as PrepareRpcResponse | null;
      if (prep?.ok && prep.lease_token) {
        leaseToken = prep.lease_token;
        leaseAcquiredAt = Date.now();
        break;
      }

      if (prep?.code === "CONFLICT") {
        const latestCloudInfo = buildCloudInfoFromRpcConflict(prep);
        if (prep.uncommitted_drift && prep.drift_token) {
          if (onConflict === "merge" && conflictMergeCount < 2) {
            conflictMergeCount += 1;
            const earlyResult = await mergeWithRemote(latestCloudInfo.dataHash);
            if (earlyResult) return earlyResult;
            ackDriftToken = prep.drift_token;
            continue;
          }
          return {
            success: false,
            conflict: true,
            cloudInfo: latestCloudInfo,
            message:
              "检测到云端存在未完成的并发备份写入，请选择「先与云端智能合并再上传」以自愈合并，或「强制覆盖」。",
          };
        }
        if (onConflict === "merge" && conflictMergeCount < 2) {
          conflictMergeCount += 1;
          const earlyResult = await mergeWithRemote(latestCloudInfo.dataHash);
          if (earlyResult) return earlyResult;
          continue;
        }
        return {
          success: false,
          conflict: true,
          cloudInfo: latestCloudInfo,
          message: "检测到云端刚被另一台设备更新，已拦截覆盖，请重新确认合并或覆盖。",
        };
      }

      if ((prep?.code === "RATE_LIMITED" || prep?.code === "LEASE_BUSY") && prepAttempt < 4) {
        const waitMs = Math.min(4, Math.max(1, prep.retry_after_seconds ?? 2)) * 1000;
        await new Promise((resolve) => setTimeout(resolve, waitMs));
        continue;
      }

      if (prep?.code === "RATE_LIMITED") {
        return {
          success: false,
          error: `同步操作过于频繁，请 ${prep.retry_after_seconds ?? 3} 秒后再试`,
        };
      }

      return {
        success: false,
        error: "另一台设备正在上传云端存档，请稍候几秒再试",
      };
    }

    if (!leaseToken) {
      return { success: false, error: "同步通道繁忙，请稍后重试" };
    }

    const releaseLeaseBestEffort = async () => {
      if (!leaseToken) return;
      try {
        await supabase.rpc("release_user_backup_lease", { p_lease_token: leaseToken });
      } catch {}
    };

    // Re-check ownership & lease deadline right before uploading blob to Storage
    if (!(await assertSameActiveUser(user.id))) {
      await releaseLeaseBestEffort();
      return { success: false, error: "账号切换中，已安全中止上传" };
    }

    if (Date.now() - leaseAcquiredAt >= CLIENT_LEASE_DEADLINE_MS) {
      await releaseLeaseBestEffort();
      return { success: false, error: "同步超时，请重试" };
    }

    const payloadV2: CloudBackupPayloadV2 = {
      schemaVersion: CLOUD_BACKUP_SCHEMA_VERSION,
      exportedAt: new Date().toISOString(),
      data: backupData,
    };

    const jsonString = JSON.stringify(payloadV2);
    const plainBlob = new Blob([jsonString], { type: "application/json" });
    if (plainBlob.size > MAX_DECOMPRESSED_BACKUP_BYTES) {
      await releaseLeaseBestEffort();
      return { success: false, error: "本地存档体积超出 5MB 安全上限，无法上传" };
    }

    let blob: Blob;
    let usedGzip = false;
    if (typeof CompressionStream !== "undefined") {
      try {
        const stream = plainBlob.stream().pipeThrough(new CompressionStream("gzip"));
        const rawBlob = await new Response(stream).blob();
        blob = new Blob([await rawBlob.arrayBuffer()], { type: "application/gzip" });
        usedGzip = true;
      } catch (gzipErr) {
        console.warn(
          "[Storage Backup] CompressionStream gzip failed, falling back to plain JSON:",
          gzipErr
        );
        blob = plainBlob;
      }
    } else {
      blob = plainBlob;
    }

    if (usedGzip && blob.size > MAX_COMPRESSED_BACKUP_BYTES) {
      await releaseLeaseBestEffort();
      return { success: false, error: "压缩后的云端备份超出 2MB 安全上限，无法上传" };
    }

    if (Date.now() - leaseAcquiredAt >= CLIENT_LEASE_DEADLINE_MS) {
      await releaseLeaseBestEffort();
      return { success: false, error: "打包耗时过长，请重试" };
    }

    const filePath = `${user.id}/backup.json`;
    const uploadContentType = usedGzip ? "application/gzip" : "application/json";

    // Step 2: Upload single-path backup.json with cacheControl:"0" and matching MIME type
    const { error: storageErr } = await supabase.storage
      .from("user-backups")
      .upload(filePath, blob, {
        contentType: uploadContentType,
        cacheControl: "0",
        upsert: true,
      });

    if (storageErr) {
      // Only release lease when Storage definitively rejected the upload (4xx client error).
      // On network timeout / drop / 5xx, the object may already have been persisted, so keep
      // the lease row intact to trigger uncommitted_drift self-healing on the next sync.
      if (isDefinitiveStorageRejection(storageErr)) {
        await releaseLeaseBestEffort();
      }
      throw storageErr;
    }

    const counts = summarizeCloudBackupDataV2(backupData);
    const clientSummary: CloudBackupSummary = {
      schemaVersion: CLOUD_BACKUP_SCHEMA_VERSION,
      ...counts,
      storageType: usedGzip ? "supabase_storage_bucket_gzip" : "supabase_storage_bucket_json",
      backedUpAt: new Date().toISOString(),
      dataHash: localDataHash,
    };

    // Step 3: Commit validated metadata via CAS RPC (up to 4 attempts within lease deadline)
    let commitRes: CommitRpcResponse | null = null;
    let commitErrMsg = "";
    const MAX_COMMIT_ATTEMPTS = 4;
    for (let commitAttempt = 0; commitAttempt < MAX_COMMIT_ATTEMPTS; commitAttempt++) {
      const { data: rawCommit, error: dbErr } = await supabase.rpc(
        "commit_user_backup_metadata",
        {
          p_lease_token: leaseToken,
          p_summary: clientSummary,
          p_expected_hash: expectedHashForCas,
          p_force: rpcForce,
        }
      );

      if (!dbErr && rawCommit) {
        const parsedCommit = rawCommit as CommitRpcResponse;
        if (parsedCommit.ok) {
          commitRes = parsedCommit;
          break;
        }
        if (
          parsedCommit.code === "RATE_LIMITED" &&
          commitAttempt < MAX_COMMIT_ATTEMPTS - 1
        ) {
          const waitMs = Math.min(4, Math.max(1, parsedCommit.retry_after_seconds ?? 2)) * 1000;
          if (Date.now() - leaseAcquiredAt + waitMs < CLIENT_LEASE_DEADLINE_MS) {
            await new Promise((resolve) => setTimeout(resolve, waitMs));
            continue;
          }
        }
        if (parsedCommit.code === "CONFLICT") {
          return {
            success: false,
            conflict: true,
            cloudInfo: buildCloudInfoFromRpcConflict(parsedCommit),
            message: "检测到云端在上传瞬间被另一台设备更新，请重新选择合并或覆盖。",
          };
        }
        commitErrMsg =
          parsedCommit.code === "LEASE_LOST"
            ? "另一台设备正在同步，请稍后重试"
            : `云端摘要提交受限 (${parsedCommit.code || "UNKNOWN"})`;
        break;
      }

      const rawCommitErr = dbErr?.message || "";
      if (/SESSION_REVOKED/i.test(rawCommitErr)) {
        void forceRevokedLocalSignOut();
        return { success: false, error: "当前设备登录会话已失效或已被远程下线，请重新登录" };
      }
      commitErrMsg = sanitizeClientErrorMessage(dbErr, "云端摘要同步失败");
      if (commitAttempt < MAX_COMMIT_ATTEMPTS - 1) {
        const backoffMs = (commitAttempt + 1) * 800;
        if (Date.now() - leaseAcquiredAt + backoffMs < CLIENT_LEASE_DEADLINE_MS) {
          await new Promise((resolve) => setTimeout(resolve, backoffMs));
          continue;
        }
      }
      break;
    }

    if (!commitRes?.ok) {
      return {
        success: false,
        error: `云端备份文件已写入，但云端摘要同步失败，请稍后重试 (${commitErrMsg})`,
      };
    }

    if (await assertSameActiveUser(user.id)) {
      setLastSyncedCloudHash(user.id, localDataHash);
    }
    void touchUserActivityThrottled();

    const committedSummary = sanitizeCloudBackupSummary(commitRes.summary) || clientSummary;

    return {
      success: true,
      merged: didMerge,
      direction: didMerge ? "merge_push" : "upload",
      summary: committedSummary,
      message: didMerge
        ? "已与云端合并并完成备份"
        : cloudInfo.isLegacyV1
          ? "已升级并更新云端存档"
          : "学习数据已备份至云端",
    };
  } catch (err: unknown) {
    return { success: false, error: getErrorMessage(err, "上传云端失败") };
  }
}

export async function downloadBackupFromCloud(
  options?: DownloadBackupOptions
): Promise<CloudBackupActionResult> {
  const mode = options?.mode ?? "merge";
  const force = Boolean(options?.force);
  const uid = getLastLocalUserId() || "anon";
  const epoch = getLocalSyncEpoch();
  const opKey = `download:${uid}:${epoch}:${mode}:${force ? "1" : "0"}`;
  return runSerializedSyncOp("download", opKey, () =>
    executeDownloadBackupFromCloud({ mode, force })
  );
}

async function executeDownloadBackupFromCloud(
  options?: DownloadBackupOptions
): Promise<CloudBackupActionResult> {
  const mode = options?.mode ?? "merge";
  const force = Boolean(options?.force);

  try {
    const {
      data: { session },
    } = await supabase.auth.getSession();
    let user = session?.user;
    if (!user) {
      const {
        data: { user: fetchedUser },
        error: userErr,
      } = await supabase.auth.getUser();
      if (userErr || !fetchedUser) {
        return { success: false, error: "未登录，无法拉取云端数据" };
      }
      user = fetchedUser;
    }
    const lastLocalUid = getLastLocalUserId();
    if (lastLocalUid && lastLocalUid !== user.id) {
      return { success: false, error: "账号切换尚未完成，已拦截跨账号合并或恢复云端存档" };
    }
    if (!lastLocalUid) {
      setLastLocalUserId(user.id);
    }

    const cloudInfo = await fetchCloudBackupInfo();
    if (cloudInfo.error) {
      return { success: false, error: `查询云端备份状态失败: ${cloudInfo.error}` };
    }
    if (!cloudInfo.exists) {
      return {
        success: false,
        noCloudBackup: true,
        error: "云端暂无备份文件",
      };
    }
    if (cloudInfo.isLegacyV1) {
      return {
        success: false,
        legacyV1: true,
        error: LEGACY_V1_MESSAGE,
      };
    }

    const currentLocalData = buildCloudBackupDataV2();
    const currentLocalHash = await computeDataHash(currentLocalData);

    if (!force && cloudInfo.dataHash && cloudInfo.dataHash === currentLocalHash) {
      if (await assertSameActiveUser(user.id)) {
        setLastSyncedCloudHash(user.id, cloudInfo.dataHash);
      }
      return {
        success: true,
        isIdentical: true,
        needsUpload: false,
        direction: "noop",
        message: "本地数据与云端存档完全一致，无需重复拉取恢复！",
      };
    }

    const parsed = await downloadAndParseCloudPayloadV2(user.id, cloudInfo.dataHash);
    if (!parsed.ok) {
      return {
        success: false,
        legacyV1: parsed.legacyV1,
        error: parsed.error,
      };
    }

    // Mid-flight account switch guard (P0-2): abort BEFORE mutating localStorage
    if (!(await assertSameActiveUser(user.id))) {
      return { success: false, error: "恢复期间检测到账号已切换，已安全中止写入本地存档" };
    }

    if (!force && parsed.dataHash === currentLocalHash) {
      setLastSyncedCloudHash(user.id, parsed.dataHash);
      return {
        success: true,
        isIdentical: true,
        needsUpload: false,
        direction: "noop",
        message: "云端存档内容与当前本地数据完全一致，无需重复覆盖！",
      };
    }

    const targetData =
      mode === "overwrite"
        ? parsed.data
        : mergeLearningBackupDataV2(buildCloudBackupDataV2(), parsed.data);

    const saveRes = applyCloudBackupDataV2ToLocal(targetData);
    if (!saveRes.ok) {
      return {
        success: false,
        error: saveRes.degraded
          ? "浏览器本地存储空间不足，已自动回滚以保护原本地草稿与云端同步基准"
          : "浏览器本地存储空间已满，无法保存拉取的云端备份",
      };
    }

    const resultingHash =
      mode === "overwrite" ? parsed.dataHash : await computeDataHash(targetData);
    const needsUpload = mode === "merge" && resultingHash !== parsed.dataHash;

    if (await assertSameActiveUser(user.id)) {
      setLastSyncedCloudHash(user.id, parsed.dataHash);
    }

    return {
      success: true,
      merged: mode === "merge",
      needsUpload,
      direction: "download",
      message:
        mode === "overwrite"
          ? "已用云端存档覆盖本机数据"
          : needsUpload
            ? "已将云端存档与本机进度合并"
            : "已从云端恢复最新存档",
    };
  } catch (err: unknown) {
    return { success: false, error: getErrorMessage(err, "从云端下载恢复失败") };
  }
}

export async function fetchCloudBackupInfo(): Promise<CloudBackupInfo> {
  try {
    const {
      data: { session },
    } = await supabase.auth.getSession();
    let user = session?.user;
    if (!user) {
      const {
        data: { user: fetchedUser },
        error: userErr,
      } = await supabase.auth.getUser();
      if (userErr) {
        return {
          exists: false,
          error: sanitizeClientErrorMessage(userErr, "验证登录状态失败，请稍后重试"),
        };
      }
      user = fetchedUser || undefined;
    }
    if (!user) return { exists: false };

    const { data, error } = await supabase
      .from("user_backups")
      .select("summary, updated_at, version")
      .eq("user_id", user.id)
      .maybeSingle();

    if (error) {
      return {
        exists: false,
        error: sanitizeClientErrorMessage(error, "读取云端存档信息失败，请稍后重试"),
      };
    }

    if (data) {
      const summary = sanitizeCloudBackupSummary(data.summary);
      const schemaVersion = summary?.schemaVersion;
      const version =
        typeof (data as { version?: unknown }).version === "number"
          ? ((data as { version?: number }).version as number)
          : undefined;
      return {
        exists: true,
        schemaVersion,
        isLegacyV1: schemaVersion !== CLOUD_BACKUP_SCHEMA_VERSION,
        summary,
        updatedAt: typeof data.updated_at === "string" ? data.updated_at : undefined,
        version,
        dataHash: summary?.dataHash,
      };
    }
    return { exists: false };
  } catch (err: unknown) {
    return { exists: false, error: getErrorMessage(err, "查询云端备份状态失败") };
  }
}

/**
 * 一键智能双向同步：
 * 基于三方基线 (localHash / cloudInfo.dataHash / lastSyncedHash) 自动选择最小无损操作：
 * - synced -> 0 写入直接返回
 * - cloud_ahead / local_empty_cloud_has_data -> 拉取云端并合并（若本机并发产生新增量则自动回写）
 * - no_cloud / legacy_v1 / local_ahead / diverged -> 合并远端变更（如有）并 CAS 推送至云端
 */
export async function smartSyncWithCloud(): Promise<CloudBackupActionResult> {
  try {
    const {
      data: { session },
    } = await supabase.auth.getSession();
    let user = session?.user;
    if (!user) {
      const {
        data: { user: fetchedUser },
        error: userErr,
      } = await supabase.auth.getUser();
      if (userErr || !fetchedUser) {
        return { success: false, error: "未登录，无法同步云端存档" };
      }
      user = fetchedUser;
    }

    const lastLocalUid = getLastLocalUserId();
    if (lastLocalUid && lastLocalUid !== user.id) {
      return { success: false, error: "账号切换尚未完成，已拦截跨账号云端同步" };
    }
    if (!lastLocalUid) {
      setLastLocalUserId(user.id);
    }

    const cloudInfo = await fetchCloudBackupInfo();
    if (cloudInfo.error) {
      return { success: false, error: `查询云端存档状态失败: ${cloudInfo.error}` };
    }

    const localData = buildCloudBackupDataV2();
    const localHash = await computeDataHash(localData);
    const localSummary: CloudBackupSummary = {
      schemaVersion: CLOUD_BACKUP_SCHEMA_VERSION,
      ...summarizeCloudBackupDataV2(localData),
    };
    const lastSyncedHash = getLastSyncedCloudHash(user.id);

    const status = classifyCloudSyncStatus({
      localHash,
      localSummary,
      cloudInfo,
      lastSyncedHash,
    });

    if (status === "synced") {
      if (cloudInfo.dataHash && (await assertSameActiveUser(user.id))) {
        setLastSyncedCloudHash(user.id, cloudInfo.dataHash);
      }
      return {
        success: true,
        isIdentical: true,
        direction: "noop",
        cloudInfo,
        message: "本机与云端存档一致，无需同步",
      };
    }

    if (status === "cloud_ahead" || status === "local_empty_cloud_has_data") {
      const dlRes = await downloadBackupFromCloud({ mode: "merge" });
      if (!dlRes.success) {
        return dlRes;
      }
      if (dlRes.needsUpload) {
        const pushRes = await uploadBackupToCloud({ onConflict: "merge" });
        if (pushRes.success) {
          return {
            ...pushRes,
            merged: true,
            direction: "merge_push",
            message: "已双向智能合并本机与云端进度并同步完成！",
          };
        }
        return pushRes;
      }
      return {
        ...dlRes,
        direction: "download",
        message:
          status === "local_empty_cloud_has_data"
            ? "已从云端完整恢复您的历史研习档案！"
            : dlRes.message || "已从云端同步其他设备的最新学习进度！",
      };
    }

    // no_cloud / legacy_v1 / local_ahead / diverged
    const uploadRes = await uploadBackupToCloud({ onConflict: "merge" });
    if (uploadRes.success) {
      return {
        ...uploadRes,
        direction:
          uploadRes.isIdentical
            ? "noop"
            : uploadRes.merged || status === "diverged"
              ? "merge_push"
              : "upload",
      };
    }
    return uploadRes;
  } catch (err: unknown) {
    return {
      success: false,
      error: getErrorMessage(err, "智能双向同步发生异常，请稍后重试"),
    };
  }
}
