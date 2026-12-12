import { Clock, Eye, EyeOff, FileEdit, History, Plus, RefreshCw, Trash2 } from "lucide-react";
import type { ExamRecord } from "@/types/exam";

interface AdminExamsTabProps {
  exams: ExamRecord[];
  isSuperAdmin: boolean;
  currentUserId?: string;
  isSyncingCloudflare?: boolean;
  onManualSync?: () => void;
  onOpenEdit: (exam: ExamRecord) => void;
  onOpenSnapshots?: (exam: ExamRecord) => void;
  onTogglePublish: (exam: ExamRecord) => void;
  onDeleteExam: (exam: ExamRecord) => void;
  onSwitchToImport: () => void;
}

export function AdminExamsTab({
  exams,
  isSuperAdmin,
  currentUserId,
  isSyncingCloudflare = false,
  onManualSync,
  onOpenEdit,
  onOpenSnapshots,
  onTogglePublish,
  onDeleteExam,
  onSwitchToImport,
}: AdminExamsTabProps) {
  const getEditCapability = (e: ExamRecord) => {
    if (isSuperAdmin) {
      return { canEdit: true, isProposalEdit: false, disabledReason: "" };
    }
    if (e.approval_status === "approved" && Boolean(e.is_published)) {
      return { canEdit: true, isProposalEdit: true, disabledReason: "" };
    }
    if (
      !e.is_published &&
      (e.approval_status === "pending_upload" || e.approval_status === "rejected")
    ) {
      if (!e.created_by || !currentUserId || e.created_by === currentUserId) {
        return { canEdit: true, isProposalEdit: false, disabledReason: "" };
      }
      return {
        canEdit: false,
        isProposalEdit: false,
        disabledReason: "仅创建者或超级管理员可编辑该草稿",
      };
    }
    return {
      canEdit: false,
      isProposalEdit: false,
      disabledReason:
        e.approval_status === "pending_delete"
          ? "试卷处于待删除审批状态，暂不可编辑"
          : "已下架隐藏的已审核试卷仅超级管理员可编辑",
    };
  };
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-base font-bold text-fg">题库试卷总览</h3>
        <div className="flex items-center gap-2">
          {isSuperAdmin && onManualSync && (
            <button
              type="button"
              onClick={onManualSync}
              disabled={isSyncingCloudflare}
              className="px-3 py-2 rounded-xl bg-surface-2 hover:bg-border/60 disabled:opacity-50 text-fg border border-border text-xs font-semibold flex items-center space-x-1.5 transition-colors"
              title="手动触发 Cloudflare 边缘静态镜像同步与重新构建"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isSyncingCloudflare ? "animate-spin" : ""}`} />
              <span>{isSyncingCloudflare ? "同步触发中..." : "同步边缘镜像"}</span>
            </button>
          )}
          <button
            onClick={onSwitchToImport}
            className="px-3.5 py-2 rounded-xl bg-primary hover:opacity-95 text-primary-fg text-xs font-bold flex items-center space-x-1.5 shadow-1"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>导入新试卷</span>
          </button>
        </div>
      </div>

      <div className="bg-surface rounded-2xl border border-border overflow-hidden shadow-1">
        {/* Desktop Table View */}
        <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-left text-xs text-fg">
            <thead className="bg-surface-2 border-b border-border text-fg-muted font-semibold">
              <tr>
                <th className="px-3 py-3 xl:p-4">试卷标题</th>
                <th className="px-3 py-3 xl:p-4">科目</th>
                <th className="px-3 py-3 xl:p-4">篇章 / 题数</th>
                <th className="px-3 py-3 xl:p-4">满分 / 及格</th>
                <th className="px-3 py-3 xl:p-4">审核状态</th>
                <th className="px-3 py-3 xl:p-4">上架状态</th>
                <th className="px-3 py-3 xl:p-4 text-right">操作</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {exams.map((e) => {
                const isPendingUpload = e.approval_status === "pending_upload";
                const isPendingDelete = e.approval_status === "pending_delete";
                const isRejected = e.approval_status === "rejected";

                return (
                  <tr key={e.id} className="hover:bg-surface-2 transition-colors">
                    <td className="px-3 py-3 xl:p-4 font-bold text-fg max-w-[200px] xl:max-w-xs truncate">{e.title}</td>
                    <td className="px-3 py-3 xl:p-4 uppercase font-semibold text-primary whitespace-nowrap">{e.category_id}</td>
                    <td className="px-3 py-3 xl:p-4 text-fg-muted whitespace-nowrap">
                      {e.passages?.[0]?.count || 0} 篇 / {e.questions?.[0]?.count || 0} 题
                    </td>
                    <td className="px-3 py-3 xl:p-4 whitespace-nowrap">{e.total_score}分 / {e.pass_score}分</td>
                    <td className="px-3 py-3 xl:p-4 whitespace-nowrap">
                      {isPendingUpload ? (
                        <span className="px-2 py-0.5 rounded-md font-bold text-[10px] bg-warning-soft text-warning border border-transparent flex items-center w-fit space-x-1">
                          <Clock className="w-3 h-3" />
                          <span>待超管审批</span>
                        </span>
                      ) : isPendingDelete ? (
                        <span className="px-2 py-0.5 rounded-md font-bold text-[10px] bg-danger-soft text-danger border border-transparent flex items-center w-fit space-x-1">
                          <Trash2 className="w-3 h-3" />
                          <span>申请删除中</span>
                        </span>
                      ) : isRejected ? (
                        <span className="px-2 py-0.5 rounded-md font-bold text-[10px] bg-surface-2 text-fg-muted">
                          已驳回
                        </span>
                      ) : (
                        <span className="px-2 py-0.5 rounded-md font-bold text-[10px] bg-success-soft text-success border border-transparent">
                          已通过
                        </span>
                      )}
                    </td>
                    <td className="px-3 py-3 xl:p-4 whitespace-nowrap">
                      <span
                        className={`px-2 py-0.5 rounded-md font-bold text-[10px] ${
                          e.is_published
                            ? "bg-success-soft text-success border border-transparent"
                            : "bg-surface-2 text-fg-muted"
                        }`}
                      >
                        {e.is_published ? "公开可见" : "隐藏未发布"}
                      </span>
                    </td>
                    <td className="px-3 py-3 xl:p-4 text-right space-x-2 whitespace-nowrap">
                      {(() => {
                        const { canEdit, isProposalEdit, disabledReason } = getEditCapability(e);
                        return (
                          <button
                            type="button"
                            disabled={!canEdit}
                            onClick={() => canEdit && onOpenEdit(e)}
                            title={
                              !canEdit
                                ? disabledReason
                                : isProposalEdit
                                  ? "编辑已发布真题并提交超管审批"
                                  : "修改材料、题目与完整 JSON 文件"
                            }
                            className="inline-flex items-center space-x-1 px-2.5 py-1 text-xs font-semibold text-primary bg-primary-soft hover:opacity-90 disabled:opacity-45 disabled:cursor-not-allowed rounded-lg border border-primary/30 transition-colors"
                          >
                            <FileEdit className="w-3.5 h-3.5" />
                            <span>
                              {!canEdit ? "暂不可编辑" : isProposalEdit ? "提审修改" : "修改材料/JSON"}
                            </span>
                          </button>
                        );
                      })()}
                      {isSuperAdmin && onOpenSnapshots && (
                        <button
                          type="button"
                          onClick={() => onOpenSnapshots(e)}
                          title="3 档手动存档与安全回滚"
                          className="inline-flex items-center space-x-1 px-2.5 py-1 text-xs font-semibold text-info bg-info-soft hover:opacity-90 rounded-lg border border-info/30 transition-colors"
                        >
                          <History className="w-3.5 h-3.5" />
                          <span>3档存档</span>
                        </button>
                      )}
                      {isSuperAdmin && (
                        <button
                          onClick={() => onTogglePublish(e)}
                          title={e.is_published ? "点击下架隐藏" : "点击上架公开"}
                          className="p-1.5 text-fg-subtle hover:text-primary rounded-lg transition-colors"
                        >
                          {e.is_published ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                        </button>
                      )}
                      {(() => {
                        const canDelete = isSuperAdmin || e.approval_status === "approved";
                        return (
                          <button
                            type="button"
                            disabled={!canDelete}
                            onClick={() => canDelete && onDeleteExam(e)}
                            title={
                              isSuperAdmin
                                ? "彻底删除"
                                : canDelete
                                  ? "申请删除(需超管审批)"
                                  : "仅已通过审核的试卷支持提交删除申请"
                            }
                            className="p-1.5 text-fg-subtle hover:text-danger disabled:opacity-35 disabled:cursor-not-allowed rounded-lg transition-colors"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        );
                      })()}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Mobile Exam Card List */}
        <div className="md:hidden divide-y divide-border">
          {exams.length === 0 ? (
            <div className="p-8 text-center text-xs text-fg-subtle">暂无试卷记录</div>
          ) : (
            exams.map((e) => {
              const isPendingUpload = e.approval_status === "pending_upload";
              const isPendingDelete = e.approval_status === "pending_delete";
              const isRejected = e.approval_status === "rejected";

              return (
                <div key={e.id} className="p-4 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="font-bold text-sm text-fg leading-snug">{e.title}</div>
                    <span className="uppercase text-[10px] font-bold px-2 py-0.5 rounded bg-primary-soft text-primary border border-primary/30 shrink-0">
                      {e.category_id}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 text-xs text-fg-muted">
                    <span>{e.passages?.[0]?.count || 0} 篇 / {e.questions?.[0]?.count || 0} 题</span>
                    <span>•</span>
                    <span>满分 {e.total_score} / 及格 {e.pass_score}</span>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {isPendingUpload ? (
                      <span className="px-2 py-0.5 rounded-md font-bold text-[10px] bg-warning-soft text-warning border border-transparent flex items-center space-x-1">
                        <Clock className="w-3 h-3" />
                        <span>待超管审批</span>
                      </span>
                    ) : isPendingDelete ? (
                      <span className="px-2 py-0.5 rounded-md font-bold text-[10px] bg-danger-soft text-danger border border-transparent flex items-center space-x-1">
                        <Trash2 className="w-3 h-3" />
                        <span>申请删除中</span>
                      </span>
                    ) : isRejected ? (
                      <span className="px-2 py-0.5 rounded-md font-bold text-[10px] bg-surface-2 text-fg-muted">
                        已驳回
                      </span>
                    ) : (
                      <span className="px-2 py-0.5 rounded-md font-bold text-[10px] bg-success-soft text-success border border-transparent">
                        已通过
                      </span>
                    )}

                    <span
                      className={`px-2 py-0.5 rounded-md font-bold text-[10px] ${
                        e.is_published
                          ? "bg-success-soft text-success border border-transparent"
                          : "bg-surface-2 text-fg-muted"
                      }`}
                    >
                      {e.is_published ? "公开可见" : "隐藏未发布"}
                    </span>
                  </div>

                  <div className="flex items-center gap-2 pt-1 border-t border-border">
                    {(() => {
                      const { canEdit, isProposalEdit, disabledReason } = getEditCapability(e);
                      return (
                        <button
                          type="button"
                          disabled={!canEdit}
                          title={!canEdit ? disabledReason : undefined}
                          onClick={() => canEdit && onOpenEdit(e)}
                          className="flex-1 py-1.5 px-2.5 text-xs font-semibold text-primary bg-primary-soft hover:opacity-90 disabled:opacity-45 disabled:cursor-not-allowed rounded-lg border border-primary/30 flex items-center justify-center space-x-1 transition-colors"
                        >
                          <FileEdit className="w-3.5 h-3.5" />
                          <span>
                            {!canEdit ? "暂不可编辑" : isProposalEdit ? "提审修改" : "修改JSON"}
                          </span>
                        </button>
                      );
                    })()}
                    {isSuperAdmin && onOpenSnapshots && (
                      <button
                        type="button"
                        onClick={() => onOpenSnapshots(e)}
                        className="p-2 rounded-lg text-xs font-semibold text-info bg-info-soft border border-info/30 transition-colors flex items-center justify-center"
                        title="3档存档与回滚"
                        aria-label="3档存档与回滚"
                      >
                        <History className="w-3.5 h-3.5" />
                      </button>
                    )}
                    {isSuperAdmin && (
                      <button
                        onClick={() => onTogglePublish(e)}
                        className={`p-2 rounded-lg text-xs font-semibold border transition-colors flex items-center justify-center ${
                          e.is_published
                            ? "bg-surface-2 text-fg-muted border-border"
                            : "bg-success-soft text-success border-success/30"
                        }`}
                        title={e.is_published ? "下架隐藏" : "上架公开"}
                      >
                        {e.is_published ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                      </button>
                    )}
                    {(() => {
                      const canDelete = isSuperAdmin || e.approval_status === "approved";
                      return (
                        <button
                          type="button"
                          disabled={!canDelete}
                          onClick={() => canDelete && onDeleteExam(e)}
                          className="p-2 text-danger bg-danger-soft hover:bg-danger/20 disabled:opacity-35 disabled:cursor-not-allowed rounded-lg border border-danger/30 transition-colors"
                          title={
                            isSuperAdmin
                              ? "彻底删除"
                              : canDelete
                                ? "申请删除(需超管审批)"
                                : "仅已通过审核的试卷支持提交删除申请"
                          }
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      );
                    })()}
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
