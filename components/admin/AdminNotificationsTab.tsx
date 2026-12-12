"use client";

import { useState } from "react";
import { supabase } from "@/lib/supabase";
import { getSafeAnnouncementHref } from "@/lib/safeUrl";
import type { AnnouncementType, SiteNotificationItem } from "@/types/user";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Field";
import { Modal } from "@/components/ui/Modal";
import {
  AlertCircle,
  AlertTriangle,
  Bell,
  Check,
  Edit2,
  Eye,
  EyeOff,
  Info,
  Loader2,
  Megaphone,
  Plus,
  RefreshCw,
  Sparkles,
  Trash2,
} from "lucide-react";
import { getAdminErrorMessage, type AdminAnnouncementState } from "./types";

interface AdminNotificationsTabProps {
  notifications: SiteNotificationItem[];
  loadingNotifications: boolean;
  onRefreshNotifications: () => Promise<void>;
  announcementSettings: AdminAnnouncementState;
  isAnnouncementClean: boolean;
  isSavingAnnouncement: boolean;
  onChangeAnnouncement: (next: AdminAnnouncementState) => void;
  onSaveAnnouncement: () => Promise<void>;
  onClearAnnouncementConfirmed: () => Promise<void>;
  onNotify: (type: "success" | "warning" | "error", text: string) => void;
}

type SubPanel = "inbox" | "pinned";
type InboxFilter = "all" | "published" | "hidden";

interface EditorDraft {
  id: string | null;
  title: string;
  content: string;
  level: AnnouncementType;
  linkText: string;
  linkUrl: string;
  isPublished: boolean;
}

const EMPTY_DRAFT: EditorDraft = {
  id: null,
  title: "",
  content: "",
  level: "info",
  linkText: "",
  linkUrl: "",
  isPublished: true,
};

