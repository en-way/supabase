"use client";

import React, { useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { useMountTransition } from "@/components/motion/useMountTransition";
import { useBodyScrollLock } from "@/hooks/useBodyScrollLock";
import { useFocusTrap } from "@/hooks/useFocusTrap";
import { Keyboard, X } from "lucide-react";

interface KeyboardShortcutsModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export default function KeyboardShortcutsModal({
  isOpen,
  onClose,
}: KeyboardShortcutsModalProps) {
  const panelRef = useRef<HTMLDivElement | null>(null);
  const { mounted, exiting } = useMountTransition(isOpen, 200);
  useBodyScrollLock(isOpen);
  useFocusTrap(isOpen, panelRef);

  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        onClose();
      }
    };

    document.addEventListener("keydown", handleKeyDown, true);
    return () => document.removeEventListener("keydown", handleKeyDown, true);
  }, [isOpen, onClose]);

  if (!mounted || typeof document === "undefined") return null;

  const shortcutGroups = [
    {
      title: "选项与作答",
      items: [
        { keys: ["A", "B", "C", "D"], desc: "直接选择对应选项（新题型支持 E/F/G）" },
      ],
    },
    {
      title: "翻题与文章滚动",
      items: [
        { keys: ["←", "J"], desc: "上一题（自动切换篇章并置顶）" },
        { keys: ["→", "K"], desc: "下一题" },
        { keys: ["↑", "↓"], desc: "平滑向上 / 向下滚动左侧阅读篇章" },
      ],
    },
    {
      title: "考场研习工具",
      items: [
        { keys: ["M", "Tab"], desc: "打开 / 关闭全卷答题卡" },
        { keys: ["F"], desc: "收藏 / 取消收藏当前试题" },
        { keys: ["Z"], desc: "开启 / 退出沉浸专注全屏模式 (Zen Mode)" },
      ],
    },
    {
      title: "全局辅助",
      items: [
        { keys: ["?", "H"], desc: "打开本快捷键速查卡" },
        { keys: ["Esc"], desc: "逐层关闭当前浮层、抽屉或退出专注模式" },
      ],
    },
  ];

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label="PC 端键盘快捷键速查"
      data-exiting={exiting ? "true" : undefined}
      className={`fixed inset-0 z-modal flex items-center justify-center p-4 overflow-y-auto overscroll-contain ${
        exiting ? "pointer-events-none" : ""
      }`}
    >
      <div
        className={`fixed inset-0 bg-overlay transition-opacity duration-200 ${
          exiting ? "opacity-0" : "opacity-100 animate-fade-only"
        }`}
        onClick={onClose}
      />
      <div
        ref={panelRef}
        className={`relative z-modal bg-surface rounded-3xl border border-border p-6 shadow-pop w-full max-w-lg max-h-[85dvh] flex flex-col overflow-hidden ${
          exiting ? "animate-modal-out" : "animate-modal-in"
        }`}
      >
        <div className="flex items-center justify-between pb-4 border-b border-border">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-primary-soft text-primary border border-primary/25">
              <Keyboard className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-base text-fg">PC 端键盘快捷键速查</h3>
              <p className="text-xs text-fg-subtle">
                双手不离键盘，极速作答与全真研习
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="关闭快捷键速查"
            className="min-h-[36px] min-w-[36px] p-2 rounded-full bg-surface-2 text-fg-muted hover:text-fg transition-colors inline-flex items-center justify-center shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="py-4 space-y-4 max-h-[60dvh] overflow-y-auto overscroll-contain pr-1">
          {shortcutGroups.map((group, gIdx) => (
            <div key={gIdx} className="space-y-2">
              <h4 className="text-[11px] font-bold text-fg-subtle uppercase tracking-wider">
                {group.title}
              </h4>
              <div className="space-y-1.5 bg-surface-2/80 p-3 rounded-2xl border border-border">
                {group.items.map((item, idx) => (
                  <div
                    key={idx}
                    className="flex items-center justify-between py-1 text-xs"
                  >
                    <span className="text-fg font-medium">{item.desc}</span>
                    <div className="flex items-center gap-1 font-mono shrink-0">
                      {item.keys.map((k, kIdx) => (
                        <kbd
                          key={kIdx}
                          className="px-2 py-0.5 rounded-lg bg-surface border border-border text-fg text-xs font-bold shadow-1"
                        >
                          {k}
                        </kbd>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>

        <div className="pt-3 border-t border-border flex items-center justify-between text-xs text-fg-subtle">
          <span>提示：输入框聚焦或弹窗打开时快捷键自动暂停</span>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 rounded-xl bg-brand text-primary-fg font-bold shadow-brand hover:opacity-95 transition-opacity"
          >
            我知道了 (Esc)
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}
