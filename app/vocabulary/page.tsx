"use client";

import {
  useState,
  useEffect,
  useMemo,
  useRef,
  useCallback,
  useDeferredValue,
} from "react";
import dynamic from "next/dynamic";
import { getActiveMotionLevel } from "@/lib/motionPref";
import {
  getLocalState,
  subscribeLocalState,
  removeVocab,
  toggleVocabMastery,
  resetAllVocabMastery,
} from "@/lib/storage/local";
import type { VocabItem } from "@/types/storage";
import {
  getAudioUrls,
  speakWordFallback,
  stopSpeechFallback,
} from "@/lib/dictionary";
import { downloadTextFile } from "@/lib/downloadText";
import { triggerHaptic } from "@/hooks/useReaderPrefs";
import { VocabCard } from "@/components/vocabulary/VocabCard";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { EmptyState, Spinner } from "@/components/ui/Feedback";
import { Input } from "@/components/ui/Field";
import { PageHeader } from "@/components/ui/PageHeader";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import {
  Bookmark,
  Search,
  Plus,
  Download,
  Printer,
  Sparkles,
  LayoutList,
  Eye,
  EyeOff,
} from "lucide-react";

const LIST_BATCH_SIZE = 30;

const VocabFlashcardStudio = dynamic(
  () => import("@/components/vocabulary/VocabFlashcardStudio"),
  {
    ssr: false,
    loading: () => (
      <div className="py-16 flex flex-col items-center justify-center gap-3 text-fg-muted">
        <Spinner className="w-7 h-7" />
        <p className="text-xs font-medium">正在加载抽认卡...</p>
      </div>
    ),
  }
);

const AddVocabModal = dynamic(
  () =>
    import("@/components/vocabulary/AddVocabModal").then(
      (m) => m.AddVocabModal
    ),
  { ssr: false }
);

