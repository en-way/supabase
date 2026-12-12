"use client";

import Link from "next/link";
import type { SiteNotificationItem, SystemAnnouncementRow } from "@/types/user";
import { getSafeAnnouncementHref } from "@/lib/safeUrl";
import {
  AlertCircle,
  AlertTriangle,
  Bell,
  CheckCheck,
  ChevronRight,
  Info,
  Megaphone,
  RefreshCw,
  ShieldAlert,
  X,
} from "lucide-react";

interface NotificationCenterPopoverProps {
  exiting: boolean;
  mobileTopPx?: number | null;
  activeAnnouncement: SystemAnnouncementRow | null;
  notifications: SiteNotificationItem[];
  readNotificationIds: Set<string>;
  readAllBeforeMs: number;
  hasPendingUnauthReset: boolean;
  loginSyncWarning: string | null;
  refreshing: boolean;
  unreadInboxCount: number;
  onRefresh: () => void;
  onMarkAllRead: () => void;
  onMarkItemRead: (id: string) => void;
  onClose: () => void;
}

function formatNotifTime(iso?: string | null): string {
  if (!iso) return "";
  const ts = Date.parse(iso);
  if (!Number.isFinite(ts)) return "";
  const diff = Date.now() - ts;
  if (diff >= 0 && diff < 60_000) return "刚刚";
  if (diff >= 0 && diff < 3600_000) return `${Math.floor(diff / 60_000)} 分钟前`;
  if (diff >= 0 && diff < 86_400_000) return `${Math.floor(diff / 3600_000)} 小时前`;
  return new Date(ts).toLocaleDateString();
}

