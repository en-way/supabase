"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import dynamic from "next/dynamic";
import { clearLocalData } from "@/lib/storage";
import { clearPendingSubmissionTasks } from "@/lib/submissionQueue";
import { THEME_MODE_EVENT_NAME } from "@/lib/themeColor";
import {
  DEFAULT_READER_FONT_SIZE,
  DEFAULT_READER_LINE_HEIGHT,
  useReaderPrefs,
  type ReaderLineHeight,
} from "@/hooks/useReaderPrefs";
import { ThemeColorPicker } from "@/components/motion/ThemeColorPicker";
import { toggleThemeWithTransition } from "@/components/motion/ThemeToggle";
import {
  WipeLocalDataModal,
  type ProfileWipeScope,
} from "@/components/profile/WipeLocalDataModal";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import {
  ArrowLeft,
  CheckCircle2,
  ChevronRight,
  Database,
  Keyboard,
  LogOut,
  Minus,
  Moon,
  Palette,
  Plus,
  RotateCcw,
  Settings,
  ShieldCheck,
  Sun,
  Trash2,
  Type,
} from "lucide-react";

const KeyboardShortcutsModal = dynamic(
  () => import("@/components/KeyboardShortcutsModal"),
  { ssr: false }
);

const FONT_PRESETS: Array<{ label: string; size: number }> = [
  { label: "紧凑", size: 15 },
  { label: "标准", size: 16 },
  { label: "舒适", size: 18 },
  { label: "大号", size: 20 },
];

const LINE_HEIGHT_OPTIONS: Array<{ label: string; value: ReaderLineHeight }> = [
  { label: "紧凑 1.65", value: 1.65 },
  { label: "舒适 1.80", value: 1.8 },
  { label: "宽松 2.00", value: 2.0 },
];

