"use client";

import { useState, useEffect, useMemo, useRef, useCallback } from "react";
import Link from "next/link";
import dynamic from "next/dynamic";
import { getActiveMotionLevel } from "@/lib/motionPref";
import {
  getLocalState,
  subscribeLocalState,
  toggleMistakeMastered,
  removeMistake,
  normalizeOptions,
  getLastReconcileTimestamp,
  setLastReconcileTimestamp,
  clearLastReconcileTimestamp,
} from "@/lib/storage/local";
import type { MistakeItem } from "@/types/storage";
import { supabase } from "@/lib/supabase";
import { fetchExamDetailWithFallback, clearStaticExamCache } from "@/lib/examLoader";
import { downloadTextFile } from "@/lib/downloadText";
import type { PassageRecord, QuestionRecord, RawQuestionOptions } from "@/types/exam";
import type { OnlineQuestionDetail } from "@/components/mistakes/types";
import type { SideBySideState } from "@/components/mistakes/MistakeStudioModal";
import { MistakeCard } from "@/components/mistakes/MistakeCard";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { EmptyState, Spinner } from "@/components/ui/Feedback";
import { Select } from "@/components/ui/Field";
import { PageHeader } from "@/components/ui/PageHeader";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import { useMountTransition } from "@/components/motion/useMountTransition";
import {
  AlertCircle,
  CheckCircle2,
  ChevronDown,
  RotateCcw,
  Printer,
  Download,
  Sparkles,
} from "lucide-react";

const LIST_BATCH_SIZE = 30;

const MistakeStudioModal = dynamic(
  () => import("@/components/mistakes/MistakeStudioModal"),
  { ssr: false }
);

type FallbackPassageRef = NonNullable<OnlineQuestionDetail["passages"]>;
type FallbackExamRef = NonNullable<OnlineQuestionDetail["exams"]>;

interface FallbackQuestionRow {
  id: string;
  exam_id: string | null;
  passage_id: string | null;
  category_id: string | null;
  q_type: string;
  stem: string;
  options: RawQuestionOptions;
  correct_answer: string;
  explanation: string | null;
  points: number | null;
  sort_order: number | null;
  passages: FallbackPassageRef | FallbackPassageRef[] | null;
  exams: FallbackExamRef | FallbackExamRef[] | null;
}

const unwrapRelation = <T,>(value: T | T[] | null | undefined): T | null =>
  Array.isArray(value) ? (value[0] ?? null) : (value ?? null);

const questionDetailsCache = new Map<string, OnlineQuestionDetail>();

