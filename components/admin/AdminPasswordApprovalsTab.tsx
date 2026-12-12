"use client";

import { useState } from "react";
import { AlertCircle, CheckCircle2, KeyRound, RefreshCw, ShieldCheck, X } from "lucide-react";
import type { PasswordResetRequestRecord, PasswordReviewOutcome } from "@/types/user";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Field";

interface AdminPasswordApprovalsTabProps {
  passwordRequests: PasswordResetRequestRecord[];
  loadingPwdRequests: boolean;
  reviewNotes: Record<string, string>;
  processingRequestIds: Set<string>;
  onRefresh: () => void;
  onChangeReviewNote: (requestId: string, note: string) => void;
  onReviewPassword: (
    requestId: string,
    approve: boolean,
    verificationCode?: string
  ) => Promise<PasswordReviewOutcome>;
}

export function AdminPasswordApprovalsTab({
  passwordRequests,
  loadingPwdRequests,
  reviewNotes,
  processingRequestIds,
  onRefresh,
  onChangeReviewNote,
  onReviewPassword,
}: AdminPasswordApprovalsTabProps) {
  const [blindModalReqId, setBlindModalReqId] = useState<string | null>(null);
  const [codeInput, setCodeInput] = useState("");
  const [modalError, setModalError] = useState<string | null>(null);

  const isRequestExpired = (req: PasswordResetRequestRecord) =>
    Boolean(
      req.expires_at &&
        Number.isFinite(Date.parse(req.expires_at)) &&
        Date.parse(req.expires_at) <= Date.now()
    );

  const pendingPasswordRequests = passwordRequests.filter((r) => r.status === "pending");
  const activePendingCount = pendingPasswordRequests.filter((r) => !isRequestExpired(r)).length;
  const historyPasswordRequests = passwordRequests.filter((r) => r.status !== "pending");

  const activeBlindReq = blindModalReqId
    ? pendingPasswordRequests.find((r) => r.id === blindModalReqId) ?? null
    : null;

  const openBlindVerifyModal = (req: PasswordResetRequestRecord) => {
    setBlindModalReqId(req.id);
    setCodeInput("");
    setModalError(null);
  };

  const closeBlindVerifyModal = () => {
    if (activeBlindReq && processingRequestIds.has(activeBlindReq.id)) return;
    setBlindModalReqId(null);
    setCodeInput("");
    setModalError(null);
  };

  const handleBlindConfirmSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeBlindReq) return;
    const cleaned = codeInput.replace(/\s+/g, "").toUpperCase();
    if (cleaned.length !== 6) {
      setModalError("请输入用户线下提供的完整 6 位核验码");
      return;
    }
    setModalError(null);
    const res = await onReviewPassword(activeBlindReq.id, true, cleaned);
    if (res.success || res.invalidated || res.error_code === "EXPIRED") {
      setBlindModalReqId(null);
      setCodeInput("");
      setModalError(null);
    } else {
      setCodeInput("");
      setModalError(res.message || "核验码不匹配，请向申请人复核后再试");
    }
  };

  const handleApproveClick = (req: PasswordResetRequestRecord) => {
    openBlindVerifyModal(req);
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-base font-bold text-fg">密码重置审批</h3>
            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-warning-soft text-warning border border-warning/30">
              需核验 6 位码
            </span>
          </div>
          <p className="text-xs text-fg-muted mt-0.5">
            批准前请核对申请人线下提供的 6 位核验码，连续输错 5 次自动作废
          </p>
        </div>
        <button
          type="button"
          onClick={onRefresh}
          disabled={loadingPwdRequests}
          className="p-2 text-fg-muted hover:bg-surface-2 rounded-xl transition-colors disabled:opacity-50 shrink-0"
          title="刷新审批队列"
        >
          <RefreshCw className={`w-4 h-4 ${loadingPwdRequests ? "animate-spin" : ""}`} />
        </button>
      </div>

      {/* Pending Section */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h4 className="text-xs font-bold text-fg flex items-center space-x-1.5">
            <span>待审批申请</span>
            <span className="px-1.5 py-0.5 rounded-full bg-warning text-primary-fg text-[10px] font-bold">
              {activePendingCount}
            </span>
          </h4>
        </div>

        {pendingPasswordRequests.length === 0 ? (
          <div className="text-center py-12 bg-surface rounded-2xl border border-dashed border-border">
            <CheckCircle2 className="w-10 h-10 text-success mx-auto mb-2.5" />
            <p className="text-fg-muted font-bold text-sm">暂无待审批的密码重置申请</p>
            <p className="text-xs text-fg-subtle mt-1">
              用户提交忘记密码重置申请后将显示在此处
            </p>
          </div>
        ) : (
          <div className="grid gap-3.5">
            {pendingPasswordRequests.map((req) => {
              const isProcessing = processingRequestIds.has(req.id);
              const expired = isRequestExpired(req);
              const attemptsUsed = req.verify_attempts ?? 0;
              const maxAttempts = req.max_verify_attempts ?? 5;
              const isUnauthSource = req.request_source === "unauthenticated";
              return (
                <div
                  key={req.id}
                  className={`p-5 bg-surface rounded-2xl border shadow-1 flex flex-col md:flex-row md:items-center justify-between gap-4 ${
                    expired ? "border-border opacity-80" : "border-border"
                  }`}
                >
                  <div className="space-y-1.5 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      {expired ? (
                        <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-surface-2 text-fg-muted border border-border">
                          已过期
                        </span>
                      ) : (
                        <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-warning-soft text-warning border border-warning/30">
                          待审核
                        </span>
                      )}
                      <span className="text-xs font-mono font-bold text-primary">
                        {req.username}
                      </span>
                      {req.nickname && (
                        <span className="text-xs text-fg-muted font-medium">
                          ({req.nickname})
                        </span>
                      )}
                      <span className="text-[10px] px-1.5 py-0.5 rounded bg-surface-2 text-fg-muted font-medium">
                        {req.role === "admin" ? "管理员" : "学员"}
                      </span>
                      <span
                        className={`text-[10px] px-1.5 py-0.5 rounded border font-semibold ${
                          isUnauthSource
                            ? "bg-danger-soft text-danger border-danger/30"
                            : "bg-warning-soft text-warning border-warning/30"
                        }`}
                      >
                        {isUnauthSource ? "登录页申请" : "个人中心申请"}
                      </span>
                      {!expired && (
                        <span className="inline-flex items-center gap-1 text-[10px] px-2 py-0.5 rounded bg-primary-soft text-primary-soft-fg border border-primary/30 font-semibold">
                          <ShieldCheck className="w-3 h-3" />
                          <span>
                            已试 {attemptsUsed}/{maxAttempts} 次
                          </span>
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-fg-muted">
                      提交时间：{new Date(req.created_at).toLocaleString()}
                      {req.expires_at
                        ? ` · ${expired ? "已过期于" : "有效期至"} ${new Date(req.expires_at).toLocaleString()}`
                        : ""}
                    </p>
                    {!expired && (
                      <div className="pt-1">
                        <input
                          type="text"
                          placeholder="审批批注（选填）"
                          value={reviewNotes[req.id] || ""}
                          onChange={(e) => onChangeReviewNote(req.id, e.target.value)}
                          className="w-full sm:w-80 px-2.5 py-1 text-xs bg-surface-2 border border-border rounded-lg text-fg placeholder:text-fg-subtle focus:outline-none focus:ring-1 focus:ring-primary"
                        />
                      </div>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {expired ? (
                      <button
                        type="button"
                        onClick={() => void onReviewPassword(req.id, false)}
                        disabled={isProcessing}
                        className="px-4 py-2 bg-surface-2 hover:bg-border/60 border border-border disabled:opacity-50 text-fg rounded-xl text-xs font-semibold flex items-center space-x-1.5 transition-colors"
                      >
                        <X className="w-3.5 h-3.5" />
                        <span>{isProcessing ? "归档中..." : "归档过期"}</span>
                      </button>
                    ) : (
                      <>
                        <button
                          type="button"
                          onClick={() => handleApproveClick(req)}
                          disabled={isProcessing}
                          className="px-4 py-2 bg-primary hover:opacity-95 disabled:opacity-50 text-primary-fg rounded-xl text-xs font-bold flex items-center space-x-1.5 shadow-1 transition-opacity"
                        >
                          <KeyRound className="w-3.5 h-3.5" />
                          <span>{isProcessing ? "处理中..." : "输入核验码批准"}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => void onReviewPassword(req.id, false)}
                          disabled={isProcessing}
                          className="px-3.5 py-2 bg-surface-2 hover:bg-border/60 border border-border disabled:opacity-50 text-danger rounded-xl text-xs font-semibold flex items-center space-x-1.5 transition-colors"
                        >
                          <X className="w-3.5 h-3.5" />
                          <span>驳回</span>
                        </button>
                      </>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* History Section */}
      {historyPasswordRequests.length > 0 && (
        <div className="space-y-3 pt-4 border-t border-border">
          <h4 className="text-xs font-bold text-fg">
            最近审批历史 ({historyPasswordRequests.length})
          </h4>
          <div className="bg-surface rounded-2xl border border-border overflow-hidden shadow-1">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs text-fg">
                <thead className="bg-surface-2 border-b border-border text-fg-muted font-semibold">
                  <tr>
                    <th className="p-3.5 whitespace-nowrap">用户名</th>
                    <th className="p-3.5 whitespace-nowrap">角色</th>
                    <th className="p-3.5 whitespace-nowrap">申请时间</th>
                    <th className="p-3.5 whitespace-nowrap">状态</th>
                    <th className="p-3.5">审核批注</th>
                    <th className="p-3.5 whitespace-nowrap">审核时间</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {historyPasswordRequests.slice(0, 20).map((h) => (
                    <tr key={h.id}>
                      <td className="p-3.5 font-mono font-bold text-fg whitespace-nowrap">
                        {h.username}{" "}
                        {h.nickname && (
                          <span className="font-normal text-fg-subtle">
                            ({h.nickname})
                          </span>
                        )}
                      </td>
                      <td className="p-3.5 whitespace-nowrap">
                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-surface-2 font-medium">
                          {h.role === "admin" ? "管理员" : "学员"}
                        </span>
                      </td>
                      <td className="p-3.5 text-fg-muted font-mono text-[11px] whitespace-nowrap">
                        {new Date(h.created_at).toLocaleString()}
                      </td>
                      <td className="p-3.5 whitespace-nowrap">
                        <span
                          className={`px-2 py-0.5 rounded-md text-[10px] font-bold ${
                            h.status === "approved"
                              ? "bg-success-soft text-success"
                              : h.status === "rejected"
                                ? "bg-danger-soft text-danger"
                                : "bg-surface-2 text-fg-muted"
                          }`}
                        >
                          {h.status === "approved"
                            ? "已批准"
                            : h.status === "rejected"
                              ? "已驳回"
                              : h.status === "expired"
                                ? "已过期"
                                : "已撤回"}
                        </span>
                      </td>
                      <td className="p-3.5 text-fg-muted text-[11px]">
                        {h.review_note || "--"}
                      </td>
                      <td className="p-3.5 text-fg-muted font-mono text-[11px] whitespace-nowrap">
                        {h.reviewed_at
                          ? new Date(h.reviewed_at).toLocaleString()
                          : "--"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* 6-Char Verification Modal */}
      <Modal
        open={Boolean(activeBlindReq)}
        onClose={closeBlindVerifyModal}
        disableClose={Boolean(activeBlindReq && processingRequestIds.has(activeBlindReq.id))}
        title="核验 6 位重置码"
      >
        {activeBlindReq && (
          <form onSubmit={handleBlindConfirmSubmit} className="space-y-4">
            <div className="p-3.5 rounded-xl bg-surface-2 border border-border text-xs space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-fg-muted">目标账号</span>
                <span className="font-mono font-bold text-fg">
                  {activeBlindReq.username}
                  {activeBlindReq.nickname ? ` (${activeBlindReq.nickname})` : ""}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-fg-muted">提交时间</span>
                <span className="font-mono text-fg tabular-nums">
                  {new Date(activeBlindReq.created_at).toLocaleString()}
                  {(() => {
                    const diffMin = Math.max(
                      0,
                      Math.floor(
                        (Date.now() - new Date(activeBlindReq.created_at).getTime()) / 60000
                      )
                    );
                    if (diffMin < 1) return "（刚刚）";
                    if (diffMin < 60) return `（${diffMin} 分钟前）`;
                    const diffHr = Math.floor(diffMin / 60);
                    return `（${diffHr} 小时前）`;
                  })()}
                </span>
              </div>
              {activeBlindReq.expires_at && (
                <div className="flex items-center justify-between gap-2">
                  <span className="text-fg-muted">有效截止</span>
                  <span className="font-mono text-fg-muted tabular-nums">
                    {new Date(activeBlindReq.expires_at).toLocaleString()}
                  </span>
                </div>
              )}
              <div className="flex items-center justify-between gap-2">
                <span className="text-fg-muted">剩余核验机会</span>
                <span className="font-mono font-bold text-primary">
                  {Math.max(
                    0,
                    (activeBlindReq.max_verify_attempts ?? 5) -
                      (activeBlindReq.verify_attempts ?? 0)
                  )}{" "}
                  / {activeBlindReq.max_verify_attempts ?? 5} 次
                </span>
              </div>
            </div>

            <div className="p-3 rounded-xl bg-warning-soft border border-warning/30 text-[11px] text-fg leading-relaxed">
              请先确认申请人身份，再输入对方提供的{" "}
              <strong>6 位核验码</strong>。连续输错{" "}
              {activeBlindReq.max_verify_attempts ?? 5} 次将自动作废本次申请。
            </div>

            {modalError && (
              <div className="p-3 rounded-xl bg-danger-soft border border-danger/30 text-danger text-xs flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{modalError}</span>
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-fg mb-1.5">
                6 位核验码
              </label>
              <Input
                compact
                type="text"
                required
                autoFocus
                maxLength={10}
                value={codeInput}
                onChange={(e) =>
                  setCodeInput(
                    e.target.value.replace(/[^a-zA-Z0-9]/g, "").toUpperCase().slice(0, 6)
                  )
                }
                placeholder="例如：K7M4P9"
                className="font-mono tracking-[0.25em] text-center text-sm uppercase font-bold"
              />
            </div>

            <div className="pt-1 flex items-center justify-end gap-2">
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={closeBlindVerifyModal}
                disabled={processingRequestIds.has(activeBlindReq.id)}
              >
                取消
              </Button>
              <Button
                type="submit"
                size="sm"
                disabled={
                  processingRequestIds.has(activeBlindReq.id) ||
                  codeInput.trim().length !== 6
                }
              >
                {processingRequestIds.has(activeBlindReq.id)
                  ? "核验中..."
                  : "核验并批准生效"}
              </Button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}
