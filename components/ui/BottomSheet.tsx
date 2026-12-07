"use client";

import React, { useEffect } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import { useBodyScrollLock } from "@/hooks/useBodyScrollLock";
import { useDrawerSwipe } from "@/hooks/useDrawerSwipe";
import { useFocusTrap } from "@/hooks/useFocusTrap";
import {
  useMountTransition,
  useBackdropGuard,
} from "@/components/motion/useMountTransition";

export interface BottomSheetProps {
  open: boolean;
  onClose: () => void;
  title?: React.ReactNode;
  subtitle?: React.ReactNode;
  children: React.ReactNode;
  footer?: React.ReactNode;
  className?: string;
  zIndexClass?: string;
  lockScroll?: boolean;
  onDismissHaptic?: () => void;
}

export function BottomSheet({
  open,
  onClose,
  title,
  subtitle,
  children,
  footer,
  className = "",
  zIndexClass = "z-sheet",
  lockScroll = true,
  onDismissHaptic,
}: BottomSheetProps) {
  const {
    panelRef,
    backdropRef,
    skipExit,
    handleDrawerTouchStart,
    handleDrawerTouchMove,
    handleDrawerTouchEnd,
    handleDrawerTouchCancel,
  } = useDrawerSwipe({
    open,
    onDismissHaptic,
  });

  const { mounted, exiting } = useMountTransition(open, 210, skipExit);
  const canDismissBackdrop = useBackdropGuard(open);
  useBodyScrollLock(open && lockScroll);
  useFocusTrap(open, panelRef);

  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        onClose();
      }
    };
    document.addEventListener("keydown", handleKey, true);
    return () => document.removeEventListener("keydown", handleKey, true);
  }, [open, onClose]);

  if (!mounted || typeof document === "undefined") return null;

  return createPortal(
    <div
      className={`fixed inset-0 ${zIndexClass} flex items-end sm:items-center justify-center sm:p-4 ${
        exiting ? "pointer-events-none" : ""
      }`}
      role="dialog"
      aria-modal="true"
      data-exiting={exiting ? "true" : undefined}
    >
      <div
        ref={backdropRef}
        className={`fixed inset-0 bg-overlay transition-opacity duration-200 ${
          exiting ? "opacity-0" : "opacity-100 animate-fade-only"
        }`}
        onClick={() => {
          if (canDismissBackdrop()) onClose();
        }}
      />
      <div
        ref={panelRef}
        className={`relative w-full sm:max-w-lg max-h-[85dvh] flex flex-col rounded-t-xl sm:rounded-xl bg-surface text-fg border border-border shadow-pop overflow-hidden ${
          exiting ? "animate-slide-down-sheet" : "animate-slide-up-sheet"
        } ${className}`}
      >
        <div aria-hidden="true" className="h-[3px] w-full bg-brand-wide shrink-0" />
        <div
          onTouchStart={handleDrawerTouchStart}
          onTouchMove={handleDrawerTouchMove}
          onTouchEnd={(e) => handleDrawerTouchEnd(e, onClose)}
          onTouchCancel={handleDrawerTouchCancel}
          className="shrink-0 pt-2.5 pb-3 px-4 border-b border-border bg-surface touch-none select-none cursor-grab active:cursor-grabbing sm:cursor-default"
        >
          <div className="w-10 h-1 rounded-full bg-border-strong mx-auto mb-2.5 sm:hidden" />
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              {title && <h3 className="text-sm font-bold text-fg truncate">{title}</h3>}
              {subtitle && <p className="text-xs text-fg-muted mt-0.5 truncate">{subtitle}</p>}
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="关闭"
              className="min-h-[36px] min-w-[36px] p-2 rounded-md text-fg-subtle hover:text-fg hover:bg-surface-2 transition-[transform,background-color,color] duration-150 active:scale-95 shrink-0 inline-flex items-center justify-center"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto overscroll-contain p-4 pb-[max(1rem,var(--safe-bottom))]">
          {children}
        </div>

        {footer && (
          <div className="shrink-0 border-t border-border bg-surface-2 px-4 py-3 pb-[max(0.75rem,var(--safe-bottom))]">
            {footer}
          </div>
        )}
      </div>
    </div>,
    document.body
  );
}
