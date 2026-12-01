import { supabase } from "../supabase";
import type {
  CloudBackupDataV2,
  CloudBackupExamDraftV2,
  CloudBackupPracticeDraftV2,
  CloudBackupTombstonesV2,
  ExamResult,
  FavoriteItem,
  HighlightItem,
  LocalLearningState,
  ReconcileResult,
  TombstoneDomain,
} from "@/types/storage";
import {
  bumpLocalSyncEpoch,
  getLastLocalUserId,
  getLocalState,
  hasAnyTombstones,
  isLoginSyncInProgress,
  makeHighlightTombstoneKey,
  normalizeTombstones,
  saveLocalState,
} from "./local";
import { uploadBackupToCloud } from "./cloud";

const FORBIDDEN_MERGE_KEYS = new Set(["__proto__", "constructor", "prototype"]);
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const ALL_TOMBSTONE_DOMAINS: TombstoneDomain[] = [
  "mistakes",
  "vocabulary",
  "favorites",
  "examResults",
  "examDrafts",
  "practiceDrafts",
  "highlights",
];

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

function mergeTombstones(
  local?: CloudBackupTombstonesV2,
  cloud?: CloudBackupTombstonesV2
): CloudBackupTombstonesV2 {
  const combined: CloudBackupTombstonesV2 = {};
  for (const domain of ALL_TOMBSTONE_DOMAINS) {
    const lMap = local?.[domain];
    const cMap = cloud?.[domain];
    if (!lMap && !cMap) continue;
    const mergedMap: Record<string, string> = {};
    const keys = new Set([...Object.keys(cMap || {}), ...Object.keys(lMap || {})]);
    for (const k of keys) {
      if (!k || FORBIDDEN_MERGE_KEYS.has(k)) continue;
      const lIso = getOwn(lMap, k);
      const cIso = getOwn(cMap, k);
      const lTs = parseIsoMs(lIso);
      const cTs = parseIsoMs(cIso);
      if (lTs >= cTs && lIso) {
        mergedMap[k] = lIso;
      } else if (cIso) {
        mergedMap[k] = cIso;
      }
    }
    if (Object.keys(mergedMap).length > 0) {
      combined[domain] = mergedMap;
    }
  }
  return normalizeTombstones(combined);
}

/**
 * V2 纯客户端多端存档智能合并引擎
 * 按单条记录 / 单套试卷的 updatedAt 与墓碑时间保留最新进度，合集类按主键去重合并。
 */
