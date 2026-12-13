"use client";

import type React from "react";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import type { PassageRecord } from "@/types/exam";
import type { ReaderLineHeight } from "@/hooks/useReaderPrefs";
import { triggerHaptic } from "@/hooks/useReaderPrefs";
import { useResizableSheet } from "@/hooks/useResizableSheet";
import { useBodyScrollLock } from "@/hooks/useBodyScrollLock";
import { useFocusTrap } from "@/hooks/useFocusTrap";
import {
  useMountTransition,
  useBackdropGuard,
} from "@/components/motion/useMountTransition";
import PassageHighlighter from "@/components/PassageHighlighter";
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
  const [showBackToTop, setShowBackToTop] = useState(false);
  const scrollPosRef = useRef<Record<string, number>>({});
  const lastPassageRef = useRef<PassageRecord | null>(passage);
  if (passage) lastPassageRef.current = passage;
  const activePassage = passage || lastPassageRef.current;

  const {
    panelRef,
    footerRef,
    scrollBodyRef,
    backdropRef,
    isExpanded,
    skipExit,
    toggleExpand,
    handleTouchStart,
    handleTouchMove,
    handleTouchEnd,
    handleMouseDown,
    handleScrollTouchStart,
    handleScrollTouchMove,
    handleScrollTouchEnd,
  } = useResizableSheet({
    open: open && Boolean(passage),
    onClose,
    panelHeightVh: 92,
    defaultVisibleVh: 58,
    minVisibleVh: 24,
    maxVisibleVh: 92,
    halfSnapVh: 50,
    expandedSnapVh: 90,
    dismissBelowVh: 19,
    onHaptic: () => triggerHaptic(8),
  });

  const { mounted, exiting } = useMountTransition(
    open && Boolean(passage),
    220,
    skipExit
  );
  const canDismissBackdrop = useBackdropGuard(open && Boolean(passage));

  useBodyScrollLock(open && Boolean(passage));
  useFocusTrap(open && Boolean(passage), panelRef);

  useEffect(() => {
    if (open && activePassage?.id) {
      const timer = setTimeout(() => {
        if (scrollBodyRef.current) {
          const savedTop = scrollPosRef.current[activePassage.id] || 0;
          scrollBodyRef.current.scrollTop = savedTop;
          setShowBackToTop(savedTop > 160);
        }
      }, 40);
      return () => clearTimeout(timer);
    }
  }, [open, activePassage?.id, scrollBodyRef]);

  if (!mounted || !activePassage || typeof document === "undefined") return null;

  const handleScroll = (e: React.UIEvent<HTMLDivElement>) => {
    const top = e.currentTarget.scrollTop;
    scrollPosRef.current[activePassage.id] = top;
    const nextShow = top > 160;
    setShowBackToTop((prev) => (prev === nextShow ? prev : nextShow));
  };

  return createPortal(
    <div
      className={`lg:hidden fixed inset-0 z-modal flex flex-col justify-end ${
        exiting ? "pointer-events-none" : ""
      }`}
      role="dialog"
      aria-modal="true"
      aria-label="速查阅读材料"
      data-exiting={exiting ? "true" : undefined}
    >
      <div
        ref={backdropRef}
        className="fixed inset-0 bg-overlay"
        onClick={() => {
          if (canDismissBackdrop()) onClose();
        }}
      />

      {/* Fixed 92dvh shell driven 100% by GPU translate3d — zero CSS height reflow & zero release jump */}
      <div
        ref={panelRef}
        tabIndex={-1}
        className="relative bg-surface rounded-t-3xl border-t border-border shadow-pop h-[92dvh] max-h-[92dvh] flex flex-col overflow-hidden focus:outline-none"
      >
        <div aria-hidden="true" className="h-[3px] w-full bg-brand-wide shrink-0" />

        {/* Generous 120Hz Draggable Resize Handle & Header (Touch + Mouse) */}
        <div
          onTouchStart={handleTouchStart}
          onTouchMove={handleTouchMove}
          onTouchEnd={handleTouchEnd}
          onTouchCancel={handleTouchEnd}
          onMouseDown={handleMouseDown}
          className="touch-none select-none cursor-grab active:cursor-grabbing px-5 pt-3 pb-2 shrink-0 bg-surface"
        >
          <div className="flex flex-col items-center mb-2">
            <div className="w-12 h-1.5 bg-border-strong/80 rounded-full" />
            <span className="text-[10px] text-fg-subtle mt-1">
              拖动调高 · 双击查词 · 划选高亮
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
                className="min-h-[36px] min-w-[36px] p-2 rounded-lg text-fg-muted hover:text-primary hover:bg-surface-2 transition-colors active:scale-95 inline-flex items-center justify-center"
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
                className="min-h-[36px] min-w-[36px] p-2 rounded-lg text-fg-muted hover:text-fg hover:bg-surface-2 transition-colors active:scale-95 inline-flex items-center justify-center"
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
                className="min-h-[36px] min-w-[36px] p-2 rounded-lg text-fg-muted hover:text-fg hover:bg-surface-2 transition-colors active:scale-95 inline-flex items-center justify-center"
                aria-label="放大字号"
              >
                <ZoomIn className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>

        {/* Scrollable Passage Content with PassageHighlighter */}
        <div
          ref={scrollBodyRef}
          onScroll={handleScroll}
          onTouchStart={handleScrollTouchStart}
          onTouchMove={handleScrollTouchMove}
          onTouchEnd={handleScrollTouchEnd}
          onTouchCancel={handleScrollTouchEnd}
          style={{ fontSize: `${fontSize}px`, lineHeight: String(lineHeight) }}
          className="flex-1 overflow-y-auto overscroll-contain px-5 py-3 reading-prose text-fg select-text"
        >
          <PassageHighlighter
            passageId={activePassage.id}
            content={activePassage.content}
            className="text-left"
          />
        </div>

        {/* Counter-translated footer stays flush at viewport bottom at any height (24%~92%) */}
        <div
          ref={footerRef}
          className="relative px-5 pt-3 pb-[max(1.25rem,env(safe-area-inset-bottom))] border-t border-border flex justify-center shrink-0 bg-surface"
        >
          {showBackToTop && (
            <button
              type="button"
              onClick={() =>
                scrollBodyRef.current?.scrollTo({ top: 0, behavior: "smooth" })
              }
              className="absolute -top-11 right-5 z-20 px-3 py-1.5 rounded-full bg-fg text-bg text-[11px] font-bold shadow-pop active:scale-95 animate-pop"
            >
              ↑ 回到段首
            </button>
          )}
          <Button size="sm" className="w-full max-w-[240px]" onClick={onClose}>
            返回作答（第 {currentIndex + 1} 题）
          </Button>
        </div>
      </div>
    </div>,
    document.body
  );
}