export function NotificationCenterPopover({
  exiting,
  mobileTopPx = null,
  activeAnnouncement,
  notifications,
  readNotificationIds,
  readAllBeforeMs,
  hasPendingUnauthReset,
  loginSyncWarning,
  refreshing,
  unreadInboxCount,
  onRefresh,
  onMarkAllRead,
  onMarkItemRead,
  onClose,
}: NotificationCenterPopoverProps) {
  const hasPinnedAnnouncement = Boolean(
    activeAnnouncement?.announcement_enabled &&
      activeAnnouncement?.announcement_text?.trim()
  );
  const safeAnnouncementHref = getSafeAnnouncementHref(
    activeAnnouncement?.announcement_link_url
  );
  const hasAnySecurityAlert = Boolean(hasPendingUnauthReset || loginSyncWarning);
  const hasNothingAtAll =
    !hasPinnedAnnouncement && notifications.length === 0 && !hasAnySecurityAlert;

  const isItemUnread = (item: SiteNotificationItem): boolean => {
    if (readNotificationIds.has(item.id)) return false;
    const ts = Date.parse(item.created_at);
    if (Number.isFinite(ts) && readAllBeforeMs > 0 && ts <= readAllBeforeMs) {
      return false;
    }
    return true;
  };

  return (
    <div
      role="dialog"
      aria-label="通知中心"
      data-exiting={exiting ? "true" : undefined}
      style={
        mobileTopPx
          ? ({ ["--notif-mobile-top"]: `${mobileTopPx}px` } as React.CSSProperties)
          : undefined
      }
      className={`fixed inset-x-3 top-[var(--notif-mobile-top,calc(var(--nav-h)+0.5rem))] sm:absolute sm:inset-x-auto sm:right-0 sm:top-auto sm:mt-2 sm:w-[24rem] sm:max-w-[calc(100vw-1.5rem)] bg-surface border border-border rounded-xl shadow-pop text-fg z-dropdown text-left overflow-hidden flex flex-col max-h-[min(34rem,calc(100dvh-var(--notif-mobile-top,var(--nav-h))-1.5rem))] sm:max-h-[min(34rem,calc(100dvh-var(--nav-h)-2rem))] ${
        exiting
          ? "animate-out fade-out zoom-out-95 duration-150 pointer-events-none"
          : "animate-in fade-in zoom-in-95 duration-150"
      }`}
    >
      {/* Header */}
      <div className="px-4 py-3 border-b border-border bg-surface-2/70 flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg bg-primary-soft text-primary-soft-fg flex items-center justify-center shrink-0">
            <Bell className="w-3.5 h-3.5" />
          </div>
          <div>
            <h4 className="text-xs font-bold text-fg leading-none">通知中心</h4>
            <span className="text-[10px] text-fg-subtle">
              系统公告 · 站内消息 · 安全提醒
            </span>
          </div>
        </div>

        <div className="flex items-center gap-1">
          {unreadInboxCount > 0 && (
            <button
              type="button"
              onClick={onMarkAllRead}
              className="px-2 py-1 rounded-md text-[11px] font-semibold text-primary hover:bg-primary-soft/60 transition-colors flex items-center gap-1"
              title="将所有站内通知标记为已读"
            >
              <CheckCheck className="w-3.5 h-3.5" />
              <span>全读</span>
            </button>
          )}
          <button
            type="button"
            onClick={onRefresh}
            disabled={refreshing}
            aria-label="刷新通知"
            title="刷新通知"
            className="p-1.5 rounded-md text-fg-subtle hover:text-fg hover:bg-surface-2 transition-colors disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? "animate-spin" : ""}`} />
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="关闭通知中心"
            className="p-1.5 rounded-md text-fg-subtle hover:text-fg hover:bg-surface-2 transition-colors"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Scrollable Body */}
      <div className="p-3.5 space-y-3.5 overflow-y-auto flex-1">
        {/* Section A: Account Security & Sync Alerts */}
        {hasAnySecurityAlert && (
          <div className="space-y-2">
            <div className="text-[10px] font-bold text-fg-subtle uppercase tracking-wider px-0.5">
              账号安全与同步提醒
            </div>

            {hasPendingUnauthReset && (
              <Link
                href="/profile#security"
                onClick={onClose}
                className="block p-3 rounded-xl bg-danger-soft border border-danger/35 text-danger hover:opacity-95 transition-opacity space-y-1"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold flex items-center gap-1.5">
                    <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
                    <span>检测到未登录忘记密码申请</span>
                  </span>
                  <ChevronRight className="w-3.5 h-3.5 shrink-0" />
                </div>
                <p className="text-[11px] opacity-90 leading-relaxed">
                  若非本人发起，请立即点击前往「账号安全」撤回并修改密码。
                </p>
              </Link>
            )}

            {loginSyncWarning && (
              <Link
                href="/profile#archive"
                onClick={onClose}
                className="block p-3 rounded-xl bg-warning-soft border border-warning/35 text-fg hover:opacity-95 transition-opacity space-y-1"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-warning flex items-center gap-1.5">
                    <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                    <span>云端档案待同步提醒</span>
                  </span>
                  <ChevronRight className="w-3.5 h-3.5 text-fg-subtle shrink-0" />
                </div>
                <p className="text-[11px] text-fg-muted leading-relaxed">
                  {loginSyncWarning}
                </p>
              </Link>
            )}
          </div>
        )}

        {/* Section B: Sitewide Pinned Announcement */}
        {hasPinnedAnnouncement && activeAnnouncement && (
          <div className="space-y-2">
            <div className="text-[10px] font-bold text-fg-subtle uppercase tracking-wider px-0.5 flex items-center gap-1">
              <Megaphone className="w-3 h-3 text-primary" />
              <span>全站置顶公告</span>
            </div>

            <div className="p-3 rounded-xl bg-primary-soft/45 border border-primary/25 space-y-2.5">
              <div className="text-xs font-medium text-fg leading-relaxed whitespace-pre-wrap select-text">
                {activeAnnouncement.announcement_text}
              </div>

              <div className="flex items-center justify-between gap-2 pt-1 border-t border-primary/15">
                <button
                  type="button"
                  onClick={() => {
                    window.dispatchEvent(new CustomEvent("enway_reopen_announcement"));
                    onClose();
                  }}
                  className="text-[11px] text-fg-muted hover:text-primary font-semibold hover:underline"
                >
                  顶部重展横幅
                </button>

                {activeAnnouncement.announcement_link_text && safeAnnouncementHref && (
                  /^https?:\/\//i.test(safeAnnouncementHref) ? (
                    <a
                      href={safeAnnouncementHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-2.5 py-1 bg-primary hover:bg-primary-hover text-primary-fg rounded-md text-[11px] font-semibold flex items-center gap-0.5 shadow-1 transition-colors"
                    >
                      <span>{activeAnnouncement.announcement_link_text}</span>
                      <ChevronRight className="w-3 h-3" />
                    </a>
                  ) : (
                    <Link
                      href={safeAnnouncementHref}
                      onClick={onClose}
                      className="px-2.5 py-1 bg-primary hover:bg-primary-hover text-primary-fg rounded-md text-[11px] font-semibold flex items-center gap-0.5 shadow-1 transition-colors"
                    >
                      <span>{activeAnnouncement.announcement_link_text}</span>
                      <ChevronRight className="w-3 h-3" />
                    </Link>
                  )
                )}
              </div>
            </div>
          </div>
        )}

        {/* Section C: Multi-Message Non-Pinned Inbox Notifications */}
        {notifications.length > 0 && (
          <div className="space-y-2">
            <div className="text-[10px] font-bold text-fg-subtle uppercase tracking-wider px-0.5 flex items-center justify-between">
              <span>站内通知 ({notifications.length})</span>
              {unreadInboxCount > 0 && (
                <span className="text-primary">{unreadInboxCount} 条未读</span>
              )}
            </div>

            <div className="space-y-2">
              {notifications.map((item) => {
                const unread = isItemUnread(item);
                const safeHref = getSafeAnnouncementHref(item.link_url);
                const isExternal = Boolean(safeHref && /^https?:\/\//i.test(safeHref));
                const levelIcon =
                  item.level === "alert" ? (
                    <AlertCircle className="w-3.5 h-3.5 text-danger shrink-0 mt-0.5" />
                  ) : item.level === "warning" ? (
                    <AlertTriangle className="w-3.5 h-3.5 text-warning shrink-0 mt-0.5" />
                  ) : (
                    <Info className="w-3.5 h-3.5 text-primary shrink-0 mt-0.5" />
                  );

                return (
                  <div
                    key={item.id}
                    role={unread ? "button" : undefined}
                    tabIndex={unread ? 0 : undefined}
                    onClick={() => {
                      if (unread) onMarkItemRead(item.id);
                    }}
                    onKeyDown={(e) => {
                      if (unread && (e.key === "Enter" || e.key === " ")) {
                        e.preventDefault();
                        onMarkItemRead(item.id);
                      }
                    }}
                    className={`p-3 rounded-xl border transition-colors space-y-1.5 ${
                      unread
                        ? "bg-surface-2 border-primary/30 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50"
                        : "bg-surface border-border/80"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-start gap-1.5 min-w-0">
                        {levelIcon}
                        <span className="text-xs font-bold text-fg leading-snug break-words">
                          {item.title}
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        {unread && (
                          <span
                            aria-label="未读"
                            className="w-2 h-2 rounded-full bg-primary shrink-0"
                          />
                        )}
                        <span className="text-[10px] text-fg-subtle font-mono tabular-nums">
                          {formatNotifTime(item.created_at)}
                        </span>
                      </div>
                    </div>

                    <p className="text-[11px] text-fg-muted leading-relaxed whitespace-pre-wrap select-text pl-5">
                      {item.content}
                    </p>

                    {item.link_text && safeHref && (
                      <div className="pl-5 pt-0.5">
                        {isExternal ? (
                          <a
                            href={safeHref}
                            target="_blank"
                            rel="noopener noreferrer"
                            onClick={() => onMarkItemRead(item.id)}
                            className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-primary hover:underline"
                          >
                            <span>{item.link_text}</span>
                            <ChevronRight className="w-3 h-3" />
                          </a>
                        ) : (
                          <Link
                            href={safeHref}
                            onClick={() => {
                              onMarkItemRead(item.id);
                              onClose();
                            }}
                            className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-primary hover:underline"
                          >
                            <span>{item.link_text}</span>
                            <ChevronRight className="w-3 h-3" />
                          </Link>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Empty State */}
        {hasNothingAtAll && (
          <div className="py-8 text-center space-y-2">
            <div className="w-10 h-10 rounded-full bg-surface-2 border border-border text-fg-subtle flex items-center justify-center mx-auto">
              <Bell className="w-4 h-4" />
            </div>
            <p className="text-xs font-semibold text-fg-muted">暂无新通知</p>
            <p className="text-[11px] text-fg-subtle">
              管理员发布的站内通知与系统公告将实时汇聚于此
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
