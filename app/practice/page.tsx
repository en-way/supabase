"use client";

import { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import dynamic from "next/dynamic";
import { useSearchParams } from "next/navigation";
import { computePracticeStats } from "@/lib/storage/stats";
import { usePracticeSession } from "@/hooks/usePracticeSession";
import { useQuestionSwipe } from "@/hooks/useQuestionSwipe";
import { useReaderPrefs } from "@/hooks/useReaderPrefs";
import SplitPane from "@/components/SplitPane";
import { PassageReaderPane } from "@/components/reader/PassageReaderPane";
import { ZenFloatingBar } from "@/components/reader/ZenFloatingBar";
import { PracticeTopBar } from "@/components/practice/PracticeTopBar";
import { PracticeQuestionCard } from "@/components/practice/PracticeQuestionCard";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Spinner } from "@/components/ui/Feedback";
import { Kbd } from "@/components/ui/Kbd";
import { BookOpen, ChevronLeft, ChevronRight, HelpCircle } from "lucide-react";

const EMPTY_ANSWERS: Record<string, string> = {};

const PracticePassageDrawer = dynamic(
  () =>
    import("@/components/practice/PracticePassageDrawer").then(
      (m) => m.PracticePassageDrawer
    ),
  { ssr: false }
);

const PracticeAnswerSheetDrawer = dynamic(
  () =>
    import("@/components/practice/PracticeAnswerSheetDrawer").then(
      (m) => m.PracticeAnswerSheetDrawer
    ),
  { ssr: false }
);

const KeyboardShortcutsModal = dynamic(
  () => import("@/components/KeyboardShortcutsModal"),
  { ssr: false }
);

