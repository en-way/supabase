import { supabase } from "../supabase";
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
  getAllPassageHighlights,
  getLastLocalUserId,
  getLastSyncedCloudHash,
  getLocalState,
  normalizeHighlightsMap,
  normalizeLearningState,
  replaceAllPassageHighlights,
  saveLocalStateWithMeta,
  setLastLocalUserId,
  setLastSyncedCloudHash,
  touchUserActivityThrottled,
} from "./local";
import { mergeLearningBackupDataV2 } from "./reconcile";

function getErrorMessage(err: unknown, fallback: string): string {
  if (err instanceof Error && err.message) return err.message;
  if (typeof err === "object" && err !== null && "message" in err) {
    const msg = (err as { message?: unknown }).message;
    if (typeof msg === "string" && msg) return msg;
  }
  return fallback;
}

// ------------------- Cloud Backup V2 via Supabase 1GB Storage -------------------

export const CLOUD_BACKUP_SCHEMA_VERSION = 2 as const;
const MAX_COMPRESSED_BACKUP_BYTES = 2 * 1024 * 1024;
const MAX_DECOMPRESSED_BACKUP_BYTES = 5 * 1024 * 1024;
const LEGACY_V1_MESSAGE =
  "旧版存档格式已停用，点击「备份到云端」即可直接覆盖升级为 V2 存档";

const FORBIDDEN_KEYS = new Set(["__proto__", "constructor", "prototype"]);

let syncMutexTail: Promise<void> = Promise.resolve();
let activeSyncOpKey: string | null = null;
let activeSyncOpPromise: Promise<CloudBackupActionResult> | null = null;

function runSerializedSyncOp(
  opKey: string,
  executor: () => Promise<CloudBackupActionResult>
): Promise<CloudBackupActionResult> {
  if (activeSyncOpPromise && activeSyncOpKey === opKey) {
    return activeSyncOpPromise;
  }
  const runPromise = syncMutexTail.then(async () => {
    activeSyncOpKey = opKey;
    try {
      return await executor();
    } finally {
      if (activeSyncOpPromise === runPromise) {
        activeSyncOpKey = null;
        activeSyncOpPromise = null;
      }
    }
  });
  activeSyncOpKey = opKey;
  activeSyncOpPromise = runPromise;
  syncMutexTail = runPromise.then(
    () => undefined,
    () => undefined
  );
  return runPromise;
}

function isPlainRecord(val: unknown): val is Record<string, unknown> {
  return Boolean(val) && typeof val === "object" && !Array.isArray(val);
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
 * 构建确定性、全量化的 V2 研习数据包（纳入精读进度、模考草稿、模考成绩、错题、生词、收藏与原文高亮）。
 * 同步保留 getSanitizedLearningBackup 导出名以兼容历史调用点。
 */
export function buildCloudBackupDataV2(
  state?: LocalLearningState,
  highlights?: Record<string, HighlightItem[]>
): CloudBackupDataV2 {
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
    if (typeof draft.score === "number" && Number.isFinite(draft.score)) {
      clean.score = draft.score;
    }
    if (typeof draft.correctCount === "number" && Number.isFinite(draft.correctCount)) {
      clean.correctCount = Math.max(0, Math.floor(draft.correctCount));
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
    }))
    .sort((a, b) => a.questionId.localeCompare(b.questionId));

  return {
    practiceDrafts,
    examDrafts,
    examResults: targetState.examResults || {},
    mistakes,
    vocabulary,
    favorites,
    highlights: targetHighlights,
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
      ...(typeof d.score === "number" ? { score: d.score } : {}),
      ...(typeof d.correctCount === "number" ? { correctCount: d.correctCount } : {}),
      ...(typeof d.totalQuestions === "number" ? { totalQuestions: d.totalQuestions } : {}),
      ...(typeof d.answeredCount === "number" ? { answeredCount: d.answeredCount } : {}),
    };
  }

  const nextState: LocalLearningState = {
    mistakes: data.mistakes.map((m) => ({
      questionId: m.questionId,
      examId: m.examId || undefined,
      categoryId: m.categoryId || undefined,
      wrongAnswer: m.wrongAnswer || "未作答",
      wrongCount: m.wrongCount || 1,
      isMastered: !!m.isMastered,
      lastWrongAt: m.lastWrongAt || "",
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
    })),
    examResults: data.examResults || {},
    examDrafts,
    practiceDrafts,
  };

  // Snapshot existing highlights before replacing so failed saveLocalState leaves no torn state
  const previousHighlights = getAllPassageHighlights();
  const highlightsOk = replaceAllPassageHighlights(data.highlights || {}, false);
  if (!highlightsOk) {
    return { ok: false, degraded: false };
  }
  const stateRes = saveLocalStateWithMeta(nextState);
  if (!stateRes.ok) {
    replaceAllPassageHighlights(previousHighlights, false);
    return { ok: false, degraded: false };
  }
  return stateRes;
}

