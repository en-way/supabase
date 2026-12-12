"use client";

import { Bell, CheckSquare, KeyRound, Users } from "lucide-react";
import type { AdminTab } from "./types";

interface AdminOverviewStripProps {
  pendingApprovalsCount: number;
  pendingPasswordCount: number;
  publishedNotificationsCount: number;
  hasPinnedAnnouncement: boolean;
  totalStudentsCount: number;
  maxStudentsLimit: number;
  onSelectTab: (tab: AdminTab) => void;
}

export function AdminOverviewStrip({
  pendingApprovalsCount,
  pendingPasswordCount,
  publishedNotificationsCount,
  hasPinnedAnnouncement,
  totalStudentsCount,
  maxStudentsLimit,
  onSelectTab,
}: AdminOverviewStripProps) {
  const quotaText =
    maxStudentsLimit > 0
      ? `${totalStudentsCount} / ${maxStudentsLimit}`
      : `${totalStudentsCount} / ∞`;

  return (
    <div className="grid grid-cols-2 xl:grid-cols-4 gap-3">
      <button
        type="button"
        onClick={() => onSelectTab("approvals")}
        className="p-3.5 rounded-2xl bg-surface border border-border hover:border-border-strong shadow-1 text-left transition-[border-color,transform] duration-150 active:scale-[0.98]"
      >
        <div className="flex items-center justify-between text-[11px] text-fg-subtle font-semibold">
          <span>待审考务提案</span>
          <CheckSquare className="w-3.5 h-3.5 text-danger" />
        </div>
        <div className="mt-1.5 flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5">
          <span
            className={`text-lg sm:text-xl font-extrabold font-mono tabular-nums ${
              pendingApprovalsCount > 0 ? "text-danger" : "text-fg"
            }`}
          >
            {pendingApprovalsCount}
          </span>
          <span className="text-[11px] text-fg-subtle">项待处理</span>
        </div>
      </button>

      <button
        type="button"
        onClick={() => onSelectTab("pwdApprovals")}
        className="p-3.5 rounded-2xl bg-surface border border-border hover:border-border-strong shadow-1 text-left transition-[border-color,transform] duration-150 active:scale-[0.98]"
      >
        <div className="flex items-center justify-between text-[11px] text-fg-subtle font-semibold">
          <span>密码重置审批</span>
          <KeyRound className="w-3.5 h-3.5 text-warning" />
        </div>
        <div className="mt-1.5 flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5">
          <span
            className={`text-lg sm:text-xl font-extrabold font-mono tabular-nums ${
              pendingPasswordCount > 0 ? "text-warning" : "text-fg"
            }`}
          >
            {pendingPasswordCount}
          </span>
          <span className="text-[11px] text-fg-subtle">条待审批</span>
        </div>
      </button>

      <button
        type="button"
        onClick={() => onSelectTab("notifications")}
        className="p-3.5 rounded-2xl bg-surface border border-border hover:border-border-strong shadow-1 text-left transition-[border-color,transform] duration-150 active:scale-[0.98]"
      >
        <div className="flex items-center justify-between text-[11px] text-fg-subtle font-semibold">
          <span>通知与公告</span>
          <Bell className="w-3.5 h-3.5 text-primary" />
        </div>
        <div className="mt-1.5 flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5">
          <span className="text-lg sm:text-xl font-extrabold font-mono tabular-nums text-fg">
            {publishedNotificationsCount}
          </span>
          <span className="text-[11px] text-fg-subtle">
            条站内 · {hasPinnedAnnouncement ? "置顶已开" : "无置顶"}
          </span>
        </div>
      </button>

      <button
        type="button"
        onClick={() => onSelectTab("settings")}
        className="p-3.5 rounded-2xl bg-surface border border-border hover:border-border-strong shadow-1 text-left transition-[border-color,transform] duration-150 active:scale-[0.98]"
      >
        <div className="flex items-center justify-between text-[11px] text-fg-subtle font-semibold">
          <span>学员配额</span>
          <Users className="w-3.5 h-3.5 text-success" />
        </div>
        <div className="mt-1.5 flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5">
          <span className="text-lg sm:text-xl font-extrabold font-mono tabular-nums text-fg">
            {quotaText}
          </span>
          <span className="text-[11px] text-fg-subtle">人</span>
        </div>
      </button>
    </div>
  );
}
