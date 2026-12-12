"use client";

import React, { memo, useCallback } from "react";
import type { QuestionRecord } from "@/types/exam";
import type { normalizeOptions } from "@/lib/storage";
import { QuestionOptionList } from "@/components/reader/QuestionOptionList";
import { Badge } from "@/components/ui/Badge";
import { Card } from "@/components/ui/Card";
import { BookOpen, CheckCircle2, HelpCircle, XCircle } from "lucide-react";

export interface ExamQuestionCardProps {
  question: QuestionRecord;
  index: number;
  options: ReturnType<typeof normalizeOptions>;
  userAns?: string;
  isFocused: boolean;
  isSubmitted: boolean;
  isTimeUp: boolean;
  isPrintMode: boolean;
  showPrintAnswers: boolean;
  hasActiveDraft: boolean;
  hasPassages: boolean;
  onFocus: (idx: number) => void;
  onSelectAnswer: (questionId: string, key: string, idx: number) => void;
  onInspectPassage: (passageId: string) => void;
  setCardRef: (questionId: string, el: HTMLDivElement | null) => void;
}

export const ExamQuestionCard = memo(function ExamQuestionCard({
  question: q,
  index: idx,
  options,
  userAns,
  isFocused,
  isSubmitted,
  isTimeUp,
  isPrintMode,
  showPrintAnswers,
  hasActiveDraft,
  hasPassages,
  onFocus,
  onSelectAnswer,
  onInspectPassage,
  setCardRef,
}: ExamQuestionCardProps) {
  const isQAnswered = Boolean(userAns);
  const isQCorrect = userAns === q.correct_answer;

  const handleCardClick = useCallback(() => {
    onFocus(idx);
  }, [onFocus, idx]);

  const handleOptionSelect = useCallback(
    (key: string) => {
      onSelectAnswer(q.id, key, idx);
    },
    [onSelectAnswer, q.id, idx]
  );

  const handleRef = useCallback(
    (el: HTMLDivElement | null) => {
      setCardRef(q.id, el);
    },
    [setCardRef, q.id]
  );

  return (
    <div
      ref={handleRef}
      className={isPrintMode ? "scroll-mt-40 lg:scroll-mt-44" : "scroll-mt-40 lg:scroll-mt-44 cv-auto"}
    >
      <Card
        onClick={handleCardClick}
        className={`p-5 sm:p-6 transition-[border-color,background-color] duration-150 print-card cursor-pointer ${
          isSubmitted
            ? isQCorrect
              ? "border-success/40 bg-success-soft/30"
              : "border-danger/40 bg-danger-soft/30"
            : isFocused
              ? "border-primary ring-1 ring-primary"
              : isQAnswered
                ? "bg-surface-2/40"
                : "hover:border-primary/40"
        }`}
      >
        <div className="flex items-center justify-between gap-2 mb-3.5">
          <div className="flex items-center gap-2">
            <span
              className={`w-6 h-6 rounded-lg text-xs font-bold font-mono tabular-nums flex items-center justify-center ${
                isFocused
                  ? "bg-primary text-primary-fg"
                  : "bg-surface-2 text-fg-muted"
              }`}
            >
              {idx + 1}
            </span>
            <span className="text-xs text-fg-subtle font-medium">
              分值：{q.points} 分
            </span>
            {isFocused && (
              <Badge tone="primary" className="text-[10px] font-mono">
                当前答题
              </Badge>
            )}
          </div>

          {q.passage_id && hasPassages && !isSubmitted && (
            <button
              type="button"
              data-no-swipe="true"
              onClick={(e) => {
                e.stopPropagation();
                if (q.passage_id) onInspectPassage(q.passage_id);
              }}
              className="lg:hidden min-h-[36px] text-xs font-semibold text-primary bg-primary-soft border border-primary/25 px-3 py-1.5 rounded-lg inline-flex items-center gap-1.5 active:scale-[0.97] transition-transform shrink-0 whitespace-nowrap"
            >
              <BookOpen className="w-3.5 h-3.5 shrink-0" />
              <span>查阅篇章</span>
            </button>
          )}

          {isSubmitted && (
            <div className="flex items-center gap-1.5 text-xs font-bold no-print">
              {isQCorrect ? (
                <span className="text-success flex items-center gap-1">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>正确 (+{q.points}分)</span>
                </span>
              ) : (
                <span className="text-danger flex items-center gap-1">
                  <XCircle className="w-3.5 h-3.5" />
                  <span>选错 (正确: {q.correct_answer})</span>
                </span>
              )}
            </div>
          )}
        </div>

        <h4 className="text-sm sm:text-base font-bold text-fg mb-4 leading-relaxed">
          {q.stem}
        </h4>

        <QuestionOptionList
          options={options}
          selectedAnswer={userAns}
          correctAnswer={q.correct_answer}
          showResult={isSubmitted}
          disabled={isSubmitted || isTimeUp || isPrintMode}
          onSelect={handleOptionSelect}
        />

        {((isSubmitted && q.explanation) ||
          (isPrintMode &&
            showPrintAnswers &&
            !hasActiveDraft &&
            (q.explanation || q.correct_answer))) && (
          <div
            className={`mt-4 p-4 rounded-xl bg-surface-2/80 border border-border text-xs text-fg space-y-1 ${
              isPrintMode && showPrintAnswers ? "" : "no-print"
            }`}
          >
            <div className="flex items-center gap-1.5 font-bold text-fg">
              <HelpCircle className="w-3.5 h-3.5 text-primary" />
              <span>考点精析 · 正确答案：{q.correct_answer}</span>
            </div>
            {q.explanation && (
              <p className="text-fg-muted leading-relaxed whitespace-pre-line pt-1">
                {q.explanation}
              </p>
            )}
          </div>
        )}
      </Card>
    </div>
  );
});