async function downloadAndParseCloudPayloadV2(userId: string): Promise<
  | { ok: true; data: CloudBackupDataV2; dataHash: string }
  | { ok: false; legacyV1?: boolean; error: string }
> {
  const filePath = `${userId}/backup.json`;
  const { data: fileBlob, error: storageErr } = await supabase.storage
    .from("user-backups")
    .download(filePath);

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
      error: isNotFound ? "云端对象存储中暂无备份文件" : `下载云端备份失败: ${errMsg}`,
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
      return { ok: false, error: "当前浏览器不支持 Gzip 解压，请升级浏览器后重试" };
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

export async function uploadBackupToCloud(
  options?: UploadBackupOptions
): Promise<CloudBackupActionResult> {
  const force = Boolean(options?.force);
  const onConflict = options?.onConflict ?? "merge";
  const opKey = `upload:${force ? "1" : "0"}:${onConflict}`;
  return runSerializedSyncOp(opKey, () =>
    executeUploadBackupToCloud({ force, onConflict })
  );
}

async function executeUploadBackupToCloud(
  options?: UploadBackupOptions
): Promise<CloudBackupActionResult> {
  const force = Boolean(options?.force);
  const onConflict = options?.onConflict ?? "merge";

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
      // Fail-closed: never blindly overwrite another device's cloud backup when metadata pre-check failed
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
      setLastSyncedCloudHash(user.id, localDataHash);
      return {
        success: true,
        isIdentical: true,
        message: "本地数据与云端存档完全一致，无需重复上传，已为您节省云端配额！",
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

    if (hasRemoteDivergence && onConflict === "merge") {
      const downloaded = await downloadAndParseCloudPayloadV2(user.id);
      if (downloaded.ok) {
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

        if (!force && localDataHash === downloaded.dataHash) {
          setLastSyncedCloudHash(user.id, downloaded.dataHash);
          return {
            success: true,
            isIdentical: true,
            merged: true,
            message: "已与云端智能合并，当前数据与云端一致，无需重复上传！",
          };
        }
      } else if (!downloaded.legacyV1) {
        return {
          success: false,
          error: `合并前拉取云端存档失败，已中止覆盖以防丢数 (${downloaded.error})`,
        };
      }
    }

    const payloadV2: CloudBackupPayloadV2 = {
      schemaVersion: CLOUD_BACKUP_SCHEMA_VERSION,
      exportedAt: new Date().toISOString(),
      data: backupData,
    };

    const jsonString = JSON.stringify(payloadV2);
    const plainBlob = new Blob([jsonString], { type: "application/json" });
    if (plainBlob.size > MAX_DECOMPRESSED_BACKUP_BYTES) {
      return { success: false, error: "本地存档体积超出 5MB 安全上限，无法上传" };
    }

    let blob: Blob;
    let usedGzip = false;
    if (typeof CompressionStream !== "undefined") {
      try {
        const stream = plainBlob.stream().pipeThrough(new CompressionStream("gzip"));
        const rawBlob = await new Response(stream).blob();
        blob = new Blob([await rawBlob.arrayBuffer()], { type: "application/json" });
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
      return { success: false, error: "压缩后的云端备份超出 2MB 安全上限，无法上传" };
    }

    const filePath = `${user.id}/backup.json`;

    const { error: storageErr } = await supabase.storage
      .from("user-backups")
      .upload(filePath, blob, {
        contentType: "application/json",
        upsert: true,
      });

    if (storageErr) throw storageErr;

    const counts = summarizeCloudBackupDataV2(backupData);
    const nowIso = new Date().toISOString();
    const summary: CloudBackupSummary = {
      schemaVersion: CLOUD_BACKUP_SCHEMA_VERSION,
      ...counts,
      storageType: usedGzip ? "supabase_storage_bucket_gzip" : "supabase_storage_bucket_json",
      backedUpAt: nowIso,
      dataHash: localDataHash,
    };

    const upsertPayload = {
      user_id: user.id,
      summary,
      file_path: filePath,
      updated_at: nowIso,
    };

    let { error: dbErr } = await supabase.from("user_backups").upsert(upsertPayload);

    if (dbErr) {
      await new Promise((resolve) => setTimeout(resolve, 800));
      const retryRes = await supabase.from("user_backups").upsert(upsertPayload);
      dbErr = retryRes.error;
    }

    if (dbErr) {
      return {
        success: false,
        error: `云端备份文件已写入，但云端摘要同步失败，请稍后重试 (${dbErr.message})`,
      };
    }

    setLastSyncedCloudHash(user.id, localDataHash);
    void touchUserActivityThrottled();

    return {
      success: true,
      merged: didMerge,
      summary,
      message: didMerge
        ? "已与云端智能合并并成功备份 V2 存档！"
        : cloudInfo.isLegacyV1
          ? "已成功覆盖升级为 V2 云端存档！"
          : "本地全部研习数据已成功备份至 V2 云端存档！",
    };
  } catch (err: unknown) {
    return { success: false, error: getErrorMessage(err, "上传云端对象存储失败") };
  }
}

export async function downloadBackupFromCloud(
  options?: DownloadBackupOptions
): Promise<CloudBackupActionResult> {
  const mode = options?.mode ?? "merge";
  const force = Boolean(options?.force);
  const opKey = `download:${mode}:${force ? "1" : "0"}`;
  return runSerializedSyncOp(opKey, () =>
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
      return { success: false, error: "云端对象存储中暂无备份文件" };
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
      setLastSyncedCloudHash(user.id, cloudInfo.dataHash);
      return {
        success: true,
        isIdentical: true,
        message: "本地数据与云端存档完全一致，无需重复拉取恢复！",
      };
    }

    const parsed = await downloadAndParseCloudPayloadV2(user.id);
    if (!parsed.ok) {
      return {
        success: false,
        legacyV1: parsed.legacyV1,
        error: parsed.error,
      };
    }

    if (!force && parsed.dataHash === currentLocalHash) {
      setLastSyncedCloudHash(user.id, parsed.dataHash);
      return {
        success: true,
        isIdentical: true,
        message: "云端存档内容与当前本地数据完全一致，无需重复覆盖！",
      };
    }

    const targetData =
      mode === "overwrite"
        ? parsed.data
        : mergeLearningBackupDataV2(buildCloudBackupDataV2(), parsed.data);

    const saveRes = applyCloudBackupDataV2ToLocal(targetData);
    if (!saveRes.ok) {
      return { success: false, error: "浏览器本地存储空间已满，无法保存拉取的云端备份" };
    }

    if (saveRes.degraded) {
      return {
        success: false,
        error: "浏览器本地存储空间不足，部分草稿未能完整写入，已保留原云端同步基准以防误覆盖",
      };
    }

    setLastSyncedCloudHash(user.id, parsed.dataHash);

    return {
      success: true,
      merged: mode === "merge",
      message:
        mode === "overwrite"
          ? "已使用云端 V2 存档完整覆盖本机学习数据！"
          : "已将云端 V2 存档与本机数据智能合并！",
    };
  } catch (err: unknown) {
    return { success: false, error: getErrorMessage(err, "从云端存储下载恢复失败") };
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
        return { exists: false, error: userErr.message };
      }
      user = fetchedUser || undefined;
    }
    if (!user) return { exists: false };

    const { data, error } = await supabase
      .from("user_backups")
      .select("summary, updated_at")
      .eq("user_id", user.id)
      .maybeSingle();

    if (error) {
      return { exists: false, error: error.message };
    }

    if (data) {
      const summary = data.summary as CloudBackupSummary | undefined;
      const schemaVersion =
        typeof summary?.schemaVersion === "number" ? summary.schemaVersion : undefined;
      return {
        exists: true,
        schemaVersion,
        isLegacyV1: schemaVersion !== CLOUD_BACKUP_SCHEMA_VERSION,
        summary,
        updatedAt: data.updated_at,
        dataHash: summary?.dataHash,
      };
    }
    return { exists: false };
  } catch (err: unknown) {
    return { exists: false, error: getErrorMessage(err, "查询云端备份状态失败") };
  }
}
