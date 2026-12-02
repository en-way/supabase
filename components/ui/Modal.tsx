"use client";

import React, { useEffect } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import { useBodyScrollLock } from "@/hooks/useBodyScrollLock";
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
  const { mounted, exiting } = useMountTransition(open, 200);
  useBodyScrollLock(mounted);

  useEffect(() => {
    if (!open || disableClose) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [open, disableClose, onClose]);

  if (!mounted || typeof document === "undefined") return null;

  return createPortal(
    <div
      className={`fixed inset-0 z-modal flex items-center justify-center p-4 ${
        exiting ? "pointer-events-none" : ""
      }`}
      role="dialog"
      aria-modal="true"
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
        className={`relative z-modal w-full ${maxWidthClass} rounded-xl bg-surface text-fg border border-border shadow-pop overflow-hidden ${
          exiting ? "animate-modal-out" : "animate-modal-in"
        }`}
      >
        <div aria-hidden="true" className="h-[3px] w-full bg-brand-wide" />
        {(title || !disableClose) && (
          <div className="flex items-start justify-between gap-3 px-5 py-4 border-b border-border">
            <div className="min-w-0">
              {title && <h3 className="text-sm sm:text-base font-bold text-fg">{title}</h3>}
              {subtitle && <p className="text-xs text-fg-muted mt-0.5">{subtitle}</p>}
            </div>
            {!disableClose && (
              <button
                type="button"
                onClick={onClose}
                aria-label="关闭"
                className="p-1.5 rounded-md text-fg-subtle hover:text-fg hover:bg-surface-2 transition-[transform,background-color,color] duration-150 active:scale-90"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        )}
        <div className="p-5">{children}</div>
        {footer && (
          <div className="px-5 py-3.5 border-t border-border bg-surface-2 flex items-center justify-end gap-2">
            {footer}
          </div>
        )}
      </div>
    </div>,
    document.body
  );
}
