"use client";

import React, { useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import { useBodyScrollLock } from "@/hooks/useBodyScrollLock";
import { useFocusTrap } from "@/hooks/useFocusTrap";
import { useMountTransition } from "@/components/motion/useMountTransition";

export interface ModalProps {
  open: boolean;
  onClose: () => void;
  title?: React.ReactNode;
  subtitle?: React.ReactNode;
  maxWidthClass?: string;
  disableClose?: boolean;
  children: React.ReactNode;
  footer?: React.ReactNode;
}

export function Modal({
  open,
  onClose,
  title,
  subtitle,
  maxWidthClass = "max-w-md",
  disableClose = false,
  children,
  footer,
}: ModalProps) {
  const panelRef = useRef<HTMLDivElement | null>(null);
  const { mounted, exiting } = useMountTransition(open, 200);
  useBodyScrollLock(open);
  useFocusTrap(open, panelRef);

  useEffect(() => {
    if (!open || disableClose) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        onClose();
      }
    };
    document.addEventListener("keydown", handleKey, true);
    return () => document.removeEventListener("keydown", handleKey, true);
  }, [open, disableClose, onClose]);

  if (!mounted || typeof document === "undefined") return null;

  return createPortal(
    <div
      className={`fixed inset-0 z-modal flex items-center justify-center p-4 ${
        exiting ? "pointer-events-none" : ""
      }`}
      role="dialog"
      aria-modal="true"
      data-exiting={exiting ? "true" : undefined}
    >
      <div
        className={`fixed inset-0 z-backdrop bg-overlay transition-opacity duration-200 ${
          exiting ? "opacity-0" : "opacity-100 animate-fade-only"
        }`}
        onClick={() => {
          if (!disableClose) onClose();
        }}
      />
      <div
        ref={panelRef}
        className={`relative z-modal w-full ${maxWidthClass} max-h-[90dvh] flex flex-col rounded-xl bg-surface text-fg border border-border shadow-pop overflow-hidden ${
          exiting ? "animate-modal-out" : "animate-modal-in"
        }`}
      >
        <div aria-hidden="true" className="h-[3px] w-full bg-brand-wide shrink-0" />
        {(title || !disableClose) && (
          <div className="flex items-start justify-between gap-3 px-5 py-4 border-b border-border shrink-0">
            <div className="min-w-0">
              {title && <h3 className="text-sm sm:text-base font-bold text-fg">{title}</h3>}
              {subtitle && <p className="text-xs text-fg-muted mt-0.5">{subtitle}</p>}
            </div>
            {!disableClose && (
              <button
                type="button"
                onClick={onClose}
                aria-label="关闭"
                className="min-h-[36px] min-w-[36px] p-2 rounded-md text-fg-subtle hover:text-fg hover:bg-surface-2 transition-[transform,background-color,color] duration-150 active:scale-95 inline-flex items-center justify-center shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        )}
        <div className="p-5 flex-1 min-h-0 overflow-y-auto overscroll-contain">{children}</div>
        {footer && (
          <div className="px-5 py-3.5 border-t border-border bg-surface-2 flex items-center justify-end gap-2 shrink-0">
            {footer}
          </div>
        )}
      </div>
    </div>,
    document.body
  );
}
