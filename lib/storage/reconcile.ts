import { supabase } from "../supabase";
import type {
  CloudBackupDataV2,
  CloudBackupExamDraftV2,
  CloudBackupPracticeDraftV2,
  ExamResult,
  FavoriteItem,
  HighlightItem,
  LocalLearningState,
  ReconcileResult,
} from "@/types/storage";
import { getLocalState, saveLocalState } from "./local";
import { uploadBackupToCloud } from "./cloud";

const FORBIDDEN_MERGE_KEYS = new Set(["__proto__", "constructor", "prototype"]);
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function hasOwn<T>(obj: Record<string, T> | undefined | null, key: string): boolean {
  return Boolean(obj) && Object.prototype.hasOwnProperty.call(obj, key);
}

function getOwn<T>(obj: Record<string, T> | undefined | null, key: string): T | undefined {
  return hasOwn(obj, key) ? obj![key] : undefined;
}

function parseIsoMs(iso?: string): number {
  if (!iso) return 0;
  const ts = Date.parse(iso);
  return Number.isFinite(ts) ? ts : 0;
}

/**
 * V2 纯客户端多端存档智能合并引擎
 * 按单条记录 / 单套试卷的 updatedAt 保留最新进度，合集类按主键去重合并。
 */
export function mergeLearningBackupDataV2(
  local: CloudBackupDataV2,
  cloud: CloudBackupDataV2
): CloudBackupDataV2 {
  // 1. examResults: per examId, keep newer submittedAt (tie-break higher score)
  const mergedExamResults: Record<string, ExamResult> = {};
  const allResultIds = new Set([
    ...Object.keys(cloud.examResults || {}),
    ...Object.keys(local.examResults || {}),
  ]);
  for (const examId of allResultIds) {
    if (!examId || FORBIDDEN_MERGE_KEYS.has(examId)) continue;
    const lRes = getOwn(local.examResults, examId);
    const cRes = getOwn(cloud.examResults, examId);
    if (lRes && !cRes) {
      mergedExamResults[examId] = lRes;
    } else if (cRes && !lRes) {
      mergedExamResults[examId] = cRes;
    } else if (lRes && cRes) {
      const lTs = parseIsoMs(lRes.submittedAt);
      const cTs = parseIsoMs(cRes.submittedAt);
      if (lTs > cTs || (lTs === cTs && lRes.score >= cRes.score)) {
        mergedExamResults[examId] = lRes;
      } else {
        mergedExamResults[examId] = cRes;
      }
    }
  }

  // 2. examDrafts: per examId, keep newer updatedAt (drop stale drafts superseded by examResults)
  const mergedExamDrafts: Record<string, CloudBackupExamDraftV2> = {};
  const allExamDraftIds = new Set([
    ...Object.keys(cloud.examDrafts || {}),
    ...Object.keys(local.examDrafts || {}),
  ]);
  for (const examId of allExamDraftIds) {
    if (!examId || FORBIDDEN_MERGE_KEYS.has(examId)) continue;
    const lDraft = getOwn(local.examDrafts, examId);
    const cDraft = getOwn(cloud.examDrafts, examId);
    let winner: CloudBackupExamDraftV2 | undefined;
    if (lDraft && !cDraft) {
      winner = lDraft;
    } else if (cDraft && !lDraft) {
      winner = cDraft;
    } else if (lDraft && cDraft) {
      const lTs = parseIsoMs(lDraft.updatedAt);
      const cTs = parseIsoMs(cDraft.updatedAt);
      if (
        lTs > cTs ||
        (lTs === cTs && Object.keys(lDraft.answers || {}).length >= Object.keys(cDraft.answers || {}).length)
      ) {
        winner = lDraft;
      } else {
        winner = cDraft;
      }
    }
    if (!winner) continue;
    const submittedResult = getOwn(mergedExamResults, examId);
    if (submittedResult && parseIsoMs(submittedResult.submittedAt) > parseIsoMs(winner.updatedAt)) {
      continue;
    }
    mergedExamDrafts[examId] = winner;
  }

  // 3. practiceDrafts: per examId, union answers (newer updatedAt wins overlapping questionId)
  const mergedPracticeDrafts: Record<string, CloudBackupPracticeDraftV2> = {};
  const allPracticeIds = new Set([
    ...Object.keys(cloud.practiceDrafts || {}),
    ...Object.keys(local.practiceDrafts || {}),
  ]);
  for (const examId of allPracticeIds) {
    if (!examId || FORBIDDEN_MERGE_KEYS.has(examId)) continue;
    const lDraft = getOwn(local.practiceDrafts, examId);
    const cDraft = getOwn(cloud.practiceDrafts, examId);
    if (lDraft && !cDraft) {
      mergedPracticeDrafts[examId] = lDraft;
    } else if (cDraft && !lDraft) {
      mergedPracticeDrafts[examId] = cDraft;
    } else if (lDraft && cDraft) {
      const lTs = parseIsoMs(lDraft.updatedAt);
      const cTs = parseIsoMs(cDraft.updatedAt);
      const newer = lTs >= cTs ? lDraft : cDraft;
      const older = lTs >= cTs ? cDraft : lDraft;
      const mergedAnswers: Record<string, string> = {
        ...(older.answers || {}),
        ...(newer.answers || {}),
      };
      const answeredCount = Object.keys(mergedAnswers).length;
      const newerAnsCount = Object.keys(newer.answers || {}).length;
      const expanded = answeredCount > newerAnsCount;
      const merged: CloudBackupPracticeDraftV2 = {
        examId,
        answers: mergedAnswers,
        currentIndex: newer.currentIndex,
        updatedAt: newer.updatedAt || older.updatedAt,
        answeredCount,
      };
      const totalQuestions = newer.totalQuestions ?? older.totalQuestions;
      if (typeof totalQuestions === "number") merged.totalQuestions = totalQuestions;
      const score = expanded
        ? Math.max(lDraft.score ?? 0, cDraft.score ?? 0)
        : (newer.score ?? older.score);
      if (typeof score === "number") merged.score = score;
      const correctCount = expanded
        ? Math.max(lDraft.correctCount ?? 0, cDraft.correctCount ?? 0)
        : (newer.correctCount ?? older.correctCount);
      if (typeof correctCount === "number") merged.correctCount = correctCount;
      mergedPracticeDrafts[examId] = merged;
    }
  }

  // 4. mistakes: deduplicate by questionId, keep max wrongCount and newer lastWrongAt
  const mistakeMap = new Map<string, CloudBackupDataV2["mistakes"][number]>();
  for (const m of [...(cloud.mistakes || []), ...(local.mistakes || [])]) {
    if (!m?.questionId) continue;
    const prev = mistakeMap.get(m.questionId);
    if (!prev) {
      mistakeMap.set(m.questionId, { ...m });
      continue;
    }
    const prevTs = parseIsoMs(prev.lastWrongAt);
    const curTs = parseIsoMs(m.lastWrongAt);
    const newer = curTs > prevTs ? m : prev;
    const older = curTs > prevTs ? prev : m;
    mistakeMap.set(m.questionId, {
      questionId: m.questionId,
      examId: newer.examId || older.examId || "",
      categoryId: newer.categoryId || older.categoryId || "",
      wrongAnswer: newer.wrongAnswer || older.wrongAnswer || "未作答",
      wrongCount: Math.max(prev.wrongCount || 1, m.wrongCount || 1),
      isMastered: curTs === prevTs ? Boolean(prev.isMastered || m.isMastered) : Boolean(newer.isMastered),
      lastWrongAt: newer.lastWrongAt || older.lastWrongAt || "",
    });
  }
  const mergedMistakes = Array.from(mistakeMap.values()).sort((a, b) =>
    a.questionId.localeCompare(b.questionId)
  );

  // 5. vocabulary: deduplicate by lowercase word
  const vocabMap = new Map<string, CloudBackupDataV2["vocabulary"][number]>();
  for (const v of [...(cloud.vocabulary || []), ...(local.vocabulary || [])]) {
    const word = (v?.word || "").trim().toLowerCase();
    if (!word) continue;
    const prev = vocabMap.get(word);
    if (!prev) {
      vocabMap.set(word, { ...v, word });
      continue;
    }
    const prevReviewTs = parseIsoMs(prev.lastReviewedAt || prev.addedAt);
    const curReviewTs = parseIsoMs(v.lastReviewedAt || v.addedAt);
    const newer = curReviewTs >= prevReviewTs ? v : prev;
    const older = curReviewTs >= prevReviewTs ? prev : v;
    const prevAddedTs = parseIsoMs(prev.addedAt);
    const curAddedTs = parseIsoMs(v.addedAt);
    const earliestAddedAt =
      prevAddedTs && curAddedTs
        ? prevAddedTs <= curAddedTs
          ? prev.addedAt
          : v.addedAt
        : prev.addedAt || v.addedAt || "";
    vocabMap.set(word, {
      word,
      phonetic: newer.phonetic || older.phonetic || "",
      translation:
        (newer.translation || "").length >= (older.translation || "").length
          ? newer.translation || ""
          : older.translation || "",
      context: newer.context || older.context || "",
      addedAt: earliestAddedAt,
      mastered:
        curReviewTs === prevReviewTs
          ? Boolean(prev.mastered || v.mastered)
          : Boolean(newer.mastered),
      reviewCount: Math.max(prev.reviewCount || 0, v.reviewCount || 0),
      lastReviewedAt: newer.lastReviewedAt || older.lastReviewedAt || "",
    });
  }
  const mergedVocabulary = Array.from(vocabMap.values()).sort((a, b) =>
    a.word.localeCompare(b.word)
  );

  // 6. favorites: deduplicate by questionId, keep newer addedAt and non-empty note
  const favMap = new Map<string, CloudBackupDataV2["favorites"][number]>();
  for (const f of [...(cloud.favorites || []), ...(local.favorites || [])]) {
    if (!f?.questionId) continue;
    const prev = favMap.get(f.questionId);
    if (!prev) {
      favMap.set(f.questionId, { ...f });
      continue;
    }
    const prevTs = parseIsoMs(prev.addedAt);
    const curTs = parseIsoMs(f.addedAt);
    const newer = curTs >= prevTs ? f : prev;
    const older = curTs >= prevTs ? prev : f;
    favMap.set(f.questionId, {
      questionId: f.questionId,
      examId: newer.examId || older.examId || "",
      note: (newer.note || "").trim() ? newer.note : older.note || "",
      addedAt: newer.addedAt || older.addedAt || "",
    });
  }
  const mergedFavorites = Array.from(favMap.values()).sort((a, b) =>
    a.questionId.localeCompare(b.questionId)
  );

  // 7. highlights: per passageId, deduplicate by lowercased text keeping latest createdAt
  const mergedHighlights: Record<string, HighlightItem[]> = {};
  const allPassageIds = new Set([
    ...Object.keys(cloud.highlights || {}),
    ...Object.keys(local.highlights || {}),
  ]);
  for (const passageId of allPassageIds) {
    if (!passageId || FORBIDDEN_MERGE_KEYS.has(passageId)) continue;
    const byText = new Map<string, HighlightItem>();
    const cloudList = getOwn(cloud.highlights, passageId) || [];
    const localList = getOwn(local.highlights, passageId) || [];
    for (const h of [...cloudList, ...localList]) {
      if (!h || typeof h.text !== "string" || !h.text.trim()) continue;
      const key = h.text.trim().toLowerCase();
      const prev = byText.get(key);
      if (!prev || (h.createdAt || 0) >= (prev.createdAt || 0)) {
        byText.set(key, {
          id: h.id,
          text: h.text.trim(),
          color: h.color === "green" ? "green" : "yellow",
          createdAt: h.createdAt || 0,
        });
      }
    }
    const items = Array.from(byText.values()).sort((a, b) =>
      a.text.toLowerCase().localeCompare(b.text.toLowerCase())
    );
    if (items.length > 0) {
      mergedHighlights[passageId] = items;
    }
  }

  return {
    practiceDrafts: mergedPracticeDrafts,
    examDrafts: mergedExamDrafts,
    examResults: mergedExamResults,
    mistakes: mergedMistakes,
    vocabulary: mergedVocabulary,
    favorites: mergedFavorites,
    highlights: mergedHighlights,
  };
}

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

    // Re-read fresh local state after network calls so concurrent edits during reconcile are preserved
    const workingState = targetState ? state : getLocalState();
    const checkedQIds = new Set([...allQIds, ...Array.from(invalidQIds)]);
    const checkedExamIds = new Set([...allExamIds, ...Array.from(invalidExamIds)]);

    // 5. Reconcile mistakes (only prune IDs that were actually checked)
    if (workingState.mistakes && workingState.mistakes.length > 0) {
      const originalCount = workingState.mistakes.length;
      workingState.mistakes = workingState.mistakes.filter(
        (m) => !checkedQIds.has(m.questionId) || validQuestionsMap.has(m.questionId)
      );
      const pruned = originalCount - workingState.mistakes.length;
      if (pruned > 0) {
        deletedQuestionsCount += pruned;
        hasChanges = true;
      }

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
            fixedAnswersCount += 1;
            hasChanges = true;
          }
        }
      });
    }

    // 6. Reconcile favorites
    if (workingState.favorites && workingState.favorites.length > 0) {
      const originalFavCount = workingState.favorites.length;
      workingState.favorites = workingState.favorites.filter(
        (f) => !checkedQIds.has(f.questionId) || validQuestionsMap.has(f.questionId)
      );
      const prunedFav = originalFavCount - workingState.favorites.length;
      if (prunedFav > 0) {
        deletedQuestionsCount += prunedFav;
        hasChanges = true;
      }
    }

    // 7. Reconcile exam drafts (remove drafts of deleted or unapproved exams)
    if (workingState.examDrafts) {
      const drafts = workingState.examDrafts;
      Object.keys(drafts).forEach((examId) => {
        if (checkedExamIds.has(examId) && !validExamsMap.has(examId)) {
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
          delete results[examId];
          deletedExamsCount += 1;
          hasChanges = true;
        }
      });
    }

    // 8b. Reconcile favorites (strip legacy bulky fields to free LocalStorage quota)
    if (Array.isArray(workingState.favorites)) {
      workingState.favorites = workingState.favorites.map((f: FavoriteItem) => {
        if (f && (f.stem || f.options || f.explanation || f.correctAnswer)) {
          hasChanges = true;
          return {
            questionId: f.questionId,
            examId: f.examId || "",
            note: f.note || "",
            addedAt: f.addedAt || new Date().toISOString(),
          };
        }
        return f;
      });
    }

    // 9. If modified, persist to local storage and throttle silent cloud writeback (max once per hour)
    if (hasChanges) {
      saveLocalState(workingState);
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