export default function MistakesPage() {
  const [mistakes, setMistakes] = useState<MistakeItem[]>([]);
  const [questionMap, setQuestionMap] = useState<
    Record<string, OnlineQuestionDetail>
  >({});
  const [isLoadingOnline, setIsLoadingOnline] = useState(false);
  const [activeTab, setActiveTab] = useState<"unmastered" | "mastered">(
    "unmastered"
  );
  const [categoryFilter, setCategoryFilter] = useState<string>("all");
  const [selectedExamId, setSelectedExamId] = useState<string>("all");

  const [retestAnswers, setRetestAnswers] = useState<Record<string, string>>({});
  const [congratsId, setCongratsId] = useState<string | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [isReconciling, setIsReconciling] = useState(false);

  const [sideBySideItem, setSideBySideItem] = useState<SideBySideState | null>(
    null
  );
  const [studioNavTransition, setStudioNavTransition] = useState<{
    dir: "next" | "prev" | "none";
    seq: number;
  }>({ dir: "none", seq: 0 });
  const [printWithAnswers, setPrintWithAnswers] = useState(true);
  const [showMobileTools, setShowMobileTools] = useState(false);
  const [visibleCount, setVisibleCount] = useState(LIST_BATCH_SIZE);
  const [isPrinting, setIsPrinting] = useState(false);
  const [exitingIds, setExitingIds] = useState<Set<string>>(() => new Set());

  const mountedRef = useRef(true);
  const fetchSeqRef = useRef(0);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const rowExitTimersRef = useRef<Map<ReturnType<typeof setTimeout>, () => void>>(new Map());
  const inFlightExitIdsRef = useRef<Set<string>>(new Set());

  const showToast = useCallback((msg: string) => {
    if (!mountedRef.current) return;
    if (toastTimerRef.current !== null) {
      clearTimeout(toastTimerRef.current);
    }
    setToastMsg(msg);
    toastTimerRef.current = setTimeout(() => {
      toastTimerRef.current = null;
      if (mountedRef.current) setToastMsg(null);
    }, 3500);
  }, []);

  const fetchOnlineQuestionDetails = useCallback(
    async (items: MistakeItem[], skipAutoReconcile = false) => {
      if (!items || items.length === 0) return;
      const seq = ++fetchSeqRef.current;

      const allIds = Array.from(new Set(items.map((m) => m.questionId)));
      let missingIds = allIds.filter((id) => !questionDetailsCache.has(id));
      let missingIdSet = new Set(missingIds);

      const initialMap: Record<string, OnlineQuestionDetail> = {};
      allIds.forEach((id) => {
        const cached = questionDetailsCache.get(id);
        if (cached) {
          initialMap[id] = cached;
        }
      });
      setQuestionMap(initialMap);

      if (missingIds.length === 0) return;

      setIsLoadingOnline(true);
      try {
        const missingItems = items.filter((m) => missingIdSet.has(m.questionId));
        const examIdsToFetch = Array.from(
          new Set(
            missingItems
              .map((m) => m.examId)
              .filter((id): id is string => Boolean(id))
          )
        );

        if (examIdsToFetch.length > 0) {
          const examDetails = await Promise.all(
            examIdsToFetch.map((id) => fetchExamDetailWithFallback(id))
          );
          if (!mountedRef.current || seq !== fetchSeqRef.current) return;

          examDetails.forEach((detail) => {
            if (!detail || !Array.isArray(detail.questions)) return;
            const passageMap = new Map<string, PassageRecord>(
              (detail.passages || []).map((p: PassageRecord) => [p.id, p])
            );

            detail.questions.forEach((q: QuestionRecord) => {
              if (missingIdSet.has(q.id)) {
                const passage = q.passage_id
                  ? passageMap.get(q.passage_id) || null
                  : null;
                const detailItem: OnlineQuestionDetail = {
                  id: q.id,
                  exam_id: q.exam_id || detail.exam?.id || "",
                  passage_id: q.passage_id ?? null,
                  category_id: q.category_id || detail.exam?.category_id || "ky1",
                  q_type: q.q_type,
                  stem: q.stem,
                  options: normalizeOptions(q.options),
                  correct_answer: q.correct_answer,
                  explanation: q.explanation || "",
                  points:
                    q.points !== undefined && q.points !== null
                      ? Number(q.points)
                      : 2,
                  sort_order: q.sort_order || 0,
                  passages: passage,
                  exams: detail.exam,
                };
                questionDetailsCache.set(q.id, detailItem);
                initialMap[q.id] = detailItem;
              }
            });
          });

          missingIds = missingIds.filter((id) => !questionDetailsCache.has(id));
          missingIdSet = new Set(missingIds);
          setQuestionMap({ ...initialMap });
        }

        if (missingIds.length > 0) {
          const CHUNK_SIZE = 50;
          for (let i = 0; i < missingIds.length; i += CHUNK_SIZE) {
            const chunk = missingIds.slice(i, i + CHUNK_SIZE);
            const { data, error } = await supabase
              .from("questions")
              .select(
                `
                id, exam_id, passage_id, category_id, q_type, stem, options, correct_answer, explanation, points, sort_order,
                passages (id, title, content, section_type),
                exams (id, title, year)
              `
              )
              .in("id", chunk);

            if (!mountedRef.current || seq !== fetchSeqRef.current) return;
            if (!error && data) {
              (data as unknown as FallbackQuestionRow[]).forEach((q) => {
                const detail: OnlineQuestionDetail = {
                  id: q.id,
                  exam_id: q.exam_id || "",
                  passage_id: q.passage_id,
                  category_id: q.category_id || "ky1",
                  q_type: q.q_type,
                  stem: q.stem,
                  options: normalizeOptions(q.options),
                  correct_answer: q.correct_answer,
                  explanation: q.explanation || "",
                  points:
                    q.points !== undefined && q.points !== null
                      ? Number(q.points)
                      : 2,
                  sort_order: q.sort_order || 0,
                  passages: unwrapRelation(q.passages),
                  exams: unwrapRelation(q.exams),
                };
                questionDetailsCache.set(q.id, detail);
                initialMap[q.id] = detail;
              });
            }
          }
          setQuestionMap({ ...initialMap });
        }

        if (!skipAutoReconcile) {
          const {
            data: { session },
          } = await supabase.auth.getSession();
          if (!mountedRef.current || seq !== fetchSeqRef.current) return;
          const uid = session?.user?.id || null;
          if (uid) {
            const lastRecon = getLastReconcileTimestamp(uid);
            if (Date.now() - lastRecon > 7 * 24 * 60 * 60 * 1000) {
              const { reconcileLearningState } = await import(
                "@/lib/storage/reconcile"
              );
              const recon = await reconcileLearningState();
              if (!mountedRef.current || seq !== fetchSeqRef.current) return;
              if (recon.completed) {
                setLastReconcileTimestamp(uid, Date.now());
              }
              if (recon.hasChanges) {
                setMistakes(getLocalState().mistakes);
                showToast(recon.summaryText);
              }
            }
          }
        }
      } catch (err) {
        if (mountedRef.current && seq === fetchSeqRef.current) {
          console.error("Failed to fetch questions details batch:", err);
        }
      } finally {
        if (mountedRef.current && seq === fetchSeqRef.current) {
          setIsLoadingOnline(false);
        }
      }
    },
    [showToast]
  );

  const loadLocalMistakes = useCallback(() => {
    const state = getLocalState();
    const loadedMistakes = state.mistakes || [];
    setMistakes(loadedMistakes);
    fetchOnlineQuestionDetails(loadedMistakes);
  }, [fetchOnlineQuestionDetails]);

  useEffect(() => {
    mountedRef.current = true;
    const exitTimers = rowExitTimersRef.current;
    loadLocalMistakes();
    const unsubscribe = subscribeLocalState((state) => {
      if (!mountedRef.current) return;
      const nextMistakes = state.mistakes || [];
      setMistakes(nextMistakes);
      if (
        nextMistakes.some(
          (m) => m && m.questionId && !questionDetailsCache.has(m.questionId)
        )
      ) {
        fetchOnlineQuestionDetails(nextMistakes);
      }
    });
    const handleVersionUpdated = () => {
      questionDetailsCache.clear();
      loadLocalMistakes();
    };
    const handleBeforePrint = () => setIsPrinting(true);
    const handleAfterPrint = () => setIsPrinting(false);

    window.addEventListener("enway_exam_version_updated", handleVersionUpdated);
    window.addEventListener("beforeprint", handleBeforePrint);
    window.addEventListener("afterprint", handleAfterPrint);
    return () => {
      mountedRef.current = false;
      unsubscribe();
      window.removeEventListener(
        "enway_exam_version_updated",
        handleVersionUpdated
      );
      window.removeEventListener("beforeprint", handleBeforePrint);
      window.removeEventListener("afterprint", handleAfterPrint);
      if (toastTimerRef.current !== null) {
        clearTimeout(toastTimerRef.current);
        toastTimerRef.current = null;
      }
      exitTimers.forEach((flushAction, t) => {
        clearTimeout(t);
        try {
          flushAction();
        } catch {}
      });
      exitTimers.clear();
    };
  }, [loadLocalMistakes, fetchOnlineQuestionDetails]);

  useEffect(() => {
    setVisibleCount(LIST_BATCH_SIZE);
  }, [activeTab, categoryFilter, selectedExamId]);

  const handleManualReconcile = async () => {
    if (isReconciling) return;
    setIsReconciling(true);
    try {
      await clearStaticExamCache();
      questionDetailsCache.clear();
      const {
        data: { session },
      } = await supabase.auth.getSession();
      const uid = session?.user?.id || null;
      clearLastReconcileTimestamp(uid);
      const { reconcileLearningState } = await import("@/lib/storage/reconcile");
      const recon = await reconcileLearningState();
      if (!mountedRef.current) return;
      if (recon.completed && uid) {
        setLastReconcileTimestamp(uid, Date.now());
      }
      const latestMistakes = getLocalState().mistakes || [];
      setMistakes(latestMistakes);
      await fetchOnlineQuestionDetails(latestMistakes, true);
      if (!mountedRef.current) return;
      if (!recon.completed) {
        showToast(
          recon.summaryText || "云端核对未完成，已安全保留当前本地错题状态"
        );
      } else {
        showToast(
          recon.hasChanges
            ? `核对完成：${recon.summaryText}`
            : "已核对完成，本地错题考点均为最新"
        );
      }
    } catch (e) {
      console.error("Manual reconcile failed:", e);
      showToast("核对网络异常，已保持当前本地错题状态");
    } finally {
      if (mountedRef.current) setIsReconciling(false);
    }
  };

  const runWithRowExit = useCallback((qId: string, action: () => void) => {
    if (getActiveMotionLevel() === "off") {
      action();
      return;
    }
    if (inFlightExitIdsRef.current.has(qId)) return;
    inFlightExitIdsRef.current.add(qId);
    setExitingIds((prev) => {
      const next = new Set(prev);
      next.add(qId);
      return next;
    });
    const runAction = () => {
      inFlightExitIdsRef.current.delete(qId);
      action();
    };
    const timer = setTimeout(() => {
      rowExitTimersRef.current.delete(timer);
      runAction();
      if (mountedRef.current) {
        setExitingIds((prev) => {
          if (!prev.has(qId)) return prev;
          const next = new Set(prev);
          next.delete(qId);
          return next;
        });
      }
    }, 280);
    rowExitTimersRef.current.set(timer, runAction);
  }, []);

  const handleToggle = useCallback(
    (qId: string) => {
      runWithRowExit(qId, () => {
        toggleMistakeMastered(qId);
        setSideBySideItem((prev) => {
          if (!prev || prev.mistake.questionId !== qId) return prev;
          return {
            ...prev,
            mistake: {
              ...prev.mistake,
              isMastered: !prev.mistake.isMastered,
            },
          };
        });
      });
    },
    [runWithRowExit]
  );

  const handleDelete = useCallback(
    (qId: string) => {
      if (window.confirm("确定将这道错题从错题本中移除吗？")) {
        runWithRowExit(qId, () => {
          removeMistake(qId);
          setSideBySideItem((prev) =>
            prev && prev.mistake.questionId === qId ? null : prev
          );
        });
      }
    },
    [runWithRowExit]
  );

  const handleRetestOption = useCallback(
    (questionId: string, correctAnswer: string, optionKey: string) => {
      setRetestAnswers((prev) => ({ ...prev, [questionId]: optionKey }));
      if (optionKey === correctAnswer) {
        setCongratsId(questionId);
      }
    },
    []
  );

  const handleConfirmMastered = useCallback(
    (qId: string) => {
      setCongratsId(null);
      runWithRowExit(qId, () => {
        toggleMistakeMastered(qId, true);
        setSideBySideItem((prev) => {
          if (!prev || prev.mistake.questionId !== qId) return prev;
          return {
            ...prev,
            mistake: { ...prev.mistake, isMastered: true },
          };
        });
      });
    },
    [runWithRowExit]
  );

  const categoryMistakes = useMemo(() => {
    return mistakes
      .filter((m) => (activeTab === "unmastered" ? !m.isMastered : m.isMastered))
      .filter((m) =>
        categoryFilter === "all" ? true : m.categoryId === categoryFilter
      );
  }, [mistakes, activeTab, categoryFilter]);

  const examOptions = useMemo(() => {
    const map = new Map<
      string,
      { id: string; title: string; year: number; count: number }
    >();
    categoryMistakes.forEach((m) => {
      const detail = questionMap[m.questionId];
      const examId = m.examId || detail?.exam_id || "";
      if (!examId) return;
      const year = detail?.exams?.year ?? 0;
      const rawTitle = detail?.exams?.title || "历年真题";
      const displayTitle =
        year && !rawTitle.includes(String(year))
          ? `${year}年 ${rawTitle}`
          : rawTitle;
      const existing = map.get(examId);
      if (existing) {
        existing.count += 1;
      } else {
        map.set(examId, { id: examId, title: displayTitle, year, count: 1 });
      }
    });
    return Array.from(map.values()).sort((a, b) => {
      if (b.year !== a.year) return b.year - a.year;
      return a.title.localeCompare(b.title, "zh-CN");
    });
  }, [categoryMistakes, questionMap]);

  useEffect(() => {
    if (
      selectedExamId !== "all" &&
      !examOptions.some((opt) => opt.id === selectedExamId)
    ) {
      setSelectedExamId("all");
    }
  }, [examOptions, selectedExamId]);

  const filteredMistakes = useMemo(() => {
    if (selectedExamId === "all") return categoryMistakes;
    return categoryMistakes.filter((m) => {
      const examId = m.examId || questionMap[m.questionId]?.exam_id || "";
      return examId === selectedExamId;
    });
  }, [categoryMistakes, selectedExamId, questionMap]);

  const questionMapRef = useRef(questionMap);
  questionMapRef.current = questionMap;

  const handleOpenSideBySide = useCallback(
    (mistake: MistakeItem, index: number) => {
      const detail = questionMapRef.current[mistake.questionId];
      if (detail) {
        setStudioNavTransition({ dir: "none", seq: 0 });
        setSideBySideItem({ mistake, detail, index });
      } else {
        showToast("题目正在联网拉取中，请稍候点击...");
      }
    },
    [showToast]
  );

  const handleNavigateSideBySide = useCallback(
    (direction: "prev" | "next") => {
      setSideBySideItem((prev) => {
        if (!prev) return null;
        if (filteredMistakes.length === 0) return null;
        const currentPos = filteredMistakes.findIndex(
          (m) => m.questionId === prev.mistake.questionId
        );
        let targetIdx =
          currentPos >= 0
            ? direction === "prev"
              ? currentPos - 1
              : currentPos + 1
            : direction === "prev"
              ? prev.index - 1
              : prev.index;

        if (targetIdx < 0) targetIdx = filteredMistakes.length - 1;
        else if (targetIdx >= filteredMistakes.length) targetIdx = 0;

        const nextMistake = filteredMistakes[targetIdx];
        if (!nextMistake) return prev;
        const detail = questionMapRef.current[nextMistake.questionId];
        if (!detail) return prev;
        setStudioNavTransition((t) => ({ dir: direction, seq: t.seq + 1 }));
        return { mistake: nextMistake, detail, index: targetIdx };
      });
    },
    [filteredMistakes]
  );

  const handleExportTxt = () => {
    if (filteredMistakes.length === 0) {
      showToast("当前列表暂无错题可导出");
      return;
    }

    let textContent = `===============================\n`;
    textContent += `Enway 英语智能错题练习集 (${new Date().toLocaleDateString()})\n`;
    textContent += `总计错题: ${filteredMistakes.length} 道\n`;
    textContent += `===============================\n\n`;

    filteredMistakes.forEach((item, idx) => {
      const detail = questionMap[item.questionId];
      const stemText = detail?.stem || item.stem || "（题目加载中）";
      const opts = detail?.options || item.options || [];
      const corr = detail?.correct_answer || item.correctAnswer || "详见系统";
      const expl = detail?.explanation || item.explanation || "详见系统";

      textContent += `【第 ${idx + 1} 题】(错误次数: ${item.wrongCount})\n`;
      if (detail?.exams?.title) textContent += `[所属试卷]: ${detail.exams.title}\n`;
      if (detail?.passages?.content) {
        textContent += `[篇章材料]:\n${detail.passages.content}\n\n`;
      }
      textContent += `${stemText}\n\n`;
      opts.forEach((opt) => {
        textContent += `  ${opt.key}. ${opt.text}\n`;
      });
      textContent += `\n[正确答案]: ${corr}\n`;
      textContent +=
        item.wrongAnswer && item.wrongAnswer !== "未作答"
          ? `[上次选错]: ${item.wrongAnswer}\n`
          : `[作答状态]: 上次未作答\n`;
      textContent += `[考点解析]: ${expl}\n`;
      textContent += `--------------------------------------------------\n\n`;
    });

    downloadTextFile(
      `Enway_真题错题研习集_${new Date().toISOString().slice(0, 10)}.txt`,
      textContent
    );
  };

  const handlePrint = () => {
    setIsPrinting(true);
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        window.print();
      });
    });
  };

  const { unmasteredCount, masteredCount } = useMemo(() => {
    let mastered = 0;
    for (const m of mistakes) {
      if (m.isMastered) mastered++;
    }
    return {
      unmasteredCount: mistakes.length - mastered,
      masteredCount: mastered,
    };
  }, [mistakes]);

  const displayedMistakes = isPrinting
    ? filteredMistakes
    : filteredMistakes.slice(0, visibleCount);
  const remainingCount = Math.max(
    0,
    filteredMistakes.length - displayedMistakes.length
  );

  const lastToastRef = useRef<string | null>(null);
  if (toastMsg) lastToastRef.current = toastMsg;
  const toastTransition = useMountTransition(Boolean(toastMsg), 190);
  const displayToastMsg = toastMsg || lastToastRef.current;

  const lastStudioItemRef = useRef<SideBySideState | null>(null);
  if (sideBySideItem) lastStudioItemRef.current = sideBySideItem;
  const studioTransition = useMountTransition(Boolean(sideBySideItem), 180);
  const activeStudioItem = sideBySideItem || lastStudioItemRef.current;

  return (
    <div className="space-y-4 sm:space-y-6">
      {toastTransition.mounted && displayToastMsg && (
        <div
          data-exiting={toastTransition.exiting ? "true" : undefined}
          className={`fixed top-20 left-4 right-4 sm:left-auto sm:right-6 sm:max-w-md z-toast p-3.5 bg-fg text-bg rounded-2xl shadow-pop border border-border flex items-center gap-2.5 text-xs font-semibold ${
            toastTransition.exiting
              ? "animate-out fade-out slide-out-to-top-3 duration-180 pointer-events-none"
              : "animate-in fade-in slide-in-from-top-3 duration-200"
          }`}
        >
          <Sparkles className="w-4 h-4 text-warning shrink-0" />
          <span>{displayToastMsg}</span>
        </div>
      )}

      <PageHeader
        icon={<AlertCircle className="w-5 h-5 text-warning" />}
        title="错题本"
        description="重做错题或对照原文复盘"
        badge={
          isLoadingOnline ? (
            <Badge tone="neutral">
              <Spinner className="w-3 h-3" />
              <span>加载题目中...</span>
            </Badge>
          ) : undefined
        }
        actions={
          <div className="w-full sm:w-auto">
            {/* Mobile Compact Utility Toggle (< sm) */}
            <div className="flex sm:hidden items-center gap-2">
              <Button
                variant="secondary"
                size="sm"
                onClick={handleManualReconcile}
                disabled={isReconciling}
                title="核对最新题目"
              >
                <RotateCcw
                  className={`w-3.5 h-3.5 ${isReconciling ? "animate-spin" : ""}`}
                />
                <span>{isReconciling ? "核对中..." : "核对题目"}</span>
              </Button>
              <Button
                variant={showMobileTools ? "primary" : "secondary"}
                size="sm"
                onClick={() => setShowMobileTools((prev) => !prev)}
                aria-expanded={showMobileTools}
              >
                <Printer className="w-3.5 h-3.5" />
                <span>导出 / 打印</span>
                <ChevronDown
                  className={`w-3.5 h-3.5 transition-transform duration-200 ${
                    showMobileTools ? "rotate-180" : ""
                  }`}
                />
              </Button>
            </div>

            {/* Desktop Full Action Row (sm+) */}
            <div className="hidden sm:flex flex-wrap items-center gap-2">
              <Button
                variant="secondary"
                size="sm"
                onClick={handleManualReconcile}
                disabled={isReconciling}
                title="核对最新题目"
              >
                <RotateCcw
                  className={`w-3.5 h-3.5 ${isReconciling ? "animate-spin" : ""}`}
                />
                <span>{isReconciling ? "核对中..." : "核对题目"}</span>
              </Button>
              <Button variant="secondary" size="sm" onClick={handleExportTxt}>
                <Download className="w-3.5 h-3.5" />
                <span>导出 TXT</span>
              </Button>
              <Button size="sm" onClick={handlePrint}>
                <Printer className="w-3.5 h-3.5" />
                <span>打印 / 导出 PDF</span>
              </Button>
            </div>
          </div>
        }
      />

      {showMobileTools && (
        <div className="sm:hidden p-3 rounded-2xl bg-surface border border-border shadow-card space-y-2.5 animate-in fade-in duration-150 no-print">
          <div className="grid grid-cols-2 gap-2">
            <Button variant="secondary" size="sm" onClick={handleExportTxt} className="w-full">
              <Download className="w-3.5 h-3.5" />
              <span>导出 TXT</span>
            </Button>
            <Button size="sm" onClick={handlePrint} className="w-full">
              <Printer className="w-3.5 h-3.5" />
              <span>打印 / 导出 PDF</span>
            </Button>
          </div>
          <div className="flex items-center justify-between gap-2 pt-2 border-t border-border/70 text-xs">
            <span className="text-fg-subtle">打印视图：</span>
            <Button
              variant={printWithAnswers ? "secondary" : "ghost"}
              size="sm"
              onClick={() => setPrintWithAnswers(!printWithAnswers)}
              className="h-9 min-h-9 text-xs border border-border whitespace-nowrap"
            >
              {printWithAnswers ? "含答案与解析" : "仅题目（做题卷）"}
            </Button>
          </div>
        </div>
      )}

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-3 border-b border-border pb-3 no-print">
        <SegmentedControl
          value={activeTab}
          onChange={setActiveTab}
          size="sm"
          fullWidthOnMobile
          options={[
            { value: "unmastered", label: `待复习 (${unmasteredCount})` },
            { value: "mastered", label: `已掌握归档 (${masteredCount})` },
          ]}
        />

        <div className="grid grid-cols-2 sm:flex sm:flex-wrap sm:items-center gap-2 sm:gap-3 text-xs text-fg-muted w-full sm:w-auto">
          <div className="flex items-center gap-1.5 min-w-0 sm:w-auto">
            <span className="hidden sm:inline text-fg-subtle whitespace-nowrap shrink-0">
              科目：
            </span>
            <Select
              compact
              aria-label="筛选科目"
              value={categoryFilter}
              onChange={(e) => {
                setCategoryFilter(e.target.value);
                setSelectedExamId("all");
              }}
              className="h-9 text-xs w-full min-w-0 sm:w-auto sm:min-w-[140px] truncate"
            >
              <option value="all">全部科目</option>
              <option value="ky1">考研英语一 (KY-1)</option>
              <option value="ky2">考研英语二 (KY-2)</option>
            </Select>
          </div>

          <div className="flex items-center gap-1.5 min-w-0 sm:w-auto">
            <span className="hidden sm:inline text-fg-subtle whitespace-nowrap shrink-0">
              试卷：
            </span>
            <Select
              compact
              aria-label="筛选试卷"
              value={selectedExamId}
              onChange={(e) => setSelectedExamId(e.target.value)}
              className="h-9 text-xs w-full min-w-0 sm:w-auto sm:min-w-[180px] sm:max-w-[260px] truncate"
            >
              <option value="all">全部试卷 ({categoryMistakes.length}题)</option>
              {examOptions.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {opt.title} ({opt.count}题)
                </option>
              ))}
            </Select>
          </div>

          <div className="hidden sm:flex items-center gap-1.5 shrink-0">
            <span className="text-fg-subtle whitespace-nowrap shrink-0">
              打印视图：
            </span>
            <Button
              variant={printWithAnswers ? "secondary" : "ghost"}
              size="sm"
              onClick={() => setPrintWithAnswers(!printWithAnswers)}
              className="h-9 min-h-9 text-xs border border-border whitespace-nowrap"
            >
              {printWithAnswers ? "含答案与解析" : "仅题目（做题卷）"}
            </Button>
          </div>
        </div>
      </div>

      <div className="hidden print-only text-center mb-6">
        <h1 className="text-2xl font-black mb-1">Enway 英语重点错题复习卷</h1>
        <p className="text-xs text-fg-muted">
          打印时间：{new Date().toLocaleDateString()} · 共 {filteredMistakes.length}{" "}
          道错题
        </p>
      </div>

      {filteredMistakes.length === 0 ? (
        <Card className="py-12 px-4 no-print">
          <EmptyState
            icon={<CheckCircle2 className="w-8 h-8 text-success" />}
            title="当前暂无待复习错题"
            description="前往真题大厅刷题或切换其他分类继续复习。"
            action={
              <Link
                href="/"
                className="inline-flex px-4 py-2 bg-primary text-primary-fg text-xs font-bold rounded-xl"
              >
                前往试卷大厅刷题
              </Link>
            }
          />
        </Card>
      ) : (
        <>
          <div
            key={`${activeTab}-${categoryFilter}-${selectedExamId}`}
            className="space-y-4 animate-tab-fade-in"
          >
            {displayedMistakes.map((item, idx) => (
              <MistakeCard
                key={item.questionId}
                item={item}
                index={idx}
                detail={questionMap[item.questionId]}
                retestAns={retestAnswers[item.questionId]}
                isShowCongrats={congratsId === item.questionId}
                isExiting={exitingIds.has(item.questionId)}
                printWithAnswers={printWithAnswers}
                onOpenSideBySide={handleOpenSideBySide}
                onToggleMastered={handleToggle}
                onDelete={handleDelete}
                onRetestOption={handleRetestOption}
                onConfirmMastered={handleConfirmMastered}
              />
            ))}
          </div>

          {remainingCount > 0 && (
            <div className="flex items-center justify-center gap-2.5 pt-2 no-print">
              <Button
                variant="secondary"
                size="sm"
                onClick={() => setVisibleCount((prev) => prev + LIST_BATCH_SIZE)}
              >
                加载更多（剩余 {remainingCount} 道）
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setVisibleCount(filteredMistakes.length)}
              >
                展开全部 ({filteredMistakes.length})
              </Button>
            </div>
          )}
        </>
      )}

      {studioTransition.mounted && activeStudioItem && (
        <MistakeStudioModal
          item={activeStudioItem}
          exiting={studioTransition.exiting}
          filteredMistakes={filteredMistakes}
          navTransition={studioNavTransition}
          retestAnswers={retestAnswers}
          congratsId={congratsId}
          onClose={() => setSideBySideItem(null)}
          onNavigate={handleNavigateSideBySide}
          onToggleMastered={handleToggle}
          onRetestOption={handleRetestOption}
          onConfirmMastered={handleConfirmMastered}
        />
      )}
    </div>
  );
}
