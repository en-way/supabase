"use client";

import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { QuestionRecord } from "@/types/exam";
import { normalizeOptions } from "@/lib/storage/local";
import { QuestionOptionList } from "@/components/reader/QuestionOptionList";
import { Badge } from "@/components/ui/Badge";
import { Card } from "@/components/ui/Card";
import { Kbd } from "@/components/ui/Kbd";
import {
  Bookmark,
  BookOpen,
  CheckCircle2,
  Edit3,
  Sparkles,
  XCircle,
} from "lucide-react";

interface PracticeQuestionCardProps {
  question: QuestionRecord;
  index: number;
  hasPassage: boolean;
  selectedAnswer?: string;
  isFavorited: boolean;
  noteValue: string;
  onOpenPassageDrawer: () => void;
  onPrewarmPassageDrawer?: () => void;
  onToggleFavorite: () => void;
  onSelectOption: (key: string) => void;
  onSaveNote: (noteText: string) => void;
}

export const PracticeQuestionCard = memo(function PracticeQuestionCard({
  question,
  index,
  hasPassage,
  selectedAnswer,
  isFavorited,
  noteValue,
  onOpenPassageDrawer,
  onPrewarmPassageDrawer,
  onToggleFavorite,
  onSelectOption,
  onSaveNote,
}: PracticeQuestionCardProps) {
  const isAnswered = Boolean(selectedAnswer);
  const isCorrect = selectedAnswer === question.correct_answer;
  const opts = useMemo(() => normalizeOptions(question.options), [question.options]);

  const [draftNote, setDraftNote] = useState(noteValue);
  const draftNoteRef = useRef(noteValue);
  const savedNoteRef = useRef(noteValue);
  const onSaveNoteRef = useRef(onSaveNote);
  onSaveNoteRef.current = onSaveNote;

  useEffect(() => {
    setDraftNote(noteValue);
    draftNoteRef.current = noteValue;
    savedNoteRef.current = noteValue;
  }, [question.id, noteValue]);

  const flushNoteIfChanged = useCallback(() => {
    if (draftNoteRef.current !== savedNoteRef.current) {
      savedNoteRef.current = draftNoteRef.current;
      onSaveNoteRef.current(draftNoteRef.current);
    }
  }, []);

  useEffect(() => {
    draftNoteRef.current = draftNote;
    if (draftNote === savedNoteRef.current) return;
    const timer = setTimeout(() => {
      flushNoteIfChanged();
    }, 500);
    return () => clearTimeout(timer);
  }, [draftNote, flushNoteIfChanged]);

  useEffect(() => {
    const handleBeforeUnload = () => flushNoteIfChanged();
    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => {
      window.removeEventListener("beforeunload", handleBeforeUnload);
      flushNoteIfChanged();
    };
  }, [flushNoteIfChanged]);

  const qTypeLabel =
    question.q_type === "reading_item"
      ? "阅读小题"
      : question.q_type === "cloze_item"
        ? "完形小题"
        : "客观题";

  const commitNoteIfChanged = () => {
    flushNoteIfChanged();
  };

  return (
    <Card className="p-4 sm:p-7 space-y-4 sm:space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
          <Badge tone="primary" className="font-mono font-bold whitespace-nowrap shrink-0">
            题号 {index + 1}
          </Badge>
          <span className="text-[11px] sm:text-xs text-fg-subtle font-medium whitespace-nowrap shrink-0">
            <span className="hidden sm:inline">{qTypeLabel}（</span>
            {question.points} 分
            <span className="hidden sm:inline">）</span>
          </span>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {hasPassage && (
            <button
              type="button"
              data-no-swipe="true"
              onClick={onOpenPassageDrawer}
              onTouchStart={onPrewarmPassageDrawer}
              onPointerEnter={onPrewarmPassageDrawer}
              className="lg:hidden min-h-[36px] px-2.5 py-1.5 rounded-lg bg-primary-soft text-primary border border-primary/25 text-xs font-bold inline-flex items-center gap-1 active:scale-[0.97] transition-transform whitespace-nowrap shrink-0"
              title="查看原文"
            >
              <BookOpen className="w-3.5 h-3.5 shrink-0" />
              <span>看原文</span>
            </button>
          )}

          <button
            type="button"
            data-no-swipe="true"
            onClick={onToggleFavorite}
            title="收藏本题 (快捷键 F)"
            className={`min-h-[36px] sm:min-h-[34px] px-2.5 sm:px-3 py-1.5 rounded-lg border text-xs font-medium inline-flex items-center gap-1 sm:gap-1.5 transition-colors whitespace-nowrap shrink-0 ${
              isFavorited
                ? "bg-warning-soft border-warning/40 text-warning font-semibold"
                : "bg-surface border-border text-fg-muted hover:text-fg"
            }`}
          >
            <Bookmark
              className={`w-3.5 h-3.5 shrink-0 ${isFavorited ? "fill-warning text-warning" : ""}`}
            />
            <span>{isFavorited ? "已收藏" : "收藏"}</span>
            <Kbd className="hidden lg:inline-flex">F</Kbd>
          </button>
        </div>
      </div>

      <h3 className="text-base font-bold text-fg leading-relaxed">{question.stem}</h3>

      <QuestionOptionList
        options={opts}
        selectedAnswer={selectedAnswer}
        correctAnswer={question.correct_answer}
        showResult={isAnswered}
        disabled={isAnswered}
        onSelect={onSelectOption}
        showCheckIcons
      />

      {isAnswered && (
        <div className="pt-4 border-t border-border space-y-3.5">
          <div
            className={`p-3.5 rounded-xl border flex items-center gap-2 animate-in fade-in slide-in-from-bottom-2 duration-200 ${
              isCorrect
                ? "bg-success-soft border-success/40 text-fg"
                : "bg-danger-soft border-danger/40 text-fg"
            }`}
          >
            {isCorrect ? (
              <>
                <CheckCircle2 className="w-4 h-4 text-success shrink-0" />
                <span className="font-bold text-xs">
                  回答正确！加 {question.points} 分
                </span>
              </>
            ) : (
              <>
                <XCircle className="w-4 h-4 text-danger shrink-0" />
                <span className="font-bold text-xs">
                  回答错误（正确答案：{question.correct_answer}）· 已入错题本
                </span>
              </>
            )}
          </div>

          <div
            style={{ animationDelay: "30ms" }}
            className="enway-stagger-delay p-4 rounded-xl bg-surface-2/80 border border-border animate-in fade-in slide-in-from-bottom-2 duration-200"
          >
            <div className="flex items-center gap-1.5 text-fg font-bold text-xs mb-1.5">
              <Sparkles className="w-3.5 h-3.5 text-primary" />
              <span>题目解析</span>
            </div>
            <p className="text-xs text-fg-muted leading-relaxed whitespace-pre-line">
              {question.explanation}
            </p>
          </div>

          <div
            style={{ animationDelay: "60ms" }}
            className="enway-stagger-delay p-3 bg-warning-soft/60 rounded-xl border border-warning/30 animate-in fade-in slide-in-from-bottom-2 duration-200"
          >
            <div className="flex items-center gap-1.5 text-xs font-semibold text-fg mb-1.5">
              <Edit3 className="w-3.5 h-3.5 text-warning" />
              <span>做题笔记</span>
            </div>
            <input
              type="text"
              value={draftNote}
              onChange={(e) => setDraftNote(e.target.value)}
              onBlur={commitNoteIfChanged}
              onKeyDown={(e) => {
                if (e.key === "Escape" || e.key === "Enter") {
                  e.preventDefault();
                  e.stopPropagation();
                  commitNoteIfChanged();
                  e.currentTarget.blur();
                }
              }}
              placeholder="记录笔记，自动保存..."
              className="input-compact w-full text-xs bg-surface border border-border rounded-lg px-3 py-1.5 text-fg placeholder:text-fg-subtle focus:outline-none focus:ring-2 focus:ring-primary/30"
            />
          </div>
        </div>
      )}
    </Card>
  );
});
