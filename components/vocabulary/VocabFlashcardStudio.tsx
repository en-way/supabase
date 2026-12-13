"use client";

import { useState, useEffect, useMemo, useCallback, useRef } from "react";
import type { VocabItem } from "@/types/storage";
import { parseFormattedDefinition } from "@/lib/dictionary";
import { useKeyboardGuard } from "@/hooks/useKeyboardGuard";
import { useQuestionSwipe } from "@/hooks/useQuestionSwipe";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/Feedback";
import { Kbd } from "@/components/ui/Kbd";
import { ProgressBar } from "@/components/ui/ProgressBar";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import {
  Bookmark,
  Volume2,
  Trash2,
  Shuffle,
  RotateCcw,
  ChevronLeft,
  ChevronRight,
  Check,
  X,
  Keyboard,
  AlertCircle,
} from "lucide-react";

interface VocabFlashcardStudioProps {
  vocabList: VocabItem[];
  masteryFilter: "all" | "unmastered" | "mastered";
  onChangeMasteryFilter: (val: "all" | "unmastered" | "mastered") => void;
  totalWords: number;
  unmasteredCount: number;
  masteredCount: number;
  masteryPercentage: number;
  disabledShortcuts: boolean;
  onPlayAudio: (word: string) => void;
  onToggleMastery: (word: string, force?: boolean) => void;
  onDelete: (word: string) => void;
}

function escapeRegExp(str: string) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function renderMaskedContext(context: string, word: string, masked: boolean) {
  if (!context) return null;
  if (!masked) return <span>&ldquo;{context}&rdquo;</span>;

  const clean = word.trim().toLowerCase();
  if (!clean) return <span>&ldquo;{context}&rdquo;</span>;

  try {
    const safePattern = escapeRegExp(clean);
    const regex = new RegExp(`(\\b${safePattern}\\w*\\b)`, "gi");
    const parts = context.split(regex);

    return (
      <span>
        &ldquo;
        {parts.map((p, i) =>
          i % 2 === 1 ? (
            <span
              key={i}
              className="inline-block px-1.5 py-0.5 mx-0.5 rounded font-mono font-bold bg-warning-soft text-warning border border-warning/30"
            >
              ______
            </span>
          ) : (
            p
          )
        )}
        &rdquo;
      </span>
    );
  } catch {
    return <span>&ldquo;{context}&rdquo;</span>;
  }
}

