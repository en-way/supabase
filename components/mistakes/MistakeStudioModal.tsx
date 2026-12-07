"use client";

import { useState, useRef, useMemo, useCallback } from "react";
import { createPortal } from "react-dom";
import { normalizeOptions } from "@/lib/storage/local";
import type { MistakeItem } from "@/types/storage";
import type { OnlineQuestionDetail } from "./types";
import { useBodyScrollLock } from "@/hooks/useBodyScrollLock";
import { useFocusTrap } from "@/hooks/useFocusTrap";
import { useKeyboardGuard } from "@/hooks/useKeyboardGuard";
import { useQuestionSwipe } from "@/hooks/useQuestionSwipe";
import { useBackdropGuard } from "@/components/motion/useMountTransition";
import { QuestionOptionList } from "@/components/reader/QuestionOptionList";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Kbd } from "@/components/ui/Kbd";
import {
  BookOpen,
  ChevronLeft,
  ChevronRight,
  X,
  Sparkles,
  CheckCircle2,
  HelpCircle,
} from "lucide-react";

export interface SideBySideState {
  mistake: MistakeItem;
  detail: OnlineQuestionDetail;
  index: number;
}

interface MistakeStudioModalProps {
  item: SideBySideState;
  exiting?: boolean;
  filteredMistakes: MistakeItem[];
  navTransition: { dir: "next" | "prev" | "none"; seq: number };
  retestAnswers: Record<string, string>;
  congratsId: string | null;
  onClose: () => void;
  onNavigate: (direction: "prev" | "next") => void;
  onToggleMastered: (qId: string) => void;
  onRetestOption: (questionId: string, correctAnswer: string, key: string) => void;
  onConfirmMastered: (qId: string) => void;
}

