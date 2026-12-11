import type {
  CloudBackupDataV2,
  CloudBackupExamDraftV2,
  CloudBackupPracticeDraftV2,
  CloudBackupTombstonesV2,
  ExamResult,
  HighlightItem,
  TombstoneDomain,
} from "@/types/storage";
import {
  FORBIDDEN_OBJECT_KEYS,
  TOMBSTONE_DOMAINS,
  TOMBSTONE_FORBIDDEN_KEYS,
  getOwn,
  hasAnyTombstones,
  makeHighlightTombstoneKey,
  normalizeTombstones,
  parseIsoMs,
} from "./shared";

function computeSafeReferenceNowMs(local: CloudBackupDataV2, cloud: CloudBackupDataV2): number | undefined {
  // Collect timestamps from cloud payload so a single local device with a far-future clock cannot wipe tombstones
  let maxCloudTs = 0;
  const check = (iso?: string) => {
    const ts = parseIsoMs(iso);
    if (ts > maxCloudTs) maxCloudTs = ts;
  };
  for (const r of Object.values(cloud.examResults || {})) check(r?.submittedAt);
  for (const d of Object.values(cloud.examDrafts || {})) check(d?.updatedAt);
  for (const d of Object.values(cloud.practiceDrafts || {})) check(d?.updatedAt);
  for (const m of cloud.mistakes || []) {
    check(m?.updatedAt);
    check(m?.lastWrongAt);
  }
  for (const v of cloud.vocabulary || []) {
    check(v?.lastReviewedAt);
    check(v?.addedAt);
  }
  for (const f of cloud.favorites || []) {
    check(f?.updatedAt);
    check(f?.addedAt);
  }
  for (const domain of TOMBSTONE_DOMAINS) {
    const map = cloud.tombstones?.[domain];
    if (!map) continue;
    for (const iso of Object.values(map)) check(iso);
  }
  // Allow up to +24h tolerance above latest cloud activity before clamping far-future local clocks
  if (maxCloudTs > 0 && Date.now() > maxCloudTs + 24 * 60 * 60 * 1000) {
    return maxCloudTs + 24 * 60 * 60 * 1000;
  }
  // If cloud has no timestamps at all, rely on local Date.now()
  void local;
  return undefined;
}

