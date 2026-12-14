"use client";

import { useState, useEffect, useRef, useCallback, useMemo } from "react";
import {
  lookupWord,
  lookupWordAsync,
  cleanEnglishWord,
  parseFormattedDefinition,
  speakWordFallback,
  stopSpeechFallback,
  DictEntry,
} from "@/lib/dictionary";
import { addVocab, getLocalState, subscribeLocalState } from "@/lib/storage/local";
import { BottomSheet } from "@/components/ui/BottomSheet";
import { useMountTransition } from "@/components/motion/useMountTransition";
import {
  Volume2,
  Bookmark,
  Check,
  X,
  Sparkles,
  Loader2,
  Volume1,
  ArrowRight,
  ArrowLeft,
} from "lucide-react";

interface PopoverPosition {
  x: number;
  y: number;
  arrowX: number;
  isAbove: boolean;
}

function isInsideHighlighterToolbar(target: EventTarget | null): boolean {
  const el =
    target instanceof Element
      ? target
      : target instanceof Node
      ? target.parentElement
      : null;
  return Boolean(el?.closest(".passage-highlighter-toolbar"));
}

function computeDesktopPosition(rect: DOMRect): PopoverPosition {
  const popoverWidth = 352;
  const padding = 12;

  const wordCenterX = rect.left + rect.width / 2;
  let x = wordCenterX - popoverWidth / 2;
  if (x < padding) x = padding;
  if (x + popoverWidth > window.innerWidth - padding) {
    x = window.innerWidth - popoverWidth - padding;
  }

  let arrowX = wordCenterX - x;
  arrowX = Math.max(18, Math.min(popoverWidth - 18, arrowX));

  const spaceAbove = rect.top - padding;
  const spaceBelow = window.innerHeight - rect.bottom - padding;
  const isAbove = spaceAbove >= 220 || spaceAbove > spaceBelow;
  // When above, `y` stores viewport `bottom` offset so tall definitions grow upward and never cover the word
  const y = isAbove
    ? Math.max(padding, window.innerHeight - rect.top + 12)
    : Math.max(padding, Math.min(window.innerHeight - 160, rect.bottom + 12));

  return { x, y, arrowX, isAbove };
}

