"use client";

import React, { useState, useEffect, useRef, useMemo, useCallback } from "react";
import { createPortal } from "react-dom";
import { Highlighter, Trash2 } from "lucide-react";
import { cleanEnglishWord } from "@/lib/dictionary";
import type { HighlightItem } from "@/types/storage";
import { getPassageHighlights, savePassageHighlights } from "@/lib/storage/local";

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
  const [portalMounted, setPortalMounted] = useState(false);

  const containerRef = useRef<HTMLDivElement>(null);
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
    window.addEventListener("storage", handleStorage);
    window.addEventListener("enway_highlights_updated", handleHighlightsUpdated);
    return () => {
      window.removeEventListener("storage", handleStorage);
      window.removeEventListener("enway_highlights_updated", handleHighlightsUpdated);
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
  useEffect(() => {
    if (!tooltipPos) return;
    const handleScrollOrResize = () => {
      if (rafRef.current !== null) return;
      rafRef.current = window.requestAnimationFrame(() => {
        rafRef.current = null;
        const selection = window.getSelection();
        if (!selection || selection.isCollapsed || selection.rangeCount === 0) {
          setTooltipPos(null);
          return;
        }
        const rect = selection.getRangeAt(0).getBoundingClientRect();
        if (rect.width === 0 && rect.height === 0) {
          setTooltipPos(null);
          return;
        }
        const isMobile = window.innerWidth < 640;
        const clampedX = Math.max(84, Math.min(window.innerWidth - 84, rect.left + rect.width / 2));
        const below = isMobile ? rect.top < 140 : rect.top < 72;
        const clampedY = isMobile
          ? below
            ? rect.bottom + 44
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
      window.removeEventListener("scroll", handleScrollOrResize, true);
      window.removeEventListener("resize", handleScrollOrResize);
    };
  }, [tooltipPos]);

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
    ].slice(-50);

    setHighlights(next);
    savePassageHighlights(passageId, next);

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
    savePassageHighlights(passageId, []);
  }, [passageId]);

  const renderedContent = useMemo(() => {
    const validHighlights = highlights
      .filter(
        (h) =>
          h &&
          typeof h.text === "string" &&
          h.text.trim().length >= 2 &&
          h.text.trim().length <= 300
      )
      .slice(0, 50);
    if (validHighlights.length === 0) {
      return content;
    }

    const sorted = [...validHighlights].sort((a, b) => b.text.length - a.text.length);
    const highlightByLowerText = new Map<string, HighlightItem>();
    const escapedTerms: string[] = [];
    let totalPatternLen = 0;
    for (const h of sorted) {
      const escaped = h.text.replace(HIGHLIGHT_ESCAPE_RE, "\\$&");
      if (totalPatternLen + escaped.length + 1 > 8000) break;
      totalPatternLen += escaped.length + 1;
      escapedTerms.push(escaped);
      highlightByLowerText.set(h.text.toLowerCase(), h);
    }
    if (escapedTerms.length === 0) {
      return content;
    }

    let parts: string[];
    try {
      const pattern = new RegExp(`(${escapedTerms.join("|")})`, "gi");
      parts = content.split(pattern);
    } catch {
      return content;
    }

    // Safety cap: prevent adversarial / malformed 50-term highlight payloads from exploding >500 <mark> nodes
    if (parts.length > 1001) {
      return content;
    }

    return parts.map((part, idx) => {
      if (idx % 2 === 1) {
        const match = highlightByLowerText.get(part.toLowerCase());
        if (match) {
          const isYellow = match.color === "yellow";
          return (
            <mark
              key={idx}
              onClick={() => {
                if (window.getSelection()?.toString().trim()) return;
                if (window.confirm(`取消该处高亮标注？\n"${match.text}"`)) {
                  removeHighlight(match.text);
                }
              }}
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
    });
  }, [content, highlights, removeHighlight]);

  const toolbarNode =
    portalMounted && tooltipPos && selectedText
      ? createPortal(
          <div
            data-enway-highlighter-toolbar="true"
            style={{
              position: "fixed",
              left: `${tooltipPos.x}px`,
              top: `${tooltipPos.y}px`,
              transform: tooltipPos.below ? "translate(-50%, 0)" : "translate(-50%, -100%)",
            }}
            className="passage-highlighter-toolbar z-popover bg-fg text-bg px-2 py-1 rounded-md shadow-pop border border-border-strong flex items-center gap-1.5 animate-in fade-in zoom-in-95 duration-100"
            onMouseDown={(e) => e.preventDefault()}
            onPointerDown={(e) => e.preventDefault()}
          >
            <span className="text-[10px] opacity-75 font-medium pl-1">高亮:</span>
            <button
              type="button"
              onClick={() => addHighlight("yellow")}
              className="px-2 py-1 rounded-sm bg-hl-yellow text-fg text-xs font-semibold flex items-center gap-1 transition-opacity hover:opacity-90"
              title="黄色标出线索句"
            >
              <span className="w-2 h-2 rounded-full bg-warning inline-block" />
              <span>线索</span>
            </button>
            <button
              type="button"
              onClick={() => addHighlight("green")}
              className="px-2 py-1 rounded-sm bg-hl-green text-fg text-xs font-semibold flex items-center gap-1 transition-opacity hover:opacity-90"
              title="绿色标出核心论点/词汇"
            >
              <span className="w-2 h-2 rounded-full bg-primary inline-block" />
              <span>重点</span>
            </button>
          </div>,
          document.body
        )
      : null;

  return (
    <div className="relative">
      {toolbarNode}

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
        {renderedContent}
      </div>
    </div>
  );
}

const PassageHighlighter = React.memo(PassageHighlighterInner);
export default PassageHighlighter;
