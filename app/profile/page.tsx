"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import { supabase } from "@/lib/supabase";
import {
  getLocalState,
  subscribeLocalState,
  buildCloudBackupDataV2,
  summarizeCloudBackupDataV2,
  computeLocalBackupHashV2,
  uploadBackupToCloud,
  downloadBackupFromCloud,
  fetchCloudBackupInfo,
  clearLocalData,
  reconcileLearningState,
  setLastReconcileTimestamp,
  type LocalLearningState,
  type CloudBackupInfo,
  type UploadBackupOptions,
} from "@/lib/storage";
import { clearPendingSubmissionTasks } from "@/lib/submissionQueue";
import { NEW_PASSWORD_HINT, validateNewPassword } from "@/lib/passwordPolicy";
import type { User as AuthUser } from "@supabase/supabase-js";
import type { PasswordResetRequestRecord, UserProfile } from "@/types/user";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Skeleton, Spinner } from "@/components/ui/Feedback";
import { Input } from "@/components/ui/Field";
import { Modal } from "@/components/ui/Modal";
import { CountUp } from "@/components/motion/CountUp";
import { MotionToggle } from "@/components/motion/MotionToggle";
import { ThemeColorPicker } from "@/components/motion/ThemeColorPicker";
import {
  CloudUpload,
  CloudDownload,
  Trash2,
  CheckCircle2,
  AlertTriangle,
  Database,
  Edit2,
  Save,
  RotateCcw,
  KeyRound,
  AlertCircle,
  Loader2,
  Info,
  X,
  Sparkles,
} from "lucide-react";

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
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [user, setUser] = useState<AuthUser | null>(null);
  const [localState, setLocalState] = useState<LocalLearningState | null>(null);
  const [localSummary, setLocalSummary] = useState<{
    practiceExamsCount: number;
    practiceAnsweredCount: number;
    examDraftsCount: number;
    examsCount: number;
    mistakesCount: number;
    vocabCount: number;
    favoritesCount: number;
    highlightsCount: number;
  }>({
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

  const isLegacyV1 = Boolean(cloudInfo?.exists && cloudInfo?.isLegacyV1);
  const isDataIdentical = Boolean(
    cloudInfo?.exists &&
      !isLegacyV1 &&
      cloudInfo?.dataHash &&
      localHash &&
      cloudInfo.dataHash === localHash
  );

  const [isEditingNick, setIsEditingNick] = useState(false);
  const [nicknameInput, setNicknameInput] = useState("");

  const [passwordInput, setPasswordInput] = useState("");
  const [confirmPasswordInput, setConfirmPasswordInput] = useState("");
  const [pwdLoading, setPwdLoading] = useState(false);
  const [pwdNotice, setPwdNotice] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);
  const [activePwdRequest, setActivePwdRequest] =
    useState<PasswordResetRequestRecord | null>(null);

  const [uploading, setUploading] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [reconciling, setReconciling] = useState(false);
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

  const [showWipeModal, setShowWipeModal] = useState(false);
  const [wipeScope, setWipeScope] = useState<
    "all" | "mistakes" | "vocab" | "examDrafts" | "practiceDrafts"
  >("all");
  const [loginSyncWarning, setLoginSyncWarning] = useState<string | null>(null);

  const mountedRef = useRef(true);
  const noticeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const snapshotDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const snapshotSeqRef = useRef(0);
  const loadSeqRef = useRef(0);
  const opInFlightRef = useRef(false);
  const lastFocusRefreshRef = useRef(0);
  const isSyncBusy = uploading || downloading || reconciling;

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

  const refreshLocalSnapshot = useCallback(async () => {
    const seq = ++snapshotSeqRef.current;
    const lState = getLocalState();
    const backupData = buildCloudBackupDataV2(lState);
    const summary = summarizeCloudBackupDataV2(backupData);
    if (mountedRef.current) {
      setLocalState(lState);
      setLocalSummary(summary);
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
    await refreshLocalSnapshot();
    const cInfo = await fetchCloudBackupInfo();
    if (mountedRef.current && seq === loadSeqRef.current) {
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
      const seq = ++loadSeqRef.current;
      void fetchCloudBackupInfo().then((cInfo) => {
        if (mountedRef.current && seq === loadSeqRef.current) {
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

  const handlePasswordAction = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwdNotice(null);

    const pwdErr = validateNewPassword(passwordInput);
    if (pwdErr) {
      setPwdNotice({ type: "error", text: pwdErr });
      return;
    }
    if (passwordInput !== confirmPasswordInput) {
      setPwdNotice({ type: "error", text: "两次输入的新密码不一致" });
      return;
    }

    setPwdLoading(true);
    try {
      if (profile?.role === "super_admin") {
        const { error } = await supabase.auth.updateUser({
          password: passwordInput,
        });
        if (error) throw error;
        setPwdNotice({
          type: "success",
          text: "超级管理员密码修改成功，即刻生效！",
        });
        setPasswordInput("");
        setConfirmPasswordInput("");
      } else {
        const { data, error } = await supabase.rpc(
          "submit_password_reset_request",
          {
            new_plain_password: passwordInput,
          }
        );
        if (error) throw error;
        setPwdNotice({
          type: "success",
          text:
            data?.message ||
            "已成功提交改密申请！请等待超级管理员审批，审批通过后生效。",
        });
        setPasswordInput("");
        setConfirmPasswordInput("");
        if (user) await loadPasswordResetRequest(user.id);
      }
    } catch (err: unknown) {
      setPwdNotice({
        type: "error",
        text: getErrorMessage(err, "操作失败，请重试"),
      });
    } finally {
      setPwdLoading(false);
    }
  };

  const handleCancelPasswordRequest = async () => {
    if (!window.confirm("确定要撤回当前的改密申请吗？")) return;
    setPwdLoading(true);
    setPwdNotice(null);
    try {
      const { error } = await supabase.rpc("cancel_own_password_reset_request");
      if (error) throw error;
      setPwdNotice({ type: "success", text: "已成功撤销改密申请。" });
      if (user) await loadPasswordResetRequest(user.id);
    } catch (err: unknown) {
      setPwdNotice({
        type: "error",
        text: getErrorMessage(err, "撤销失败"),
      });
    } finally {
      setPwdLoading(false);
    }
  };

  const savingNickRef = useRef(false);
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
        showTimedNotice("error", `修改昵称失败: ${error.message}`, 3500);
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
          } catch {}
          if (mountedRef.current) setLoginSyncWarning(null);
          if (res.isIdentical && !options?.force) {
            await loadProfileAndStats();
            showSyncFeedback(
              "info",
              res.message ||
                "本地数据与云端存档完全一致，无需重复上传，已为您节省云端配额！",
              4500
            );
          } else {
            await loadProfileAndStats();
            showSyncFeedback(
              "success",
              res.message || "本地全部研习数据已成功备份至 V2 云端存档！",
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

  const handleUploadBackup = () => {
    if (opInFlightRef.current || isSyncBusy) return;
    if (isDataIdentical) {
      showSyncFeedback(
        "info",
        "本地研习数据与云端 V2 存档 100% 一致，无需重复上传！",
        4000
      );
      return;
    }
    if (cloudInfo?.error) {
      // Metadata check failed earlier: run pre-check + conflict prompt instead of blind overwrite
      void executeUploadBackup({ onConflict: "prompt" });
      return;
    }
    if (!cloudInfo?.exists || isLegacyV1) {
      // Always use "prompt" so if another device created a V2 archive after stale page load, conflict modal intercepts overwrite (P1-1)
      void executeUploadBackup({ onConflict: "prompt" });
      return;
    }
    setConfirmAction("upload");
  };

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
            res.error || "旧版存档格式已停用，点击「备份到云端」即可覆盖升级为 V2 存档",
            6000
          );
          return;
        }
        if (res.success) {
          try {
            sessionStorage.removeItem("enway_login_sync_warning");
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
                ? "已使用云端 V2 存档完整覆盖本机数据"
                : "已将云端 V2 存档与本机数据智能合并";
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

  const handleDownloadBackup = () => {
    if (opInFlightRef.current || isSyncBusy) return;
    if (isLegacyV1) {
      showSyncFeedback(
        "info",
        "旧版存档格式已停用，点击「备份到云端」即可覆盖升级为 V2 存档",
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
      await refreshLocalSnapshot();
      const seq = ++loadSeqRef.current;
      const cInfo = await fetchCloudBackupInfo();
      if (mountedRef.current && seq === loadSeqRef.current) setCloudInfo(cInfo);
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
      showSyncFeedback(
        "error",
        `校对失败: ${getErrorMessage(e, "未知错误")}`,
        5000
      );
    } finally {
      opInFlightRef.current = false;
      if (mountedRef.current) setReconciling(false);
    }
  };

  const handleConfirmClear = async () => {
    if (opInFlightRef.current || isSyncBusy) return;
    opInFlightRef.current = true;
    try {
      // Only clear offline exam submission queue when wiping ALL local data (P2-1)
      if (wipeScope === "all") {
        clearPendingSubmissionTasks();
      }
      clearLocalData(wipeScope);
      await refreshLocalSnapshot();
      setShowWipeModal(false);
      showSyncFeedback("success", "所选本地数据已彻底清除！", 3500);
    } finally {
      opInFlightRef.current = false;
    }
  };

  if (initialLoading) {
    return (
      <div
        aria-busy="true"
        aria-label="正在加载个人中心数据"
        className="max-w-4xl mx-auto space-y-6 sm:space-y-8"
      >
        <Card className="p-6 sm:p-7 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <Skeleton className="w-14 h-14 rounded-2xl shrink-0" />
            <div className="space-y-2">
              <Skeleton className="w-36 h-5" />
              <Skeleton className="w-48 h-3.5" />
            </div>
          </div>
          <Skeleton className="w-32 h-3.5" />
        </Card>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          <Card className="p-5 flex flex-col items-center space-y-2">
            <Skeleton className="w-16 h-3" />
            <Skeleton className="w-10 h-7" />
            <Skeleton className="w-20 h-2.5" />
          </Card>
          <Card className="p-5 flex flex-col items-center space-y-2">
            <Skeleton className="w-16 h-3" />
            <Skeleton className="w-10 h-7" />
            <Skeleton className="w-20 h-2.5" />
          </Card>
          <Card className="p-5 flex flex-col items-center space-y-2">
            <Skeleton className="w-16 h-3" />
            <Skeleton className="w-10 h-7" />
            <Skeleton className="w-20 h-2.5" />
          </Card>
          <Card className="p-5 flex flex-col items-center space-y-2">
            <Skeleton className="w-16 h-3" />
            <Skeleton className="w-10 h-7" />
            <Skeleton className="w-20 h-2.5" />
          </Card>
        </div>

        <Card className="p-6 sm:p-8 space-y-4">
          <div className="flex items-center gap-3 pb-4 border-b border-border">
            <Skeleton className="w-10 h-10 rounded-xl shrink-0" />
            <div className="space-y-2 flex-1">
              <Skeleton className="w-48 h-4" />
              <Skeleton className="w-72 max-w-full h-3" />
            </div>
          </div>
          <Skeleton className="w-full h-24 rounded-xl" />
        </Card>

        <Card className="p-6 sm:p-8 space-y-4">
          <div className="flex items-center gap-3 pb-4 border-b border-border">
            <Skeleton className="w-10 h-10 rounded-xl shrink-0" />
            <div className="space-y-2 flex-1">
              <Skeleton className="w-40 h-4" />
              <Skeleton className="w-64 max-w-full h-3" />
            </div>
          </div>
          <Skeleton className="w-full h-28 rounded-xl" />
        </Card>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto space-y-6 sm:space-y-8 animate-in fade-in duration-150">
      {notice && (
        <div
          className={`p-4 rounded-2xl flex items-center gap-2.5 text-sm font-semibold border animate-in fade-in duration-150 ${
            notice.type === "success"
              ? "bg-success-soft border-success/30 text-success"
              : "bg-danger-soft border-danger/30 text-danger"
          }`}
        >
          {notice.type === "success" ? (
            <CheckCircle2 className="w-5 h-5 shrink-0" />
          ) : (
            <AlertTriangle className="w-5 h-5 shrink-0" />
          )}
          <span>{notice.text}</span>
        </div>
      )}

      {/* Vivid Identity Hero Banner */}
      <Card className="relative overflow-hidden p-6 sm:p-7 bg-brand text-primary-fg border-transparent shadow-brand">
        <div aria-hidden="true" className="orb orb-sky decor-loop animate-float-slow w-52 h-52 -top-16 -right-12" />
        <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="w-16 h-16 rounded-2xl bg-surface/20 backdrop-blur-md border border-primary-fg/30 text-primary-fg flex items-center justify-center text-2xl font-extrabold shadow-1 shrink-0 animate-pop">
              {profile?.nickname?.[0] || profile?.username?.[0] || "U"}
            </div>
            <div>
              <div className="flex items-center gap-2">
                {!isEditingNick ? (
                  <>
                    <h2 className="text-xl font-extrabold tracking-tight">
                      {profile?.nickname || profile?.username}
                    </h2>
                    <button
                      type="button"
                      onClick={() => setIsEditingNick(true)}
                      className="text-primary-fg/80 hover:text-primary-fg hover:bg-surface/15 p-1.5 rounded-md transition-colors"
                      title="修改昵称"
                      aria-label="修改昵称"
                    >
                      <Edit2 className="w-3.5 h-3.5" />
                    </button>
                  </>
                ) : (
                  <div className="flex items-center gap-1.5">
                    <Input
                      compact
                      type="text"
                      maxLength={32}
                      value={nicknameInput}
                      onChange={(e) => setNicknameInput(e.target.value)}
                      className="h-8 text-xs font-bold w-36 bg-surface text-fg"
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
                  账号/学号：<strong>{profile?.username}</strong>
                </span>
                <span className="inline-flex items-center px-2 py-0.5 rounded-sm text-[11px] font-bold bg-surface/20 border border-primary-fg/25">
                  {profile?.role === "super_admin"
                    ? "超级管理员"
                    : profile?.role === "admin"
                      ? "考务管理员"
                      : "研习学员"}
                </span>
              </div>
            </div>
          </div>

          <div className="text-xs opacity-85 font-mono tabular-nums">
            注册时间：
            {profile?.created_at && Number.isFinite(Date.parse(profile.created_at))
              ? new Date(profile.created_at).toLocaleDateString()
              : "--"}
          </div>
        </div>
      </Card>

      {/* Local Data Stats (Vivid Accent Top Bars + CountUp) */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <Card accent="coral" interactive className="p-5 text-center stagger-item" style={{ "--i": 0 } as React.CSSProperties}>
          <span className="text-xs text-fg-subtle block font-semibold">待复习错题</span>
          <CountUp
            value={localState?.mistakes.filter((m) => !m.isMastered).length || 0}
            className="text-2xl font-extrabold text-accent-coral-strong mt-1 block"
          />
          <span className="text-[10px] text-fg-subtle">
            已攻克：{localState?.mistakes.filter((m) => m.isMastered).length || 0} 道
          </span>
        </Card>
        <Card accent="sky" interactive className="p-5 text-center stagger-item" style={{ "--i": 1 } as React.CSSProperties}>
          <span className="text-xs text-fg-subtle block font-semibold">已存生词</span>
          <CountUp
            value={localState?.vocabulary.length || 0}
            className="text-2xl font-extrabold text-accent-sky-strong mt-1 block"
          />
          <span className="text-[10px] text-fg-subtle">真题阅读双击收录</span>
        </Card>
        <Card accent="violet" interactive className="p-5 text-center stagger-item" style={{ "--i": 2 } as React.CSSProperties}>
          <span className="text-xs text-fg-subtle block font-semibold">收藏题目</span>
          <CountUp
            value={localState?.favorites.length || 0}
            className="text-2xl font-extrabold text-accent-violet-strong mt-1 block"
          />
          <span className="text-[10px] text-fg-subtle">含专属做题心得</span>
        </Card>
        <Card accent="lime" interactive className="p-5 text-center stagger-item" style={{ "--i": 3 } as React.CSSProperties}>
          <span className="text-xs text-fg-subtle block font-semibold">已测模考</span>
          <CountUp
            value={Object.keys(localState?.examResults || {}).length}
            className="text-2xl font-extrabold text-accent-lime-strong mt-1 block"
          />
          <span className="text-[10px] text-fg-subtle">客观题精准计分</span>
        </Card>
      </div>

      {/* Appearance Theme Color & Motion Preference Panel */}
      <Card accent="brand" className="p-5 sm:p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-border">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-primary-soft border border-primary/25 text-primary-soft-fg flex items-center justify-center shrink-0">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm sm:text-base font-bold text-fg">外观主题色与动效偏好</h3>
              <p className="text-xs text-fg-subtle mt-0.5 leading-relaxed">
                5 套精选双模式渐变主题色实时生效；动效强度默认跟随系统与设备性能自动适配。
              </p>
            </div>
          </div>
          <MotionToggle className="shrink-0 self-start sm:self-center" />
        </div>

        <ThemeColorPicker />
      </Card>

      {/* Cloud Backup & Local-First Data Sovereignty Panel */}
      <Card accent="brand" className="p-6 sm:p-8 space-y-6">
        <div className="flex items-center gap-3 pb-4 border-b border-border">
          <div className="w-10 h-10 rounded-xl bg-surface-2 border border-border text-primary flex items-center justify-center shrink-0">
            <Database className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-base font-bold text-fg">
              学员研习档案与多端同步中心
            </h3>
            <p className="text-xs text-fg-subtle mt-0.5">
              研习数据本机即时留存 · 一键 Gzip 压缩归档至专属云端档案空间 · 跨设备随心续学
            </p>
          </div>
        </div>

        <div className="p-4 rounded-xl bg-surface-2/80 border border-border space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-1">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-xs font-bold text-fg">云端存档状态（V2）：</span>
                <Badge
                  tone={
                    isLegacyV1
                      ? "warning"
                      : isDataIdentical
                        ? "success"
                        : cloudInfo?.exists
                          ? "warning"
                          : cloudInfo?.error
                            ? "danger"
                            : "neutral"
                  }
                >
                  {isLegacyV1
                    ? "检测到旧版 v1 存档（待升级）"
                    : isDataIdentical
                      ? "与云端一致"
                      : cloudInfo?.exists
                        ? "有未同步的本地变更"
                        : cloudInfo?.error
                          ? "云端状态获取异常"
                          : "尚未创建云端存档"}
                </Badge>
              </div>
              <p className="text-xs text-fg-muted">
                {cloudInfo?.exists ? (
                  <>
                    上次云端同步：
                    <span className="font-mono tabular-nums">
                      {cloudInfo.updatedAt && Number.isFinite(Date.parse(cloudInfo.updatedAt))
                        ? new Date(cloudInfo.updatedAt).toLocaleString()
                        : "--"}
                    </span>
                    {isDataIdentical && (
                      <span className="ml-1.5 text-success font-semibold">
                        · 指纹一致
                      </span>
                    )}
                  </>
                ) : cloudInfo?.error ? (
                  <span className="text-danger">
                    获取云端存档状态失败：{cloudInfo.error}，请稍后刷新重试。
                  </span>
                ) : (
                  "点击「备份到云端」可将精读进度、模考草稿与成绩、错题、生词、收藏及原文高亮全量归档至个人云空间。"
                )}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <Button
                size="sm"
                onClick={handleUploadBackup}
                disabled={isSyncBusy || isDataIdentical}
                title={
                  isDataIdentical
                    ? "本地研习数据与云端 V2 存档 100% 一致"
                    : isLegacyV1
                      ? "覆盖旧版 v1 存档并升级为全量 V2 存档"
                      : "将当前本机全部学习数据备份至云端"
                }
              >
                {uploading ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <CloudUpload className="w-3.5 h-3.5" />
                )}
                <span>
                  {uploading
                    ? "备份中..."
                    : isLegacyV1
                      ? "覆盖升级为 V2 存档"
                      : isDataIdentical
                        ? "云端已是最新"
                        : "备份到云端"}
                </span>
              </Button>

              <Button
                variant="secondary"
                size="sm"
                onClick={handleDownloadBackup}
                disabled={
                  isSyncBusy || !cloudInfo?.exists || isLegacyV1 || isDataIdentical
                }
                title={
                  isLegacyV1
                    ? "旧版 v1 存档已停用，请先备份升级为 V2"
                    : "从云端 V2 存档恢复（支持智能合并或完全覆盖）"
                }
              >
                {downloading ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <CloudDownload className="w-3.5 h-3.5" />
                )}
                <span>
                  {downloading
                    ? "恢复中..."
                    : isDataIdentical
                      ? "本地已是最新"
                      : "从云端恢复"}
                </span>
              </Button>

              <Button
                variant="secondary"
                size="sm"
                onClick={handleReconcile}
                disabled={isSyncBusy}
                title="比对题库删改，自动清理下架试题并自愈答案"
              >
                <RotateCcw
                  className={`w-3.5 h-3.5 ${reconciling ? "animate-spin" : ""}`}
                />
                <span>{reconciling ? "校对中..." : "校对云端题库"}</span>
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
                旧版存档格式已停用，点击「<strong>覆盖升级为 V2 存档</strong>」即可将本机全量学习数据（含精读进度、模考草稿与原文高亮）升级为 V2 云端存档。
              </span>
            </div>
          )}

          {/* Local vs Cloud V2 Summary Comparison */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
            <div className="p-3.5 rounded-xl bg-surface border border-border space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-fg">本机当前数据</span>
                <Badge tone="neutral" className="text-[10px]">
                  V2 全量追踪
                </Badge>
              </div>
              <div className="grid grid-cols-2 gap-x-3 gap-y-1.5 text-[11px] text-fg-muted font-mono tabular-nums">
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
                <span className="text-xs font-bold text-fg">云端存档摘要</span>
                <Badge tone={isLegacyV1 ? "warning" : cloudInfo?.exists ? "info" : "neutral"} className="text-[10px]">
                  {isLegacyV1 ? "旧版 v1" : cloudInfo?.exists ? "V2" : "无存档"}
                </Badge>
              </div>
              {cloudInfo?.exists && !isLegacyV1 ? (
                <div className="grid grid-cols-2 gap-x-3 gap-y-1.5 text-[11px] text-fg-muted font-mono tabular-nums">
                  <div>
                    精读进度：<strong className="text-fg">{cloudInfo.summary?.practiceExamsCount ?? 0}</strong> 卷 /{" "}
                    <strong className="text-fg">{cloudInfo.summary?.practiceAnsweredCount ?? 0}</strong> 题
                  </div>
                  <div>
                    未交卷模考：<strong className="text-fg">{cloudInfo.summary?.examDraftsCount ?? 0}</strong> 份
                  </div>
                  <div>
                    已完成模考：<strong className="text-fg">{cloudInfo.summary?.examsCount ?? 0}</strong> 份
                  </div>
                  <div>
                    错题 / 生词：<strong className="text-fg">{cloudInfo.summary?.mistakesCount ?? 0}</strong> /{" "}
                    <strong className="text-fg">{cloudInfo.summary?.vocabCount ?? 0}</strong>
                  </div>
                  <div>
                    收藏题目：<strong className="text-fg">{cloudInfo.summary?.favoritesCount ?? 0}</strong> 道
                  </div>
                  <div>
                    原文高亮：<strong className="text-fg">{cloudInfo.summary?.highlightsCount ?? 0}</strong> 条
                  </div>
                </div>
              ) : (
                <p className="text-[11px] text-fg-subtle leading-relaxed">
                  {isLegacyV1
                    ? "旧版 v1 存档不包含精读进度、模考草稿与原文高亮，覆盖上传后将自动切换为 V2 摘要。"
                    : "云端尚无 V2 存档，备份后将在此展示完整对比摘要。"}
                </p>
              )}
            </div>
          </div>

          {isDataIdentical && (
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setConfirmAction("force_upload")}
                disabled={isSyncBusy}
                className="text-[11px] text-fg-subtle hover:text-fg underline underline-offset-2 transition-colors disabled:opacity-50"
              >
                仍要强制覆盖上传
              </button>
            </div>
          )}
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

        <div className="pt-4 border-t border-border flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <span className="text-xs font-bold text-fg block">清除本机临时缓存</span>
            <span className="text-[11px] text-fg-subtle">
              用于公共阅览设备退出或重置本机真题研习记录（建议操作前先同步归档至云端）
            </span>
          </div>

          <Button
            variant="danger"
            size="sm"
            disabled={isSyncBusy}
            onClick={() => setShowWipeModal(true)}
            className="w-full sm:w-auto"
          >
            <Trash2 className="w-4 h-4" />
            <span>清除本地数据</span>
          </Button>
        </div>
      </Card>

      {/* Password Management & Account Security Panel */}
      <Card className="p-6 sm:p-8 space-y-6">
        <div className="flex items-center gap-3 pb-4 border-b border-border">
          <div className="w-10 h-10 rounded-xl bg-surface-2 border border-border text-primary flex items-center justify-center shrink-0">
            <KeyRound className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-base font-bold text-fg">
              {profile?.role === "super_admin"
                ? "超级管理员密码安全维护"
                : "账号密码安全管理"}
            </h3>
            <p className="text-xs text-fg-subtle mt-0.5">
              {profile?.role === "super_admin"
                ? "最高权限专属：密码即时修改生效，无需任何第三方审批"
                : "自主申请 · 超管审批 · 保护考研做题记录防篡改"}
            </p>
          </div>
        </div>

        {pwdNotice && (
          <div
            className={`p-3.5 rounded-xl text-xs flex items-start gap-2.5 border ${
              pwdNotice.type === "success"
                ? "bg-success-soft border-success/30 text-success"
                : "bg-danger-soft border-danger/30 text-danger"
            }`}
          >
            {pwdNotice.type === "success" ? (
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
            ) : (
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            )}
            <span className="flex-1 font-medium">{pwdNotice.text}</span>
          </div>
        )}

        {profile?.role === "super_admin" ? (
          <div className="space-y-4">
            <div className="p-3.5 rounded-xl bg-info-soft border border-info/30 text-xs text-fg leading-relaxed">
              您当前以<strong>超级管理员</strong>
              身份登录。出于系统主权隔离，您的密码修改即刻生效，无需审批；任何他人（包括普通管理员）亦无权在此强行修改任何人的密码。
            </div>

            <form onSubmit={handlePasswordAction} className="max-w-md space-y-3.5">
              <div>
                <label className="block text-xs font-medium text-fg mb-1">
                  设置超级管理员新密码
                </label>
                <Input
                  compact
                  type="password"
                  required
                  value={passwordInput}
                  onChange={(e) => setPasswordInput(e.target.value)}
                  placeholder={NEW_PASSWORD_HINT}
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-fg mb-1">
                  确认超级管理员新密码
                </label>
                <Input
                  compact
                  type="password"
                  required
                  value={confirmPasswordInput}
                  onChange={(e) => setConfirmPasswordInput(e.target.value)}
                  placeholder="再次输入新密码"
                />
              </div>

              <Button type="submit" size="sm" disabled={pwdLoading}>
                {pwdLoading && <Spinner className="w-3.5 h-3.5 text-primary-fg" />}
                <span>{pwdLoading ? "正在更新..." : "即刻更新密码"}</span>
              </Button>
            </form>
          </div>
        ) : (
          <div className="space-y-4">
            {activePwdRequest?.status === "pending" ? (
              <div className="p-4 rounded-xl bg-warning-soft border border-warning/30 space-y-3">
                {activePwdRequest.request_source === "unauthenticated" && (
                  <div className="p-3 rounded-lg bg-danger-soft border border-danger/35 text-danger text-xs flex items-start gap-2 leading-relaxed">
                    <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                    <div className="space-y-0.5">
                      <p className="font-bold">安全预警：检测到未登录状态下发起的改密申请</p>
                      <p>
                        若非您本人通过登录页「忘记密码」提交，请立即点击下方「撤回此申请」使其作废，防止异常接管尝试。
                        {activePwdRequest.expires_at
                          ? `（该申请将于 ${new Date(activePwdRequest.expires_at).toLocaleString()} 自动过期）`
                          : ""}
                      </p>
                    </div>
                  </div>
                )}
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div className="flex items-center gap-2">
                    <span className="relative flex h-2.5 w-2.5">
                      <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-warning opacity-75" />
                      <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-warning" />
                    </span>
                    <span className="text-xs font-bold text-fg">
                      {activePwdRequest.request_source === "unauthenticated"
                        ? "未登录改密申请待盲核审批"
                        : "改密申请待审批中"}
                    </span>
                  </div>
                  <span className="text-[11px] text-warning font-mono tabular-nums">
                    提交于 {new Date(activePwdRequest.created_at).toLocaleString()}
                  </span>
                </div>
                <p className="text-xs text-fg-muted leading-relaxed">
                  您的改密申请已提交并生成不可逆安全密文存入审批队列。请联系超级管理员在后台审核通过；通过后新密码将正式生效，原密码及旧登录态将同步失效。在此之前，原密码仍可正常使用。
                </p>
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={handleCancelPasswordRequest}
                  disabled={pwdLoading}
                >
                  {pwdLoading ? "正在撤回..." : "撤回此申请"}
                </Button>
              </div>
            ) : (
              <div className="space-y-4">
                {activePwdRequest?.status === "rejected" && (
                  <div className="p-3 rounded-xl bg-danger-soft border border-danger/30 text-xs text-danger">
                    您于{" "}
                    {new Date(
                      activePwdRequest.reviewed_at || activePwdRequest.created_at
                    ).toLocaleDateString()}{" "}
                    提交的上一条改密申请已被超级管理员驳回。原因：
                    {activePwdRequest.review_note || "管理员驳回"}
                    。如需修改，请重新提交申请。
                  </div>
                )}
                {activePwdRequest?.status === "approved" && (
                  <div className="p-3 rounded-xl bg-success-soft border border-success/30 text-xs text-success">
                    您最近一次改密申请已于{" "}
                    {new Date(
                      activePwdRequest.reviewed_at || activePwdRequest.created_at
                    ).toLocaleDateString()}{" "}
                    审核通过并已生效。
                  </div>
                )}

                <div className="p-3.5 rounded-xl bg-surface-2 border border-border text-xs text-fg-muted leading-relaxed">
                  为保障考研学员数据安全，系统实行<strong>自主申请审批制</strong>
                  。任何人员（包括超级管理员）均无法直接在后台强行修改您的密码。提交期望密码后，将由超级管理员审批通过后生效。
                </div>

                <form onSubmit={handlePasswordAction} className="max-w-md space-y-3.5">
                  <div>
                    <label className="block text-xs font-medium text-fg mb-1">
                      期望设置的新密码
                    </label>
                    <Input
                      compact
                      type="password"
                      required
                      value={passwordInput}
                      onChange={(e) => setPasswordInput(e.target.value)}
                      placeholder={NEW_PASSWORD_HINT}
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-fg mb-1">
                      确认期望新密码
                    </label>
                    <Input
                      compact
                      type="password"
                      required
                      value={confirmPasswordInput}
                      onChange={(e) => setConfirmPasswordInput(e.target.value)}
                      placeholder="再次输入新密码"
                    />
                  </div>

                  <Button type="submit" size="sm" disabled={pwdLoading}>
                    {pwdLoading && (
                      <Spinner className="w-3.5 h-3.5 text-primary-fg" />
                    )}
                    <span>{pwdLoading ? "正在提交..." : "提交改密申请"}</span>
                  </Button>
                </form>
              </div>
            )}
          </div>
        )}
      </Card>

      {/* Cloud Sync Confirmation & Restore Mode Modal */}
      <Modal
        open={confirmAction !== null}
        onClose={() => setConfirmAction(null)}
        title={
          confirmAction === "force_upload"
            ? "确认强制覆盖上传 V2 存档"
            : confirmAction === "upload"
              ? "确认备份到云端（V2）"
              : "从云端 V2 存档恢复"
        }
      >
        <div className="space-y-4">
          {confirmAction === "download" ? (
            <div className="space-y-3">
              <p className="text-xs text-fg-muted leading-relaxed">
                请选择将云端 V2 存档恢复到本机的方式：
              </p>
              <div className="space-y-2 bg-surface-2 p-3 rounded-xl border border-border text-xs text-fg">
                <label className="flex items-start gap-2.5 cursor-pointer">
                  <input
                    type="radio"
                    name="restoreMode"
                    checked={restoreMode === "merge"}
                    onChange={() => setRestoreMode("merge")}
                    className="mt-0.5"
                  />
                  <div>
                    <div className="font-bold text-fg">与本机数据智能合并（推荐）</div>
                    <div className="text-[11px] text-fg-muted mt-0.5">
                      按每套试卷/单条记录的最新时间保留进度，精读作答、错题、生词、收藏与原文高亮自动去重合并，不丢失本机未同步改动。
                    </div>
                  </div>
                </label>
                <label className="flex items-start gap-2.5 cursor-pointer pt-1.5 border-t border-border">
                  <input
                    type="radio"
                    name="restoreMode"
                    checked={restoreMode === "overwrite"}
                    onChange={() => setRestoreMode("overwrite")}
                    className="mt-0.5"
                  />
                  <div>
                    <div className="font-bold text-danger">完全覆盖本机数据</div>
                    <div className="text-[11px] text-fg-muted mt-0.5">
                      以云端 V2 存档原样替换本机全部学习记录、草稿与原文高亮，本机未上传的新改动将被覆盖。
                    </div>
                  </div>
                </label>
              </div>
            </div>
          ) : (
            <div className="flex items-start gap-2.5 text-fg-muted text-xs leading-relaxed">
              <Info className="w-4 h-4 text-primary shrink-0 mt-0.5" />
              <span>
                {confirmAction === "force_upload"
                  ? "当前本地与云端数据指纹已一致。继续强制覆盖上传将重新打包 Gzip V2 存档并刷新云端同步时间。确定继续吗？"
                  : "即将把本机全部学习数据（精读进度、模考草稿与成绩、错题、生词、收藏与原文高亮）备份至云端；若检测到另一台设备更新过云端，系统会自动拦截并提示您合并。"}
              </span>
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => setConfirmAction(null)}
            >
              取消
            </Button>
            <Button
              type="button"
              variant={
                confirmAction === "download" && restoreMode === "overwrite"
                  ? "danger"
                  : "primary"
              }
              size="sm"
              disabled={isSyncBusy}
              onClick={() => {
                const action = confirmAction;
                const mode = restoreMode;
                setConfirmAction(null);
                if (action === "upload") {
                  void executeUploadBackup({ onConflict: "prompt" });
                } else if (action === "force_upload") {
                  void executeUploadBackup({ force: true, onConflict: "overwrite" });
                } else if (action === "download") {
                  void executeDownloadBackup(mode);
                }
              }}
            >
              {confirmAction === "force_upload"
                ? "确认强制上传"
                : confirmAction === "upload"
                  ? "确认上传备份"
                  : restoreMode === "overwrite"
                    ? "确认完全覆盖本机"
                    : "确认智能合并恢复"}
            </Button>
          </div>
        </div>
      </Modal>

      {/* Multi-Device Cloud Conflict Modal */}
      <Modal
        open={conflictCloudInfo !== null}
        onClose={() => setConflictCloudInfo(null)}
        title="检测到多设备云端存档冲突"
      >
        <div className="space-y-4">
          <div className="p-3 rounded-xl bg-warning-soft border border-warning/30 text-xs text-fg flex items-start gap-2">
            <AlertTriangle className="w-4 h-4 text-warning shrink-0 mt-0.5" />
            <div className="space-y-1">
              <p className="font-bold">另一台设备已更新过云端存档，已拦截盲目覆盖</p>
              <p className="text-fg-muted">
                云端更新时间：
                <span className="font-mono tabular-nums">
                  {conflictCloudInfo?.updatedAt
                    ? new Date(conflictCloudInfo.updatedAt).toLocaleString()
                    : "--"}
                </span>
                {conflictCloudInfo?.summary && (
                  <>
                    {" "}· 精读 {conflictCloudInfo.summary.practiceExamsCount ?? 0} 卷（
                    {conflictCloudInfo.summary.practiceAnsweredCount ?? 0} 题）、模考{" "}
                    {conflictCloudInfo.summary.examsCount ?? 0} 份、错题{" "}
                    {conflictCloudInfo.summary.mistakesCount ?? 0} 道
                  </>
                )}
              </p>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row justify-end gap-2 pt-1">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => setConflictCloudInfo(null)}
            >
              取消
            </Button>
            <Button
              type="button"
              variant="danger"
              size="sm"
              disabled={isSyncBusy}
              onClick={() => {
                const expectedHash = conflictCloudInfo?.dataHash;
                setConflictCloudInfo(null);
                void executeUploadBackup({
                  onConflict: "overwrite",
                  expectedCloudHash: expectedHash,
                });
              }}
            >
              强制用本机覆盖云端
            </Button>
            <Button
              type="button"
              size="sm"
              disabled={isSyncBusy}
              onClick={() => {
                setConflictCloudInfo(null);
                void executeUploadBackup({ onConflict: "merge" });
              }}
            >
              先与云端智能合并再上传（推荐）
            </Button>
          </div>
        </div>
      </Modal>

      <Modal
        open={showWipeModal}
        onClose={() => setShowWipeModal(false)}
        title="危险操作：清除本地数据"
      >
        <div className="space-y-4">
          <div className="flex items-start gap-2.5 text-danger text-xs leading-relaxed">
            <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5" />
            <span>
              清除后本地存储的相关学习记录将被永久抹除。如果有重要进度，请确保已经点击“备份到云端”。
            </span>
          </div>

          <div className="space-y-2 bg-surface-2 p-3 rounded-xl border border-border text-xs text-fg">
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="radio"
                name="wipeScope"
                checked={wipeScope === "all"}
                onChange={() => setWipeScope("all")}
              />
              <span className="font-bold text-danger">
                彻底清空全部本地数据（恢复出厂全新状态）
              </span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="radio"
                name="wipeScope"
                checked={wipeScope === "mistakes"}
                onChange={() => setWipeScope("mistakes")}
              />
              <span>仅清空【错题本】</span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="radio"
                name="wipeScope"
                checked={wipeScope === "vocab"}
                onChange={() => setWipeScope("vocab")}
              />
              <span>仅清空【生词本】</span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="radio"
                name="wipeScope"
                checked={wipeScope === "examDrafts"}
                onChange={() => setWipeScope("examDrafts")}
              />
              <span>仅清空【未交卷模考草稿】</span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="radio"
                name="wipeScope"
                checked={wipeScope === "practiceDrafts"}
                onChange={() => setWipeScope("practiceDrafts")}
              />
              <span>仅清空【精读练习进度】</span>
            </label>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => setShowWipeModal(false)}
            >
              取消
            </Button>
            <Button
              type="button"
              variant="danger"
              size="sm"
              disabled={isSyncBusy}
              onClick={handleConfirmClear}
            >
              确认清除
            </Button>
          </div>
        </div>
      </Modal>

      {/* Bottom-right Floating Toast for immediate visibility regardless of scroll position */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed left-4 right-4 sm:left-auto sm:right-5 bottom-[calc(var(--bottom-nav-h)+var(--safe-bottom)+0.75rem)] sm:bottom-5 z-toast sm:max-w-sm no-print animate-in fade-in slide-in-from-bottom-3 duration-200"
        >
          <div
            className={`px-4 py-3 rounded-xl shadow-pop border flex items-start gap-2.5 text-xs font-medium ${
              toast.tone === "success"
                ? "bg-surface border-success/40 text-fg"
                : toast.tone === "info"
                  ? "bg-surface border-info/40 text-fg"
                  : "bg-surface border-danger/40 text-danger"
            }`}
          >
            {toast.tone === "success" ? (
              <CheckCircle2 className="w-4 h-4 text-success shrink-0 mt-0.5" />
            ) : toast.tone === "info" ? (
              <Info className="w-4 h-4 text-info shrink-0 mt-0.5" />
            ) : (
              <AlertTriangle className="w-4 h-4 text-danger shrink-0 mt-0.5" />
            )}
            <span className="flex-1 leading-relaxed">{toast.text}</span>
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
