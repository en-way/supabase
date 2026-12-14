"use client";

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import {
  clearExamDraft,
  clearExamResult,
  flushPendingDrafts,
  getExamDraft,
  getExamResult,
  getLastLocalUserId,
  getLocalSyncEpoch,
  normalizeOptions,
  recordMistakesBatch,
  saveExamDraft,
  saveExamDraftDebounced,
  saveExamResult,
} from "@/lib/storage/local";
import type { ExamResult } from "@/types/storage";
import { enqueueSubmissionTask } from "@/lib/submissionQueue";
import { useExamDetail } from "@/hooks/useExamDetail";
import { useBodyScrollLock } from "@/hooks/useBodyScrollLock";
import { useKeyboardGuard, hasActiveModalOrPopover } from "@/hooks/useKeyboardGuard";
import { triggerHaptic } from "@/hooks/useReaderPrefs";

const DEFAULT_EXAM_DURATION_MINUTES = 120;
const DESKTOP_SPLIT_MEDIA_QUERY = "(min-width: 1024px)";
const PROGRAMMATIC_SCROLL_LOCK_MS = 480;

const useIsomorphicLayoutEffect =
  typeof window !== "undefined" ? useLayoutEffect : useEffect;

type PendingScrollAction =
  | { type: "question"; qId: string }
  | { type: "restoreQuestionsY"; top: number }
  | { type: "passage"; passageId: string };

function getMobileStickyBottomOffset(): number {
  if (typeof document === "undefined") return 120;
  let bottom = 0;
  const header = document.querySelector<HTMLElement>("header");
  if (header && getComputedStyle(header).display !== "none") {
    const r = header.getBoundingClientRect();
    if (r.height > 0 && r.top <= 4) {
      bottom = Math.max(bottom, r.bottom);
    }
  }
  const stickyBar = document.querySelector<HTMLElement>('[data-exam-sticky-bar="true"]');
  if (stickyBar && stickyBar.offsetParent !== null) {
    const r = stickyBar.getBoundingClientRect();
    if (r.height > 0 && r.top <= bottom + 12) {
      bottom = Math.max(bottom, r.bottom);
    }
  }
  return bottom > 0 ? bottom : 72;
}

export interface ExamTimerStore {
  subscribe: (listener: () => void) => () => void;
  getSnapshot: () => number;
}

export function useExamRemainingSeconds(store: ExamTimerStore): number {
  return useSyncExternalStore(store.subscribe, store.getSnapshot, store.getSnapshot);
}

