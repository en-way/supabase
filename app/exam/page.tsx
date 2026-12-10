"use client";

import { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import dynamic from "next/dynamic";
import { useSearchParams } from "next/navigation";
import { normalizeOptions } from "@/lib/storage/local";
import {
  useExamSession,
  useExamRemainingSeconds,
  formatExamTimer,
  type ExamTimerStore,
} from "@/hooks/useExamSession";
import { useReaderPrefs } from "@/hooks/useReaderPrefs";
import SplitPane from "@/components/SplitPane";
import { PassageReaderPane } from "@/components/reader/PassageReaderPane";
import { AnswerSheetSections } from "@/components/reader/AnswerSheetSections";
import { ZenFloatingBar } from "@/components/reader/ZenFloatingBar";
import { ExamTopBar } from "@/components/exam/ExamTopBar";
import { ExamQuestionCard } from "@/components/exam/ExamQuestionCard";
import { TimeUpLockBanner } from "@/components/exam/TimeUpLockBanner";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Spinner } from "@/components/ui/Feedback";
import { Kbd } from "@/components/ui/Kbd";
import {
  BookOpen,
  FileText,
  Keyboard,
  ListOrdered,
  Send,
} from "lucide-react";

const EMPTY_ANSWERS: Record<string, string> = {};

const ExamResultSummary = dynamic(
  () => import("@/components/exam/ExamResultSummary"),
  { ssr: false }
);

const ExamAnswerSheetDrawer = dynamic(
  () =>
    import("@/components/exam/ExamAnswerSheetDrawer").then(
      (m) => m.ExamAnswerSheetDrawer
    ),
  { ssr: false }
);

const ExamSubmitReviewSheet = dynamic(
  () =>
    import("@/components/exam/ExamSubmitReviewSheet").then(
      (m) => m.ExamSubmitReviewSheet
    ),
  { ssr: false }
);

const KeyboardShortcutsModal = dynamic(
  () => import("@/components/KeyboardShortcutsModal"),
  { ssr: false }
);

const ExamPrintBar = dynamic(() => import("@/components/exam/ExamPrintBar"), {
  ssr: false,
});

function ExamTimerText({ timerStore }: { timerStore: ExamTimerStore }) {
  const remainingSeconds = useExamRemainingSeconds(timerStore);
  return <>{formatExamTimer(remainingSeconds)}</>;
}