export default function MistakeStudioModal({
  item,
  exiting = false,
  filteredMistakes,
  navTransition,
  retestAnswers,
  congratsId,
  onClose,
  onNavigate,
  onToggleMastered,
  onRetestOption,
  onConfirmMastered,
}: MistakeStudioModalProps) {
  const [articleFontSize, setArticleFontSize] = useState(16);
  const [studioMobileTab, setStudioMobileTab] = useState<"passage" | "question">(
    "question"
  );
  const dialogRef = useRef<HTMLDivElement>(null);

  useBodyScrollLock(!exiting);
  useFocusTrap(!exiting, dialogRef);
  const canDismissBackdrop = useBackdropGuard(!exiting);

  const handleSwipePrev = useCallback(() => onNavigate("prev"), [onNavigate]);
  const handleSwipeNext = useCallback(() => onNavigate("next"), [onNavigate]);

  const {
    swipeTargetRef,
    handleSwipeTouchStart,
    handleSwipeTouchMove,
    handleSwipeTouchEnd,
    handleSwipeTouchCancel,
  } = useQuestionSwipe({
    disabled:
      exiting ||
      filteredMistakes.length <= 1 ||
      (Boolean(item.detail.passages?.content) && studioMobileTab !== "question"),
    allowWhenModalOpen: true,
    canGoPrev: filteredMistakes.length > 1,
    canGoNext: filteredMistakes.length > 1,
    onPrev: handleSwipePrev,
    onNext: handleSwipeNext,
  });

  const normalizedOptions = useMemo(
    () => normalizeOptions(item.detail.options || []),
    [item.detail.options]
  );

  useKeyboardGuard(
    (e: KeyboardEvent) => {
      if (
        typeof document !== "undefined" &&
        document.querySelector(".dictionary-popover-container")
      ) {
        return;
      }
      const key = e.key.toUpperCase();
      const validKeys =
        normalizedOptions.length > 0
          ? normalizedOptions.map((o) => o.key.toUpperCase())
          : ["A", "B", "C", "D"];

      if (validKeys.includes(key)) {
        e.preventDefault();
        onRetestOption(item.detail.id, item.detail.correct_answer, key);
      } else if (e.key === "ArrowLeft" || e.key === "ArrowUp") {
        e.preventDefault();
        onNavigate("prev");
      } else if (e.key === "ArrowRight" || e.key === "ArrowDown") {
        e.preventDefault();
        onNavigate("next");
      } else if (e.key === "Escape") {
        e.preventDefault();
        onClose();
      }
    },
    true,
    { allowWhenModalOpen: true }
  );

  if (typeof document === "undefined") return null;

  const liveIdx = filteredMistakes.findIndex(
    (m) => m.questionId === item.mistake.questionId
  );
  const displayIndex =
    liveIdx >= 0
      ? liveIdx
      : Math.min(item.index, Math.max(0, filteredMistakes.length - 1));
  const totalCount = Math.max(1, filteredMistakes.length);
  const optionKeys = normalizedOptions.map((o) => o.key.toUpperCase());
  const firstKey = optionKeys[0] || "A";
  const lastKey = optionKeys[optionKeys.length - 1] || "D";

  return createPortal(
    <div
      data-exiting={exiting ? "true" : undefined}
      className={`fixed inset-0 z-modal flex items-center justify-center p-2 sm:p-4 ${
        exiting ? "pointer-events-none" : ""
      }`}
      role="dialog"
      aria-modal="true"
      aria-label="边看边写错题精研工作台"
    >
      <div
        className={`fixed inset-0 bg-overlay transition-opacity duration-200 ${
          exiting ? "opacity-0" : "opacity-100 animate-fade-only"
        }`}
        onClick={() => {
          if (canDismissBackdrop()) onClose();
        }}
      />
      <div
        ref={dialogRef}
        tabIndex={-1}
        className={`relative z-modal bg-surface w-full max-w-[96vw] xl:max-w-7xl h-[95dvh] rounded-3xl shadow-pop flex flex-col overflow-hidden border border-border focus:outline-none ${
          exiting ? "animate-modal-out" : "animate-modal-in"
        }`}
      >
        <div className="px-4 sm:px-6 py-3.5 bg-surface-2 border-b border-border flex items-center justify-between shrink-0 gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-warning-soft text-warning border border-warning/30 flex items-center justify-center shrink-0">
              <BookOpen className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm font-bold text-fg flex items-center gap-2">
                <span>边看边写 · 错题精研工作台</span>
                <Badge tone="primary" className="font-mono">
                  {liveIdx >= 0
                    ? `第 ${displayIndex + 1} / ${totalCount} 题`
                    : "已移出当前筛选"}
                </Badge>
              </h2>
              <p className="text-xs text-fg-muted truncate max-w-md">
                {item.detail.exams?.title || "历年真题研习"}
              </p>
            </div>
          </div>

          <div className="hidden md:flex items-center gap-2 text-[11px] text-fg-muted bg-surface px-3 py-1.5 rounded-xl border border-border">
            <span className="text-primary font-semibold">快捷键：</span>
            <span className="flex items-center gap-1">
              <Kbd>{firstKey}</Kbd>–<Kbd>{lastKey}</Kbd> 作答
            </span>
            <span className="text-border">|</span>
            <span className="flex items-center gap-1">
              <Kbd>←</Kbd> <Kbd>→</Kbd> 切题
            </span>
            <span className="text-border">|</span>
            <span className="flex items-center gap-1">
              <Kbd>Esc</Kbd> 退出
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <div className="flex items-center gap-1 bg-surface p-1 rounded-xl border border-border">
              <button
                type="button"
                onClick={() => onNavigate("prev")}
                disabled={filteredMistakes.length <= 1}
                className="px-2 py-1 text-fg-muted hover:text-fg disabled:opacity-40 rounded-lg hover:bg-surface-2 transition-colors text-xs flex items-center gap-1"
                title="上一题 (←)"
              >
                <ChevronLeft className="w-4 h-4" />
                <span className="hidden sm:inline">上一题</span>
              </button>
              <button
                type="button"
                onClick={() => onNavigate("next")}
                disabled={filteredMistakes.length <= 1}
                className="px-2 py-1 text-fg-muted hover:text-fg disabled:opacity-40 rounded-lg hover:bg-surface-2 transition-colors text-xs flex items-center gap-1"
                title="下一题 (→)"
              >
                <span className="hidden sm:inline">下一题</span>
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="p-2 text-fg-muted hover:text-fg rounded-xl hover:bg-surface transition-colors"
              title="关闭 (Esc)"
              aria-label="关闭工作台"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {item.detail.passages?.content && (
          <div className="lg:hidden flex items-center bg-surface-2 p-1 border-b border-border shrink-0">
            <button
              type="button"
              onClick={() => setStudioMobileTab("passage")}
              className={`flex-1 py-2 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition-colors ${
                studioMobileTab === "passage"
                  ? "bg-surface text-primary shadow-1"
                  : "text-fg-muted"
              }`}
            >
              <BookOpen className="w-3.5 h-3.5" />
              <span>阅读篇章原文</span>
            </button>
            <button
              type="button"
              onClick={() => setStudioMobileTab("question")}
              className={`flex-1 py-2 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition-colors ${
                studioMobileTab === "question"
                  ? "bg-surface text-primary shadow-1"
                  : "text-fg-muted"
              }`}
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>错题重做与精析</span>
            </button>
          </div>
        )}

        <div className="flex-1 flex flex-col lg:flex-row overflow-hidden">
          {item.detail.passages?.content ? (
            <div
              key={`studio-passage-${item.detail.passages.title || "default"}-${studioMobileTab}`}
              className={`${
                studioMobileTab === "passage"
                  ? "flex animate-tab-fade-in lg:animate-none"
                  : "hidden"
              } lg:flex lg:w-[55%] border-r border-border flex-col bg-bg h-full overflow-hidden`}
            >
              <div className="px-5 py-3 border-b border-border bg-surface-2/80 flex items-center justify-between shrink-0">
                <div className="flex items-center gap-2 min-w-0">
                  <BookOpen className="w-4 h-4 text-primary shrink-0" />
                  <span className="text-xs font-bold text-fg tracking-wide truncate">
                    {item.detail.passages.title || "阅读篇章原文"}
                  </span>
                </div>
                <div className="flex items-center gap-1.5 text-xs text-fg-muted shrink-0">
                  <span className="text-[11px] text-fg-subtle">字号：</span>
                  <button
                    type="button"
                    onClick={() =>
                      setArticleFontSize((prev) => Math.max(14, prev - 1))
                    }
                    className="px-2 py-0.5 border border-border rounded bg-surface hover:bg-surface-2 text-fg font-bold text-xs"
                    title="缩小文字"
                  >
                    A-
                  </button>
                  <span className="font-mono tabular-nums text-xs w-8 text-center text-fg">
                    {articleFontSize}px
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setArticleFontSize((prev) => Math.min(22, prev + 1))
                    }
                    className="px-2 py-0.5 border border-border rounded bg-surface hover:bg-surface-2 text-fg font-bold text-xs"
                    title="放大文字"
                  >
                    A+
                  </button>
                </div>
              </div>

              <div className="flex-1 p-6 sm:p-8 overflow-y-auto overscroll-contain select-text">
                <div
                  style={{ fontSize: `${articleFontSize}px` }}
                  className="reading-prose whitespace-pre-line space-y-4 text-fg"
                >
                  {item.detail.passages.content}
                </div>
                <div className="mt-8 pt-4 border-t border-border text-xs text-fg-subtle flex items-center gap-2">
                  <Sparkles className="w-3.5 h-3.5 text-primary" />
                  <span>
                    提示：双击文中任意生词，即可唤醒离线词典查词并收录至生词本。
                  </span>
                </div>
              </div>

              <div className="lg:hidden p-3 border-t border-border bg-surface-2 flex justify-end shrink-0">
                <Button size="sm" onClick={() => setStudioMobileTab("question")}>
                  前往作答与查看精析 &rarr;
                </Button>
              </div>
            </div>
          ) : (
            <div className="hidden lg:flex lg:w-[55%] border-r border-border bg-bg p-8 flex-col items-center justify-center text-center">
              <div className="w-14 h-14 rounded-2xl bg-warning-soft border border-warning/30 flex items-center justify-center text-warning mb-3 font-reading text-2xl font-bold">
                §
              </div>
              <p className="text-sm font-bold text-fg">独立单项题研习</p>
              <p className="text-xs text-fg-muted mt-1.5 max-w-sm">
                本题无需对照篇章材料，请在右侧研析题干、重新作答或查看考点精析。
              </p>
            </div>
          )}

          <div
            className={`${
              studioMobileTab === "question" || !item.detail.passages?.content
                ? "flex"
                : "hidden"
            } lg:flex flex-1 lg:w-[45%] flex-col bg-surface h-full overflow-hidden`}
          >
            <div className="px-6 py-3 border-b border-border flex items-center justify-between shrink-0 bg-surface-2/60">
              <div className="flex items-center gap-2">
                <Badge tone="danger">
                  做错 {item.mistake.wrongCount} 次
                </Badge>
                <span className="text-xs text-fg-muted">
                  {item.mistake.wrongAnswer &&
                  item.mistake.wrongAnswer !== "未作答" ? (
                    <>
                      上次选错：
                      <strong className="text-danger font-mono">
                        {item.mistake.wrongAnswer}
                      </strong>
                    </>
                  ) : (
                    <span className="font-medium">上次未作答</span>
                  )}
                </span>
              </div>

              <div className="flex items-center gap-2">
                {item.detail.passages?.content && (
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => setStudioMobileTab("passage")}
                    className="lg:hidden"
                  >
                    <BookOpen className="w-3 h-3" />
                    <span>看原文</span>
                  </Button>
                )}

                <Button
                  variant={item.mistake.isMastered ? "secondary" : "primary"}
                  size="sm"
                  onClick={() => onToggleMastered(item.mistake.questionId)}
                >
                  {item.mistake.isMastered ? "撤销已掌握" : "标为已掌握"}
                </Button>
              </div>
            </div>

            <div
              ref={swipeTargetRef}
              onTouchStart={handleSwipeTouchStart}
              onTouchMove={handleSwipeTouchMove}
              onTouchEnd={handleSwipeTouchEnd}
              onTouchCancel={handleSwipeTouchCancel}
              className="flex-1 overflow-y-auto overscroll-contain touch-pan-y overflow-x-clip"
            >
              <div
                key={`${item.detail.id}-${navTransition.seq}-${studioMobileTab}`}
                className={`p-6 space-y-6 ${
                  navTransition.dir === "next"
                    ? "animate-q-slide-next"
                    : navTransition.dir === "prev"
                      ? "animate-q-slide-prev"
                      : "animate-tab-fade-in"
                }`}
              >
              <h3 className="text-base sm:text-lg font-bold text-fg leading-relaxed font-reading">
                {item.detail.stem}
              </h3>

              <QuestionOptionList
                options={normalizedOptions}
                selectedAnswer={retestAnswers[item.detail.id]}
                correctAnswer={item.detail.correct_answer}
                showResult={Boolean(retestAnswers[item.detail.id])}
                onSelect={(key) =>
                  onRetestOption(item.detail.id, item.detail.correct_answer, key)
                }
              />

              {congratsId === item.detail.id && (
                <div className="p-4 bg-success-soft border border-success/30 rounded-2xl flex items-center justify-between text-xs text-fg animate-in fade-in slide-in-from-bottom-2 duration-200">
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="w-5 h-5 text-success shrink-0" />
                    <span className="font-bold">
                      恭喜！重做答对，该考点已被攻克！
                    </span>
                  </div>
                  <Button
                    size="sm"
                    onClick={() => onConfirmMastered(item.detail.id)}
                  >
                    移入已掌握
                  </Button>
                </div>
              )}

              {(Boolean(retestAnswers[item.detail.id]) ||
                item.mistake.isMastered) && (
                <div className="p-5 rounded-2xl bg-surface-2/80 border border-border text-xs space-y-2 animate-in fade-in slide-in-from-bottom-2 duration-200">
                  <div className="flex items-center gap-2 font-bold text-primary">
                    <HelpCircle className="w-4 h-4" />
                    <span>
                      考点精析 · 正确答案：{item.detail.correct_answer}
                    </span>
                  </div>
                  <p className="text-fg-muted leading-relaxed whitespace-pre-line text-sm">
                    {item.detail.explanation}
                  </p>
                </div>
              )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
}
