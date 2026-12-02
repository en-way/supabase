import type { ExamCardStats, LocalLearningState } from "@/types/storage";
import { FORBIDDEN_OBJECT_KEYS } from "./shared";

export function computePracticeStats(
  questions: Array<{ id: string; correct_answer: string; points?: number | null }>,
  answers: Record<string, string>
): {
  answeredCount: number;
  correctCount: number;
  score: number;
  currentScore: number;
  accuracy: number;
  progressPercent: number;
  totalQuestions: number;
} {
  let answeredCount = 0;
  let correctCount = 0;
  let score = 0;
  for (const q of questions) {
    const ans = answers[q.id];
    if (ans) {
      answeredCount += 1;
      if (ans === q.correct_answer) {
        correctCount += 1;
        score += q.points ?? 2.0;
      }
    }
  }
  const roundedScore = Math.round(score * 10) / 10;
  const totalQuestions = questions.length;
  const accuracy = answeredCount > 0 ? Math.round((correctCount / answeredCount) * 100) : 0;
  const progressPercent =
    totalQuestions > 0 ? Math.round((answeredCount / totalQuestions) * 100) : 0;
  return {
    answeredCount,
    correctCount,
    score: roundedScore,
    currentScore: roundedScore,
    accuracy,
    progressPercent,
    totalQuestions,
  };
}

// ------------------- Exam Card Summary Statistics -------------------
export function getExamCardStats(
  examId: string,
  examTotalScore: number,
  examQuestionCount: number,
  localState: LocalLearningState | null
): ExamCardStats {
  const safeKey = Boolean(examId) && !FORBIDDEN_OBJECT_KEYS.has(examId);
  const result =
    safeKey &&
    localState?.examResults &&
    Object.prototype.hasOwnProperty.call(localState.examResults, examId)
      ? localState.examResults[examId]
      : undefined;
  const practice =
    safeKey &&
    localState?.practiceDrafts &&
    Object.prototype.hasOwnProperty.call(localState.practiceDrafts, examId)
      ? localState.practiceDrafts[examId]
      : undefined;

  let hasExamRecord = false;
  let examScore = 0;
  let examAccuracy = 0;
  let examIsPassed = false;
  let examSubmittedAt: string | undefined = undefined;

  if (result) {
    hasExamRecord = true;
    examScore = result.score || 0;
    examIsPassed = !!result.isPassed;
    const answeredTotal = Object.keys(result.answers || {}).length;
    let correctCount = 0;
    Object.values(result.answers || {}).forEach((a) => {
      if (a && a.isCorrect) correctCount++;
    });
    examAccuracy = answeredTotal > 0 ? Math.round((correctCount / answeredTotal) * 100) : 0;
    examSubmittedAt = result.submittedAt;
  }

  let hasPracticeRecord = false;
  let practiceAnsweredCount = 0;
  const defaultTotalQ = examQuestionCount > 0 ? examQuestionCount : 45;
  let practiceTotalQuestions = defaultTotalQ;
  let practicePercent = 0;
  let practiceScore = 0;
  let practiceCorrectCount = 0;
  let practiceAccuracy = 0;
  let practiceStatsDirty = false;

  if (practice && practice.answers && Object.keys(practice.answers).length > 0) {
    hasPracticeRecord = true;
    practiceAnsweredCount = practice.answeredCount ?? Object.keys(practice.answers).length;
    practiceTotalQuestions = practice.totalQuestions || defaultTotalQ;
    practicePercent = Math.min(100, Math.round((practiceAnsweredCount / practiceTotalQuestions) * 100));
    practiceStatsDirty = Boolean(
      practice.statsDirty ||
        typeof practice.correctCount !== "number" ||
        typeof practice.score !== "number"
    );
    if (!practiceStatsDirty) {
      practiceScore = practice.score ?? 0;
      practiceCorrectCount = practice.correctCount ?? 0;
      practiceAccuracy = practiceAnsweredCount > 0 ? Math.round((practiceCorrectCount / practiceAnsweredCount) * 100) : 0;
    }
  }

  return {
    hasExamRecord,
    examScore,
    examTotalScore: examTotalScore || (result ? result.totalScore : 60),
    examAccuracy,
    examIsPassed,
    examSubmittedAt,
    hasPracticeRecord,
    practiceAnsweredCount,
    practiceTotalQuestions,
    practicePercent,
    practiceScore,
    practiceCorrectCount,
    practiceAccuracy,
    practiceStatsDirty,
  };
}
