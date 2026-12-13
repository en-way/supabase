"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { supabase } from "@/lib/supabase";
import { forceRevokedLocalSignOut } from "@/lib/authSession";
import { sanitizeClientErrorMessage } from "@/lib/errorSanitizer";
import { NEW_PASSWORD_HINT, validateNewPassword } from "@/lib/passwordPolicy";
import { parseUserAgent } from "@/lib/deviceParser";
import type {
  ChangePasswordOutcome,
  LoginSessionItem,
  PasswordResetRequestRecord,
  RevokeSessionOutcome,
  UserProfile,
} from "@/types/user";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Spinner } from "@/components/ui/Feedback";
import { Input } from "@/components/ui/Field";
import { Modal } from "@/components/ui/Modal";
import {
  AlertCircle,
  AlertTriangle,
  Check,
  CheckCircle2,
  ChevronDown,
  Copy,
  KeyRound,
  Laptop,
  LogOut,
  Monitor,
  RefreshCw,
  ShieldCheck,
  Smartphone,
  Tablet,
} from "lucide-react";

function getErrorMessage(err: unknown, fallback: string): string {
  return sanitizeClientErrorMessage(err, fallback);
}

function formatSessionTime(iso?: string | null): string {
  if (!iso) return "--";
  const ts = Date.parse(iso);
  if (!Number.isFinite(ts)) return "--";
  const diffMs = Date.now() - ts;
  if (diffMs >= 0 && diffMs < 60_000) return "刚刚活跃";
  if (diffMs >= 0 && diffMs < 3600_000) return `${Math.floor(diffMs / 60_000)} 分钟前`;
  if (diffMs >= 0 && diffMs < 86_400_000) return `${Math.floor(diffMs / 3600_000)} 小时前`;
  return new Date(ts).toLocaleString();
}

export interface ProfileSecuritySectionProps {
  profile: UserProfile | null;
  userId: string | null;
  activePwdRequest: PasswordResetRequestRecord | null;
  onRefreshPwdRequest: (uid: string) => Promise<void>;
  onNotify: (tone: "success" | "info" | "error", text: string) => void;
}