export function AdminNotificationsTab({
  notifications,
  loadingNotifications,
  onRefreshNotifications,
  announcementSettings,
  isAnnouncementClean,
  isSavingAnnouncement,
  onChangeAnnouncement,
  onSaveAnnouncement,
  onClearAnnouncementConfirmed,
  onNotify,
}: AdminNotificationsTabProps) {
  const [subPanel, setSubPanel] = useState<SubPanel>("inbox");
  const [filter, setFilter] = useState<InboxFilter>("all");
  const [editorOpen, setEditorOpen] = useState(false);
  const [draft, setDraft] = useState<EditorDraft>(EMPTY_DRAFT);
  const [savingDraft, setSavingDraft] = useState(false);
  const [togglingIds, setTogglingIds] = useState<Set<string>>(() => new Set());
  const [deleteTarget, setDeleteTarget] = useState<SiteNotificationItem | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [showClearPinnedModal, setShowClearPinnedModal] = useState(false);

  const publishedCount = notifications.filter((n) => n.is_published).length;
  const filteredNotifications = notifications.filter((n) => {
    if (filter === "published") return n.is_published;
    if (filter === "hidden") return !n.is_published;
    return true;
  });

  const openCreateModal = () => {
    setDraft(EMPTY_DRAFT);
    setEditorOpen(true);
  };

  const openEditModal = (item: SiteNotificationItem) => {
    setDraft({
      id: item.id,
      title: item.title,
      content: item.content,
      level: item.level,
      linkText: item.link_text || "",
      linkUrl: item.link_url || "",
      isPublished: item.is_published,
    });
    setEditorOpen(true);
  };

  const notifyNavbarInboxUpdated = () => {
    if (typeof window !== "undefined") {
      try {
        window.dispatchEvent(new CustomEvent("enway_notifications_updated"));
      } catch {}
    }
  };

  const handleSaveDraft = async (e: React.FormEvent) => {
    e.preventDefault();
    if (savingDraft) return;
    const cleanTitle = draft.title.trim();
    const cleanContent = draft.content.trim();
    const cleanLinkText = draft.linkText.trim();
    const cleanLinkUrl = draft.linkUrl.trim();
    if (!cleanTitle) {
      onNotify("error", "请输入通知标题");
      return;
    }
    if (!cleanContent) {
      onNotify("error", "请输入通知正文内容");
      return;
    }
    if (cleanLinkText && !cleanLinkUrl) {
      onNotify("error", "填写了跳转按钮文案时，请同时填写有效的跳转链接地址");
      return;
    }
    if (cleanLinkUrl && (/[\s\x00-\x1F\x7F\\]/.test(cleanLinkUrl) || !getSafeAnnouncementHref(cleanLinkUrl))) {
      onNotify("error", "跳转链接格式无效，仅支持无空白/反斜杠的站内 / 路径或 http(s):// 网址");
      return;
    }
    const effectiveLinkText = cleanLinkUrl ? cleanLinkText || "查看详情" : "";

    setSavingDraft(true);
    try {
      const { error } = await supabase.rpc("super_admin_upsert_notification", {
        p_id: draft.id,
        p_title: cleanTitle,
        p_content: cleanContent,
        p_level: draft.level,
        p_link_text: effectiveLinkText,
        p_link_url: cleanLinkUrl,
        p_is_published: draft.isPublished,
      });
      if (error) throw error;
      setEditorOpen(false);
      onNotify(
        "success",
        draft.id ? "站内通知已更新！" : "已成功发布一条站内通知（仅在顶部铃铛通知中心展示）！"
      );
      await onRefreshNotifications();
      notifyNavbarInboxUpdated();
    } catch (err: unknown) {
      onNotify("error", `保存通知失败: ${getAdminErrorMessage(err, "未知错误")}`);
    } finally {
      setSavingDraft(false);
    }
  };

  const handleTogglePublish = async (item: SiteNotificationItem) => {
    if (togglingIds.has(item.id)) return;
    setTogglingIds((prev) => {
      const next = new Set(prev);
      next.add(item.id);
      return next;
    });
    try {
      const { error } = await supabase.rpc("super_admin_toggle_notification", {
        p_id: item.id,
        p_is_published: !item.is_published,
      });
      if (error) throw error;
      onNotify(
        "success",
        item.is_published ? `已下架通知「${item.title}」` : `已重新上架通知「${item.title}」`
      );
      await onRefreshNotifications();
      notifyNavbarInboxUpdated();
    } catch (err: unknown) {
      onNotify("error", `状态切换失败: ${getAdminErrorMessage(err, "未知错误")}`);
    } finally {
      setTogglingIds((prev) => {
        const next = new Set(prev);
        next.delete(item.id);
        return next;
      });
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget || deleting) return;
    setDeleting(true);
    try {
      const { error } = await supabase.rpc("super_admin_delete_notification", {
        p_id: deleteTarget.id,
      });
      if (error) throw error;
      const deletedTitle = deleteTarget.title;
      setDeleteTarget(null);
      onNotify("success", `已永久删除通知「${deletedTitle}」`);
      await onRefreshNotifications();
      notifyNavbarInboxUpdated();
    } catch (err: unknown) {
      onNotify("error", `删除失败: ${getAdminErrorMessage(err, "未知错误")}`);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Sub-panel Switcher */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="inline-flex items-center gap-1 p-1 bg-surface-2 border border-border rounded-xl self-start">
          <button
            type="button"
            onClick={() => setSubPanel("inbox")}
            className={`px-3.5 py-2 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-[background-color,color] duration-150 ${
              subPanel === "inbox"
                ? "bg-brand text-primary-fg shadow-brand"
                : "text-fg-muted hover:text-fg"
            }`}
          >
            <Bell className="w-3.5 h-3.5" />
            <span>通知中心消息 ({publishedCount})</span>
          </button>
          <button
            type="button"
            onClick={() => setSubPanel("pinned")}
            className={`px-3.5 py-2 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-[background-color,color] duration-150 ${
              subPanel === "pinned"
                ? "bg-brand text-primary-fg shadow-brand"
                : "text-fg-muted hover:text-fg"
            }`}
          >
            <Megaphone className="w-3.5 h-3.5" />
            <span>全站置顶横幅</span>
            {announcementSettings.enabled && announcementSettings.text.trim() && (
              <span className="w-2 h-2 rounded-full bg-warning" />
            )}
          </button>
        </div>

        <span className="text-[11px] text-fg-subtle">
          {subPanel === "inbox"
            ? "支持发布多条消息，仅在顶部常驻铃铛通知中心展示，不打扰做题视野"
            : "单一高优先级公告，会在全站页面最顶部置顶弹出"}
        </span>
      </div>

      {/* Sub-panel 1: Multi-Message Non-Pinned Inbox Notifications */}
      {subPanel === "inbox" && (
        <div className="bg-surface rounded-2xl border border-border p-5 sm:p-6 space-y-5 shadow-1">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-border">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-primary-soft border border-primary/25 text-primary-soft-fg flex items-center justify-center shrink-0">
                <Bell className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-fg">通知中心多条消息管理</h3>
                <p className="text-xs text-fg-muted mt-0.5">
                  可同时发布多条题库更新、备考提示与活动通知，仅收敛展示在顶部通知铃铛内
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => void onRefreshNotifications()}
                disabled={loadingNotifications}
              >
                <RefreshCw
                  className={`w-3.5 h-3.5 ${loadingNotifications ? "animate-spin" : ""}`}
                />
                <span>刷新</span>
              </Button>
              <Button type="button" size="sm" onClick={openCreateModal}>
                <Plus className="w-3.5 h-3.5" />
                <span>发布新通知</span>
              </Button>
            </div>
          </div>

          {/* Filter Pills */}
          <div className="flex items-center gap-1.5 flex-wrap">
            {(
              [
                { id: "all", label: `全部 (${notifications.length})` },
                { id: "published", label: `展示中 (${publishedCount})` },
                { id: "hidden", label: `已下架 (${notifications.length - publishedCount})` },
              ] as const
            ).map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setFilter(f.id)}
                className={`px-3 py-1 rounded-lg text-xs font-semibold border transition-colors ${
                  filter === f.id
                    ? "bg-primary-soft text-primary-soft-fg border-primary/30"
                    : "bg-surface-2 text-fg-muted border-border hover:text-fg"
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>

          {/* List */}
          {loadingNotifications && notifications.length === 0 ? (
            <div className="py-12 text-center text-xs text-fg-muted flex flex-col items-center gap-2">
              <Loader2 className="w-5 h-5 animate-spin text-primary" />
              <span>正在加载通知中心消息列表...</span>
            </div>
          ) : filteredNotifications.length === 0 ? (
            <div className="py-12 text-center bg-surface-2/60 rounded-2xl border border-dashed border-border space-y-2">
              <Bell className="w-8 h-8 text-fg-subtle mx-auto" />
              <p className="text-xs font-bold text-fg-muted">
                {filter === "all" ? "尚未发布任何通知中心消息" : "该筛选状态下暂无消息"}
              </p>
              {filter === "all" && (
                <Button type="button" size="sm" onClick={openCreateModal}>
                  <Plus className="w-3.5 h-3.5" />
                  <span>发布第一条站内通知</span>
                </Button>
              )}
            </div>
          ) : (
            <div className="space-y-3">
              {filteredNotifications.map((item) => {
                const isToggling = togglingIds.has(item.id);
                return (
                  <div
                    key={item.id}
                    className={`p-4 rounded-xl border flex flex-col sm:flex-row sm:items-start justify-between gap-3 transition-colors ${
                      item.is_published
                        ? "bg-surface-2/60 border-border"
                        : "bg-surface border-border/60 opacity-75"
                    }`}
                  >
                    <div className="space-y-1.5 min-w-0 flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <Badge
                          tone={
                            item.level === "alert"
                              ? "danger"
                              : item.level === "warning"
                                ? "warning"
                                : "info"
                          }
                        >
                          {item.level === "alert"
                            ? "重要"
                            : item.level === "warning"
                              ? "提醒"
                              : "普通"}
                        </Badge>
                        <Badge tone={item.is_published ? "success" : "neutral"}>
                          {item.is_published ? "展示中" : "已下架"}
                        </Badge>
                        <span className="text-xs font-bold text-fg break-words">
                          {item.title}
                        </span>
                      </div>
                      <p className="text-xs text-fg-muted leading-relaxed whitespace-pre-wrap break-words">
                        {item.content}
                      </p>
                      <div className="flex items-center gap-3 flex-wrap text-[11px] text-fg-subtle font-mono tabular-nums pt-0.5">
                        <span>发布于 {new Date(item.created_at).toLocaleString()}</span>
                        {item.link_text && item.link_url && (
                          <span className="text-primary font-sans">
                            跳转按钮：{item.link_text} ({item.link_url})
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        disabled={isToggling}
                        onClick={() => void handleTogglePublish(item)}
                        title={item.is_published ? "下架（暂不展示）" : "重新上架展示"}
                      >
                        {isToggling ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : item.is_published ? (
                          <EyeOff className="w-3.5 h-3.5" />
                        ) : (
                          <Eye className="w-3.5 h-3.5" />
                        )}
                        <span>{item.is_published ? "下架" : "上架"}</span>
                      </Button>
                      <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        onClick={() => openEditModal(item)}
                      >
                        <Edit2 className="w-3.5 h-3.5" />
                        <span>编辑</span>
                      </Button>
                      <Button
                        type="button"
                        variant="danger"
                        size="sm"
                        onClick={() => setDeleteTarget(item)}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Sub-panel 2: Sitewide Pinned Top Banner Announcement */}
      {subPanel === "pinned" && (
        <div className="bg-surface rounded-2xl border border-border p-5 sm:p-6 space-y-5 shadow-1">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-border pb-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-primary-soft border border-primary/25 text-primary-soft-fg flex items-center justify-center shrink-0">
                <Megaphone className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-fg">全站置顶横幅公告</h3>
                <p className="text-xs text-fg-muted mt-0.5">
                  开启后在全站顶部强制置顶横幅提示，建议仅用于停机维护或紧急考务通知
                </p>
              </div>
            </div>

            <label className="flex items-center gap-2 cursor-pointer self-start sm:self-center">
              <input
                type="checkbox"
                checked={announcementSettings.enabled}
                onChange={(e) =>
                  onChangeAnnouncement({
                    ...announcementSettings,
                    enabled: e.target.checked,
                  })
                }
                className="w-4 h-4 rounded cursor-pointer"
              />
              <span className="text-xs font-bold text-fg">
                {announcementSettings.enabled ? "置顶横幅开启中" : "暂未开启置顶"}
              </span>
            </label>
          </div>

          <div className="space-y-4">
            {/* Style Level */}
            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-fg">横幅视觉级别</label>
              <div className="grid grid-cols-3 gap-2 max-w-md">
                {(
                  [
                    { id: "info", label: "常规蓝", icon: Info },
                    { id: "warning", label: "提醒琥珀", icon: AlertTriangle },
                    { id: "alert", label: "紧急红", icon: AlertCircle },
                  ] as const
                ).map((t) => {
                  const Icon = t.icon;
                  const active = announcementSettings.type === t.id;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() =>
                        onChangeAnnouncement({ ...announcementSettings, type: t.id })
                      }
                      className={`py-2 px-3 rounded-xl text-xs font-bold border flex items-center justify-center gap-1.5 transition-colors ${
                        active
                          ? "bg-primary text-primary-fg border-primary shadow-1"
                          : "bg-surface-2 text-fg-muted border-border hover:text-fg"
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5" />
                      <span>{t.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Text */}
            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-fg">
                置顶公告正文
              </label>
              <textarea
                rows={3}
                maxLength={500}
                value={announcementSettings.text}
                onChange={(e) =>
                  onChangeAnnouncement({
                    ...announcementSettings,
                    text: e.target.value,
                  })
                }
                placeholder="例如：2025 考研英语一/英语二最新真题已校准上线，欢迎前往真题大厅精读或模考！"
                className="w-full px-3.5 py-2.5 bg-surface-2 border border-border text-fg rounded-xl text-xs leading-relaxed focus:outline-none focus:ring-2 focus:ring-primary"
              />
            </div>

            {/* Optional Link */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-fg mb-1">
                  引导按钮文案（选填）
                </label>
                <Input
                  compact
                  type="text"
                  maxLength={40}
                  value={announcementSettings.linkText}
                  onChange={(e) =>
                    onChangeAnnouncement({
                      ...announcementSettings,
                      linkText: e.target.value,
                    })
                  }
                  placeholder="例如：立即查看"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-fg mb-1">
                  跳转链接（选填，/ 站内路径或 https://）
                </label>
                <Input
                  compact
                  type="text"
                  maxLength={300}
                  value={announcementSettings.linkUrl}
                  onChange={(e) =>
                    onChangeAnnouncement({
                      ...announcementSettings,
                      linkUrl: e.target.value,
                    })
                  }
                  placeholder="例如：/ 或 https://..."
                />
              </div>
            </div>

            {/* Live Banner Preview */}
            {announcementSettings.text.trim() && (
              <div className="space-y-1.5">
                <span className="text-[11px] font-semibold text-fg-subtle">
                  顶部横幅实时预览
                </span>
                <div
                  className={`px-4 py-2.5 rounded-xl text-xs font-semibold flex items-center justify-between gap-3 ${
                    announcementSettings.type === "alert"
                      ? "bg-danger text-primary-fg"
                      : announcementSettings.type === "warning"
                        ? "bg-warm text-primary-fg"
                        : "bg-brand text-primary-fg"
                  }`}
                >
                  <span className="leading-snug">{announcementSettings.text.trim()}</span>
                  {Boolean(getSafeAnnouncementHref(announcementSettings.linkUrl)) && (
                    <span className="px-2.5 py-1 rounded-md bg-surface text-fg text-[11px] font-bold shrink-0">
                      {announcementSettings.linkText.trim() || "查看详情"}
                    </span>
                  )}
                </div>
              </div>
            )}

            <div className="pt-2 flex flex-wrap items-center justify-between gap-2 border-t border-border">
              <Button
                type="button"
                variant="danger"
                size="sm"
                disabled={isSavingAnnouncement || (!announcementSettings.enabled && !announcementSettings.text.trim())}
                onClick={() => setShowClearPinnedModal(true)}
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>一键清空并下架</span>
              </Button>

              <Button
                type="button"
                size="sm"
                disabled={isSavingAnnouncement || isAnnouncementClean}
                onClick={() => void onSaveAnnouncement()}
              >
                {isSavingAnnouncement ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : isAnnouncementClean ? (
                  <Check className="w-3.5 h-3.5" />
                ) : (
                  <Sparkles className="w-3.5 h-3.5" />
                )}
                <span>
                  {isSavingAnnouncement
                    ? "正在发布..."
                    : isAnnouncementClean
                      ? "置顶公告与云端一致"
                      : "保存并发布置顶横幅"}
                </span>
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Create / Edit Inbox Notification Modal */}
      <Modal
        open={editorOpen}
        onClose={() => {
          if (!savingDraft) setEditorOpen(false);
        }}
        disableClose={savingDraft}
        title={draft.id ? "编辑通知中心消息" : "发布新通知（仅通知中心展示）"}
      >
        <form onSubmit={handleSaveDraft} className="space-y-4">
          <div className="p-2.5 rounded-xl bg-info-soft border border-info/25 text-[11px] text-fg leading-relaxed">
            此消息<strong>不会在全站顶部弹出置顶横幅</strong>，仅展示在顶部常驻通知铃铛的通知中心列表内。
          </div>

          <div>
            <label className="block text-xs font-bold text-fg mb-1">通知标题</label>
            <Input
              compact
              type="text"
              required
              maxLength={80}
              value={draft.title}
              onChange={(e) => setDraft((d) => ({ ...d, title: e.target.value }))}
              placeholder="例如：2025 英语二新增精解校对完成"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-fg mb-1">消息级别</label>
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  { id: "info", label: "普通通知" },
                  { id: "warning", label: "温馨提醒" },
                  { id: "alert", label: "重要提示" },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setDraft((d) => ({ ...d, level: opt.id }))}
                  className={`py-1.5 rounded-lg text-xs font-semibold border transition-colors ${
                    draft.level === opt.id
                      ? "bg-primary text-primary-fg border-primary"
                      : "bg-surface-2 text-fg-muted border-border hover:text-fg"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-fg mb-1">通知正文</label>
            <textarea
              rows={4}
              required
              maxLength={1000}
              value={draft.content}
              onChange={(e) => setDraft((d) => ({ ...d, content: e.target.value }))}
              placeholder="输入面向全体学员的通知详情..."
              className="w-full px-3.5 py-2.5 bg-surface-2 border border-border text-fg rounded-xl text-xs leading-relaxed focus:outline-none focus:ring-2 focus:ring-primary"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-fg mb-1">
                跳转文案（选填）
              </label>
              <Input
                compact
                type="text"
                maxLength={40}
                value={draft.linkText}
                onChange={(e) => setDraft((d) => ({ ...d, linkText: e.target.value }))}
                placeholder="例如：前往刷题"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-fg mb-1">
                跳转链接（选填）
              </label>
              <Input
                compact
                type="text"
                maxLength={300}
                value={draft.linkUrl}
                onChange={(e) => setDraft((d) => ({ ...d, linkUrl: e.target.value }))}
                placeholder="/ 或 https://..."
              />
            </div>
          </div>

          <label className="flex items-center gap-2 text-xs font-semibold text-fg cursor-pointer">
            <input
              type="checkbox"
              checked={draft.isPublished}
              onChange={(e) => setDraft((d) => ({ ...d, isPublished: e.target.checked }))}
            />
            <span>保存后立即在学员通知中心上架展示</span>
          </label>

          <div className="flex justify-end gap-2 pt-2 border-t border-border">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              disabled={savingDraft}
              onClick={() => setEditorOpen(false)}
            >
              取消
            </Button>
            <Button type="submit" size="sm" disabled={savingDraft}>
              {savingDraft && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              <span>{draft.id ? "保存修改" : "确认发布"}</span>
            </Button>
          </div>
        </form>
      </Modal>

      {/* Confirm Delete Inbox Notification Modal */}
      <Modal
        open={deleteTarget !== null}
        onClose={() => {
          if (!deleting) setDeleteTarget(null);
        }}
        disableClose={deleting}
        title="确认删除站内通知"
        maxWidthClass="max-w-sm"
      >
        <div className="space-y-4">
          <p className="text-xs text-fg-muted leading-relaxed">
            确定永久删除通知「<strong className="text-fg">{deleteTarget?.title}</strong>」吗？删除后将从所有学员的通知中心移除。
          </p>
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              disabled={deleting}
              onClick={() => setDeleteTarget(null)}
            >
              取消
            </Button>
            <Button
              type="button"
              variant="danger"
              size="sm"
              disabled={deleting}
              onClick={() => void handleConfirmDelete()}
            >
              {deleting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              <span>确认删除</span>
            </Button>
          </div>
        </div>
      </Modal>

      {/* Confirm Clear Pinned Announcement Modal */}
      <Modal
        open={showClearPinnedModal}
        onClose={() => setShowClearPinnedModal(false)}
        title="确认下架全站置顶横幅"
        maxWidthClass="max-w-sm"
      >
        <div className="space-y-4">
          <p className="text-xs text-fg-muted leading-relaxed">
            清空并下架后，全站顶部置顶横幅将立即撤除（不影响通知中心里的多条普通站内通知）。确定继续吗？
          </p>
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => setShowClearPinnedModal(false)}
            >
              取消
            </Button>
            <Button
              type="button"
              variant="danger"
              size="sm"
              onClick={() => {
                setShowClearPinnedModal(false);
                void onClearAnnouncementConfirmed();
              }}
            >
              确认下架
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
