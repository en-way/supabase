"use client";

import React, { useState, useEffect, useRef, useMemo, useCallback } from "react";
import { createPortal } from "react-dom";
import { Highlighter, Trash2, X } from "lucide-react";
import { cleanEnglishWord } from "@/lib/dictionary";
import type { HighlightItem } from "@/types/storage";
import { getPassageHighlights, savePassageHighlights } from "@/lib/storage/local";
import { useMountTransition } from "@/components/motion/useMountTransition";

export type { HighlightItem };
export { getPassageHighlights, savePassageHighlights };

interface PassageHighlighterProps {
  passageId: string;
  content: string;
  className?: string;
  largeFont?: boolean;
  fontScale?: "normal" | "medium" | "large";
}

function isSingleEnglishWordLookup(text: string): boolean {
  if (/\s/.test(text)) return false;
  const clean = cleanEnglishWord(text);
  return Boolean(clean && clean.length >= 2 && clean.length <= 35);
}

function isRangeInContainer(range: Range, container: HTMLDivElement | null): boolean {
  if (!container) return false;
  if (container.contains(range.commonAncestorContainer)) return true;
  // Handle Chromium triple-click / trailing-boundary ranges that end on the parent element
  return (
    container.contains(range.startContainer) &&
    range.endContainer === container.parentElement
  );
}

const HIGHLIGHT_ESCAPE_RE = /[.*+?^${}()|[\]\\]/g;

interface HighlightSegment {
  segText: string;
  segLower: string;
  originalText: string;
  color: "yellow" | "green";
  id: string;
}

interface PendingRemoveState {
  text: string;
  color: "yellow" | "green";
  x: number;
  y: number;
  below: boolean;
}

interface HighlightedParagraphProps {
  text: string;
  segments: HighlightSegment[];
  sig: string;
  onMarkClick: (
    e: React.MouseEvent<HTMLElement>,
    originalText: string,
    color: "yellow" | "green"
  ) => void;
}

const HighlightedParagraph = React.memo(
  function HighlightedParagraph({
    text,
    segments,
    onMarkClick,
  }: HighlightedParagraphProps) {
    if (!text || segments.length === 0) {
      return <>{text}</>;
    }

    const segmentByLower = new Map<string, HighlightSegment>();
    const escapedTerms: string[] = [];
    let totalPatternLen = 0;
    for (const seg of segments) {
      if (segmentByLower.has(seg.segLower)) continue;
      const escaped = seg.segText.replace(HIGHLIGHT_ESCAPE_RE, "\\$&");
      if (totalPatternLen + escaped.length + 1 > 6000) break;
      totalPatternLen += escaped.length + 1;
      escapedTerms.push(escaped);
      segmentByLower.set(seg.segLower, seg);
    }

    if (escapedTerms.length === 0) {
      return <>{text}</>;
    }

    let parts: string[];
    try {
      const pattern = new RegExp(`(${escapedTerms.join("|")})`, "gi");
      parts = text.split(pattern);
    } catch {
      return <>{text}</>;
    }

    // Per-paragraph safety cap against pathological highlight payloads
    if (parts.length > 401) {
      return <>{text}</>;
    }

    return (
      <>
        {parts.map((part, idx) => {
          if (idx % 2 === 1) {
            const match = segmentByLower.get(part.toLowerCase());
            if (match) {
              const isYellow = match.color === "yellow";
              return (
                <mark
                  key={idx}
                  onClick={(e) => onMarkClick(e, match.originalText, match.color)}
                  title="点击取消该处高亮"
                  className={`cursor-pointer rounded-sm px-1 text-fg font-medium transition-opacity hover:opacity-80 ${
                    isYellow ? "bg-hl-yellow" : "bg-hl-green"
                  }`}
                >
                  {part}
                </mark>
              );
            }
          }
          return <React.Fragment key={idx}>{part}</React.Fragment>;
        })}
      </>
    );
  },
  (prev, next) =>
    prev.text === next.text &&
    prev.sig === next.sig &&
    prev.onMarkClick === next.onMarkClick
);