function PracticeContent() {
  const searchParams = useSearchParams();
  const examId = searchParams.get("id");

  const { fontSize, lineHeight, updateFontSize, cycleLineHeight } =
    useReaderPrefs();
  const session = usePracticeSession(examId);

  const {
    exam,
    passages,
    questions,
    loading,
    currentIndex,
    navTransition,
    userAnswers,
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
    navigateTo,
    navigateBy,
    handleJumpToQuestion,
    handleJumpToFirstUnanswered,
    handleResetPractice,
    handleSelectOption,
    handleToggleFav,
    handleSaveNote,
  } = session;

  const [hasOpenedPassageSheet, setHasOpenedPassageSheet] = useState(false);
  const [hasOpenedAnswerSheet, setHasOpenedAnswerSheet] = useState(false);
  const [hasOpenedShortcuts, setHasOpenedShortcuts] = useState(false);

  useEffect(() => {
    if (showPassageSheet) setHasOpenedPassageSheet(true);
  }, [showPassageSheet]);
  useEffect(() => {
    if (showAnswerSheet) setHasOpenedAnswerSheet(true);
  }, [showAnswerSheet]);
  useEffect(() => {
    if (showShortcutsModal) setHasOpenedShortcuts(true);
  }, [showShortcutsModal]);

  const prewarmPassageDrawer = useCallback(() => {
    void import("@/components/practice/PracticePassageDrawer").catch(() => {});
  }, []);

  // Fast idle-prewarm all dynamic drawers/modals once exam content is ready (zero DOM cost, instant first-tap)
  useEffect(() => {
    if (loading || questions.length === 0 || typeof window === "undefined") return;
    const prewarm = () => {
      void import("@/components/practice/PracticeAnswerSheetDrawer").catch(() => {});
      void import("@/components/practice/PracticePassageDrawer").catch(() => {});
      void import("@/components/KeyboardShortcutsModal").catch(() => {});
    };
    type IdleWindow = Window & {
      requestIdleCallback?: (cb: () => void, opts?: { timeout?: number }) => number;
      cancelIdleCallback?: (id: number) => void;
    };
    const w = window as IdleWindow;
    if (typeof w.requestIdleCallback === "function") {
      const id = w.requestIdleCallback(prewarm, { timeout: 350 });
      return () => w.cancelIdleCallback?.(id);
    }
    const timer = setTimeout(prewarm, 250);
    return () => clearTimeout(timer);
  }, [loading, questions.length]);

  const handleSwipePrev = useCallback(() => navigateBy(-1), [navigateBy]);
  const handleSwipeNext = useCallback(() => navigateBy(1), [navigateBy]);

  const {
    swipeTargetRef,
    handleSwipeTouchStart,
    handleSwipeTouchMove,
    handleSwipeTouchEnd,
    handleSwipeTouchCancel,
  } = useQuestionSwipe({
    disabled:
      loading ||
      showAnswerSheet ||
      showPassageSheet ||
      showShortcutsModal ||
      practiceMobileTab !== "question",
    canGoPrev: currentIndex > 0,
    canGoNext: currentIndex < questions.length - 1,
    onPrev: handleSwipePrev,
    onNext: handleSwipeNext,
  });

  const { totalQuestions, answeredCount, currentScore, accuracy, progressPercent } =
    useMemo(
      () => computePracticeStats(questions, userAnswers),
      [questions, userAnswers]
    );

  const currentQ = questions[currentIndex] || questions[0] || null;
  const currentQId = currentQ?.id || "";

  const relatedPassage = useMemo(() => {
    if (!currentQ) return null;
    return currentQ.passage_id
      ? passages.find((p) => p.id === currentQ.passage_id) || passages[0] || null
      : passages[0] || null;
  }, [currentQ, passages]);

  const relatedPassageList = useMemo(
    () => (relatedPassage ? [relatedPassage] : []),
    [relatedPassage]
  );

  const handleReturnToQuestions = useCallback(() => {
    setPracticeMobileTab("question");
  }, [setPracticeMobileTab]);

  const handleOpenPassageDrawer = useCallback(() => {
    setShowPassageSheet(true);
  }, [setShowPassageSheet]);

  const handleCardSelectOption = useCallback(
    (key: string) => handleSelectOption(key, currentIndex),
    [handleSelectOption, currentIndex]
  );

  const handleCardSaveNote = useCallback(
    (noteText: string) => {
      if (currentQId) handleSaveNote(noteText, currentQId);
    },
    [handleSaveNote, currentQId]
  );

  if (!examId) {
    return (
      <Card className="py-16 text-center space-y-4">
        <p className="text-fg-muted text-sm">缺少试卷 ID 参数</p>
        <Link
          href="/"
          className="inline-flex px-4 py-2 bg-primary text-primary-fg rounded-xl text-xs font-semibold"
        >
          返回真题大厅
        </Link>
      </Card>
    );
  }

  if (loading) {
    return (
      <div className="py-24 flex flex-col items-center justify-center gap-3 text-fg-muted">
        <Spinner className="w-8 h-8" />
        <p className="font-medium text-sm">正在加载试卷...</p>
      </div>
    );
  }

  if (!questions.length || !currentQ) {
    return (
      <Card className="py-16 text-center space-y-4">
        <p className="text-fg-muted text-sm">该试卷暂无题目</p>
        <Link
          href="/"
          className="inline-flex px-4 py-2 bg-primary text-primary-fg rounded-xl text-sm font-semibold"
        >
          返回真题大厅
        </Link>
      </Card>
    );
  }

  const questionMotionClass =
    navTransition.dir === "next"
      ? "animate-q-slide-next"
      : navTransition.dir === "prev"
        ? "animate-q-slide-prev"
        : "";

  const cycleFontSize = () => {
    updateFontSize((prev) => (prev < 17 ? 17 : prev < 19 ? 19 : 15));
  };

  const leftPane = relatedPassage ? (
    <PassageReaderPane
      passages={relatedPassageList}
      activePassageId={activePassageId}
      questions={questions}
      answers={EMPTY_ANSWERS}
      focusedIndex={-1}
      isZenMode={isZenMode}
      visibleOnMobile={practiceMobileTab === "passage"}
      onReturnToQuestions={handleReturnToQuestions}
      returnLabel={
        practiceMobileTab === "passage"
          ? `查看题目作答 (${currentIndex + 1}/${questions.length})`
          : "查看题目作答"
      }
      fontSize={fontSize}
      lineHeight={lineHeight}
      onUpdateFontSize={updateFontSize}
      onCycleLineHeight={cycleLineHeight}
      containerRef={passageContainerRef}
    />
  ) : null;

  const rightPane = (
    <div
      className={`${
        practiceMobileTab === "question" ? "block animate-tab-fade-in lg:animate-none" : "hidden"
      } ${
        isZenMode
          ? "lg:flex lg:flex-col lg:justify-between lg:h-[calc(100dvh-5.5rem)]"
          : "lg:block space-y-5"
      }`}
    >
      <div
        className={
          isZenMode
            ? "lg:flex-1 lg:min-h-0 lg:overflow-y-auto lg:overscroll-contain lg:pr-1 space-y-5 overflow-x-clip"
            : "space-y-5 overflow-x-clip"
        }
      >
        <div
          ref={swipeTargetRef}
          onTouchStart={handleSwipeTouchStart}
          onTouchMove={handleSwipeTouchMove}
          onTouchEnd={handleSwipeTouchEnd}
          onTouchCancel={handleSwipeTouchCancel}
          className="touch-pan-y"
        >
          <div key={`${currentQ.id}-${navTransition.seq}`} className={questionMotionClass}>
            <PracticeQuestionCard
              question={currentQ}
              index={currentIndex}
              hasPassage={Boolean(relatedPassage)}
              selectedAnswer={userAnswers[currentQ.id]}
              isFavorited={favoriteIds.has(currentQ.id)}
              noteValue={editingNotes[currentQ.id] || ""}
              onOpenPassageDrawer={handleOpenPassageDrawer}
              onPrewarmPassageDrawer={prewarmPassageDrawer}
              onToggleFavorite={handleToggleFav}
              onSelectOption={handleCardSelectOption}
              onSaveNote={handleCardSaveNote}
            />
          </div>
        </div>
      </div>

      <div
        className={`flex items-center justify-between gap-3 ${
          isZenMode ? "pt-3 lg:shrink-0 lg:border-t lg:border-border/60" : "pt-2"
        }`}
      >
        <Button
          variant="secondary"
          onClick={() => navigateTo(currentIndex - 1)}
          disabled={currentIndex === 0}
          className="flex-1 sm:flex-none"
        >
          <ChevronLeft className="w-4 h-4" />
          <span>上一题</span>
          <Kbd className="hidden lg:inline-flex">←</Kbd>
        </Button>

        <span className="text-xs font-mono tabular-nums font-bold text-fg-muted sm:hidden">
          {currentIndex + 1} / {questions.length}
        </span>

        <Button
          onClick={() => navigateTo(currentIndex + 1)}
          disabled={currentIndex === questions.length - 1}
          className="flex-1 sm:flex-none"
        >
          <span>下一题</span>
          <Kbd variant="onPrimary" className="hidden lg:inline-flex">
            →
          </Kbd>
          <ChevronRight className="w-4 h-4" />
        </Button>
      </div>
    </div>
  );

  const tabPillContent = (
    <div className="relative grid grid-cols-2 items-center bg-surface-2 p-1 rounded-xl border border-border shadow-1">
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute top-1 bottom-1 left-1 w-[calc(50%-0.25rem)] rounded-lg bg-surface shadow-1 transition-transform duration-250 ease-spring ${
          practiceMobileTab === "question" ? "translate-x-full" : "translate-x-0"
        }`}
      />
      <button
        type="button"
        onClick={() => setPracticeMobileTab("passage")}
        className={`relative z-10 min-h-[38px] py-2 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition-colors duration-200 ${
          practiceMobileTab === "passage" ? "text-primary" : "text-fg-muted"
        }`}
      >
        <BookOpen className="w-3.5 h-3.5" />
        <span>阅读篇章材料</span>
      </button>
      <button
        type="button"
        onClick={() => setPracticeMobileTab("question")}
        className={`relative z-10 min-h-[38px] py-2 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition-colors duration-200 ${
          practiceMobileTab === "question" ? "text-primary" : "text-fg-muted"
        }`}
      >
        <HelpCircle className="w-3.5 h-3.5" />
        <span>
          本题研习 ({currentIndex + 1}/{questions.length})
        </span>
      </button>
    </div>
  );

  const mobileTabSwitcher = relatedPassage
    ? isZenMode
      ? <div className="lg:hidden">{tabPillContent}</div>
      : (
        <div className="lg:hidden sticky top-16 z-sticky -mx-4 px-4 sm:-mx-6 sm:px-6 py-1.5 bg-bg/80 backdrop-blur-md border-b border-border/50 no-print">
          {tabPillContent}
        </div>
      )
    : null;

  return (
    <div
      className={`space-y-6 animate-in fade-in duration-200 pb-6 ${
        isZenMode ? "lg:pb-2" : "lg:pb-0"
      }`}
    >
      {isZenMode ? (
        <div className="sticky top-0 z-sticky -mx-4 px-4 sm:-mx-6 sm:px-6 pt-2 pb-1.5 bg-bg/80 backdrop-blur-md border-b border-border/50 lg:border-b-0 lg:bg-transparent lg:backdrop-blur-none lg:mx-0 lg:px-0 lg:top-2 lg:py-0 space-y-2 lg:space-y-0 no-print">
          <ZenFloatingBar
            sticky={false}
            modeLabel="专注模式"
            title={exam?.title}
            metaText={`题号 ${currentIndex + 1} / ${questions.length} · 正确率 ${accuracy}%`}
            mobileCompactText={`专注 · ${currentIndex + 1}/${questions.length}`}
            onOpenAnswerSheet={() => setShowAnswerSheet(true)}
            answerSheetLabel="答题卡"
            onOpenShortcuts={() => setShowShortcutsModal(true)}
            onExitZen={() => setIsZenMode(false)}
          />
          {mobileTabSwitcher}
        </div>
      ) : (
        <>
          <PracticeTopBar
            exam={exam}
            currentIndex={currentIndex}
            totalQuestions={totalQuestions}
            answeredCount={answeredCount}
            progressPercent={progressPercent}
            currentScore={currentScore}
            accuracy={accuracy}
            isZenMode={isZenMode}
            fontSize={fontSize}
            onToggleZen={() => setIsZenMode((p) => !p)}
            onOpenShortcuts={() => setShowShortcutsModal(true)}
            onOpenAnswerSheet={() => setShowAnswerSheet(true)}
            onResetPractice={handleResetPractice}
            onCycleFontSize={cycleFontSize}
          />
          {mobileTabSwitcher}
        </>
      )}

      {relatedPassage ? (
        <SplitPane
          storageKey="enway_split_ratio_practice"
          defaultRatio={60}
          isZenMode={isZenMode}
          leftPane={leftPane}
          rightPane={rightPane}
        />
      ) : (
        <div className="max-w-3xl mx-auto">{rightPane}</div>
      )}

      {(showPassageSheet || hasOpenedPassageSheet) && (
        <PracticePassageDrawer
          open={showPassageSheet}
          onClose={() => setShowPassageSheet(false)}
          passage={relatedPassage}
          currentIndex={currentIndex}
          fontSize={fontSize}
          lineHeight={lineHeight}
          onUpdateFontSize={updateFontSize}
        />
      )}

      {(showAnswerSheet || hasOpenedAnswerSheet) && (
        <PracticeAnswerSheetDrawer
          open={showAnswerSheet}
          onClose={() => setShowAnswerSheet(false)}
          questions={questions}
          answers={userAnswers}
          currentIndex={currentIndex}
          answeredCount={answeredCount}
          currentScore={currentScore}
          accuracy={accuracy}
          onJump={handleJumpToQuestion}
          onJumpFirstUnanswered={handleJumpToFirstUnanswered}
        />
      )}

      {(showShortcutsModal || hasOpenedShortcuts) && (
        <KeyboardShortcutsModal
          isOpen={showShortcutsModal}
          onClose={() => setShowShortcutsModal(false)}
        />
      )}
    </div>
  );
}

export default function PracticePage() {
  return (
    <Suspense
      fallback={
        <div className="py-24 flex flex-col items-center justify-center gap-3 text-fg-muted">
          <Spinner className="w-8 h-8" />
          <p className="text-sm font-medium">正在初始化...</p>
        </div>
      }
    >
      <PracticeContent />
    </Suspense>
  );
}
