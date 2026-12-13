"use client";

import { Suspense, useState, useEffect, useRef, useCallback, useMemo } from "react";
import Link from "next/link";
import dynamic from "next/dynamic";
import { useSearchParams } from "next/navigation";
import { getLocalState, subscribeLocalState } from "@/lib/storage/local";
import { getExamCardStats } from "@/lib/storage/stats";
import type { ExamCardStats, LocalLearningState } from "@/types/storage";
import {
  fetchExamLobbyData,
  clearStaticExamCache,
  seedLobbyMemoryCache,
  prefetchExamDetail,
} from "@/lib/examLoader";
import { formatRemainingMinutes, type ResumeTarget } from "@/lib/lobbyStats";
import type { CategoryRecord, ExamLobbyData, ExamRecord } from "@/types/exam";
import { ExamCard } from "@/components/lobby/ExamCard";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { EmptyState, Skeleton } from "@/components/ui/Feedback";
import { CountUp } from "@/components/motion/CountUp";
import { RingProgress } from "@/components/motion/RingProgress";
import {
  BookOpen,
  Clock,
  Play,
  Flame,
  RefreshCw,
  Search,
  ChevronLeft,
  ChevronRight,
  X,
  LayoutGrid,
  List,
  ArrowRight,
  Sparkles,
} from "lucide-react";

const PAGE_SIZE = 8;

const ExamTableView = dynamic(
  () => import("@/components/lobby/ExamTableView").then((m) => m.ExamTableView),
  {
    ssr: false,
    loading: () => (
      <Card className="p-6 space-y-3">
        {[1, 2, 3, 4].map((i) => (
          <Skeleton key={i} className="h-10 w-full rounded-lg" />
        ))}
      </Card>
    ),
  }
);

function parseLobbySearch(params: URLSearchParams) {
  const cat = params.get("cat") || "all";
  const q = params.get("q") || "";
  const pageRaw = Number.parseInt(params.get("page") || "1", 10);
  const page = Number.isFinite(pageRaw) && pageRaw > 0 ? pageRaw : 1;
  return { cat, q, page };
}

export interface HomeLobbyClientProps {
  initialCategories: CategoryRecord[];
  initialExams: ExamRecord[];
}

