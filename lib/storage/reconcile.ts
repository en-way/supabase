import { supabase } from "../supabase";
import type {
  FavoriteItem,
  LocalLearningState,
  ReconcileResult,
} from "@/types/storage";
import {
  bumpLocalSyncEpoch,
  getLastLocalUserId,
  getLocalState,
  isLoginSyncInProgress,
  normalizeTombstones,
  saveLocalState,
} from "./local";
import { nextMonotonicIso } from "./shared";
import { uploadBackupToCloud } from "./cloud";
export { mergeLearningBackupDataV2, mergeTombstones } from "./merge";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// ------------------- Reconciliation Engine (存档智能校对与更正自愈) -------------------

export async function reconcileLearningState(
  targetState?: LocalLearningState
): Promise<ReconcileResult> {
  const state = targetState || getLocalState();
  let hasChanges = false;
  let deletedQuestionsCount = 0;
  let fixedAnswersCount = 0;
  let deletedExamsCount = 0;

  try {
    // 🛡️ Gate 1: Session Guard. If unauthenticated, Supabase RLS forbids SELECT on questions/exams for anon.
    // Must NOT query Supabase to prevent empty arrays from clearing local data.
    const { data: { session } } = await supabase.auth.getSession();
    if (!session?.user) {
      return {
        completed: false,
        hasChanges: false,
        deletedQuestionsCount: 0,
        fixedAnswersCount: 0,
        deletedExamsCount: 0,
        summaryText: "未登录状态，已安全保留本地学习记录",
      };
    }
    const expectedUserId = session.user.id;
    const initialLocalUid = getLastLocalUserId();
    if (initialLocalUid && initialLocalUid !== expectedUserId) {
      return {
        completed: false,
        hasChanges: false,
        deletedQuestionsCount: 0,
        fixedAnswersCount: 0,
        deletedExamsCount: 0,
        summaryText: "账号切换中，已安全跳过校对",
      };
    }

    // 1. Collect all Question IDs (separate valid UUIDs from malformed IDs so Postgres 22P02 never trips safety fuse)
    const mistakeQIds = (state.mistakes || []).map((m) => m.questionId);
    const favQIds = (state.favorites || []).map((f) => f.questionId);
    const rawAllQIds = Array.from(new Set([...mistakeQIds, ...favQIds]));
    const allQIds = rawAllQIds.filter((id) => UUID_RE.test(id));
    const invalidQIds = new Set(rawAllQIds.filter((id) => !UUID_RE.test(id)));

    // 2. Collect all Exam IDs (separate valid UUIDs from malformed IDs)
    const draftExamIds = Object.keys(state.examDrafts || {});
    const practiceExamIds = Object.keys(state.practiceDrafts || {});
    const resultExamIds = Object.keys(state.examResults || {});
    const mistakeExamIds = (state.mistakes || []).map((m) => m.examId).filter(Boolean) as string[];
    const favoriteExamIds = (state.favorites || []).map((f) => f.examId).filter(Boolean) as string[];
    const rawAllExamIds = Array.from(
      new Set([...draftExamIds, ...practiceExamIds, ...resultExamIds, ...mistakeExamIds, ...favoriteExamIds])
    );
    const allExamIds = rawAllExamIds.filter((id) => UUID_RE.test(id));
    const invalidExamIds = new Set(rawAllExamIds.filter((id) => !UUID_RE.test(id)));

    // 3. Batch query valid questions in chunks of 50 to prevent HTTP 414 URI Too Long
    const validQuestionsMap = new Map<string, { id: string; correct_answer: string; exam_id: string; category_id: string }>();
    const CHUNK_SIZE = 50;
    if (allQIds.length > 0) {
      for (let i = 0; i < allQIds.length; i += CHUNK_SIZE) {
        const chunk = allQIds.slice(i, i + CHUNK_SIZE);
        const { data: qRows, error: qErr } = await supabase
          .from("questions")
          .select("id, correct_answer, exam_id, category_id")
          .in("id", chunk);

        // 🛡️ Critical Safety Fuse: If network or Supabase fails, abort reconcile to prevent wiping user data!
        if (qErr) {
          console.warn("[Reconcile] Supabase questions query failed, safely aborting to prevent false data wipe:", qErr);
          return {
            completed: false,
            hasChanges: false,
            deletedQuestionsCount: 0,
            fixedAnswersCount: 0,
            deletedExamsCount: 0,
            summaryText: "云端题目校验查询失败，已安全保留本地学习记录",
          };
        }

        if (qRows) {
          (qRows as Array<{ id: string; correct_answer: string; exam_id: string; category_id: string }>).forEach((q) => {
            validQuestionsMap.set(q.id, q);
          });
        }
      }
    }

    // 🛡️ Gate 2: Zero-Wipe Safety Fuse. If questions were requested, but Supabase returned 0 rows,
    // this indicates an RLS failure, network disconnect, or maintenance — NOT that all questions were deleted.
    if (allQIds.length > 0 && validQuestionsMap.size === 0) {
      console.warn("[Reconcile] Supabase returned 0 matching questions for non-empty ID list. Safety fuse triggered: aborting reconciliation to prevent catastrophic data wipe.");
      return {
        completed: false,
        hasChanges: false,
        deletedQuestionsCount: 0,
        fixedAnswersCount: 0,
        deletedExamsCount: 0,
        summaryText: "云端校验响应异常，已触发安全熔断保护本地数据",
      };
    }

    // 4. Batch query valid approved (or pending_delete) exams in chunks of 50
    const validExamsMap = new Map<string, boolean>();
    if (allExamIds.length > 0) {
      for (let i = 0; i < allExamIds.length; i += CHUNK_SIZE) {
        const chunk = allExamIds.slice(i, i + CHUNK_SIZE);
        const { data: eRows, error: eErr } = await supabase
          .from("exams")
          .select("id, is_published, approval_status")
          .in("id", chunk);

        // 🛡️ Critical Safety Fuse: If network or Supabase fails, abort reconcile immediately!
        if (eErr) {
          console.warn("[Reconcile] Supabase exams query failed, safely aborting to prevent false data wipe:", eErr);
          return {
            completed: false,
            hasChanges: false,
            deletedQuestionsCount: 0,
            fixedAnswersCount: 0,
            deletedExamsCount: 0,
            summaryText: "云端考卷状态查询失败，已安全保留本地进度",
          };
        }

        if (eRows) {
          (eRows as Array<{ id: string; is_published: boolean; approval_status: string }>).forEach((e) => {
            if (
              e.is_published === true &&
              (e.approval_status === "approved" || e.approval_status === "pending_delete")
            ) {
              validExamsMap.set(e.id, true);
            }
          });
        }
      }
    }

    // 🛡️ Gate 3: Exam Zero-Wipe Safety Fuse. If exams were requested, but 0 valid approved exams returned,
    // abort to avoid wiping student drafts and exam results.
    if (allExamIds.length > 0 && validExamsMap.size === 0) {
      console.warn("[Reconcile] Supabase returned 0 valid exams for non-empty exam list. Safety fuse triggered: aborting reconciliation.");
      return {
        completed: false,
        hasChanges: false,
        deletedQuestionsCount: 0,
        fixedAnswersCount: 0,
        deletedExamsCount: 0,
        summaryText: "云端考卷状态校验异常，已安全保留本地进度",
      };
    }

    // Re-verify active session ownership after network awaits to prevent cross-account localStorage clobber (P0-2)
    const { data: { session: postSession } } = await supabase.auth.getSession();
    const postLocalUid = getLastLocalUserId();
    if (
      !postSession?.user ||
      postSession.user.id !== expectedUserId ||
      (postLocalUid && postLocalUid !== expectedUserId)
    ) {
      return {
        completed: false,
        hasChanges: false,
        deletedQuestionsCount: 0,
        fixedAnswersCount: 0,
        deletedExamsCount: 0,
        summaryText: "校对期间检测到账号状态变更，已安全中止落盘",
      };
    }

    // Re-read fresh local state after network calls so concurrent edits during reconcile are preserved
    const workingState = targetState ? state : getLocalState();
    const checkedQIds = new Set([...allQIds, ...Array.from(invalidQIds)]);
    const checkedExamIds = new Set([...allExamIds, ...Array.from(invalidExamIds)]);

    const recordReconcileTombstone = (
      domain: "mistakes" | "favorites" | "examDrafts" | "practiceDrafts" | "examResults",
      key: string,
      prevTs?: string
    ) => {
      if (!key) return;
      if (!workingState.tombstones || typeof workingState.tombstones !== "object") {
        workingState.tombstones = {};
      }
      const map = workingState.tombstones[domain] || {};
      map[key.slice(0, 400)] = nextMonotonicIso(map[key.slice(0, 400)], prevTs);
      workingState.tombstones[domain] = map;
    };
    let tombstonesDirty = false;

    // 5. Reconcile mistakes (only prune IDs that were actually checked)
    if (workingState.mistakes && workingState.mistakes.length > 0) {
      const keptMistakes = [];
      for (const m of workingState.mistakes) {
        if (!checkedQIds.has(m.questionId) || validQuestionsMap.has(m.questionId)) {
          keptMistakes.push(m);
        } else {
          recordReconcileTombstone("mistakes", m.questionId, m.updatedAt || m.lastWrongAt);
          tombstonesDirty = true;
          deletedQuestionsCount += 1;
          hasChanges = true;
        }
      }
      workingState.mistakes = keptMistakes;

      // Check if admin corrected answers
      workingState.mistakes.forEach((m) => {
        const q = validQuestionsMap.get(m.questionId);
        if (q) {
          if (q.category_id && m.categoryId !== q.category_id) {
            m.categoryId = q.category_id;
            hasChanges = true;
          }
          if (q.exam_id && m.examId !== q.exam_id) {
            m.examId = q.exam_id;
            hasChanges = true;
          }
          if (m.wrongAnswer && m.wrongAnswer === q.correct_answer && !m.isMastered) {
            m.isMastered = true;
            m.updatedAt = nextMonotonicIso(m.updatedAt, m.lastWrongAt);
            fixedAnswersCount += 1;
            hasChanges = true;
          }
        }
      });
    }

    // 6. Reconcile favorites
    if (workingState.favorites && workingState.favorites.length > 0) {
      const keptFavs = [];
      for (const f of workingState.favorites) {
        if (!checkedQIds.has(f.questionId) || validQuestionsMap.has(f.questionId)) {
          keptFavs.push(f);
        } else {
          recordReconcileTombstone("favorites", f.questionId, f.updatedAt || f.addedAt);
          tombstonesDirty = true;
          deletedQuestionsCount += 1;
          hasChanges = true;
        }
      }
      workingState.favorites = keptFavs;
    }

    // 7. Reconcile exam drafts (remove drafts of deleted or unapproved exams)
    if (workingState.examDrafts) {
      const drafts = workingState.examDrafts;
      Object.keys(drafts).forEach((examId) => {
        if (checkedExamIds.has(examId) && !validExamsMap.has(examId)) {
          recordReconcileTombstone("examDrafts", examId, drafts[examId]?.lastUpdated);
          tombstonesDirty = true;
          delete drafts[examId];
          deletedExamsCount += 1;
          hasChanges = true;
        }
      });
    }

    // 7b. Reconcile practice drafts (remove practice drafts of deleted or unapproved exams)
    if (workingState.practiceDrafts) {
      const pDrafts = workingState.practiceDrafts;
      Object.keys(pDrafts).forEach((examId) => {
        if (checkedExamIds.has(examId) && !validExamsMap.has(examId)) {
          recordReconcileTombstone("practiceDrafts", examId, pDrafts[examId]?.lastUpdated);
          tombstonesDirty = true;
          delete pDrafts[examId];
          deletedExamsCount += 1;
          hasChanges = true;
        }
      });
    }

    // 8. Reconcile exam results
    if (workingState.examResults) {
      const results = workingState.examResults;
      Object.keys(results).forEach((examId) => {
        if (checkedExamIds.has(examId) && !validExamsMap.has(examId)) {
          recordReconcileTombstone("examResults", examId, results[examId]?.submittedAt);
          tombstonesDirty = true;
          delete results[examId];
          deletedExamsCount += 1;
          hasChanges = true;
        }
      });
    }

    if (tombstonesDirty && workingState.tombstones) {
      workingState.tombstones = normalizeTombstones(workingState.tombstones);
    }

    // 8b. Reconcile favorites (strip legacy bulky fields to free LocalStorage quota while preserving updatedAt)
    if (Array.isArray(workingState.favorites)) {
      workingState.favorites = workingState.favorites.map((f: FavoriteItem) => {
        if (f && (f.stem || f.options || f.explanation || f.correctAnswer)) {
          hasChanges = true;
          return {
            questionId: f.questionId,
            examId: f.examId || "",
            note: f.note || "",
            addedAt: f.addedAt || new Date().toISOString(),
            ...(f.updatedAt ? { updatedAt: f.updatedAt } : {}),
          };
        }
        return f;
      });
    }

    // 9. If modified, persist to local storage and throttle silent cloud writeback (max once per hour)
    if (hasChanges) {
      saveLocalState(workingState);
      bumpLocalSyncEpoch(false);
      if (!isLoginSyncInProgress()) {
        try {
          const now = Date.now();
          let lastSilentTs = 0;
          if (typeof window !== "undefined") {
            lastSilentTs = Number(sessionStorage.getItem("enway_last_silent_backup") || "0");
          }
          // At most once every 60 minutes per session to strictly preserve Supabase storage and DB quotas
          if (now - lastSilentTs > 60 * 60 * 1000) {
            const uploadRes = await uploadBackupToCloud({ onConflict: "merge" });
            if (uploadRes.success && typeof window !== "undefined") {
              sessionStorage.setItem("enway_last_silent_backup", String(now));
            }
          }
        } catch (err) {
          console.warn("Silent cloud writeback failed during reconcile:", err);
        }
      }
    }
  } catch (err) {
    console.error("Reconciliation error:", err);
    return {
      completed: false,
      hasChanges: false,
      deletedQuestionsCount: 0,
      fixedAnswersCount: 0,
      deletedExamsCount: 0,
      summaryText: "校对过程出现异常，已安全保留本地学习记录",
    };
  }

  const parts: string[] = [];
  if (deletedQuestionsCount > 0) parts.push(`清理了 ${deletedQuestionsCount} 道已下线题目`);
  if (fixedAnswersCount > 0) parts.push(`更正了 ${fixedAnswersCount} 道已修正答案错题`);
  if (deletedExamsCount > 0) parts.push(`清除了 ${deletedExamsCount} 份已下线试卷`);
  const summaryText = parts.length > 0 ? `已为您自动校对并更新存档：${parts.join("，")}` : "";

  return {
    completed: true,
    hasChanges,
    deletedQuestionsCount,
    fixedAnswersCount,
    deletedExamsCount,
    summaryText,
  };
}
