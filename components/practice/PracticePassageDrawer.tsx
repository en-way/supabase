"use client";

import type React from "react";
import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import type { PassageRecord } from "@/types/exam";
import type { ReaderLineHeight } from "@/hooks/useReaderPrefs";
import { triggerHaptic } from "@/hooks/useReaderPrefs";
import { useResizableSheet } from "@/hooks/useResizableSheet";
import { useMountTransition } from "@/components/motion/useMountTransition";
import { Button } from "@/components/ui/Button";
import { BookOpen, Maximize2, Minimize2, ZoomIn, ZoomOut } from "lucide-react";

interface PracticePassageDrawerProps {
  open: boolean;
  onClose: () => void;
  passage: PassageRecord | null;
  currentIndex: number;
  fontSize: number;
  lineHeight: ReaderLineHeight;
  onUpdateFontSize: (updater: (prev: number) => number) => void;
}

export function PracticePassageDrawer({
  open,
  onClose,
  passage,
  currentIndex,
  fontSize,
  lineHeight,
  onUpdateFontSize,
}: PracticePassageDrawerProps) {
  const { mounted, exiting } = useMountTransition(open && Boolean(passage), 230);
  const [showBackToTop, setShowBackToTop] = useState(false);
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const scrollPosRef = useRef<Record<string, number>>({});
  const lastPassageRef = useRef<PassageRecord | null>(passage);
  if (passage) lastPassageRef.current = passage;
  const activePassage = passage || lastPassageRef.current;

  const {
    panelRef,
    backdropRef,
    heightVh,
    isExpanded,
    toggleExpand,
    handlePointerDown,
    handlePointerMove,
    handlePointerUp,
    handlePointerCancel,
    handleScrollTouchStart,
    handleScrollTouchMove,
    handleScrollTouchEnd,
  } = useResizableSheet({
    open,
    onClose,
    defaultHeightVh: 62,
    halfSnapVh: 50,
    expandedSnapVh: 85,
    maxHeightVh: 85,
    onHaptic: () => triggerHaptic(8),
  });

  useEffect(() => {
    if (open && activePassage?.id) {
      const timer = setTimeout(() => {
        if (scrollContainerRef.current) {
          const savedTop = scrollPosRef.current[activePassage.id] || 0;
          scrollContainerRef.current.scrollTop = savedTop;
          setShowBackToTop(savedTop > 160);
        }
      }, 40);
      return () => clearTimeout(timer);
    }
  }, [open, activePassage?.id]);

  const paras = useMemo(() => {
    if (!activePassage?.content) return [];
    return activePassage.content
      .split(/\n\s*\n/)
      .filter((x: string) => x.trim().length > 0);
  }, [activePassage?.content]);

  const isCloze = useMemo(() => {
    if (!activePassage) return false;
    return Boolean(
      activePassage.title?.includes("Use of English") ||
        activePassage.title?.includes("完型") ||
        activePassage.content.includes("[1]")
    );
  }, [activePassage]);

  if (!mounted || !activePassage || typeof document === "undefined") return null;

  const handleScroll = (e: React.UIEvent<HTMLDivElement>) => {
    const top = e.currentTarget.scrollTop;
    scrollPosRef.current[activePassage.id] = top;
    const nextShow = top > 160;
    setShowBackToTop((prev) => (prev === nextShow ? prev : nextShow));
  };

  return createPortal(
    <div
      className="lg:hidden fixed inset-0 z-modal flex flex-col justify-end"
      role="dialog"
      aria-modal="true"
      aria-label="速查阅读材料"
    >
      <div
        ref={backdropRef}
        className={`fixed inset-0 bg-overlay backdrop-blur-sm transition-opacity duration-200 ${
          exiting ? "opacity-0" : "opacity-100 animate-fade-only"
        }`}
        onClick={onClose}
      />

      <div
        ref={panelRef}
        style={{ height: `${heightVh}dvh` }}
        className={`relative bg-surface rounded-t-3xl border-t border-border shadow-pop max-h-[85dvh] min-h-[34dvh] flex flex-col overflow-hidden ${
          exiting ? "animate-slide-down-sheet" : "animate-slide-up-sheet"
        }`}
      >
        <div aria-hidden="true" className="h-[3px] w-full bg-brand-wide shrink-0" />

        {/* Draggable Resize Handle & Header */}
        <div
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerCancel}
          className="touch-none select-none cursor-grab active:cursor-grabbing px-5 pt-2.5 pb-2 shrink-0 bg-surface"
        >
          <div className="flex flex-col items-center mb-2">
            <div className="w-12 h-1.5 bg-border-strong/75 rounded-full" />
            <span className="text-[10px] text-fg-subtle mt-1">
              上下拖动调高 · 双击切换半屏/全屏
            </span>
          </div>
          <div className="flex items-center justify-between pb-2 border-b border-border gap-2">
            <div className="flex items-center gap-2 truncate pr-2">
              <BookOpen className="w-4 h-4 text-primary shrink-0" />
              <span className="text-xs font-bold text-fg truncate">
                {activePassage.title}
              </span>
            </div>
            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={toggleExpand}
                className="p-1.5 rounded-lg text-fg-muted hover:text-primary hover:bg-surface-2 transition-colors active:scale-90"
                aria-label={isExpanded ? "恢复半屏高度" : "展开至大屏高度"}
                title={isExpanded ? "恢复半屏高度" : "展开至大屏高度"}
              >
                {isExpanded ? (
                  <Minimize2 className="w-3.5 h-3.5" />
                ) : (
                  <Maximize2 className="w-3.5 h-3.5" />
                )}
              </button>
              <button
                type="button"
                onClick={() => onUpdateFontSize((p) => Math.max(13, p - 1))}
                className="p-1.5 rounded-lg text-fg-muted hover:text-fg hover:bg-surface-2 transition-colors active:scale-90"
                aria-label="缩小字号"
              >
                <ZoomOut className="w-3.5 h-3.5" />
              </button>
              <span className="text-[11px] font-mono tabular-nums text-fg-muted w-6 text-center">
                {fontSize}
              </span>
              <button
                type="button"
                onClick={() => onUpdateFontSize((p) => Math.min(22, p + 1))}
                className="p-1.5 rounded-lg text-fg-muted hover:text-fg hover:bg-surface-2 transition-colors active:scale-90"
                aria-label="放大字号"
              >
                <ZoomIn className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>

        {/* Scrollable Passage Content (pull-down at scrollTop=0 also drags drawer) */}
        <div
          ref={scrollContainerRef}
          onScroll={handleScroll}
          onTouchStart={handleScrollTouchStart}
          onTouchMove={handleScrollTouchMove}
          onTouchEnd={handleScrollTouchEnd}
          onTouchCancel={handleScrollTouchEnd}
          style={{ fontSize: `${fontSize}px`, lineHeight: String(lineHeight) }}
          className="flex-1 overflow-y-auto overscroll-contain px-5 py-3 reading-prose text-fg"
        >
          {paras.length <= 1 ? (
            <div className="whitespace-pre-line">{activePassage.content}</div>
          ) : (
            paras.map((paraText: string, pIdx: number) => (
              <div key={pIdx} className="mb-4 text-left">
                {!isCloze && (
                  <span className="inline-flex items-center justify-center select-none text-[10px] font-mono font-bold text-fg-subtle bg-surface-2 border border-border rounded px-1.5 py-0.5 mr-2 align-middle">
                    P{pIdx + 1}
                  </span>
                )}
                <span className="align-middle">{paraText.trim()}</span>
              </div>
            ))
          )}
        </div>

        {showBackToTop && (
          <button
            type="button"
            onClick={() =>
              scrollContainerRef.current?.scrollTo({ top: 0, behavior: "smooth" })
            }
            className="absolute bottom-20 right-5 z-20 px-3 py-1.5 rounded-full bg-fg text-bg text-[11px] font-bold shadow-pop active:scale-95 animate-pop"
          >
            ↑ 回到段首
          </button>
        )}

        <div className="px-5 pt-3 pb-[max(1.25rem,env(safe-area-inset-bottom))] border-t border-border flex justify-center shrink-0 bg-surface">
          <Button size="sm" className="w-full max-w-[240px]" onClick={onClose}>
            返回作答（第 {currentIndex + 1} 题）
          </Button>
        </div>
      </div>
    </div>,
    document.body
  );
}
