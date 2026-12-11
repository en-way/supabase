import type {
  CloudBackupInfo,
  CloudBackupSummary,
  CloudSyncStatus,
  OverwriteShrinkWarning,
} from "@/types/storage";

/**
 * Computes total meaningful learning record units from a V2 backup summary.
 * Used for 3-way sync classification and destructive overwrite shrink protection.
 */
export function countSummaryRecords(summary?: CloudBackupSummary | null): number {
  if (!summary) return 0;
  return (
    (summary.practiceAnsweredCount ?? 0) +
    (summary.examDraftsCount ?? 0) +
    (summary.examsCount ?? 0) +
    (summary.mistakesCount ?? 0) +
    (summary.vocabCount ?? 0) +
    (summary.favoritesCount ?? 0) +
    (summary.highlightsCount ?? 0)
  );
}

/**
 * Classifies local vs cloud sync state using zero extra network requests,
 * leveraging the 3-way baseline (localHash, cloudInfo.dataHash, lastSyncedHash).
 */
export function classifyCloudSyncStatus(params: {
  localHash?: string | null;
  localSummary?: CloudBackupSummary | null;
  cloudInfo?: CloudBackupInfo | null;
  lastSyncedHash?: string | null;
}): CloudSyncStatus {
  const { localHash, localSummary, cloudInfo, lastSyncedHash } = params;

  if (cloudInfo?.error) {
    return "error";
  }
  if (!cloudInfo?.exists) {
    return "no_cloud";
  }
  if (cloudInfo.isLegacyV1) {
    return "legacy_v1";
  }

  const cloudHash = cloudInfo.dataHash || null;
  if (localHash && cloudHash && localHash === cloudHash) {
    return "synced";
  }

  // Local device is directly derived from the current cloud head -> safe local-ahead push
  if (lastSyncedHash && cloudHash && lastSyncedHash === cloudHash) {
    return "local_ahead";
  }

  const localRecords = countSummaryRecords(localSummary);
  const cloudRecords = countSummaryRecords(cloudInfo.summary);

  // Fresh browser or post-clearLocalData("all") where local is empty & cloud has records
  if (localSummary && localRecords === 0 && cloudRecords > 0) {
    return "local_empty_cloud_has_data";
  }

  // Local untouched since last sync while another device moved cloud ahead
  if (lastSyncedHash && localHash && localHash === lastSyncedHash) {
    return "cloud_ahead";
  }

  return "diverged";
}

/**
 * Detects whether forcing local data to overwrite cloud would wipe or severely shrink
 * the user's cloud learning archive.
 */
export function evaluateOverwriteShrinkRisk(
  localSummary?: CloudBackupSummary | null,
  cloudSummary?: CloudBackupSummary | null
): OverwriteShrinkWarning {
  const localTotalCount = countSummaryRecords(localSummary);
  const cloudTotalCount = countSummaryRecords(cloudSummary);
  const lostTotalCount = Math.max(0, cloudTotalCount - localTotalCount);

  if (!cloudSummary || cloudTotalCount === 0) {
    return {
      isEmptyLocal: false,
      isSevereShrink: false,
      localTotalCount,
      cloudTotalCount,
      lostTotalCount: 0,
      reasons: [],
    };
  }

  const isEmptyLocal = localTotalCount === 0 && cloudTotalCount > 0;
  const reasons: string[] = [];

  const checkDrop = (
    label: string,
    localVal: number,
    cloudVal: number,
    unit: string,
    minCloudThreshold = 1
  ) => {
    if (cloudVal >= minCloudThreshold && localVal < cloudVal) {
      reasons.push(`${label}将从云端 ${cloudVal} ${unit}降至本机 ${localVal} ${unit}`);
    }
  };

  checkDrop(
    "精读已答题数",
    localSummary?.practiceAnsweredCount ?? 0,
    cloudSummary.practiceAnsweredCount ?? 0,
    "题",
    3
  );
  checkDrop(
    "全真模考成绩",
    localSummary?.examsCount ?? 0,
    cloudSummary.examsCount ?? 0,
    "份",
    1
  );
  checkDrop(
    "错题本记录",
    localSummary?.mistakesCount ?? 0,
    cloudSummary.mistakesCount ?? 0,
    "道",
    3
  );
  checkDrop(
    "生词本词汇",
    localSummary?.vocabCount ?? 0,
    cloudSummary.vocabCount ?? 0,
    "词",
    3
  );
  checkDrop(
    "题目收藏",
    localSummary?.favoritesCount ?? 0,
    cloudSummary.favoritesCount ?? 0,
    "题",
    3
  );
  checkDrop(
    "原文高亮笔记",
    localSummary?.highlightsCount ?? 0,
    cloudSummary.highlightsCount ?? 0,
    "条",
    3
  );

  const ratioDropped = cloudTotalCount >= 5 && localTotalCount < cloudTotalCount * 0.5;
  const lostExamResults =
    (cloudSummary.examsCount ?? 0) >= 1 &&
    (localSummary?.examsCount ?? 0) < (cloudSummary.examsCount ?? 0);

  const isSevereShrink = isEmptyLocal || ratioDropped || lostExamResults;

  return {
    isEmptyLocal,
    isSevereShrink,
    localTotalCount,
    cloudTotalCount,
    lostTotalCount,
    reasons,
  };
}

const DEFINITIVE_CLIENT_REJECTION_STATUSES = new Set([400, 401, 403, 404, 413, 422]);

/**
 * Returns true ONLY when Supabase Storage definitively rejected the upload with a 4xx
 * client error (meaning the object was NOT persisted). For timeouts, network drops, or 5xx,
 * returns false so the upload lease remains intact and expires into `uncommitted_drift`.
 */
export function isDefinitiveStorageRejection(err: unknown): boolean {
  if (!err || typeof err !== "object") return false;
  const record = err as { statusCode?: unknown; status?: unknown };
  const rawStatus = record.statusCode ?? record.status;
  const numericStatus =
    typeof rawStatus === "number"
      ? rawStatus
      : typeof rawStatus === "string"
        ? Number.parseInt(rawStatus, 10)
        : Number.NaN;
  return Number.isFinite(numericStatus) && DEFINITIVE_CLIENT_REJECTION_STATUSES.has(numericStatus);
}