function ExamContent() {
  const searchParams = useSearchParams();
  const examId = searchParams.get("id");
  const modeParam = searchParams.get("mode");

  const { fontSize, lineHeight, updateFontSize, cycleLineHeight } =
    useReaderPrefs();
  const session = useExamSession(examId, modeParam);

  const {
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
    showPrintAnswers,
    setShowPrintAnswers,
    hasActiveDraft,
    focusedIndex,
    setFocusedIndex,
    mobileTab,
    setMobileTab,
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
  } = session;

  const [hasOpenedMobileSheet, setHasOpenedMobileSheet] = useState(false);
  const [hasOpenedSubmitSheet, setHasOpenedSubmitSheet] = useState(false);
  const [hasOpenedShortcuts, setHasOpenedShortcuts] = useState(false);

  useEffect(() => {
    if (showMobileAnswerSheet) setHasOpenedMobileSheet(true);
  }, [showMobileAnswerSheet]);
  useEffect(() => {
    if (showSubmitReviewSheet) setHasOpenedSubmitSheet(true);
  }, [showSubmitReviewSheet]);
  useEffect(() => {
    if (showShortcutsModal) setHasOpenedShortcuts(true);
  }, [showShortcutsModal]);

  const prewarmAnswerSheet = useCallback(() => {
    void import("@/components/exam/ExamAnswerSheetDrawer").catch(() => {});
  }, []);
  const prewarmSubmitSheet = useCallback(() => {
    void import("@/components/exam/ExamSubmitReviewSheet").catch(() => {});
  }, []);

  // Fast idle-prewarm all dynamic drawers/modals once exam paper is ready (zero DOM cost, instant first-tap)
  useEffect(() => {
    if (loading || !exam || isPrintMode || typeof window === "undefined") return;
    const prewarm = () => {
      void import("@/components/exam/ExamAnswerSheetDrawer").catch(() => {});
      void import("@/components/exam/ExamSubmitReviewSheet").catch(() => {});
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
  }, [loading, exam, isPrintMode]);

  const activePassageIsCloze = useMemo(() => {
    if (isPrintMode) return true;
    const active = passages.find((p) => p.id === activePassageId) || passages[0];
    if (!active) return false;
    return (
      active.title.includes("Use of English") ||
      active.title.includes("完型") ||
      active.content.includes("[1]")
    );
  }, [isPrintMode, passages, activePassageId]);

  const optionsByQuestionId = useMemo(() => {
    const map = new Map<string, ReturnType<typeof normalizeOptions>>();
    for (const q of questions) {
      map.set(q.id, normalizeOptions(q.options));
    }
    return map;
  }, [questions]);

  const unansweredQuestions = useMemo(
    () =>
      questions
        .map((q, idx) => ({ id: q.id, num: idx + 1, idx }))
        .filter((item) => !answers[item.id]),
    [questions, answers]
  );

  const handleReturnToQuestions = useCallback(() => {
    setMobileTab("questions");
  }, [setMobileTab]);

  const handleCardSelectAnswer = useCallback(
    (questionId: string, key: string, idx: number) => {
      setFocusedIndex(idx);
      handleSelectAnswer(questionId, key);
    },
    [setFocusedIndex, handleSelectAnswer]
  );

  const handleInspectPassage = useCallback(
    (passageId: string) => {
      setActivePassageId(passageId);
      setMobileTab("passage");
    },
    [setActivePassageId, setMobileTab]
  );

  const setCardRef = useCallback(
    (questionId: string, el: HTMLDivElement | null) => {
      questionRefs.current[questionId] = el;
    },
    [questionRefs]
  );

  const handleInlineSheetJump = useCallback(
    (idx: number) => jumpToQuestionIndex(idx, false),
    [jumpToQuestionIndex]
  );

  const handleDrawerSheetJump = useCallback(
    (idx: number) => jumpToQuestionIndex(idx, true),
    [jumpToQuestionIndex]
  );

  if (loading) {
    return (
      <div className="py-24 flex flex-col items-center justify-center gap-3 text-fg-muted">
        <Spinner className="w-8 h-8" />
        <p className="font-semibold text-sm">正在加载全真考卷数据与答题卡...</p>
      </div>
    );
  }

  if (!exam) {
    return (
      <Card className="py-16 text-center space-y-4">
        <p className="text-danger font-bold">考卷不存在或已被下架</p>
        <Link
          href="/"
          className="inline-flex items-center justify-center px-4 py-2 rounded-xl bg-primary text-primary-fg text-sm font-semibold"
        >
          返回真题大厅
        </Link>
      </Card>
    );
  }

  const answeredCount = Object.keys(answers).length;
  const totalExamQuestions = questions.length;
  const examCorrectCount =
    isSubmitted && result?.answers
      ? Object.values(result.answers).filter((a) => a?.isCorrect).length
      : 0;
  const examAccuracy =
    totalExamQuestions > 0 && isSubmitted
      ? Math.round((examCorrectCount / totalExamQuestions) * 100)
      : 0;

  const leftPane = (
    <PassageReaderPane
      passages={passages}
      activePassageId={activePassageId}
      onSelectPassage={setActivePassageId}
      questions={questions}
      answers={activePassageIsCloze ? answers : EMPTY_ANSWERS}
      focusedIndex={activePassageIsCloze ? focusedIndex : -1}
      onBlankClick={handleBlankClick}
      isSubmitted={isSubmitted}
      isPrintMode={isPrintMode}
      isZenMode={isZenMode}
      visibleOnMobile={mobileTab === "passage" || isSubmitted || isPrintMode}
      onReturnToQuestions={handleReturnToQuestions}
      returnLabel={
        mobileTab === "passage"
          ? `返回答卷 (${answeredCount}/${questions.length})`
          : "返回答卷"
      }
      fontSize={fontSize}
      lineHeight={lineHeight}
      onUpdateFontSize={updateFontSize}
      onCycleLineHeight={cycleLineHeight}
      containerRef={passageContainerRef}
    />
  );

  const rightPane = (
    <div
      ref={questionListContainerRef}
      className={`${
        mobileTab === "questions" || isSubmitted || isPrintMode
          ? "block animate-tab-fade-in lg:animate-none"
          : "hidden"
      } lg:block w-full space-y-6 pb-28 lg:pb-2 ${
        !isPrintMode
          ? isZenMode
            ? "lg:max-h-[calc(100dvh-5.5rem)] lg:overflow-y-auto lg:overscroll-contain lg:pr-1.5"
            : "lg:max-h-[calc(100dvh-11rem)] lg:overflow-y-auto lg:overscroll-contain lg:pr-1.5"
          : ""
      }`}
    >
      {questions.map((q, idx) => (
        <ExamQuestionCard
          key={q.id}
          question={q}
          index={idx}
          options={optionsByQuestionId.get(q.id) || []}
          userAns={answers[q.id]}
          isFocused={idx === focusedIndex}
          isSubmitted={isSubmitted}
          isTimeUp={isTimeUp}
          isPrintMode={isPrintMode}
          showPrintAnswers={showPrintAnswers}
          hasActiveDraft={hasActiveDraft}
          hasPassages={passages.length > 0}
          onFocus={setFocusedIndex}
          onSelectAnswer={handleCardSelectAnswer}
          onInspectPassage={handleInspectPassage}
          setCardRef={setCardRef}
        />
      ))}

      {/* Inline Answer Sheet Overview */}
      <Card className="p-5 sm:p-6 space-y-5 no-print">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-border text-xs">
          <div>
            <span className="font-bold text-sm text-fg">
              答题卡总览 ({answeredCount} / {questions.length})
            </span>
            <span className="text-fg-subtle ml-2">点击题号快速定位到对应试题</span>
          </div>
          {!isSubmitted && answeredCount < questions.length && (
            <Button
              variant="secondary"
              size="sm"
              onClick={scrollToFirstUnanswered}
              className="self-start sm:self-auto"
            >
              定位首道未答题
            </Button>
          )}
        </div>

        <AnswerSheetSections
          questions={questions}
          answers={answers}
          activeIndex={focusedIndex}
          showCorrectness={isSubmitted}
          onJump={handleInlineSheetJump}
          buttonSize="compact"
        />
      </Card>
    </div>
  );

  const tabPillContent = (
    <div className="relative grid grid-cols-2 items-center bg-surface-2 p-1 rounded-xl border border-border shadow-1">
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute top-1 bottom-1 left-1 w-[calc(50%-0.25rem)] rounded-lg bg-surface shadow-1 transition-transform duration-250 ease-spring ${
          mobileTab === "questions" ? "translate-x-full" : "translate-x-0"
        }`}
      />
      <button
        type="button"
        onClick={() => setMobileTab("passage")}
        className={`relative z-10 py-2 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition-colors duration-200 ${
          mobileTab === "passage" ? "text-primary" : "text-fg-muted"
        }`}
      >
        <BookOpen className="w-3.5 h-3.5" />
        <span>阅读材料 ({passages.length})</span>
      </button>
      <button
        type="button"
        onClick={() => setMobileTab("questions")}
        className={`relative z-10 py-2 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition-colors duration-200 ${
          mobileTab === "questions" ? "text-primary" : "text-fg-muted"
        }`}
      >
        <FileText className="w-3.5 h-3.5" />
        <span>
          试卷作答 ({answeredCount}/{questions.length})
        </span>
      </button>
    </div>
  );

  const mobileTabSwitcher =
    passages.length > 0 && !isSubmitted && !isPrintMode
      ? isZenMode
        ? <div className="lg:hidden">{tabPillContent}</div>
        : (
          <div className="lg:hidden sticky top-16 z-sticky -mx-4 px-4 sm:-mx-6 sm:px-6 py-1.5 bg-bg/80 backdrop-blur-md border-b border-border/50 no-print">
            {tabPillContent}
          </div>
        )
      : null;

  return (
    <div className="space-y-6 pb-24 lg:pb-6 animate-in fade-in duration-200">
      {isZenMode && !isPrintMode ? (
        <div className="sticky top-0 z-sticky -mx-4 px-4 sm:-mx-6 sm:px-6 pt-2 pb-1.5 bg-bg/80 backdrop-blur-md border-b border-border/50 lg:border-b-0 lg:bg-transparent lg:backdrop-blur-none lg:mx-0 lg:px-0 lg:top-2 lg:py-0 space-y-2 lg:space-y-0 no-print">
          <ZenFloatingBar
            sticky={false}
            modeLabel="专注考场"
            title={exam.title}
            metaText={
              <>
                <ExamTimerText timerStore={timerStore} /> · 已答 {answeredCount}/{questions.length} 题
              </>
            }
            mobileCompactText={
              <>
                <ExamTimerText timerStore={timerStore} /> · {answeredCount}/{questions.length}
              </>
            }
            onOpenAnswerSheet={() => setShowMobileAnswerSheet(true)}
            answerSheetLabel={`${answeredCount}/${questions.length}`}
            disableAnswerSheet={isTimeUp}
            onOpenShortcuts={() => setShowShortcutsModal(true)}
            onExitZen={() => setIsZenMode(false)}
          />
          {mobileTabSwitcher}
        </div>
      ) : (
        <ExamTopBar
          exam={exam}
          isPrintMode={isPrintMode}
          isSubmitted={isSubmitted}
          isTimeUp={isTimeUp}
          result={result}
          examAccuracy={examAccuracy}
          answeredCount={answeredCount}
          totalQuestions={totalExamQuestions}
          timerStore={timerStore}
          isZenMode={isZenMode}
          onToggleZen={() => setIsZenMode((p) => !p)}
          onOpenShortcuts={() => setShowShortcutsModal(true)}
          onOpenAnswerSheet={() => setShowMobileAnswerSheet(true)}
          onRequestSubmit={() => handleSubmit(false)}
          onRetake={handleRetake}
        />
      )}

      <TimeUpLockBanner visible={isTimeUp && !isSubmitted && !isPrintMode} />

      {isPrintMode && (
        <ExamPrintBar
          exam={exam}
          showPrintAnswers={showPrintAnswers}
          onTogglePrintAnswers={setShowPrintAnswers}
          hasActiveDraft={hasActiveDraft}
        />
      )}

      {isSubmitted && result && reportOnlyMode && !isPrintMode ? (
        <ExamResultSummary
          standalone
          exam={exam}
          result={result}
          questions={questions}
          totalQuestions={questions.length}
          onEnterReview={() => {
            setReportOnlyMode(false);
            window.scrollTo({ top: 0, behavior: "smooth" });
          }}
          onRetake={handleRetake}
        />
      ) : (
        <>
          {isSubmitted && result && (
            <ExamResultSummary
              exam={exam}
              result={result}
              questions={questions}
              totalQuestions={questions.length}
            />
          )}

          {!isSubmitted && !isPrintMode && (
            <div className="hidden lg:flex items-center justify-between px-3.5 py-2 bg-surface-2/80 border border-border rounded-xl text-xs text-fg-muted no-print">
              <div className="flex items-center gap-2">
                <Keyboard className="w-3.5 h-3.5 text-fg-subtle" />
                <span className="font-semibold text-fg">键盘快捷键：</span>
                <span className="flex items-center gap-1">
                  键入 <Kbd>A</Kbd> <Kbd>B</Kbd> <Kbd>C</Kbd> <Kbd>D</Kbd> 瞬选答案，方向键{" "}
                  <Kbd>←</Kbd> <Kbd>→</Kbd> 切题
                </span>
              </div>
              <span className="text-[11px] text-fg-subtle font-mono tabular-nums">
                当前聚焦：第 {focusedIndex + 1} 题
              </span>
            </div>
          )}

          {!isZenMode && mobileTabSwitcher}

          {isPrintMode ? (
            <div className="max-w-4xl mx-auto space-y-8">
              {leftPane}
              {rightPane}
            </div>
          ) : passages.length > 0 ? (
            <SplitPane
              storageKey="enway_split_ratio_exam"
              defaultRatio={55}
              isZenMode={isZenMode}
              leftPane={leftPane}
              rightPane={rightPane}
            />
          ) : (
            <div className="max-w-3xl mx-auto">{rightPane}</div>
          )}

          {!isSubmitted && !isPrintMode && (
            <div className="lg:hidden fixed bottom-0 left-0 right-0 z-nav bg-surface/80 backdrop-blur-md border-t border-border px-4 py-2.5 pb-[max(0.75rem,env(safe-area-inset-bottom))] shadow-2 flex items-center justify-between gap-3 no-print">
              <Button
                variant="secondary"
                size="sm"
                onClick={() => setShowMobileAnswerSheet(true)}
                onTouchStart={prewarmAnswerSheet}
                onPointerEnter={prewarmAnswerSheet}
                disabled={isTimeUp}
              >
                <ListOrdered className="w-4 h-4 text-primary" />
                <span className="font-mono tabular-nums">
                  答题卡 ({answeredCount}/{questions.length})
                </span>
              </Button>

              <div className="flex items-center gap-2">
                {passages.length > 0 && (
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() =>
                      setMobileTab(mobileTab === "questions" ? "passage" : "questions")
                    }
                  >
                    <BookOpen className="w-3.5 h-3.5" />
                    <span>{mobileTab === "questions" ? "看原文" : "看试题"}</span>
                  </Button>
                )}

                <Button
                  size="sm"
                  onClick={() => handleSubmit(false)}
                  onTouchStart={prewarmSubmitSheet}
                  onPointerEnter={prewarmSubmitSheet}
                  disabled={isTimeUp}
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>{isTimeUp ? "交卷中" : "交卷"}</span>
                </Button>
              </div>
            </div>
          )}
        </>
      )}

      {(showMobileAnswerSheet || hasOpenedMobileSheet) && (
        <ExamAnswerSheetDrawer
          open={showMobileAnswerSheet}
          onClose={() => setShowMobileAnswerSheet(false)}
          questions={questions}
          answers={answers}
          focusedIndex={focusedIndex}
          isSubmitted={isSubmitted}
          isTimeUp={isTimeUp}
          answeredCount={answeredCount}
          onJump={handleDrawerSheetJump}
          onScrollToFirstUnanswered={scrollToFirstUnanswered}
          onSubmitNow={() => {
            setShowMobileAnswerSheet(false);
            handleSubmit(false);
          }}
        />
      )}

      {(showSubmitReviewSheet || hasOpenedSubmitSheet) && (
        <ExamSubmitReviewSheet
          open={showSubmitReviewSheet}
          onClose={() => setShowSubmitReviewSheet(false)}
          answeredCount={answeredCount}
          totalQuestions={questions.length}
          unansweredQuestions={unansweredQuestions}
          onJumpToQuestion={(idx) => {
            setShowSubmitReviewSheet(false);
            jumpToQuestionIndex(idx, true);
          }}
          onConfirmSubmit={() => executeSubmit(false)}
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

export default function ExamPage() {
  return (
    <Suspense
      fallback={
        <div className="py-24 flex flex-col items-center justify-center gap-3 text-fg-muted">
          <Spinner className="w-8 h-8" />
          <p className="font-semibold text-sm">正在载入全真考场环境...</p>
        </div>
      }
    >
      <ExamContent />
    </Suspense>
  );
}
