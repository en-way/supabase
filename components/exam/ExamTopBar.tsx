"use client";

import Link from "next/link";
import type { ExamRecord } from "@/types/exam";
import type { ExamResult } from "@/lib/storage";
import {
  formatExamTimer,
  useExamRemainingSeconds,
  type ExamTimerStore,
} from "@/hooks/useExamSession";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Kbd } from "@/components/ui/Kbd";
import {
  ArrowLeft,
  Award,
  Clock,
  Keyboard,
  ListOrdered,
  Maximize2,
  Minimize2,
  Printer,
  RotateCcw,
  Send,
} from "lucide-react";

interface ExamTopBarProps {
  exam: ExamRecord;
  isPrintMode: boolean;
  isSubmitted: boolean;
  isTimeUp: boolean;
  result: ExamResult | null;
  examAccuracy: number;
  answeredCount: number;
  totalQuestions: number;
  timerStore: ExamTimerStore;
  isZenMode: boolean;
  onToggleZen: () => void;
  onOpenShortcuts: () => void;
  onOpenAnswerSheet: () => void;
  onRequestSubmit: () => void;
  onRetake: () => void;
}

function ExamTimerBadge({
  timerStore,
  isTimeUp,
}: {
  timerStore: ExamTimerStore;
  isTimeUp: boolean;
}) {
  const remainingSeconds = useExamRemainingSeconds(timerStore);
  return (
    <div
      className={`relative min-h-10 sm:min-h-9 inline-flex items-center gap-1.5 px-3 rounded-xl font-mono tabular-nums text-xs sm:text-sm font-bold border transition-colors duration-200 ${
        isTimeUp
          ? "bg-danger-soft border-danger/50 text-danger"
          : remainingSeconds <= 300
            ? "bg-danger-soft border-danger/50 text-danger pulse-ring-gpu"
            : remainingSeconds <= 600
              ? "bg-warning-soft border-warning/45 text-warning"
              : "bg-surface-2 border-border text-fg"
      }`}
    >
      <Clock className="w-3.5 h-3.5" />
      <span>{isTimeUp ? "已到时" : formatExamTimer(remainingSeconds)}</span>
    </div>
  );
}