function PassageHighlighterInner({
  passageId,
  content,
  className = "",
  largeFont = false,
  fontScale,
}: PassageHighlighterProps) {
  const [highlights, setHighlights] = useState<HighlightItem[]>([]);
  const [selectedText, setSelectedText] = useState<string>("");
  const [tooltipPos, setTooltipPos] = useState<{ x: number; y: number; below: boolean } | null>(
    null
  );
  const [pendingRemove, setPendingRemove] = useState<PendingRemoveState | null>(null);
  const [portalMounted, setPortalMounted] = useState(false);

  const containerRef = useRef<HTMLDivElement>(null);
  const confirmPopoverRef = useRef<HTMLDivElement>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const rafRef = useRef<number | null>(null);
  const isPointerDownRef = useRef<boolean>(false);
  const hasTooltipRef = useRef<boolean>(false);

  useEffect(() => {
    setPortalMounted(true);
  }, []);

  useEffect(() => {
    hasTooltipRef.current = Boolean(tooltipPos && selectedText);
  }, [tooltipPos, selectedText]);

  useEffect(() => {
    if (!passageId) {
      setHighlights([]);
      return;
    }
    const storageKey = `enway_highlights_${passageId}`;
    setHighlights(getPassageHighlights(passageId));
    setTooltipPos(null);
    setSelectedText("");
    setPendingRemove(null);

    const handleStorage = (e: StorageEvent) => {
      if (e.key === null || e.key === storageKey) {
        setHighlights(getPassageHighlights(passageId));
      }
    };
    const handleHighlightsUpdated = (e: Event) => {
      const targetId = (e as CustomEvent<{ passageId?: string }>).detail?.passageId;
      if (!targetId || targetId === passageId) {
        setHighlights(getPassageHighlights(passageId));
      }
    };
    const handleDictionaryOpened = () => {
      setTooltipPos(null);
      setSelectedText("");
      setPendingRemove(null);
    };
    window.addEventListener("storage", handleStorage);
    window.addEventListener("enway_highlights_updated", handleHighlightsUpdated);
    window.addEventListener("enway_dictionary_opened", handleDictionaryOpened);
    return () => {
      window.removeEventListener("storage", handleStorage);
      window.removeEventListener("enway_highlights_updated", handleHighlightsUpdated);
      window.removeEventListener("enway_dictionary_opened", handleDictionaryOpened);
    };
  }, [passageId]);

  useEffect(() => {
    const isInsideProtectedUI = (target: EventTarget | null): boolean => {
      const el =
        target instanceof Element
          ? target
          : target instanceof Node
          ? target.parentElement
          : null;
      return Boolean(el?.closest(".passage-highlighter-toolbar, .dictionary-popover-container"));
    };

    const clearTooltip = () => {
      setTooltipPos(null);
      setSelectedText("");
    };

    const updateSelectionTooltip = () => {
      const activeElement = document.activeElement;
      if (
        activeElement instanceof HTMLInputElement ||
        activeElement instanceof HTMLTextAreaElement ||
        (activeElement as HTMLElement | null)?.isContentEditable
      ) {
        clearTooltip();
        return;
      }

      const selection = window.getSelection();
      if (!selection || selection.isCollapsed || selection.rangeCount === 0) {
        clearTooltip();
        return;
      }

      const text = selection.toString().trim();
      // Highlight multi-word phrases/clauses (2..300 chars); yield single clean English words to DictionaryPopover
      if (text.length < 2 || text.length > 300 || isSingleEnglishWordLookup(text)) {
        clearTooltip();
        return;
      }

      const range = selection.getRangeAt(0);
      if (!isRangeInContainer(range, containerRef.current)) {
        clearTooltip();
        return;
      }

      if (isInsideProtectedUI(range.commonAncestorContainer)) {
        clearTooltip();
        return;
      }

      let rect = range.getBoundingClientRect();
      if ((!rect || (rect.width === 0 && rect.height === 0)) && range.getClientRects().length > 0) {
        rect =
          Array.from(range.getClientRects()).find((r) => r.width > 0 || r.height > 0) ||
          range.getClientRects()[0];
      }

      if (rect && (rect.width > 0 || rect.height > 0)) {
        const viewportWidth = typeof window !== "undefined" ? window.innerWidth : 400;
        const viewportHeight = typeof window !== "undefined" ? window.innerHeight : 700;

        if (rect.bottom < 0 || rect.top > viewportHeight) {
          clearTooltip();
          return;
        }

        const minX = 96;
        const isMobile = viewportWidth < 640;
        const maxX = Math.max(minX, viewportWidth - 96);
        const clampedX = Math.max(minX, Math.min(maxX, rect.left + rect.width / 2));

        // On mobile, place below selection (+44px) to clear native OS copy/lookup bar
        const below = isMobile ? rect.bottom + 96 < viewportHeight : rect.top < 64;
        const rawY = isMobile
          ? below
            ? rect.bottom + 44
            : Math.max(56, rect.top - 12)
          : below
          ? Math.min(viewportHeight - 52, rect.bottom + 10)
          : Math.max(48, rect.top - 10);

        setSelectedText(text);
        setTooltipPos({ x: clampedX, y: rawY, below });
      }
    };

    const cancelPendingTimers = () => {
      if (timerRef.current) {
        clearTimeout(timerRef.current);
        timerRef.current = null;
      }
      if (rafRef.current !== null) {
        window.cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };

    const handlePointerDown = (e: MouseEvent | TouchEvent) => {
      if (isInsideProtectedUI(e.target)) return;
      isPointerDownRef.current = true;
    };

    const handleMouseUp = (e: MouseEvent) => {
      isPointerDownRef.current = false;
      if (isInsideProtectedUI(e.target)) return;
      cancelPendingTimers();
      const selection = window.getSelection();
      // Fast-path normal clicks with no selection: avoid redundant rAF + setTimeout work
      if (!selection || selection.isCollapsed) {
        if (hasTooltipRef.current) clearTooltip();
        return;
      }
      rafRef.current = window.requestAnimationFrame(() => {
        rafRef.current = null;
        updateSelectionTooltip();
      });
    };

    const handleTouchEnd = (e: TouchEvent) => {
      isPointerDownRef.current = false;
      if (isInsideProtectedUI(e.target)) return;
      cancelPendingTimers();
      timerRef.current = setTimeout(() => {
        timerRef.current = null;
        updateSelectionTooltip();
      }, 160);
    };

    const handleSelectionChange = () => {
      const selection = window.getSelection();
      if (!selection || selection.isCollapsed) {
        clearTooltip();
        return;
      }
      if (isPointerDownRef.current) return;
      cancelPendingTimers();
      const delay = typeof window !== "undefined" && window.innerWidth < 640 ? 220 : 50;
      timerRef.current = setTimeout(() => {
        timerRef.current = null;
        updateSelectionTooltip();
      }, delay);
    };

    const handleWindowBlur = () => {
      isPointerDownRef.current = false;
    };

    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("touchstart", handlePointerDown, { passive: true });
    window.addEventListener("mouseup", handleMouseUp);
    window.addEventListener("blur", handleWindowBlur);
    document.addEventListener("touchend", handleTouchEnd, { passive: true });
    document.addEventListener("selectionchange", handleSelectionChange);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("touchstart", handlePointerDown);
      window.removeEventListener("mouseup", handleMouseUp);
      window.removeEventListener("blur", handleWindowBlur);
      document.removeEventListener("touchend", handleTouchEnd);
      document.removeEventListener("selectionchange", handleSelectionChange);
      cancelPendingTimers();
    };
  }, []);

  // Attach global scroll/resize listeners ONLY while highlight toolbar is open (avoids 6x idle capture listeners)
  const hasTooltip = Boolean(tooltipPos);
  useEffect(() => {
    if (!hasTooltip) return;
    let scrollRafId: number | null = null;
    const handleScrollOrResize = () => {
      if (scrollRafId !== null) return;
      scrollRafId = window.requestAnimationFrame(() => {
        scrollRafId = null;
        const selection = window.getSelection();
        if (!selection || selection.isCollapsed || selection.rangeCount === 0) {
          setTooltipPos(null);
          setSelectedText("");
          return;
        }
        const rect = selection.getRangeAt(0).getBoundingClientRect();
        if (
          (rect.width === 0 && rect.height === 0) ||
          rect.bottom < 0 ||
          rect.top > window.innerHeight
        ) {
          setTooltipPos(null);
          setSelectedText("");
          return;
        }
        const isMobile = window.innerWidth < 640;
        const clampedX = Math.max(84, Math.min(window.innerWidth - 84, rect.left + rect.width / 2));
        const below = isMobile ? rect.top < 140 : rect.top < 72;
        const clampedY = isMobile
          ? below
            ? Math.min(window.innerHeight - 52, rect.bottom + 44)
            : Math.max(56, rect.top - 12)
          : below
            ? Math.min(window.innerHeight - 52, rect.bottom + 10)
            : Math.max(48, rect.top - 10);
        setTooltipPos({ x: clampedX, y: clampedY, below });
      });
    };
    window.addEventListener("scroll", handleScrollOrResize, { capture: true, passive: true });
    window.addEventListener("resize", handleScrollOrResize, { passive: true });
    return () => {
      if (scrollRafId !== null) {
        window.cancelAnimationFrame(scrollRafId);
        scrollRafId = null;
      }
      window.removeEventListener("scroll", handleScrollOrResize, true);
      window.removeEventListener("resize", handleScrollOrResize);
    };
  }, [hasTooltip]);

  // Dismiss inline highlight-remove confirmation popover on outside tap, Esc, or scroll/resize
  useEffect(() => {
    if (!pendingRemove) return;
    const handleOutside = (e: MouseEvent | TouchEvent) => {
      const target = e.target as Node | null;
      if (target && confirmPopoverRef.current?.contains(target)) return;
      setPendingRemove(null);
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        setPendingRemove(null);
      }
    };
    const handleDismissOnScroll = () => setPendingRemove(null);

    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("touchstart", handleOutside, { passive: true });
    document.addEventListener("keydown", handleKeyDown, true);
    window.addEventListener("scroll", handleDismissOnScroll, { capture: true, passive: true });
    window.addEventListener("resize", handleDismissOnScroll, { passive: true });
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("touchstart", handleOutside);
      document.removeEventListener("keydown", handleKeyDown, true);
      window.removeEventListener("scroll", handleDismissOnScroll, true);
      window.removeEventListener("resize", handleDismissOnScroll);
    };
  }, [pendingRemove]);

  const addHighlight = (color: "yellow" | "green") => {
    if (!selectedText || !passageId) return;

    const current = getPassageHighlights(passageId);
    const next = [
      ...current.filter((h) => h.text.toLowerCase() !== selectedText.toLowerCase()),
      {
        id: Date.now().toString(),
        text: selectedText,
        color,
        createdAt: Date.now(),
      },
    ];

    savePassageHighlights(passageId, next);
    setHighlights(getPassageHighlights(passageId));

    window.getSelection()?.removeAllRanges();
    setTooltipPos(null);
    setSelectedText("");
  };

  const removeHighlight = useCallback(
    (textToRemove: string) => {
      if (!passageId) return;
      const current = getPassageHighlights(passageId);
      const next = current.filter((h) => h.text !== textToRemove);
      setHighlights(next);
      savePassageHighlights(passageId, next);
    },
    [passageId]
  );

  const clearAllHighlights = useCallback(() => {
    setHighlights([]);
    setPendingRemove(null);
    savePassageHighlights(passageId, []);
  }, [passageId]);

  const handleMarkClick = useCallback(
    (
      e: React.MouseEvent<HTMLElement>,
      originalText: string,
      color: "yellow" | "green"
    ) => {
      if (window.getSelection()?.toString().trim()) return;
      e.stopPropagation();
      const rect = e.currentTarget.getBoundingClientRect();
      const viewportWidth = typeof window !== "undefined" ? window.innerWidth : 400;
      const viewportHeight = typeof window !== "undefined" ? window.innerHeight : 700;
      const halfWidth = Math.min(144, Math.floor((viewportWidth - 24) / 2));
      const clampedX = Math.max(
        halfWidth + 12,
        Math.min(viewportWidth - halfWidth - 12, rect.left + rect.width / 2)
      );
      const below = rect.top < 88;
      const y = below
        ? Math.min(viewportHeight - 68, rect.bottom + 8)
        : Math.max(52, rect.top - 8);

      setTooltipPos(null);
      setSelectedText("");
      setPendingRemove({ text: originalText, color, x: clampedX, y, below });
    },
    []
  );

  const paragraphs = useMemo(() => {
    const lines = content.split("\n");
    return lines.map((text) => ({ text, lower: text.toLowerCase() }));
  }, [content]);

  const normalizedSegments = useMemo<HighlightSegment[]>(() => {
    const valid = highlights
      .filter(
        (h) =>
          h &&
          typeof h.text === "string" &&
          h.text.trim().length >= 2 &&
          h.text.trim().length <= 300
      )
      .slice(0, 50);
    if (valid.length === 0) return [];

    const segments: HighlightSegment[] = [];
    for (const h of valid) {
      const subParts = h.text.includes("\n")
        ? h.text
            .split("\n")
            .map((s) => s.trim())
            .filter((s) => s.length >= 2)
        : [h.text];
      for (const segText of subParts) {
        segments.push({
          segText,
          segLower: segText.toLowerCase(),
          originalText: h.text,
          color: h.color,
          id: h.id,
        });
      }
    }
    segments.sort((a, b) => b.segText.length - a.segText.length);
    return segments;
  }, [highlights]);

  const paragraphRenderItems = useMemo(() => {
    if (normalizedSegments.length === 0) {
      return paragraphs.map((p) => ({
        text: p.text,
        segments: [] as HighlightSegment[],
        sig: "",
      }));
    }
    return paragraphs.map((p) => {
      if (!p.text) {
        return { text: p.text, segments: [] as HighlightSegment[], sig: "" };
      }
      const matched: HighlightSegment[] = [];
      let sig = "";
      for (const seg of normalizedSegments) {
        if (p.lower.includes(seg.segLower)) {
          matched.push(seg);
          sig += `${seg.id}:${seg.color}:${seg.segText.length}|`;
        }
      }
      return { text: p.text, segments: matched, sig };
    });
  }, [paragraphs, normalizedSegments]);

  const lastTooltipPosRef = useRef<{ x: number; y: number; below: boolean } | null>(null);
  if (tooltipPos && selectedText) {
    lastTooltipPosRef.current = tooltipPos;
  }
  const activeTooltipPos = tooltipPos || lastTooltipPosRef.current;
  const toolbarTransition = useMountTransition(
    Boolean(portalMounted && tooltipPos && selectedText),
    160
  );

  const lastPendingRemoveRef = useRef<PendingRemoveState | null>(null);
  if (pendingRemove) {
    lastPendingRemoveRef.current = pendingRemove;
  }
  const activePendingRemove = pendingRemove || lastPendingRemoveRef.current;
  const confirmTransition = useMountTransition(
    Boolean(portalMounted && pendingRemove),
    160
  );

  const confirmRemoveNode =
    portalMounted && confirmTransition.mounted && activePendingRemove
      ? createPortal(
          <div
            ref={confirmPopoverRef}
            role="dialog"
            aria-label="取消高亮确认"
            data-exiting={confirmTransition.exiting ? "true" : undefined}
            style={{
              position: "fixed",
              left: `${activePendingRemove.x}px`,
              top: `${activePendingRemove.y}px`,
              transform: activePendingRemove.below
                ? "translate3d(-50%, 0, 0)"
                : "translate3d(-50%, -100%, 0)",
            }}
            className={`passage-highlighter-toolbar z-popover ${
              confirmTransition.exiting ? "pointer-events-none" : ""
            }`}
            onMouseDown={(e) => e.preventDefault()}
            onPointerDown={(e) => {
              if (e.pointerType === "mouse") e.preventDefault();
            }}
          >
            <div
              className={`max-w-[min(288px,calc(100vw-24px))] bg-surface text-fg px-3 py-2 rounded-xl shadow-pop border border-border-strong flex items-center gap-2 text-xs ${
                confirmTransition.exiting
                  ? "animate-out fade-out zoom-out-95 duration-150"
                  : "animate-in fade-in zoom-in-95 duration-150"
              }`}
            >
              <span
                className={`w-2 h-2 rounded-full shrink-0 ${
                  activePendingRemove.color === "yellow" ? "bg-warning" : "bg-primary"
                }`}
              />
              <span className="truncate max-w-[110px] text-fg-muted font-medium">
                &ldquo;{activePendingRemove.text}&rdquo;
              </span>
              <button
                type="button"
                onClick={() => {
                  removeHighlight(activePendingRemove.text);
                  setPendingRemove(null);
                }}
                className="min-h-[34px] px-2.5 py-1.5 rounded-md bg-danger text-primary-fg font-semibold text-xs shrink-0 hover:opacity-90 active:scale-95 transition-[transform,opacity]"
              >
                取消高亮
              </button>
              <button
                type="button"
                onClick={() => setPendingRemove(null)}
                aria-label="保留高亮"
                className="min-h-[34px] min-w-[34px] p-1.5 rounded-md text-fg-subtle hover:text-fg hover:bg-surface-2 transition-colors shrink-0 inline-flex items-center justify-center"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>,
          document.body
        )
      : null;

  const toolbarNode =
    portalMounted && toolbarTransition.mounted && activeTooltipPos
      ? createPortal(
          <div
            data-enway-highlighter-toolbar="true"
            data-exiting={toolbarTransition.exiting ? "true" : undefined}
            style={{
              position: "fixed",
              left: `${activeTooltipPos.x}px`,
              top: `${activeTooltipPos.y}px`,
              transform: activeTooltipPos.below
                ? "translate3d(-50%, 0, 0)"
                : "translate3d(-50%, -100%, 0)",
            }}
            className={`passage-highlighter-toolbar z-popover ${
              toolbarTransition.exiting ? "pointer-events-none" : ""
            }`}
            onMouseDown={(e) => e.preventDefault()}
            onPointerDown={(e) => {
              if (e.pointerType === "mouse") e.preventDefault();
            }}
          >
            <div
              className={`bg-fg text-bg px-2 py-1.5 rounded-lg shadow-pop border border-border-strong flex items-center gap-1.5 ${
                toolbarTransition.exiting
                  ? "animate-out fade-out zoom-out-95 duration-150"
                  : "animate-in fade-in zoom-in-95 duration-150"
              }`}
            >
              <span className="text-[10px] opacity-75 font-medium pl-1">高亮:</span>
              <button
                type="button"
                onClick={() => addHighlight("yellow")}
                className="min-h-[34px] px-2.5 py-1.5 rounded-md bg-hl-yellow text-fg text-xs font-semibold flex items-center gap-1 transition-opacity hover:opacity-90"
                title="黄色标出线索句"
              >
                <span className="w-2 h-2 rounded-full bg-warning inline-block" />
                <span>线索</span>
              </button>
              <button
                type="button"
                onClick={() => addHighlight("green")}
                className="min-h-[34px] px-2.5 py-1.5 rounded-md bg-hl-green text-fg text-xs font-semibold flex items-center gap-1 transition-opacity hover:opacity-90"
                title="绿色标出核心论点/词汇"
              >
                <span className="w-2 h-2 rounded-full bg-primary inline-block" />
                <span>重点</span>
              </button>
            </div>
          </div>,
          document.body
        )
      : null;

  return (
    <div className="relative">
      {toolbarNode}
      {confirmRemoveNode}

      {highlights.length > 0 && (
        <div className="mb-3 px-3 py-1.5 rounded-md bg-surface-2 border border-border flex items-center justify-between text-xs text-fg-muted">
          <div className="flex items-center gap-2">
            <Highlighter className="w-3.5 h-3.5 text-warning" />
            <span>
              已标注 <strong className="font-bold text-fg">{highlights.length}</strong> 处高亮线索
            </span>
            <span className="text-[11px] text-fg-subtle hidden sm:inline">(点击高亮字句可撤销)</span>
          </div>
          <button
            type="button"
            onClick={clearAllHighlights}
            className="text-[11px] text-fg-subtle hover:text-danger flex items-center gap-1 transition-colors"
          >
            <Trash2 className="w-3 h-3" />
            <span>清空本篇标注</span>
          </button>
        </div>
      )}

      <div
        ref={containerRef}
        className={`reading-prose text-fg selection:bg-primary-soft selection:text-primary-soft-fg whitespace-pre-line tracking-normal ${className} ${
          fontScale === "large" || (largeFont && !fontScale)
            ? "text-lg sm:text-[19px]"
            : fontScale === "medium"
            ? "text-[16.5px] sm:text-[17.5px]"
            : fontScale === "normal"
            ? "text-[15.5px] sm:text-base"
            : ""
        }`}
      >
        {paragraphRenderItems.map((para, pIdx) => (
          <React.Fragment key={pIdx}>
            <HighlightedParagraph
              text={para.text}
              segments={para.segments}
              sig={para.sig}
              onMarkClick={handleMarkClick}
            />
            {pIdx < paragraphRenderItems.length - 1 ? "\n" : null}
          </React.Fragment>
        ))}
      </div>
    </div>
  );
}

const PassageHighlighter = React.memo(PassageHighlighterInner);
export default PassageHighlighter;
