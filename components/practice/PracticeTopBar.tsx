"use client";

import Link from "next/link";
import type { ExamRecord } from "@/types/exam";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Kbd } from "@/components/ui/Kbd";
import { ProgressBar } from "@/components/ui/ProgressBar";
import {
  ArrowLeft,
  Award,
  CheckCircle2,
  Keyboard,
  ListOrdered,
  Maximize2,
  Minimize2,
  RotateCcw,
  Target,
  Type,
} from "lucide-react";

interface PracticeTopBarProps {
  exam: ExamRecord | null;
  currentIndex: number;
  totalQuestions: number;
  answeredCount: number;
  progressPercent: number;
  currentScore: number;
  accuracy: number;
  isZenMode: boolean;
  fontSize: number;
  onToggleZen: () => void;
  onOpenShortcuts: () => void;
  onOpenAnswerSheet: () => void;
  onResetPractice: () => void;
  onCycleFontSize: () => void;
}

export function PracticeTopBar({
  exam,
  currentIndex,
  totalQuestions,
  answeredCount,
  progressPercent,
  currentScore,
  accuracy,
  isZenMode,
  fontSize,
  onToggleZen,
  onOpenShortcuts,
  onOpenAnswerSheet,
  onResetPractice,
  onCycleFontSize,
}: PracticeTopBarProps) {
  return (
    <div className="relative overflow-hidden lg:sticky lg:top-16 lg:z-sticky flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2 sm:gap-3 bg-surface/80 backdrop-blur-md p-3 sm:p-4 rounded-2xl border border-border shadow-card transition-colors duration-200">
      <div
        aria-hidden="true"
        className="absolute bottom-0 left-0 right-0 h-[3px] bg-surface-3/70"
      >
        <div
          className="h-full w-full bg-brand origin-left transition-transform duration-300 ease-spring"
          style={{ transform: `scaleX(${Math.max(0, Math.min(100, progressPercent)) / 100})` }}
        />
      </div>
      <div className="flex items-center gap-2 sm:gap-3 min-w-0 flex-1">
        <Link
          href="/"
          className="min-w-[36px] min-h-[36px] inline-flex items-center justify-center p-2 text-fg-muted hover:text-fg hover:bg-surface-2 rounded-xl transition-colors shrink-0"
          title="返回真题大厅"
          aria-label="返回真题大厅"
        >
          <ArrowLeft className="w-4 h-4" />
        </Link>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5 sm:gap-2">
            <Badge tone="violet" className="font-mono tracking-wide shrink-0">
              精读
            </Badge>
            <h2 className="text-sm sm:text-base font-bold text-fg truncate">
              {exam?.title}
            </h2>
          </div>

          {/* Mobile Single-Line Compact Stats Summary (< sm) */}
          <div className="flex sm:hidden items-center gap-2 mt-1 text-[11px] font-mono tabular-nums text-fg-muted truncate">
            <span>
              已练 <strong className="text-fg">{answeredCount}</strong>/{totalQuestions}
            </span>
            <span className="text-border-strong">·</span>
            <span className="text-warning font-semibold">{currentScore}分</span>
            <span className="text-border-strong">·</span>
            <span className="text-success font-semibold">正确率 {accuracy}%</span>
          </div>

          {/* Desktop Badges (sm+) */}
          <div className="hidden sm:flex flex-wrap items-center gap-2 mt-1.5 text-xs font-mono tabular-nums">
            <div className="flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-surface-2 text-fg-muted border border-border">
              <Target className="w-3 h-3 text-primary" />
              <span>
                已练 <strong className="text-fg">{answeredCount}</strong>/{totalQuestions}（
                {progressPercent}%）
              </span>
              <div className="w-12 hidden sm:block">
                <ProgressBar value={progressPercent} max={100} tone="primary" />
              </div>
            </div>

            <Badge tone="warning">
              <Award className="w-3 h-3" />
              <span>得分 {currentScore} 分</span>
            </Badge>

            <Badge tone="success">
              <CheckCircle2 className="w-3 h-3" />
              <span>正确率 {accuracy}%</span>
            </Badge>
          </div>
        </div>
      </div>

      <div className="flex flex-nowrap items-center justify-between sm:justify-end gap-1.5 sm:gap-2 w-full sm:w-auto pt-2 border-t border-border/60 sm:pt-0 sm:border-t-0 shrink-0 overflow-x-auto no-scrollbar">
        <Button
          variant={isZenMode ? "primary" : "secondary"}
          size="sm"
          onClick={onToggleZen}
          title="专注模式 (Z)"
        >
          {isZenMode ? (
            <Minimize2 className="w-3.5 h-3.5" />
          ) : (
            <Maximize2 className="w-3.5 h-3.5" />
          )}
          <span className="hidden xl:inline">
            {isZenMode ? "退出专注" : "专注模式"}
          </span>
          <Kbd className="hidden xl:inline-flex">Z</Kbd>
        </Button>

        <Button
          variant="secondary"
          size="sm"
          onClick={onOpenShortcuts}
          title="快捷键 (?)"
          aria-label="快捷键"
          className="hidden lg:inline-flex px-2.5"
        >
          <Keyboard className="w-3.5 h-3.5" />
        </Button>

        <Button
          variant="secondary"
          size="sm"
          onClick={onOpenAnswerSheet}
          title="打开全卷答题卡快速跳转 (快捷键 M)"
        >
          <ListOrdered className="w-3.5 h-3.5 text-primary" />
          <span>答题卡</span>
          <span className="font-mono text-[10px] px-1.5 py-0.5 rounded-full bg-surface-2 text-fg font-bold">
            {answeredCount}/{totalQuestions}
          </span>
          <Kbd className="hidden lg:inline-flex">M</Kbd>
        </Button>

        {answeredCount > 0 && (
          <Button
            variant="secondary"
            size="sm"
            onClick={onResetPractice}
            title="清空当前做题记录重新开始"
            className="hover:text-danger hover:border-danger/40"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">重做</span>
          </Button>
        )}

        <Button
          variant="secondary"
          size="sm"
          onClick={onCycleFontSize}
          title={`切换阅读字号（当前 ${fontSize}px）`}
        >
          <Type className="w-3.5 h-3.5" />
          <span className="font-mono tabular-nums text-[11px]">{fontSize}px</span>
        </Button>

        <div className="hidden sm:inline-flex min-h-9 items-center text-xs font-bold text-fg bg-surface-2 border border-border px-2.5 rounded-xl font-mono tabular-nums whitespace-nowrap">
          {currentIndex + 1}/{totalQuestions}
        </div>
      </div>
    </div>
  );
}
