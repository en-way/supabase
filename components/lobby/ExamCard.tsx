"use client";

import { memo, useCallback, useEffect, useRef, type CSSProperties } from "react";
import Link from "next/link";
import type { ExamRecord } from "@/types/exam";
import type { ExamCardStats } from "@/types/storage";
import { getExamAccent, getExamCategoryBadgeTone } from "@/lib/lobbyStats";
import { prefetchExamDetail } from "@/lib/examLoader";
import { Badge } from "@/components/ui/Badge";
import { Card } from "@/components/ui/Card";
import { ProgressBar } from "@/components/ui/ProgressBar";
import {
  BookOpen,
  Clock,
  Award,
  Play,
  HelpCircle,
  Printer,
  Target,
} from "lucide-react";

interface ExamCardProps {
  exam: ExamRecord;
  stats: ExamCardStats;
  pastScore?: number;
  pastIsPassed?: boolean;
  hasDraft: boolean;
  qCount: number;
  index?: number;
}

export const ExamCard = memo(function ExamCard({
  exam,
  stats,
  pastScore,
  pastIsPassed,
  hasDraft,
  qCount,
  index = 0,
}: ExamCardProps) {
  const accent = getExamAccent(exam.category_id);
  const catTone = getExamCategoryBadgeTone(exam.category_id);
  const barTone =
    accent === "sky" ? "sky" : accent === "coral" ? "coral" : "primary";
  const hasPastResult = pastScore !== undefined && pastIsPassed !== undefined;
  const hoverTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const cancelPrefetch = useCallback(() => {
    if (hoverTimerRef.current !== null) {
      clearTimeout(hoverTimerRef.current);
      hoverTimerRef.current = null;
    }
  }, []);

  const schedulePrefetch = useCallback(() => {
    cancelPrefetch();
    hoverTimerRef.current = setTimeout(() => {
      hoverTimerRef.current = null;
      prefetchExamDetail(exam.id);
    }, 120);
  }, [cancelPrefetch, exam.id]);

  const triggerImmediatePrefetch = useCallback(() => {
    prefetchExamDetail(exam.id);
  }, [exam.id]);

  useEffect(() => cancelPrefetch, [cancelPrefetch]);

  return (
    <Card
      interactive
      accent={accent}
      style={{ "--i": index } as CSSProperties}
      onPointerEnter={schedulePrefetch}
      onPointerLeave={cancelPrefetch}
      onFocus={schedulePrefetch}
      onTouchStart={triggerImmediatePrefetch}
      className="stagger-item cv-auto p-5 sm:p-6 flex flex-col justify-between group"
    >
      <div>
        <div className="flex flex-wrap items-start justify-between gap-2 mb-2.5">
          <Badge tone={catTone} className="font-mono uppercase tracking-wide">
            {exam.category_id} · {exam.year} 年
          </Badge>

          {hasPastResult ? (
            <Badge
              tone={pastIsPassed ? "success" : "danger"}
              className="shrink-0 animate-pop"
            >
              <Award className="w-3 h-3" />
              <span>
                最近 {pastScore}分（{pastIsPassed ? "合格" : "未达标"}）
              </span>
            </Badge>
          ) : hasDraft ? (
            <Badge tone="warning" className="shrink-0 animate-pop">
              <Clock className="w-3 h-3" />
              <span>模考暂存中</span>
            </Badge>
          ) : null}
        </div>

        <h3 className="text-base sm:text-lg font-bold text-fg leading-snug group-hover:text-primary transition-colors">
          {exam.title}
        </h3>

        <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-fg-subtle font-medium">
          <span className="inline-flex items-center gap-1">
            <Clock className="w-3.5 h-3.5 text-primary/70" />
            <span>限时 {exam.duration_minutes} 分钟</span>
          </span>
          <span className="inline-flex items-center gap-1">
            <HelpCircle className="w-3.5 h-3.5 text-accent-violet/80" />
            <span>满分 {exam.total_score} 分</span>
          </span>
          <span className="font-mono tabular-nums">共 {qCount} 题</span>
        </div>

        <div className="mt-3 sm:mt-4 p-2.5 sm:p-3.5 rounded-xl bg-surface-2/85 border border-border/80 space-y-2 sm:space-y-2.5">
          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="inline-flex items-center gap-1.5 text-fg-muted font-medium">
              <Award className="w-3.5 h-3.5 text-accent-coral shrink-0" />
              <span>限时模考</span>
            </span>
            {stats.hasExamRecord ? (
              <div className="flex items-center gap-2 font-mono tabular-nums">
                <span className="font-bold text-fg">
                  {stats.examScore}{" "}
                  <span className="text-[11px] font-normal text-fg-subtle">
                    / {stats.examTotalScore}分
                  </span>
                </span>
                <Badge
                  tone={stats.examIsPassed ? "success" : "danger"}
                  className="text-[10px]"
                >
                  正确率 {stats.examAccuracy}%
                </Badge>
              </div>
            ) : (
              <span className="text-[11px] text-fg-subtle">尚未模考</span>
            )}
          </div>

          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1 text-xs">
              <span className="inline-flex items-center gap-1.5 text-fg-muted font-medium">
                <Target className="w-3.5 h-3.5 text-primary shrink-0" />
                <span>精读进度</span>
              </span>
              {stats.hasPracticeRecord ? (
                <div className="flex flex-wrap items-center gap-1.5 font-mono tabular-nums">
                  <span className="text-[11px] text-fg-muted">
                    {stats.practiceAnsweredCount}/{stats.practiceTotalQuestions}{" "}
                    题（{stats.practicePercent}%）
                  </span>
                  {!stats.practiceStatsDirty && (
                    <Badge tone="primary" className="text-[10px] whitespace-nowrap">
                      正确率 {stats.practiceAccuracy}%
                    </Badge>
                  )}
                </div>
              ) : (
                <span className="text-[11px] text-fg-subtle font-mono tabular-nums">
                  未开始（0/{stats.practiceTotalQuestions}题）
                </span>
              )}
            </div>
            <ProgressBar value={stats.practicePercent} max={100} tone={barTone} />
          </div>
        </div>
      </div>

      <div className="mt-4 sm:mt-5 pt-3.5 sm:pt-4 border-t border-border/80 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 flex-1 min-w-0">
          <Link
            href={`/practice?id=${exam.id}`}
            className="flex-1 sm:flex-initial min-h-[40px] sm:min-h-[38px] inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold bg-surface-2 hover:bg-primary-soft hover:text-primary-soft-fg hover:border-primary/30 text-fg border border-border transition-[transform,background-color,border-color,color] duration-200 ease-spring active:scale-[0.97] min-w-0"
          >
            <BookOpen className="w-3.5 h-3.5 text-primary shrink-0" />
            <span className="truncate">
              {stats.hasPracticeRecord
                ? `继续精读 (${stats.practiceAnsweredCount}/${stats.practiceTotalQuestions})`
                : "开始精读"}
            </span>
          </Link>

          <Link
            href={`/exam?id=${exam.id}`}
            className="flex-1 sm:flex-initial min-h-[40px] sm:min-h-[38px] inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold bg-brand text-primary-fg shadow-brand hover:shadow-brand-lg hover:-translate-y-0.5 btn-sheen transition-[transform,opacity] duration-200 ease-spring active:scale-[0.97] min-w-0"
          >
            <Play className="w-3 h-3 fill-current shrink-0" />
            <span className="truncate">
              {hasDraft
                ? "继续模考"
                : stats.hasExamRecord
                  ? "模考复盘"
                  : "开始模考"}
            </span>
          </Link>
        </div>

        <Link
          href={`/exam?id=${exam.id}&mode=print`}
          title="打印练习卷"
          aria-label={`打印或导出 ${exam.title}`}
          className="w-9 h-9 inline-flex items-center justify-center text-fg-muted hover:text-primary hover:bg-primary-soft/60 border border-transparent hover:border-primary/25 rounded-xl transition-[background-color,border-color,color] duration-200 shrink-0"
        >
          <Printer className="w-4 h-4" />
        </Link>
      </div>
    </Card>
  );
});