export function formatExamTimer(seconds: number): string {
  const safe = Math.max(0, seconds);
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${m.toString().padStart(2, "0")}:${s.toString().padStart(2, "0")}`;
}

export function useExamSession(examId: string | null, modeParam: string | null) {
  const isPrintMode = modeParam === "print";

  const [answers, setAnswers] = useState<Record<string, string>>({});
  const timerStateRef = useRef<{ value: number; listeners: Set<() => void> }>({
    value: DEFAULT_EXAM_DURATION_MINUTES * 60,
    listeners: new Set(),
  });
  const timerStoreRef = useRef<ExamTimerStore | null>(null);
  if (!timerStoreRef.current) {
    timerStoreRef.current = {
      subscribe: (listener: () => void) => {
        timerStateRef.current.listeners.add(listener);
        return () => {
          timerStateRef.current.listeners.delete(listener);
        };
      },
      getSnapshot: () => timerStateRef.current.value,
    };
  }
  const timerStore = timerStoreRef.current;
  const setRemainingSeconds = useCallback((next: number) => {
    const safeNext = Math.max(0, next);
    if (timerStateRef.current.value === safeNext) return;
    timerStateRef.current.value = safeNext;
    timerStateRef.current.listeners.forEach((listener) => listener());
  }, []);
  const [isTimeUp, setIsTimeUp] = useState<boolean>(false);
  const [isSubmitted, setIsSubmitted] = useState<boolean>(false);
  const [reportOnlyMode, setReportOnlyMode] = useState<boolean>(false);
  const [result, setResult] = useState<ExamResult | null>(null);
  const [activePassageId, setActivePassageId] = useState<string>("");
  const [showPrintAnswers, setShowPrintAnswers] = useState<boolean>(false);
  const [hasActiveDraft, setHasActiveDraft] = useState<boolean>(false);
  const [focusedIndex, setFocusedIndex] = useState<number>(0);

  const [mobileTab, setMobileTab] = useState<"questions" | "passage">("questions");
  const [showMobileAnswerSheet, setShowMobileAnswerSheet] = useState<boolean>(false);
  const [showSubmitReviewSheet, setShowSubmitReviewSheet] = useState<boolean>(false);
  const [isZenMode, setIsZenMode] = useState<boolean>(false);
  const [showShortcutsModal, setShowShortcutsModal] = useState<boolean>(false);
  const [timerEpoch, setTimerEpoch] = useState<number>(0);
  const [scrollTick, setScrollTick] = useState<number>(0);

  const hasAutoPrintedRef = useRef<string | null>(null);
  const questionRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const questionListContainerRef = useRef<HTMLDivElement | null>(null);
  const passageContainerRef = useRef<HTMLDivElement | null>(null);
  const isSubmittingRef = useRef(false);
  const autoSubmitTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const jumpScrollTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const syncEpochRef = useRef<number>(getLocalSyncEpoch());

  // Unified scroll memory & bidirectional navigation sync refs
  const passageScrollMapRef = useRef<Map<string, number>>(new Map());
  const questionsMobileScrollYRef = useRef<number>(0);
  const mobileQuestionsDirtyRef = useRef<boolean>(false);
  const programmaticScrollLockUntilRef = useRef<number>(0);
  const pendingScrollActionRef = useRef<PendingScrollAction | null>(null);
  const prevCommittedPassageIdRef = useRef<string>("");
  const mobileTabRef = useRef<"questions" | "passage">(mobileTab);
  mobileTabRef.current = mobileTab;

  useEffect(() => {
    return () => {
      if (jumpScrollTimerRef.current) {
        clearTimeout(jumpScrollTimerRef.current);
        jumpScrollTimerRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    document.body.classList.toggle("enway-zen-mode", isZenMode);
    return () => {
      document.body.classList.remove("enway-zen-mode");
    };
  }, [isZenMode]);

  const { exam, passages, questions, loading } = useExamDetail(examId, {
    reloadKey: modeParam,
    onBeforeLoad: () => {
      isSubmittingRef.current = false;
      if (autoSubmitTimerRef.current) {
        clearTimeout(autoSubmitTimerRef.current);
        autoSubmitTimerRef.current = null;
      }
      if (jumpScrollTimerRef.current) {
        clearTimeout(jumpScrollTimerRef.current);
        jumpScrollTimerRef.current = null;
      }
      questionRefs.current = {};
      passageScrollMapRef.current.clear();
      questionsMobileScrollYRef.current = 0;
      mobileQuestionsDirtyRef.current = false;
      programmaticScrollLockUntilRef.current = 0;
      pendingScrollActionRef.current = null;
      prevCommittedPassageIdRef.current = "";
      setFocusedIndex(0);
      setIsTimeUp(false);
      setReportOnlyMode(false);
      setShowMobileAnswerSheet(false);
      setShowSubmitReviewSheet(false);
      setMobileTab("questions");
    },
    onEmpty: () => {
      setActivePassageId("");
      setAnswers({});
      setResult(null);
      setIsSubmitted(false);
      setReportOnlyMode(false);
      setIsTimeUp(false);
    },
    onLoaded: (detail, loadedExamId) => {
      const examData = detail?.exam || null;
      const passageData = detail?.passages || [];
      const questionData = detail?.questions || [];
      const fallbackPassageId = passageData.length > 0 ? passageData[0].id : "";

      const isRetake = modeParam === "retake";
      const isPrint = modeParam === "print";
      const draft = getExamDraft(loadedExamId);
      const pastResult = getExamResult(loadedExamId);
      const defaultDuration = (examData?.duration_minutes || DEFAULT_EXAM_DURATION_MINUTES) * 60;

      if (isPrint) {
        setActivePassageId(fallbackPassageId);
        setHasActiveDraft(Boolean(draft && !pastResult));
        if (draft && !pastResult) {
          setShowPrintAnswers(false);
        }
        setAnswers({});
        setIsSubmitted(false);
        setIsTimeUp(false);
        setResult(null);
        setFocusedIndex(0);
        setRemainingSeconds(defaultDuration);
      } else if (draft && !isRetake) {
        setHasActiveDraft(true);
        setAnswers(draft.answers || {});
        const restoredSec =
          typeof draft.remainingSeconds === "number"
            ? Math.min(defaultDuration, Math.max(0, Math.floor(draft.remainingSeconds)))
            : defaultDuration;
        setRemainingSeconds(restoredSec);
        setIsTimeUp(restoredSec <= 0);
        const restoredIdx =
          typeof draft.focusedIndex === "number" &&
          draft.focusedIndex >= 0 &&
          draft.focusedIndex < questionData.length
            ? draft.focusedIndex
            : 0;
        const restoredQ = questionData[restoredIdx];
        setFocusedIndex(restoredIdx);
        setActivePassageId(restoredQ?.passage_id || fallbackPassageId);
        if (restoredIdx > 0 && restoredQ?.id) {
          pendingScrollActionRef.current = { type: "question", qId: restoredQ.id };
          setScrollTick((n) => n + 1);
        }
        setIsSubmitted(false);
        setResult(null);
      } else if (pastResult && !isRetake) {
        setActivePassageId(fallbackPassageId);
        const restoredAnswers: Record<string, string> = {};
        if (pastResult.answers) {
          Object.entries(pastResult.answers).forEach(([qId, val]) => {
            if (val && typeof val.userAnswer === "string") {
              restoredAnswers[qId] = val.userAnswer;
            }
          });
        }
        setAnswers(restoredAnswers);
        setResult(pastResult);
        setIsSubmitted(true);
        setReportOnlyMode(false);
        setIsTimeUp(false);
        setRemainingSeconds(0);
      } else {
        setActivePassageId(fallbackPassageId);
        setAnswers({});
        setIsSubmitted(false);
        setReportOnlyMode(false);
        setIsTimeUp(false);
        setResult(null);
        setFocusedIndex(0);
        setRemainingSeconds(defaultDuration);
      }
    },
    onError: (err) => {
      console.error("Failed to load exam data:", err);
    },
  });

  const latestRef = useRef({
    exam,
    questions,
    answers,
    remainingSeconds: timerStateRef.current.value,
    focusedIndex,
    isSubmitted,
    isTimeUp,
  });
  latestRef.current = {
    exam,
    questions,
    answers,
    remainingSeconds: timerStateRef.current.value,
    focusedIndex,
    isSubmitted,
    isTimeUp,
  };

  const executeSubmit = (_auto = false) => {
    if (isSubmittingRef.current) return;
    const {
      exam: curExam,
      questions: curQuestions,
      answers: curAnswers,
      remainingSeconds: curSec,
    } = latestRef.current;
    if (!curExam) return;

    isSubmittingRef.current = true;
    setShowSubmitReviewSheet(false);
    setShowMobileAnswerSheet(false);

    if (autoSubmitTimerRef.current) {
      clearTimeout(autoSubmitTimerRef.current);
      autoSubmitTimerRef.current = null;
    }

    let earnedRawPoints = 0;
    let totalRawPoints = 0;
    const detailAnswers: Record<string, { userAnswer: string; isCorrect: boolean }> = {};
    const mistakesBatch: Array<{
      questionId: string;
      examId?: string;
      categoryId?: string;
      wrongAnswer: string;
    }> = [];

    curQuestions.forEach((q) => {
      const uAns = curAnswers[q.id] || "";
      const isCorr = uAns === q.correct_answer;
      const qPts =
        q.points !== undefined && q.points !== null ? Number(q.points) : 2.0;
      totalRawPoints += qPts;
      if (isCorr) {
        earnedRawPoints += qPts;
      } else {
        mistakesBatch.push({
          questionId: q.id,
          examId: curExam.id,
          categoryId: curExam.category_id,
          wrongAnswer: uAns || "未作答",
        });
      }

      detailAnswers[q.id] = {
        userAnswer: uAns,
        isCorrect: isCorr,
      };
    });

    if (mistakesBatch.length > 0) {
      recordMistakesBatch(mistakesBatch);
    }

    const examTotal = Number(
      totalRawPoints > 0 ? totalRawPoints : curExam.total_score || 60
    );
    const passLine = Number(
      curExam.pass_score && curExam.total_score === examTotal
        ? curExam.pass_score
        : Math.round(examTotal * 0.6)
    );
    const finalScore = Math.round(earnedRawPoints * 10) / 10;
    const passed = finalScore >= passLine;

    const examDuration = Number(curExam?.duration_minutes || DEFAULT_EXAM_DURATION_MINUTES);
    const examRes: ExamResult = {
      examId: curExam.id,
      examTitle: curExam.title,
      score: finalScore,
      totalScore: examTotal,
      isPassed: passed,
      durationSeconds: Math.max(0, examDuration * 60 - curSec),
      submittedAt: new Date().toISOString(),
      answers: detailAnswers,
    };

    saveExamResult(examRes);
    enqueueSubmissionTask("exam_result", { examId: curExam.id, score: finalScore });
    setResult(examRes);
    setIsSubmitted(true);
    setReportOnlyMode(true);
    setIsZenMode(false);
    setIsTimeUp(false);

    if (passed) {
      import("canvas-confetti")
        .then((mod) => {
          mod.default({
            particleCount: 80,
            spread: 70,
            origin: { y: 0.6 },
          });
        })
        .catch((err) => {
          console.warn("Confetti effect skipped:", err);
        });
    }

    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  // 1. Countdown timer with 0–12s Uniform Jitter + immediate Time-Up lock state
  useEffect(() => {
    if (loading || isSubmitted || isPrintMode || !exam) return;

    const triggerTimeUpAutoSubmit = () => {
      latestRef.current.remainingSeconds = 0;
      latestRef.current.isTimeUp = true;
      setRemainingSeconds(0);
      setIsTimeUp(true);
      setShowMobileAnswerSheet(false);
      setShowSubmitReviewSheet(false);
      if (examId) {
        saveExamDraft(examId, latestRef.current.answers, 0, latestRef.current.focusedIndex);
      }
      if (!isSubmittingRef.current && !autoSubmitTimerRef.current) {
        const jitterMs = Math.floor(Math.random() * 12000);
        autoSubmitTimerRef.current = setTimeout(() => {
          autoSubmitTimerRef.current = null;
          executeSubmit(true);
        }, jitterMs);
      }
    };

    if (latestRef.current.remainingSeconds <= 0) {
      triggerTimeUpAutoSubmit();
      return () => {
        if (autoSubmitTimerRef.current) {
          clearTimeout(autoSubmitTimerRef.current);
          autoSubmitTimerRef.current = null;
        }
      };
    }

    const deadlineMs = Date.now() + latestRef.current.remainingSeconds * 1000;

    const syncCountdown = () => {
      const nextSec = Math.max(0, Math.ceil((deadlineMs - Date.now()) / 1000));
      if (nextSec <= 0) {
        clearInterval(timer);
        triggerTimeUpAutoSubmit();
        return;
      }
      if (nextSec !== latestRef.current.remainingSeconds) {
        latestRef.current.remainingSeconds = nextSec;
        setRemainingSeconds(nextSec);
      }
    };

    const timer = setInterval(syncCountdown, 1000);
    const handleVisibilitySync = () => {
      if (document.visibilityState === "visible") {
        syncCountdown();
      }
    };
    document.addEventListener("visibilitychange", handleVisibilitySync);

    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", handleVisibilitySync);
      if (autoSubmitTimerRef.current) {
        clearTimeout(autoSubmitTimerRef.current);
        autoSubmitTimerRef.current = null;
      }
      if (jumpScrollTimerRef.current) {
        clearTimeout(jumpScrollTimerRef.current);
        jumpScrollTimerRef.current = null;
      }
    };
  }, [loading, isSubmitted, isPrintMode, examId, exam, timerEpoch]);

  // 2. Cross-tab cloud restore / local clear protection (P1-6):
  // Reload exam draft/result immediately when syncEpoch advances so 5s autosave never clobbers restored data.
  useEffect(() => {
    if (!examId || loading || isPrintMode) return;
    syncEpochRef.current = getLocalSyncEpoch();

    const handleSyncCheck = () => {
      const latestEpoch = getLocalSyncEpoch();
      if (latestEpoch <= syncEpochRef.current) return;
      syncEpochRef.current = latestEpoch;

      const { exam: curExam, questions: curQuestions } = latestRef.current;
      const defaultDuration =
        (curExam?.duration_minutes || DEFAULT_EXAM_DURATION_MINUTES) * 60;
      const freshDraft = getExamDraft(examId);
      const freshResult = getExamResult(examId);

      if (freshDraft) {
        const restoredSec =
          typeof freshDraft.remainingSeconds === "number"
            ? Math.min(defaultDuration, Math.max(0, Math.floor(freshDraft.remainingSeconds)))
            : defaultDuration;
        isSubmittingRef.current = false;
        latestRef.current.answers = freshDraft.answers || {};
        latestRef.current.remainingSeconds = restoredSec;
        latestRef.current.isTimeUp = restoredSec <= 0;
        setHasActiveDraft(true);
        setAnswers(freshDraft.answers || {});
        setRemainingSeconds(restoredSec);
        setIsTimeUp(restoredSec <= 0);
        setIsSubmitted(false);
        setReportOnlyMode(false);
        setResult(null);
        setTimerEpoch((e) => e + 1);
        if (
          typeof freshDraft.focusedIndex === "number" &&
          freshDraft.focusedIndex >= 0 &&
          freshDraft.focusedIndex < curQuestions.length
        ) {
          setFocusedIndex(freshDraft.focusedIndex);
        }
      } else if (freshResult) {
        const restoredAnswers: Record<string, string> = {};
        if (freshResult.answers) {
          Object.entries(freshResult.answers).forEach(([qId, val]) => {
            if (val && typeof val.userAnswer === "string") {
              restoredAnswers[qId] = val.userAnswer;
            }
          });
        }
        latestRef.current.answers = restoredAnswers;
        setHasActiveDraft(false);
        setAnswers(restoredAnswers);
        setResult(freshResult);
        setIsSubmitted(true);
        setIsTimeUp(false);
        setRemainingSeconds(0);
      } else {
        isSubmittingRef.current = false;
        latestRef.current.answers = {};
        latestRef.current.remainingSeconds = defaultDuration;
        latestRef.current.isTimeUp = false;
        setHasActiveDraft(false);
        setAnswers({});
        setResult(null);
        setIsSubmitted(false);
        setReportOnlyMode(false);
        setIsTimeUp(false);
        setFocusedIndex(0);
        setRemainingSeconds(defaultDuration);
        setTimerEpoch((e) => e + 1);
      }
    };

    const handleStorage = (e: StorageEvent) => {
      if (e.key === null || e.key === "enway_local_sync_epoch" || e.key === "enway_local_learning_data") {
        handleSyncCheck();
      }
    };
    window.addEventListener("enway_local_state_updated", handleSyncCheck);
    window.addEventListener("storage", handleStorage);
    return () => {
      window.removeEventListener("enway_local_state_updated", handleSyncCheck);
      window.removeEventListener("storage", handleStorage);
      if (getLocalSyncEpoch() <= syncEpochRef.current && getLastLocalUserId()) {
        flushPendingDrafts();
      }
    };
  }, [examId, loading, isPrintMode, setRemainingSeconds]);

  // 2b. Periodic 30s draft timer checkpoint (skipped on hidden tabs; immediate flush on visibilitychange hidden)
  useEffect(() => {
    if (!examId || isSubmitted || loading || isPrintMode) return;
    const persistTimerCheckpoint = () => {
      if (getLocalSyncEpoch() > syncEpochRef.current || !getLastLocalUserId()) return;
      const { answers: curAns, remainingSeconds: curSec, focusedIndex: curIdx } =
        latestRef.current;
      if (examId && Object.keys(curAns).length > 0) {
        saveExamDraft(examId, curAns, curSec, curIdx);
      }
    };
    const draftInterval = setInterval(() => {
      if (typeof document !== "undefined" && document.visibilityState === "hidden") return;
      persistTimerCheckpoint();
    }, 30_000);
    const handleVisibilityChange = () => {
      if (document.visibilityState === "hidden") {
        persistTimerCheckpoint();
      }
    };
    document.addEventListener("visibilitychange", handleVisibilityChange);
    return () => {
      clearInterval(draftInterval);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [examId, isSubmitted, loading, isPrintMode]);

  // 3. BeforeUnload Exit Protection (only persist when at least 1 answer exists so untouched visits don't mask pastResult)
  useEffect(() => {
    if (!examId || isSubmitted || loading || isPrintMode) return;
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      if (getLocalSyncEpoch() > syncEpochRef.current || !getLastLocalUserId()) return;
      const { answers: curAns, remainingSeconds: curSec, focusedIndex: curIdx } =
        latestRef.current;
      if (examId && Object.keys(curAns).length > 0) {
        saveExamDraft(examId, curAns, curSec, curIdx);
        e.preventDefault();
        e.returnValue = "";
      }
    };
    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [examId, isSubmitted, loading, isPrintMode]);

  // Trigger print dialog once automatically when opening ?mode=print
  useEffect(() => {
    if (!isPrintMode || loading || !exam) return;
    if (hasAutoPrintedRef.current === exam.id) return;
    hasAutoPrintedRef.current = exam.id;
    const timer = setTimeout(() => {
      window.print();
    }, 400);
    return () => clearTimeout(timer);
  }, [isPrintMode, loading, exam]);

  const isDesktopSplitMode = useCallback(() => {
    if (isPrintMode || typeof window === "undefined") return false;
    return window.matchMedia(DESKTOP_SPLIT_MEDIA_QUERY).matches;
  }, [isPrintMode]);

  const lockProgrammaticScrollSpy = useCallback(() => {
    if (typeof performance !== "undefined") {
      programmaticScrollLockUntilRef.current =
        performance.now() + PROGRAMMATIC_SCROLL_LOCK_MS;
    }
  }, []);

  const scrollToQuestion = useCallback(
    (qId?: string) => {
      if (!qId || typeof window === "undefined") return;
      lockProgrammaticScrollSpy();

      const alignOnce = () => {
        const el = questionRefs.current[qId];
        if (!el || el.offsetParent === null) return false;

        if (isDesktopSplitMode()) {
          const container = questionListContainerRef.current;
          if (!container) return false;
          if (container.scrollHeight <= container.clientHeight + 4) return true;
          const containerRect = container.getBoundingClientRect();
          const elRect = el.getBoundingClientRect();
          const comfortOffset = Math.min(36, Math.max(12, (container.clientHeight - elRect.height) * 0.2));
          const targetTop =
            container.scrollTop + (elRect.top - containerRect.top) - comfortOffset;
          container.scrollTo({ top: Math.max(0, targetTop), behavior: "auto" });
          return true;
        }

        const stickyOffset = getMobileStickyBottomOffset();
        const elRect = el.getBoundingClientRect();
        const targetTop = Math.max(0, elRect.top + window.scrollY - stickyOffset - 12);
        window.scrollTo({ top: targetTop, behavior: "auto" });
        return true;
      };

      alignOnce();
      window.requestAnimationFrame(() => {
        lockProgrammaticScrollSpy();
        const el = questionRefs.current[qId];
        if (!el || el.offsetParent === null) return;
        if (isDesktopSplitMode()) {
          const container = questionListContainerRef.current;
          if (container && container.scrollHeight > container.clientHeight + 4) {
            const cRect = container.getBoundingClientRect();
            const eRect = el.getBoundingClientRect();
            if (eRect.top < cRect.top + 4 || eRect.top > cRect.bottom - 72) {
              alignOnce();
            }
          }
          return;
        }
        const stickyOffset = getMobileStickyBottomOffset();
        const rect = el.getBoundingClientRect();
        if (rect.top < stickyOffset + 4 || rect.top > stickyOffset + 120) {
          alignOnce();
        }
      });
    },
    [isDesktopSplitMode, lockProgrammaticScrollSpy]
  );

  const handleSelectAnswer = useCallback(
    (qId: string, optionKey: string) => {
      if (latestRef.current.isSubmitted || isPrintMode || latestRef.current.isTimeUp) {
        return;
      }
      triggerHaptic(10);
      const {
        answers: curAnswers,
        remainingSeconds: curSec,
        focusedIndex: curIdx,
      } = latestRef.current;
      const next = {
        ...curAnswers,
        [qId]: optionKey,
      };
      latestRef.current.answers = next;
      setAnswers(next);
      if (examId) {
        saveExamDraftDebounced(examId, next, curSec, curIdx);
      }
    },
    [examId, isPrintMode]
  );

  // 4. Keyboard shortcuts (guarded against inputs, IME, and Time-Up lock)
  const keydownRef = useRef({
    questions,
    focusedIndex,
    isPrintMode,
    showMobileAnswerSheet,
    hasBlockingOverlay: showSubmitReviewSheet || showShortcutsModal || reportOnlyMode,
    isOverlayOpen:
      showMobileAnswerSheet ||
      showSubmitReviewSheet ||
      showShortcutsModal ||
      reportOnlyMode,
  });
  keydownRef.current = {
    questions,
    focusedIndex,
    isPrintMode,
    showMobileAnswerSheet,
    hasBlockingOverlay: showSubmitReviewSheet || showShortcutsModal || reportOnlyMode,
    isOverlayOpen:
      showMobileAnswerSheet ||
      showSubmitReviewSheet ||
      showShortcutsModal ||
      reportOnlyMode,
  };

  useKeyboardGuard((e: KeyboardEvent) => {
    const {
      questions: qs,
      focusedIndex: fIdx,
      isPrintMode: inPrintMode,
      showMobileAnswerSheet: answerSheetOpen,
      hasBlockingOverlay,
      isOverlayOpen,
    } = keydownRef.current;
    if (!qs || qs.length === 0) return;

    // Always yield to floating DictionaryPopover even if a session overlay is open
    if (typeof document !== "undefined" && document.querySelector(".dictionary-popover-container")) {
      return;
    }

    // Block all exam shortcuts when an external modal/popover (e.g., Navbar dropdown/Logout Modal) is open
    if (!isOverlayOpen && hasActiveModalOrPopover()) {
      return;
    }

    const key = e.key.toUpperCase();
    const currentQ = qs[fIdx];
    const validKeys = currentQ
      ? normalizeOptions(currentQ.options).map((o) => o.key.toUpperCase())
      : ["A", "B", "C", "D"];

    if (e.key === "Escape") {
      // Layered Escape: close top-most overlay first; only exit Zen mode when no overlays are open
      if (showShortcutsModal) {
        setShowShortcutsModal(false);
      } else if (showSubmitReviewSheet) {
        setShowSubmitReviewSheet(false);
      } else if (answerSheetOpen) {
        setShowMobileAnswerSheet(false);
      } else if (isZenMode) {
        setIsZenMode(false);
      }
      return;
    }

    if (e.key === "?" || key === "H") {
      if (inPrintMode || (isOverlayOpen && !showShortcutsModal)) return;
      e.preventDefault();
      setShowShortcutsModal((prev) => !prev);
      return;
    }

    if (key === "M" || (e.key === "Tab" && !e.shiftKey && !isOverlayOpen)) {
      if (inPrintMode || (isOverlayOpen && !answerSheetOpen)) return;
      e.preventDefault();
      if (!latestRef.current.isTimeUp && (answerSheetOpen || !hasBlockingOverlay)) {
        setShowMobileAnswerSheet((prev) => !prev);
      }
      return;
    }

    if (isOverlayOpen) return;

    if (key === "Z" && !inPrintMode) {
      e.preventDefault();
      setIsZenMode((prev) => !prev);
      return;
    }

    const isNextKey =
      e.key === "ArrowRight" || e.code === "ArrowRight" || e.key === "Right" || key === "K";
    const isPrevKey =
      e.key === "ArrowLeft" || e.code === "ArrowLeft" || e.key === "Left" || key === "J";
    const isScrollUpKey = e.key === "ArrowUp" || e.code === "ArrowUp";
    const isScrollDownKey = e.key === "ArrowDown" || e.code === "ArrowDown";

    if (validKeys.includes(key)) {
      e.preventDefault();
      if (
        !latestRef.current.isSubmitted &&
        !isPrintMode &&
        !latestRef.current.isTimeUp &&
        currentQ
      ) {
        handleSelectAnswer(currentQ.id, key);
      }
    } else if (isNextKey) {
      e.preventDefault();
      if (document.activeElement instanceof HTMLElement) {
        document.activeElement.blur();
      }
      const nextIdx = Math.min(qs.length - 1, fIdx + 1);
      keydownRef.current.focusedIndex = nextIdx;
      latestRef.current.focusedIndex = nextIdx;
      setFocusedIndex(nextIdx);
      scrollToQuestion(qs[nextIdx]?.id);
    } else if (isPrevKey) {
      e.preventDefault();
      if (document.activeElement instanceof HTMLElement) {
        document.activeElement.blur();
      }
      const prevIdx = Math.max(0, fIdx - 1);
      keydownRef.current.focusedIndex = prevIdx;
      latestRef.current.focusedIndex = prevIdx;
      setFocusedIndex(prevIdx);
      scrollToQuestion(qs[prevIdx]?.id);
    } else if (isScrollUpKey) {
      e.preventDefault();
      passageContainerRef.current?.scrollBy({ top: -140, behavior: "smooth" });
    } else if (isScrollDownKey) {
      e.preventDefault();
      passageContainerRef.current?.scrollBy({ top: 140, behavior: "smooth" });
    }
  }, !loading, { allowWhenModalOpen: true });

  const activePassageIdRef = useRef(activePassageId);
  activePassageIdRef.current = activePassageId;

  const saveCurrentPassageScroll = useCallback(
    (passageIdOverride?: string) => {
      const pid = passageIdOverride ?? activePassageIdRef.current;
      if (!pid || typeof window === "undefined" || isPrintMode) return;
      if (isDesktopSplitMode()) {
        const container = passageContainerRef.current;
        if (container) {
          passageScrollMapRef.current.set(pid, container.scrollTop);
        }
      } else if (
        mobileTabRef.current === "passage" &&
        !latestRef.current.isSubmitted
      ) {
        passageScrollMapRef.current.set(pid, window.scrollY);
      }
    },
    [isDesktopSplitMode, isPrintMode]
  );

  const detectMobileViewportQuestionIndex = useCallback((): number => {
    const qs = latestRef.current.questions;
    if (qs.length === 0 || typeof window === "undefined") {
      return latestRef.current.focusedIndex;
    }
    const stickyBottom = getMobileStickyBottomOffset();
    const anchorY = stickyBottom + 72;
    let bestIdx = -1;
    let bestDist = Number.POSITIVE_INFINITY;

    for (let i = 0; i < qs.length; i += 1) {
      const el = questionRefs.current[qs[i].id];
      if (!el || el.offsetParent === null) continue;
      const rect = el.getBoundingClientRect();
      if (rect.top <= anchorY && rect.bottom >= anchorY) {
        return i;
      }
      if (rect.bottom > stickyBottom + 16) {
        const dist = Math.abs(rect.top - anchorY);
        if (dist < bestDist) {
          bestDist = dist;
          bestIdx = i;
        }
      }
    }
    return bestIdx >= 0 ? bestIdx : latestRef.current.focusedIndex;
  }, []);

  const findTargetQuestionForPassage = useCallback((passageId: string): number => {
    const { questions: qs, answers: curAnswers, focusedIndex: curIdx } =
      latestRef.current;
    if (qs.length === 0 || !passageId) return -1;
    if (qs[curIdx]?.passage_id === passageId) {
      return curIdx;
    }
    let firstInPassage = -1;
    for (let i = 0; i < qs.length; i += 1) {
      if (qs[i].passage_id !== passageId) continue;
      if (firstInPassage === -1) firstInPassage = i;
      if (!curAnswers[qs[i].id]) {
        return i;
      }
    }
    return firstInPassage;
  }, []);

  const executePendingScrollAction = useCallback(
    (action: PendingScrollAction) => {
      if (typeof window === "undefined") return;
      if (action.type === "question") {
        scrollToQuestion(action.qId);
      } else if (action.type === "restoreQuestionsY") {
        window.scrollTo({ top: Math.max(0, action.top), behavior: "auto" });
        window.requestAnimationFrame(() => {
          if (mobileTabRef.current === "questions" && !isDesktopSplitMode()) {
            const diff = Math.abs(window.scrollY - Math.max(0, action.top));
            if (diff > 24) {
              window.scrollTo({ top: Math.max(0, action.top), behavior: "auto" });
            }
          }
        });
      } else if (action.type === "passage") {
        const savedTop = passageScrollMapRef.current.get(action.passageId) ?? 0;
        if (isDesktopSplitMode()) {
          const container = passageContainerRef.current;
          if (container) {
            container.scrollTop = Math.max(0, savedTop);
          }
        } else if (
          mobileTabRef.current === "passage" &&
          !latestRef.current.isSubmitted &&
          !isPrintMode
        ) {
          window.scrollTo({ top: Math.max(0, savedTop), behavior: "auto" });
        }
      }
    },
    [isDesktopSplitMode, isPrintMode, scrollToQuestion]
  );

  const isOverlayScrollLocked =
    showMobileAnswerSheet || showSubmitReviewSheet || showShortcutsModal;

  // Pre-paint restoration of per-passage scroll position & non-modal pending scroll actions
  useIsomorphicLayoutEffect(() => {
    if (loading || isPrintMode || typeof window === "undefined") return;

    if (activePassageId && prevCommittedPassageIdRef.current !== activePassageId) {
      const hadPrev = prevCommittedPassageIdRef.current !== "";
      prevCommittedPassageIdRef.current = activePassageId;
      if (hadPrev) {
        const savedTop = passageScrollMapRef.current.get(activePassageId) ?? 0;
        if (isDesktopSplitMode()) {
          const container = passageContainerRef.current;
          if (container) {
            container.scrollTop = Math.max(0, savedTop);
          }
        } else if (mobileTab === "passage" && !isSubmitted) {
          window.scrollTo({ top: Math.max(0, savedTop), behavior: "auto" });
        }
      }
    }

    const pending = pendingScrollActionRef.current;
    if (!pending) return;
    if (isOverlayScrollLocked || document.body.style.overflow === "hidden") return;
    if (pending.type === "question" && !isDesktopSplitMode() && !isSubmitted && mobileTab !== "questions") {
      return;
    }
    if (pending.type === "restoreQuestionsY" && !isDesktopSplitMode() && !isSubmitted && mobileTab !== "questions") {
      return;
    }
    if (pending.type === "passage" && !isDesktopSplitMode() && !isSubmitted && mobileTab !== "passage") {
      return;
    }

    pendingScrollActionRef.current = null;
    executePendingScrollAction(pending);
  }, [
    activePassageId,
    mobileTab,
    loading,
    isPrintMode,
    isSubmitted,
    isOverlayScrollLocked,
    reportOnlyMode,
    scrollTick,
    isDesktopSplitMode,
    executePendingScrollAction,
  ]);

  useBodyScrollLock(showMobileAnswerSheet || showSubmitReviewSheet || showShortcutsModal);

  // Flush any pending scroll action right after useBodyScrollLock releases body overflow on drawer/modal close
  useEffect(() => {
    if (loading || isPrintMode || isOverlayScrollLocked || typeof window === "undefined") {
      return;
    }
    const pending = pendingScrollActionRef.current;
    if (!pending) return;
    if (pending.type === "question" && !isDesktopSplitMode() && !isSubmitted && mobileTab !== "questions") {
      return;
    }
    if (pending.type === "restoreQuestionsY" && !isDesktopSplitMode() && !isSubmitted && mobileTab !== "questions") {
      return;
    }
    if (pending.type === "passage" && !isDesktopSplitMode() && !isSubmitted && mobileTab !== "passage") {
      return;
    }

    pendingScrollActionRef.current = null;
    executePendingScrollAction(pending);
  }, [
    loading,
    isPrintMode,
    isOverlayScrollLocked,
    isSubmitted,
    mobileTab,
    reportOnlyMode,
    scrollTick,
    isDesktopSplitMode,
    executePendingScrollAction,
  ]);

  // Right-to-left sync: switch reading canvas when focused question belongs to a different passage
  useEffect(() => {
    if (questions.length === 0 || passages.length === 0 || isPrintMode) return;
    const currentQ = questions[focusedIndex];
    const currentActiveId = activePassageIdRef.current;
    if (currentQ?.passage_id && currentQ.passage_id !== currentActiveId) {
      saveCurrentPassageScroll(currentActiveId);
      activePassageIdRef.current = currentQ.passage_id;
      setActivePassageId(currentQ.passage_id);
    }

    const targetPassageId = currentQ?.passage_id || currentActiveId;
    const curP = passages.find((p) => p.id === targetPassageId);
    const isCloze =
      curP &&
      (curP.title.includes("Use of English") ||
        curP.title.includes("完型") ||
        curP.content.includes("[1]"));
    if (isCloze && focusedIndex < 20 && isDesktopSplitMode()) {
      const timer = setTimeout(() => {
        const blankEl = document.getElementById(`cloze-blank-${focusedIndex + 1}`);
        const container = passageContainerRef.current;
        if (blankEl && container && container.scrollHeight > container.clientHeight) {
          const cRect = container.getBoundingClientRect();
          const bRect = blankEl.getBoundingClientRect();
          const topComfort = cRect.top + cRect.height * 0.15;
          const bottomComfort = cRect.bottom - cRect.height * 0.15;
          if (bRect.top < topComfort || bRect.bottom > bottomComfort) {
            const targetTop =
              container.scrollTop +
              (bRect.top - cRect.top) -
              container.clientHeight / 2 +
              bRect.height / 2;
            container.scrollTo({ top: Math.max(0, targetTop), behavior: "smooth" });
          }
        }
      }, 60);
      return () => clearTimeout(timer);
    }
  }, [focusedIndex, questions, passages, isPrintMode, isDesktopSplitMode, saveCurrentPassageScroll]);

  // PC right-pane scroll-spy: scrolling through questions automatically syncs left reading passage
  useEffect(() => {
    if (loading || isPrintMode || passages.length <= 1 || questions.length === 0) return;
    const container = questionListContainerRef.current;
    if (!container) return;

    let rafId: number | null = null;
    const handleScroll = () => {
      if (!isDesktopSplitMode()) return;
      if (
        typeof performance !== "undefined" &&
        performance.now() < programmaticScrollLockUntilRef.current
      ) {
        return;
      }
      if (rafId !== null) return;
      rafId = window.requestAnimationFrame(() => {
        rafId = null;
        if (!isDesktopSplitMode()) return;
        if (
          typeof performance !== "undefined" &&
          performance.now() < programmaticScrollLockUntilRef.current
        ) {
          return;
        }
        const cRect = container.getBoundingClientRect();
        if (cRect.height <= 0) return;
        const anchorY = cRect.top + Math.min(180, cRect.height * 0.28);
        const qs = latestRef.current.questions;

        let anchorIdx = -1;
        let bestDist = Number.POSITIVE_INFINITY;
        for (let i = 0; i < qs.length; i += 1) {
          const el = questionRefs.current[qs[i].id];
          if (!el) continue;
          const rect = el.getBoundingClientRect();
          if (rect.top <= anchorY && rect.bottom >= anchorY) {
            anchorIdx = i;
            break;
          }
          if (rect.bottom > cRect.top + 16 && rect.top < cRect.bottom) {
            const dist = Math.abs(rect.top - anchorY);
            if (dist < bestDist) {
              bestDist = dist;
              anchorIdx = i;
            }
          }
        }
        if (anchorIdx < 0) return;

        const anchorQ = qs[anchorIdx];
        if (anchorQ?.passage_id && anchorQ.passage_id !== activePassageIdRef.current) {
          saveCurrentPassageScroll(activePassageIdRef.current);
          activePassageIdRef.current = anchorQ.passage_id;
          setActivePassageId(anchorQ.passage_id);
        }

        const curFocused = latestRef.current.focusedIndex;
        const focusedEl = qs[curFocused] ? questionRefs.current[qs[curFocused].id] : null;
        const focusedRect = focusedEl?.getBoundingClientRect();
        const focusedOutOfView =
          !focusedRect ||
          focusedRect.bottom < cRect.top + 16 ||
          focusedRect.top > cRect.bottom - 16;
        const passageChanged =
          Boolean(anchorQ?.passage_id) &&
          anchorQ.passage_id !== qs[curFocused]?.passage_id;

        if ((focusedOutOfView || passageChanged) && curFocused !== anchorIdx) {
          latestRef.current.focusedIndex = anchorIdx;
          keydownRef.current.focusedIndex = anchorIdx;
          setFocusedIndex(anchorIdx);
        }
      });
    };

    container.addEventListener("scroll", handleScroll, { passive: true });
    return () => {
      container.removeEventListener("scroll", handleScroll);
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
      }
    };
  }, [loading, isPrintMode, passages.length, questions.length, isDesktopSplitMode, saveCurrentPassageScroll]);

  const handleSelectPassage = useCallback(
    (nextPassageId: string) => {
      if (!nextPassageId || nextPassageId === activePassageIdRef.current) return;
      saveCurrentPassageScroll(activePassageIdRef.current);
      activePassageIdRef.current = nextPassageId;
      setActivePassageId(nextPassageId);

      const targetIdx = findTargetQuestionForPassage(nextPassageId);
      if (targetIdx >= 0 && targetIdx !== latestRef.current.focusedIndex) {
        const targetQ = latestRef.current.questions[targetIdx];
        latestRef.current.focusedIndex = targetIdx;
        keydownRef.current.focusedIndex = targetIdx;
        setFocusedIndex(targetIdx);

        if (isDesktopSplitMode()) {
          scrollToQuestion(targetQ?.id);
        } else if (!latestRef.current.isSubmitted && !isPrintMode) {
          mobileQuestionsDirtyRef.current = true;
        }
      }
    },
    [
      saveCurrentPassageScroll,
      findTargetQuestionForPassage,
      isDesktopSplitMode,
      scrollToQuestion,
      isPrintMode,
    ]
  );

  const handleSwitchMobileTab = useCallback(
    (nextTab: "questions" | "passage") => {
      if (nextTab === mobileTabRef.current || isDesktopSplitMode() || isPrintMode) {
        setMobileTab(nextTab);
        return;
      }

      if (nextTab === "passage") {
        questionsMobileScrollYRef.current = window.scrollY;
        const visibleIdx = detectMobileViewportQuestionIndex();
        const visibleQ = latestRef.current.questions[visibleIdx];
        let targetPassageId = activePassageIdRef.current;

        if (visibleIdx >= 0 && visibleIdx !== latestRef.current.focusedIndex) {
          latestRef.current.focusedIndex = visibleIdx;
          keydownRef.current.focusedIndex = visibleIdx;
          setFocusedIndex(visibleIdx);
        }
        if (visibleQ?.passage_id && visibleQ.passage_id !== targetPassageId) {
          targetPassageId = visibleQ.passage_id;
          activePassageIdRef.current = targetPassageId;
          setActivePassageId(targetPassageId);
        }

        mobileQuestionsDirtyRef.current = false;
        pendingScrollActionRef.current = {
          type: "passage",
          passageId: targetPassageId,
        };
        setScrollTick((n) => n + 1);
        setMobileTab("passage");
        return;
      }

      // Switching from "passage" -> "questions"
      saveCurrentPassageScroll(activePassageIdRef.current);
      if (mobileQuestionsDirtyRef.current) {
        const targetQ = latestRef.current.questions[latestRef.current.focusedIndex];
        mobileQuestionsDirtyRef.current = false;
        if (targetQ?.id) {
          pendingScrollActionRef.current = { type: "question", qId: targetQ.id };
        }
      } else {
        pendingScrollActionRef.current = {
          type: "restoreQuestionsY",
          top: questionsMobileScrollYRef.current,
        };
      }
      setScrollTick((n) => n + 1);
      setMobileTab("questions");
    },
    [
      isDesktopSplitMode,
      isPrintMode,
      detectMobileViewportQuestionIndex,
      saveCurrentPassageScroll,
    ]
  );

  const handleInspectPassage = useCallback(
    (passageId: string, questionIdx?: number) => {
      if (!passageId) return;
      if (typeof questionIdx === "number" && questionIdx >= 0) {
        latestRef.current.focusedIndex = questionIdx;
        keydownRef.current.focusedIndex = questionIdx;
        setFocusedIndex(questionIdx);
      }

      if (!isDesktopSplitMode() && !latestRef.current.isSubmitted && !isPrintMode) {
        if (mobileTabRef.current === "questions") {
          questionsMobileScrollYRef.current = window.scrollY;
          mobileQuestionsDirtyRef.current = false;
        } else if (activePassageIdRef.current !== passageId) {
          saveCurrentPassageScroll(activePassageIdRef.current);
        }
        activePassageIdRef.current = passageId;
        setActivePassageId(passageId);
        pendingScrollActionRef.current = { type: "passage", passageId };
        setScrollTick((n) => n + 1);
        setMobileTab("passage");
        return;
      }

      if (activePassageIdRef.current !== passageId) {
        saveCurrentPassageScroll(activePassageIdRef.current);
        activePassageIdRef.current = passageId;
        setActivePassageId(passageId);
      }
    },
    [isDesktopSplitMode, isPrintMode, saveCurrentPassageScroll]
  );

  const handleBlankClick = useCallback(
    (blankNum: number) => {
      const qIdx = blankNum - 1;
      const qs = latestRef.current.questions;
      const targetQ = qs[qIdx];
      if (!targetQ) return;

      latestRef.current.focusedIndex = qIdx;
      keydownRef.current.focusedIndex = qIdx;
      setFocusedIndex(qIdx);

      if (
        !isDesktopSplitMode() &&
        !latestRef.current.isSubmitted &&
        !isPrintMode &&
        mobileTabRef.current === "passage"
      ) {
        saveCurrentPassageScroll(activePassageIdRef.current);
        mobileQuestionsDirtyRef.current = false;
        pendingScrollActionRef.current = { type: "question", qId: targetQ.id };
        setScrollTick((n) => n + 1);
        setMobileTab("questions");
        return;
      }

      scrollToQuestion(targetQ.id);
    },
    [isDesktopSplitMode, isPrintMode, saveCurrentPassageScroll, scrollToQuestion]
  );

  const requestSubmit = () => {
    if (isSubmittingRef.current || isSubmitted) return;
    setShowSubmitReviewSheet(true);
  };

  const handleSubmit = (auto = false) => {
    if (auto) {
      executeSubmit(true);
    } else {
      requestSubmit();
    }
  };

  const handleRetake = () => {
    if (
      window.confirm(
        "重新测验将清空本次作答记录与成绩，重新进入考场计时。确定重做吗？"
      )
    ) {
      if (examId) {
        clearExamDraft(examId);
        clearExamResult(examId);
      }
      passageScrollMapRef.current.clear();
      questionsMobileScrollYRef.current = 0;
      mobileQuestionsDirtyRef.current = false;
      pendingScrollActionRef.current = null;
      const firstPassageId = passages.length > 0 ? passages[0].id : "";
      activePassageIdRef.current = firstPassageId;
      setActivePassageId(firstPassageId);
      setAnswers({});
      setIsSubmitted(false);
      setReportOnlyMode(false);
      setIsTimeUp(false);
      setResult(null);
      setRemainingSeconds((exam?.duration_minutes || DEFAULT_EXAM_DURATION_MINUTES) * 60);
      setFocusedIndex(0);
      setMobileTab("questions");
      isSubmittingRef.current = false;
      passageContainerRef.current?.scrollTo({ top: 0, behavior: "auto" });
      questionListContainerRef.current?.scrollTo({ top: 0, behavior: "auto" });
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  const scrollToFirstUnanswered = () => {
    const targetIdx = questions.findIndex((q) => !answers[q.id]);
    if (targetIdx >= 0) {
      jumpToQuestionIndex(targetIdx, showMobileAnswerSheet);
    }
  };

  const jumpToQuestionIndex = useCallback(
    (idx: number, closeDrawer = false) => {
      const targetQ = latestRef.current.questions[idx];
      if (!targetQ) return;

      lockProgrammaticScrollSpy();
      if (
        !isDesktopSplitMode() &&
        !latestRef.current.isSubmitted &&
        !isPrintMode &&
        mobileTabRef.current === "passage"
      ) {
        saveCurrentPassageScroll(activePassageIdRef.current);
      }

      if (targetQ.passage_id && targetQ.passage_id !== activePassageIdRef.current) {
        saveCurrentPassageScroll(activePassageIdRef.current);
        activePassageIdRef.current = targetQ.passage_id;
        setActivePassageId(targetQ.passage_id);
      }

      latestRef.current.focusedIndex = idx;
      keydownRef.current.focusedIndex = idx;
      mobileQuestionsDirtyRef.current = false;
      setReportOnlyMode(false);
      setFocusedIndex(idx);

      const needsTabSwitch =
        !isDesktopSplitMode() &&
        !latestRef.current.isSubmitted &&
        !isPrintMode &&
        mobileTabRef.current !== "questions";
      const needsOverlayClose =
        closeDrawer || showMobileAnswerSheet || showSubmitReviewSheet;

      if (needsTabSwitch || needsOverlayClose) {
        pendingScrollActionRef.current = { type: "question", qId: targetQ.id };
        setScrollTick((n) => n + 1);
        if (closeDrawer || needsTabSwitch) {
          setMobileTab("questions");
        }
        if (closeDrawer) {
          setShowMobileAnswerSheet(false);
        }
      } else {
        scrollToQuestion(targetQ.id);
      }
    },
    [
      lockProgrammaticScrollSpy,
      isDesktopSplitMode,
      isPrintMode,
      saveCurrentPassageScroll,
      showMobileAnswerSheet,
      showSubmitReviewSheet,
      scrollToQuestion,
    ]
  );

  return {
    exam,
    passages,
    questions,
    loading,
    isPrintMode,
    answers,
    timerStore,
    isTimeUp,
    isSubmitted,
    reportOnlyMode,
    setReportOnlyMode,
    result,
    activePassageId,
    setActivePassageId,
    handleSelectPassage,
    showPrintAnswers,
    setShowPrintAnswers,
    hasActiveDraft,
    focusedIndex,
    setFocusedIndex,
    mobileTab,
    setMobileTab,
    handleSwitchMobileTab,
    handleInspectPassage,
    showMobileAnswerSheet,
    setShowMobileAnswerSheet,
    showSubmitReviewSheet,
    setShowSubmitReviewSheet,
    isZenMode,
    setIsZenMode,
    showShortcutsModal,
    setShowShortcutsModal,
    questionRefs,
    questionListContainerRef,
    passageContainerRef,
    handleSelectAnswer,
    handleSubmit,
    executeSubmit,
    handleRetake,
    handleBlankClick,
    scrollToFirstUnanswered,
    jumpToQuestionIndex,
    scrollToQuestion,
  };
}
