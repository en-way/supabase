"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { User as AuthUser } from "@supabase/supabase-js";
import { AlertCircle, CheckCircle2, KeyRound, Shield, X } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { getSafeAnnouncementHref } from "@/lib/safeUrl";
import {
  fetchAnalyticsSnapshot,
  refreshAnalyticsSnapshot,
  type AnalyticsSnapshot,
} from "@/lib/analyticsSnapshot";
import {
  getCircuitBreakerState,
  getSentinelStats,
  resetSentinelState,
  type SentinelStats,
} from "@/lib/quotaSentinel";
import type { ExamRecord } from "@/types/exam";
import type {
  PasswordResetRequestRecord,
  PasswordReviewOutcome,
  SystemAnnouncementRow,
  UserProfile,
  UserRole,
} from "@/types/user";
import { AdminExamsTab } from "@/components/admin/AdminExamsTab";
import WidgetErrorBoundary from "@/components/WidgetErrorBoundary";
import { useMountTransition } from "@/components/motion/useMountTransition";
import {
  getAdminErrorMessage,
  normalizeAnnouncementType,
  type AdminAnnouncementState,
  type AdminNotice,
  type AdminSettingsState,
  type AdminTab,
  type ExamApprovalActionType,
  type ExamEditRequestRecord,
} from "@/components/admin/types";

const AdminTabLoadingFallback = () => (
  <div className="py-12 text-center text-xs text-fg-subtle">
    正在加载控制台模块...
  </div>
);

const AdminApprovalsTab = dynamic(
  () => import("@/components/admin/AdminApprovalsTab").then((m) => m.AdminApprovalsTab),
  { ssr: false, loading: AdminTabLoadingFallback }
);
const AdminPasswordApprovalsTab = dynamic(
  () =>
    import("@/components/admin/AdminPasswordApprovalsTab").then(
      (m) => m.AdminPasswordApprovalsTab
    ),
  { ssr: false, loading: AdminTabLoadingFallback }
);
const AdminImportTab = dynamic(
  () => import("@/components/admin/AdminImportTab").then((m) => m.AdminImportTab),
  { ssr: false, loading: AdminTabLoadingFallback }
);
const AdminUsersTab = dynamic(
  () => import("@/components/admin/AdminUsersTab").then((m) => m.AdminUsersTab),
  { ssr: false, loading: AdminTabLoadingFallback }
);
const AdminSettingsTab = dynamic(
  () => import("@/components/admin/AdminSettingsTab").then((m) => m.AdminSettingsTab),
  { ssr: false, loading: AdminTabLoadingFallback }
);
const AdminExamEditModal = dynamic(
  () => import("@/components/admin/AdminExamEditModal").then((m) => m.AdminExamEditModal),
  { ssr: false, loading: () => null }
);
const AdminExamSnapshotsModal = dynamic(
  () => import("@/components/admin/AdminExamSnapshotsModal").then((m) => m.AdminExamSnapshotsModal),
  { ssr: false, loading: () => null }
);

const DEFAULT_SETTINGS: AdminSettingsState = {
  maxStudentsLimit: 0,
  registrationEnabled: true,
};

const DEFAULT_ANNOUNCEMENT: AdminAnnouncementState = {
  enabled: false,
  text: "",
  type: "info",
  linkText: "",
  linkUrl: "",
  updatedAt: "",
};