export default function SettingsPage() {
  const [isDark, setIsDark] = useState(false);
  const {
    fontSize,
    lineHeight,
    updateFontSize,
    setLineHeight,
    resetReaderPrefs,
  } = useReaderPrefs();

  const [showShortcuts, setShowShortcuts] = useState(false);
  const [hasOpenedShortcuts, setHasOpenedShortcuts] = useState(false);
  const [showWipeModal, setShowWipeModal] = useState(false);
  const [wipeScope, setWipeScope] = useState<ProfileWipeScope>("all");
  const [statusBanner, setStatusBanner] = useState<string | null>(null);
  const bannerTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const syncDark = () => {
      setIsDark(document.documentElement.classList.contains("dark"));
    };
    syncDark();
    const handleStorage = (e: StorageEvent) => {
      if (e.key === null || e.key === "enway_theme") {
        try {
          const saved = e.key === "enway_theme" ? e.newValue : localStorage.getItem("enway_theme");
          if (saved === "dark" || saved === "light") {
            document.documentElement.classList.toggle("dark", saved === "dark");
          }
        } catch {}
        syncDark();
      }
    };
    window.addEventListener(THEME_MODE_EVENT_NAME, syncDark);
    window.addEventListener("storage", handleStorage);
    return () => {
      window.removeEventListener(THEME_MODE_EVENT_NAME, syncDark);
      window.removeEventListener("storage", handleStorage);
      if (bannerTimerRef.current !== null) {
        clearTimeout(bannerTimerRef.current);
      }
    };
  }, []);

  const showNotice = (text: string) => {
    setStatusBanner(text);
    if (bannerTimerRef.current !== null) {
      clearTimeout(bannerTimerRef.current);
    }
    bannerTimerRef.current = setTimeout(() => {
      bannerTimerRef.current = null;
      setStatusBanner(null);
    }, 3500);
  };

  const applyThemeMode = (
    targetDark: boolean,
    e?: React.MouseEvent<HTMLElement>
  ) => {
    if (targetDark === isDark) return;
    toggleThemeWithTransition(
      targetDark,
      (dark) => {
        setIsDark(dark);
        if (dark) {
          document.documentElement.classList.add("dark");
          try {
            localStorage.setItem("enway_theme", "dark");
          } catch {}
        } else {
          document.documentElement.classList.remove("dark");
          try {
            localStorage.setItem("enway_theme", "light");
          } catch {}
        }
        try {
          window.dispatchEvent(new CustomEvent(THEME_MODE_EVENT_NAME));
        } catch {}
      },
      e
    );
  };

  const handleConfirmClear = () => {
    if (wipeScope === "all") {
      clearPendingSubmissionTasks();
    }
    clearLocalData(wipeScope, { localOnly: true });
    setShowWipeModal(false);
    showNotice("所选本机数据已清除（不影响云端存档）");
  };

  const handleOpenLogoutModal = () => {
    try {
      window.dispatchEvent(new CustomEvent("enway_open_logout_modal"));
    } catch {}
  };

  const isReaderDefault =
    fontSize === DEFAULT_READER_FONT_SIZE &&
    lineHeight === DEFAULT_READER_LINE_HEIGHT;

  return (
    <div className="max-w-4xl mx-auto space-y-6 animate-in fade-in duration-150">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-brand text-primary-fg shadow-brand flex items-center justify-center shrink-0">
            <Settings className="w-5 h-5" />
          </div>
          <h1 className="text-xl font-extrabold tracking-tight text-fg">设置</h1>
        </div>

        <Link
          href="/profile"
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-surface border border-border hover:border-border-strong text-xs font-semibold text-fg transition-colors self-start sm:self-auto"
        >
          <ArrowLeft className="w-3.5 h-3.5 text-fg-muted" />
          <span>返回个人中心</span>
        </Link>
      </div>

      {statusBanner && (
        <div
          role="status"
          className="p-3.5 rounded-2xl bg-success-soft border border-success/30 text-success text-xs font-semibold flex items-center gap-2 animate-in fade-in duration-150"
        >
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{statusBanner}</span>
        </div>
      )}

      {/* Card 1: Appearance & Theme */}
      <Card accent="brand" className="p-4 sm:p-7 space-y-5">
        <div className="flex items-center gap-3 pb-4 border-b border-border">
          <div className="w-10 h-10 rounded-xl bg-primary-soft border border-primary/25 text-primary-soft-fg flex items-center justify-center shrink-0">
            <Palette className="w-5 h-5" />
          </div>
          <h2 className="text-base font-bold text-fg">外观与主题配色</h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <button
            type="button"
            onClick={(e) => applyThemeMode(false, e)}
            aria-pressed={!isDark}
            className={`p-3.5 sm:p-4 rounded-xl border text-left flex items-center justify-between gap-3 transition-[background-color,border-color] duration-150 ${
              !isDark
                ? "bg-primary-soft/50 border-primary shadow-1"
                : "bg-surface-2/60 border-border hover:border-border-strong"
            }`}
          >
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-lg bg-surface border border-border text-warning flex items-center justify-center shrink-0">
                <Sun className="w-4 h-4" />
              </div>
              <div>
                <div className="text-xs font-bold text-fg">浅色模式</div>
                <div className="text-[11px] text-fg-muted mt-0.5">适合日间阅读</div>
              </div>
            </div>
            {!isDark && <Badge tone="success">当前</Badge>}
          </button>

          <button
            type="button"
            onClick={(e) => applyThemeMode(true, e)}
            aria-pressed={isDark}
            className={`p-3.5 sm:p-4 rounded-xl border text-left flex items-center justify-between gap-3 transition-[background-color,border-color] duration-150 ${
              isDark
                ? "bg-primary-soft/50 border-primary shadow-1"
                : "bg-surface-2/60 border-border hover:border-border-strong"
            }`}
          >
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-lg bg-surface border border-border text-primary flex items-center justify-center shrink-0">
                <Moon className="w-4 h-4" />
              </div>
              <div>
                <div className="text-xs font-bold text-fg">深色模式</div>
                <div className="text-[11px] text-fg-muted mt-0.5">适合夜间阅读</div>
              </div>
            </div>
            {isDark && <Badge tone="success">当前</Badge>}
          </button>
        </div>

        <div className="pt-2 space-y-2.5">
          <div className="text-xs font-bold text-fg">主题配色</div>
          <ThemeColorPicker />
        </div>
      </Card>

      {/* Card 2: Reading Typography Preferences */}
      <Card className="p-4 sm:p-7 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-border">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-surface-2 border border-border text-primary flex items-center justify-center shrink-0">
              <Type className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-fg">阅读排版</h2>
              <p className="text-xs text-fg-subtle mt-0.5">应用于精读与模考阅读区</p>
            </div>
          </div>

          <Button
            type="button"
            variant="secondary"
            size="sm"
            disabled={isReaderDefault}
            onClick={() => {
              resetReaderPrefs();
              showNotice("已恢复默认阅读排版");
            }}
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>恢复默认</span>
          </Button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* Font Size Control */}
          <div className="p-3.5 sm:p-4 rounded-xl bg-surface-2/70 border border-border space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-fg">正文字号</span>
              <span className="text-xs font-mono font-bold text-primary tabular-nums">
                {fontSize} px
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {FONT_PRESETS.map((preset) => (
                <button
                  key={preset.size}
                  type="button"
                  aria-pressed={fontSize === preset.size}
                  onClick={() => updateFontSize(preset.size)}
                  className={`py-2 rounded-lg text-xs font-semibold border whitespace-nowrap transition-[background-color,color,border-color] duration-150 ${
                    fontSize === preset.size
                      ? "bg-primary text-primary-fg border-primary shadow-1"
                      : "bg-surface text-fg-muted border-border hover:text-fg"
                  }`}
                >
                  {preset.label} ({preset.size})
                </button>
              ))}
            </div>

            <div className="flex items-center justify-between gap-2 pt-1">
              <Button
                type="button"
                variant="secondary"
                size="sm"
                disabled={fontSize <= 13}
                onClick={() => updateFontSize((prev) => prev - 1)}
                aria-label="减小字号"
              >
                <Minus className="w-3.5 h-3.5" />
                <span>A-</span>
              </Button>
              <span className="text-[11px] text-fg-subtle font-mono whitespace-nowrap">
                13–22 px
              </span>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                disabled={fontSize >= 22}
                onClick={() => updateFontSize((prev) => prev + 1)}
                aria-label="增大字号"
              >
                <span>A+</span>
                <Plus className="w-3.5 h-3.5" />
              </Button>
            </div>
          </div>

          {/* Line Height Control */}
          <div className="p-3.5 sm:p-4 rounded-xl bg-surface-2/70 border border-border space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-fg">段落行距</span>
              <span className="text-xs font-mono font-bold text-primary tabular-nums">
                {lineHeight.toFixed(2)}×
              </span>
            </div>

            <div className="grid grid-cols-3 gap-2">
              {LINE_HEIGHT_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  aria-pressed={lineHeight === opt.value}
                  onClick={() => setLineHeight(opt.value)}
                  className={`py-2 rounded-lg text-xs font-semibold border whitespace-nowrap transition-[background-color,color,border-color] duration-150 ${
                    lineHeight === opt.value
                      ? "bg-primary text-primary-fg border-primary shadow-1"
                      : "bg-surface text-fg-muted border-border hover:text-fg"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Real-time Reading Preview */}
        <div className="p-4 rounded-xl bg-surface border border-border space-y-2">
          <div className="flex items-center justify-between text-[11px] text-fg-subtle">
            <span className="font-semibold">排版预览</span>
            <span className="font-mono tabular-nums">
              {fontSize}px / 行高 {lineHeight}
            </span>
          </div>
          <p
            className="text-fg reading-prose select-text"
            style={{ fontSize: `${fontSize}px`, lineHeight: String(lineHeight) }}
          >
            In an era defined by rapid technological change, the ability to read
            critically and distinguish substantiated arguments from mere rhetoric
            remains the cornerstone of academic mastery.
          </p>
        </div>
      </Card>

      {/* Card 3: Shortcuts & Quick Navigation */}
      <Card className="p-4 sm:p-7 space-y-3">
        <h2 className="text-sm font-bold text-fg pb-2 border-b border-border">
          常用入口
        </h2>

        <div className="divide-y divide-border/70">
          <button
            type="button"
            onClick={() => {
              setHasOpenedShortcuts(true);
              setShowShortcuts(true);
            }}
            className="w-full py-3 flex items-center justify-between gap-3 text-left hover:bg-surface-2/60 px-2 -mx-2 rounded-xl transition-colors"
          >
            <div className="flex items-center gap-3">
              <Keyboard className="w-4 h-4 text-primary shrink-0" />
              <div>
                <div className="text-xs font-bold text-fg">键盘快捷键</div>
                <div className="text-[11px] text-fg-subtle mt-0.5">查看全部快捷键</div>
              </div>
            </div>
            <ChevronRight className="w-4 h-4 text-fg-subtle shrink-0" />
          </button>

          <Link
            href="/profile#security"
            className="w-full py-3 flex items-center justify-between gap-3 hover:bg-surface-2/60 px-2 -mx-2 rounded-xl transition-colors"
          >
            <div className="flex items-center gap-3">
              <ShieldCheck className="w-4 h-4 text-primary shrink-0" />
              <div>
                <div className="text-xs font-bold text-fg">账号与安全</div>
                <div className="text-[11px] text-fg-subtle mt-0.5">修改密码与管理登录设备</div>
              </div>
            </div>
            <ChevronRight className="w-4 h-4 text-fg-subtle shrink-0" />
          </Link>

          <Link
            href="/profile#archive"
            className="w-full py-3 flex items-center justify-between gap-3 hover:bg-surface-2/60 px-2 -mx-2 rounded-xl transition-colors"
          >
            <div className="flex items-center gap-3">
              <Database className="w-4 h-4 text-primary shrink-0" />
              <div>
                <div className="text-xs font-bold text-fg">云端同步</div>
                <div className="text-[11px] text-fg-subtle mt-0.5">备份与多设备同步</div>
              </div>
            </div>
            <ChevronRight className="w-4 h-4 text-fg-subtle shrink-0" />
          </Link>
        </div>
      </Card>

      {/* Card 4: Local Cache & Sign-out */}
      <Card className="p-4 sm:p-7 space-y-4 border-danger/25">
        <div className="pb-3 border-b border-border">
          <h2 className="text-sm font-bold text-danger">数据与退出</h2>
          <p className="text-[11px] text-fg-subtle mt-0.5">
            清除本机数据不影响云端存档；使用公共设备后请退出登录
          </p>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="text-xs font-bold text-fg">清除本机数据</div>
            <div className="text-[11px] text-fg-subtle mt-0.5">按模块清理本机学习记录</div>
          </div>
          <Button
            type="button"
            variant="danger"
            size="sm"
            onClick={() => setShowWipeModal(true)}
            className="w-full sm:w-auto shrink-0"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>清除本地数据</span>
          </Button>
        </div>

        <div className="pt-3 border-t border-border flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="text-xs font-bold text-fg">退出登录</div>
            <div className="text-[11px] text-fg-subtle mt-0.5">
              退出前可先同步云端并清除本机缓存
            </div>
          </div>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={handleOpenLogoutModal}
            className="w-full sm:w-auto shrink-0 text-danger hover:border-danger/40"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>退出登录</span>
          </Button>
        </div>
      </Card>

      {hasOpenedShortcuts && (
        <KeyboardShortcutsModal
          isOpen={showShortcuts}
          onClose={() => setShowShortcuts(false)}
        />
      )}

      <WipeLocalDataModal
        open={showWipeModal}
        onClose={() => setShowWipeModal(false)}
        wipeScope={wipeScope}
        onChangeWipeScope={setWipeScope}
        onConfirmClear={handleConfirmClear}
      />
    </div>
  );
}