export function ProfileSecuritySection({
  profile,
  userId,
  activePwdRequest,
  onRefreshPwdRequest,
  onNotify,
}: ProfileSecuritySectionProps) {
  // Self-service password change state (all roles verify old password)
  const [oldPasswordInput, setOldPasswordInput] = useState("");
  const [newPasswordInput, setNewPasswordInput] = useState("");
  const [confirmPasswordInput, setConfirmPasswordInput] = useState("");
  const [pwdLoading, setPwdLoading] = useState(false);
  const [pwdNotice, setPwdNotice] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  // Forgot-password blind reset shortcut (non-super_admin only)
  const [showForgotPanel, setShowForgotPanel] = useState(false);
  const [forgotNewPassword, setForgotNewPassword] = useState("");
  const [forgotConfirmPassword, setForgotConfirmPassword] = useState("");
  const [forgotLoading, setForgotLoading] = useState(false);
  const [forgotNotice, setForgotNotice] = useState<{
    type: "success" | "error";
    text: string;
    verificationCode?: string;
  } | null>(null);
  const [copiedCode, setCopiedCode] = useState(false);
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [withdrawing, setWithdrawing] = useState(false);
  const [showWithdrawConfirm, setShowWithdrawConfirm] = useState(false);

  // Login devices management state
  const [sessions, setSessions] = useState<LoginSessionItem[]>([]);
  const [loadingSessions, setLoadingSessions] = useState(false);
  const [sessionsError, setSessionsError] = useState<string | null>(null);
  const [revokingId, setRevokingId] = useState<string | null>(null);
  const [revokeConfirmTarget, setRevokeConfirmTarget] = useState<
    null | { kind: "single"; session: LoginSessionItem } | { kind: "all_others" }
  >(null);

  const mountedRef = useRef(true);
  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      if (copyTimerRef.current !== null) {
        clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  const triggerRevokedSignOut = useCallback(
    (msg?: string) => {
      onNotify("error", msg || "当前设备登录会话已失效或已被远程下线，请重新登录");
      void forceRevokedLocalSignOut();
    },
    [onNotify]
  );

  const loadLoginSessions = useCallback(async () => {
    if (!userId) return;
    setLoadingSessions(true);
    setSessionsError(null);
    try {
      const { data, error } = await supabase.rpc("get_my_login_sessions");
      if (error) throw error;
      if (!mountedRef.current) return;
      const parsed = data as {
        success?: boolean;
        error_code?: string;
        message?: string;
        sessions?: LoginSessionItem[];
      } | null;
      if (parsed?.error_code === "SESSION_REVOKED") {
        setSessions([]);
        setSessionsError(parsed.message || "当前设备登录会话已失效或已被远程下线，请重新登录");
        triggerRevokedSignOut(parsed.message);
        return;
      }
      setSessions(Array.isArray(parsed?.sessions) ? parsed.sessions : []);
    } catch (err: unknown) {
      if (mountedRef.current) {
        const rawMsg =
          err instanceof Error
            ? err.message
            : typeof err === "object" && err !== null && "message" in err
              ? String((err as { message?: unknown }).message || "")
              : "";
        if (/SESSION_REVOKED/i.test(rawMsg)) {
          triggerRevokedSignOut();
          return;
        }
        setSessionsError(getErrorMessage(err, "获取登录设备列表失败，请稍后刷新重试"));
      }
    } finally {
      if (mountedRef.current) setLoadingSessions(false);
    }
  }, [userId, triggerRevokedSignOut]);

  useEffect(() => {
    if (userId) {
      void loadLoginSessions();
    }
  }, [userId, loadLoginSessions]);

  const dispatchPwdRequestChanged = () => {
    if (typeof window !== "undefined") {
      try {
        window.dispatchEvent(new CustomEvent("enway_pwd_request_changed"));
      } catch {}
    }
  };

  const handleSelfChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwdNotice(null);

    if (!oldPasswordInput) {
      setPwdNotice({ type: "error", text: "请输入当前正在使用的原密码" });
      return;
    }
    const pwdErr = validateNewPassword(newPasswordInput);
    if (pwdErr) {
      setPwdNotice({ type: "error", text: pwdErr });
      return;
    }
    if (newPasswordInput !== confirmPasswordInput) {
      setPwdNotice({ type: "error", text: "两次输入的新密码不一致" });
      return;
    }
    if (newPasswordInput === oldPasswordInput) {
      setPwdNotice({ type: "error", text: "新密码不能与原密码相同" });
      return;
    }

    setPwdLoading(true);
    try {
      const { data, error } = await supabase.rpc("change_own_password", {
        old_plain_password: oldPasswordInput,
        new_plain_password: newPasswordInput,
      });
      if (error) throw error;

      const res = (data as ChangePasswordOutcome | null) ?? { success: false };
      if (!res.success) {
        if (res.error_code === "SESSION_REVOKED") {
          triggerRevokedSignOut(res.message);
          return;
        }
        setPwdNotice({
          type: "error",
          text: res.message || "原密码校验未通过，请核对后重试",
        });
        return;
      }

      const okMsg = res.message || "密码修改成功，即刻生效！";
      setPwdNotice({ type: "success", text: okMsg });
      onNotify("success", okMsg);
      setOldPasswordInput("");
      setNewPasswordInput("");
      setConfirmPasswordInput("");
      if (userId) {
        await Promise.all([onRefreshPwdRequest(userId), loadLoginSessions()]);
      }
      dispatchPwdRequestChanged();
    } catch (err: unknown) {
      setPwdNotice({
        type: "error",
        text: getErrorMessage(err, "修改密码失败，请稍后重试"),
      });
    } finally {
      if (mountedRef.current) setPwdLoading(false);
    }
  };

  const handleSubmitForgotReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setForgotNotice(null);
    setCopiedCode(false);

    if (!profile?.username) {
      setForgotNotice({ type: "error", text: "未读取到当前账号名，请刷新后重试" });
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

    setForgotLoading(true);
    try {
      const { data, error } = await supabase.rpc(
        "submit_authenticated_forgot_password_request",
        {
          new_plain_password: forgotNewPassword,
        }
      );
      if (error) throw error;

      const res =
        (data as {
          success?: boolean;
          error_code?: string;
          message?: string;
          verification_code?: string;
        } | null) ?? { success: false };

      if (res.error_code === "SESSION_REVOKED") {
        triggerRevokedSignOut(res.message);
        return;
      }

      if (!res.success || !res.verification_code) {
        setForgotNotice({
          type: "error",
          text: res.message || "当前暂无法提交忘记密码申请，请稍后重试",
        });
        if (userId) await onRefreshPwdRequest(userId);
        return;
      }

      setForgotNotice({
        type: "success",
        text:
          res.message ||
          "已提交密码重置申请，请将下方 6 位核验码提供给管理员审核。",
        verificationCode: res.verification_code,
      });
      setForgotNewPassword("");
      setForgotConfirmPassword("");
      if (userId) await onRefreshPwdRequest(userId);
      dispatchPwdRequestChanged();
    } catch (err: unknown) {
      setForgotNotice({
        type: "error",
        text: getErrorMessage(err, "提交重置申请失败，请稍后重试"),
      });
    } finally {
      if (mountedRef.current) setForgotLoading(false);
    }
  };

  const handleConfirmWithdraw = async () => {
    setShowWithdrawConfirm(false);
    setWithdrawing(true);
    setPwdNotice(null);
    try {
      const { error } = await supabase.rpc("cancel_own_password_reset_request");
      if (error) throw error;
      onNotify("success", "已成功撤回该忘记密码重置申请。");
      setForgotNotice(null);
      if (userId) await onRefreshPwdRequest(userId);
      dispatchPwdRequestChanged();
    } catch (err: unknown) {
      const rawMsg =
        err instanceof Error
          ? err.message
          : typeof err === "object" && err !== null && "message" in err
            ? String((err as { message?: unknown }).message || "")
            : "";
      if (/SESSION_REVOKED/i.test(rawMsg)) {
        triggerRevokedSignOut();
        return;
      }
      onNotify("error", getErrorMessage(err, "撤回申请失败，请重试"));
    } finally {
      if (mountedRef.current) setWithdrawing(false);
    }
  };

  const handleConfirmRevokeSession = async () => {
    const target = revokeConfirmTarget;
    if (!target || revokingId !== null) return;
    setRevokeConfirmTarget(null);
    const key = target.kind === "all_others" ? "__all__" : target.session.id;
    setRevokingId(key);
    try {
      const { data, error } = await supabase.rpc(
        "revoke_my_login_session",
        target.kind === "all_others"
          ? { p_session_id: null, p_revoke_all_others: true }
          : { p_session_id: target.session.id, p_revoke_all_others: false }
      );
      if (error) throw error;
      const res = (data as (RevokeSessionOutcome & { error_code?: string }) | null) ?? {
        success: false,
      };
      if (res.error_code === "SESSION_REVOKED") {
        triggerRevokedSignOut(res.message);
        return;
      }
      if (!res.success) {
        onNotify("error", res.message || "下线设备失败，请重试");
      } else {
        onNotify("success", res.message || "已下线目标设备");
      }
      await loadLoginSessions();
    } catch (err: unknown) {
      const rawMsg =
        err instanceof Error
          ? err.message
          : typeof err === "object" && err !== null && "message" in err
            ? String((err as { message?: unknown }).message || "")
            : "";
      if (/SESSION_REVOKED/i.test(rawMsg)) {
        triggerRevokedSignOut();
        return;
      }
      onNotify("error", getErrorMessage(err, "下线设备发生异常，请重试"));
    } finally {
      if (mountedRef.current) setRevokingId(null);
    }
  };

  const otherSessionsCount = sessions.filter((s) => !s.is_current).length;
  const isSuperAdmin = profile?.role === "super_admin";
  const isPwdReqExpired = Boolean(
    activePwdRequest?.expires_at &&
      Number.isFinite(Date.parse(activePwdRequest.expires_at)) &&
      Date.parse(activePwdRequest.expires_at) <= Date.now()
  );
  const hasPendingReset = Boolean(activePwdRequest?.status === "pending" && !isPwdReqExpired);

  const renderDeviceIcon = (kind: ReturnType<typeof parseUserAgent>["kind"]) => {
    if (kind === "mobile") return <Smartphone className="w-4 h-4" />;
    if (kind === "tablet") return <Tablet className="w-4 h-4" />;
    if (kind === "desktop") return <Monitor className="w-4 h-4" />;
    return <Laptop className="w-4 h-4" />;
  };

  return (
    <div className="space-y-6">
      {/* Pending Unauthenticated / Forgot-Password Security Alert */}
      {hasPendingReset && activePwdRequest && (
        <Card className="p-5 bg-warning-soft border-warning/35 space-y-3">
          {activePwdRequest.request_source === "unauthenticated" && (
            <div className="p-3 rounded-xl bg-danger-soft border border-danger/35 text-danger text-xs flex items-start gap-2.5 leading-relaxed">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <div className="space-y-0.5">
                <p className="font-bold">安全提醒：账号存在待审核的忘记密码申请</p>
                <p>
                  如非本人操作，请立即撤回申请并修改密码。
                  {activePwdRequest.expires_at
                    ? `（将于 ${new Date(activePwdRequest.expires_at).toLocaleString()} 自动过期）`
                    : ""}
                </p>
              </div>
            </div>
          )}

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
            <div className="space-y-1 min-w-0">
              <div className="flex items-center gap-2">
                <span className="relative flex h-2.5 w-2.5 shrink-0">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-warning opacity-75" />
                  <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-warning" />
                </span>
                <span className="text-xs font-bold text-fg">
                  忘记密码重置申请待审核
                </span>
              </div>
              <p className="text-[11px] text-fg-muted">
                提交于 {new Date(activePwdRequest.created_at).toLocaleString()}
                {" · "}请将 6 位核验码告知管理员审核，通过后新密码立即生效。
              </p>
            </div>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => setShowWithdrawConfirm(true)}
              disabled={withdrawing}
              className="shrink-0"
            >
              {withdrawing ? "撤回中..." : "撤回此申请"}
            </Button>
          </div>
        </Card>
      )}

      {/* Card 1: Self-Service Password Change (All Roles Verify Old Password) */}
      <Card accent="brand" className="p-4 sm:p-6 space-y-5">
        <div className="flex items-start justify-between gap-3 pb-4 border-b border-border">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-primary-soft border border-primary/25 text-primary-soft-fg flex items-center justify-center shrink-0">
              <KeyRound className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h3 className="text-base font-bold text-fg">修改登录密码</h3>
              <p className="text-xs text-fg-subtle mt-0.5">
                修改后其他设备将自动退出登录
              </p>
            </div>
          </div>
          <Badge tone="success" className="shrink-0">
            即时生效
          </Badge>
        </div>

        {pwdNotice && (
          <div
            role="status"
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
            <span className="flex-1 font-medium leading-relaxed">{pwdNotice.text}</span>
          </div>
        )}

        <form onSubmit={handleSelfChangePassword} className="max-w-md space-y-3.5">
          <div>
            <label className="block text-xs font-medium text-fg mb-1">当前原密码</label>
            <Input
              compact
              type="password"
              required
              autoComplete="current-password"
              value={oldPasswordInput}
              onChange={(e) => setOldPasswordInput(e.target.value)}
              placeholder="请输入当前正在使用的密码"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-fg mb-1">新密码</label>
            <Input
              compact
              type="password"
              required
              autoComplete="new-password"
              value={newPasswordInput}
              onChange={(e) => setNewPasswordInput(e.target.value)}
              placeholder={NEW_PASSWORD_HINT}
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-fg mb-1">确认新密码</label>
            <Input
              compact
              type="password"
              required
              autoComplete="new-password"
              value={confirmPasswordInput}
              onChange={(e) => setConfirmPasswordInput(e.target.value)}
              placeholder="再次输入新密码"
            />
          </div>

          <div className="pt-1 flex flex-wrap items-center gap-3">
            <Button type="submit" size="sm" disabled={pwdLoading}>
              {pwdLoading && <Spinner className="w-3.5 h-3.5 text-primary-fg" />}
              <span>{pwdLoading ? "更新中..." : "修改密码"}</span>
            </Button>
            <span className="text-[11px] text-fg-subtle">
              原密码连续输错 5 次将锁定 15 分钟
            </span>
          </div>
        </form>

        {/* Forgot Original Password Area */}
        <div className="pt-4 border-t border-border/70">
          {isSuperAdmin ? (
            <p className="text-xs text-fg-muted leading-relaxed">
              超级管理员不支持前台重置密码，如遗忘请在数据库后台处理。
            </p>
          ) : (
            <div className="space-y-3">
              <button
                type="button"
                onClick={() => setShowForgotPanel((prev) => !prev)}
                aria-expanded={showForgotPanel}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary hover:text-primary-hover transition-colors"
              >
                <ChevronDown
                  className={`w-3.5 h-3.5 transition-transform duration-200 ${
                    showForgotPanel ? "rotate-180" : ""
                  }`}
                />
                <span>忘记原密码？申请管理员重置</span>
              </button>

              {showForgotPanel && (
                <div className="p-4 rounded-xl bg-surface-2/80 border border-border space-y-3.5 max-w-md animate-in fade-in duration-150">
                  <p className="text-xs text-fg-muted leading-relaxed">
                    提交新密码后将生成 <strong className="text-fg">6 位核验码</strong>，请告知管理员审核通过后生效。
                  </p>

                  {forgotNotice && (
                    <div
                      className={`p-3 rounded-xl text-xs space-y-2 border ${
                        forgotNotice.type === "success"
                          ? "bg-success-soft border-success/30 text-success"
                          : "bg-danger-soft border-danger/30 text-danger"
                      }`}
                    >
                      <p className="font-medium leading-relaxed">{forgotNotice.text}</p>
                      {forgotNotice.verificationCode && (
                        <div className="p-2.5 rounded-lg bg-surface border border-border flex items-center justify-between gap-2 text-fg">
                          <div>
                            <span className="text-[10px] text-fg-subtle block">
                              一次性 6 位核验码（请妥善留存并报给超管）
                            </span>
                            <span className="font-mono text-base font-extrabold tracking-widest text-primary">
                              {forgotNotice.verificationCode}
                            </span>
                          </div>
                          <Button
                            type="button"
                            variant="secondary"
                            size="sm"
                            onClick={() => {
                              if (!forgotNotice.verificationCode) return;
                              navigator.clipboard
                                ?.writeText(forgotNotice.verificationCode)
                                .then(() => {
                                  setCopiedCode(true);
                                  if (copyTimerRef.current !== null) {
                                    clearTimeout(copyTimerRef.current);
                                  }
                                  copyTimerRef.current = setTimeout(() => {
                                    copyTimerRef.current = null;
                                    if (mountedRef.current) setCopiedCode(false);
                                  }, 3000);
                                })
                                .catch(() => {});
                            }}
                          >
                            {copiedCode ? (
                              <Check className="w-3.5 h-3.5 text-success" />
                            ) : (
                              <Copy className="w-3.5 h-3.5" />
                            )}
                            <span>{copiedCode ? "已复制" : "复制"}</span>
                          </Button>
                        </div>
                      )}
                    </div>
                  )}

                  {hasPendingReset ? (
                    <p className="text-xs text-warning font-medium">
                      您当前已有待审核的忘记密码重置申请，请先联系超管审批或撤回后再重新发起。
                    </p>
                  ) : (
                    <form onSubmit={handleSubmitForgotReset} className="space-y-3">
                      <div>
                        <label className="block text-xs font-medium text-fg mb-1">
                          期望重置的新密码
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
                      <Button type="submit" variant="secondary" size="sm" disabled={forgotLoading}>
                        {forgotLoading && <Spinner className="w-3.5 h-3.5" />}
                        <span>{forgotLoading ? "正在生成核验码..." : "提交重置申请并生成 6 位核验码"}</span>
                      </Button>
                    </form>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </Card>

      {/* Card 2: Active Login Devices & Remote Sign-Out */}
      <Card className="p-4 sm:p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-border">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-surface-2 border border-border text-primary flex items-center justify-center shrink-0">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="text-base font-bold text-fg">登录设备</h3>
                <Badge tone="neutral">{sessions.length} 台在线</Badge>
              </div>
              <p className="text-xs text-fg-subtle mt-0.5">
                查看在线设备，发现陌生终端可立即下线
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {otherSessionsCount > 0 && (
              <Button
                type="button"
                variant="danger"
                size="sm"
                disabled={loadingSessions || revokingId !== null}
                onClick={() => setRevokeConfirmTarget({ kind: "all_others" })}
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>一键下线其他设备 ({otherSessionsCount})</span>
              </Button>
            )}
            <Button
              type="button"
              variant="secondary"
              size="sm"
              disabled={loadingSessions}
              onClick={() => void loadLoginSessions()}
              title="刷新登录设备列表"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loadingSessions ? "animate-spin" : ""}`} />
              <span>刷新</span>
            </Button>
          </div>
        </div>

        {sessionsError && (
          <div className="p-3 rounded-xl bg-danger-soft border border-danger/30 text-xs text-danger flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{sessionsError}</span>
          </div>
        )}

        {loadingSessions && sessions.length === 0 ? (
          <div className="py-10 text-center text-xs text-fg-muted flex flex-col items-center gap-2">
            <Spinner className="w-5 h-5 text-primary" />
            <span>正在查询当前账号的活跃登录设备...</span>
          </div>
        ) : sessions.length === 0 ? (
          <div className="py-10 text-center text-xs text-fg-subtle bg-surface-2/60 rounded-xl border border-dashed border-border">
            暂无可展示的活跃登录会话。
          </div>
        ) : (
          <div className="space-y-2.5">
            {sessions.map((s) => {
              const info = parseUserAgent(s.user_agent);
              const lastActive = s.refreshed_at || s.updated_at || s.created_at;
              const isBusy = revokingId === s.id || revokingId === "__all__";
              return (
                <div
                  key={s.id}
                  className={`p-3 sm:p-3.5 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-3 transition-colors ${
                    s.is_current
                      ? "bg-primary-soft/45 border-primary/30"
                      : "bg-surface-2/65 border-border hover:border-border-strong"
                  }`}
                >
                  <div className="flex items-start gap-2.5 sm:gap-3 min-w-0">
                    <div
                      className={`w-8 h-8 sm:w-9 sm:h-9 rounded-lg border flex items-center justify-center shrink-0 mt-0.5 ${
                        s.is_current
                          ? "bg-primary text-primary-fg border-primary"
                          : "bg-surface text-fg-muted border-border"
                      }`}
                    >
                      {renderDeviceIcon(info.kind)}
                    </div>
                    <div className="min-w-0 space-y-0.5 sm:space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-xs font-bold text-fg truncate">
                          {info.label}
                        </span>
                        {s.is_current && (
                          <Badge tone="success" className="text-[10px]">
                            当前设备
                          </Badge>
                        )}
                      </div>
                      <div className="flex items-center gap-x-2 gap-y-0.5 flex-wrap text-[11px] text-fg-muted font-mono tabular-nums">
                        <span>IP：{s.masked_ip}</span>
                        <span>·</span>
                        <span>活跃：{formatSessionTime(lastActive)}</span>
                        <span>·</span>
                        <span>
                          登录：
                          {Number.isFinite(Date.parse(s.created_at))
                            ? new Date(s.created_at).toLocaleDateString()
                            : "--"}
                        </span>
                      </div>
                    </div>
                  </div>

                  {!s.is_current && (
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      disabled={revokingId !== null}
                      onClick={() =>
                        setRevokeConfirmTarget({ kind: "single", session: s })
                      }
                      className="shrink-0 self-end sm:self-auto text-danger hover:border-danger/40"
                    >
                      {isBusy ? (
                        <Spinner className="w-3.5 h-3.5" />
                      ) : (
                        <LogOut className="w-3.5 h-3.5" />
                      )}
                      <span>下线设备</span>
                    </Button>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </Card>

      {/* Confirm Withdraw Forgot-Password Modal */}
      <Modal
        open={showWithdrawConfirm}
        onClose={() => setShowWithdrawConfirm(false)}
        title="确认撤回忘记密码重置申请"
        maxWidthClass="max-w-sm"
      >
        <div className="space-y-4">
          <p className="text-xs text-fg-muted leading-relaxed">
            撤回后，当前重置申请及 6 位核验码将立即作废。确定继续吗？
          </p>
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => setShowWithdrawConfirm(false)}
            >
              取消
            </Button>
            <Button
              type="button"
              variant="danger"
              size="sm"
              onClick={() => void handleConfirmWithdraw()}
            >
              确认撤回
            </Button>
          </div>
        </div>
      </Modal>

      {/* Confirm Revoke Device Session Modal */}
      <Modal
        open={revokeConfirmTarget !== null}
        onClose={() => setRevokeConfirmTarget(null)}
        title={
          revokeConfirmTarget?.kind === "all_others"
            ? "确认下线其他所有设备"
            : "确认下线该登录设备"
        }
        maxWidthClass="max-w-sm"
      >
        <div className="space-y-4">
          <p className="text-xs text-fg-muted leading-relaxed">
            {revokeConfirmTarget?.kind === "all_others"
              ? `将下线除本机外的 ${otherSessionsCount} 台设备，这些设备需重新登录。`
              : revokeConfirmTarget
                ? `将下线「${parseUserAgent(revokeConfirmTarget.session.user_agent).label}」（IP：${revokeConfirmTarget.session.masked_ip}），该设备需重新登录。`
                : ""}
          </p>
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => setRevokeConfirmTarget(null)}
            >
              取消
            </Button>
            <Button
              type="button"
              variant="danger"
              size="sm"
              onClick={() => void handleConfirmRevokeSession()}
            >
              确认强制下线
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
