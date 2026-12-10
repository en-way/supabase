"use client";

import type React from "react";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  clearPracticeDraft,
  flushPendingDrafts,
  getLastLocalUserId,
  getLocalState,
  getLocalSyncEpoch,
  getPracticeDraft,
  normalizeOptions,
  recordMistake,
  savePracticeDraft,
  savePracticeDraftDebounced,
  toggleFavorite,
  updateFavoriteNote,
} from "@/lib/storage/local";
import { computePracticeStats } from "@/lib/storage/stats";
import { useExamDetail } from "@/hooks/useExamDetail";
import { useBodyScrollLock } from "@/hooks/useBodyScrollLock";
import { useKeyboardGuard, hasActiveModalOrPopover } from "@/hooks/useKeyboardGuard";
import { triggerHaptic } from "@/hooks/useReaderPrefs";

export function usePracticeSession(examId: string | null) {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [navTransition, setNavTransition] = useState<{
    dir: "next" | "prev" | "none";
    seq: number;
  }>({ dir: "none", seq: 0 });
  const [userAnswers, setUserAnswers] = useState<Record<string, string>>({});
  const [showExplanation, setShowExplanation] = useState<Record<string, boolean>>({});
  const [favoriteIds, setFavoriteIds] = useState<Set<string>>(new Set());
  const [editingNotes, setEditingNotes] = useState<Record<string, string>>({});

  const [practiceMobileTab, setPracticeMobileTab] = useState<"question" | "passage">(
    "question"
  );
  const [showAnswerSheet, setShowAnswerSheet] = useState(false);
  const [showPassageSheet, setShowPassageSheet] = useState(false);
  const [isZenMode, setIsZenMode] = useState(false);
  const [showShortcutsModal, setShowShortcutsModal] = useState(false);

  const passageContainerRef = useRef<HTMLDivElement | null>(null);
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);
  const syncEpochRef = useRef<number>(getLocalSyncEpoch());

  const { exam, passages, questions, loading } = useExamDetail(examId, {
    onBeforeLoad: () => {
      setShowAnswerSheet(false);
      setShowPassageSheet(false);
    },
    onEmpty: () => {
      setUserAnswers({});
      setShowExplanation({});
      setCurrentIndex(0);
    },
    onLoaded: (detail, loadedExamId) => {
      const loadedQuestions = detail?.questions || [];
      const state = getLocalState();
      const favs = Array.isArray(state?.favorites) ? state.favorites : [];
      setFavoriteIds(new Set(favs.map((f) => f?.questionId).filter(Boolean)));
      const notesMap: Record<string, string> = {};
      favs.forEach((f) => {
        if (f && f.questionId && f.note) notesMap[f.questionId] = f.note;
      });
      setEditingNotes(notesMap);

      const draft = getPracticeDraft(loadedExamId);
      if (draft) {
        const draftAnswers = draft.answers || {};
        setUserAnswers(draftAnswers);
        const safeIdx =
          typeof draft.currentIndex === "number" &&
          draft.currentIndex >= 0 &&
          draft.currentIndex < loadedQuestions.length
            ? draft.currentIndex
            : 0;
        setCurrentIndex(safeIdx);
        const expMap: Record<string, boolean> = {};
        Object.keys(draftAnswers).forEach((qId) => {
          expMap[qId] = true;
        });
        setShowExplanation(expMap);

        // If merged across devices, recompute exact practice score/correctCount from loaded questions (P1-7)
        if (draft.statsDirty && loadedQuestions.length > 0) {
          let aCount = 0;
          let cCount = 0;
          let score = 0;
          loadedQuestions.forEach((q) => {
            const ans = draftAnswers[q.id];
            if (ans) {
              aCount++;
              if (ans === q.correct_answer) {
                cCount++;
                const qPts =
                  q.points !== undefined && q.points !== null ? Number(q.points) : 2.0;
                score += qPts;
              }
            }
          });
          savePracticeDraft(loadedExamId, draftAnswers, safeIdx, {
            score: Math.round(score * 10) / 10,
            correctCount: cCount,
            totalQuestions: loadedQuestions.length,
            answeredCount: aCount,
          });
        }
      } else {
        setUserAnswers({});
        setShowExplanation({});
        setCurrentIndex(0);
      }
    },
    onError: (err) => {
      console.error("Failed to load practice data:", err);
    },
  });

  const activePassageId =
    questions[currentIndex]?.passage_id || passages[0]?.id || "";

  const practiceStateRef = useRef({
    currentIndex,
    questions,
    userAnswers,
    examId,
    exam,
    editingNotes,
    favoriteIds,
    isOverlayOpen: showAnswerSheet || showPassageSheet || showShortcutsModal,
  });
  practiceStateRef.current = {
    currentIndex,
    questions,
    userAnswers,
    examId,
    exam,
    editingNotes,
    favoriteIds,
    isOverlayOpen: showAnswerSheet || showPassageSheet || showShortcutsModal,
  };

  useEffect(() => {
    document.body.classList.toggle("enway-zen-mode", isZenMode);
    return () => {
      document.body.classList.remove("enway-zen-mode");
    };
  }, [isZenMode]);

  const persistDraft = useCallback(
    (answers: Record<string, string>, targetIdx: number, immediate = false) => {
      const { examId: curExamId, questions: qs } = practiceStateRef.current;
      if (!curExamId) return;
      const stats = computePracticeStats(qs, answers);
      const saver = immediate ? savePracticeDraft : savePracticeDraftDebounced;
      saver(curExamId, answers, targetIdx, {
        score: stats.score,
        correctCount: stats.correctCount,
        totalQuestions: stats.totalQuestions,
        answeredCount: stats.answeredCount,
      });
    },
    []
  );

  const navigateTo = useCallback(
    (newIdx: number) => {
      const {
        questions: qs,
        currentIndex: cIdx,
        userAnswers: uAns,
      } = practiceStateRef.current;
      if (qs.length === 0) return;
      const safeIdx = Math.max(0, Math.min(qs.length - 1, newIdx));
      if (safeIdx !== cIdx) {
        triggerHaptic(8);
        setNavTransition((prev) => ({
          dir: safeIdx > cIdx ? "next" : "prev",
          seq: prev.seq + 1,
        }));
      }
      practiceStateRef.current.currentIndex = safeIdx;
      setCurrentIndex(safeIdx);
      persistDraft(uAns, safeIdx);

      if (typeof window !== "undefined") {
        window.getSelection()?.removeAllRanges();
      }

      const prevPassageId = qs[cIdx]?.passage_id || "";
      const nextPassageId = qs[safeIdx]?.passage_id || "";
      if (passageContainerRef.current && prevPassageId !== nextPassageId) {
        passageContainerRef.current.scrollTo({ top: 0, behavior: "smooth" });
      }
    },
    [persistDraft]
  );

  const navigateBy = useCallback(
    (delta: number) => {
      navigateTo(practiceStateRef.current.currentIndex + delta);
    },
    [navigateTo]
  );

  const handleTouchStart = (e: React.TouchEvent) => {
    if (e.touches.length === 1) {
      const clientX = e.touches[0].clientX;
      if (
        typeof window !== "undefined" &&
        (clientX < 25 || clientX > window.innerWidth - 25)
      ) {
        touchStartRef.current = null;
        return;
      }
      touchStartRef.current = { x: clientX, y: e.touches[0].clientY };
    }
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (!touchStartRef.current) return;
    const deltaX = e.changedTouches[0].clientX - touchStartRef.current.x;
    const deltaY = e.changedTouches[0].clientY - touchStartRef.current.y;
    touchStartRef.current = null;

    if (showAnswerSheet || showPassageSheet || showShortcutsModal) return;
    if (typeof window !== "undefined" && window.getSelection()?.toString().trim())
      return;

    if (Math.abs(deltaX) > 48 && Math.abs(deltaX) > Math.abs(deltaY) * 1.8) {
      if (deltaX < 0) {
        if (practiceStateRef.current.currentIndex < practiceStateRef.current.questions.length - 1) {
          navigateBy(1);
        }
      } else {
        if (practiceStateRef.current.currentIndex > 0) {
          navigateBy(-1);
        }
      }
    }
  };

  useBodyScrollLock(showAnswerSheet || showPassageSheet || showShortcutsModal);

  const handleSelectOption = useCallback(
    (key: string, targetIndex?: number) => {
      const {
        currentIndex: curIdx,
        questions: qs,
        userAnswers: uAns,
        examId: eId,
        exam: curExam,
      } = practiceStateRef.current;
      const idx = typeof targetIndex === "number" ? targetIndex : curIdx;
      const q = qs[idx];
      if (!q || uAns[q.id]) return;

      const nextAnswers = { ...uAns, [q.id]: key };
      practiceStateRef.current.userAnswers = nextAnswers;
      setUserAnswers(nextAnswers);
      setShowExplanation((prev) => ({ ...prev, [q.id]: true }));

      const isCorrect = key === q.correct_answer;
      triggerHaptic(isCorrect ? [10, 25, 10] : 18);

      if (eId) {
        persistDraft(nextAnswers, idx);
      }

      if (key !== q.correct_answer) {
        recordMistake({
          questionId: q.id,
          examId: curExam?.id,
          categoryId: curExam?.category_id,
          wrongAnswer: key,
        });
      }
    },
    [persistDraft]
  );

  const handleToggleFav = useCallback(() => {
    const {
      questions: qs,
      currentIndex: cIdx,
      exam: curExam,
      editingNotes: notes,
    } = practiceStateRef.current;
    const q = qs[cIdx];
    if (!q) return;
    toggleFavorite({
      questionId: q.id,
      examId: curExam?.id || "",
      stem: q.stem,
      options: normalizeOptions(q.options),
      correctAnswer: q.correct_answer,
      explanation: q.explanation ?? undefined,
      note: notes[q.id] || "",
    });

    setFavoriteIds((prev) => {
      const next = new Set(prev);
      if (next.has(q.id)) next.delete(q.id);
      else next.add(q.id);
      return next;
    });
  }, []);

  const handleSaveNote = useCallback(
    (noteText: string, explicitQuestionId?: string) => {
      const { questions: qs, currentIndex: cIdx, favoriteIds: curFavs, exam: curExam } =
        practiceStateRef.current;
      const q = explicitQuestionId
        ? qs.find((item) => item.id === explicitQuestionId)
        : qs[cIdx];
      const targetId = explicitQuestionId || q?.id;
      if (!targetId) return;
      setEditingNotes((prev) => ({ ...prev, [targetId]: noteText }));
      // Auto-favorite when writing a non-empty note on an unfavorited question (executed outside setState updater for StrictMode safety)
      if (noteText.trim() && !curFavs.has(targetId)) {
        toggleFavorite({
          questionId: targetId,
          examId: curExam?.id || "",
          note: noteText,
        });
        const nextFavs = new Set(curFavs);
        nextFavs.add(targetId);
        practiceStateRef.current.favoriteIds = nextFavs;
        setFavoriteIds((prev) => {
          if (prev.has(targetId)) return prev;
          const next = new Set(prev);
          next.add(targetId);
          return next;
        });
      } else {
        updateFavoriteNote(targetId, noteText);
      }
    },
    []
  );

  const handleJumpToQuestion = useCallback(
    (targetIdx: number) => {
      navigateTo(targetIdx);
      setShowAnswerSheet(false);
      setPracticeMobileTab("question");
    },
    [navigateTo]
  );

  const handleJumpToFirstUnanswered = () => {
    const firstUnansweredIdx = questions.findIndex((q) => !userAnswers[q.id]);
    if (firstUnansweredIdx >= 0) {
      handleJumpToQuestion(firstUnansweredIdx);
    } else {
      setShowAnswerSheet(false);
    }
  };

  const handleResetPractice = () => {
    if (
      !window.confirm(
        "确定要重新开始本卷练习吗？当前已作答的选项与解析进度将被重置。"
      )
    ) {
      return;
    }
    if (examId) {
      clearPracticeDraft(examId);
    }
    practiceStateRef.current.userAnswers = {};
    practiceStateRef.current.currentIndex = 0;
    setUserAnswers({});
    setShowExplanation({});
    setCurrentIndex(0);
  };

  // Reload practice draft/favorites if another tab restored cloud backup or cleared local data (P1-6)
  useEffect(() => {
    if (!examId || loading) return;
    syncEpochRef.current = getLocalSyncEpoch();

    const handleSyncCheck = () => {
      const latestEpoch = getLocalSyncEpoch();
      if (latestEpoch <= syncEpochRef.current) return;
      syncEpochRef.current = latestEpoch;

      const state = getLocalState();
      const favs = Array.isArray(state?.favorites) ? state.favorites : [];
      setFavoriteIds(new Set(favs.map((f) => f?.questionId).filter(Boolean)));
      const notesMap: Record<string, string> = {};
      favs.forEach((f) => {
        if (f && f.questionId && f.note) notesMap[f.questionId] = f.note;
      });
      setEditingNotes(notesMap);

      const freshDraft = getPracticeDraft(examId);
      if (freshDraft) {
        const nextAns = freshDraft.answers || {};
        const qs = practiceStateRef.current.questions;
        const nextIdx =
          typeof freshDraft.currentIndex === "number" &&
          freshDraft.currentIndex >= 0 &&
          freshDraft.currentIndex < qs.length
            ? freshDraft.currentIndex
            : 0;
        practiceStateRef.current.userAnswers = nextAns;
        practiceStateRef.current.currentIndex = nextIdx;
        setUserAnswers(nextAns);
        setCurrentIndex(nextIdx);
        const expMap: Record<string, boolean> = {};
        Object.keys(nextAns).forEach((qId) => {
          expMap[qId] = true;
        });
        setShowExplanation(expMap);
      } else {
        practiceStateRef.current.userAnswers = {};
        practiceStateRef.current.currentIndex = 0;
        setUserAnswers({});
        setShowExplanation({});
        setCurrentIndex(0);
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
  }, [examId, loading]);

  useEffect(() => {
    if (!examId || loading) return;
    const handleBeforeUnload = () => {
      if (getLocalSyncEpoch() > syncEpochRef.current || !getLastLocalUserId()) return;
      const { userAnswers: uAns, currentIndex: cIdx } = practiceStateRef.current;
      if (Object.keys(uAns).length > 0) {
        persistDraft(uAns, cIdx, true);
      } else {
        flushPendingDrafts();
      }
    };
    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [examId, loading, questions]);

  useKeyboardGuard(
    (e: KeyboardEvent) => {
      const {
        currentIndex: cIdx,
        questions: qs,
        isOverlayOpen,
      } = practiceStateRef.current;

      // Always yield to floating DictionaryPopover even if a session overlay is open
      if (typeof document !== "undefined" && document.querySelector(".dictionary-popover-container")) {
        return;
      }

      // Block all session shortcuts when an external modal/popover (e.g., Navbar dropdown/Logout Modal) is open
      if (!isOverlayOpen && hasActiveModalOrPopover()) {
        return;
      }

      const targetQ = qs[cIdx];
      const validKeys = targetQ
        ? normalizeOptions(targetQ.options).map((o) => o.key.toUpperCase())
        : ["A", "B", "C", "D"];
      const key = e.key.toUpperCase();

      if (e.key === "Escape") {
        // Layered Escape: pop top-most overlay first; only exit Zen mode when no overlays are open
        if (showShortcutsModal) {
          setShowShortcutsModal(false);
        } else if (showPassageSheet) {
          setShowPassageSheet(false);
        } else if (showAnswerSheet) {
          setShowAnswerSheet(false);
        } else if (isZenMode) {
          setIsZenMode(false);
        }
        return;
      }

      if (e.key === "?" || key === "H") {
        if (isOverlayOpen && !showShortcutsModal) return;
        e.preventDefault();
        setShowShortcutsModal((prev) => !prev);
        return;
      }

      if (key === "M" || (e.key === "Tab" && !e.shiftKey && !isOverlayOpen)) {
        if (isOverlayOpen && !showAnswerSheet) return;
        e.preventDefault();
        setShowAnswerSheet((prev) => !prev);
        return;
      }

      if (isOverlayOpen) return;

      if (key === "Z") {
        e.preventDefault();
        setIsZenMode((prev) => !prev);
        return;
      }

      const isPrevKey =
        e.key === "ArrowLeft" || e.code === "ArrowLeft" || e.key === "Left" || key === "J";
      const isNextKey =
        e.key === "ArrowRight" || e.code === "ArrowRight" || e.key === "Right" || key === "K";
      const isScrollUpKey = e.key === "ArrowUp" || e.code === "ArrowUp";
      const isScrollDownKey = e.key === "ArrowDown" || e.code === "ArrowDown";

      if (validKeys.includes(key)) {
        e.preventDefault();
        handleSelectOption(key, cIdx);
      } else if (key === "F") {
        e.preventDefault();
        handleToggleFav();
      } else if (isPrevKey) {
        e.preventDefault();
        navigateTo(cIdx - 1);
      } else if (isNextKey) {
        e.preventDefault();
        navigateTo(cIdx + 1);
      } else if (isScrollUpKey) {
        e.preventDefault();
        passageContainerRef.current?.scrollBy({ top: -140, behavior: "smooth" });
      } else if (isScrollDownKey) {
        e.preventDefault();
        passageContainerRef.current?.scrollBy({ top: 140, behavior: "smooth" });
      }
    },
    !loading && questions.length > 0,
    { allowWhenModalOpen: true }
  );

  return {
    exam,
    passages,
    questions,
    loading,
    currentIndex,
    navTransition,
    userAnswers,
    showExplanation,
    favoriteIds,
    editingNotes,
    activePassageId,
    practiceMobileTab,
    setPracticeMobileTab,
    showAnswerSheet,
    setShowAnswerSheet,
    showPassageSheet,
    setShowPassageSheet,
    isZenMode,
    setIsZenMode,
    showShortcutsModal,
    setShowShortcutsModal,
    passageContainerRef,
    handleTouchStart,
    handleTouchEnd,
    navigateTo,
    navigateBy,
    handleJumpToQuestion,
    handleJumpToFirstUnanswered,
    handleResetPractice,
    handleSelectOption,
    handleToggleFav,
    handleSaveNote,
  };
}