export default function VocabularyPage() {
  const [vocabList, setVocabList] = useState<VocabItem[]>([]);
  const [viewMode, setViewMode] = useState<"list" | "flashcard">("list");
  const [searchTerm, setSearchTerm] = useState("");
  const deferredSearchTerm = useDeferredValue(searchTerm);
  const [masteryFilter, setMasteryFilter] = useState<
    "all" | "unmastered" | "mastered"
  >("all");
  const [showAddModal, setShowAddModal] = useState(false);
  const [hasOpenedAddModal, setHasOpenedAddModal] = useState(false);
  const [hideListTranslation, setHideListTranslation] = useState(false);
  const [visibleCount, setVisibleCount] = useState(LIST_BATCH_SIZE);
  const [isPrinting, setIsPrinting] = useState(false);

  const mountedRef = useRef(true);
  const activeAudioRef = useRef<HTMLAudioElement | null>(null);
  const [exitingWords, setExitingWords] = useState<Set<string>>(() => new Set());
  const wordExitTimersRef = useRef<Map<ReturnType<typeof setTimeout>, () => void>>(new Map());

  const loadVocab = useCallback(() => {
    const state = getLocalState();
    setVocabList(state.vocabulary || []);
  }, []);

  useEffect(() => {
    loadVocab();
    if (typeof window !== "undefined") {
      try {
        const savedMode = localStorage.getItem("enway_vocab_view_mode");
        if (savedMode === "list" || savedMode === "flashcard") {
          setViewMode(savedMode);
        }
      } catch {}
    }
    const unsubscribe = subscribeLocalState((state) => {
      setVocabList(state.vocabulary || []);
    });
    return () => unsubscribe();
  }, [loadVocab]);

  useEffect(() => {
    const handleBeforePrint = () => setIsPrinting(true);
    const handleAfterPrint = () => setIsPrinting(false);
    window.addEventListener("beforeprint", handleBeforePrint);
    window.addEventListener("afterprint", handleAfterPrint);
    return () => {
      window.removeEventListener("beforeprint", handleBeforePrint);
      window.removeEventListener("afterprint", handleAfterPrint);
    };
  }, []);

  useEffect(() => {
    if (showAddModal) setHasOpenedAddModal(true);
  }, [showAddModal]);

  useEffect(() => {
    setVisibleCount(LIST_BATCH_SIZE);
  }, [masteryFilter, deferredSearchTerm]);

  useEffect(() => {
    mountedRef.current = true;
    const timers = wordExitTimersRef.current;
    return () => {
      mountedRef.current = false;
      if (activeAudioRef.current) {
        try {
          activeAudioRef.current.pause();
        } catch {}
      }
      stopSpeechFallback();
      // Flush pending destructive/mutation actions synchronously on unmount so fast route changes never drop user edits
      timers.forEach((flushAction, t) => {
        clearTimeout(t);
        try {
          flushAction();
        } catch {}
      });
      timers.clear();
    };
  }, []);

  const handleSwitchMode = (mode: "list" | "flashcard") => {
    setViewMode(mode);
    if (typeof window !== "undefined") {
      try {
        localStorage.setItem("enway_vocab_view_mode", mode);
      } catch {}
    }
  };

  const playAudio = useCallback((word: string) => {
    if (!word) return;
    triggerHaptic(10);

    if (activeAudioRef.current) {
      try {
        activeAudioRef.current.pause();
        activeAudioRef.current.currentTime = 0;
      } catch {}
      activeAudioRef.current = null;
    }
    stopSpeechFallback();

    if (typeof navigator !== "undefined" && navigator.onLine === false) {
      speakWordFallback(word, "us");
      return;
    }

    try {
      const urls = getAudioUrls(word);
      const audio = new Audio(urls.us);
      activeAudioRef.current = audio;
      audio.onended = () => {
        if (activeAudioRef.current === audio) activeAudioRef.current = null;
      };
      audio.onerror = () => {
        if (activeAudioRef.current !== audio) return;
        activeAudioRef.current = null;
        speakWordFallback(word, "us");
      };
      audio.play().catch(() => {
        if (activeAudioRef.current !== audio) return;
        activeAudioRef.current = null;
        speakWordFallback(word, "us");
      });
    } catch {
      activeAudioRef.current = null;
      speakWordFallback(word, "us");
    }
  }, []);

  const runWordExit = useCallback((word: string, action: () => void) => {
    if (getActiveMotionLevel() === "off") {
      action();
      return;
    }
    setExitingWords((prev) => {
      const next = new Set(prev);
      next.add(word);
      return next;
    });
    const timer = setTimeout(() => {
      wordExitTimersRef.current.delete(timer);
      action();
      if (mountedRef.current) {
        setExitingWords((prev) => {
          if (!prev.has(word)) return prev;
          const next = new Set(prev);
          next.delete(word);
          return next;
        });
      }
    }, 240);
    wordExitTimersRef.current.set(timer, action);
  }, []);

  const handleDelete = useCallback(
    (word: string) => {
      if (window.confirm(`确定从生词本中移除单词 "${word}" 吗？`)) {
        runWordExit(word, () => {
          removeVocab(word);
        });
      }
    },
    [runWordExit]
  );

  const handleToggleMastery = useCallback((word: string, force?: boolean) => {
    triggerHaptic(15);
    toggleVocabMastery(word, force);
  }, []);

  const handleResetAllMastery = () => {
    if (window.confirm("确定要将所有生词重置为「待复习」状态吗？")) {
      resetAllVocabMastery();
    }
  };

  const handleExportTxt = () => {
    if (vocabList.length === 0) {
      alert("生词本暂无词汇可导出");
      return;
    }

    let content = `Enway 英语专属生词复习表 (${new Date().toLocaleDateString()})\n\n`;
    vocabList.forEach((v, idx) => {
      const cleanPh = v.phonetic ? v.phonetic.replace(/[/\[\]]/g, "").trim() : "";
      const cleanTrans = (v.translation || "").replace(/\n+/g, "；");
      content += `${idx + 1}. ${v.word}${cleanPh ? ` /${cleanPh}/` : ""}\n`;
      content += `   掌握状态: ${v.mastered ? "已掌握" : "待复习"}\n`;
      content += `   释义: ${cleanTrans}\n`;
      if (v.context) content += `   例句/上下文: ${v.context}\n`;
      content += `\n`;
    });

    downloadTextFile(
      `Enway_生词本_${new Date().toISOString().slice(0, 10)}.txt`,
      content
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

  const filteredVocab = useMemo(() => {
    const q = deferredSearchTerm.trim().toLowerCase();
    return vocabList.filter((v) => {
      const matchSearch =
        !q ||
        v.word.toLowerCase().includes(q) ||
        (v.phonetic || "").toLowerCase().includes(q) ||
        v.translation.toLowerCase().includes(q);
      if (!matchSearch) return false;
      if (masteryFilter === "mastered") return !!v.mastered;
      if (masteryFilter === "unmastered") return !v.mastered;
      return true;
    });
  }, [vocabList, deferredSearchTerm, masteryFilter]);

  const { totalWords, masteredCount, unmasteredCount, masteryPercentage } =
    useMemo(() => {
      const total = vocabList.length;
      let mastered = 0;
      for (const v of vocabList) {
        if (v.mastered) mastered++;
      }
      return {
        totalWords: total,
        masteredCount: mastered,
        unmasteredCount: total - mastered,
        masteryPercentage: total > 0 ? Math.round((mastered / total) * 100) : 0,
      };
    }, [vocabList]);

  const displayedVocab = isPrinting
    ? filteredVocab
    : filteredVocab.slice(0, visibleCount);
  const remainingCount = Math.max(0, filteredVocab.length - displayedVocab.length);

  return (
    <div className="space-y-6">
      <PageHeader
        icon={<Bookmark className="w-5 h-5 text-primary" />}
        title="生词本"
        description="双击原文单词即可收录，支持清单与抽认卡复习"
        badge={<Badge tone="primary">掌握率 {masteryPercentage}%</Badge>}
        actions={
          <div className="flex items-center gap-1.5 sm:gap-2 w-full sm:w-auto">
            <SegmentedControl
              value={viewMode}
              onChange={handleSwitchMode}
              size="sm"
              options={[
                {
                  value: "list",
                  label: (
                    <span className="inline-flex items-center gap-1">
                      <LayoutList className="w-3.5 h-3.5" />
                      <span>清单</span>
                    </span>
                  ),
                },
                {
                  value: "flashcard",
                  label: (
                    <span className="inline-flex items-center gap-1">
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>抽认卡</span>
                    </span>
                  ),
                },
              ]}
            />

            <Button
              variant="secondary"
              size="sm"
              onClick={() => setShowAddModal(true)}
              className="shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              <span className="sm:hidden">添加</span>
              <span className="hidden sm:inline">手动添加</span>
            </Button>

            <Button
              variant="secondary"
              size="sm"
              onClick={handleExportTxt}
              title="导出 TXT"
              aria-label="导出 TXT"
              className="px-2.5 sm:px-3 shrink-0"
            >
              <Download className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">导出 TXT</span>
            </Button>

            <Button
              size="sm"
              onClick={handlePrint}
              className="hidden sm:inline-flex shrink-0"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>打印</span>
            </Button>
          </div>
        }
      />

      {viewMode === "flashcard" && (
        <VocabFlashcardStudio
          vocabList={vocabList}
          masteryFilter={masteryFilter}
          onChangeMasteryFilter={setMasteryFilter}
          totalWords={totalWords}
          unmasteredCount={unmasteredCount}
          masteredCount={masteredCount}
          masteryPercentage={masteryPercentage}
          disabledShortcuts={showAddModal}
          onPlayAudio={playAudio}
          onToggleMastery={handleToggleMastery}
          onDelete={handleDelete}
        />
      )}

      {viewMode === "list" && (
        <div className="space-y-4 animate-tab-fade-in">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 no-print">
            <div className="relative max-w-md w-full">
              <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-fg-subtle pointer-events-none" />
              <Input
                compact
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="搜索生词、音标或中文释义..."
                className="pl-10"
              />
            </div>

            <div className="flex items-center gap-2 flex-wrap w-full sm:w-auto">
              <SegmentedControl
                value={masteryFilter}
                onChange={setMasteryFilter}
                size="sm"
                fullWidthOnMobile
                options={[
                  { value: "all", label: `全部 (${totalWords})` },
                  { value: "unmastered", label: `待复习 (${unmasteredCount})` },
                  { value: "mastered", label: `已掌握 (${masteredCount})` },
                ]}
              />

              <Button
                variant={hideListTranslation ? "primary" : "secondary"}
                size="sm"
                onClick={() => setHideListTranslation((prev) => !prev)}
                title={
                  hideListTranslation ? "显示中文释义" : "隐藏中文释义（自测记忆）"
                }
              >
                {hideListTranslation ? (
                  <EyeOff className="w-3.5 h-3.5" />
                ) : (
                  <Eye className="w-3.5 h-3.5" />
                )}
                <span>{hideListTranslation ? "显示释义" : "隐藏释义"}</span>
              </Button>

              {masteredCount > 0 && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={handleResetAllMastery}
                  title="一键重置所有生词为待复习"
                >
                  重置掌握
                </Button>
              )}
            </div>
          </div>

          <div className="hidden print-only text-center mb-6">
            <h1 className="text-2xl font-black mb-1">Enway 英语生词重点复习表</h1>
            <p className="text-xs text-fg-muted">
              总计收录 {filteredVocab.length} 个重点考点词汇 · 打印时间：
              {new Date().toLocaleDateString()}
            </p>
          </div>

          {filteredVocab.length === 0 ? (
            <Card className="py-12 px-4 no-print">
              <EmptyState
                icon={<Bookmark className="w-8 h-8" />}
                title={searchTerm ? "未搜索到匹配生词" : "当前分类下暂无生词"}
                description="在试卷阅读材料中直接双击任意单词，即可一键加入生词本！"
              />
            </Card>
          ) : (
            <>
              <div
                key={masteryFilter}
                className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 animate-tab-fade-in"
              >
                {displayedVocab.map((item, idx) => (
                  <VocabCard
                    key={item.word}
                    item={item}
                    index={idx}
                    isExiting={exitingWords.has(item.word)}
                    hideTranslation={hideListTranslation}
                    onPlayAudio={playAudio}
                    onToggleMastery={handleToggleMastery}
                    onDelete={handleDelete}
                  />
                ))}
              </div>

              {remainingCount > 0 && (
                <div className="flex items-center justify-center gap-2.5 pt-2 no-print">
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() =>
                      setVisibleCount((prev) => prev + LIST_BATCH_SIZE)
                    }
                  >
                    加载更多（剩余 {remainingCount} 个）
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setVisibleCount(filteredVocab.length)}
                  >
                    展开全部 ({filteredVocab.length})
                  </Button>
                </div>
              )}
            </>
          )}
        </div>
      )}

      {(showAddModal || hasOpenedAddModal) && (
        <AddVocabModal
          open={showAddModal}
          onClose={() => setShowAddModal(false)}
        />
      )}
    </div>
  );
}
