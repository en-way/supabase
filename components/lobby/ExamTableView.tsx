"use client";

import { memo, useCallback, useEffect, useRef } from "react";
import Link from "next/link";
import type { ExamRecord } from "@/types/exam";
import type { ExamCardStats, LocalLearningState } from "@/types/storage";
import { getExamCardStats } from "@/lib/storage/stats";
import { prefetchExamDetail } from "@/lib/examLoader";
import { Badge } from "@/components/ui/Badge";
import { Card } from "@/components/ui/Card";
import { ProgressBar } from "@/components/ui/ProgressBar";
import { BookOpen, Play, Printer } from "lucide-react";

interface ExamTableViewProps {
  exams: ExamRecord[];
  localState: LocalLearningState | null;
  statsByExamId: Map<string, ExamCardStats>;
}

const PREFETCH_HOVER_DELAY_MS = 120;

export const ExamTableView = memo(function ExamTableView({
  exams,
  localState,
  statsByExamId,
}: ExamTableViewProps) {
  const hoverTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const cancelPrefetchTimer = useCallback(() => {
    if (hoverTimerRef.current !== null) {
      clearTimeout(hoverTimerRef.current);
      hoverTimerRef.current = null;
    }
  }, []);

  const schedulePrefetch = useCallback(
    (examId: string) => {
      cancelPrefetchTimer();
      hoverTimerRef.current = setTimeout(() => {
        hoverTimerRef.current = null;
        prefetchExamDetail(examId);
      }, PREFETCH_HOVER_DELAY_MS);
    },
    [cancelPrefetchTimer]
  );

  useEffect(() => cancelPrefetchTimer, [cancelPrefetchTimer]);

  return (
    <Card className="overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="bg-surface-2/80 border-b border-border text-[11px] font-bold text-fg-subtle uppercase tracking-wider">
            <tr>
              <th className="py-3 px-3 lg:px-4">真题考卷</th>
              <th className="py-3 px-2.5 lg:px-3">题量 / 时长</th>
              <th className="py-3 px-3 lg:px-4">精读进度</th>
              <th className="py-3 px-3 lg:px-4">模考记录</th>
              <th className="py-3 px-3 lg:px-4 text-right">操作</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border/70">
            {exams.map((exam) => {
              const draft = localState?.examDrafts?.[exam.id];
              const qCount = exam.questions?.[0]?.count || 0;
              const stats =
                statsByExamId.get(exam.id) ||
                getExamCardStats(exam.id, exam.total_score, qCount, localState);

              return (
                <tr
                  key={exam.id}
                  onPointerEnter={() => schedulePrefetch(exam.id)}
                  onPointerLeave={cancelPrefetchTimer}
                  onFocus={() => schedulePrefetch(exam.id)}
                  onTouchStart={() => prefetchExamDetail(exam.id)}
                  className="hover:bg-surface-2/60 transition-colors group"
                >
                  <td className="py-3.5 px-3 lg:px-4">
                    <div className="flex items-center gap-2">
                      <Badge tone="neutral" className="font-mono uppercase shrink-0">
                        {exam.category_id} · {exam.year}
                      </Badge>
                      <span className="font-bold text-fg group-hover:text-primary transition-colors truncate max-w-[160px] lg:max-w-xs">
                        {exam.title}
                      </span>
                    </div>
                  </td>

                  <td className="py-3.5 px-2.5 lg:px-3 text-fg-muted font-mono tabular-nums text-[11px] whitespace-nowrap">
                    {qCount} 题 · {exam.duration_minutes} 分钟
                  </td>

                  <td className="py-3.5 px-3 lg:px-4">
                    {stats.hasPracticeRecord ? (
                      <div className="space-y-1.5 min-w-[168px] max-w-[220px]">
                        <div className="flex items-center justify-between gap-2 text-[11px] font-mono tabular-nums whitespace-nowrap">
                          <span className="text-fg-muted font-medium">
                            {stats.practiceAnsweredCount}/{stats.practiceTotalQuestions} 题 (
                            {stats.practicePercent}%)
                          </span>
                          <span className="font-bold text-primary shrink-0">
                            正确率 {stats.practiceAccuracy}%
                          </span>
                        </div>
                        <ProgressBar value={stats.practicePercent} max={100} tone="primary" />
                      </div>
                    ) : (
                      <span className="text-[11px] text-fg-subtle">未开始</span>
                    )}
                  </td>

                  <td className="py-3.5 px-3 lg:px-4 font-mono tabular-nums whitespace-nowrap">
                    {stats.hasExamRecord ? (
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-fg text-xs">
                          {stats.examScore}{" "}
                          <span className="text-[10px] text-fg-subtle font-normal">
                            / {stats.examTotalScore}分
                          </span>
                        </span>
                        <Badge tone={stats.examIsPassed ? "success" : "danger"} className="text-[10px]">
                          正确率 {stats.examAccuracy}%
                        </Badge>
                      </div>
                    ) : draft ? (
                      <Badge tone="warning" className="text-[11px]">
                        答题暂存中
                      </Badge>
                    ) : (
                      <span className="text-[11px] text-fg-subtle">尚未模考</span>
                    )}
                  </td>

                  <td className="py-3.5 px-3 lg:px-4 text-right whitespace-nowrap">
                    <div className="flex items-center justify-end gap-1.5">
                      <Link
                        href={`/practice?id=${exam.id}`}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-surface-2 hover:bg-border/60 text-fg border border-border transition-colors active:scale-95"
                      >
                        <BookOpen className="w-3 h-3 text-fg-muted" />
                        <span>{stats.hasPracticeRecord ? "继续精读" : "精读"}</span>
                      </Link>

                      <Link
                        href={`/exam?id=${exam.id}`}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-bold bg-primary hover:opacity-95 text-primary-fg shadow-1 transition-[transform,opacity] active:scale-95"
                      >
                        <Play className="w-3 h-3 fill-current" />
                        <span>
                          {draft ? "继续模考" : stats.hasExamRecord ? "模考复盘" : "模考"}
                        </span>
                      </Link>

                      <Link
                        href={`/exam?id=${exam.id}&mode=print`}
                        title="导出或打印标准纸质练习卷"
                        aria-label={`打印或导出 ${exam.title}`}
                        className="p-1.5 text-fg-subtle hover:text-fg hover:bg-surface-2 rounded-lg transition-colors"
                      >
                        <Printer className="w-3.5 h-3.5" />
                      </Link>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </Card>
  );
});