export default function DictionaryPopover() {
  const [isOpen, setIsOpen] = useState(false);
  const [position, setPosition] = useState<PopoverPosition>({
    x: 0,
    y: 0,
    arrowX: 176,
    isAbove: true,
  });
  const [selectedWord, setSelectedWord] = useState<string>("");
  const [previousWord, setPreviousWord] = useState<string | null>(null);
  const [dictEntry, setDictEntry] = useState<DictEntry | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isWordAdded, setIsWordAdded] = useState(false);
  const [isBaseAdded, setIsBaseAdded] = useState(false);
  const [contextSentence, setContextSentence] = useState<string>("");
  const [playingType, setPlayingType] = useState<"us" | "uk" | null>(null);

  const [isMobile, setIsMobile] = useState(false);
  const popoverRef = useRef<HTMLDivElement | null>(null);
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const clearSelTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const activeWordRef = useRef<string>("");
  const activeRangeRef = useRef<Range | null>(null);
  const currentAudioRef = useRef<HTMLAudioElement | null>(null);
  const isOpenRef = useRef<boolean>(isOpen);
  isOpenRef.current = isOpen;
  const selectedWordRef = useRef<string>(selectedWord);
  selectedWordRef.current = selectedWord;

  const stopActiveAudio = useCallback(() => {
    if (currentAudioRef.current) {
      const prev = currentAudioRef.current;
      currentAudioRef.current = null;
      prev.onended = null;
      prev.onerror = null;
      try {
        prev.pause();
        prev.currentTime = 0;
      } catch {}
    }
    stopSpeechFallback();
    setPlayingType(null);
  }, []);

  const handleClose = useCallback(() => {
    stopActiveAudio();
    activeRangeRef.current = null;
    setPreviousWord(null);
    setIsOpen(false);
    if (window.getSelection()?.toString().trim()) {
      window.getSelection()?.removeAllRanges();
    }
  }, [stopActiveAudio]);

  useEffect(() => {
    return () => {
      if (clearSelTimerRef.current) {
        clearTimeout(clearSelTimerRef.current);
        clearSelTimerRef.current = null;
      }
      if (currentAudioRef.current) {
        try {
          currentAudioRef.current.pause();
          currentAudioRef.current.currentTime = 0;
        } catch {}
        currentAudioRef.current = null;
      }
      stopSpeechFallback();
    };
  }, []);

  useEffect(() => {
    const updateIsMobile = () => {
      setIsMobile(typeof window !== "undefined" && window.innerWidth < 640);
    };
    updateIsMobile();
    window.addEventListener("resize", updateIsMobile);
    return () => window.removeEventListener("resize", updateIsMobile);
  }, []);

  // Desktop outside-click / Esc handler (mobile uses BottomSheet's built-in Backdrop + Esc)
  useEffect(() => {
    if (!isOpen || isMobile) return;

    const handleOutside = (e: MouseEvent | TouchEvent) => {
      const target = (e instanceof MouseEvent ? e.target : (e as TouchEvent).target) as Node | null;
      if (isInsideHighlighterToolbar(target)) {
        return;
      }
      if (popoverRef.current && (!target || !popoverRef.current.contains(target))) {
        handleClose();
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        handleClose();
      }
    };

    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("touchstart", handleOutside, { passive: true });
    document.addEventListener("keydown", handleKeyDown, true);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("touchstart", handleOutside);
      document.removeEventListener("keydown", handleKeyDown, true);
    };
  }, [isOpen, isMobile, handleClose]);

  // Desktop scroll tracking: reposition anchored popover or close if word scrolls out of view
  useEffect(() => {
    if (!isOpen || isMobile) return;

    let rafId: number | null = null;
    const handleScroll = (e: Event) => {
      const target = e.target as Node | null;
      if (target && popoverRef.current?.contains(target)) {
        return;
      }
      if (rafId !== null) return;
      rafId = window.requestAnimationFrame(() => {
        rafId = null;
        const range = activeRangeRef.current;
        if (!range) return;
        const rect = range.getBoundingClientRect();
        if (
          !rect ||
          rect.width === 0 ||
          rect.bottom < 0 ||
          rect.top > window.innerHeight
        ) {
          handleClose();
          return;
        }
        setPosition(computeDesktopPosition(rect));
      });
    };

    window.addEventListener("scroll", handleScroll, true);
    return () => {
      window.removeEventListener("scroll", handleScroll, true);
      if (rafId !== null) window.cancelAnimationFrame(rafId);
    };
  }, [isOpen, isMobile, handleClose]);

  const activeBaseWord = dictEntry?.baseWord || "";

  useEffect(() => {
    if (!isOpen || !selectedWord) return;
    if (typeof window !== "undefined") {
      window.dispatchEvent(new Event("enway_dictionary_opened"));
    }
    const wordLower = selectedWord.toLowerCase();
    const baseLower = activeBaseWord.toLowerCase();

    const syncVocabState = (vocabList: Array<{ word: string }> | undefined) => {
      const list = vocabList || [];
      setIsWordAdded(list.some((v) => v.word.toLowerCase() === wordLower));
      setIsBaseAdded(
        Boolean(baseLower) && list.some((v) => v.word.toLowerCase() === baseLower)
      );
    };

    syncVocabState(getLocalState().vocabulary);
    return subscribeLocalState((state) => {
      syncVocabState(state.vocabulary);
    });
  }, [isOpen, selectedWord, activeBaseWord]);

  const loadWordEntry = useCallback(async (clean: string) => {
    activeWordRef.current = clean;
    const instant = lookupWord(clean);
    if (instant) {
      setDictEntry(instant);
      setIsLoading(false);
      return;
    }
    setDictEntry(null);
    setIsLoading(true);
    const edgeEntry = await lookupWordAsync(clean);
    if (activeWordRef.current === clean) {
      setDictEntry(edgeEntry ?? null);
      setIsLoading(false);
    }
  }, []);

  const triggerWordLookup = useCallback(
    async (clean: string, rect: DOMRect | null, context: string, range: Range | null) => {
      if (!clean) return;
      stopActiveAudio();

      setSelectedWord(clean);
      setPreviousWord(null);
      setContextSentence(context);

      const mobileCheck = typeof window !== "undefined" && window.innerWidth < 640;
      setIsMobile(mobileCheck);

      if (!mobileCheck && rect) {
        activeRangeRef.current = range ? range.cloneRange() : null;
        setPosition(computeDesktopPosition(rect));
      } else {
        activeRangeRef.current = null;
      }

      setIsOpen(true);

      try {
        window.getSelection()?.removeAllRanges();
      } catch {}
      if (clearSelTimerRef.current) clearTimeout(clearSelTimerRef.current);
      clearSelTimerRef.current = setTimeout(() => {
        clearSelTimerRef.current = null;
        try {
          window.getSelection()?.removeAllRanges();
        } catch {}
      }, 20);

      await loadWordEntry(clean);
    },
    [stopActiveAudio, loadWordEntry]
  );

  const handleJumpInPopover = useCallback(
    async (targetWord: string, saveAsReturn: boolean) => {
      const clean = cleanEnglishWord(targetWord);
      if (!clean) return;
      stopActiveAudio();
      setPreviousWord(saveAsReturn ? selectedWordRef.current : null);
      setSelectedWord(clean);
      await loadWordEntry(clean);
    },
    [stopActiveAudio, loadWordEntry]
  );

  // Selection & Double-click / Touch listener
  useEffect(() => {
    const processSelection = () => {
      const selection = window.getSelection();
      if (!selection || selection.isCollapsed || selection.rangeCount === 0) {
        return;
      }

      const rawText = selection.toString().trim();
      if (/\s/.test(rawText)) {
        return;
      }

      const clean = cleanEnglishWord(rawText);
      if (!clean || clean.length < 2 || clean.length > 35) {
        return;
      }

      const activeElement = document.activeElement;
      if (
        activeElement instanceof HTMLInputElement ||
        activeElement instanceof HTMLTextAreaElement ||
        (activeElement as HTMLElement)?.isContentEditable
      ) {
        return;
      }

      const range = selection.getRangeAt(0);
      const containerNode = range.commonAncestorContainer;
      const containerElem =
        containerNode instanceof Element ? containerNode : containerNode.parentElement;
      if (
        containerElem?.closest(".dictionary-popover-container, .passage-highlighter-toolbar")
      ) {
        return;
      }

      if (
        isOpenRef.current &&
        selectedWordRef.current.toLowerCase() === clean.toLowerCase()
      ) {
        return;
      }

      let rect = range.getBoundingClientRect();
      if (
        (!rect || (rect.width === 0 && rect.height === 0)) &&
        range.getClientRects().length > 0
      ) {
        rect = range.getClientRects()[0];
      }

      let context = "";
      try {
        const fullNodeText = range.startContainer.textContent || "";
        const start = Math.max(0, range.startOffset - 60);
        const end = Math.min(fullNodeText.length, range.endOffset + 60);
        context = fullNodeText.slice(start, end).trim();
      } catch {}

      triggerWordLookup(clean, rect, context, range);
    };

    const handleMouseUp = (e: MouseEvent) => {
      if (
        (popoverRef.current && popoverRef.current.contains(e.target as Node)) ||
        isInsideHighlighterToolbar(e.target)
      ) {
        return;
      }
      const sel = window.getSelection();
      if (!sel || sel.isCollapsed) return;

      if (timeoutRef.current) clearTimeout(timeoutRef.current);
      timeoutRef.current = setTimeout(processSelection, 150);
    };

    const handleTouchEnd = (e: TouchEvent) => {
      const target = e.target as Node | null;
      if (
        (popoverRef.current && target && popoverRef.current.contains(target)) ||
        isInsideHighlighterToolbar(target)
      ) {
        return;
      }
      if (timeoutRef.current) clearTimeout(timeoutRef.current);
      timeoutRef.current = setTimeout(processSelection, 250);
    };

    const handleSelectionChange = () => {
      if (typeof window !== "undefined" && window.innerWidth < 640) {
        const sel = window.getSelection();
        if (!sel || sel.isCollapsed) return;
        if (timeoutRef.current) clearTimeout(timeoutRef.current);
        timeoutRef.current = setTimeout(processSelection, 350);
      }
    };

    document.addEventListener("mouseup", handleMouseUp);
    document.addEventListener("touchend", handleTouchEnd, { passive: true });
    document.addEventListener("selectionchange", handleSelectionChange);

    return () => {
      document.removeEventListener("mouseup", handleMouseUp);
      document.removeEventListener("touchend", handleTouchEnd);
      document.removeEventListener("selectionchange", handleSelectionChange);
      if (timeoutRef.current) clearTimeout(timeoutRef.current);
    };
  }, [triggerWordLookup]);

  const handlePlayAudio = (type: "us" | "uk") => {
    if (!selectedWord) return;
    const url = type === "uk" ? dictEntry?.ukAudioUrl : dictEntry?.usAudioUrl;

    stopActiveAudio();
    setPlayingType(type);

    const triggerFallbackTTS = () => {
      speakWordFallback(selectedWord, type, () => {
        setPlayingType((curr) => (curr === type ? null : curr));
      });
    };

    if (!url || (typeof navigator !== "undefined" && navigator.onLine === false)) {
      triggerFallbackTTS();
      return;
    }

    try {
      const audio = new Audio(url);
      currentAudioRef.current = audio;
      audio.onended = () => {
        if (currentAudioRef.current !== audio) return;
        currentAudioRef.current = null;
        setPlayingType(null);
      };
      audio.onerror = () => {
        if (currentAudioRef.current !== audio) return;
        currentAudioRef.current = null;
        triggerFallbackTTS();
      };
      audio.play().catch(() => {
        if (currentAudioRef.current !== audio) return;
        currentAudioRef.current = null;
        triggerFallbackTTS();
      });
    } catch {
      currentAudioRef.current = null;
      triggerFallbackTTS();
    }
  };

  const triggerVocabHaptic = () => {
    if (typeof window !== "undefined" && "vibrate" in navigator) {
      try {
        navigator.vibrate([10, 25, 10]);
      } catch {}
    }
  };

  const handleAddBaseToVocab = () => {
    if (
      !dictEntry ||
      dictEntry.isErrorFallback ||
      dictEntry.isNotFound ||
      !dictEntry.baseWord
    ) {
      return;
    }
    triggerVocabHaptic();
    const baseDef = dictEntry.baseDefinition || dictEntry.definition;
    const basePh = dictEntry.basePhonetic || dictEntry.phonetic;
    addVocab(dictEntry.baseWord, baseDef, basePh, contextSentence);
    setIsBaseAdded(true);
  };

  const handleAddCurrentToVocab = () => {
    if (!selectedWord || !dictEntry || dictEntry.isErrorFallback || dictEntry.isNotFound) {
      return;
    }
    triggerVocabHaptic();
    addVocab(selectedWord, dictEntry.definition, dictEntry.phonetic, contextSentence);
    setIsWordAdded(true);
  };

  const parsedLines = useMemo(
    () => (dictEntry?.definition ? parseFormattedDefinition(dictEntry.definition) : []),
    [dictEntry?.definition]
  );

  const parsedBaseLines = useMemo(
    () =>
      dictEntry?.ownDefinition && dictEntry?.baseDefinition
        ? parseFormattedDefinition(dictEntry.baseDefinition)
        : [],
    [dictEntry?.ownDefinition, dictEntry?.baseDefinition]
  );

  const hasInlinePos = useMemo(
    () => parsedLines.some((line) => Boolean(line.pos)),
    [parsedLines]
  );

  const hasPreferBaseSave = Boolean(
    dictEntry?.baseWord &&
      dictEntry.baseWord.toLowerCase() !== selectedWord.toLowerCase() &&
      dictEntry.baseDefinition &&
      !dictEntry.isErrorFallback &&
      !dictEntry.isNotFound
  );

  const lastWordRef = useRef(selectedWord);
  if (selectedWord) lastWordRef.current = selectedWord;
  const displayWord = selectedWord || lastWordRef.current;

  const desktopOpen = !isMobile && isOpen && Boolean(selectedWord);
  const desktopTransition = useMountTransition(desktopOpen, 160);

  if (!isMobile && !desktopTransition.mounted) return null;
  if (isMobile && !isOpen && !displayWord) return null;

  const audioButtons = (
    <div className="flex items-center gap-1 shrink-0">
      <button
        type="button"
        onClick={() => handlePlayAudio("us")}
        className={`px-2 py-1 rounded-sm text-[11px] font-semibold flex items-center gap-1 transition-colors duration-150 ${
          playingType === "us"
            ? "bg-primary text-primary-fg"
            : "text-fg-muted hover:text-fg hover:bg-surface-2"
        }`}
        title="美音朗读（离线自动降级本地语音）"
      >
        {playingType === "us" ? (
          <Volume1 className="w-3.5 h-3.5" />
        ) : (
          <Volume2 className="w-3.5 h-3.5" />
        )}
        <span>美</span>
      </button>

      <button
        type="button"
        onClick={() => handlePlayAudio("uk")}
        className={`px-2 py-1 rounded-sm text-[11px] font-semibold flex items-center gap-1 transition-colors duration-150 ${
          playingType === "uk"
            ? "bg-primary text-primary-fg"
            : "text-fg-muted hover:text-fg hover:bg-surface-2"
        }`}
        title="英音朗读（离线自动降级本地语音）"
      >
        {playingType === "uk" ? (
          <Volume1 className="w-3.5 h-3.5" />
        ) : (
          <Volume2 className="w-3.5 h-3.5" />
        )}
        <span>英</span>
      </button>
    </div>
  );

  const bodyAndFooter = (
    <>
      <div className="py-3 space-y-2.5 text-xs">
        {previousWord && (
          <button
            type="button"
            onClick={() => handleJumpInPopover(previousWord, false)}
            className="inline-flex items-center gap-1 text-[11px] font-semibold text-primary hover:text-primary-hover transition-colors"
          >
            <ArrowLeft className="w-3 h-3" />
            <span>返回 {previousWord}</span>
          </button>
        )}

        {isLoading ? (
          <div className="flex items-center gap-2 text-fg-muted py-2">
            <Loader2 className="w-3.5 h-3.5 animate-spin text-primary" />
            <span>查询中...</span>
          </div>
        ) : (
          <>
            <div className="space-y-2">
              {(dictEntry?.baseWord || (dictEntry?.pos && !hasInlinePos)) && (
                <div className="flex flex-wrap items-center gap-1.5">
                  {dictEntry?.pos && !hasInlinePos && (
                    <span className="px-1.5 py-0.5 rounded-sm text-[10px] font-bold font-mono bg-surface-2 text-fg-muted border border-border shrink-0">
                      {dictEntry.pos}
                    </span>
                  )}
                  {dictEntry?.baseWord && (
                    <button
                      type="button"
                      onClick={() => handleJumpInPopover(dictEntry.baseWord!, true)}
                      className="px-2 py-0.5 rounded-sm text-[11px] font-semibold bg-warning-soft text-warning border border-warning/25 hover:border-warning/50 transition-colors inline-flex items-center gap-1 shrink-0"
                      title={`点击查看原形 ${dictEntry.baseWord}`}
                    >
                      <span>
                        {dictEntry.morphLabel
                          ? `${dictEntry.baseWord} 的${dictEntry.morphLabel}`
                          : `原形: ${dictEntry.baseWord}`}
                      </span>
                      <ArrowRight className="w-3 h-3" />
                    </button>
                  )}
                </div>
              )}

              {parsedLines.length > 0 ? (
                <div className="space-y-1.5 select-text">
                  {parsedLines.map((line, idx) => (
                    <div key={idx} className="flex items-start gap-2">
                      {line.pos && (
                        <span className="px-1.5 py-0.5 rounded-sm text-[10px] font-bold font-mono bg-surface-2 text-primary border border-border shrink-0 mt-0.5">
                          {line.pos}
                        </span>
                      )}
                      <p className="text-fg font-semibold leading-relaxed flex-1 min-w-0">
                        {line.meaning}
                      </p>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-fg-muted font-medium leading-relaxed select-text">
                  暂未收录该词释义
                </p>
              )}

              {parsedBaseLines.length > 0 && dictEntry?.baseWord && (
                <div className="pt-2 mt-1 border-t border-border/80 space-y-1.5 select-text">
                  <div className="flex items-center justify-between text-[11px] text-fg-subtle">
                    <span className="font-semibold">
                      原形 <span className="font-mono text-fg">{dictEntry.baseWord}</span> 释义
                      {dictEntry.basePhonetic ? (
                        <span className="ml-1.5 font-mono text-fg-muted">
                          {dictEntry.basePhonetic}
                        </span>
                      ) : null}
                    </span>
                  </div>
                  {parsedBaseLines.map((line, idx) => (
                    <div key={`base-${idx}`} className="flex items-start gap-2">
                      {line.pos && (
                        <span className="px-1.5 py-0.5 rounded-sm text-[10px] font-bold font-mono bg-surface-2 text-fg-muted border border-border shrink-0 mt-0.5">
                          {line.pos}
                        </span>
                      )}
                      <p className="text-fg-muted font-medium leading-relaxed flex-1 min-w-0">
                        {line.meaning}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </>
        )}
      </div>

      <div className="pt-2.5 border-t border-border flex items-center justify-between gap-2 text-[11px]">
        <div className="flex items-center gap-1 text-fg-subtle shrink-0">
          <Sparkles className="w-3 h-3 text-primary" />
          <span>离线词典</span>
        </div>

        <div className="flex items-center gap-1.5">
          {hasPreferBaseSave ? (
            <>
              <button
                type="button"
                onClick={handleAddCurrentToVocab}
                disabled={isWordAdded || isLoading}
                className={`px-2 py-1.5 rounded-md font-semibold transition-colors duration-150 ${
                  isWordAdded
                    ? "text-success bg-success-soft/70 border border-success/20"
                    : "text-fg-muted hover:text-fg bg-surface-2 border border-border"
                }`}
                title={`仅收藏当前词形 ${selectedWord}`}
              >
                {isWordAdded ? "已存此词形" : "存此词形"}
              </button>
              <button
                type="button"
                onClick={handleAddBaseToVocab}
                disabled={isBaseAdded || isLoading}
                className={`px-2.5 py-1.5 rounded-md font-semibold flex items-center gap-1 transition-colors duration-150 ${
                  isBaseAdded
                    ? "bg-success-soft text-success border border-success/25"
                    : "bg-primary hover:bg-primary-hover text-primary-fg shadow-1 disabled:opacity-50 disabled:cursor-not-allowed"
                }`}
                title={`收藏原形 ${dictEntry?.baseWord} 及完整释义`}
              >
                {isBaseAdded ? (
                  <>
                    <Check className="w-3.5 h-3.5" />
                    <span>原形已入本</span>
                  </>
                ) : (
                  <>
                    <Bookmark className="w-3.5 h-3.5" />
                    <span>收藏原形</span>
                  </>
                )}
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={handleAddCurrentToVocab}
              disabled={
                isWordAdded ||
                isLoading ||
                !dictEntry ||
                Boolean(dictEntry.isErrorFallback) ||
                Boolean(dictEntry.isNotFound)
              }
              title={
                dictEntry?.isErrorFallback
                  ? "词典加载失败，请检查网络后重试"
                  : dictEntry?.isNotFound
                  ? "该词暂未收录，可在生词本手动添加"
                  : undefined
              }
              className={`px-3 py-1.5 rounded-md font-semibold flex items-center gap-1 transition-colors duration-150 ${
                isWordAdded
                  ? "bg-success-soft text-success border border-success/25"
                  : "bg-primary hover:bg-primary-hover text-primary-fg shadow-1 disabled:opacity-50 disabled:cursor-not-allowed"
              }`}
            >
              {isWordAdded ? (
                <>
                  <Check className="w-3.5 h-3.5" />
                  <span>已入生词本</span>
                </>
              ) : (
                <>
                  <Bookmark className="w-3.5 h-3.5" />
                  <span>加入生词本</span>
                </>
              )}
            </button>
          )}
        </div>
      </div>
    </>
  );

  // Mobile: unified BottomSheet with Backdrop, useDrawerSwipe, useBodyScrollLock & safe-area padding
  if (isMobile) {
    return (
      <BottomSheet
        open={isOpen && Boolean(selectedWord)}
        onClose={handleClose}
        zIndexClass="z-popover"
        className="dictionary-popover-container no-print pb-[env(safe-area-inset-bottom)]"
        title={
          <span className="flex items-center gap-2 min-w-0">
            <span className="text-base font-bold text-fg truncate">{displayWord}</span>
            {dictEntry?.phonetic && (
              <span className="text-xs text-primary-soft-fg font-mono font-medium bg-primary-soft border border-primary/20 px-1.5 py-0.5 rounded-sm shrink-0">
                {dictEntry.phonetic}
              </span>
            )}
          </span>
        }
      >
        <div className="flex items-center justify-between mb-1">{audioButtons}</div>
        {bodyAndFooter}
      </BottomSheet>
    );
  }

  // Desktop: anchored floating Popover above drawers (z-popover); outer shell holds arrow unclipped
  const desktopMaxHeight = Math.max(
    180,
    Math.min(440, (typeof window !== "undefined" ? window.innerHeight : 800) - position.y - 16)
  );

  return (
    <div
      ref={popoverRef}
      data-exiting={desktopTransition.exiting ? "true" : undefined}
      style={{
        position: "fixed",
        left: `${position.x}px`,
        ...(position.isAbove
          ? { bottom: `${position.y}px` }
          : { top: `${position.y}px` }),
      }}
      className={`dictionary-popover-container z-popover w-[352px] bg-surface rounded-lg border border-border shadow-pop text-fg select-none text-left no-print ${
        desktopTransition.exiting
          ? `animate-out fade-out zoom-out-95 duration-150 pointer-events-none ${
              position.isAbove ? "slide-out-to-bottom-2" : "slide-out-to-top-2"
            }`
          : `animate-in fade-in zoom-in-95 duration-150 ${
              position.isAbove ? "slide-in-from-bottom-2" : "slide-in-from-top-2"
            }`
      }`}
    >
      <div
        style={{ left: `${position.arrowX}px` }}
        className={`absolute -translate-x-1/2 w-0 h-0 border-solid pointer-events-none ${
          position.isAbove
            ? "bottom-[-7px] border-t-[7px] border-t-surface border-l-[7px] border-l-transparent border-r-[7px] border-r-transparent border-b-0"
            : "top-[-7px] border-b-[7px] border-b-surface border-l-[7px] border-l-transparent border-r-[7px] border-r-transparent border-t-0"
        }`}
      />

      <div
        style={{ maxHeight: `${desktopMaxHeight}px` }}
        className="overflow-y-auto overscroll-contain p-4 rounded-lg"
      >
        <div className="flex items-center justify-between gap-2 border-b border-border pb-2.5">
          <div className="flex items-center gap-2 min-w-0">
            <h4 className="text-base font-bold text-fg tracking-tight truncate">
              {displayWord}
            </h4>
            {dictEntry?.phonetic && (
              <span className="text-xs text-primary-soft-fg font-mono font-medium bg-primary-soft border border-primary/20 px-1.5 py-0.5 rounded-sm shrink-0">
                {dictEntry.phonetic}
              </span>
            )}
          </div>

          <div className="flex items-center gap-1 shrink-0">
            {audioButtons}
            <button
              type="button"
              onClick={handleClose}
              className="p-1 rounded-sm text-fg-subtle hover:text-fg hover:bg-surface-2 transition-colors ml-0.5"
              title="关闭窗口 (Esc)"
              aria-label="关闭查词浮窗"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {bodyAndFooter}
      </div>
    </div>
  );
}