export function ExamTopBar({
  exam,
  isPrintMode,
  isSubmitted,
  isTimeUp,
  result,
  examAccuracy,
  answeredCount,
  totalQuestions,
  timerStore,
  isZenMode,
  onToggleZen,
  onOpenShortcuts,
  onOpenAnswerSheet,
  onRequestSubmit,
  onRetake,
}: ExamTopBarProps) {
  const examProgressPct =
    totalQuestions > 0 ? Math.min(100, Math.round((answeredCount / totalQuestions) * 100)) : 0;

  return (
    <div className="relative overflow-hidden lg:sticky lg:top-16 lg:z-sticky bg-surface/80 backdrop-blur-md border border-border p-3 sm:px-6 sm:py-3.5 rounded-2xl shadow-card flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2 sm:gap-4 no-print transition-colors duration-200">
      {!isPrintMode && (
        <div
          aria-hidden="true"
          className="absolute bottom-0 left-0 right-0 h-[3px] bg-surface-3/70"
        >
          <div
            className="h-full w-full origin-left bg-brand transition-transform duration-300 ease-spring will-change-transform"
            style={{ transform: `scaleX(${examProgressPct / 100})` }}
          />
        </div>
      )}
      <div className="flex items-center gap-2 sm:gap-3 min-w-0 flex-1">
        <Link
          href="/"
          className="min-w-[36px] min-h-[36px] inline-flex items-center justify-center p-2 hover:bg-surface-2 rounded-xl text-fg-muted hover:text-fg transition-colors shrink-0"
          title="返回真题大厅"
          aria-label="返回真题大厅"
        >
          <ArrowLeft className="w-4 h-4" />
        </Link>

        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
            <Badge tone="neutral" className="font-mono uppercase tracking-wider">
              {exam.category_id} · {exam.year}
            </Badge>

            {isSubmitted && result ? (
              <div className="flex flex-wrap items-center gap-1.5 font-mono tabular-nums">
                <Badge tone="info">模考复盘</Badge>
                <Badge tone="warning">
                  <Award className="w-3 h-3" />
                  <span>
                    得分: {result.score} / {result.totalScore}分
                  </span>
                </Badge>
                <Badge tone={result.isPassed ? "success" : "danger"}>
                  正确率: {examAccuracy}%
                </Badge>
              </div>
            ) : (
              <div className="flex items-center gap-1.5 text-xs text-fg-muted font-mono tabular-nums">
                <span className="font-bold text-fg">
                  已答 {answeredCount} / {totalQuestions} 题
                </span>
                <span className="text-[11px] text-fg-subtle hidden sm:inline">
                  （
                  {totalQuestions - answeredCount > 0
                    ? `待答 ${totalQuestions - answeredCount} 题`
                    : "已全答"}
                  ）
                </span>
              </div>
            )}

            {!isSubmitted && !isPrintMode && !isTimeUp && (
              <Badge tone="primary" className="hidden xl:inline-flex">
                <span className="w-1.5 h-1.5 rounded-full bg-primary animate-pulse" />
                <span>自动保存</span>
              </Badge>
            )}
          </div>

          <h2 className="text-sm sm:text-base font-bold text-fg truncate mt-0.5">
            {exam.title}
          </h2>
        </div>
      </div>

      <div className="flex flex-wrap lg:flex-nowrap items-center justify-between sm:justify-end gap-1.5 sm:gap-2 w-full sm:w-auto pt-2 border-t border-border/60 sm:pt-0 sm:border-t-0 shrink-0">
        {!isPrintMode && (
          <Button
            variant="secondary"
            size="sm"
            onClick={onOpenAnswerSheet}
            disabled={isTimeUp}
            title="打开全真答题卡快速跳转 (快捷键 M)"
            className={!isSubmitted ? "hidden lg:inline-flex" : undefined}
          >
            <ListOrdered className="w-3.5 h-3.5 text-primary" />
            <span>答题卡</span>
            <span className="font-mono tabular-nums text-[10px] px-1.5 py-0.5 rounded-full bg-surface-2 text-fg font-bold">
              {answeredCount}/{totalQuestions}
            </span>
            <Kbd className="hidden lg:inline-flex">M</Kbd>
          </Button>
        )}

        {!isPrintMode && (
          <Button
            variant={isZenMode ? "primary" : "secondary"}
            size="sm"
            onClick={onToggleZen}
            title="专注考场模式 (快捷键 Z)"
          >
            {isZenMode ? (
              <Minimize2 className="w-3.5 h-3.5" />
            ) : (
              <Maximize2 className="w-3.5 h-3.5" />
            )}
            <span className="hidden xl:inline">
              {isZenMode ? "退出专注" : "专注模式"}
            </span>
            <Kbd
              variant={isZenMode ? "onPrimary" : "default"}
              className="hidden xl:inline-flex"
            >
              Z
            </Kbd>
          </Button>
        )}

        {!isPrintMode && (
          <Button
            variant="secondary"
            size="sm"
            onClick={onOpenShortcuts}
            title="快捷键 (?)"
            aria-label="快捷键"
            className="hidden sm:inline-flex px-2.5"
          >
            <Keyboard className="w-3.5 h-3.5" />
          </Button>
        )}

        {isPrintMode ? (
          <div className="flex items-center gap-2">
            <Link
              href={`/exam?id=${exam.id}`}
              className="min-h-10 sm:min-h-9 inline-flex items-center px-3.5 rounded-xl border border-border bg-surface hover:bg-surface-2 text-fg text-xs font-semibold transition-colors whitespace-nowrap"
            >
              切换到限时模考
            </Link>
            <Button size="sm" onClick={() => window.print()}>
              <Printer className="w-3.5 h-3.5" />
              <span>立即打印 / 导出 PDF</span>
            </Button>
          </div>
        ) : !isSubmitted ? (
          <>
            <ExamTimerBadge timerStore={timerStore} isTimeUp={isTimeUp} />

            <Button
              size="sm"
              onClick={onRequestSubmit}
              disabled={isTimeUp}
              className="hidden lg:inline-flex"
            >
              <Send className="w-3.5 h-3.5" />
              <span>{isTimeUp ? "交卷中..." : "交卷核分"}</span>
            </Button>
          </>
        ) : (
          <div className="flex flex-wrap items-center justify-end gap-2">
            <Button variant="secondary" size="sm" onClick={onRetake}>
              <RotateCcw className="w-3.5 h-3.5" />
              <span>重新测验</span>
            </Button>
            <Button size="sm" onClick={() => window.print()}>
              <Printer className="w-3.5 h-3.5" />
              <span>纸质打印试卷</span>
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}