function ExamLobbyContent({
  initialCategories,
  initialExams,
}: HomeLobbyClientProps) {
  const searchParams = useSearchParams();
  const initialQuery = parseLobbySearch(searchParams);
  const hasInitialData = initialExams.length > 0;

  const [exams, setExams] = useState<ExamRecord[]>(initialExams);
  const [categories, setCategories] = useState<CategoryRecord[]>(initialCategories);
  const [selectedCat, setSelectedCat] = useState<string>(initialQuery.cat);
  const [searchInput, setSearchInput] = useState<string>(initialQuery.q);
  const [currentPage, setCurrentPage] = useState<number>(initialQuery.page);
  const [loading, setLoading] = useState(!hasInitialData);
  const [refreshing, setRefreshing] = useState(false);
  const [localState, setLocalState] = useState<LocalLearningState | null>(null);
  const [viewMode, setViewMode] = useState<"grid" | "table">("grid");
  const [isDesktopMd, setIsDesktopMd] = useState(true);

  useEffect(() => {
    if (typeof window === "undefined" || !window.matchMedia) return;
    const mq = window.matchMedia("(min-width: 768px)");
    const update = () => setIsDesktopMd(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);

  const searchDebounceRef = useRef<number | null>(null);
  const lastWrittenQsRef = useRef<string | null>(null);
  const filterStateRef = useRef({
    cat: selectedCat,
    q: searchInput,
    page: currentPage,
  });
  filterStateRef.current = {
    cat: selectedCat,
    q: searchInput,
    page: currentPage,
  };

  const syncUrlParams = useCallback(
    (next: { cat?: string; q?: string; page?: number }) => {
      if (typeof window === "undefined") return;
      const cur = filterStateRef.current;
      const nextCat = next.cat !== undefined ? next.cat : cur.cat;
      const nextQ = next.q !== undefined ? next.q : cur.q;
      const nextPage = next.page !== undefined ? next.page : cur.page;

      const params = new URLSearchParams(window.location.search);
      if (nextCat && nextCat !== "all") params.set("cat", nextCat);
      else params.delete("cat");

      if (nextQ.trim()) params.set("q", nextQ.trim());
      else params.delete("q");

      if (nextPage > 1) params.set("page", String(nextPage));
      else params.delete("page");

      const qs = params.toString();
      lastWrittenQsRef.current = qs;
      const targetUrl = qs ? `${window.location.pathname}?${qs}` : window.location.pathname;
      const currentFull = `${window.location.pathname}${window.location.search}`;
      if (currentFull !== targetUrl) {
        window.history.replaceState(window.history.state, "", targetUrl);
      }
    },
    []
  );

  // Sync local state if Next.js route navigation or browser back/forward changes URL
  const searchParamsStr = searchParams.toString();
  useEffect(() => {
    if (lastWrittenQsRef.current !== null && searchParamsStr === lastWrittenQsRef.current) {
      return;
    }
    const parsed = parseLobbySearch(searchParams);
    setSelectedCat(parsed.cat);
    setSearchInput(parsed.q);
    setCurrentPage(parsed.page);
    lastWrittenQsRef.current = searchParamsStr;
  }, [searchParams, searchParamsStr]);

  useEffect(() => {
    const handlePopState = () => {
      const params = new URLSearchParams(window.location.search);
      const parsed = parseLobbySearch(params);
      if (searchDebounceRef.current !== null) {
        window.clearTimeout(searchDebounceRef.current);
        searchDebounceRef.current = null;
      }
      lastWrittenQsRef.current = params.toString();
      setSelectedCat(parsed.cat);
      setSearchInput(parsed.q);
      setCurrentPage(parsed.page);
    };
    window.addEventListener("popstate", handlePopState);
    return () => {
      window.removeEventListener("popstate", handlePopState);
      if (searchDebounceRef.current !== null) {
        window.clearTimeout(searchDebounceRef.current);
        searchDebounceRef.current = null;
      }
    };
  }, []);

  // Load persisted desktop view mode
  useEffect(() => {
    try {
      const saved = localStorage.getItem("enway_home_view_mode");
      if (saved === "table" || saved === "grid") {
        setViewMode(saved);
      }
    } catch {}
  }, []);

  const handleSearchInputChange = (val: string) => {
    setSearchInput(val);
    setCurrentPage(1);
    if (searchDebounceRef.current !== null) {
      window.clearTimeout(searchDebounceRef.current);
      searchDebounceRef.current = null;
    }
    searchDebounceRef.current = window.setTimeout(() => {
      searchDebounceRef.current = null;
      syncUrlParams({ cat: filterStateRef.current.cat, q: val, page: 1 });
    }, 180);
  };

  const handleViewModeChange = (mode: "grid" | "table") => {
    setViewMode(mode);
    try {
      localStorage.setItem("enway_home_view_mode", mode);
    } catch {}
  };

  const mountedRef = useRef(true);
  const loadSeqRef = useRef(0);

  const loadData = useCallback(async (options: { silent?: boolean } = {}) => {
    const seq = ++loadSeqRef.current;
    if (options.silent) {
      setRefreshing(true);
    } else {
      setLoading(true);
      setRefreshing(true);
    }
    try {
      const { categories: cats, exams: examList } = await fetchExamLobbyData();
      if (!mountedRef.current || seq !== loadSeqRef.current) return;
      if (cats && cats.length > 0) setCategories(cats);
      if (examList && examList.length > 0) setExams(examList);
    } catch (err) {
      if (mountedRef.current && seq === loadSeqRef.current) {
        console.error("Failed to load exams lobby:", err);
      }
    } finally {
      if (mountedRef.current && seq === loadSeqRef.current) {
        setLocalState(getLocalState());
        setLoading(false);
        setRefreshing(false);
      }
    }
  }, []);

  useEffect(() => {
    mountedRef.current = true;
    // Hydrate local study progress immediately on mount (0ms) so metrics & resume card appear on frame 1
    setLocalState(getLocalState());
    if (hasInitialData) {
      seedLobbyMemoryCache({ categories: initialCategories, exams: initialExams });
    }
    loadData({ silent: hasInitialData });

    const handleLobbyRevalidated = (e: Event) => {
      if (!mountedRef.current) return;
      const detail = (e as CustomEvent<Partial<ExamLobbyData>>).detail;
      if (detail?.categories && detail.categories.length > 0) setCategories(detail.categories);
      if (detail?.exams && detail.exams.length > 0) setExams(detail.exams);
    };

    const handleExamVersionUpdated = () => {
      if (!mountedRef.current) return;
      loadData({ silent: true });
    };

    const unsubscribeLocal = subscribeLocalState((nextState) => {
      if (mountedRef.current) {
        setLocalState(nextState);
      }
    });

    window.addEventListener("enway_lobby_revalidated", handleLobbyRevalidated);
    window.addEventListener("enway_exam_version_updated", handleExamVersionUpdated);
    return () => {
      mountedRef.current = false;
      unsubscribeLocal();
      window.removeEventListener("enway_lobby_revalidated", handleLobbyRevalidated);
      window.removeEventListener("enway_exam_version_updated", handleExamVersionUpdated);
    };
  }, [hasInitialData, initialCategories, initialExams, loadData]);

  const handleForceRefresh = async () => {
    setRefreshing(true);
    try {
      await clearStaticExamCache();
    } catch {}
    await loadData({ silent: exams.length > 0 });
  };

  const handleCatChange = (catId: string) => {
    setSelectedCat(catId);
    setCurrentPage(1);
    syncUrlParams({ cat: catId, q: filterStateRef.current.q, page: 1 });
  };

  const handleClearSearch = () => {
    if (searchDebounceRef.current !== null) {
      window.clearTimeout(searchDebounceRef.current);
      searchDebounceRef.current = null;
    }
    setSearchInput("");
    setCurrentPage(1);
    syncUrlParams({ cat: filterStateRef.current.cat, q: "", page: 1 });
  };

  // Validate active category against loaded categories
  const activeCat = useMemo(() => {
    if (selectedCat === "all" || categories.length === 0) return selectedCat;
    return categories.some((c) => c.id === selectedCat) ? selectedCat : "all";
  }, [selectedCat, categories]);

  const filteredExams = useMemo(() => {
    const q = searchInput.trim().toLowerCase();
    return exams.filter((e) => {
      const matchCat = activeCat === "all" || e.category_id === activeCat;
      if (!matchCat) return false;
      if (!q) return true;
      const title = (e.title || "").toLowerCase();
      const year = String(e.year || "");
      const cat = (e.category_id || "").toLowerCase();
      return title.includes(q) || year.includes(q) || cat.includes(q);
    });
  }, [exams, activeCat, searchInput]);

  const totalPages = Math.max(1, Math.ceil(filteredExams.length / PAGE_SIZE));
  const safePage = Math.max(1, Math.min(totalPages, currentPage));
  const pagedExams = useMemo(
    () => filteredExams.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE),
    [filteredExams, safePage]
  );

  const handlePageChange = (newPage: number) => {
    const nextSafe = Math.max(1, Math.min(totalPages, newPage));
    setCurrentPage(nextSafe);
    syncUrlParams({ cat: activeCat, q: filterStateRef.current.q, page: nextSafe });
    document.getElementById("exam-list-top")?.scrollIntoView({ behavior: "smooth" });
  };

  // Determine the highest-value quick resume target (most recently updated draft, or newest exam)
  const resumeTarget = useMemo<ResumeTarget | null>(() => {
    if (exams.length === 0) return null;
    const examById = new Map(exams.map((e) => [e.id, e]));

    type Candidate = { ts: number; target: ResumeTarget };
    const candidates: Candidate[] = [];

    if (localState?.examDrafts) {
      for (const draft of Object.values(localState.examDrafts)) {
        const exam = examById.get(draft.examId);
        if (!exam) continue;
        const ts = Date.parse(draft.lastUpdated || "") || 0;
        candidates.push({
          ts,
          target: {
            kind: "exam-draft",
            exam,
            answeredCount: Object.keys(draft.answers || {}).length,
            remainingSeconds: draft.remainingSeconds,
            lastUpdated: draft.lastUpdated,
          },
        });
      }
    }

    if (localState?.practiceDrafts) {
      for (const draft of Object.values(localState.practiceDrafts)) {
        const exam = examById.get(draft.examId);
        if (!exam) continue;
        const answeredCount = draft.answeredCount ?? Object.keys(draft.answers || {}).length;
        if (answeredCount === 0 && draft.currentIndex === 0) continue;
        const ts = Date.parse(draft.lastUpdated || "") || 0;
        candidates.push({
          ts,
          target: {
            kind: "practice-draft",
            exam,
            answeredCount,
            lastUpdated: draft.lastUpdated,
          },
        });
      }
    }

    if (candidates.length > 0) {
      candidates.sort((a, b) => b.ts - a.ts);
      return candidates[0].target;
    }

    const sortedLatest = [...exams].sort((a, b) => (b.year || 0) - (a.year || 0));
    return { kind: "latest-exam", exam: sortedLatest[0] };
  }, [exams, localState]);

  // Idle-prefetch ONLY the single highest-value resume target (strictly static CDN, 0 Supabase quota)
  const resumeExamId = resumeTarget?.exam?.id || "";
  useEffect(() => {
    if (!resumeExamId || typeof window === "undefined") return;
    type IdleWindow = Window & {
      requestIdleCallback?: (cb: () => void, opts?: { timeout?: number }) => number;
      cancelIdleCallback?: (id: number) => void;
    };
    const w = window as IdleWindow;
    if (typeof w.requestIdleCallback === "function") {
      const idleId = w.requestIdleCallback(() => prefetchExamDetail(resumeExamId), {
        timeout: 2000,
      });
      return () => w.cancelIdleCallback?.(idleId);
    }
    const timer = setTimeout(() => prefetchExamDetail(resumeExamId), 1200);
    return () => clearTimeout(timer);
  }, [resumeExamId]);

  const unmasteredMistakes = useMemo(() => {
    if (!localState?.mistakes) return 0;
    let count = 0;
    for (const m of localState.mistakes) {
      if (!m.isMastered) count++;
    }
    return count;
  }, [localState]);
  const vocabCount = localState ? localState.vocabulary.length : 0;
  const completedExamCount = useMemo(
    () => (localState?.examResults ? Object.keys(localState.examResults).length : 0),
    [localState]
  );
  const statsByExamId = useMemo(() => {
    const map = new Map<string, ExamCardStats>();
    for (const exam of pagedExams) {
      const qCount = exam.questions?.[0]?.count || 0;
      map.set(
        exam.id,
        getExamCardStats(exam.id, exam.total_score, qCount, localState)
      );
    }
    return map;
  }, [pagedExams, localState]);
  const totalPracticedQuestions = useMemo(() => {
    if (!localState?.practiceDrafts) return 0;
    return Object.values(localState.practiceDrafts).reduce(
      (sum, d) => sum + Object.keys(d?.answers || {}).length,
      0
    );
  }, [localState]);
  const avgExamScore = useMemo(() => {
    if (!localState?.examResults) return 0;
    const vals = Object.values(localState.examResults);
    if (vals.length === 0) return 0;
    const sum = vals.reduce((acc, r) => acc + (Number(r?.score) || 0), 0);
    return Math.round((sum / vals.length) * 10) / 10;
  }, [localState]);
  const overallExamPct =
    exams.length > 0 ? Math.min(100, Math.round((completedExamCount / exams.length) * 100)) : 0;

  return (
    <div className="relative space-y-6 sm:space-y-8">
      {/* Vivid Learning Dashboard Hero & Quick Resume */}
      <Card accent="brand" className="relative overflow-hidden p-3.5 sm:p-8 bg-mesh shadow-card">
        <div
          aria-hidden="true"
          className="orb orb-indigo decor-loop animate-float-slow w-64 h-64 -top-24 -left-16"
        />
        <div
          aria-hidden="true"
          className="orb orb-sky decor-loop animate-float-slow-alt w-64 h-64 -bottom-24 right-1/4"
        />

        <div className="relative z-10 grid grid-cols-1 lg:grid-cols-[1fr_350px] gap-3 sm:gap-6 items-stretch">
          <div className="min-w-0 flex flex-col justify-between gap-2.5 sm:gap-5">
            <div>
              <Badge tone="violet" className="hidden sm:inline-flex mb-3 animate-pop">
                <Flame className="w-3.5 h-3.5 text-accent-coral" />
                <span>考研英语一 · 英语二</span>
              </Badge>

              <h1 className="text-lg sm:text-3xl font-extrabold tracking-tight text-fg leading-tight">
                <span className="text-brand-gradient">历年真题</span> · 限时模考
              </h1>
              <p className="hidden sm:block mt-2 text-xs sm:text-sm text-fg-muted leading-relaxed max-w-2xl">
                分栏阅读对照、即时查词与解析，作答进度自动保存。
              </p>
            </div>

            {/* Mobile Compact 1-Row 4-Cell Metrics Strip (< sm) */}
            {localState && (
              <div className="grid sm:hidden grid-cols-4 gap-1.5 pt-2.5 border-t border-border/70">
                <div className="bg-surface/90 px-2 py-1.5 rounded-xl border border-border shadow-1 text-center min-w-0">
                  <span className="text-[10px] text-fg-subtle block font-semibold truncate">
                    已模考
                  </span>
                  <span className="text-xs font-extrabold font-mono tabular-nums text-fg mt-0.5 block">
                    {completedExamCount}/{exams.length || 41}
                  </span>
                </div>
                <Link
                  href="/mistakes"
                  className="bg-surface/90 px-2 py-1.5 rounded-xl border border-border shadow-1 text-center min-w-0 active:scale-[0.97] transition-transform"
                >
                  <span className="text-[10px] text-fg-subtle block font-semibold truncate">
                    错题
                  </span>
                  <span className="text-xs font-extrabold font-mono tabular-nums text-accent-coral-strong mt-0.5 block">
                    {unmasteredMistakes}
                  </span>
                </Link>
                <Link
                  href="/vocabulary"
                  className="bg-surface/90 px-2 py-1.5 rounded-xl border border-border shadow-1 text-center min-w-0 active:scale-[0.97] transition-transform"
                >
                  <span className="text-[10px] text-fg-subtle block font-semibold truncate">
                    生词
                  </span>
                  <span className="text-xs font-extrabold font-mono tabular-nums text-accent-sky-strong mt-0.5 block">
                    {vocabCount}
                  </span>
                </Link>
                <Link
                  href="/profile"
                  className="bg-surface/90 px-2 py-1.5 rounded-xl border border-border shadow-1 text-center min-w-0 active:scale-[0.97] transition-transform"
                >
                  <span className="text-[10px] text-fg-subtle block font-semibold truncate">
                    精读题
                  </span>
                  <span className="text-xs font-extrabold font-mono tabular-nums text-primary mt-0.5 block">
                    {totalPracticedQuestions}
                  </span>
                </Link>
              </div>
            )}

            {/* Desktop Vivid Learning Dashboard Metrics + Completion Ring (sm+) */}
            {localState && (
              <div className="hidden sm:flex pt-4 border-t border-border/80 flex-row items-center gap-4">
                <div className="flex items-center gap-3.5 shrink-0 bg-surface/90 px-3.5 py-2.5 rounded-xl border border-border shadow-1">
                  <RingProgress value={overallExamPct} max={100} size={58} strokeWidth={6} tone="brand">
                    <span className="text-xs font-extrabold font-mono text-primary">
                      {overallExamPct}%
                    </span>
                  </RingProgress>
                  <div>
                    <span className="text-[11px] font-semibold text-fg-subtle block">真题模考进度</span>
                    <span className="text-sm font-extrabold font-mono tabular-nums text-fg">
                      <CountUp value={completedExamCount} /> / {exams.length || 41} 卷
                    </span>
                    {completedExamCount > 0 && (
                      <span className="text-[10px] text-primary font-semibold block">
                        均分 <CountUp value={avgExamScore} decimals={1} /> 分
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex-1 grid grid-cols-3 gap-2 sm:gap-3">
                  <Link
                    href="/mistakes"
                    className="group bg-surface/90 hover:bg-surface p-2.5 sm:p-3 rounded-xl border border-border hover:border-accent-coral/45 shadow-1 transition-[transform,background-color,border-color] duration-200 hover:-translate-y-0.5 min-w-0"
                  >
                    <span className="text-[11px] text-fg-subtle block font-semibold truncate">
                      待攻克错题
                    </span>
                    <CountUp
                      value={unmasteredMistakes}
                      className="text-lg sm:text-xl font-extrabold text-accent-coral-strong mt-0.5 block"
                    />
                  </Link>
                  <Link
                    href="/vocabulary"
                    className="group bg-surface/90 hover:bg-surface p-2.5 sm:p-3 rounded-xl border border-border hover:border-accent-sky/45 shadow-1 transition-[transform,background-color,border-color] duration-200 hover:-translate-y-0.5 min-w-0"
                  >
                    <span className="text-[11px] text-fg-subtle block font-semibold truncate">
                      核心词汇
                    </span>
                    <CountUp
                      value={vocabCount}
                      className="text-lg sm:text-xl font-extrabold text-accent-sky-strong mt-0.5 block"
                    />
                  </Link>
                  <Link
                    href="/profile"
                    className="group bg-surface/90 hover:bg-surface p-2.5 sm:p-3 rounded-xl border border-border hover:border-primary/45 shadow-1 transition-[transform,background-color,border-color] duration-200 hover:-translate-y-0.5 min-w-0"
                  >
                    <span className="text-[11px] text-fg-subtle block font-semibold truncate">
                      已精读题数
                    </span>
                    <CountUp
                      value={totalPracticedQuestions}
                      className="text-lg sm:text-xl font-extrabold text-primary mt-0.5 block"
                    />
                  </Link>
                </div>
              </div>
            )}
          </div>

          {/* Right Column: Vivid Continue Learning Hero Card (compact single-row bar on <lg, full card on lg+) */}
          <div
            onPointerEnter={() => {
              if (resumeExamId) prefetchExamDetail(resumeExamId);
            }}
            onTouchStart={() => {
              if (resumeExamId) prefetchExamDetail(resumeExamId);
            }}
            className="relative overflow-hidden rounded-2xl p-3 sm:p-4 lg:p-5 flex flex-row lg:flex-col items-center lg:items-stretch justify-between gap-3 lg:gap-4 bg-brand text-primary-fg shadow-brand"
          >
            <div
              aria-hidden="true"
              className="absolute inset-0 bg-brand-wide opacity-90"
            />
            {loading && !resumeTarget ? (
              <div className="relative z-10 w-full space-y-2.5 lg:space-y-3">
                <Skeleton className="h-4 w-24 opacity-40" />
                <Skeleton className="h-5 w-full opacity-40" />
                <Skeleton className="hidden lg:block h-3 w-36 opacity-40" />
                <Skeleton className="hidden lg:block h-9 w-full rounded-xl opacity-40" />
              </div>
            ) : resumeTarget ? (
              <>
                <div className="relative z-10 min-w-0 flex-1 space-y-1 lg:space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-1.5">
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 lg:px-2.5 lg:py-1 rounded-full text-[10px] lg:text-[11px] font-bold bg-surface/20 backdrop-blur-md border border-primary-fg/25">
                      {resumeTarget.kind === "exam-draft" ? (
                        <>
                          <Clock className="w-3 h-3" />
                          <span>继续模考</span>
                        </>
                      ) : resumeTarget.kind === "practice-draft" ? (
                        <>
                          <BookOpen className="w-3 h-3" />
                          <span>继续精读</span>
                        </>
                      ) : (
                        <>
                          <Sparkles className="w-3 h-3" />
                          <span>推荐真题</span>
                        </>
                      )}
                    </span>
                    <span className="text-[10px] lg:text-[11px] font-mono opacity-85 uppercase">
                      {resumeTarget.exam.category_id} · {resumeTarget.exam.year}
                    </span>
                  </div>

                  <h2 className="text-sm lg:text-base font-extrabold leading-snug truncate lg:whitespace-normal lg:line-clamp-2">
                    {resumeTarget.exam.title}
                  </h2>

                  <p className="text-[11px] lg:text-xs opacity-90 font-mono tabular-nums truncate">
                    {resumeTarget.kind === "exam-draft"
                      ? `已答 ${resumeTarget.answeredCount} 题 · ${formatRemainingMinutes(
                          resumeTarget.remainingSeconds
                        )}`
                      : resumeTarget.kind === "practice-draft"
                        ? `已精读 ${resumeTarget.answeredCount} 题`
                        : `限时 ${resumeTarget.exam.duration_minutes} 分钟 · 满分 ${resumeTarget.exam.total_score} 分`}
                  </p>
                </div>

                <div className="relative z-10 shrink-0 lg:w-full">
                  {resumeTarget.kind === "exam-draft" ? (
                    <Link
                      href={`/exam?id=${resumeTarget.exam.id}`}
                      onFocus={() => prefetchExamDetail(resumeTarget.exam.id)}
                      className="group min-h-[38px] lg:w-full inline-flex items-center justify-center gap-1.5 px-3 lg:px-4 py-2 lg:py-2.5 rounded-xl text-xs font-extrabold bg-surface text-primary-soft-fg hover:opacity-95 shadow-2 transition-[transform,opacity] duration-200 active:scale-[0.98] whitespace-nowrap"
                    >
                      <Play className="w-3.5 h-3.5 fill-current" />
                      <span className="lg:hidden">继续</span>
                      <span className="hidden lg:inline">恢复模考现场</span>
                      <ArrowRight className="w-3.5 h-3.5 transition-transform duration-200 group-hover:translate-x-1" />
                    </Link>
                  ) : resumeTarget.kind === "practice-draft" ? (
                    <Link
                      href={`/practice?id=${resumeTarget.exam.id}`}
                      onFocus={() => prefetchExamDetail(resumeTarget.exam.id)}
                      className="group min-h-[38px] lg:w-full inline-flex items-center justify-center gap-1.5 px-3 lg:px-4 py-2 lg:py-2.5 rounded-xl text-xs font-extrabold bg-surface text-primary-soft-fg hover:opacity-95 shadow-2 transition-[transform,opacity] duration-200 active:scale-[0.98] whitespace-nowrap"
                    >
                      <BookOpen className="w-3.5 h-3.5" />
                      <span className="lg:hidden">继续</span>
                      <span className="hidden lg:inline">继续逐题精读</span>
                      <ArrowRight className="w-3.5 h-3.5 transition-transform duration-200 group-hover:translate-x-1" />
                    </Link>
                  ) : (
                    <div className="flex items-center gap-1.5 lg:gap-2">
                      <Link
                        href={`/practice?id=${resumeTarget.exam.id}`}
                        onFocus={() => prefetchExamDetail(resumeTarget.exam.id)}
                        className="hidden lg:inline-flex flex-1 items-center justify-center gap-1 px-3 py-2.5 rounded-xl text-xs font-bold bg-surface/15 hover:bg-surface/25 text-primary-fg border border-primary-fg/25 transition-colors duration-200"
                      >
                        <BookOpen className="w-3.5 h-3.5" />
                        <span>精读练习</span>
                      </Link>
                      <Link
                        href={`/exam?id=${resumeTarget.exam.id}`}
                        onFocus={() => prefetchExamDetail(resumeTarget.exam.id)}
                        className="group min-h-[38px] lg:flex-1 inline-flex items-center justify-center gap-1 px-3 py-2 lg:py-2.5 rounded-xl text-xs font-extrabold bg-surface text-primary-soft-fg hover:opacity-95 shadow-2 transition-opacity duration-200 whitespace-nowrap"
                      >
                        <Play className="w-3 h-3 fill-current" />
                        <span className="lg:hidden">开始</span>
                        <span className="hidden lg:inline">开始模考</span>
                      </Link>
                    </div>
                  )}
                </div>
              </>
            ) : (
              <p className="relative z-10 text-xs opacity-90">暂无可用真题，请稍后刷新题库。</p>
            )}
          </div>
        </div>
      </Card>

      {/* Unified Filter & Search Tool Card (Mobile-first compact + Desktop spacious) */}
      {(() => {
        const getShortCatLabel = (cat: CategoryRecord) => {
          if (cat.id === "ky1" || cat.name.includes("英语一")) return "英语一";
          if (cat.id === "ky2" || cat.name.includes("英语二")) return "英语二";
          return cat.name.replace(/\s*\([^)]*\)/g, "").trim() || cat.name;
        };
        const tabItems = [
          { id: "all", shortLabel: "全部", fullLabel: "全部科目真题" },
          ...categories.map((cat) => ({
            id: cat.id,
            shortLabel: getShortCatLabel(cat),
            fullLabel: cat.name,
          })),
        ];
        const activeTabIdx = Math.max(
          0,
          tabItems.findIndex((item) => item.id === activeCat)
        );
        const useMobileSegmented = tabItems.length <= 4;

        return (
          <div className="bg-surface border border-border rounded-2xl p-2.5 sm:p-3.5 shadow-card space-y-2.5">
            {/* Row 1: Category Tabs */}
            <div className="flex items-center justify-between gap-2.5">
              {useMobileSegmented ? (
                <div
                  role="tablist"
                  aria-label="真题科目分类"
                  style={{
                    gridTemplateColumns: `repeat(${tabItems.length}, minmax(0, 1fr))`,
                  }}
                  className="sm:hidden relative grid w-full p-1 rounded-xl bg-surface-2 border border-border"
                >
                  <span
                    aria-hidden="true"
                    style={{
                      width: `calc((100% - 0.5rem) / ${tabItems.length})`,
                      transform: `translate3d(${activeTabIdx * 100}%, 0, 0)`,
                    }}
                    className="pointer-events-none absolute top-1 bottom-1 left-1 rounded-lg bg-brand shadow-brand transition-transform duration-250 ease-spring will-change-transform"
                  />
                  {tabItems.map((item) => {
                    const isActive = activeCat === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        role="tab"
                        aria-selected={isActive}
                        onClick={() => handleCatChange(item.id)}
                        className={`relative z-10 min-h-[38px] py-2 px-2 rounded-lg text-xs font-bold truncate transition-colors duration-200 ${
                          isActive ? "text-primary-fg" : "text-fg-muted hover:text-fg"
                        }`}
                      >
                        {item.shortLabel}
                      </button>
                    );
                  })}
                </div>
              ) : (
                <div
                  className="sm:hidden flex items-center gap-1.5 overflow-x-auto no-scrollbar w-full"
                  role="tablist"
                  aria-label="真题科目分类"
                >
                  {tabItems.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      role="tab"
                      aria-selected={activeCat === item.id}
                      onClick={() => handleCatChange(item.id)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-[background-color,color] duration-150 ${
                        activeCat === item.id
                          ? "bg-brand text-primary-fg shadow-brand"
                          : "bg-surface-2 text-fg-muted hover:text-fg"
                      }`}
                    >
                      {item.shortLabel}
                    </button>
                  ))}
                </div>
              )}

              {/* Desktop (sm+) Full-Label Category Tabs */}
              <div
                className="hidden sm:flex items-center gap-1.5 overflow-x-auto no-scrollbar min-w-0"
                role="tablist"
                aria-label="真题科目分类"
              >
                {tabItems.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    role="tab"
                    aria-selected={activeCat === item.id}
                    onClick={() => handleCatChange(item.id)}
                    className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 transition-[transform,background-color,color] duration-150 ease-spring active:scale-[0.97] ${
                      activeCat === item.id
                        ? "bg-brand text-primary-fg shadow-brand"
                        : "text-fg-muted hover:text-fg hover:bg-surface-2"
                    }`}
                  >
                    {item.fullLabel}
                  </button>
                ))}
              </div>

              {/* Desktop Refresh Button */}
              <Button
                variant="secondary"
                size="sm"
                onClick={handleForceRefresh}
                disabled={refreshing}
                title="刷新题库"
                className="hidden sm:inline-flex shrink-0"
              >
                <RefreshCw
                  className={`w-3.5 h-3.5 ${refreshing ? "animate-spin text-primary" : "text-fg-subtle"}`}
                />
                <span>{refreshing ? "同步中..." : "刷新题库"}</span>
              </Button>
            </div>

            {/* Row 2: Single-Row Compact Search + Embedded Count + Mobile Refresh / Desktop View Switcher */}
            <div className="flex items-center gap-2">
              <div className="relative flex-1 min-w-0">
                <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-fg-subtle pointer-events-none" />
                <input
                  type="text"
                  value={searchInput}
                  onChange={(e) => handleSearchInputChange(e.target.value)}
                  placeholder="搜年份、英语一/二..."
                  aria-label="搜索真题关键词"
                  className="input-compact w-full h-9 pl-9 pr-16 sm:pr-9 text-xs rounded-xl bg-surface-2/80 border border-border text-fg placeholder:text-fg-subtle focus:bg-surface focus:outline-none focus:ring-2 focus:ring-primary/30 transition-[background-color,border-color] duration-150"
                />
                {searchInput ? (
                  <button
                    type="button"
                    onClick={handleClearSearch}
                    className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-fg-subtle hover:text-fg rounded-md transition-colors"
                    title="清除搜索关键字"
                    aria-label="清除搜索关键字"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                ) : (
                  <span className="sm:hidden pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 px-1.5 py-0.5 rounded-md bg-surface border border-border/80 text-[10px] font-mono font-bold tabular-nums text-primary">
                    {filteredExams.length} 套
                  </span>
                )}
              </div>

              {/* Mobile Compact Refresh Button (Same Row, Zero Empty Space) */}
              <button
                type="button"
                onClick={handleForceRefresh}
                disabled={refreshing}
                title="刷新同步最新真题"
                aria-label="刷新同步最新真题"
                className="sm:hidden w-9 h-9 shrink-0 rounded-xl border border-border bg-surface-2/80 hover:bg-surface-2 text-fg-muted hover:text-primary flex items-center justify-center transition-[transform,background-color,color] duration-150 active:scale-95 disabled:opacity-50"
              >
                <RefreshCw
                  className={`w-4 h-4 ${refreshing ? "animate-spin text-primary" : ""}`}
                />
              </button>

              {/* Desktop Count + Grid/Table Switcher */}
              <div className="hidden sm:flex items-center gap-2 text-xs text-fg-muted shrink-0 pl-1">
                <span className="font-medium font-mono tabular-nums whitespace-nowrap">
                  共 <strong className="text-primary font-bold">{filteredExams.length}</strong> 套
                </span>
                {searchInput && (
                  <button
                    type="button"
                    onClick={handleClearSearch}
                    className="text-[11px] px-2 py-0.5 rounded-md bg-surface-2 border border-border text-fg-muted hover:text-fg transition-colors"
                  >
                    清空
                  </button>
                )}

                <div className="hidden md:flex items-center gap-0.5 bg-surface-2 p-0.5 rounded-lg border border-border">
                  <button
                    type="button"
                    onClick={() => handleViewModeChange("grid")}
                    title="卡片视图"
                    aria-label="卡片视图"
                    aria-pressed={viewMode === "grid"}
                    className={`p-1.5 rounded-md transition-colors ${
                      viewMode === "grid"
                        ? "bg-surface text-fg shadow-1 font-semibold"
                        : "text-fg-subtle hover:text-fg"
                    }`}
                  >
                    <LayoutGrid className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleViewModeChange("table")}
                    title="列表视图"
                    aria-label="列表视图"
                    aria-pressed={viewMode === "table"}
                    className={`p-1.5 rounded-md transition-colors ${
                      viewMode === "table"
                        ? "bg-surface text-fg shadow-1 font-semibold"
                        : "text-fg-subtle hover:text-fg"
                    }`}
                  >
                    <List className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          </div>
        );
      })()}

      <div id="exam-list-top" className="scroll-mt-24" />

      {/* Exam List */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {[1, 2, 3, 4].map((i) => (
            <Card key={i} className="p-6 space-y-4">
              <div className="flex items-center justify-between">
                <Skeleton className="h-5 w-24" />
                <Skeleton className="h-5 w-20" />
              </div>
              <Skeleton className="h-6 w-3/4" />
              <Skeleton className="h-16 w-full rounded-xl" />
              <div className="flex gap-2 pt-2">
                <Skeleton className="h-9 flex-1 rounded-xl" />
                <Skeleton className="h-9 flex-1 rounded-xl" />
              </div>
            </Card>
          ))}
        </div>
      ) : filteredExams.length === 0 ? (
        <Card className="py-12 px-4">
          <EmptyState
            icon={<BookOpen className="w-8 h-8" />}
            title={
              searchInput.trim()
                ? `未找到包含 "${searchInput.trim()}" 的真题卷`
                : "当前分类暂无发布的真题卷"
            }
            description={
              searchInput.trim()
                ? "请尝试其他关键字（如年份 2025、2024 或科目 英语一、英语二）"
                : "管理员在后台导入并审核上架后即可在此研习"
            }
            action={
              searchInput.trim() ? (
                <Button variant="secondary" size="sm" onClick={handleClearSearch}>
                  清空搜索条件
                </Button>
              ) : undefined
            }
          />
        </Card>
      ) : viewMode === "table" && isDesktopMd ? (
        <div
          key={`${activeCat}-${safePage}-table`}
          className="animate-tab-fade-in"
        >
          <ExamTableView
            exams={pagedExams}
            localState={localState}
            statsByExamId={statsByExamId}
          />
        </div>
      ) : (
        <div
          key={`${activeCat}-${safePage}-grid`}
          className="grid grid-cols-1 md:grid-cols-2 gap-5 animate-tab-fade-in"
        >
          {pagedExams.map((exam, idx) => {
            const pastResult = localState?.examResults?.[exam.id];
            const hasDraft = Boolean(localState?.examDrafts?.[exam.id]);
            const qCount = exam.questions?.[0]?.count || 0;
            const stats =
              statsByExamId.get(exam.id) ||
              getExamCardStats(exam.id, exam.total_score, qCount, localState);
            return (
              <ExamCard
                key={exam.id}
                exam={exam}
                stats={stats}
                pastScore={pastResult?.score}
                pastIsPassed={pastResult?.isPassed}
                hasDraft={hasDraft}
                qCount={qCount}
                index={idx}
              />
            );
          })}
        </div>
      )}

      {/* Pagination Controls */}
      {filteredExams.length > PAGE_SIZE && (
        <div className="flex flex-col sm:flex-row items-center justify-between gap-4 pt-4 border-t border-border">
          <div className="text-xs text-fg-subtle font-mono tabular-nums">
            第 {safePage} / {totalPages} 页 · 每页 {PAGE_SIZE} 套 · 共 {filteredExams.length} 套试卷
          </div>

          <div className="flex flex-wrap items-center justify-center gap-1.5">
            <Button
              variant="secondary"
              size="sm"
              onClick={() => handlePageChange(safePage - 1)}
              disabled={safePage <= 1}
              aria-label="上一页"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">上一页</span>
            </Button>

            <div className="flex items-center gap-1">
              {Array.from({ length: totalPages }, (_, i) => i + 1)
                .filter((p) => p === 1 || p === totalPages || Math.abs(p - safePage) <= 1)
                .reduce<number[]>((acc, p) => {
                  if (acc.length > 0 && p - acc[acc.length - 1] > 1) {
                    acc.push(-1);
                  }
                  acc.push(p);
                  return acc;
                }, [])
                .map((p, idx) => {
                  if (p === -1) {
                    return (
                      <span key={`dots-${idx}`} className="px-1 text-xs text-fg-subtle">
                        ...
                      </span>
                    );
                  }
                  const isActive = p === safePage;
                  return (
                    <button
                      key={p}
                      type="button"
                      onClick={() => handlePageChange(p)}
                      aria-current={isActive ? "page" : undefined}
                      className={`w-8 h-8 rounded-xl text-xs font-bold font-mono tabular-nums transition-colors active:scale-95 ${
                        isActive
                          ? "bg-primary text-primary-fg shadow-1"
                          : "bg-surface border border-border text-fg-muted hover:text-fg hover:bg-surface-2"
                      }`}
                    >
                      {p}
                    </button>
                  );
                })}
            </div>

            <Button
              variant="secondary"
              size="sm"
              onClick={() => handlePageChange(safePage + 1)}
              disabled={safePage >= totalPages}
              aria-label="下一页"
            >
              <span className="hidden sm:inline">下一页</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}

export default function HomeLobbyClient(props: HomeLobbyClientProps) {
  return (
    <Suspense
      fallback={
        <div className="space-y-6">
          <Card className="p-6 sm:p-8 space-y-4">
            <Skeleton className="h-5 w-56" />
            <Skeleton className="h-8 w-80 max-w-full" />
            <Skeleton className="h-4 w-full max-w-xl" />
          </Card>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {[1, 2].map((i) => (
              <Card key={i} className="p-6 space-y-4">
                <Skeleton className="h-5 w-28" />
                <Skeleton className="h-6 w-3/4" />
                <Skeleton className="h-16 w-full rounded-xl" />
              </Card>
            ))}
          </div>
        </div>
      }
    >
      <ExamLobbyContent {...props} />
    </Suspense>
  );
}
