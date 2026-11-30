import { supabase } from "../supabase";
import { computeDataHash } from "../dataHash";
import type {
  CloudBackupActionResult,
  CloudBackupInfo,
  CloudBackupSummary,
  LocalLearningState,
  SanitizedLearningBackup,
} from "@/types/storage";
import {
  getLastLocalUserId,
  getLocalState,
  normalizeLearningState,
  saveLocalState,
  setLastLocalUserId,
  touchUserActivityThrottled,
} from "./local";

function getErrorMessage(err: unknown, fallback: string): string {
  if (err instanceof Error && err.message) return err.message;
  if (typeof err === "object" && err !== null && "message" in err) {
    const msg = (err as { message?: unknown }).message;
    if (typeof msg === "string" && msg) return msg;
  }
  return fallback;
}

// ------------------- Cloud Backup & Restore via Supabase 1GB Storage -------------------

const MAX_COMPRESSED_BACKUP_BYTES = 2 * 1024 * 1024;
const MAX_DECOMPRESSED_BACKUP_BYTES = 5 * 1024 * 1024;

let activeUploadPromise: Promise<CloudBackupActionResult> | null = null;
let activeDownloadPromise: Promise<CloudBackupActionResult> | null = null;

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
 * 提取去除了瞬态草稿（examDrafts / practiceDrafts）的纯净研习数据，
 * 保证数据指纹在跨设备比对时的纯粹性与稳定性。
 */
export function getSanitizedLearningBackup(state: LocalLearningState): SanitizedLearningBackup {
  const sanitizedMistakes = (state.mistakes || []).map((m) => ({
    questionId: m.questionId,
    examId: m.examId || "",
    categoryId: m.categoryId || "",
    wrongAnswer: m.wrongAnswer || "未作答",
    wrongCount: m.wrongCount || 1,
    isMastered: !!m.isMastered,
    lastWrongAt: m.lastWrongAt || "",
  }));

  const sanitizedVocabulary = (state.vocabulary || []).map((v) => ({
    word: (v?.word || "").trim().toLowerCase(),
    phonetic: v?.phonetic || "",
    translation: v?.translation || "",
    context: v?.context || "",
    addedAt: v?.addedAt || "",
    mastered: !!v?.mastered,
    reviewCount: v?.reviewCount || 0,
    lastReviewedAt: v?.lastReviewedAt || "",
  }));

  const sanitizedFavorites = (state.favorites || []).map((f) => ({
    questionId: f.questionId,
    examId: f.examId || "",
    note: f.note || "",
    addedAt: f.addedAt || "",
  }));

  return {
    mistakes: sanitizedMistakes,
    vocabulary: sanitizedVocabulary,
    favorites: sanitizedFavorites,
    examResults: state.examResults || {},
  };
}

export async function uploadBackupToCloud(): Promise<CloudBackupActionResult> {
  if (activeUploadPromise) {
    return activeUploadPromise;
  }
  activeUploadPromise = executeUploadBackupToCloud().finally(() => {
    activeUploadPromise = null;
  });
  return activeUploadPromise;
}