export function mergeLearningBackupDataV2(
  local: CloudBackupDataV2,
  cloud: CloudBackupDataV2
): CloudBackupDataV2 {
  const mergedTombstones = mergeTombstones(local.tombstones, cloud.tombstones);

  const getTombstoneMs = (domain: TombstoneDomain, key: string): number =>
    parseIsoMs(getOwn(mergedTombstones[domain], key));

  const dropSupersededTombstone = (domain: TombstoneDomain, key: string): void => {
    const map = mergedTombstones[domain];
    if (map && hasOwn(map, key)) {
      delete map[key];
      if (Object.keys(map).length === 0) {
        delete mergedTombstones[domain];
      }
    }
  };

  // 1. examResults: per examId, keep newer submittedAt (tie-break higher score), respecting tombstones
  const mergedExamResults: Record<string, ExamResult> = {};
  const allResultIds = new Set([
    ...Object.keys(cloud.examResults || {}),
    ...Object.keys(local.examResults || {}),
  ]);
  for (const examId of allResultIds) {
    if (!examId || FORBIDDEN_MERGE_KEYS.has(examId)) continue;
    const lRes = getOwn(local.examResults, examId);
    const cRes = getOwn(cloud.examResults, examId);
    let winner: ExamResult | undefined;
    if (lRes && !cRes) {
      winner = lRes;
    } else if (cRes && !lRes) {
      winner = cRes;
    } else if (lRes && cRes) {
      const lTs = parseIsoMs(lRes.submittedAt);
      const cTs = parseIsoMs(cRes.submittedAt);
      winner = lTs > cTs || (lTs === cTs && lRes.score >= cRes.score) ? lRes : cRes;
    }
    if (!winner) continue;
    const tombMs = getTombstoneMs("examResults", examId);
    const winTs = parseIsoMs(winner.submittedAt);
    if (tombMs > 0 && tombMs >= winTs) {
      continue;
    }
    if (tombMs > 0 && winTs > tombMs) {
      dropSupersededTombstone("examResults", examId);
    }
    mergedExamResults[examId] = winner;
  }

  // 2. examDrafts: per examId, keep newer updatedAt (drop stale drafts superseded by examResults or tombstones)
  const mergedExamDrafts: Record<string, CloudBackupExamDraftV2> = {};
  const allExamDraftIds = new Set([
    ...Object.keys(cloud.examDrafts || {}),
    ...Object.keys(local.examDrafts || {}),
  ]);
  for (const examId of allExamDraftIds) {
    if (!examId || FORBIDDEN_MERGE_KEYS.has(examId)) continue;
    const tombMs = getTombstoneMs("examDrafts", examId);
    const rawL = getOwn(local.examDrafts, examId);
    const rawC = getOwn(cloud.examDrafts, examId);
    const lDraft = rawL && (tombMs === 0 || parseIsoMs(rawL.updatedAt) > tombMs) ? rawL : undefined;
    const cDraft = rawC && (tombMs === 0 || parseIsoMs(rawC.updatedAt) > tombMs) ? rawC : undefined;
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
    if (tombMs > 0 && parseIsoMs(winner.updatedAt) > tombMs) {
      dropSupersededTombstone("examDrafts", examId);
    }
    mergedExamDrafts[examId] = winner;
  }

  // 3. practiceDrafts: per examId, respect tombstones and union surviving answers
  const mergedPracticeDrafts: Record<string, CloudBackupPracticeDraftV2> = {};
  const allPracticeIds = new Set([
    ...Object.keys(cloud.practiceDrafts || {}),
    ...Object.keys(local.practiceDrafts || {}),
  ]);
  for (const examId of allPracticeIds) {
    if (!examId || FORBIDDEN_MERGE_KEYS.has(examId)) continue;
    const tombMs = getTombstoneMs("practiceDrafts", examId);
    const rawL = getOwn(local.practiceDrafts, examId);
    const rawC = getOwn(cloud.practiceDrafts, examId);
    const lDraft = rawL && (tombMs === 0 || parseIsoMs(rawL.updatedAt) > tombMs) ? rawL : undefined;
    const cDraft = rawC && (tombMs === 0 || parseIsoMs(rawC.updatedAt) > tombMs) ? rawC : undefined;

    if (lDraft && !cDraft) {
      if (tombMs > 0) dropSupersededTombstone("practiceDrafts", examId);
      mergedPracticeDrafts[examId] = lDraft;
    } else if (cDraft && !lDraft) {
      if (tombMs > 0) dropSupersededTombstone("practiceDrafts", examId);
      mergedPracticeDrafts[examId] = cDraft;
    } else if (lDraft && cDraft) {
      if (tombMs > 0) dropSupersededTombstone("practiceDrafts", examId);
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

      if (expanded) {
        // Disjoint answers combined across devices: mark stats dirty so exam/practice load recomputes accurately
        merged.statsDirty = true;
      } else {
        if (typeof newer.score === "number") merged.score = newer.score;
        else if (typeof older.score === "number") merged.score = older.score;
        if (typeof newer.correctCount === "number") merged.correctCount = newer.correctCount;
        else if (typeof older.correctCount === "number") merged.correctCount = older.correctCount;
        if (newer.statsDirty) merged.statsDirty = true;
      }
      mergedPracticeDrafts[examId] = merged;
    }
  }

  // 4. mistakes: deduplicate by questionId, use updatedAt || lastWrongAt for mastery state, respect tombstones
  const mistakeMap = new Map<string, CloudBackupDataV2["mistakes"][number]>();
  for (const m of [...(cloud.mistakes || []), ...(local.mistakes || [])]) {
    if (!m?.questionId) continue;
    const curEffTs = Math.max(parseIsoMs(m.updatedAt), parseIsoMs(m.lastWrongAt));
    const tombMs = getTombstoneMs("mistakes", m.questionId);
    if (tombMs > 0 && tombMs >= curEffTs) continue;
    if (tombMs > 0 && curEffTs > tombMs) {
      dropSupersededTombstone("mistakes", m.questionId);
    }

    const prev = mistakeMap.get(m.questionId);
    if (!prev) {
      mistakeMap.set(m.questionId, { ...m });
      continue;
    }
    const prevEffTs = Math.max(parseIsoMs(prev.updatedAt), parseIsoMs(prev.lastWrongAt));
    const prevWrongTs = parseIsoMs(prev.lastWrongAt);
    const curWrongTs = parseIsoMs(m.lastWrongAt);
    const newer = curEffTs > prevEffTs ? m : prev;
    const older = curEffTs > prevEffTs ? prev : m;
    const latestWrong = curWrongTs >= prevWrongTs ? m : prev;
    const latestUpdatedAt =
      curEffTs > prevEffTs
        ? m.updatedAt || m.lastWrongAt || prev.updatedAt
        : prev.updatedAt || prev.lastWrongAt || m.updatedAt;
    mistakeMap.set(m.questionId, {
      questionId: m.questionId,
      examId: newer.examId || older.examId || "",
      categoryId: newer.categoryId || older.categoryId || "",
      wrongAnswer: latestWrong.wrongAnswer || older.wrongAnswer || "未作答",
      wrongCount: Math.max(prev.wrongCount || 1, m.wrongCount || 1),
      isMastered:
        curEffTs === prevEffTs
          ? Boolean(prev.isMastered || m.isMastered)
          : Boolean(newer.isMastered),
      lastWrongAt: latestWrong.lastWrongAt || older.lastWrongAt || "",
      ...(latestUpdatedAt ? { updatedAt: latestUpdatedAt } : {}),
    });
  }
  const mergedMistakes = Array.from(mistakeMap.values()).sort((a, b) =>
    a.questionId.localeCompare(b.questionId)
  );

  // 5. vocabulary: deduplicate by lowercase word, respect tombstones & mastery resets
  const vocabMap = new Map<string, CloudBackupDataV2["vocabulary"][number]>();
  for (const v of [...(cloud.vocabulary || []), ...(local.vocabulary || [])]) {
    const word = (v?.word || "").trim().toLowerCase();
    if (!word) continue;
    const curEffTs = Math.max(parseIsoMs(v.lastReviewedAt), parseIsoMs(v.addedAt));
    const tombMs = getTombstoneMs("vocabulary", word);
    if (tombMs > 0 && tombMs >= curEffTs) continue;
    if (tombMs > 0 && curEffTs > tombMs) {
      dropSupersededTombstone("vocabulary", word);
    }

    const prev = vocabMap.get(word);
    if (!prev) {
      vocabMap.set(word, { ...v, word });
      continue;
    }
    const prevReviewTs = parseIsoMs(prev.lastReviewedAt || prev.addedAt);
    const curReviewTs = parseIsoMs(v.lastReviewedAt || v.addedAt);
    const newer = curReviewTs > prevReviewTs ? v : prev;
    const older = curReviewTs > prevReviewTs ? prev : v;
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

  // 6. favorites: deduplicate by questionId, keep newer updatedAt || addedAt (allows explicit note clear), respect tombstones
  const favMap = new Map<string, CloudBackupDataV2["favorites"][number]>();
  for (const f of [...(cloud.favorites || []), ...(local.favorites || [])]) {
    if (!f?.questionId) continue;
    const curEffTs = Math.max(parseIsoMs(f.updatedAt), parseIsoMs(f.addedAt));
    const tombMs = getTombstoneMs("favorites", f.questionId);
    if (tombMs > 0 && tombMs >= curEffTs) continue;
    if (tombMs > 0 && curEffTs > tombMs) {
      dropSupersededTombstone("favorites", f.questionId);
    }

    const prev = favMap.get(f.questionId);
    if (!prev) {
      favMap.set(f.questionId, { ...f });
      continue;
    }
    const prevEffTs = Math.max(parseIsoMs(prev.updatedAt), parseIsoMs(prev.addedAt));
    const strictlyNewer = curEffTs !== prevEffTs;
    const newer = curEffTs >= prevEffTs ? f : prev;
    const older = curEffTs >= prevEffTs ? prev : f;
    const resolvedNote = strictlyNewer
      ? newer.note || ""
      : (newer.note || "").trim()
        ? newer.note
        : older.note || "";
    const resolvedUpdatedAt = newer.updatedAt || older.updatedAt;
    favMap.set(f.questionId, {
      questionId: f.questionId,
      examId: newer.examId || older.examId || "",
      note: resolvedNote,
      addedAt: newer.addedAt || older.addedAt || "",
      ...(resolvedUpdatedAt ? { updatedAt: resolvedUpdatedAt } : {}),
    });
  }
  const mergedFavorites = Array.from(favMap.values()).sort((a, b) =>
    a.questionId.localeCompare(b.questionId)
  );

  // 7. highlights: per passageId, deduplicate by lowercased text keeping latest createdAt, respect tombstones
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
      const tKey = makeHighlightTombstoneKey(passageId, key);
      const tombMs = getTombstoneMs("highlights", tKey);
      const createdAt = h.createdAt || 0;
      if (tombMs > 0 && tombMs >= createdAt) continue;
      if (tombMs > 0 && createdAt > tombMs) {
        dropSupersededTombstone("highlights", tKey);
      }

      const prev = byText.get(key);
      if (!prev || createdAt >= (prev.createdAt || 0)) {
        byText.set(key, {
          id: h.id,
          text: h.text.trim(),
          color: h.color === "green" ? "green" : "yellow",
          createdAt,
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

  const finalTombstones = normalizeTombstones(mergedTombstones);

  return {
    practiceDrafts: mergedPracticeDrafts,
    examDrafts: mergedExamDrafts,
    examResults: mergedExamResults,
    mistakes: mergedMistakes,
    vocabulary: mergedVocabulary,
    favorites: mergedFavorites,
    highlights: mergedHighlights,
    ...(hasAnyTombstones(finalTombstones) ? { tombstones: finalTombstones } : {}),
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
