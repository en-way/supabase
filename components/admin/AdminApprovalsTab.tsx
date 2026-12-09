"use client";

import { useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  FileEdit,
  Loader2,
  RefreshCw,
  RotateCcw,
  Trash2,
  X,
} from "lucide-react";
import { supabase } from "@/lib/supabase";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import type { ExamRecord } from "@/types/exam";
import {
  getAdminErrorMessage,
  type ExamApprovalActionType,
  type ExamEditBundle,
  type ExamEditRequestRecord,
  type ExamSnapshotRecord,
  type ExamSyncActionRpcResult,
} from "./types";

const ExamDiffViewer = dynamic(
  () => import("./ExamDiffViewer").then((mod) => mod.ExamDiffViewer),
  { ssr: false }
);

interface AdminApprovalsTabProps {
  isSuperAdmin: boolean;
  pendingExams: ExamRecord[];
  editRequests: ExamEditRequestRecord[];
  onRefresh: () => void;
  onReloadAll: () => void;
  onApprovalAction: (examId: string, actionType: ExamApprovalActionType) => void;
  onRetrySync?: () => void;
  onNotify: (
    type: "success" | "warning" | "error",
    text: string,
    options?: { actionLabel?: string; onAction?: () => void; persistent?: boolean }
  ) => void;
}

const STATUS_BADGE: Record<
  ExamEditRequestRecord["status"],
  { label: string; cls: string }
> = {
  pending: { label: "待超管审批", cls: "bg-warning-soft text-warning" },
  approved: { label: "已批准生效", cls: "bg-success-soft text-success" },
  rejected: { label: "已驳回", cls: "bg-danger-soft text-danger" },
  withdrawn: { label: "已撤回", cls: "bg-surface-2 text-fg-muted" },
};

