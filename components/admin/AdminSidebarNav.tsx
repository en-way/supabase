"use client";

import type React from "react";
import {
  Bell,
  CheckSquare,
  FileText,
  KeyRound,
  Settings,
  Upload,
  Users,
} from "lucide-react";
import type { AdminTab } from "./types";

interface AdminSidebarNavProps {
  activeTab: AdminTab;
  isSuperAdmin: boolean;
  examsCount: number;
  pendingApprovalsCount: number;
  pendingEditCount: number;
  pendingPasswordCount: number;
  publishedNotificationsCount: number;
  totalUsersCount: number;
  onSelectTab: (tab: AdminTab) => void;
}

interface NavItemDef {
  id: AdminTab;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  count?: number;
  badgeTone?: "danger" | "warning" | "neutral" | "primary";
}

interface NavGroupDef {
  title: string;
  items: NavItemDef[];
}

export function AdminSidebarNav({
  activeTab,
  isSuperAdmin,
  examsCount,
  pendingApprovalsCount,
  pendingEditCount,
  pendingPasswordCount,
  publishedNotificationsCount,
  totalUsersCount,
  onSelectTab,
}: AdminSidebarNavProps) {
  const groups: NavGroupDef[] = isSuperAdmin
    ? [
        {
          title: "题库管理",
          items: [
            { id: "exams", label: "真题试卷库", icon: FileText, count: examsCount, badgeTone: "neutral" },
            { id: "import", label: "结构化导入", icon: Upload },
          ],
        },
        {
          title: "审核中心",
          items: [
            {
              id: "approvals",
              label: "考务审批",
              icon: CheckSquare,
              count: pendingApprovalsCount > 0 ? pendingApprovalsCount : undefined,
              badgeTone: "danger",
            },
            {
              id: "pwdApprovals",
              label: "忘记密码审批",
              icon: KeyRound,
              count: pendingPasswordCount > 0 ? pendingPasswordCount : undefined,
              badgeTone: "warning",
            },
          ],
        },
        {
          title: "消息发布",
          items: [
            {
              id: "notifications",
              label: "通知与公告",
              icon: Bell,
              count: publishedNotificationsCount > 0 ? publishedNotificationsCount : undefined,
              badgeTone: "primary",
            },
          ],
        },
        {
          title: "人员与系统",
          items: [
            {
              id: "users",
              label: "学员与考务",
              icon: Users,
              count: totalUsersCount > 0 ? totalUsersCount : undefined,
              badgeTone: "neutral",
            },
            { id: "settings", label: "配额与系统健康", icon: Settings },
          ],
        },
      ]
    : [
        {
          title: "题库维护",
          items: [
            { id: "exams", label: "真题试卷库", icon: FileText, count: examsCount, badgeTone: "neutral" },
            {
              id: "approvals",
              label: "我的修改提案",
              icon: CheckSquare,
              count: pendingEditCount > 0 ? pendingEditCount : undefined,
              badgeTone: "warning",
            },
            { id: "import", label: "结构化导入", icon: Upload },
          ],
        },
      ];

  const flatItems = groups.flatMap((g) => g.items);

  const renderBadge = (
    count: number | undefined,
    tone: NavItemDef["badgeTone"],
    active: boolean
  ) => {
    if (count === undefined) return null;
    const toneClass = active
      ? "bg-surface/25 text-primary-fg"
      : tone === "danger"
        ? "bg-danger text-primary-fg"
        : tone === "warning"
          ? "bg-warning text-primary-fg"
          : tone === "primary"
            ? "bg-primary-soft text-primary-soft-fg"
            : "bg-surface-2 text-fg-muted border border-border";
    return (
      <span className={`px-1.5 py-0.5 rounded-full text-[10px] font-mono font-bold leading-none ${toneClass}`}>
        {count}
      </span>
    );
  };

  return (
    <>
      {/* Mobile / Tablet Horizontal Pill Navigation */}
      <nav
        aria-label="控制台模块切换"
        className="lg:hidden flex items-center gap-1.5 p-1.5 bg-surface border border-border rounded-2xl overflow-x-auto no-scrollbar shadow-1"
      >
        {flatItems.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectTab(item.id)}
              className={`px-3 py-2 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 flex items-center gap-1.5 transition-[background-color,color] duration-150 ${
                active
                  ? "bg-brand text-primary-fg font-bold shadow-brand"
                  : "text-fg-muted hover:text-fg hover:bg-surface-2"
              }`}
            >
              <Icon className="w-3.5 h-3.5 shrink-0" />
              <span>{item.label}</span>
              {renderBadge(item.count, item.badgeTone, active)}
            </button>
          );
        })}
      </nav>

      {/* Desktop Left Grouped Sidebar Navigation */}
      <aside
        aria-label="控制台左侧导航"
        className="hidden lg:block w-56 shrink-0"
      >
        <div className="sticky top-[calc(var(--nav-h)+1.25rem)] bg-surface rounded-2xl border border-border p-3.5 shadow-1 space-y-4">
          {groups.map((group) => (
            <div key={group.title} className="space-y-1">
              <div className="px-2.5 py-1 text-[10px] font-bold text-fg-subtle uppercase tracking-wider">
                {group.title}
              </div>
              {group.items.map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onSelectTab(item.id)}
                    className={`w-full px-2.5 py-2 rounded-xl text-xs font-semibold flex items-center justify-between gap-2 transition-[background-color,color] duration-150 ${
                      active
                        ? "bg-brand text-primary-fg font-bold shadow-brand"
                        : "text-fg-muted hover:text-fg hover:bg-surface-2"
                    }`}
                  >
                    <span className="flex items-center gap-2 min-w-0">
                      <Icon className="w-4 h-4 shrink-0" />
                      <span className="truncate">{item.label}</span>
                    </span>
                    {renderBadge(item.count, item.badgeTone, active)}
                  </button>
                );
              })}
            </div>
          ))}
        </div>
      </aside>
    </>
  );
}