export default function VocabFlashcardStudio({
  vocabList,
  masteryFilter,
  onChangeMasteryFilter,
  totalWords,
  unmasteredCount,
  masteredCount,
  masteryPercentage,
  disabledShortcuts,
  onPlayAudio,
  onToggleMastery,
  onDelete,
}: VocabFlashcardStudioProps) {
  const [cardIndex, setCardIndex] = useState(0);
  const [isFlipped, setIsFlipped] = useState(false);
  const [isShuffled, setIsShuffled] = useState(false);
  const [shuffledOrder, setShuffledOrder] = useState<Map<string, number>>(
    () => new Map()
  );
  const [autoPronounce, setAutoPronounce] = useState(false);
  const [showKeyHelp, setShowKeyHelp] = useState(false);
  const [cardNavTransition, setCardNavTransition] = useState<{
    dir: "next" | "prev" | "none";
    seq: number;
  }>({ dir: "none", seq: 0 });
  const cardTouchRef = useRef<{ x: number; y: number; dragged: boolean } | null>(null);
  const lastCardDragAtRef = useRef(0);

  const handleCardTouchStart = useCallback((e: React.TouchEvent) => {
    if (e.touches.length !== 1) {
      cardTouchRef.current = null;
      return;
    }
    const t = e.touches[0];
    cardTouchRef.current = { x: t.clientX, y: t.clientY, dragged: false };
  }, []);

  const handleCardTouchMove = useCallback((e: React.TouchEvent) => {
    const st = cardTouchRef.current;
    if (!st || e.touches.length !== 1) return;
    const t = e.touches[0];
    if (Math.abs(t.clientX - st.x) > 8 || Math.abs(t.clientY - st.y) > 8) {
      st.dragged = true;
      lastCardDragAtRef.current =
        typeof performance !== "undefined" ? performance.now() : Date.now();
    }
  }, []);

  const handleCardTouchEnd = useCallback(() => {
    if (cardTouchRef.current?.dragged) {
      lastCardDragAtRef.current =
        typeof performance !== "undefined" ? performance.now() : Date.now();
    }
    cardTouchRef.current = null;
  }, []);

  const handleToggleShuffle = () => {
    if (!isShuffled) {
      const words = vocabList.map((v) => v.word);
      for (let i = words.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [words[i], words[j]] = [words[j], words[i]];
      }
      const rankMap = new Map<string, number>();
      words.forEach((w, idx) => {
        rankMap.set(w, idx);
      });
      setShuffledOrder(rankMap);
      setIsShuffled(true);
    } else {
      setIsShuffled(false);
    }
    setCardIndex(0);
    setIsFlipped(false);
  };

  const flashcardDeck = useMemo(() => {
    let list = vocabList.filter((v) => {
      if (masteryFilter === "mastered") return !!v.mastered;
      if (masteryFilter === "unmastered") return !v.mastered;
      return true;
    });

    if (isShuffled) {
      list = [...list].sort(
        (a, b) =>
          (shuffledOrder.get(a.word) ?? Number.MAX_SAFE_INTEGER) -
          (shuffledOrder.get(b.word) ?? Number.MAX_SAFE_INTEGER)
      );
    }
    return list;
  }, [vocabList, masteryFilter, isShuffled, shuffledOrder]);

  const safeCardIndex =
    flashcardDeck.length === 0
      ? 0
      : Math.min(cardIndex, flashcardDeck.length - 1);
  const currentCard = flashcardDeck[safeCardIndex] || null;

  const handleNextCard = useCallback(() => {
    if (flashcardDeck.length <= 1) return;
    setIsFlipped(false);
    setCardNavTransition((prev) => ({ dir: "next", seq: prev.seq + 1 }));
    setCardIndex((prev) => (prev + 1 < flashcardDeck.length ? prev + 1 : 0));
  }, [flashcardDeck.length]);

  const handlePrevCard = useCallback(() => {
    if (flashcardDeck.length <= 1) return;
    setIsFlipped(false);
    setCardNavTransition((prev) => ({ dir: "prev", seq: prev.seq + 1 }));
    setCardIndex((prev) => (prev > 0 ? prev - 1 : flashcardDeck.length - 1));
  }, [flashcardDeck.length]);

  const handleCardMasteryVote = useCallback(
    (mastered: boolean) => {
      if (!currentCard) return;
      setIsFlipped(false);
      onToggleMastery(currentCard.word, mastered);

      const willBeRemoved =
        (masteryFilter === "unmastered" && mastered === true) ||
        (masteryFilter === "mastered" && mastered === false);

      if (willBeRemoved) {
        setCardIndex((prev) =>
          prev >= flashcardDeck.length - 1
            ? Math.max(0, flashcardDeck.length - 2)
            : prev
        );
      } else {
        handleNextCard();
      }
    },
    [
      currentCard,
      masteryFilter,
      flashcardDeck.length,
      handleNextCard,
      onToggleMastery,
    ]
  );

  useEffect(() => {
    if (autoPronounce && currentCard) {
      onPlayAudio(currentCard.word);
    }
  }, [autoPronounce, currentCard, onPlayAudio]);

  useKeyboardGuard(
    (e: KeyboardEvent) => {
      if (e.code === "Space" || e.key === "Enter") {
        e.preventDefault();
        setIsFlipped((f) => !f);
      } else if (e.key === "ArrowRight" || e.key === "k" || e.key === "K") {
        e.preventDefault();
        handleNextCard();
      } else if (e.key === "ArrowLeft" || e.key === "j" || e.key === "J") {
        e.preventDefault();
        handlePrevCard();
      } else if (e.key === "1" || e.key === "a" || e.key === "A") {
        e.preventDefault();
        handleCardMasteryVote(false);
      } else if (e.key === "2" || e.key === "d" || e.key === "D") {
        e.preventDefault();
        handleCardMasteryVote(true);
      } else if (e.key === "p" || e.key === "P") {
        e.preventDefault();
        if (currentCard) onPlayAudio(currentCard.word);
      }
    },
    !disabledShortcuts
  );

  const {
    swipeTargetRef,
    shouldSuppressClick,
    handleSwipeTouchStart,
    handleSwipeTouchMove,
    handleSwipeTouchEnd,
    handleSwipeTouchCancel,
  } = useQuestionSwipe({
    disabled: disabledShortcuts || flashcardDeck.length <= 1,
    canGoPrev: flashcardDeck.length > 1,
    canGoNext: flashcardDeck.length > 1,
    onPrev: handlePrevCard,
    onNext: handleNextCard,
  });

  const parsedLines = useMemo(
    () => parseFormattedDefinition(currentCard?.translation || ""),
    [currentCard?.translation]
  );

  return (
    <div className="space-y-3 sm:space-y-4 animate-tab-fade-in no-print">
      <Card className="p-2.5 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2 sm:gap-3">
        <SegmentedControl
          value={masteryFilter}
          onChange={(val) => {
            onChangeMasteryFilter(val);
            setCardIndex(0);
            setIsFlipped(false);
          }}
          size="sm"
          fullWidthOnMobile
          options={[
            { value: "all", label: `全部 (${totalWords})` },
            { value: "unmastered", label: `待复习 (${unmasteredCount})` },
            { value: "mastered", label: `已掌握 (${masteredCount})` },
          ]}
        />

        <div className="flex items-center gap-2 justify-between sm:justify-end">
          <Button
            variant={isShuffled ? "primary" : "secondary"}
            size="sm"
            onClick={handleToggleShuffle}
            title={isShuffled ? "乱序抽查中" : "按收录时间顺序"}
            className="flex-1 sm:flex-initial"
          >
            <Shuffle className="w-3.5 h-3.5" />
            <span className="sm:hidden">乱序</span>
            <span className="hidden sm:inline">乱序抽查</span>
          </Button>

          <Button
            variant={autoPronounce ? "primary" : "secondary"}
            size="sm"
            onClick={() => setAutoPronounce(!autoPronounce)}
            title="切换卡片时自动朗读"
            className="flex-1 sm:flex-initial"
          >
            <Volume2 className="w-3.5 h-3.5" />
            <span className="sm:hidden">自动读</span>
            <span className="hidden sm:inline">自动发音</span>
          </Button>

          <Button
            variant="secondary"
            size="sm"
            onClick={() => setShowKeyHelp(!showKeyHelp)}
            title="键盘快捷键说明"
            aria-label="键盘快捷键说明"
            className="px-2.5 hidden lg:inline-flex"
          >
            <Keyboard className="w-4 h-4" />
          </Button>
        </div>
      </Card>

      {showKeyHelp && (
        <div className="bg-surface-2 border border-border rounded-xl p-3 text-xs text-fg-muted flex flex-wrap items-center gap-x-4 gap-y-1.5 animate-in fade-in duration-150">
          <span className="font-bold text-fg">快捷键：</span>
          <span className="inline-flex items-center gap-1">
            <Kbd>Space</Kbd> 翻转卡片
          </span>
          <span className="inline-flex items-center gap-1">
            <Kbd>←</Kbd> / <Kbd>J</Kbd> 上一词
          </span>
          <span className="inline-flex items-center gap-1">
            <Kbd>→</Kbd> / <Kbd>K</Kbd> 下一词
          </span>
          <span className="inline-flex items-center gap-1">
            <Kbd>1</Kbd> 标记需复习
          </span>
          <span className="inline-flex items-center gap-1">
            <Kbd>2</Kbd> 标记已掌握
          </span>
          <span className="inline-flex items-center gap-1">
            <Kbd>P</Kbd> 重听发音
          </span>
        </div>
      )}

      {flashcardDeck.length === 0 || !currentCard ? (
        <Card className="py-12 px-4">
          <EmptyState
            icon={<Bookmark className="w-8 h-8" />}
            title="当前筛选下无匹配单词"
            description={
              masteryFilter !== "all"
                ? "您可以切换为「全部」或去真题阅读中双击查词一键收录！"
                : "生词本目前为空，阅读真题长难句时双击生词即可收录！"
            }
            action={
              masteryFilter !== "all" ? (
                <Button size="sm" onClick={() => onChangeMasteryFilter("all")}>
                  查看全部单词
                </Button>
              ) : undefined
            }
          />
        </Card>
      ) : (
        <div className="max-w-2xl mx-auto space-y-3 sm:space-y-4">
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs text-fg-muted font-medium px-1">
              <span className="font-mono tabular-nums">
                卡片 <span className="font-bold text-fg">{safeCardIndex + 1}</span> /{" "}
                {flashcardDeck.length}
              </span>
              <div className="flex items-center gap-2">
                <span className="text-[11px] font-mono tabular-nums">
                  掌握率：
                  <span className="font-bold text-primary">{masteryPercentage}%</span>
                </span>
                {currentCard.mastered ? (
                  <Badge tone="success">
                    <Check className="w-3 h-3" />
                    <span>已掌握</span>
                  </Badge>
                ) : (
                  <Badge tone="warning">
                    <AlertCircle className="w-3 h-3" />
                    <span>待复习</span>
                  </Badge>
                )}
              </div>
            </div>
            <ProgressBar
              value={safeCardIndex + 1}
              max={flashcardDeck.length}
              tone="primary"
            />
          </div>

          <div
            ref={swipeTargetRef}
            onTouchStart={handleSwipeTouchStart}
            onTouchMove={handleSwipeTouchMove}
            onTouchEnd={handleSwipeTouchEnd}
            onTouchCancel={handleSwipeTouchCancel}
            className="touch-pan-y overflow-x-clip"
          >
            <div
              key={`${currentCard.word}-${cardNavTransition.seq}`}
              className={`relative w-full h-[310px] sm:h-[450px] perspective-1000 select-none ${
                cardNavTransition.dir === "next"
                  ? "animate-q-slide-next"
                  : cardNavTransition.dir === "prev"
                    ? "animate-q-slide-prev"
                    : ""
              }`}
            >
              <div
                onTouchStart={handleCardTouchStart}
                onTouchMove={handleCardTouchMove}
                onTouchEnd={handleCardTouchEnd}
                onTouchCancel={handleCardTouchEnd}
                onClick={() => {
                  const now =
                    typeof performance !== "undefined" ? performance.now() : Date.now();
                  if (shouldSuppressClick() || now - lastCardDragAtRef.current < 180) return;
                  setIsFlipped((f) => !f);
                }}
                className="relative w-full h-full cursor-pointer"
              >
              {/* FRONT SIDE */}
              <div
                aria-hidden={isFlipped}
                className={`absolute inset-0 w-full h-full backface-hidden bg-surface bg-mesh rounded-3xl border border-border shadow-brand p-4 sm:p-8 flex flex-col justify-between hover:border-primary/50 transition-[transform,border-color] duration-[380ms] ease-spring will-change-transform overflow-hidden ${
                  isFlipped ? "-rotate-y-180 pointer-events-none z-0" : "rotate-y-0 z-10"
                }`}
              >
                <div aria-hidden="true" className="absolute top-0 inset-x-0 h-1 bg-brand-wide" />
                <div className="flex items-center justify-between text-xs text-fg-subtle font-mono shrink-0">
                  <div className="flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-primary animate-pulse" />
                    <span>正面</span>
                  </div>
                  <Badge tone="neutral">
                    点击卡片<span className="hidden lg:inline">或按空格</span>翻转
                  </Badge>
                </div>

                <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain touch-pan-y py-3">
                  <div className="min-h-full flex flex-col">
                    <div className="my-auto text-center space-y-3">
                    <div className="flex flex-wrap items-center justify-center gap-3">
                      <h2 className="text-2xl sm:text-4xl md:text-5xl font-extrabold text-fg tracking-tight capitalize font-reading break-words max-w-full">
                        {currentCard.word}
                      </h2>
                      <button
                        type="button"
                        data-no-swipe="true"
                        onClick={(e) => {
                          e.stopPropagation();
                          onPlayAudio(currentCard.word);
                        }}
                        title="发音 (按 P)"
                        aria-label="播放单词发音"
                        className="min-h-[40px] min-w-[40px] p-2.5 rounded-2xl bg-surface-2 hover:bg-border/60 text-fg transition-colors active:scale-95 border border-border shrink-0 inline-flex items-center justify-center"
                      >
                        <Volume2 className="w-5 h-5" />
                      </button>
                    </div>

                    {currentCard.phonetic && (
                      <div className="text-sm sm:text-base font-mono text-primary font-medium">
                        /{currentCard.phonetic.replace(/[/\[\]]/g, "")}/
                      </div>
                    )}

                    {currentCard.context && (
                      <div className="mt-4 pt-4 border-t border-border max-w-lg mx-auto w-full">
                        <p className="text-xs sm:text-sm text-fg-muted italic leading-relaxed text-left bg-surface-2/80 p-3.5 rounded-2xl border border-border font-reading">
                          {renderMaskedContext(currentCard.context, currentCard.word, true)}
                        </p>
                      </div>
                    )}
                    </div>
                  </div>
                </div>
              </div>

              {/* BACK SIDE */}
              <div
                aria-hidden={!isFlipped}
                className={`absolute inset-0 w-full h-full backface-hidden bg-surface bg-mesh rounded-3xl border border-primary/50 shadow-brand-lg p-4 sm:p-8 flex flex-col justify-between transition-transform duration-[380ms] ease-spring will-change-transform overflow-hidden ${
                  isFlipped ? "rotate-y-0 z-10" : "rotate-y-180 pointer-events-none z-0"
                }`}
              >
                <div aria-hidden="true" className="absolute top-0 inset-x-0 h-1 bg-lime" />
                <div className="flex items-center justify-between text-xs font-mono text-fg-subtle shrink-0">
                  <div className="flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-success" />
                    <span className="text-success font-bold">背面</span>
                  </div>
                  <button
                    type="button"
                    data-no-swipe="true"
                    onClick={(e) => {
                      e.stopPropagation();
                      onDelete(currentCard.word);
                    }}
                    title="从生词本删除"
                    aria-label="从生词本删除"
                    className="min-h-[36px] min-w-[36px] p-2 text-fg-subtle hover:text-danger rounded-lg transition-colors inline-flex items-center justify-center"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain touch-pan-y py-3">
                  <div className="min-h-full flex flex-col">
                    <div className="my-auto space-y-4">
                    <div className="flex items-baseline gap-3 flex-wrap">
                      <h3 className="text-2xl sm:text-3xl font-extrabold text-fg capitalize font-reading">
                        {currentCard.word}
                      </h3>
                      {currentCard.phonetic && (
                        <span className="text-xs font-mono text-primary">
                          /{currentCard.phonetic.replace(/[/\[\]]/g, "")}/
                        </span>
                      )}
                      <button
                        type="button"
                        data-no-swipe="true"
                        onClick={(e) => {
                          e.stopPropagation();
                          onPlayAudio(currentCard.word);
                        }}
                        aria-label="播放单词发音"
                        className="min-h-[36px] min-w-[36px] p-1.5 text-fg-muted hover:text-primary rounded-lg inline-flex items-center justify-center"
                      >
                        <Volume2 className="w-4 h-4" />
                      </button>
                    </div>

                    <div className="bg-primary-soft border border-primary/25 p-4 rounded-2xl">
                      <span className="text-[11px] font-bold text-primary uppercase tracking-wider block mb-1.5">
                        释义
                      </span>
                      <div className="space-y-1.5">
                        {parsedLines.length === 0 ? (
                          <p className="text-sm sm:text-base font-semibold text-fg leading-relaxed">
                            {currentCard.translation}
                          </p>
                        ) : (
                          parsedLines.map((line, i) => (
                            <div key={i} className="flex items-start gap-2">
                              {line.pos && (
                                <span className="px-1.5 py-0.5 rounded text-[10px] font-bold font-mono bg-surface text-primary border border-primary/20 shrink-0 mt-0.5">
                                  {line.pos}
                                </span>
                              )}
                              <p className="text-sm sm:text-base font-semibold text-fg leading-relaxed flex-1 min-w-0">
                                {line.meaning}
                              </p>
                            </div>
                          ))
                        )}
                      </div>
                    </div>

                    {currentCard.context && (
                      <div className="bg-surface-2 border border-border p-3.5 rounded-2xl">
                        <span className="text-[10px] font-bold text-fg-subtle uppercase tracking-wider block mb-1">
                          真题原句上下文
                        </span>
                        <p className="text-xs sm:text-sm text-fg-muted italic leading-relaxed font-reading">
                          &ldquo;{currentCard.context}&rdquo;
                        </p>
                      </div>
                    )}
                    </div>
                  </div>
                </div>

                <div className="pt-2 border-t border-border flex items-center justify-between gap-3 shrink-0">
                  <button
                    type="button"
                    data-no-swipe="true"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleCardMasteryVote(false);
                    }}
                    className="flex-1 min-h-[42px] py-2.5 px-4 rounded-2xl border border-warning/40 bg-warning-soft hover:opacity-90 text-warning font-bold text-xs flex items-center justify-center gap-1.5 transition-opacity active:scale-[0.98]"
                  >
                    <X className="w-4 h-4" />
                    <span>
                      需重背{" "}
                      <span className="hidden sm:inline font-mono opacity-70 text-[10px]">
                        (1)
                      </span>
                    </span>
                  </button>

                  <button
                    type="button"
                    data-no-swipe="true"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleCardMasteryVote(true);
                    }}
                    className="flex-1 min-h-[42px] py-2.5 px-4 rounded-2xl border border-success/40 bg-success-soft hover:opacity-90 text-success font-bold text-xs flex items-center justify-center gap-1.5 transition-opacity active:scale-[0.98]"
                  >
                    <Check className="w-4 h-4" />
                    <span>
                      已掌握{" "}
                      <span className="hidden sm:inline font-mono opacity-70 text-[10px]">
                        (2)
                      </span>
                    </span>
                  </button>
                </div>
              </div>
            </div>
            </div>
          </div>

          <div className="flex items-center justify-between gap-3 pt-2">
            <Button variant="secondary" className="flex-1" onClick={handlePrevCard}>
              <ChevronLeft className="w-4 h-4" />
              <span>
                上一词{" "}
                <span className="hidden sm:inline font-mono opacity-60">(←/J)</span>
              </span>
            </Button>

            <Button onClick={() => setIsFlipped(!isFlipped)}>
              <RotateCcw className="w-3.5 h-3.5" />
              <span>
                翻转{" "}
                <span className="hidden sm:inline font-mono opacity-75">(Space)</span>
              </span>
            </Button>

            <Button variant="secondary" className="flex-1" onClick={handleNextCard}>
              <span>
                下一词{" "}
                <span className="hidden sm:inline font-mono opacity-60">(→/K)</span>
              </span>
              <ChevronRight className="w-4 h-4" />
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