export default function AdminPage() {
  const router = useRouter();
  const [currentUser, setCurrentUser] = useState<AuthUser | null>(null);
  const [currentRole, setCurrentRole] = useState<UserRole | null>(null);
  const [activeTab, setActiveTab] = useState<AdminTab>("exams");

  const [analyticsSnapshot, setAnalyticsSnapshot] = useState<AnalyticsSnapshot | null>(null);
  const [isRefreshingSnapshot, setIsRefreshingSnapshot] = useState(false);

  const [exams, setExams] = useState<ExamRecord[]>([]);
  const [userList, setUserList] = useState<UserProfile[]>([]);
  const [totalUsersCount, setTotalUsersCount] = useState<number>(0);
  const [totalStudentsCount, setTotalStudentsCount] = useState<number>(0);
  const [pendingExams, setPendingExams] = useState<ExamRecord[]>([]);
  const [editRequests, setEditRequests] = useState<ExamEditRequestRecord[]>([]);
  const [onlineCount, setOnlineCount] = useState<number>(0);
  const [isSyncingCloudflare, setIsSyncingCloudflare] = useState<boolean>(false);

  const [serverSettings, setServerSettings] = useState<AdminSettingsState>(DEFAULT_SETTINGS);
  const [serverAnnouncement, setServerAnnouncement] =
    useState<AdminAnnouncementState>(DEFAULT_ANNOUNCEMENT);
  const [settings, setSettings] = useState<AdminSettingsState>(DEFAULT_SETTINGS);
  const [isSavingSettings, setIsSavingSettings] = useState(false);

  const [announcementSettings, setAnnouncementSettings] =
    useState<AdminAnnouncementState>(DEFAULT_ANNOUNCEMENT);
  const [isSavingAnnouncement, setIsSavingAnnouncement] = useState(false);

  const isSettingsClean =
    settings.maxStudentsLimit === serverSettings.maxStudentsLimit &&
    settings.registrationEnabled === serverSettings.registrationEnabled;

  const isAnnouncementClean =
    announcementSettings.enabled === serverAnnouncement.enabled &&
    announcementSettings.text.trim() === serverAnnouncement.text.trim() &&
    announcementSettings.type === serverAnnouncement.type &&
    announcementSettings.linkText.trim() === serverAnnouncement.linkText.trim() &&
    announcementSettings.linkUrl.trim() === serverAnnouncement.linkUrl.trim();

  const [passwordRequests, setPasswordRequests] = useState<PasswordResetRequestRecord[]>([]);
  const [loadingPwdRequests, setLoadingPwdRequests] = useState(false);
  const [reviewNotes, setReviewNotes] = useState<Record<string, string>>({});
  const [processingRequestIds, setProcessingRequestIds] = useState<Set<string>>(() => new Set());
  const processingRequestIdsRef = useRef<Set<string>>(new Set());
  const [roleLoadError, setRoleLoadError] = useState<string | null>(null);
  const [roleCheckNonce, setRoleCheckNonce] = useState(0);
  const pendingPasswordRequests = passwordRequests.filter((r) => r.status === "pending");

  const [notice, setNotice] = useState<AdminNotice | null>(null);
  const noticeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [sentinelStats, setSentinelStats] = useState<SentinelStats>(() => getSentinelStats());
  const [sentinelStatus, setSentinelStatus] = useState(() => getCircuitBreakerState());

  const [editingExam, setEditingExam] = useState<ExamRecord | null>(null);
  const [snapshotExam, setSnapshotExam] = useState<ExamRecord | null>(null);
  const mountedRef = useRef(true);

  const showNotification = useCallback(
    (
      type: "success" | "warning" | "error",
      text: string,
      options?: { actionLabel?: string; onAction?: () => void; persistent?: boolean }
    ) => {
      if (noticeTimerRef.current) {
        clearTimeout(noticeTimerRef.current);
        noticeTimerRef.current = null;
      }
      setNotice({
        type,
        text,
        actionLabel: options?.actionLabel,
        onAction: options?.onAction,
        persistent: options?.persistent,
      });
      if (!options?.persistent) {
        noticeTimerRef.current = setTimeout(() => {
          if (mountedRef.current) {
            setNotice(null);
          }
          noticeTimerRef.current = null;
        }, type === "success" ? 3000 : 5500);
      }
    },
    []
  );

  const handleManualCloudflareSync = useCallback(async () => {
    if (isSyncingCloudflare) return;
    setIsSyncingCloudflare(true);
    try {
      const { data, error } = await supabase.rpc("sync_exams_to_cloudflare");
      if (error) throw error;
      const msg = typeof data === "string" && data ? data : "已触发边缘同步";
      const isSkipped = msg.includes("已跳过");
      showNotification(
        isSkipped ? "warning" : "success",
        `Cloudflare 边缘同步：${msg}`,
        isSkipped ? { persistent: false } : undefined
      );
    } catch (err: unknown) {
      showNotification(
        "error",
        `边缘同步触发失败: ${getAdminErrorMessage(err, "未知错误")}`
      );
    } finally {
      if (mountedRef.current) {
        setIsSyncingCloudflare(false);
      }
    }
  }, [isSyncingCloudflare, showNotification]);

  useEffect(() => {
    const handleSentinelAlert = (e: Event) => {
      const detail = (e as CustomEvent<{ stats?: SentinelStats }>).detail;
      if (detail?.stats) {
        setSentinelStats(detail.stats);
      }
      setSentinelStatus(getCircuitBreakerState());
    };
    window.addEventListener("enway_sentinel_alert", handleSentinelAlert);
    return () => window.removeEventListener("enway_sentinel_alert", handleSentinelAlert);
  }, []);

  const handleResetSentinel = () => {
    resetSentinelState();
    setSentinelStats(getSentinelStats());
    setSentinelStatus(getCircuitBreakerState());
  };

  const loadExams = useCallback(async () => {
    const { data } = await supabase
      .from("exams")
      .select(
        "id, category_id, title, year, exam_type, duration_minutes, total_score, pass_score, is_published, approval_status, created_at, created_by, questions(count), passages(count)"
      )
      .order("created_at", { ascending: false });
    if (data && mountedRef.current) {
      const rows = data as ExamRecord[];
      setExams(rows);
      setPendingExams(
        rows.filter((e) => e.approval_status === "pending_upload" || e.approval_status === "pending_delete")
      );
    }
  }, []);

  const loadEditRequests = useCallback(async () => {
    try {
      const { data, error } = await supabase
        .from("exam_edit_requests")
        .select(
          "id, exam_id, submitted_by, status, proposed_payload, proposed_hash, base_hash, change_summary, reviewed_by, review_note, reviewed_at, created_at, updated_at, exams(id, title, category_id, year), submitter:profiles!exam_edit_requests_submitted_by_fkey(username, nickname)"
        )
        .order("created_at", { ascending: false })
        .limit(100);

      if (error) {
        const fallback = await supabase
          .from("exam_edit_requests")
          .select("*")
          .order("created_at", { ascending: false })
          .limit(100);
        if (!fallback.error && fallback.data && mountedRef.current) {
          setEditRequests(fallback.data as ExamEditRequestRecord[]);
        }
        return;
      }

      if (data && mountedRef.current) {
        setEditRequests(data as unknown as ExamEditRequestRecord[]);
      }
    } catch (err) {
      console.warn("Load exam edit requests failed:", err);
    }
  }, []);

  const loadUsers = useCallback(async () => {
    const activeWindowAgo = new Date(Date.now() - 20 * 60 * 1000).toISOString();
    const [usersRes, onlineRes, totalRes, studentsRes] = await Promise.all([
      supabase
        .from("profiles")
        .select("id, username, nickname, role, last_active_at, created_at")
        .order("last_active_at", { ascending: false, nullsFirst: false })
        .limit(100),
      supabase
        .from("profiles")
        .select("id", { count: "exact", head: true })
        .gte("last_active_at", activeWindowAgo),
      supabase
        .from("profiles")
        .select("id", { count: "exact", head: true }),
      supabase
        .from("profiles")
        .select("id", { count: "exact", head: true })
        .eq("role", "student"),
    ]);
    if (!mountedRef.current) return;
    if (usersRes.data) {
      const rows = usersRes.data as UserProfile[];
      setUserList(rows);
      if (typeof totalRes.count !== "number") setTotalUsersCount(rows.length);
      if (typeof studentsRes.count !== "number") {
        setTotalStudentsCount(rows.filter((u) => u.role === "student").length);
      }
    }
    if (typeof onlineRes.count === "number") setOnlineCount(onlineRes.count);
    if (typeof totalRes.count === "number") setTotalUsersCount(totalRes.count);
    if (typeof studentsRes.count === "number") setTotalStudentsCount(studentsRes.count);
  }, []);

  const handleSearchUsers = useCallback(async (rawTerm: string): Promise<UserProfile[] | null> => {
    const cleaned = rawTerm.trim().replace(/[%_,()]/g, "");
    if (!cleaned) return null;
    try {
      const pattern = `%${cleaned}%`;
      const { data, error } = await supabase
        .from("profiles")
        .select("id, username, nickname, role, last_active_at, created_at")
        .or(`username.ilike.${pattern},nickname.ilike.${pattern}`)
        .order("last_active_at", { ascending: false, nullsFirst: false })
        .limit(50);
      if (error) return null;
      return (data as UserProfile[] | null) || [];
    } catch {
      return null;
    }
  }, []);

  const loadPasswordRequests = useCallback(async () => {
    setLoadingPwdRequests(true);
    try {
      const { data, error } = await supabase
        .from("password_reset_requests")
        .select(
          "id, user_id, username, nickname, role, status, request_source, verify_attempts, max_verify_attempts, expires_at, created_at, reviewed_at, review_note"
        )
        .order("created_at", { ascending: false });
      if (error) throw error;
      if (mountedRef.current) {
        setPasswordRequests((data as PasswordResetRequestRecord[] | null) || []);
      }
    } catch (err: unknown) {
      console.warn("Load password reset requests failed:", err);
    } finally {
      if (mountedRef.current) {
        setLoadingPwdRequests(false);
      }
    }
  }, []);

  const loadSettings = useCallback(async () => {
    const { data } = await supabase
      .from("system_settings")
      .select(
        "max_students_limit, registration_enabled, announcement_enabled, announcement_text, announcement_type, announcement_link_text, announcement_link_url, announcement_updated_at"
      )
      .eq("id", 1)
      .maybeSingle();
    if (data && mountedRef.current) {
      const row = data as SystemAnnouncementRow & {
        max_students_limit?: number | null;
        registration_enabled?: boolean | null;
      };
      const s: AdminSettingsState = {
        maxStudentsLimit: Number(row.max_students_limit || 0),
        registrationEnabled: Boolean(row.registration_enabled),
      };
      setSettings(s);
      setServerSettings(s);

      const a: AdminAnnouncementState = {
        enabled: Boolean(row.announcement_enabled),
        text: row.announcement_text || "",
        type: normalizeAnnouncementType(row.announcement_type),
        linkText: row.announcement_link_text || "",
        linkUrl: row.announcement_link_url || "",
        updatedAt: row.announcement_updated_at || "",
      };
      setAnnouncementSettings(a);
      setServerAnnouncement(a);
    }
  }, []);

  useEffect(() => {
    mountedRef.current = true;
    setRoleLoadError(null);

    async function checkRole() {
      try {
        const {
          data: { session },
          error: sessionErr,
        } = await supabase.auth.getSession();
        if (sessionErr) throw sessionErr;
        const user = session?.user || null;
        if (!user) {
          router.replace("/login/");
          return;
        }
        if (!mountedRef.current) return;
        setCurrentUser(user);

        const { data, error: profileErr } = await supabase
          .from("profiles")
          .select("role")
          .eq("id", user.id)
          .maybeSingle();
        if (!mountedRef.current) return;
        if (profileErr) {
          throw profileErr;
        }

        const profileRole = (data as { role?: UserRole } | null)?.role;
        if (profileRole === "super_admin" || profileRole === "admin") {
          setCurrentRole(profileRole);
          if (profileRole === "super_admin") {
            await Promise.all([
              loadExams(),
              loadEditRequests(),
              loadUsers(),
              loadSettings(),
              loadPasswordRequests(),
            ]);
          } else {
            await Promise.all([loadExams(), loadEditRequests()]);
          }
        } else {
          setCurrentRole("student");
        }
      } catch (err: unknown) {
        if (mountedRef.current) {
          setRoleLoadError(getAdminErrorMessage(err, "网络波动，校验管理权限失败，请重试"));
        }
      }
    }

    void checkRole();
    return () => {
      mountedRef.current = false;
      if (noticeTimerRef.current) {
        clearTimeout(noticeTimerRef.current);
        noticeTimerRef.current = null;
      }
    };
  }, [router, roleCheckNonce, loadExams, loadEditRequests, loadUsers, loadSettings, loadPasswordRequests]);

  // Load pre-rendered analytics snapshot from Storage Bucket (0 DB CPU) for Super Admin
  useEffect(() => {
    if (currentRole !== "super_admin") return;

    fetchAnalyticsSnapshot().then(({ snapshot }) => {
      if (snapshot && mountedRef.current) setAnalyticsSnapshot(snapshot);
    });
  }, [currentRole]);

  const handleRefreshSnapshot = async () => {
    setIsRefreshingSnapshot(true);
    try {
      const snap = await refreshAnalyticsSnapshot();
      if (snap) {
        setAnalyticsSnapshot(snap);
        showNotification("success", "统计大盘快照已成功刷新至云端 Storage 桶！");
      }
    } catch (err: unknown) {
      showNotification("error", "刷新快照失败: " + getAdminErrorMessage(err, "未知错误"));
    } finally {
      setIsRefreshingSnapshot(false);
    }
  };

  const handleTogglePublish = async (exam: ExamRecord) => {
    const nextState = !exam.is_published;
    const { error } = await supabase.from("exams").update({ is_published: nextState }).eq("id", exam.id);
    if (!error) {
      loadExams();
      showNotification("success", nextState ? "试卷已公开上架" : "试卷已下架隐藏");
    } else {
      showNotification("error", error.message);
    }
  };

  const handleDeleteExam = async (exam: ExamRecord) => {
    if (currentRole === "super_admin") {
      if (!window.confirm(`确定要彻底删除试卷 "${exam.title}" 及其所有篇章和题目吗？`)) return;
      const { error } = await supabase.from("exams").delete().eq("id", exam.id);
      if (!error) {
        loadExams();
        showNotification("success", "试卷已彻底删除");
      } else {
        showNotification("error", error.message);
      }
    } else {
      if (!window.confirm(`确定要申请删除试卷 "${exam.title}" 吗？该操作需超级管理员批准后生效。`)) return;
      const { error } = await supabase.rpc("admin_request_exam_delete", {
        p_exam_id: exam.id,
      });
      if (!error) {
        loadExams();
        showNotification("success", "已提交删除申请，请等待超级管理员审批");
      } else {
        showNotification("error", error.message);
      }
    }
  };

  const inFlightApprovalRef = useRef<Set<string>>(new Set());

  const handleApprovalAction = async (examId: string, actionType: ExamApprovalActionType) => {
    if (inFlightApprovalRef.current.has(examId)) return;
    if (actionType === "approve_delete") {
      const ok = window.confirm(
        "⚠️ 危险操作确认：批准彻底删除将永久抹除该试卷及其全部篇章与试题，且无法通过普通撤销恢复。确定继续吗？"
      );
      if (!ok) return;
    }
    inFlightApprovalRef.current.add(examId);
    try {
      const { error } = await supabase.rpc("super_admin_handle_approval", {
        exam_id: examId,
        action_type: actionType,
      });
      if (error) throw error;
      loadExams();
      showNotification("success", "审批处理完成！");
    } catch (err: unknown) {
      showNotification("error", `审批失败: ${getAdminErrorMessage(err, "未知错误")}`);
    } finally {
      inFlightApprovalRef.current.delete(examId);
    }
  };

  const handleSetRole = async (targetUser: UserProfile, newRole: "student" | "admin") => {
    const roleName = newRole === "admin" ? "普通管理员" : "学员";
    if (!window.confirm(`确定将用户 ${targetUser.username} 的权限调整为【${roleName}】吗？`)) return;

    try {
      const { error } = await supabase.rpc("super_admin_set_user_role", {
        target_user_id: targetUser.id,
        new_role: newRole,
      });
      if (error) throw error;
      loadUsers();
      showNotification("success", `已将 ${targetUser.username} 的身份设为 ${roleName}`);
    } catch (err: unknown) {
      showNotification("error", `角色修改失败: ${getAdminErrorMessage(err, "未知错误")}`);
    }
  };

  const handleReviewPassword = async (
    requestId: string,
    approve: boolean,
    verificationCode?: string
  ): Promise<PasswordReviewOutcome> => {
    if (processingRequestIdsRef.current.has(requestId)) {
      return { success: false, message: "该审批请求正在处理中，请稍候" };
    }
    const defaultNote = approve ? "超级管理员审批通过" : "管理员驳回申请";
    const note = reviewNotes[requestId]?.trim() || defaultNote;
    processingRequestIdsRef.current.add(requestId);
    setProcessingRequestIds(new Set(processingRequestIdsRef.current));
    try {
      const { data, error } = await supabase.rpc("super_admin_review_password_reset", {
        request_id: requestId,
        approve,
        note,
        p_verification_code: approve ? (verificationCode?.trim() || null) : null,
      });
      if (error) throw error;
      const rpcRes = (data as PasswordReviewOutcome | null) ?? { success: true };
      await loadPasswordRequests();
      if (rpcRes.success === false) {
        const errMsg = rpcRes.message || "核验码校验未通过，请重试";
        showNotification("error", errMsg);
        return rpcRes;
      }
      showNotification(
        "success",
        rpcRes.message || (approve ? "已成功批准改密申请，新密码即刻生效！" : "已驳回该改密申请。")
      );
      return { ...rpcRes, success: true };
    } catch (err: unknown) {
      const msg = `审批处理失败: ${getAdminErrorMessage(err, "未知错误")}`;
      showNotification("error", msg);
      return { success: false, message: msg };
    } finally {
      processingRequestIdsRef.current.delete(requestId);
      if (mountedRef.current) {
        setProcessingRequestIds(new Set(processingRequestIdsRef.current));
      }
    }
  };

  const handleSaveSettings = async () => {
    if (isSettingsClean) {
      showNotification("success", "当前考务配额设置与云端一致，无需重复保存！");
      return;
    }
    setIsSavingSettings(true);
    try {
      const { error } = await supabase.rpc("super_admin_update_settings", {
        new_limit: settings.maxStudentsLimit,
        is_enabled: settings.registrationEnabled,
      });
      if (error) throw error;
      showNotification("success", "系统配额与注册设置已成功保存！");
      await loadSettings();
    } catch (err: unknown) {
      showNotification("error", `保存失败: ${getAdminErrorMessage(err, "未知错误")}`);
    } finally {
      setIsSavingSettings(false);
    }
  };

  const handleClearAnnouncement = async () => {
    if (!window.confirm("确定要一键清空并下架全站公告吗？\n下架后前台将立即清除置顶横幅及导航栏小喇叭提示。")) {
      return;
    }
    setIsSavingAnnouncement(true);
    try {
      const { error } = await supabase.rpc("super_admin_update_announcement", {
        p_enabled: false,
        p_text: "",
        p_type: "info",
        p_link_text: "",
        p_link_url: "",
      });
      if (error) throw error;
      setAnnouncementSettings(DEFAULT_ANNOUNCEMENT);
      showNotification("success", "全站公告已成功清空并下架！");
      loadSettings();
      window.dispatchEvent(new CustomEvent("enway_announcement_updated"));
    } catch (err: unknown) {
      showNotification("error", `清空下架失败: ${getAdminErrorMessage(err, "未知错误")}`);
    } finally {
      setIsSavingAnnouncement(false);
    }
  };

  const handleSaveAnnouncement = async () => {
    if (isAnnouncementClean) {
      showNotification("success", "当前全站公告与云端一致，无需重复发布！");
      return;
    }
    if (announcementSettings.enabled && !announcementSettings.text.trim()) {
      showNotification("error", "公告正文不能为空！无法发布开启中的全站公告。若需清空下架，请点击【一键清空并下架】。");
      return;
    }
    const rawLinkUrl = announcementSettings.linkUrl.trim();
    if (rawLinkUrl && !getSafeAnnouncementHref(rawLinkUrl)) {
      showNotification("error", "公告跳转链接格式无效，仅支持以 / 开头的站内路径或 http(s):// 外链。");
      return;
    }
    setIsSavingAnnouncement(true);
    try {
      const { error } = await supabase.rpc("super_admin_update_announcement", {
        p_enabled: announcementSettings.enabled,
        p_text: announcementSettings.text.trim(),
        p_type: announcementSettings.type,
        p_link_text: announcementSettings.linkText.trim(),
        p_link_url: rawLinkUrl,
      });
      if (error) throw error;
      showNotification("success", "全站公告已成功保存并同步！");
      await loadSettings();
      window.dispatchEvent(new CustomEvent("enway_announcement_updated"));
      if (announcementSettings.enabled && announcementSettings.text.trim()) {
        window.dispatchEvent(new CustomEvent("enway_reopen_announcement"));
      }
    } catch (err: unknown) {
      showNotification("error", `公告保存失败: ${getAdminErrorMessage(err, "未知错误")}`);
    } finally {
      setIsSavingAnnouncement(false);
    }
  };

  const lastNoticeRef = useRef<AdminNotice | null>(null);
  if (notice) lastNoticeRef.current = notice;
  const noticeTransition = useMountTransition(Boolean(notice), 190);
  const displayNotice = notice || lastNoticeRef.current;

  const lastEditingExamRef = useRef<ExamRecord | null>(null);
  if (editingExam) lastEditingExamRef.current = editingExam;
  const editModalTransition = useMountTransition(Boolean(editingExam), 180);
  const activeEditingExam = editingExam || lastEditingExamRef.current;

  const lastSnapshotExamRef = useRef<ExamRecord | null>(null);
  if (snapshotExam) lastSnapshotExamRef.current = snapshotExam;
  const snapshotModalTransition = useMountTransition(
    Boolean(currentRole === "super_admin" && snapshotExam),
    180
  );
  const activeSnapshotExam = snapshotExam || lastSnapshotExamRef.current;

  if (roleLoadError && currentRole === null) {
    return (
      <div className="max-w-md mx-auto py-16 text-center bg-surface rounded-2xl border border-border shadow-1 p-8">
        <div className="w-12 h-12 rounded-xl bg-warning-soft border border-warning/30 flex items-center justify-center mx-auto mb-3.5">
          <AlertCircle className="w-6 h-6 text-warning" />
        </div>
        <h2 className="text-base font-bold text-fg mb-1.5">权限校验暂时失败</h2>
        <p className="text-xs text-fg-muted mb-6">{roleLoadError}</p>
        <div className="flex items-center justify-center gap-2">
          <button
            type="button"
            onClick={() => setRoleCheckNonce((n) => n + 1)}
            className="px-4 py-2 bg-primary text-primary-fg hover:opacity-95 rounded-xl text-xs font-bold transition-opacity shadow-1"
          >
            重新校验权限
          </button>
          <Link
            href="/"
            className="px-4 py-2 bg-surface-2 text-fg hover:opacity-95 rounded-xl text-xs font-bold border border-border transition-opacity"
          >
            返回大厅
          </Link>
        </div>
      </div>
    );
  }

  if (currentRole === null) {
    return (
      <div className="py-20 text-center">
        <div className="w-10 h-10 border-4 border-primary border-t-transparent rounded-full animate-spin mx-auto mb-4" />
        <p className="text-fg-muted font-medium text-sm">正在验证管理权限...</p>
      </div>
    );
  }

  if (currentRole === "student") {
    return (
      <div className="max-w-md mx-auto py-16 text-center bg-surface rounded-2xl border border-border shadow-1 p-8">
        <div className="w-12 h-12 rounded-xl bg-danger-soft border border-danger/30 flex items-center justify-center mx-auto mb-3.5">
          <Shield className="w-6 h-6 text-danger" />
        </div>
        <h2 className="text-base font-bold text-fg mb-1.5">访问受限</h2>
        <p className="text-xs text-fg-muted mb-6">当前账号不是管理员，无法访问管理控制台。</p>
        <Link
          href="/"
          className="px-4 py-2 bg-primary text-primary-fg hover:opacity-95 rounded-xl text-xs font-bold transition-opacity shadow-1"
        >
          返回试卷大厅
        </Link>
      </div>
    );
  }

  const isSuperAdmin = currentRole === "super_admin";
  const pendingEditRequestsCount = editRequests.filter((r) => r.status === "pending").length;
  const totalPendingApprovalsCount = pendingExams.length + pendingEditRequestsCount;

  return (
    <div className="space-y-6 animate-in fade-in duration-150">
      {/* Floating Notice Toast (z-toast > z-modal so modal errors remain visible) */}
      {noticeTransition.mounted && displayNotice && (
        <div
          role="status"
          aria-live="polite"
          data-exiting={noticeTransition.exiting ? "true" : undefined}
          className={`fixed top-[calc(var(--nav-h)+0.75rem)] left-1/2 -translate-x-1/2 z-toast w-[calc(100%-2rem)] max-w-2xl p-3.5 rounded-xl border shadow-pop text-xs font-medium flex flex-wrap items-center justify-between gap-3 ${
            noticeTransition.exiting
              ? "animate-out fade-out slide-out-to-top-2 duration-180 pointer-events-none"
              : "animate-in fade-in slide-in-from-top-2 duration-200"
          } ${
            displayNotice.type === "success"
              ? "bg-success-soft border-success/30 text-success"
              : displayNotice.type === "warning"
                ? "bg-warning-soft border-warning/30 text-warning"
                : "bg-danger-soft border-danger/30 text-danger"
          }`}
        >
          <div className="flex items-center gap-2 min-w-0">
            {displayNotice.type === "success" ? (
              <CheckCircle2 className="w-4 h-4 shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 shrink-0" />
            )}
            <span className="break-words">{displayNotice.text}</span>
          </div>
          <div className="flex items-center gap-2 shrink-0 ml-auto">
            {displayNotice.actionLabel && displayNotice.onAction && (
              <button
                type="button"
                onClick={displayNotice.onAction}
                disabled={isSyncingCloudflare}
                className="px-3 py-1 rounded-lg bg-surface border border-current/25 font-bold text-xs hover:opacity-90 disabled:opacity-50 transition-opacity"
              >
                {isSyncingCloudflare ? "同步中..." : displayNotice.actionLabel}
              </button>
            )}
            <button
              type="button"
              onClick={() => setNotice(null)}
              aria-label="关闭通知"
              className="p-1 rounded-md opacity-70 hover:opacity-100 transition-opacity"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Admin Header */}
      <div className="relative overflow-hidden bg-surface bg-mesh p-6 sm:p-7 rounded-2xl border border-border shadow-card flex flex-col lg:flex-row lg:items-center justify-between gap-5 transition-colors duration-200">
        <div aria-hidden="true" className="absolute top-0 inset-x-0 h-[3px] bg-brand-wide" />
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-brand text-primary-fg shadow-brand flex items-center justify-center shrink-0">
            <Shield className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="px-2 py-0.5 rounded-sm text-[10px] font-bold bg-primary-soft text-primary-soft-fg border border-primary/25">
                {isSuperAdmin ? "超级管理中心" : "普通管理员工作台"}
              </span>
            </div>
            <h1 className="text-xl font-extrabold tracking-tight mt-1 text-fg">
              Enway 考务与真题题库控制台
            </h1>
            <p className="text-xs text-fg-muted mt-0.5">
              {isSuperAdmin
                ? "最高权限决策 · 试卷发布审批 · 学员密码统一维护 · 人数配额与考务授权"
                : "真题录入与试题维护 · 试卷公开上架需超级管理员审批确认"}
            </p>
          </div>
        </div>

        {/* Tab Controls */}
        <div className="flex items-center gap-1 p-1 bg-surface-2 border border-border rounded-xl overflow-x-auto no-scrollbar max-w-full">
          <button
            onClick={() => setActiveTab("exams")}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-[background-color,color] duration-150 ease-spring ${
              activeTab === "exams"
                ? "bg-brand text-primary-fg font-bold shadow-brand"
                : "text-fg-muted hover:text-fg"
            }`}
          >
            真题试卷 ({exams.length})
          </button>

          {isSuperAdmin ? (
            <>
              <button
                onClick={() => setActiveTab("approvals")}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-[background-color,color] duration-150 ease-spring flex items-center gap-1.5 ${
                  activeTab === "approvals"
                    ? "bg-brand text-primary-fg font-bold shadow-brand"
                    : "text-fg-muted hover:text-fg"
                }`}
              >
                <span>考务审批</span>
                {totalPendingApprovalsCount > 0 && (
                  <span className="px-1.5 py-0.5 bg-danger text-primary-fg text-[10px] font-bold rounded-full">
                    {totalPendingApprovalsCount}
                  </span>
                )}
              </button>

              <button
                onClick={() => setActiveTab("pwdApprovals")}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-[background-color,color] duration-150 ease-spring flex items-center gap-1.5 ${
                  activeTab === "pwdApprovals"
                    ? "bg-brand text-primary-fg font-bold shadow-brand"
                    : "text-fg-muted hover:text-fg"
                }`}
              >
                <KeyRound className="w-3.5 h-3.5" />
                <span>密码审批</span>
                {pendingPasswordRequests.length > 0 && (
                  <span className="px-1.5 py-0.5 bg-warning text-primary-fg text-[10px] font-bold rounded-full">
                    {pendingPasswordRequests.length}
                  </span>
                )}
              </button>
            </>
          ) : (
            <button
              onClick={() => setActiveTab("approvals")}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors flex items-center gap-1.5 ${
                activeTab === "approvals"
                  ? "bg-primary text-primary-fg font-bold shadow-1"
                  : "text-fg-muted hover:text-fg"
              }`}
            >
              <span>我的修改提案</span>
              {pendingEditRequestsCount > 0 && (
                <span className="px-1.5 py-0.5 bg-warning text-primary-fg text-[10px] font-bold rounded-full">
                  {pendingEditRequestsCount}
                </span>
              )}
            </button>
          )}

          <button
            onClick={() => setActiveTab("import")}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
              activeTab === "import"
                ? "bg-primary text-primary-fg font-bold shadow-1"
                : "text-fg-muted hover:text-fg"
            }`}
          >
            结构化导入
          </button>

          {isSuperAdmin && (
            <>
              <button
                onClick={() => setActiveTab("users")}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                  activeTab === "users"
                    ? "bg-primary text-primary-fg font-bold shadow-1"
                    : "text-fg-muted hover:text-fg"
                }`}
              >
                学员与考务 ({totalUsersCount || userList.length})
              </button>

              <button
                onClick={() => setActiveTab("settings")}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                  activeTab === "settings"
                    ? "bg-primary text-primary-fg font-bold shadow-1"
                    : "text-fg-muted hover:text-fg"
                }`}
              >
                考务配置与配额
              </button>
            </>
          )}
        </div>
      </div>

      <div key={activeTab} className="animate-tab-fade-in">
      {activeTab === "exams" && (
        <AdminExamsTab
          exams={exams}
          isSuperAdmin={isSuperAdmin}
          currentUserId={currentUser?.id}
          isSyncingCloudflare={isSyncingCloudflare}
          onManualSync={isSuperAdmin ? handleManualCloudflareSync : undefined}
          onOpenEdit={(exam) => setEditingExam(exam)}
          onOpenSnapshots={isSuperAdmin ? (exam) => setSnapshotExam(exam) : undefined}
          onTogglePublish={handleTogglePublish}
          onDeleteExam={handleDeleteExam}
          onSwitchToImport={() => setActiveTab("import")}
        />
      )}

      {activeTab === "approvals" && (
        <WidgetErrorBoundary fallbackTitle="审批与差异核对工作台">
          <AdminApprovalsTab
            isSuperAdmin={isSuperAdmin}
            pendingExams={pendingExams}
            editRequests={editRequests}
            onRefresh={() => {
              loadExams();
              loadEditRequests();
            }}
            onReloadAll={() => {
              loadExams();
              loadEditRequests();
            }}
            onApprovalAction={handleApprovalAction}
            onRetrySync={handleManualCloudflareSync}
            onNotify={showNotification}
          />
        </WidgetErrorBoundary>
      )}

      {isSuperAdmin && activeTab === "pwdApprovals" && (
        <AdminPasswordApprovalsTab
          passwordRequests={passwordRequests}
          loadingPwdRequests={loadingPwdRequests}
          reviewNotes={reviewNotes}
          processingRequestIds={processingRequestIds}
          onRefresh={loadPasswordRequests}
          onChangeReviewNote={(requestId, note) =>
            setReviewNotes((prev) => ({ ...prev, [requestId]: note }))
          }
          onReviewPassword={handleReviewPassword}
        />
      )}

      {activeTab === "import" && (
        <AdminImportTab
          currentRole={currentRole}
          currentUserId={currentUser?.id}
          onImported={loadExams}
          onNotify={showNotification}
        />
      )}

      {isSuperAdmin && activeTab === "users" && (
        <AdminUsersTab
          userList={userList}
          totalUsersCount={totalUsersCount}
          totalStudentsCount={totalStudentsCount}
          onlineCount={onlineCount}
          maxStudentsLimit={settings.maxStudentsLimit}
          pendingPasswordCount={pendingPasswordRequests.length}
          analyticsSnapshot={analyticsSnapshot}
          isRefreshingSnapshot={isRefreshingSnapshot}
          onRefreshSnapshot={handleRefreshSnapshot}
          onOpenPwdApprovals={() => setActiveTab("pwdApprovals")}
          onSetRole={handleSetRole}
          onSearchUsers={handleSearchUsers}
        />
      )}

      {isSuperAdmin && activeTab === "settings" && (
        <AdminSettingsTab
          totalUsersCount={totalStudentsCount}
          settings={settings}
          isSettingsClean={isSettingsClean}
          isSavingSettings={isSavingSettings}
          onChangeSettings={setSettings}
          onSaveSettings={handleSaveSettings}
          announcementSettings={announcementSettings}
          isAnnouncementClean={isAnnouncementClean}
          isSavingAnnouncement={isSavingAnnouncement}
          onChangeAnnouncement={setAnnouncementSettings}
          onSaveAnnouncement={handleSaveAnnouncement}
          onClearAnnouncement={handleClearAnnouncement}
          sentinelStats={sentinelStats}
          sentinelStatus={sentinelStatus}
          onResetSentinel={handleResetSentinel}
        />
      )}
      </div>

      {editModalTransition.mounted && activeEditingExam && (
        <AdminExamEditModal
          exam={activeEditingExam}
          exiting={editModalTransition.exiting}
          currentRole={currentRole}
          currentUserId={currentUser?.id}
          onClose={() => setEditingExam(null)}
          onSaved={() => {
            loadExams();
            loadEditRequests();
          }}
          onNotify={showNotification}
        />
      )}

      {snapshotModalTransition.mounted && activeSnapshotExam && (
        <AdminExamSnapshotsModal
          exam={activeSnapshotExam}
          exiting={snapshotModalTransition.exiting}
          onClose={() => setSnapshotExam(null)}
          onRestored={() => {
            loadExams();
            loadEditRequests();
          }}
          onRetrySync={handleManualCloudflareSync}
          onNotify={showNotification}
        />
      )}
    </div>
  );
}
