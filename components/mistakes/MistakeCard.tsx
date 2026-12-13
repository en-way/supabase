"use client";

import { memo, useMemo, type CSSProperties } from "react";
import { normalizeOptions } from "@/lib/storage/local";
import type { MistakeItem } from "@/types/storage";
import type { OnlineQuestionDetail } from "./types";
import { QuestionOptionList } from "@/components/reader/QuestionOptionList";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { SplitSquareVertical, Trash2, HelpCircle } from "lucide-react";

interface MistakeCardProps {
  item: MistakeItem;
  index: number;
  detail?: OnlineQuestionDetail;
  retestAns?: string;
  isShowCongrats: boolean;
  isExiting: boolean;
  printWithAnswers: boolean;
  onOpenSideBySide: (item: MistakeItem, index: number) => void;
  onToggleMastered: (qId: string) => void;
  onDelete: (qId: string) => void;
  onRetestOption: (questionId: string, correctAnswer: string, key: string) => void;
  onConfirmMastered: (qId: string) => void;
}

export const MistakeCard = memo(function MistakeCard({
  item,
  index,
  detail,
  retestAns,
  isShowCongrats,
  isExiting,
  printWithAnswers,
  onOpenSideBySide,
  onToggleMastered,
  onDelete,
  onRetestOption,
  onConfirmMastered,
}: MistakeCardProps) {
  const isRetested = Boolean(retestAns);
  const corrAnswer = detail?.correct_answer || item.correctAnswer || "";
  const hasPassage = Boolean(detail?.passages?.content);

  const rawOptions = detail?.options || item.options;
  const options = useMemo(
    () => normalizeOptions(rawOptions || []),
    [rawOptions]
  );
  const stem = detail?.stem || item.stem || "（题目正在加载中...）";
  const explanation =
    detail?.explanation || item.explanation || "（解析加载中...）";

  return (
    <Card
      accent={item.isMastered ? "lime" : "coral"}
      style={{ "--i": Math.min(index, 12) } as CSSProperties}
      className={`p-4 sm:p-6 print-card space-y-3.5 sm:space-y-4 ${
        isExiting ? "row-exiting" : "stagger-item cv-auto-lg"
      }`}
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <div className="space-y-1.5 min-w-0 flex-1">
          <div className="flex items-center flex-wrap gap-1.5 sm:gap-2">
            <Badge tone="neutral" className="font-mono font-bold">
              错题 #{index + 1}
            </Badge>
            <Badge tone="danger">做错 {item.wrongCount} 次</Badge>
            <span className="text-xs text-fg-subtle">
              {item.wrongAnswer && item.wrongAnswer !== "未作答" ? (
                <>
                  上次选错：
                  <strong className="text-danger font-mono">
                    {item.wrongAnswer}
                  </strong>
                </>
              ) : (
                <span className="text-fg-muted font-medium">上次未作答</span>
              )}
            </span>
          </div>
          {detail?.exams?.title && (
            <p className="text-[11px] sm:text-xs text-fg-muted truncate">
              {detail.exams.title}
            </p>
          )}
        </div>

        <div className="flex items-center gap-2 shrink-0 no-print">
          {hasPassage && (
            <Button
              variant="secondary"
              size="sm"
              onClick={() => onOpenSideBySide(item, index)}
              title="打开双栏对照窗口，边读文章边写题"
            >
              <SplitSquareVertical className="w-3.5 h-3.5 text-primary" />
              <span>边看边写</span>
            </Button>
          )}

          <Button
            variant={item.isMastered ? "secondary" : "primary"}
            size="sm"
            onClick={() => onToggleMastered(item.questionId)}
          >
            {item.isMastered ? "撤销已掌握" : "标记已掌握"}
          </Button>

          <button
            type="button"
            onClick={() => onDelete(item.questionId)}
            title="彻底删除"
            aria-label="彻底删除该错题"
            className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center p-2 text-fg-subtle hover:text-danger rounded-lg hover:bg-danger-soft transition-colors"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      </div>

      {detail?.passages?.content && (
        <div className="hidden print-only p-4 rounded-xl bg-surface-2 border border-border text-xs leading-relaxed space-y-2">
          <h4 className="font-bold text-fg">{detail.passages.title}</h4>
          <p className="whitespace-pre-line text-fg-muted">
            {detail.passages.content}
          </p>
        </div>
      )}

      <h3 className="text-base font-bold text-fg leading-relaxed">{stem}</h3>

      <QuestionOptionList
        options={options}
        selectedAnswer={retestAns}
        correctAnswer={corrAnswer}
        showResult={isRetested}
        onSelect={(key) => onRetestOption(item.questionId, corrAnswer, key)}
      />

      {isShowCongrats && (
        <div className="p-3 bg-success-soft border border-success/30 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs text-fg animate-in fade-in duration-150 no-print">
          <span className="font-bold">重做答对，是否移入已掌握？</span>
          <Button size="sm" onClick={() => onConfirmMastered(item.questionId)} className="shrink-0 self-end sm:self-auto">
            移入已掌握
          </Button>
        </div>
      )}

      {(printWithAnswers || isRetested) && (
        <div
          className={`p-4 rounded-xl bg-surface-2/80 border border-border text-xs space-y-1.5 ${
            !printWithAnswers ? "no-print" : ""
          }`}
        >
          <div className="flex items-center gap-2 font-bold text-primary">
            <HelpCircle className="w-3.5 h-3.5" />
            <span>正确答案：{corrAnswer} · 考点精析</span>
          </div>
          <p className="text-fg-muted leading-relaxed whitespace-pre-line">
            {explanation}
          </p>
        </div>
      )}
    </Card>
  );
});
