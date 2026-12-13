"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import Link from "next/link";
import dynamic from "next/dynamic";
import { supabase } from "@/lib/supabase";
import { sanitizeClientErrorMessage } from "@/lib/errorSanitizer";
import {
  getLocalState,
  subscribeLocalState,
  buildCloudBackupDataV2,
  summarizeCloudBackupDataV2,
  computeLocalBackupHashV2,
  getLastSyncedCloudHash,
  getLastLocalUserId,
  uploadBackupToCloud,
  downloadBackupFromCloud,
  smartSyncWithCloud,
  fetchCloudBackupInfo,
  classifyCloudSyncStatus,
  reconcileLearningState,
  setLastReconcileTimestamp,
  type LocalLearningState,
  type CloudBackupInfo,
  type CloudSyncStatus,
  type UploadBackupOptions,
} from "@/lib/storage";
import type { User as AuthUser } from "@supabase/supabase-js";
import type { PasswordResetRequestRecord, UserProfile } from "@/types/user";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Skeleton } from "@/components/ui/Feedback";
import { Input } from "@/components/ui/Field";
import { CountUp } from "@/components/motion/CountUp";
import { useMountTransition } from "@/components/motion/useMountTransition";
import { ProfileSecuritySection } from "@/components/profile/ProfileSecuritySection";
import {
  CloudUpload,
  CloudDownload,
  CheckCircle2,
  AlertTriangle,
  Database,
  Edit2,
  Save,
  RotateCcw,
  ShieldCheck,
  Loader2,
  Info,
  X,
  RefreshCw,
  ChevronDown,
  Settings,
} from "lucide-react";

const ProfileModals = dynamic(
  () => import("@/components/profile/ProfileModals").then((m) => m.ProfileModals),
  { ssr: false }
);

type ProfileSectionTab = "archive" | "security";

function getErrorMessage(err: unknown, fallback: string): string {
  if (err instanceof Error && err.message) return err.message;
  if (typeof err === "object" && err !== null && "message" in err) {
    const msg = (err as { message?: unknown }).message;
    if (typeof msg === "string" && msg) return msg;
  }
  return fallback;
}