export function mergeTombstones(
  local?: CloudBackupTombstonesV2,
  cloud?: CloudBackupTombstonesV2,
  referenceNowMs?: number
): CloudBackupTombstonesV2 {
  const combined: CloudBackupTombstonesV2 = {};
  for (const domain of TOMBSTONE_DOMAINS) {
    const lMap = local?.[domain];
    const cMap = cloud?.[domain];
    if (!lMap && !cMap) continue;
    const mergedMap: Record<string, string> = {};
    const keys = new Set([...Object.keys(cMap || {}), ...Object.keys(lMap || {})]);
    for (const k of keys) {
      if (!k || TOMBSTONE_FORBIDDEN_KEYS.has(k)) continue;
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
  return normalizeTombstones(combined, Date.now(), referenceNowMs);
}

/**
 * V2 纯客户端多端存档智能合并引擎（零 Supabase 导入，可独立单测）
 * 严格使用不可变墓碑快照过滤两端记录，绝不在遍历中删除墓碑，杜绝重置答案复活与重加记录串污染。
 */
export function mergeLearningBackupDataV2(
  local: CloudBackupDataV2,
  cloud: CloudBackupDataV2
): CloudBackupDataV2 {
  const referenceNowMs = computeSafeReferenceNowMs(local, cloud);
  // Immutable tombstone snapshot used to filter BOTH cloud & local uniformly;
  // tombstones expire naturally via 90-day TTL (newer records win via ts > tombMs without deleting the reset barrier).
  const tombstonesSnapshot = mergeTombstones(local.tombstones, cloud.tombstones, referenceNowMs);

  const getTombstoneMs = (domain: TombstoneDomain, key: string): number =>
    parseIsoMs(getOwn(tombstonesSnapshot[domain], key));

  // 1. examResults: per examId, keep newer submittedAt (tie-break higher score), respecting tombstones
  const mergedExamResults: Record<string, ExamResult> = {};
  const allResultIds = new Set([
    ...Object.keys(cloud.examResults || {}),
    ...Object.keys(local.examResults || {}),
  ]);
  for (const examId of allResultIds) {
    if (!examId || FORBIDDEN_OBJECT_KEYS.has(examId)) continue;
    const tombMs = getTombstoneMs("examResults", examId);
    const rawL = getOwn(local.examResults, examId);
    const rawC = getOwn(cloud.examResults, examId);
    const lRes = rawL && (tombMs === 0 || parseIsoMs(rawL.submittedAt) > tombMs) ? rawL : undefined;
    const cRes = rawC && (tombMs === 0 || parseIsoMs(rawC.submittedAt) > tombMs) ? rawC : undefined;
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
    mergedExamResults[examId] = winner;
  }

  // 2. examDrafts: per examId, union answers across devices (newer wins per question), keep stricter remainingSeconds
  const mergedExamDrafts: Record<string, CloudBackupExamDraftV2> = {};
  const allExamDraftIds = new Set([
    ...Object.keys(cloud.examDrafts || {}),
    ...Object.keys(local.examDrafts || {}),
  ]);
  for (const examId of allExamDraftIds) {
    if (!examId || FORBIDDEN_OBJECT_KEYS.has(examId)) continue;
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
      const localIsNewer =
        lTs > cTs ||
        (lTs === cTs && Object.keys(lDraft.answers || {}).length >= Object.keys(cDraft.answers || {}).length);
      const newer = localIsNewer ? lDraft : cDraft;
      const older = localIsNewer ? cDraft : lDraft;
      const mergedAnswers: Record<string, string> = {};
      for (const [qId, ans] of Object.entries(older.answers || {})) {
        if (qId && !FORBIDDEN_OBJECT_KEYS.has(qId) && typeof ans === "string" && ans.trim()) {
          mergedAnswers[qId] = ans;
        }
      }
      for (const [qId, ans] of Object.entries(newer.answers || {})) {
        if (qId && !FORBIDDEN_OBJECT_KEYS.has(qId) && typeof ans === "string" && ans.trim()) {
          mergedAnswers[qId] = ans;
        }
      }
      const lSec = Number.isFinite(lDraft.remainingSeconds) ? Math.max(0, lDraft.remainingSeconds) : 0;
      const cSec = Number.isFinite(cDraft.remainingSeconds) ? Math.max(0, cDraft.remainingSeconds) : 0;
      winner = {
        examId,
        answers: mergedAnswers,
        remainingSeconds: Math.min(lSec, cSec),
        focusedIndex: newer.focusedIndex ?? older.focusedIndex ?? 0,
        updatedAt: newer.updatedAt || older.updatedAt,
      };
    }
    if (!winner) continue;
    const submittedResult = getOwn(mergedExamResults, examId);
    if (submittedResult && parseIsoMs(submittedResult.submittedAt) >= parseIsoMs(winner.updatedAt)) {
      continue;
    }
    mergedExamDrafts[examId] = winner;
  }

  // 3. practiceDrafts: per examId, respect tombstones (reset barriers) and union surviving answers
  const mergedPracticeDrafts: Record<string, CloudBackupPracticeDraftV2> = {};
  const allPracticeIds = new Set([
    ...Object.keys(cloud.practiceDrafts || {}),
    ...Object.keys(local.practiceDrafts || {}),
  ]);
  for (const examId of allPracticeIds) {
    if (!examId || FORBIDDEN_OBJECT_KEYS.has(examId)) continue;
    const tombMs = getTombstoneMs("practiceDrafts", examId);
    const rawL = getOwn(local.practiceDrafts, examId);
    const rawC = getOwn(cloud.practiceDrafts, examId);
    const lDraft = rawL && (tombMs === 0 || parseIsoMs(rawL.updatedAt) > tombMs) ? rawL : undefined;
    const cDraft = rawC && (tombMs === 0 || parseIsoMs(rawC.updatedAt) > tombMs) ? rawC : undefined;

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

      if (expanded) {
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

  // 4. mistakes: deduplicate by questionId using immutable tombstone snapshot
  const mistakeMap = new Map<string, CloudBackupDataV2["mistakes"][number]>();
  for (const m of [...(cloud.mistakes || []), ...(local.mistakes || [])]) {
    if (!m?.questionId) continue;
    const curEffTs = Math.max(parseIsoMs(m.updatedAt), parseIsoMs(m.lastWrongAt));
    const tombMs = getTombstoneMs("mistakes", m.questionId);
    if (tombMs > 0 && tombMs >= curEffTs) continue;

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

  // 5. vocabulary: deduplicate by lowercase word using immutable tombstone snapshot
  const vocabMap = new Map<string, CloudBackupDataV2["vocabulary"][number]>();
  for (const v of [...(cloud.vocabulary || []), ...(local.vocabulary || [])]) {
    const word = (v?.word || "").trim().toLowerCase();
    if (!word) continue;
    const curEffTs = Math.max(parseIsoMs(v.lastReviewedAt), parseIsoMs(v.addedAt));
    const tombMs = getTombstoneMs("vocabulary", word);
    if (tombMs > 0 && tombMs >= curEffTs) continue;

    const prev = vocabMap.get(word);
    if (!prev) {
      vocabMap.set(word, { ...v, word });
      continue;
    }
    const prevReviewTs = parseIsoMs(prev.lastReviewedAt || prev.addedAt);
    const curReviewTs = parseIsoMs(v.lastReviewedAt || v.addedAt);
    const hasDistinctReviewTs = curReviewTs !== prevReviewTs;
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
    const resolvedTranslation = hasDistinctReviewTs
      ? (newer.translation || "").trim()
        ? newer.translation
        : older.translation || ""
      : (newer.translation || "").length >= (older.translation || "").length
        ? newer.translation || ""
        : older.translation || "";
    vocabMap.set(word, {
      word,
      phonetic: newer.phonetic || older.phonetic || "",
      translation: resolvedTranslation,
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

  // 6. favorites: deduplicate by questionId using immutable tombstone snapshot
  const favMap = new Map<string, CloudBackupDataV2["favorites"][number]>();
  for (const f of [...(cloud.favorites || []), ...(local.favorites || [])]) {
    if (!f?.questionId) continue;
    const curEffTs = Math.max(parseIsoMs(f.updatedAt), parseIsoMs(f.addedAt));
    const tombMs = getTombstoneMs("favorites", f.questionId);
    if (tombMs > 0 && tombMs >= curEffTs) continue;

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
    const prevAddedTs = parseIsoMs(prev.addedAt);
    const curAddedTs = parseIsoMs(f.addedAt);
    const earliestAddedAt =
      prevAddedTs && curAddedTs
        ? prevAddedTs <= curAddedTs
          ? prev.addedAt
          : f.addedAt
        : prev.addedAt || f.addedAt || "";
    const resolvedUpdatedAt = newer.updatedAt || older.updatedAt;
    favMap.set(f.questionId, {
      questionId: f.questionId,
      examId: newer.examId || older.examId || "",
      note: resolvedNote,
      addedAt: earliestAddedAt,
      ...(resolvedUpdatedAt ? { updatedAt: resolvedUpdatedAt } : {}),
    });
  }
  const mergedFavorites = Array.from(favMap.values()).sort((a, b) =>
    a.questionId.localeCompare(b.questionId)
  );

  // 7. highlights: per passageId, deduplicate by lowercased text using immutable tombstone snapshot
  const mergedHighlights: Record<string, HighlightItem[]> = {};
  const allPassageIds = new Set([
    ...Object.keys(cloud.highlights || {}),
    ...Object.keys(local.highlights || {}),
  ]);
  for (const passageId of allPassageIds) {
    if (!passageId || FORBIDDEN_OBJECT_KEYS.has(passageId)) continue;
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

  return {
    practiceDrafts: mergedPracticeDrafts,
    examDrafts: mergedExamDrafts,
    examResults: mergedExamResults,
    mistakes: mergedMistakes,
    vocabulary: mergedVocabulary,
    favorites: mergedFavorites,
    highlights: mergedHighlights,
    ...(hasAnyTombstones(tombstonesSnapshot) ? { tombstones: tombstonesSnapshot } : {}),
  };
}