async function executeUploadBackupToCloud(): Promise<CloudBackupActionResult> {
  try {
    // Use getSession() (reads local JWT) instead of getUser() (triggers a network request)
    const { data: { session }, error: sessionErr } = await supabase.auth.getSession();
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

    const state = getLocalState();
    const cleanBackupState = getSanitizedLearningBackup(state);

    // 🔒 计算当前本地纯净研习数据的 SHA-256 指纹
    const localDataHash = await computeDataHash(cleanBackupState);

    // 🛡️ 防滥用校验：拉取当前云端轻量摘要指纹比对
    const cloudInfo = await fetchCloudBackupInfo();
    if (cloudInfo.error) {
      console.warn("[Storage Backup] Pre-check cloud backup info failed, proceeding with upload:", cloudInfo.error);
    }
    if (cloudInfo.exists && cloudInfo.dataHash && cloudInfo.dataHash === localDataHash) {
      console.log("[Storage Backup] 🛡️ 本地数据与云端存档哈希完全一致，硬阻断上传以节省配额。");
      return {
        success: true,
        isIdentical: true,
        message: "本地数据与云端存档完全一致，无需重复上传，已为您节省云端存储与调用配额！",
      };
    }

    const jsonString = JSON.stringify(cleanBackupState);
    const plainBlob = new Blob([jsonString], { type: "application/json" });
    if (plainBlob.size > MAX_DECOMPRESSED_BACKUP_BYTES) {
      return { success: false, error: "本地存档体积超出 5MB 安全上限，无法上传" };
    }

    // 🗜️ Free Quota Optimization: Native Gzip compression before uploading to Storage Bucket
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

    // 1. Upload file into private Storage Bucket: 'user-backups' (1GB free space)
    const { error: storageErr } = await supabase.storage
      .from("user-backups")
      .upload(filePath, blob, {
        contentType: "application/json",
        upsert: true,
      });

    if (storageErr) throw storageErr;

    // 2. Update metadata summary in public.user_backups table (含 SHA-256 防重哈希)
    const summary: CloudBackupSummary = {
      mistakesCount: state.mistakes.length,
      vocabCount: state.vocabulary.length,
      favoritesCount: state.favorites.length,
      examsCount: Object.keys(state.examResults).length,
      storageType: usedGzip ? "supabase_storage_bucket_gzip" : "supabase_storage_bucket_json",
      backedUpAt: new Date().toISOString(),
      dataHash: localDataHash,
    };

    const upsertPayload = {
      user_id: user.id,
      summary,
      file_path: filePath,
      updated_at: new Date().toISOString(),
    };

    let { error: dbErr } = await supabase.from("user_backups").upsert(upsertPayload);

    // Storage 对象已落盘，若元数据表因瞬时网络抖动写入失败，执行 1 次轻量自动重试以降低两步漂移概率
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

    // Touch active timestamp on cloud backup asynchronously (throttled across tabs/actions)
    void touchUserActivityThrottled();

    return { success: true };
  } catch (err: unknown) {
    return { success: false, error: getErrorMessage(err, "上传云端对象存储失败") };
  }
}

export async function downloadBackupFromCloud(): Promise<CloudBackupActionResult> {
  if (activeDownloadPromise) {
    return activeDownloadPromise;
  }
  activeDownloadPromise = executeDownloadBackupFromCloud().finally(() => {
    activeDownloadPromise = null;
  });
  return activeDownloadPromise;
}