export default function ProfilePage() {
  const [initialLoading, setInitialLoading] = useState(true);
  const [activeSection, setActiveSection] = useState<ProfileSectionTab>("archive");
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [user, setUser] = useState<AuthUser | null>(null);
  const [localState, setLocalState] = useState<LocalLearningState | null>(null);
  const [localSummary, setLocalSummary] = useState({
    practiceExamsCount: 0,
    practiceAnsweredCount: 0,
    examDraftsCount: 0,
    examsCount: 0,
    mistakesCount: 0,
    vocabCount: 0,
    favoritesCount: 0,
    highlightsCount: 0,
  });
  const [cloudInfo, setCloudInfo] = useState<CloudBackupInfo | null>(null);
  const [localHash, setLocalHash] = useState<string>("");
  const [lastSyncedHash, setLastSyncedHash] = useState<string | null>(null);

  const syncStatus: CloudSyncStatus = classifyCloudSyncStatus({
    localHash,
    localSummary,
    cloudInfo,
    lastSyncedHash,
  });
  const isLegacyV1 = syncStatus === "legacy_v1";
  const isDataIdentical = syncStatus === "synced";

  const [isEditingNick, setIsEditingNick] = useState(false);
  const [nicknameInput, setNicknameInput] = useState("");
  const [activePwdRequest, setActivePwdRequest] =
    useState<PasswordResetRequestRecord | null>(null);

  const [uploading, setUploading] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [smartSyncing, setSmartSyncing] = useState(false);
  const [reconciling, setReconciling] = useState(false);
  const [showAdvancedSync, setShowAdvancedSync] = useState(false);
  const [confirmAction, setConfirmAction] = useState<
    null | "upload" | "force_upload" | "download"
  >(null);
  const [restoreMode, setRestoreMode] = useState<"merge" | "overwrite">("merge");
  const [conflictCloudInfo, setConflictCloudInfo] = useState<CloudBackupInfo | null>(null);
  const [syncStatusMsg, setSyncStatusMsg] = useState<{
    tone: "success" | "info" | "error";
    text: string;
    time: string;
  } | null>(null);
  const [toast, setToast] = useState<{
    tone: "success" | "info" | "error";
    text: string;
  } | null>(null);
  const [notice, setNotice] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);
  const [hasOpenedProfileModals, setHasOpenedProfileModals] = useState(false);
  const [loginSyncWarning, setLoginSyncWarning] = useState<string | null>(null);

  const mountedRef = useRef(true);
  const noticeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const snapshotDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const snapshotSeqRef = useRef(0);
  const loadSeqRef = useRef(0);
  const cloudInfoSeqRef = useRef(0);
  const opInFlightRef = useRef(false);
  const lastFocusRefreshRef = useRef(0);
  const savingNickRef = useRef(false);
  const lastToastRef = useRef<{
    tone: "success" | "info" | "error";
    text: string;
  } | null>(null);
  if (toast) lastToastRef.current = toast;
  const toastTransition = useMountTransition(Boolean(toast), 190);
  const displayToast = toast || lastToastRef.current;

  useEffect(() => {
    if (confirmAction !== null || conflictCloudInfo !== null) {
      setHasOpenedProfileModals(true);
    }
  }, [confirmAction, conflictCloudInfo]);

  // Support deep link /profile#security (e.g. from Navbar notification alert or /settings)
  useEffect(() => {
    const applyHash = () => {
      if (typeof window === "undefined") return;
      if (window.location.hash === "#security") {
        setActiveSection("security");
      } else if (window.location.hash === "#archive") {
        setActiveSection("archive");
      }
    };
    applyHash();
    window.addEventListener("hashchange", applyHash);
    return () => window.removeEventListener("hashchange", applyHash);
  }, []);

  const isSyncBusy = uploading || downloading || smartSyncing || reconciling;
  const isPwdReqExpired = Boolean(
    activePwdRequest?.expires_at &&
      Number.isFinite(Date.parse(activePwdRequest.expires_at)) &&
      Date.parse(activePwdRequest.expires_at) <= Date.now()
  );
  const hasUnauthResetAlert = Boolean(
    activePwdRequest?.status === "pending" &&
      activePwdRequest.request_source === "unauthenticated" &&
      !isPwdReqExpired
  );

  const showTimedNotice = useCallback(
    (type: "success" | "error", text: string, durationMs = 4500) => {
      if (!mountedRef.current) return;
      if (noticeTimerRef.current !== null) {
        clearTimeout(noticeTimerRef.current);
      }
      setNotice({ type, text });
      noticeTimerRef.current = setTimeout(() => {
        noticeTimerRef.current = null;
        if (mountedRef.current) setNotice(null);
      }, durationMs);
    },
    []
  );

  const showSyncFeedback = useCallback(
    (tone: "success" | "info" | "error", text: string, durationMs = 5000) => {
      if (!mountedRef.current) return;
      const nowStr = new Date().toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
      });
      setSyncStatusMsg({ tone, text, time: nowStr });
      if (toastTimerRef.current !== null) {
        clearTimeout(toastTimerRef.current);
      }
      setToast({ tone, text });
      toastTimerRef.current = setTimeout(() => {
        toastTimerRef.current = null;
        if (mountedRef.current) setToast(null);
      }, durationMs);
      showTimedNotice(tone === "error" ? "error" : "success", text, durationMs);
    },
    [showTimedNotice]
  );

  const refreshLocalSnapshot = useCallback(async (uidOverride?: string | null) => {
    const seq = ++snapshotSeqRef.current;
    const lState = getLocalState();
    const backupData = buildCloudBackupDataV2(lState);
    const summary = summarizeCloudBackupDataV2(backupData);
    const activeUid = uidOverride ?? getLastLocalUserId();
    const syncedHash = activeUid ? getLastSyncedCloudHash(activeUid) : null;
    if (mountedRef.current) {
      setLocalState(lState);
      setLocalSummary(summary);
      setLastSyncedHash(syncedHash);
    }
    const hash = await computeLocalBackupHashV2(lState, backupData.highlights);
    if (mountedRef.current && seq === snapshotSeqRef.current) {
      setLocalHash(hash);
    }
  }, []);

  const loadPasswordResetRequest = useCallback(async (userId: string) => {
    try {
      const { data } = await supabase
        .from("password_reset_requests")
        .select("id, status, request_source, expires_at, created_at, reviewed_at, review_note")
        .eq("user_id", userId)
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();
      if (mountedRef.current) {
        setActivePwdRequest((data as PasswordResetRequestRecord | null) || null);
      }
    } catch (err) {
      console.warn("Load password reset request failed:", err);
    }
  }, []);

  const loadProfileAndStats = useCallback(async () => {
    const seq = ++loadSeqRef.current;
    const {
      data: { session },
    } = await supabase.auth.getSession();
    const currentUser = session?.user || null;
    if (!mountedRef.current || seq !== loadSeqRef.current) return;
    setUser(currentUser);
    if (currentUser) {
      const { data } = await supabase
        .from("profiles")
        .select("id, username, nickname, role, created_at, last_active_at")
        .eq("id", currentUser.id)
        .maybeSingle();
      if (!mountedRef.current || seq !== loadSeqRef.current) return;
      if (data) {
        setProfile(data as UserProfile);
        if (data.nickname) setNicknameInput(data.nickname);
      }
      await loadPasswordResetRequest(currentUser.id);
    } else {
      setProfile(null);
    }
    await refreshLocalSnapshot(currentUser?.id ?? null);
    const cloudSeq = ++cloudInfoSeqRef.current;
    const cInfo = await fetchCloudBackupInfo();
    if (mountedRef.current && cloudSeq === cloudInfoSeqRef.current) {
      setCloudInfo(cInfo);
    }
  }, [loadPasswordResetRequest, refreshLocalSnapshot]);

  useEffect(() => {
    mountedRef.current = true;
    let cancelled = false;

    try {
      const warn = sessionStorage.getItem("enway_login_sync_warning");
      if (warn) setLoginSyncWarning(warn);
    } catch {}

    (async () => {
      try {
        await loadProfileAndStats();
      } catch (err) {
        console.warn("Initial profile load error:", err);
      } finally {
        if (!cancelled && mountedRef.current) {
          setInitialLoading(false);
        }
      }
    })();

    const unsubscribe = subscribeLocalState(() => {
      if (snapshotDebounceRef.current !== null) {
        clearTimeout(snapshotDebounceRef.current);
      }
      snapshotDebounceRef.current = setTimeout(() => {
        snapshotDebounceRef.current = null;
        if (mountedRef.current) {
          void refreshLocalSnapshot();
        }
      }, 150);
    });

    const {
      data: { subscription: authSub },
    } = supabase.auth.onAuthStateChange((event) => {
      if (!mountedRef.current) return;
      if (event === "SIGNED_IN" || event === "SIGNED_OUT" || event === "USER_UPDATED") {
        void loadProfileAndStats();
      }
    });

    const handleFocusRefresh = () => {
      if (!mountedRef.current || opInFlightRef.current) return;
      const now = Date.now();
      if (now - lastFocusRefreshRef.current < 10_000) return;
      lastFocusRefreshRef.current = now;
      const cloudSeq = ++cloudInfoSeqRef.current;
      void fetchCloudBackupInfo().then((cInfo) => {
        if (mountedRef.current && cloudSeq === cloudInfoSeqRef.current) {
          setCloudInfo(cInfo);
        }
      });
    };
    window.addEventListener("focus", handleFocusRefresh);

    return () => {
      cancelled = true;
      mountedRef.current = false;
      unsubscribe();
      authSub.unsubscribe();
      window.removeEventListener("focus", handleFocusRefresh);
      if (noticeTimerRef.current !== null) {
        clearTimeout(noticeTimerRef.current);
        noticeTimerRef.current = null;
      }
      if (toastTimerRef.current !== null) {
        clearTimeout(toastTimerRef.current);
        toastTimerRef.current = null;
      }
      if (snapshotDebounceRef.current !== null) {
        clearTimeout(snapshotDebounceRef.current);
        snapshotDebounceRef.current = null;
      }
    };
  }, [loadProfileAndStats, refreshLocalSnapshot]);

  const handleUpdateNickname = async () => {
    if (savingNickRef.current || !profile || !nicknameInput.trim()) return;
    savingNickRef.current = true;
    try {
      const nextNick = nicknameInput.trim().slice(0, 32);
      const { error } = await supabase
        .from("profiles")
        .update({ nickname: nextNick, updated_at: new Date().toISOString() })
        .eq("id", profile.id);
      if (error) {
        showTimedNotice(
          "error",
          sanitizeClientErrorMessage(error, "修改昵称失败，请稍后重试"),
          3500
        );
        return;
      }
      setProfile((prev) => (prev ? { ...prev, nickname: nextNick } : prev));
      setIsEditingNick(false);
      window.dispatchEvent(new Event("enway_profile_updated"));
      showTimedNotice("success", "昵称修改成功", 2500);
    } finally {
      savingNickRef.current = false;
    }
  };

  const executeUploadBackup = useCallback(
    async (options?: UploadBackupOptions) => {
      if (opInFlightRef.current || isSyncBusy) return;
      opInFlightRef.current = true;
      setUploading(true);
      setNotice(null);
      try {
        const res = await uploadBackupToCloud({
          onConflict: "prompt",
          ...options,
        });
        if (res.conflict) {
          if (mountedRef.current) {
            setConflictCloudInfo(res.cloudInfo || cloudInfo);
            if (res.cloudInfo) setCloudInfo(res.cloudInfo);
          }
          return;
        }
        if (res.success) {
          try {
            sessionStorage.removeItem("enway_login_sync_warning");
            window.dispatchEvent(new CustomEvent("enway_sync_warning_updated"));
          } catch {}
          if (mountedRef.current) setLoginSyncWarning(null);
          await loadProfileAndStats();
          if (res.isIdentical && !options?.force) {
            showSyncFeedback(
              "info",
              res.message || "本地与云端存档一致，无需重复上传",
              4500
            );
          } else {
            showSyncFeedback(
              "success",
              res.message || "学习数据已备份至云端",
              4500
            );
          }
        } else {
          showSyncFeedback("error", res.error || "上传备份失败，请稍后重试", 5500);
        }
      } catch (err: unknown) {
        showSyncFeedback(
          "error",
          `云端备份发生异常：${getErrorMessage(err, "请检查网络或登录后重试")}`,
          5500
        );
      } finally {
        opInFlightRef.current = false;
        if (mountedRef.current) setUploading(false);
      }
    },
    [cloudInfo, isSyncBusy, loadProfileAndStats, showSyncFeedback]
  );

  const executeDownloadBackup = useCallback(
    async (mode: "merge" | "overwrite") => {
      if (opInFlightRef.current || isSyncBusy) return;
      opInFlightRef.current = true;
      setDownloading(true);
      setNotice(null);
      try {
        const res = await downloadBackupFromCloud({ mode });
        if (res.legacyV1) {
          await loadProfileAndStats();
          showSyncFeedback(
            "info",
            res.error || "旧版存档已停用，点击主按钮即可升级并重新备份",
            6000
          );
          return;
        }
        if (res.success) {
          try {
            sessionStorage.removeItem("enway_login_sync_warning");
            window.dispatchEvent(new CustomEvent("enway_sync_warning_updated"));
          } catch {}
          if (mountedRef.current) setLoginSyncWarning(null);
          if (res.isIdentical) {
            showSyncFeedback(
              "info",
              res.message || "本地数据与云端存档完全一致，无需重复恢复！",
              4000
            );
          } else {
            const recon = await reconcileLearningState();
            if (recon.completed && user?.id) {
              setLastReconcileTimestamp(user.id, Date.now());
            }
            const baseMsg =
              mode === "overwrite"
                ? "已用云端存档覆盖本机数据"
                : "已将云端存档与本机数据合并";
            if (!recon.completed) {
              showSyncFeedback(
                "info",
                `${baseMsg}（题库校对未完成，已安全保留记录）`,
                5000
              );
            } else if (recon.hasChanges) {
              showSyncFeedback("success", `${baseMsg}，并${recon.summaryText}`, 5000);
            } else {
              showSyncFeedback("success", `${baseMsg}！`, 4500);
            }
          }
          await loadProfileAndStats();
        } else {
          showSyncFeedback("error", res.error || "下载恢复失败，请稍后重试", 5500);
        }
      } catch (err: unknown) {
        showSyncFeedback(
          "error",
          `从云端恢复发生异常：${getErrorMessage(err, "请检查网络或登录后重试")}`,
          5500
        );
      } finally {
        opInFlightRef.current = false;
        if (mountedRef.current) setDownloading(false);
      }
    },
    [isSyncBusy, loadProfileAndStats, showSyncFeedback, user?.id]
  );

  const handleSmartSync = useCallback(async () => {
    if (opInFlightRef.current || isSyncBusy) return;
    opInFlightRef.current = true;
    setSmartSyncing(true);
    setNotice(null);
    try {
      const res = await smartSyncWithCloud();
      if (res.conflict) {
        if (mountedRef.current) {
          setConflictCloudInfo(res.cloudInfo || cloudInfo);
          if (res.cloudInfo) setCloudInfo(res.cloudInfo);
        }
        return;
      }
      if (res.success) {
        try {
          sessionStorage.removeItem("enway_login_sync_warning");
          window.dispatchEvent(new CustomEvent("enway_sync_warning_updated"));
        } catch {}
        if (mountedRef.current) setLoginSyncWarning(null);

        if (res.isIdentical) {
          await loadProfileAndStats();
          showSyncFeedback(
            "info",
            res.message || "本机与云端存档一致，无需同步",
            4000
          );
        } else if (res.direction === "download" || res.direction === "merge_push" || res.merged) {
          const recon = await reconcileLearningState();
          if (recon.completed && user?.id) {
            setLastReconcileTimestamp(user.id, Date.now());
          }
          await loadProfileAndStats();
          const baseMsg =
            res.message ||
            (res.direction === "download"
              ? "已从云端同步最新学习进度"
              : "已双向合并并同步至云端存档");
          if (recon.completed && recon.hasChanges) {
            showSyncFeedback("success", `${baseMsg}，并${recon.summaryText}`, 5000);
          } else {
            showSyncFeedback("success", baseMsg, 4500);
          }
        } else {
          await loadProfileAndStats();
          showSyncFeedback(
            "success",
            res.message || "本地学习数据已备份至云端存档",
            4500
          );
        }
      } else {
        showSyncFeedback("error", res.error || "智能同步失败，请稍后重试", 5500);
      }
    } catch (err: unknown) {
      showSyncFeedback(
        "error",
        sanitizeClientErrorMessage(err, "同步失败，请检查网络或登录后重试"),
        5500
      );
    } finally {
      opInFlightRef.current = false;
      if (mountedRef.current) setSmartSyncing(false);
    }
  }, [cloudInfo, isSyncBusy, loadProfileAndStats, showSyncFeedback, user?.id]);

  const handleDownloadBackup = () => {
    if (opInFlightRef.current || isSyncBusy) return;
    if (isLegacyV1) {
      showSyncFeedback(
        "info",
        "旧版存档格式已停用，点击「升级云端存档」即可覆盖升级",
        5000
      );
      return;
    }
    if (isDataIdentical) {
      showSyncFeedback("info", "本地数据与云端存档完全一致，无需重复恢复！", 4000);
      return;
    }
    setRestoreMode("merge");
    setConfirmAction("download");
  };

  const handleReconcile = async () => {
    if (opInFlightRef.current || isSyncBusy) return;
    opInFlightRef.current = true;
    setReconciling(true);
    setNotice(null);
    try {
      const recon = await reconcileLearningState();
      if (recon.completed && user?.id) {
        setLastReconcileTimestamp(user.id, Date.now());
      }
      await refreshLocalSnapshot(user?.id ?? null);
      const cloudSeq = ++cloudInfoSeqRef.current;
      const cInfo = await fetchCloudBackupInfo();
      if (mountedRef.current && cloudSeq === cloudInfoSeqRef.current) setCloudInfo(cInfo);
      if (!recon.completed) {
        showSyncFeedback(
          "error",
          recon.summaryText || "校对未完成，已安全保留本地学习记录",
          5000
        );
      } else if (recon.hasChanges) {
        showSyncFeedback("success", recon.summaryText, 5000);
      } else {
        showSyncFeedback(
          "success",
          "存档数据完美吻合，无任何已下架题目或待修正项！",
          4000
        );
      }
    } catch (e: unknown) {
      showSyncFeedback("error", `校对失败: ${getErrorMessage(e, "未知错误")}`, 5000);
    } finally {
      opInFlightRef.current = false;
      if (mountedRef.current) setReconciling(false);
    }
  };

  const switchSection = (tab: ProfileSectionTab) => {
    setActiveSection(tab);
    if (typeof window !== "undefined") {
      try {
        window.history.replaceState(null, "", `#${tab}`);
      } catch {}
    }
  };

  if (initialLoading) {
    return (
      <div
        aria-busy="true"
        aria-label="正在加载个人中心数据"
        className="max-w-4xl mx-auto space-y-6 sm:space-y-7"
      >
        <Card className="p-6 sm:p-7 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <Skeleton className="w-16 h-16 rounded-2xl shrink-0" />
            <div className="space-y-2">
              <Skeleton className="w-36 h-5" />
              <Skeleton className="w-48 h-3.5" />
            </div>
          </div>
          <Skeleton className="w-28 h-9 rounded-xl" />
        </Card>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
          {[0, 1, 2, 3].map((i) => (
            <Card key={i} className="p-5 flex flex-col items-center space-y-2">
              <Skeleton className="w-16 h-3" />
              <Skeleton className="w-10 h-7" />
              <Skeleton className="w-20 h-2.5" />
            </Card>
          ))}
        </div>

        <Card className="p-6 sm:p-8 space-y-4">
          <Skeleton className="w-48 h-5" />
          <Skeleton className="w-full h-32 rounded-xl" />
        </Card>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto space-y-6 sm:space-y-7 animate-in fade-in duration-150">
      {notice && (
        <div
          className={`p-3.5 rounded-2xl flex items-center gap-2.5 text-xs sm:text-sm font-semibold border animate-in fade-in duration-150 ${
            notice.type === "success"
              ? "bg-success-soft border-success/30 text-success"
              : "bg-danger-soft border-danger/30 text-danger"
          }`}
        >
          {notice.type === "success" ? (
            <CheckCircle2 className="w-4 h-4 shrink-0" />
          ) : (
            <AlertTriangle className="w-4 h-4 shrink-0" />
          )}
          <span>{notice.text}</span>
        </div>
      )}

      {/* Top Intrusion Alert if an unauthenticated forgot-password request is pending */}
      {hasUnauthResetAlert && activeSection !== "security" && (
        <div className="p-4 rounded-2xl bg-danger-soft border border-danger/40 text-danger text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
            <div>
              <p className="font-bold">安全预警：检测到未登录状态下发起的忘记密码重置申请</p>
              <p className="opacity-90 mt-0.5">
                若非您本人操作，请立即前往「账号安全」撤回申请并修改密码。
              </p>
            </div>
          </div>
          <Button
            type="button"
            variant="danger"
            size="sm"
            onClick={() => switchSection("security")}
            className="shrink-0"
          >
            立即处理
          </Button>
        </div>
      )}

      {/* Vivid Identity Hero Banner with Settings Shortcut */}
      <Card className="relative overflow-hidden p-6 sm:p-7 bg-brand text-primary-fg border-transparent shadow-brand">
        <div
          aria-hidden="true"
          className="orb orb-sky decor-loop animate-float-slow w-52 h-52 -top-16 -right-12"
        />
        <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="w-16 h-16 rounded-2xl bg-surface/20 backdrop-blur-md border border-primary-fg/30 text-primary-fg flex items-center justify-center text-2xl font-extrabold shadow-1 shrink-0 animate-pop">
              {profile?.nickname?.[0] || profile?.username?.[0] || "U"}
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2 min-w-0">
                {!isEditingNick ? (
                  <>
                    <h2 className="text-xl font-extrabold tracking-tight truncate">
                      {profile?.nickname || profile?.username}
                    </h2>
                    <button
                      type="button"
                      onClick={() => setIsEditingNick(true)}
                      className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center text-primary-fg/80 hover:text-primary-fg hover:bg-surface/15 p-1.5 rounded-lg transition-colors shrink-0"
                      title="修改昵称"
                      aria-label="修改昵称"
                    >
                      <Edit2 className="w-3.5 h-3.5" />
                    </button>
                  </>
                ) : (
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Input
                      compact
                      type="text"
                      maxLength={32}
                      value={nicknameInput}
                      onChange={(e) => setNicknameInput(e.target.value)}
                      className="h-8 text-xs font-bold flex-1 min-w-[120px] sm:flex-initial sm:w-40 bg-surface text-fg"
                    />
                    <Button variant="secondary" size="sm" onClick={handleUpdateNickname}>
                      <Save className="w-3.5 h-3.5" />
                    </Button>
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => setIsEditingNick(false)}
                    >
                      取消
                    </Button>
                  </div>
                )}
              </div>

              <div className="flex items-center gap-2 mt-1.5 flex-wrap">
                <span className="text-xs opacity-90 font-mono">
                  账号：<strong>{profile?.username}</strong>
                </span>
                <span className="inline-flex items-center px-2 py-0.5 rounded-sm text-[11px] font-bold bg-surface/20 border border-primary-fg/25">
                  {profile?.role === "super_admin"
                    ? "超级管理员"
                    : profile?.role === "admin"
                      ? "管理员"
                      : "学员"}
                </span>
              </div>
            </div>
          </div>

          <div className="flex sm:flex-col items-center sm:items-end justify-between gap-2 shrink-0">
            <Link
              href="/settings"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-surface/20 hover:bg-surface/30 border border-primary-fg/25 text-xs font-bold text-primary-fg transition-colors backdrop-blur-sm"
            >
              <Settings className="w-3.5 h-3.5" />
              <span>设置</span>
            </Link>
            <div className="text-[11px] opacity-85 font-mono tabular-nums">
              注册于{" "}
              {profile?.created_at && Number.isFinite(Date.parse(profile.created_at))
                ? new Date(profile.created_at).toLocaleDateString()
                : "--"}
            </div>
          </div>
        </div>
      </Card>

      {/* Local Data Stats (4 Compact Metric Cards) */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
        <Card
          accent="coral"
          interactive
          className="p-4 sm:p-5 text-center stagger-item"
          style={{ "--i": 0 } as React.CSSProperties}
        >
          <span className="text-xs text-fg-subtle block font-semibold">待复习错题</span>
          <CountUp
            value={localState?.mistakes.filter((m) => !m.isMastered).length || 0}
            className="text-2xl font-extrabold text-accent-coral-strong mt-1 block"
          />
          <span className="text-[10px] text-fg-subtle">
            已掌握 {localState?.mistakes.filter((m) => m.isMastered).length || 0} 道
          </span>
        </Card>
        <Card
          accent="sky"
          interactive
          className="p-4 sm:p-5 text-center stagger-item"
          style={{ "--i": 1 } as React.CSSProperties}
        >
          <span className="text-xs text-fg-subtle block font-semibold">已存生词</span>
          <CountUp
            value={localState?.vocabulary.length || 0}
            className="text-2xl font-extrabold text-accent-sky-strong mt-1 block"
          />
        </Card>
        <Card
          accent="violet"
          interactive
          className="p-4 sm:p-5 text-center stagger-item"
          style={{ "--i": 2 } as React.CSSProperties}
        >
          <span className="text-xs text-fg-subtle block font-semibold">收藏题目</span>
          <CountUp
            value={localState?.favorites.length || 0}
            className="text-2xl font-extrabold text-accent-violet-strong mt-1 block"
          />
        </Card>
        <Card
          accent="lime"
          interactive
          className="p-4 sm:p-5 text-center stagger-item"
          style={{ "--i": 3 } as React.CSSProperties}
        >
          <span className="text-xs text-fg-subtle block font-semibold">已完成模考</span>
          <CountUp
            value={Object.keys(localState?.examResults || {}).length}
            className="text-2xl font-extrabold text-accent-lime-strong mt-1 block"
          />
        </Card>
      </div>

      {/* Clean 2-Section Segmented Switcher (Cloud Archive vs Account Security) */}
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div
          role="tablist"
          aria-label="个人中心功能分区"
          className="w-full sm:w-auto grid grid-cols-2 sm:inline-flex items-center gap-1 p-1 bg-surface-2 border border-border rounded-xl shadow-1"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeSection === "archive"}
            onClick={() => switchSection("archive")}
            className={`min-h-[38px] px-3 sm:px-4 py-2 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition-[background-color,color] duration-150 ${
              activeSection === "archive"
                ? "bg-brand text-primary-fg shadow-brand"
                : "text-fg-muted hover:text-fg"
            }`}
          >
            <Database className="w-3.5 h-3.5 shrink-0" />
            <span>云端同步</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeSection === "security"}
            onClick={() => switchSection("security")}
            className={`relative min-h-[38px] px-3 sm:px-4 py-2 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition-[background-color,color] duration-150 ${
              activeSection === "security"
                ? "bg-brand text-primary-fg shadow-brand"
                : "text-fg-muted hover:text-fg"
            }`}
          >
            <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
            <span>账号与安全</span>
            {hasUnauthResetAlert && (
              <span
                aria-label="存在安全预警"
                className="w-2 h-2 rounded-full bg-danger ring-2 ring-surface"
              />
            )}
          </button>
        </div>
      </div>

      {/* Section 1: Cloud Archive & Sync */}
      {activeSection === "archive" && (
        <div key="archive" className="animate-in fade-in duration-150">
          <Card accent="brand" className="p-4 sm:p-7 space-y-5">
            <div className="flex items-center gap-3 pb-4 border-b border-border">
              <div className="w-10 h-10 rounded-xl bg-surface-2 border border-border text-primary flex items-center justify-center shrink-0">
                <Database className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <h3 className="text-base font-bold text-fg">云端同步</h3>
                <p className="text-xs text-fg-subtle mt-0.5">
                  跨设备自动合并学习进度、错题与生词
                </p>
              </div>
            </div>

            <div className="p-3 sm:p-4 rounded-xl bg-surface-2/80 border border-border space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-xs font-bold text-fg">同步状态：</span>
                    <Badge
                      tone={
                        syncStatus === "synced"
                          ? "success"
                          : syncStatus === "cloud_ahead" ||
                              syncStatus === "local_empty_cloud_has_data"
                            ? "info"
                            : syncStatus === "error"
                              ? "danger"
                              : syncStatus === "no_cloud"
                                ? "neutral"
                                : "warning"
                      }
                    >
                      {syncStatus === "synced"
                        ? "已与云端一致"
                        : syncStatus === "local_ahead"
                          ? "本机有新改动"
                          : syncStatus === "cloud_ahead"
                            ? "云端有新进度"
                            : syncStatus === "diverged"
                              ? "双端均有更新"
                              : syncStatus === "local_empty_cloud_has_data"
                                ? "本机暂无数据 · 云端有存档"
                                : syncStatus === "legacy_v1"
                                  ? "检测到旧版存档（需升级）"
                                  : syncStatus === "error"
                                    ? "云端状态异常"
                                    : "尚未创建云端存档"}
                    </Badge>
                  </div>
                  <p className="text-xs text-fg-muted">
                    {syncStatus === "error" ? (
                      <span className="text-danger">
                        获取云端状态失败：{cloudInfo?.error}，请稍后重试。
                      </span>
                    ) : cloudInfo?.exists ? (
                      <>
                        上次同步：
                        <span className="font-mono tabular-nums">
                          {cloudInfo.updatedAt &&
                          Number.isFinite(Date.parse(cloudInfo.updatedAt))
                            ? new Date(cloudInfo.updatedAt).toLocaleString()
                            : "--"}
                        </span>
                        {syncStatus === "local_empty_cloud_has_data" && (
                          <span className="ml-1.5 text-primary font-semibold">
                            · 可一键从云端恢复
                          </span>
                        )}
                        {syncStatus === "cloud_ahead" && (
                          <span className="ml-1.5 text-primary font-semibold">
                            · 可直接拉取最新进度
                          </span>
                        )}
                        {syncStatus === "diverged" && (
                          <span className="ml-1.5 text-warning font-semibold">
                            · 点击同步自动合并双端进度
                          </span>
                        )}
                      </>
                    ) : (
                      "点击右侧按钮即可将本机学习进度备份到云端。"
                    )}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <Button
                    size="sm"
                    onClick={handleSmartSync}
                    disabled={isSyncBusy || isDataIdentical}
                  >
                    {smartSyncing || uploading || downloading ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : syncStatus === "synced" ? (
                      <CheckCircle2 className="w-3.5 h-3.5" />
                    ) : syncStatus === "cloud_ahead" ||
                      syncStatus === "local_empty_cloud_has_data" ? (
                      <CloudDownload className="w-3.5 h-3.5" />
                    ) : syncStatus === "diverged" ? (
                      <RefreshCw className="w-3.5 h-3.5" />
                    ) : (
                      <CloudUpload className="w-3.5 h-3.5" />
                    )}
                    <span>
                      {smartSyncing
                        ? "同步中..."
                        : uploading
                          ? "上传中..."
                          : downloading
                            ? "恢复中..."
                            : syncStatus === "synced"
                              ? "已与云端一致"
                              : syncStatus === "local_empty_cloud_has_data"
                                ? "从云端恢复"
                                : syncStatus === "cloud_ahead"
                                  ? "拉取云端进度"
                                  : syncStatus === "diverged"
                                    ? "一键合并同步"
                                    : syncStatus === "local_ahead"
                                      ? "上传本机改动"
                                      : syncStatus === "legacy_v1"
                                        ? "升级云端存档"
                                        : syncStatus === "error"
                                          ? "重试同步"
                                          : "备份至云端"}
                    </span>
                  </Button>

                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={handleReconcile}
                    disabled={isSyncBusy}
                    title="核对题库更新，同步清理已下架试题"
                  >
                    <RotateCcw
                      className={`w-3.5 h-3.5 ${reconciling ? "animate-spin" : ""}`}
                    />
                    <span>{reconciling ? "校对中..." : "校对题库"}</span>
                  </Button>
                </div>
              </div>

              {loginSyncWarning && (
                <div className="p-3 rounded-xl bg-warning-soft border border-warning/30 text-xs text-fg flex items-start justify-between gap-2">
                  <div className="flex items-start gap-2">
                    <AlertTriangle className="w-4 h-4 text-warning shrink-0 mt-0.5" />
                    <span>{loginSyncWarning}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setLoginSyncWarning(null);
                      try {
                        sessionStorage.removeItem("enway_login_sync_warning");
                        window.dispatchEvent(new CustomEvent("enway_sync_warning_updated"));
                      } catch {}
                    }}
                    aria-label="关闭同步提示"
                    className="text-fg-subtle hover:text-fg p-0.5 shrink-0"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}

              {isLegacyV1 && (
                <div className="p-3 rounded-xl bg-warning-soft border border-warning/30 text-xs text-fg flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 text-warning shrink-0 mt-0.5" />
                  <span>
                    旧版存档已停用，点击「<strong>升级云端存档</strong>」即可重新备份本机数据。
                  </span>
                </div>
              )}

              {/* Local vs Cloud Summary Comparison */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
                <div className="p-3.5 rounded-xl bg-surface border border-border space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-fg">本机数据</span>
                  </div>
                  <div className="grid grid-cols-2 gap-x-2.5 gap-y-1 sm:gap-x-3 sm:gap-y-1.5 text-[11px] text-fg-muted font-mono tabular-nums">
                    <div>
                      精读进度：<strong className="text-fg">{localSummary.practiceExamsCount}</strong> 卷 /{" "}
                      <strong className="text-fg">{localSummary.practiceAnsweredCount}</strong> 题
                    </div>
                    <div>
                      未交卷模考：<strong className="text-fg">{localSummary.examDraftsCount}</strong> 份
                    </div>
                    <div>
                      已完成模考：<strong className="text-fg">{localSummary.examsCount}</strong> 份
                    </div>
                    <div>
                      错题 / 生词：<strong className="text-fg">{localSummary.mistakesCount}</strong> /{" "}
                      <strong className="text-fg">{localSummary.vocabCount}</strong>
                    </div>
                    <div>
                      收藏题目：<strong className="text-fg">{localSummary.favoritesCount}</strong> 道
                    </div>
                    <div>
                      原文高亮：<strong className="text-fg">{localSummary.highlightsCount}</strong> 条
                    </div>
                  </div>
                </div>

                <div className="p-3.5 rounded-xl bg-surface border border-border space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-fg">云端存档</span>
                    <Badge
                      tone={isLegacyV1 ? "warning" : cloudInfo?.exists ? "info" : "neutral"}
                      className="text-[10px]"
                    >
                      {isLegacyV1 ? "旧版" : cloudInfo?.exists ? "已备份" : "无存档"}
                    </Badge>
                  </div>
                  {cloudInfo?.exists && !isLegacyV1 ? (
                    <div className="grid grid-cols-2 gap-x-2.5 gap-y-1 sm:gap-x-3 sm:gap-y-1.5 text-[11px] text-fg-muted font-mono tabular-nums">
                      <div>
                        精读进度：
                        <strong className="text-fg">{cloudInfo.summary?.practiceExamsCount ?? 0}</strong> 卷 /{" "}
                        <strong className="text-fg">{cloudInfo.summary?.practiceAnsweredCount ?? 0}</strong> 题
                      </div>
                      <div>
                        未交卷模考：
                        <strong className="text-fg">{cloudInfo.summary?.examDraftsCount ?? 0}</strong> 份
                      </div>
                      <div>
                        已完成模考：
                        <strong className="text-fg">{cloudInfo.summary?.examsCount ?? 0}</strong> 份
                      </div>
                      <div>
                        错题 / 生词：
                        <strong className="text-fg">{cloudInfo.summary?.mistakesCount ?? 0}</strong> /{" "}
                        <strong className="text-fg">{cloudInfo.summary?.vocabCount ?? 0}</strong>
                      </div>
                      <div>
                        收藏题目：
                        <strong className="text-fg">{cloudInfo.summary?.favoritesCount ?? 0}</strong> 道
                      </div>
                      <div>
                        原文高亮：
                        <strong className="text-fg">{cloudInfo.summary?.highlightsCount ?? 0}</strong> 条
                      </div>
                    </div>
                  ) : (
                    <p className="text-[11px] text-fg-subtle leading-relaxed">
                      {isLegacyV1
                        ? "旧版存档不包含完整进度，升级备份后将在此展示完整摘要。"
                        : "云端尚无存档，备份后将在此展示对比摘要。"}
                    </p>
                  )}
                </div>
              </div>

              {/* Advanced Manual Override Options */}
              <div className="pt-1 border-t border-border/60">
                <button
                  type="button"
                  onClick={() => setShowAdvancedSync((prev) => !prev)}
                  aria-expanded={showAdvancedSync}
                  className="flex items-center gap-1.5 text-[11px] font-medium text-fg-subtle hover:text-fg transition-colors"
                >
                  <ChevronDown
                    className={`w-3.5 h-3.5 transition-transform duration-200 ${
                      showAdvancedSync ? "rotate-180" : ""
                    }`}
                  />
                  <span>高级同步选项（单向恢复 / 强制覆盖）</span>
                </button>

                {showAdvancedSync && (
                  <div className="mt-2.5 p-3 rounded-xl bg-surface/80 border border-border flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                    <p className="text-[11px] text-fg-muted leading-relaxed">
                      日常同步请使用上方主按钮；仅需强制覆盖时使用以下选项。
                    </p>
                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        onClick={handleDownloadBackup}
                        disabled={isSyncBusy || !cloudInfo?.exists || isLegacyV1}
                      >
                        <CloudDownload className="w-3.5 h-3.5" />
                        <span>仅从云端恢复 / 覆盖本机</span>
                      </Button>
                      <Button
                        type="button"
                        variant="danger"
                        size="sm"
                        onClick={() => setConfirmAction("force_upload")}
                        disabled={isSyncBusy}
                      >
                        <CloudUpload className="w-3.5 h-3.5" />
                        <span>强制用本机覆盖云端</span>
                      </Button>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {syncStatusMsg && (
              <div
                role="status"
                className={`p-3 rounded-xl flex items-start justify-between gap-2.5 text-xs border animate-in fade-in duration-150 ${
                  syncStatusMsg.tone === "success"
                    ? "bg-success-soft border-success/30 text-success"
                    : syncStatusMsg.tone === "info"
                      ? "bg-info-soft border-info/30 text-info"
                      : "bg-danger-soft border-danger/30 text-danger"
                }`}
              >
                <div className="flex items-start gap-2 min-w-0">
                  {syncStatusMsg.tone === "success" ? (
                    <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                  ) : syncStatusMsg.tone === "info" ? (
                    <Info className="w-4 h-4 shrink-0 mt-0.5" />
                  ) : (
                    <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                  )}
                  <span className="font-medium leading-relaxed">{syncStatusMsg.text}</span>
                </div>
                <span className="text-[10px] font-mono tabular-nums opacity-75 shrink-0 mt-0.5">
                  {syncStatusMsg.time}
                </span>
              </div>
            )}
          </Card>
        </div>
      )}

      {/* Section 2: Account Security (Self-Service Password Change + Login Devices) */}
      {activeSection === "security" && (
        <div key="security" className="animate-in fade-in duration-150">
          <ProfileSecuritySection
            profile={profile}
            userId={user?.id ?? null}
            activePwdRequest={activePwdRequest}
            onRefreshPwdRequest={loadPasswordResetRequest}
            onNotify={(tone, text) => showSyncFeedback(tone, text, 4500)}
          />
        </div>
      )}

      {(confirmAction !== null ||
        conflictCloudInfo !== null ||
        hasOpenedProfileModals) && (
        <ProfileModals
          confirmAction={confirmAction}
          onCloseConfirm={() => setConfirmAction(null)}
          restoreMode={restoreMode}
          onChangeRestoreMode={setRestoreMode}
          isSyncBusy={isSyncBusy}
          onExecuteUpload={(opts) => {
            void executeUploadBackup(opts);
          }}
          onExecuteDownload={(mode) => {
            void executeDownloadBackup(mode);
          }}
          localSummary={localSummary}
          cloudInfo={cloudInfo}
          conflictCloudInfo={conflictCloudInfo}
          onCloseConflict={() => setConflictCloudInfo(null)}
        />
      )}

      {/* Bottom-right Floating Toast */}
      {toastTransition.mounted && displayToast && (
        <div
          role="status"
          aria-live="polite"
          data-exiting={toastTransition.exiting ? "true" : undefined}
          className={`fixed left-4 right-4 sm:left-auto sm:right-5 bottom-[calc(var(--bottom-nav-h)+var(--safe-bottom)+0.75rem)] md:bottom-5 z-toast sm:max-w-sm no-print ${
            toastTransition.exiting
              ? "animate-out fade-out slide-out-to-bottom-3 duration-180 pointer-events-none"
              : "animate-in fade-in slide-in-from-bottom-3 duration-200"
          }`}
        >
          <div
            className={`px-4 py-3 rounded-xl shadow-pop border flex items-start gap-2.5 text-xs font-medium ${
              displayToast.tone === "success"
                ? "bg-surface border-success/40 text-fg"
                : displayToast.tone === "info"
                  ? "bg-surface border-info/40 text-fg"
                  : "bg-surface border-danger/40 text-danger"
            }`}
          >
            {displayToast.tone === "success" ? (
              <CheckCircle2 className="w-4 h-4 text-success shrink-0 mt-0.5" />
            ) : displayToast.tone === "info" ? (
              <Info className="w-4 h-4 text-info shrink-0 mt-0.5" />
            ) : (
              <AlertTriangle className="w-4 h-4 text-danger shrink-0 mt-0.5" />
            )}
            <span className="flex-1 leading-relaxed">{displayToast.text}</span>
            <button
              type="button"
              onClick={() => setToast(null)}
              aria-label="关闭提示"
              className="p-0.5 rounded-md text-fg-subtle hover:text-fg hover:bg-surface-2 transition-colors shrink-0"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
