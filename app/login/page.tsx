"use client";

import { useState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";
import {
  clearAllUserSessionArtifacts,
  getLastLocalUserId,
  setLastLocalUserId,
  getLastReconcileTimestamp,
  setLastReconcileTimestamp,
  setLoginSyncInProgress,
  touchUserActivityThrottled,
} from "@/lib/storage/local";
import { getSafeRedirectTarget } from "@/lib/safeUrl";
import { sanitizeClientErrorMessage } from "@/lib/errorSanitizer";
import { NEW_PASSWORD_HINT, validateNewPassword } from "@/lib/passwordPolicy";
import { TurnstileWidget } from "@/components/TurnstileWidget";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Spinner } from "@/components/ui/Feedback";
import { Input } from "@/components/ui/Field";
import { Modal } from "@/components/ui/Modal";
import {
  KeyRound,
  User,
  CheckCircle2,
  AlertCircle,
  Users,
  Lock,
  HelpCircle,
  Copy,
  Check,
} from "lucide-react";

const TURNSTILE_SITE_KEY = (
  process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY || ""
).trim();

export default function LoginPage() {
  const router = useRouter();
  const [isRegister, setIsRegister] = useState(false);
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [captchaToken, setCaptchaToken] = useState<string | null>(null);
  const [turnstileResetSeq, setTurnstileResetSeq] = useState(0);
  const [loading, setLoading] = useState(false);
  const [retryStatus, setRetryStatus] = useState("");
  const [errorMsg, setErrorMsg] = useState("");
  const [successMsg, setSuccessMsg] = useState("");
  const [copiedCode, setCopiedCode] = useState(false);
  const copyCodeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearCopyCodeTimer = () => {
    if (copyCodeTimerRef.current !== null) {
      clearTimeout(copyCodeTimerRef.current);
      copyCodeTimerRef.current = null;
    }
  };

  useEffect(() => {
    return () => {
      clearCopyCodeTimer();
    };
  }, []);

  const [showForgotModal, setShowForgotModal] = useState(false);
  const [forgotUsername, setForgotUsername] = useState("");
  const [forgotNewPassword, setForgotNewPassword] = useState("");
  const [forgotConfirmPassword, setForgotConfirmPassword] = useState("");
  const [forgotLoading, setForgotLoading] = useState(false);
  const [forgotCaptchaToken, setForgotCaptchaToken] = useState<string | null>(null);
  const [forgotTurnstileResetSeq, setForgotTurnstileResetSeq] = useState(0);
  const [forgotNotice, setForgotNotice] = useState<{
    type: "success" | "error";
    text: string;
    verificationCode?: string;
  } | null>(null);

  const [settings, setSettings] = useState<{
    maxStudentsLimit: number;
    registrationEnabled: boolean;
    currentStudentCount?: number;
    isFull?: boolean;
  } | null>(null);

  useEffect(() => {
    let isMounted = true;
    async function loadSettings() {
      try {
        const { data: quotaData, error: rpcErr } = await supabase.rpc(
          "get_registration_quota_status"
        );
        if (!isMounted) return;

        if (!rpcErr && quotaData && typeof quotaData === "object") {
          setSettings({
            maxStudentsLimit: Number(quotaData.max_students_limit || 0),
            registrationEnabled: Boolean(quotaData.registration_enabled),
            currentStudentCount: Number(quotaData.current_student_count || 0),
            isFull: Boolean(quotaData.is_full),
          });
          return;
        }

        const { data: setRow } = await supabase
          .from("system_settings")
          .select("max_students_limit, registration_enabled")
          .eq("id", 1)
          .maybeSingle();

        if (!isMounted) return;
        if (setRow) {
          setSettings({
            maxStudentsLimit: Number(setRow.max_students_limit || 0),
            registrationEnabled: Boolean(setRow.registration_enabled),
            currentStudentCount: 0,
            isFull: false,
          });
        }
      } catch (err) {
        if (isMounted) {
          console.error("Error loading system settings:", err);
        }
      }
    }
    loadSettings();
    return () => {
      isMounted = false;
    };
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg("");
    setSuccessMsg("");

    const cleanUsername = username.trim().toLowerCase();
    if (!cleanUsername) {
      setErrorMsg("请输入用户名或学号");
      return;
    }
    if (!/^[a-zA-Z0-9_-]{3,20}$/.test(cleanUsername)) {
      setErrorMsg("用户名/学号仅支持3~20位字母、数字、下划线或短横线");
      return;
    }
    if (!password) {
      setErrorMsg("请输入密码");
      return;
    }

    if (isRegister) {
      const pwdErr = validateNewPassword(password);
      if (pwdErr) {
        setErrorMsg(pwdErr);
        return;
      }
      if (settings?.registrationEnabled === false) {
        setErrorMsg("系统当前已暂停新用户注册，请联系管理员。");
        return;
      }
      if (settings?.isFull) {
        setErrorMsg(
          `注册人数已达系统上限（${settings.maxStudentsLimit}人），暂不开放新注册。`
        );
        return;
      }
    }

    if (TURNSTILE_SITE_KEY && !captchaToken) {
      setErrorMsg("请先完成安全人机校验后再提交");
      return;
    }

    setLoading(true);
    setRetryStatus("");
    const internalEmail = `${cleanUsername}@enway.invalid`;
    const activeCaptchaToken = TURNSTILE_SITE_KEY ? captchaToken || undefined : undefined;
    const authMaxRetries = TURNSTILE_SITE_KEY ? 1 : 3;

    const resetTurnstile = () => {
      if (!TURNSTILE_SITE_KEY) return;
      setCaptchaToken(null);
      setTurnstileResetSeq((seq) => seq + 1);
    };

    const isRateLimitAuthError = (
      err: { status?: number; message?: string } | null | undefined
    ): boolean => {
      if (!err) return false;
      const has429Status = "status" in err && err.status === 429;
      const msg = (err.message || "").toLowerCase();
      return (
        has429Status ||
        msg.includes("rate limit") ||
        msg.includes("too many requests")
      );
    };

    const signInWithBackoff = async (
      email: string,
      pass: string,
      token?: string,
      maxRetries = authMaxRetries
    ) => {
      for (let attempt = 1; attempt <= maxRetries; attempt++) {
        const res = await supabase.auth.signInWithPassword({
          email,
          password: pass,
          options: token ? { captchaToken: token } : undefined,
        });
        if (!res.error) return res;
        if (!token && isRateLimitAuthError(res.error) && attempt < maxRetries) {
          const delay = Math.floor(
            1000 * Math.pow(1.5, attempt) + Math.random() * 800
          );
          setRetryStatus(`登录高峰安全排队中 (第 ${attempt}/${maxRetries} 次)...`);
          await new Promise((r) => setTimeout(r, delay));
          continue;
        }
        return res;
      }
      return {
        data: { user: null, session: null },
        error: { message: "登录请求超时，请稍后重试", status: 408 } as {
          message: string;
          status?: number;
        },
      };
    };

    const signUpWithBackoff = async (
      email: string,
      pass: string,
      options: { data?: { username: string; nickname: string }; captchaToken?: string },
      maxRetries = authMaxRetries
    ) => {
      for (let attempt = 1; attempt <= maxRetries; attempt++) {
        const res = await supabase.auth.signUp({
          email,
          password: pass,
          options,
        });
        if (!res.error) return res;
        if (!options.captchaToken && isRateLimitAuthError(res.error) && attempt < maxRetries) {
          const delay = Math.floor(
            1000 * Math.pow(1.5, attempt) + Math.random() * 800
          );
          setRetryStatus(`注册服务高峰排队中 (第 ${attempt}/${maxRetries} 次)...`);
          await new Promise((r) => setTimeout(r, delay));
          continue;
        }
        return res;
      }
      return {
        data: { user: null, session: null },
        error: { message: "注册请求超时，请稍后重试", status: 408 } as {
          message: string;
          status?: number;
        },
      };
    };

    const clearCrossAccountClientCaches = async () => {
      clearAllUserSessionArtifacts();
      try {
        localStorage.removeItem("enway_offline_submission_tasks");
      } catch {}
      try {
        const m = await import("@/lib/submissionQueue");
        m.clearPendingSubmissionTasks();
      } catch {}
    };

    try {
      setLoginSyncInProgress(true);
      if (isRegister) {
        const { data, error } = await signUpWithBackoff(internalEmail, password, {
          data: {
            username: cleanUsername,
            nickname: cleanUsername,
          },
          ...(activeCaptchaToken ? { captchaToken: activeCaptchaToken } : {}),
        });

        if (error) {
          if (error.message.includes("User already registered")) {
            throw new Error("该用户名/学号已被注册，请直接登录");
          }
          throw error;
        }

        let activeSession = data?.session || null;
        if (!activeSession && !activeCaptchaToken) {
          const { data: signInData, error: signInErr } = await signInWithBackoff(
            internalEmail,
            password
          );
          if (signInErr) throw signInErr;
          activeSession = signInData?.session || null;
        }

        const activeUser =
          activeSession?.user ||
          (await supabase.auth.getSession()).data.session?.user ||
          null;
        if (!activeUser) {
          throw new Error("注册已完成但未能自动建立会话，请切换登录页面直接登录");
        }

        await clearCrossAccountClientCaches();
        setLastLocalUserId(activeUser.id);

        try {
          await touchUserActivityThrottled();
        } catch {}

        setSuccessMsg("注册成功！正在进入系统...");
        const targetUrl = getSafeRedirectTarget();
        setLoginSyncInProgress(false);
        router.replace(targetUrl);
      } else {
        // Capture previous local owner BEFORE signInWithPassword so no auth listener can pre-empt cross-account check (P0-1)
        const prevUserIdBeforeAuth = getLastLocalUserId();

        const { data: signInData, error } = await signInWithBackoff(
          internalEmail,
          password,
          activeCaptchaToken
        );

        if (error) {
          if (error.message.includes("Invalid login credentials")) {
            throw new Error("用户名或密码错误，请核对后重试");
          }
          throw error;
        }

        const signedInUserId =
          signInData?.user?.id ||
          signInData?.session?.user?.id ||
          (await supabase.auth.getSession()).data.session?.user?.id ||
          null;

        if (signedInUserId && (!prevUserIdBeforeAuth || prevUserIdBeforeAuth !== signedInUserId)) {
          await clearCrossAccountClientCaches();
        }
        if (signedInUserId) {
          setLastLocalUserId(signedInUserId);
        }

        // Refresh login sync lock heartbeat so slow networks never trip 30s AuthGuard timeout prematurely (P2-4)
        setLoginSyncInProgress(true);
        setSuccessMsg("登录成功，正在同步学习进度...");

        const { downloadBackupFromCloud } = await import("@/lib/storage/cloud");

        try {
          await touchUserActivityThrottled();
        } catch {}

        let shouldEnqueueMergeWriteback = false;
        try {
          const downloadRes = await downloadBackupFromCloud({ mode: "merge" });
          if (downloadRes.success) {
            try {
              sessionStorage.removeItem("enway_login_sync_warning");
              window.dispatchEvent(new CustomEvent("enway_sync_warning_updated"));
            } catch {}
            if (downloadRes.needsUpload) {
              shouldEnqueueMergeWriteback = true;
            }
            console.log("云端 V2 档案同步完成");
          } else if (downloadRes.legacyV1) {
            console.info("检测到旧版 v1 云端存档，已跳过自动恢复，用户可在个人中心点击备份覆盖升级为 V2。");
          } else if (
            downloadRes.error &&
            !downloadRes.noCloudBackup &&
            !downloadRes.error.includes("暂无备份文件")
          ) {
            try {
              sessionStorage.setItem(
                "enway_login_sync_warning",
                `登录时未能同步云端进度（${downloadRes.error}），请稍后在个人中心手动同步。`
              );
              window.dispatchEvent(new CustomEvent("enway_sync_warning_updated"));
            } catch {}
          }

          setLoginSyncInProgress(true);
          const lastRecon = getLastReconcileTimestamp(signedInUserId);
          if (Date.now() - lastRecon > 7 * 24 * 60 * 60 * 1000) {
            try {
              const { reconcileLearningState } = await import(
                "@/lib/storage/reconcile"
              );
              const recon = await reconcileLearningState();
              if (recon.completed) {
                setLastReconcileTimestamp(signedInUserId, Date.now());
              }
            } catch (reconErr) {
              console.warn("Reconcile skipped/failed:", reconErr);
            }
          }
        } catch (syncErr) {
          console.warn("Cloud backup pull or reconcile skipped/empty:", syncErr);
        }

        const targetUrl = getSafeRedirectTarget();
        setLoginSyncInProgress(false);
        if (shouldEnqueueMergeWriteback) {
          try {
            const { enqueueSubmissionTask } = await import("@/lib/submissionQueue");
            enqueueSubmissionTask("cloud_backup", { reason: "login_merge_writeback" });
          } catch (queueErr) {
            console.warn("Enqueue login merge writeback skipped:", queueErr);
          }
        }
        router.replace(targetUrl);
      }
    } catch (err: unknown) {
      resetTurnstile();
      const errMsg =
        err instanceof Error
          ? err.message
          : typeof err === "object" && err !== null && "message" in err
            ? String((err as { message?: unknown }).message || "")
            : "";
      const lowerMsg = errMsg.toLowerCase();
      if (lowerMsg.includes("captcha")) {
        setErrorMsg("人机验证未通过或已过期，请重新完成安全校验后再试");
      } else if (lowerMsg.includes("password should be at least") || lowerMsg.includes("weak password")) {
        setErrorMsg(`新密码不符合安全要求：${NEW_PASSWORD_HINT}`);
      } else {
        setErrorMsg(sanitizeClientErrorMessage(err, "操作失败，请稍后重试"));
      }
    } finally {
      setLoginSyncInProgress(false);
      setLoading(false);
    }
  };

  const handleForgotSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setForgotNotice(null);
    setCopiedCode(false);

    const uname = forgotUsername.trim().toLowerCase();
    if (!uname) {
      setForgotNotice({ type: "error", text: "请输入用户名或学号" });
      return;
    }
    const pwdErr = validateNewPassword(forgotNewPassword);
    if (pwdErr) {
      setForgotNotice({ type: "error", text: pwdErr });
      return;
    }
    if (forgotNewPassword !== forgotConfirmPassword) {
      setForgotNotice({ type: "error", text: "两次输入的新密码不一致" });
      return;
    }
    if (TURNSTILE_SITE_KEY && !forgotCaptchaToken) {
      setForgotNotice({ type: "error", text: "请先完成下方人机验证后再提交" });
      return;
    }

    try {
      setForgotLoading(true);
      const { data, error } = await supabase.rpc(
        "submit_unauthenticated_password_reset_request",
        {
          input_username: uname,
          new_plain_password: forgotNewPassword,
        }
      );

      if (error) throw error;

      const vCode =
        data && typeof data === "object" && typeof data.verification_code === "string"
          ? data.verification_code
          : undefined;
      setForgotNotice({
        type: "success",
        text:
          data?.message ||
          "已提交密码重置申请，请妥善保存核验码并告知管理员审核。",
        verificationCode: vCode,
      });
      setForgotNewPassword("");
      setForgotConfirmPassword("");
      setForgotCaptchaToken(null);
      setForgotTurnstileResetSeq((seq) => seq + 1);
    } catch (err: unknown) {
      setForgotCaptchaToken(null);
      setForgotTurnstileResetSeq((seq) => seq + 1);
      setForgotNotice({
        type: "error",
        text: sanitizeClientErrorMessage(err, "提交重置密码申请失败，请稍后重试"),
      });
    } finally {
      setForgotLoading(false);
    }
  };

  const isRegistrationBlocked =
    settings && (!settings.registrationEnabled || settings.isFull);

  return (
    <div className="relative min-h-[calc(100dvh-2rem)] flex items-start lg:items-center justify-center px-0 sm:px-4 py-2 sm:py-10 overflow-hidden">
      {/* Decorative floating gradient orbs (full motion mode only) */}
      <div
        aria-hidden="true"
        className="orb orb-indigo decor-loop animate-float-slow w-[26rem] h-[26rem] -top-28 -left-28"
      />
      <div
        aria-hidden="true"
        className="orb orb-sky decor-loop animate-float-slow-alt w-[28rem] h-[28rem] -bottom-32 -right-24"
      />
      <div
        aria-hidden="true"
        className="orb orb-coral decor-loop animate-float-slow w-[22rem] h-[22rem] top-1/4 right-1/4"
      />

      <div className="relative z-10 w-full max-w-4xl grid grid-cols-1 lg:grid-cols-[1.08fr_1fr] rounded-xl border border-border bg-surface shadow-pop overflow-hidden animate-modal-in">
        {/* Left Brand Showcase Panel (compact single-row header on <lg, full showcase on lg+) */}
        <div className="relative bg-brand text-primary-fg px-4 py-3.5 lg:p-8 flex flex-col justify-between overflow-hidden">
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-brand-wide opacity-90"
          />
          <div className="relative z-10 space-y-0 lg:space-y-6">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 lg:w-10 lg:h-10 rounded-xl bg-surface/20 backdrop-blur-md border border-primary-fg/25 flex items-center justify-center font-black font-reading text-sm lg:text-base shadow-1 shrink-0">
                EW
              </div>
              <div className="min-w-0">
                <div className="text-sm font-extrabold tracking-wide leading-tight">
                  ENWAY 考研英语
                </div>
                <div className="text-[11px] opacity-85 truncate">
                  历年真题精读与模考 · 多端自动同步
                </div>
              </div>
            </div>

            <div className="hidden lg:block space-y-2.5">
              <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight leading-snug">
                沉浸研习历年真题
                <br />
                每一分进步清晰可见
              </h1>
              <p className="text-xs sm:text-sm opacity-90 leading-relaxed max-w-sm">
                英语一、英语二历年真题精读与模考，多端自动同步进度。
              </p>
            </div>

            {/* Inline SVG Brand Illustration (Zero external asset / CSP-safe) */}
            <div className="hidden lg:block py-2" aria-hidden="true">
              <svg
                viewBox="0 0 320 148"
                className="w-full max-w-[300px] h-auto drop-shadow-sm"
                fill="none"
              >
                <rect x="14" y="16" width="176" height="114" rx="16" fill="rgb(255 255 255 / 0.14)" stroke="rgb(255 255 255 / 0.35)" strokeWidth="1.5" />
                <rect x="30" y="34" width="96" height="10" rx="5" fill="rgb(255 255 255 / 0.78)" />
                <rect x="30" y="54" width="140" height="7" rx="3.5" fill="rgb(255 255 255 / 0.42)" />
                <rect x="30" y="68" width="124" height="7" rx="3.5" fill="rgb(255 255 255 / 0.35)" />
                <rect x="30" y="88" width="66" height="24" rx="8" fill="rgb(255 255 255 / 0.25)" />
                <rect x="104" y="88" width="66" height="24" rx="8" fill="rgb(255 255 255 / 0.92)" />
                <circle cx="246" cy="74" r="44" fill="rgb(255 255 255 / 0.14)" stroke="rgb(255 255 255 / 0.32)" strokeWidth="1.5" />
                <circle cx="246" cy="74" r="32" stroke="rgb(255 255 255 / 0.28)" strokeWidth="6" />
                <circle cx="246" cy="74" r="32" stroke="rgb(255 255 255 / 0.95)" strokeWidth="6" strokeDasharray="155 205" strokeLinecap="round" transform="rotate(-90 246 74)" />
                <path d="M235 74l7 7 15-16" stroke="rgb(255 255 255)" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
                <circle cx="205" cy="26" r="5" fill="rgb(255 255 255 / 0.7)" />
                <circle cx="294" cy="118" r="7" fill="rgb(255 255 255 / 0.45)" />
              </svg>
            </div>
          </div>

          <ul className="relative z-10 hidden lg:grid grid-cols-1 gap-2.5 pt-4 border-t border-primary-fg/20 text-xs">
            <li className="stagger-item flex items-center gap-2.5" style={{ "--i": 0 } as React.CSSProperties}>
              <span className="w-5 h-5 rounded-full bg-surface/20 flex items-center justify-center text-[11px] font-bold">1</span>
              <span>双栏分屏阅读 · 即划即查词与原文高亮</span>
            </li>
            <li className="stagger-item flex items-center gap-2.5" style={{ "--i": 1 } as React.CSSProperties}>
              <span className="w-5 h-5 rounded-full bg-surface/20 flex items-center justify-center text-[11px] font-bold">2</span>
              <span>离线可用 · 断网作答不丢失</span>
            </li>
            <li className="stagger-item flex items-center gap-2.5" style={{ "--i": 2 } as React.CSSProperties}>
              <span className="w-5 h-5 rounded-full bg-surface/20 flex items-center justify-center text-[11px] font-bold">3</span>
              <span>云端加密同步 · 多设备无缝续学</span>
            </li>
          </ul>
        </div>

        {/* Right Form Panel */}
        <div className="px-4 py-4 sm:p-8 bg-surface flex flex-col justify-center">
          <div
            key={isRegister ? "register-head" : "login-head"}
            className="mb-4 sm:mb-6 animate-tab-fade-in"
          >
            <h2 className="text-lg sm:text-xl font-extrabold text-fg tracking-tight">
              {isRegister ? "创建学员账号" : "欢迎回到 Enway"}
            </h2>
            <p className="text-xs text-fg-muted mt-0.5 sm:mt-1">
              {isRegister
                ? "注册后即可开始刷题并同步学习进度"
                : "输入用户名或学号登录"}
            </p>
          </div>

          {settings && !settings.registrationEnabled && (
            <div className="mb-4 p-3 bg-warning-soft border border-warning/30 rounded-xl flex items-center gap-2 text-xs text-fg">
              <Lock className="w-4 h-4 text-warning shrink-0" />
              <span>系统已由管理员暂停新学员注册，已注册学员可正常登录。</span>
            </div>
          )}
          {settings && settings.isFull && (
            <div className="mb-4 p-3 bg-warning-soft border border-warning/30 rounded-xl flex items-center gap-2 text-xs text-fg">
              <Users className="w-4 h-4 text-warning shrink-0" />
              <span>
                注册学员已达到系统设定的最大人数上限（{settings.maxStudentsLimit}人），暂不开放新注册。
              </span>
            </div>
          )}

          <div className="relative grid grid-cols-2 p-1 bg-surface-2 border border-border rounded-xl mb-4 sm:mb-5">
            <span
              aria-hidden="true"
              className={`pointer-events-none absolute top-1 bottom-1 left-1 w-[calc(50%-0.25rem)] rounded-lg bg-brand shadow-brand transition-transform duration-250 ease-spring will-change-transform ${
                isRegister ? "translate-x-full" : "translate-x-0"
              }`}
            />
            <button
              type="button"
              disabled={loading}
              onClick={() => {
                if (!isRegister || loading) return;
                setIsRegister(false);
                setErrorMsg("");
                setSuccessMsg("");
                setCaptchaToken(null);
                setTurnstileResetSeq((s) => s + 1);
              }}
              className={`relative z-10 py-2 text-xs font-semibold rounded-lg transition-colors duration-200 disabled:cursor-not-allowed ${
                !isRegister ? "text-primary-fg" : "text-fg-muted hover:text-fg"
              }`}
            >
              学员登录
            </button>
            <button
              type="button"
              disabled={loading || Boolean(isRegistrationBlocked)}
              onClick={() => {
                if (isRegister || loading || isRegistrationBlocked) return;
                setIsRegister(true);
                setErrorMsg("");
                setSuccessMsg("");
                setCaptchaToken(null);
                setTurnstileResetSeq((s) => s + 1);
              }}
              className={`relative z-10 py-2 px-1 text-xs font-semibold rounded-lg truncate transition-colors duration-200 disabled:cursor-not-allowed ${
                isRegister
                  ? "text-primary-fg"
                  : isRegistrationBlocked
                    ? "text-fg-subtle opacity-50 cursor-not-allowed"
                    : "text-fg-muted hover:text-fg"
              }`}
            >
              快速注册{isRegistrationBlocked && (settings && !settings.registrationEnabled ? "（已关闭）" : "（已满）")}
            </button>
          </div>

          {errorMsg && (
            <div className="mb-4 p-3 rounded-xl bg-danger-soft border border-danger/30 text-danger text-xs flex items-center gap-2 animate-shake">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}
          {successMsg && (
            <div className="mb-4 p-3 rounded-xl bg-success-soft border border-success/30 text-success text-xs flex items-center gap-2 animate-pop">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{successMsg}</span>
            </div>
          )}

          <form
            key={isRegister ? "register" : "login"}
            onSubmit={handleSubmit}
            className="space-y-3.5 sm:space-y-4 animate-tab-fade-in"
          >
            <div>
              <label className="block text-xs font-semibold text-fg mb-1.5">
                用户名 / 学号
              </label>
              <div className="relative">
                <User className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-fg-subtle pointer-events-none" />
                <Input
                  compact
                  type="text"
                  required
                  autoComplete="username"
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck={false}
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="例如: student01 或 20240901"
                  className="pl-10"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-fg mb-1.5">
                密码
              </label>
              <div className="relative">
                <KeyRound className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-fg-subtle pointer-events-none" />
                <Input
                  compact
                  type="password"
                  required
                  autoComplete={isRegister ? "new-password" : "current-password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={isRegister ? NEW_PASSWORD_HINT : "请输入账号密码"}
                  className="pl-10"
                />
              </div>
              {isRegister && (
                <p className="mt-1 text-[11px] text-fg-subtle">
                  新账号密码要求：{NEW_PASSWORD_HINT}
                </p>
              )}
            </div>

            {TURNSTILE_SITE_KEY && (
              <TurnstileWidget
                siteKey={TURNSTILE_SITE_KEY}
                action={isRegister ? "register" : "login"}
                resetSeq={turnstileResetSeq}
                onTokenChange={setCaptchaToken}
              />
            )}

            <Button
              type="submit"
              disabled={
                loading ||
                (isRegister && Boolean(isRegistrationBlocked)) ||
                (Boolean(TURNSTILE_SITE_KEY) && !captchaToken)
              }
              className="w-full mt-2"
            >
              {loading ? (
                <span className="inline-flex items-center gap-2">
                  <Spinner className="w-4 h-4 text-primary-fg" />
                  <span>
                    {retryStatus || (isRegister ? "正在处理注册..." : "安全登录中...")}
                  </span>
                </span>
              ) : (
                <span>{isRegister ? "立即完成注册" : "安全登录系统"}</span>
              )}
            </Button>
          </form>

          {!isRegister && (
            <div className="mt-3 flex justify-end">
              <button
                type="button"
                onClick={() => {
                  setShowForgotModal(true);
                  setForgotNotice(null);
                  setForgotUsername(username);
                  setForgotNewPassword("");
                  setForgotConfirmPassword("");
                }}
                className="text-xs text-fg-muted hover:text-primary transition-colors inline-flex items-center gap-1"
              >
                <HelpCircle className="w-3.5 h-3.5" />
                <span>忘记密码？申请重置</span>
              </button>
            </div>
          )}
        </div>
      </div>

      <Modal
        open={showForgotModal}
        disableClose={forgotLoading}
        onClose={() => {
          if (forgotLoading) return;
          clearCopyCodeTimer();
          setCopiedCode(false);
          setForgotCaptchaToken(null);
          setForgotTurnstileResetSeq((seq) => seq + 1);
          setShowForgotModal(false);
        }}
        title="申请重置密码"
      >
        <div className="space-y-3.5">
          <div className="p-3 rounded-xl bg-warning-soft border border-warning/30 text-[11px] text-fg leading-relaxed">
            提交后将生成 6 位核验码，请告知管理员审核通过后生效。
          </div>

          {forgotNotice && (
            <div
              className={`p-3 rounded-xl text-xs flex flex-col gap-2 border ${
                forgotNotice.type === "success"
                  ? "bg-success-soft border-success/30 text-success animate-pop"
                  : "bg-danger-soft border-danger/30 text-danger animate-shake"
              }`}
            >
              <div className="flex items-start gap-2">
                {forgotNotice.type === "success" ? (
                  <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                ) : (
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                )}
                <span className="flex-1">{forgotNotice.text}</span>
              </div>
              {forgotNotice.verificationCode && (
                <div className="space-y-1.5 px-3 py-2.5 rounded-lg bg-surface border border-primary/30 text-fg">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] text-fg-muted font-medium">
                      6 位核验码（24 小时内有效，仅显示一次）
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        const code = forgotNotice.verificationCode;
                        if (!code) return;
                        navigator.clipboard
                          ?.writeText(code)
                          .then(() => {
                            clearCopyCodeTimer();
                            setCopiedCode(true);
                            copyCodeTimerRef.current = setTimeout(() => {
                              copyCodeTimerRef.current = null;
                              setCopiedCode(false);
                            }, 2000);
                          })
                          .catch(() => {});
                      }}
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-surface-2 hover:bg-primary-soft text-primary text-[11px] font-semibold border border-border transition-colors"
                    >
                      {copiedCode ? (
                        <>
                          <Check className="w-3 h-3" />
                          <span>已复制</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3 h-3" />
                          <span>复制</span>
                        </>
                      )}
                    </button>
                  </div>
                  <div className="font-mono font-extrabold text-base tracking-[0.25em] text-primary select-all">
                    {forgotNotice.verificationCode}
                  </div>
                  <p className="text-[10px] text-fg-subtle leading-relaxed">
                    关闭后无法再次查看，请妥善保存并告知管理员审核。
                  </p>
                </div>
              )}
            </div>
          )}

          <form onSubmit={handleForgotSubmit} className="space-y-3.5">
            <div>
              <label className="block text-xs font-medium text-fg mb-1">
                账号用户名 / 学号
              </label>
              <Input
                compact
                type="text"
                required
                autoComplete="username"
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                value={forgotUsername}
                onChange={(e) => setForgotUsername(e.target.value)}
                placeholder="请输入您的账号用户名"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-fg mb-1">
                期望设置的新密码
              </label>
              <Input
                compact
                type="password"
                required
                autoComplete="new-password"
                value={forgotNewPassword}
                onChange={(e) => setForgotNewPassword(e.target.value)}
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
                autoComplete="new-password"
                value={forgotConfirmPassword}
                onChange={(e) => setForgotConfirmPassword(e.target.value)}
                placeholder="再次输入新密码"
              />
            </div>

            {TURNSTILE_SITE_KEY && showForgotModal && (
              <TurnstileWidget
                siteKey={TURNSTILE_SITE_KEY}
                action="forgot_password"
                resetSeq={forgotTurnstileResetSeq}
                onTokenChange={setForgotCaptchaToken}
              />
            )}

            <div className="pt-2 flex items-center justify-end gap-2">
              <Button
                type="button"
                variant="secondary"
                size="sm"
                disabled={forgotLoading}
                onClick={() => {
                  if (forgotLoading) return;
                  clearCopyCodeTimer();
                  setCopiedCode(false);
                  setForgotCaptchaToken(null);
                  setForgotTurnstileResetSeq((seq) => seq + 1);
                  setShowForgotModal(false);
                }}
              >
                关闭
              </Button>
              <Button
                type="submit"
                size="sm"
                disabled={forgotLoading || (Boolean(TURNSTILE_SITE_KEY) && !forgotCaptchaToken)}
              >
                {forgotLoading && <Spinner className="w-3.5 h-3.5 text-primary-fg" />}
                <span>{forgotLoading ? "正在提交..." : "提交改密申请"}</span>
              </Button>
            </div>
          </form>
        </div>
      </Modal>
    </div>
  );
}