export function AdminApprovalsTab({
  isSuperAdmin,
  pendingExams,
  editRequests,
  onRefresh,
  onReloadAll,
  onApprovalAction,
  onRetrySync,
  onNotify,
}: AdminApprovalsTabProps) {
  const pendingEditRequests = editRequests.filter((r) => r.status === "pending");

  const [subTab, setSubTab] = useState<"edits" | "exams">(
    pendingEditRequests.length > 0 || !isSuperAdmin ? "edits" : pendingExams.length > 0 ? "exams" : "edits"
  );
  const [showHistory, setShowHistory] = useState(false);

  const [expandedRequestId, setExpandedRequestId] = useState<string | null>(null);
  const [bundleByExamId, setBundleByExamId] = useState<Record<string, ExamEditBundle>>({});
  const [loadingBundleId, setLoadingBundleId] = useState<string | null>(null);

  const [approvingReq, setApprovingReq] = useState<ExamEditRequestRecord | null>(null);
  const [approveNote, setApproveNote] = useState("");
  const [backupSlot, setBackupSlot] = useState<"" | "1" | "2" | "3">("");
  const [forceOverwrite, setForceOverwrite] = useState(false);
  const [approveSnapshots, setApproveSnapshots] = useState<ExamSnapshotRecord[]>([]);
  const [submittingApprove, setSubmittingApprove] = useState(false);

  const [rejectingReq, setRejectingReq] = useState<ExamEditRequestRecord | null>(null);
  const [rejectNote, setRejectNote] = useState("");
  const [submittingReject, setSubmittingReject] = useState(false);

  const [withdrawingId, setWithdrawingId] = useState<string | null>(null);
  const mountedRef = useRef(true);
  const approveModalSeqRef = useRef(0);
  const bundleLoadSeqRef = useRef(0);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const loadBundleForExam = async (examId: string, force = false): Promise<ExamEditBundle | null> => {
    if (!force && bundleByExamId[examId]) {
      return bundleByExamId[examId];
    }
    const reqSeq = ++bundleLoadSeqRef.current;
    setLoadingBundleId(examId);
    try {
      const { data, error } = await supabase.rpc("admin_get_exam_edit_bundle", {
        p_exam_id: examId,
      });
      if (error) throw error;
      if (!mountedRef.current) return null;
      const bundle = data as ExamEditBundle;
      setBundleByExamId((prev) => ({ ...prev, [examId]: bundle }));
      return bundle;
    } catch (err: unknown) {
      if (mountedRef.current) {
        onNotify("error", `拉取线上原卷对比数据失败: ${getAdminErrorMessage(err, "未知错误")}`);
      }
      return null;
    } finally {
      if (mountedRef.current && reqSeq === bundleLoadSeqRef.current) {
        setLoadingBundleId(null);
      }
    }
  };

  const handleToggleDiff = async (req: ExamEditRequestRecord) => {
    if (expandedRequestId === req.id) {
      setExpandedRequestId(null);
      return;
    }
    setExpandedRequestId(req.id);
    await loadBundleForExam(req.exam_id, true);
  };

  const handleOpenApproveModal = async (req: ExamEditRequestRecord) => {
    const seq = ++approveModalSeqRef.current;
    setApprovingReq(req);
    setApproveNote("");
    setBackupSlot("");
    setForceOverwrite(false);
    setApproveSnapshots([]);
    await loadBundleForExam(req.exam_id, true);
    if (!mountedRef.current) return;
    try {
      const { data } = await supabase
        .from("exam_snapshots")
        .select("*")
        .eq("exam_id", req.exam_id)
        .order("slot_no", { ascending: true });
      if (mountedRef.current && data && seq === approveModalSeqRef.current) {
        setApproveSnapshots(data as ExamSnapshotRecord[]);
      }
    } catch {}
  };

  const handleConfirmApprove = async () => {
    if (!approvingReq || submittingApprove) return;
    setSubmittingApprove(true);
    try {
      const { data: rpcRaw, error } = await supabase.rpc(
        "super_admin_approve_exam_edit",
        {
          p_request_id: approvingReq.id,
          p_review_note: approveNote.trim(),
          p_force_overwrite: forceOverwrite,
          p_backup_slot: backupSlot ? Number(backupSlot) : null,
          p_expected_proposed_hash: approvingReq.proposed_hash ?? null,
        }
      );
      if (error) throw error;

      const res = (rpcRaw as ExamSyncActionRpcResult | null) ?? null;
      if (res && res.sync_ok === false) {
        onNotify(
          "warning",
          `已批准修改提案并写入主表（保留原 UUID），但边缘同步未触发或异常：${res.sync_message || "请手动重试边缘同步"}`,
          onRetrySync
            ? {
                actionLabel: "重试边缘同步",
                onAction: onRetrySync,
                persistent: true,
              }
            : { persistent: true }
        );
      } else {
        const syncHint = res?.sync_message
          ? `；边缘同步：${res.sync_message}`
          : "";
        onNotify(
          "success",
          `已批准修改提案并写入主表（保留原 UUID）${syncHint}`
        );
      }
      if (mountedRef.current) {
        setApprovingReq(null);
        setExpandedRequestId(null);
        setBundleByExamId((prev) => {
          const next = { ...prev };
          delete next[approvingReq.exam_id];
          return next;
        });
      }
      onReloadAll();
    } catch (err: unknown) {
      onNotify("error", `批准失败: ${getAdminErrorMessage(err, "未知错误")}`);
    } finally {
      if (mountedRef.current) {
        setSubmittingApprove(false);
      }
    }
  };

  const handleConfirmReject = async () => {
    if (!rejectingReq || submittingReject) return;
    setSubmittingReject(true);
    try {
      const { error } = await supabase.rpc("super_admin_reject_exam_edit", {
        p_request_id: rejectingReq.id,
        p_review_note: rejectNote.trim() || "超级管理员驳回修改提案",
      });
      if (error) throw error;
      onNotify("success", "已驳回该真题修改提案");
      if (mountedRef.current) {
        setRejectingReq(null);
      }
      onReloadAll();
    } catch (err: unknown) {
      onNotify("error", `驳回失败: ${getAdminErrorMessage(err, "未知错误")}`);
    } finally {
      if (mountedRef.current) {
        setSubmittingReject(false);
      }
    }
  };

  const handleWithdraw = async (req: ExamEditRequestRecord) => {
    if (!window.confirm("确定要撤回这条待审修改提案吗？")) return;
    setWithdrawingId(req.id);
    try {
      const { data: withdrawnRows, error } = await supabase
        .from("exam_edit_requests")
        .update({ status: "withdrawn", updated_at: new Date().toISOString() })
        .eq("id", req.id)
        .eq("status", "pending")
        .select("id");
      if (error) throw error;
      if (!withdrawnRows || withdrawnRows.length === 0) {
        onNotify("warning", "该提案已被审批或处理，无法撤回");
        onReloadAll();
        return;
      }
      onNotify("success", "已成功撤回修改提案");
      onReloadAll();
    } catch (err: unknown) {
      onNotify("error", `撤回失败: ${getAdminErrorMessage(err, "未知错误")}`);
    } finally {
      if (mountedRef.current) {
        setWithdrawingId(null);
      }
    }
  };

  const visibleEditRequests = showHistory
    ? editRequests
    : isSuperAdmin
      ? pendingEditRequests
      : editRequests;

  const approvingBundle = approvingReq ? bundleByExamId[approvingReq.exam_id] : undefined;
  const approvingHasConflict = Boolean(
    approvingReq &&
      approvingBundle &&
      approvingBundle.payload_hash !== approvingReq.base_hash
  );
  const approveSnapMap = new Map<number, ExamSnapshotRecord>();
  approveSnapshots.forEach((s) => approveSnapMap.set(s.slot_no, s));

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h3 className="text-base font-bold text-fg">
            {isSuperAdmin ? "考务与真题修改审批大厅" : "我的真题修改提案"}
          </h3>
          <p className="text-xs text-fg-muted mt-0.5">
            {isSuperAdmin
              ? "核验普通管理员提交的真题结构化 Diff 修改提案、新试卷上架及删除申请"
              : "查看您提交的已发布真题修订提案与审批反馈，待审提案支持对比差异或撤回"}
          </p>
        </div>

        <div className="flex items-center gap-2">
          {isSuperAdmin && (
            <div className="flex items-center gap-1 p-1 rounded-xl bg-surface-2 border border-border text-xs">
              <button
                type="button"
                onClick={() => setSubTab("edits")}
                className={`px-3 py-1.5 rounded-lg font-semibold flex items-center gap-1.5 transition-colors ${
                  subTab === "edits"
                    ? "bg-primary text-primary-fg shadow-sm"
                    : "text-fg-muted hover:text-fg"
                }`}
              >
                <FileEdit className="w-3.5 h-3.5" />
                <span>修改提案</span>
                {pendingEditRequests.length > 0 && (
                  <span className="px-1.5 py-0.5 rounded-full bg-warning text-primary-fg text-[10px] font-bold">
                    {pendingEditRequests.length}
                  </span>
                )}
              </button>
              <button
                type="button"
                onClick={() => setSubTab("exams")}
                className={`px-3 py-1.5 rounded-lg font-semibold flex items-center gap-1.5 transition-colors ${
                  subTab === "exams"
                    ? "bg-primary text-primary-fg shadow-sm"
                    : "text-fg-muted hover:text-fg"
                }`}
              >
                <span>新卷/删除审批</span>
                {pendingExams.length > 0 && (
                  <span className="px-1.5 py-0.5 rounded-full bg-danger text-primary-fg text-[10px] font-bold">
                    {pendingExams.length}
                  </span>
                )}
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={() => {
              setBundleByExamId({});
              onRefresh();
            }}
            className="p-2 text-fg-muted hover:bg-surface-2 rounded-xl transition-colors"
            title="刷新审批列表"
            aria-label="刷新审批列表"
          >
            <RefreshCw className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Sub-tab 1: Edit Proposals */}
      {(!isSuperAdmin || subTab === "edits") && (
        <div className="space-y-3">
          {isSuperAdmin && (
            <div className="flex items-center justify-between text-xs">
              <span className="text-fg-muted">
                当前待审修改提案：
                <strong className="text-fg font-mono ml-1">{pendingEditRequests.length}</strong> 条
              </span>
              <button
                type="button"
                onClick={() => setShowHistory((p) => !p)}
                className="px-3 py-1 rounded-lg bg-surface-2 border border-border text-fg-muted hover:text-fg font-semibold transition-colors"
              >
                {showHistory ? "仅看待审批" : `查看全部记录 (${editRequests.length})`}
              </button>
            </div>
          )}

          {visibleEditRequests.length === 0 ? (
            <div className="text-center py-16 bg-surface rounded-2xl border border-dashed border-border">
              <CheckCircle2 className="w-12 h-12 text-success mx-auto mb-3 opacity-80" />
              <p className="text-fg-muted font-bold text-sm">
                {isSuperAdmin ? "当前暂无待审批的真题修改提案" : "您尚未提交任何真题修改提案"}
              </p>
              <p className="text-xs text-fg-subtle mt-1">
                {isSuperAdmin
                  ? "普通管理员修改已发布试卷提交后，将在此展示字段级 Diff 对比"
                  : "在试卷列表中点击「提审修改」即可提交真题勘误提案"}
              </p>
            </div>
          ) : (
            <div className="grid gap-4">
              {visibleEditRequests.map((req) => {
                const badge = STATUS_BADGE[req.status];
                const isExpanded = expandedRequestId === req.id;
                const bundle = bundleByExamId[req.exam_id];
                const isLoadingBundle = loadingBundleId === req.exam_id;
                const hasConflict = Boolean(
                  req.status === "pending" && bundle && bundle.payload_hash !== req.base_hash
                );
                const submitterName =
                  req.submitter?.nickname || req.submitter?.username || "管理员";

                return (
                  <div
                    key={req.id}
                    className="bg-surface rounded-2xl border border-border shadow-sm overflow-hidden"
                  >
                    <div className="p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                      <div className="space-y-1.5 min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className={`px-2.5 py-0.5 rounded-md text-[10px] font-bold ${badge.cls}`}>
                            {badge.label}
                          </span>
                          {req.exams?.category_id && (
                            <span className="text-xs font-mono font-bold text-primary uppercase">
                              {req.exams.category_id}
                            </span>
                          )}
                          {req.exams?.year && (
                            <span className="text-xs text-fg-subtle">{req.exams.year} 年</span>
                          )}
                          {isSuperAdmin && (
                            <span className="text-xs text-fg-muted">
                              提交人：<strong className="text-fg">{submitterName}</strong>
                            </span>
                          )}
                          {hasConflict && (
                            <span className="px-2 py-0.5 rounded bg-danger-soft text-danger text-[10px] font-bold inline-flex items-center gap-1">
                              <AlertTriangle className="w-3 h-3" />
                              <span>并发冲突</span>
                            </span>
                          )}
                        </div>

                        <h4 className="text-sm font-bold text-fg truncate">
                          {req.exams?.title || req.proposed_payload?.title || "真题修改提案"}
                        </h4>

                        <p className="text-xs text-fg-muted">
                          修改说明：{req.change_summary || "（未填写修改说明）"}
                        </p>

                        <div className="flex flex-wrap items-center gap-3 text-[11px] text-fg-subtle">
                          <span className="inline-flex items-center gap-1">
                            <Clock className="w-3 h-3" />
                            <span>提交于 {new Date(req.created_at).toLocaleString()}</span>
                          </span>
                          {req.reviewed_at && (
                            <span>
                              审批于 {new Date(req.reviewed_at).toLocaleString()}
                              {req.review_note ? ` · 意见：${req.review_note}` : ""}
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() => handleToggleDiff(req)}
                        >
                          {isExpanded ? (
                            <ChevronUp className="w-3.5 h-3.5" />
                          ) : (
                            <ChevronDown className="w-3.5 h-3.5" />
                          )}
                          <span>{isExpanded ? "收起对比" : "查看 Diff 对比"}</span>
                        </Button>

                        {isSuperAdmin && req.status === "pending" && (
                          <>
                            <Button
                              size="sm"
                              onClick={() => handleOpenApproveModal(req)}
                            >
                              <Check className="w-3.5 h-3.5" />
                              <span>批准生效</span>
                            </Button>
                            <Button
                              variant="secondary"
                              size="sm"
                              onClick={() => {
                                setRejectingReq(req);
                                setRejectNote("");
                              }}
                            >
                              <X className="w-3.5 h-3.5" />
                              <span>驳回</span>
                            </Button>
                          </>
                        )}

                        {!isSuperAdmin && req.status === "pending" && (
                          <Button
                            variant="secondary"
                            size="sm"
                            loading={withdrawingId === req.id}
                            onClick={() => handleWithdraw(req)}
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                            <span>撤回提案</span>
                          </Button>
                        )}
                      </div>
                    </div>

                    {isExpanded && (
                      <div className="p-4 sm:p-5 border-t border-border bg-surface-2/60">
                        {isLoadingBundle ? (
                          <div className="py-8 flex items-center justify-center gap-2 text-xs text-fg-subtle">
                            <Loader2 className="w-4 h-4 animate-spin text-primary" />
                            <span>正在拉取当前线上主表内容进行字段级 Diff 对比...</span>
                          </div>
                        ) : bundle?.payload ? (
                          <ExamDiffViewer
                            currentPayload={bundle.payload}
                            targetPayload={req.proposed_payload}
                            targetLabel={req.status === "approved" ? "已批准版本" : "待审提案"}
                            hasConflict={hasConflict}
                          />
                        ) : (
                          <p className="text-xs text-danger">无法加载线上基准数据。</p>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Sub-tab 2: New Upload & Delete Approvals (Super Admin only) */}
      {isSuperAdmin && subTab === "exams" && (
        <>
          {pendingExams.length === 0 ? (
            <div className="text-center py-16 bg-surface rounded-2xl border border-dashed border-border">
              <CheckCircle2 className="w-12 h-12 text-success mx-auto mb-3 opacity-80" />
              <p className="text-fg-muted font-bold text-sm">当前暂无待审批的新试卷或删除申请</p>
              <p className="text-xs text-fg-subtle mt-1">
                普通管理员提交的上传或删除申请将出现在这里
              </p>
            </div>
          ) : (
            <div className="grid gap-4">
              {pendingExams.map((item) => {
                const isUpload = item.approval_status === "pending_upload";
                return (
                  <div
                    key={item.id}
                    className="p-5 bg-surface rounded-2xl border border-border shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                  >
                    <div className="space-y-1.5">
                      <div className="flex items-center space-x-2">
                        <span
                          className={`px-2.5 py-0.5 rounded-md text-[10px] font-bold ${
                            isUpload
                              ? "bg-warning-soft text-warning"
                              : "bg-danger-soft text-danger"
                          }`}
                        >
                          {isUpload ? "新试卷上传待审" : "申请删除试卷待审"}
                        </span>
                        <span className="text-xs font-mono font-bold text-primary uppercase">
                          {item.category_id}
                        </span>
                        <span className="text-xs text-fg-subtle">年份: {item.year}</span>
                      </div>
                      <h4 className="text-sm font-bold text-fg">{item.title}</h4>
                      <p className="text-xs text-fg-muted">
                        篇章: {item.passages?.[0]?.count || 0} 篇 · 包含客观题:{" "}
                        {item.questions?.[0]?.count || 0} 道 · 提交时间:{" "}
                        {item.created_at ? new Date(item.created_at).toLocaleString() : "--"}
                      </p>
                    </div>

                    <div className="flex items-center space-x-2 shrink-0">
                      {isUpload ? (
                        <>
                          <button
                            type="button"
                            onClick={() => onApprovalAction(item.id, "approve_upload")}
                            className="px-3.5 py-2 bg-primary hover:opacity-95 disabled:opacity-50 text-primary-fg rounded-xl text-xs font-bold flex items-center space-x-1.5 shadow-sm transition-colors"
                          >
                            <Check className="w-3.5 h-3.5" />
                            <span>批准发布上架</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => onApprovalAction(item.id, "reject_upload")}
                            className="px-3.5 py-2 bg-surface-2 hover:bg-surface-3 text-fg rounded-xl text-xs font-semibold flex items-center space-x-1.5 transition-colors border border-border"
                          >
                            <X className="w-3.5 h-3.5" />
                            <span>驳回上传</span>
                          </button>
                        </>
                      ) : (
                        <>
                          <button
                            type="button"
                            onClick={() => onApprovalAction(item.id, "approve_delete")}
                            className="px-3.5 py-2 bg-danger hover:opacity-95 text-primary-fg rounded-xl text-xs font-bold flex items-center space-x-1.5 shadow-sm transition-colors"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>批准彻底删除</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => onApprovalAction(item.id, "reject_delete")}
                            className="px-3.5 py-2 bg-surface-2 hover:bg-surface-3 text-fg rounded-xl text-xs font-semibold flex items-center space-x-1.5 transition-colors border border-border"
                          >
                            <X className="w-3.5 h-3.5" />
                            <span>驳回删除申请</span>
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </>
      )}

      {/* Super Admin Approve Modal */}
      <Modal
        open={Boolean(approvingReq)}
        onClose={() => {
          if (!submittingApprove) setApprovingReq(null);
        }}
        disableClose={submittingApprove}
        title="确认批准真题修改提案并同步上线"
        subtitle={approvingReq?.exams?.title || approvingReq?.proposed_payload?.title}
        footer={
          <>
            <Button
              variant="secondary"
              size="sm"
              disabled={submittingApprove}
              onClick={() => setApprovingReq(null)}
            >
              取消
            </Button>
            <Button
              size="sm"
              loading={submittingApprove}
              disabled={
                loadingBundleId === approvingReq?.exam_id ||
                !approvingReq?.proposed_hash ||
                (approvingHasConflict && !forceOverwrite)
              }
              onClick={handleConfirmApprove}
            >
              <Check className="w-3.5 h-3.5" />
              <span>确认批准写入主表</span>
            </Button>
          </>
        }
      >
        <div className="space-y-3.5 text-xs">
          <div className="p-3 rounded-xl bg-info-soft border border-info/25 text-fg leading-relaxed">
            将复用原子 RPC `admin_save_exam_payload` 写入主表（100% 保留原有篇章与题目 UUID），并触发 Cloudflare 静态镜像同步。
          </div>

          {approvingHasConflict && (
            <div className="p-3 rounded-xl bg-danger-soft border border-danger/30 text-danger space-y-2">
              <div className="flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                <div>
                  <p className="font-bold">检测到并发修改冲突</p>
                  <p className="text-[11px] opacity-90">
                    该提案提交后线上主表已发生变化，直接批准将覆盖最新线上修订。
                  </p>
                </div>
              </div>
              <label className="flex items-center gap-2 font-bold cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={forceOverwrite}
                  onChange={(e) => setForceOverwrite(e.target.checked)}
                />
                <span>我已核对最新 Diff 差异，确认强制覆盖当前线上版本</span>
              </label>
            </div>
          )}

          <div>
            <label className="block text-xs font-bold text-fg mb-1.5">
              批准前将当前线上版备份至 3 档存档（可选，推荐）
            </label>
            <select
              value={backupSlot}
              onChange={(e) => setBackupSlot(e.target.value as "" | "1" | "2" | "3")}
              className="w-full px-3 py-2 rounded-xl bg-surface-2 border border-border text-fg text-xs focus:outline-none focus:ring-2 focus:ring-primary/40"
            >
              <option value="">不创建审批前备份，直接覆盖主表</option>
              {[1, 2, 3].map((slotNo) => {
                const snap = approveSnapMap.get(slotNo);
                return (
                  <option key={slotNo} value={String(slotNo)}>
                    备份当前线上版到槽位 #{slotNo}
                    {snap ? `（将覆盖：${snap.note || "已有存档"}）` : "（空槽位）"}
                  </option>
                );
              })}
            </select>
          </div>

          <div>
            <label className="block text-xs font-bold text-fg mb-1.5">审批备注（可选）</label>
            <input
              type="text"
              value={approveNote}
              onChange={(e) => setApproveNote(e.target.value)}
              placeholder="例如：核对黄皮书无误，准予发布"
              className="w-full px-3 py-2 rounded-xl bg-surface-2 border border-border text-fg text-xs focus:outline-none focus:ring-2 focus:ring-primary/40"
            />
          </div>
        </div>
      </Modal>

      {/* Super Admin Reject Modal */}
      <Modal
        open={Boolean(rejectingReq)}
        onClose={() => {
          if (!submittingReject) setRejectingReq(null);
        }}
        disableClose={submittingReject}
        title="驳回真题修改提案"
        subtitle={rejectingReq?.exams?.title || rejectingReq?.proposed_payload?.title}
        footer={
          <>
            <Button
              variant="secondary"
              size="sm"
              disabled={submittingReject}
              onClick={() => setRejectingReq(null)}
            >
              取消
            </Button>
            <Button size="sm" loading={submittingReject} onClick={handleConfirmReject}>
              <X className="w-3.5 h-3.5" />
              <span>确认驳回</span>
            </Button>
          </>
        }
      >
        <div className="space-y-3 text-xs">
          <p className="text-fg-muted">
            驳回后不会改动线上主表，提交人可在「我的修改提案」中查看驳回理由并重新修改提审。
          </p>
          <div>
            <label className="block text-xs font-bold text-fg mb-1.5">驳回理由</label>
            <textarea
              rows={3}
              value={rejectNote}
              onChange={(e) => setRejectNote(e.target.value)}
              placeholder="请填写需要修正的问题或驳回原因..."
              className="w-full px-3 py-2 rounded-xl bg-surface-2 border border-border text-fg text-xs focus:outline-none focus:ring-2 focus:ring-primary/40"
            />
          </div>
        </div>
      </Modal>
    </div>
  );
}
