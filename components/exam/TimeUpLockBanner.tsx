"use client";

import { Clock, Lock } from "lucide-react";
import { Spinner } from "@/components/ui/Feedback";

interface TimeUpLockBannerProps {
  visible: boolean;
}

export function TimeUpLockBanner({ visible }: TimeUpLockBannerProps) {
  if (!visible) return null;

  return (
    <div
      role="status"
      aria-live="assertive"
      className="bg-danger-soft border border-danger/40 text-fg rounded-2xl p-4 flex items-center justify-between gap-4 shadow-1 no-print animate-in fade-in duration-150"
    >
      <div className="flex items-center gap-3 min-w-0">
        <div className="w-9 h-9 rounded-xl bg-surface border border-danger/35 text-danger flex items-center justify-center shrink-0">
          <Lock className="w-4 h-4" />
        </div>
        <div className="min-w-0">
          <p className="text-sm font-bold text-danger flex items-center gap-1.5">
            <Clock className="w-4 h-4 shrink-0" />
            <span>考试时间已到，答卷已锁定</span>
          </p>
          <p className="text-xs text-fg-muted mt-0.5">
            正在自动交卷并保存成绩，请勿关闭页面。
          </p>
        </div>
      </div>
      <Spinner className="w-5 h-5 text-danger shrink-0" />
    </div>
  );
}