async function executeDownloadBackupFromCloud(): Promise<CloudBackupActionResult> {
  try {
    // Use getSession() (reads local JWT cache) first to avoid unnecessary network latency/errors
    const { data: { session } } = await supabase.auth.getSession();
    let user = session?.user;
    if (!user) {
      const { data: { user: fetchedUser }, error: userErr } = await supabase.auth.getUser();
      if (userErr || !fetchedUser) {
        return { success: false, error: "未登录，无法拉取云端数据" };
      }
      user = fetchedUser;
    }
    if (!getLastLocalUserId()) {
      setLastLocalUserId(user.id);
    }

    // 🛡️ 下载防滥用预检：先对比元数据哈希与本地哈希
    const cloudInfo = await fetchCloudBackupInfo();
    if (cloudInfo.error) {
      return { success: false, error: `查询云端备份状态失败: ${cloudInfo.error}` };
    }
    if (!cloudInfo.exists) {
      return { success: false, error: "云端对象存储中暂无备份文件" };
    }

    const currentLocal = getLocalState();
    const currentLocalClean = getSanitizedLearningBackup(currentLocal);
    const currentLocalHash = await computeDataHash(currentLocalClean);

    if (cloudInfo.dataHash && cloudInfo.dataHash === currentLocalHash) {
      console.log("[Storage Download] 🛡️ 云端存档指纹与本地完全一致，硬阻断下载以节省出网流量与配额。");
      return {
        success: true,
        isIdentical: true,
        message: "本地数据与云端存档完全一致，无需重复拉取覆盖！",
      };
    }

    const filePath = `${user.id}/backup.json`;

    // 1. Download file from private Storage Bucket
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
        success: false,
        error: isNotFound ? "云端对象存储中暂无备份文件" : `下载云端备份失败: ${errMsg}`,
      };
    }

    // 🗜️ Smart decompression: auto-detects gzip magic bytes 0x1f 0x8b, with streaming byte caps (Gzip Bomb protection)
    let text = "";
    const buffer = await fileBlob.slice(0, 2).arrayBuffer();
    const header = new Uint8Array(buffer);
    const isGzip = header[0] === 0x1f && header[1] === 0x8b;

    if (fileBlob.size > (isGzip ? MAX_COMPRESSED_BACKUP_BYTES : MAX_DECOMPRESSED_BACKUP_BYTES)) {
      return { success: false, error: "云端备份文件体积超出安全上限，已中止下载恢复" };
    }

    if (isGzip) {
      if (typeof DecompressionStream === "undefined") {
        return { success: false, error: "当前浏览器不支持 Gzip 解压，请升级浏览器后重试" };
      }
      try {
        const stream = fileBlob.stream().pipeThrough(new DecompressionStream("gzip"));
        text = await readStreamWithLimit(stream, MAX_DECOMPRESSED_BACKUP_BYTES);
      } catch (decompErr: unknown) {
        if (decompErr instanceof Error && decompErr.message === "CLOUD_BACKUP_TOO_LARGE") {
          return { success: false, error: "云端备份解压后体积超过 5MB 安全上限，已中止恢复" };
        }
        return { success: false, error: "云端备份文件解压失败或已损坏" };
      }
    } else {
      try {
        text = await readStreamWithLimit(fileBlob.stream(), MAX_DECOMPRESSED_BACKUP_BYTES);
      } catch (readErr: unknown) {
        if (readErr instanceof Error && readErr.message === "CLOUD_BACKUP_TOO_LARGE") {
          return { success: false, error: "云端备份体积超过 5MB 安全上限，已中止恢复" };
        }
        return { success: false, error: "云端备份文件读取失败或已损坏" };
      }
    }

    if (!text) {
      return { success: false, error: "云端存档内容为空" };
    }

    let parsedRaw: unknown;
    try {
      parsedRaw = JSON.parse(text);
    } catch {
      return { success: false, error: "云端存档 JSON 解析失败或已损坏" };
    }

    if (!parsedRaw || typeof parsedRaw !== "object" || Array.isArray(parsedRaw)) {
      return { success: false, error: "云端存档格式异常" };
    }

    const normalizedCloudState = normalizeLearningState(parsedRaw);
    const downloadedClean = getSanitizedLearningBackup(normalizedCloudState);
    const downloadedHash = await computeDataHash(downloadedClean);

    // 🛡️ 若下载解压后的内容其实与本地相同（如旧版无 dataHash 的备份）：
    if (downloadedHash === currentLocalHash) {
      // 顺便回填云端元数据的 dataHash，让后续检查可以免下载直判
      if (!cloudInfo.dataHash) {
        supabase
          .from("user_backups")
          .update({
            summary: {
              ...(cloudInfo.summary || {}),
              dataHash: downloadedHash,
            },
          })
          .eq("user_id", user.id)
          .then(() => {}, () => {});
      }
      return {
        success: true,
        isIdentical: true,
        message: "云端存档内容与当前本地数据完全一致，无需重复覆盖！",
      };
    }

    // Re-read fresh local state right before merge so drafts edited during network download are preserved
    const freshLocal = getLocalState();
    const mergedState: LocalLearningState = {
      ...normalizedCloudState,
      examDrafts: {
        ...(normalizedCloudState.examDrafts || {}),
        ...(freshLocal.examDrafts || {}),
      },
      practiceDrafts: {
        ...(normalizedCloudState.practiceDrafts || {}),
        ...(freshLocal.practiceDrafts || {}),
      },
    };
    const saved = saveLocalState(mergedState);
    if (!saved) {
      return { success: false, error: "浏览器本地存储空间已满，无法保存拉取的云端备份" };
    }

    // 若云端元数据缺失指纹，异步回填
    if (!cloudInfo.dataHash) {
      supabase
        .from("user_backups")
        .update({
          summary: {
            ...(cloudInfo.summary || {}),
            dataHash: downloadedHash,
          },
        })
        .eq("user_id", user.id)
        .then(() => {}, () => {});
    }

    return { success: true };
  } catch (err: unknown) {
    return { success: false, error: getErrorMessage(err, "从云端存储下载恢复失败") };
  }
}

export async function fetchCloudBackupInfo(): Promise<CloudBackupInfo> {
  try {
    const { data: { session } } = await supabase.auth.getSession();
    let user = session?.user;
    if (!user) {
      const { data: { user: fetchedUser }, error: userErr } = await supabase.auth.getUser();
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
      return {
        exists: true,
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
