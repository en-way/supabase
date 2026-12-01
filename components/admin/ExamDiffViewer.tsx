"use client";

import { useMemo, useState } from "react";
import { AlertTriangle, CheckCircle2, FileText, HelpCircle, Layers, Plus, Trash2 } from "lucide-react";
import { computeExamPayloadDiff, type ExamPayloadDiff } from "@/lib/examDiff";
import type { CanonicalExamPayload } from "./types";

interface ExamDiffViewerProps {
  currentPayload: CanonicalExamPayload;
  targetPayload: CanonicalExamPayload;
  targetLabel?: string;
  hasConflict?: boolean;
  precomputedDiff?: ExamPayloadDiff;
}

export function ExamDiffViewer({
  currentPayload,
  targetPayload,
  targetLabel = "目标版本",
  hasConflict = false,
  precomputedDiff,
}: ExamDiffViewerProps) {
  const [showSummaryOnly, setShowSummaryOnly] = useState(false);

  const diff = useMemo(
    () => precomputedDiff ?? computeExamPayloadDiff(currentPayload, targetPayload),
    [currentPayload, targetPayload, precomputedDiff]
  );

  const hasDeletedQuestions =
    diff.deletedQuestionCount > 0 || diff.targetQuestionCount < diff.currentQuestionCount;

  return (
    <div className="space-y-3 text-xs text-fg">
      {/* Risk Warnings */}
      {hasConflict && (
        <div className="p-3 rounded-xl bg-danger-soft border border-danger/30 text-danger flex items-start gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
          <div className="space-y-0.5 leading-relaxed">
            <p className="font-bold">并发修改冲突警示</p>
            <p className="text-[11px] opacity-90">
              该提案提交后，主表线上内容已发生变动（base_hash 不一致）。默认批准已被拦截，请仔细核对下方最新差异。
            </p>
          </div>
        </div>
      )}

      {hasDeletedQuestions && (
        <div className="p-3 rounded-xl bg-danger-soft border border-danger/30 text-danger flex items-start gap-2">
          <Trash2 className="w-4 h-4 shrink-0 mt-0.5" />
          <div className="space-y-0.5 leading-relaxed">
            <p className="font-bold">
              高危提示：疑似删除了 {diff.deletedQuestionCount} 道既有试题（当前线上 {diff.currentQuestionCount} 题 → {targetLabel} {diff.targetQuestionCount} 题）
            </p>
            <p className="text-[11px] opacity-90">
              删除既有题目将导致关联的学员错题本与模考记录无法回溯该题，请务必确认是否为误操作。
            </p>
          </div>
        </div>
      )}

      {/* Summary Bar */}
      <div className="p-3 rounded-xl bg-surface-2 border border-border flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <span className="px-2 py-0.5 rounded-md bg-surface border border-border font-semibold text-fg">
            元信息变动 {diff.metaChanges.length} 项
          </span>
          <span className="px-2 py-0.5 rounded-md bg-surface border border-border font-semibold text-fg">
            篇章变动 {diff.passageChanges.length} 篇
          </span>
          <span className="px-2 py-0.5 rounded-md bg-surface border border-border font-semibold text-fg">
            试题修改 {diff.modifiedQuestionCount} 道
          </span>
          {diff.addedQuestionCount > 0 && (
            <span className="px-2 py-0.5 rounded-md bg-success-soft text-success font-bold">
              + 新增 {diff.addedQuestionCount} 题
            </span>
          )}
          {hasDeletedQuestions && (
            <span className="px-2 py-0.5 rounded-md bg-danger-soft text-danger font-bold">
              - 减少 {diff.deletedQuestionCount} 题
            </span>
          )}
        </div>

        {diff.hasAnyChanges && (
          <button
            type="button"
            onClick={() => setShowSummaryOnly((prev) => !prev)}
            className="text-[11px] font-semibold text-primary hover:underline"
          >
            {showSummaryOnly ? "展开全部变动明细" : "收起明细仅看摘要"}
          </button>
        )}
      </div>

      {!diff.hasAnyChanges && (
        <div className="p-4 rounded-xl bg-success-soft border border-success/30 text-success flex items-center gap-2 font-semibold">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>当前线上版本与{targetLabel}内容完全一致，无实质字段差异。</span>
        </div>
      )}

      {!showSummaryOnly && diff.hasAnyChanges && (
        <div className="space-y-3">
          {/* Metadata Changes */}
          {diff.metaChanges.length > 0 && (
            <div className="rounded-xl border border-border bg-surface overflow-hidden">
              <div className="px-3.5 py-2 bg-surface-2 border-b border-border font-bold text-fg flex items-center gap-1.5">
                <Layers className="w-3.5 h-3.5 text-primary" />
                <span>试卷基础信息变动 ({diff.metaChanges.length})</span>
              </div>
              <div className="divide-y divide-border">
                {diff.metaChanges.map((item) => (
                  <div key={item.field} className="p-3 grid grid-cols-1 sm:grid-cols-[120px_1fr_1fr] gap-2 items-start">
                    <span className="font-semibold text-fg-muted">{item.label}</span>
                    <div className="p-2 rounded-lg bg-danger-soft text-danger break-all">
                      <span className="text-[10px] font-bold uppercase block opacity-75">当前线上</span>
                      <span>{item.before || "（空）"}</span>
                    </div>
                    <div className="p-2 rounded-lg bg-success-soft text-success break-all">
                      <span className="text-[10px] font-bold uppercase block opacity-75">{targetLabel}</span>
                      <span>{item.after || "（空）"}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Passage Changes */}
          {diff.passageChanges.length > 0 && (
            <div className="rounded-xl border border-border bg-surface overflow-hidden">
              <div className="px-3.5 py-2 bg-surface-2 border-b border-border font-bold text-fg flex items-center gap-1.5">
                <FileText className="w-3.5 h-3.5 text-primary" />
                <span>篇章材料变动 ({diff.passageChanges.length})</span>
              </div>
              <div className="divide-y divide-border">
                {diff.passageChanges.map((pDiff) => (
                  <div key={pDiff.key} className="p-3.5 space-y-2.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="px-2 py-0.5 rounded bg-surface-2 border border-border font-mono font-bold text-[11px]">
                        Passage #{pDiff.passageOrder}
                      </span>
                      <span className="font-bold text-fg">{pDiff.title}</span>
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                          pDiff.kind === "added"
                            ? "bg-success-soft text-success"
                            : pDiff.kind === "removed"
                              ? "bg-danger-soft text-danger"
                              : "bg-warning-soft text-warning"
                        }`}
                      >
                        {pDiff.kind === "added" ? "新增篇章" : pDiff.kind === "removed" ? "删除篇章" : "内容修改"}
                      </span>
                    </div>

                    {pDiff.titleChanged && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <div className="p-2 rounded-lg bg-danger-soft text-danger">
                          <span className="text-[10px] font-bold block opacity-75">原标题</span>
                          <span>{pDiff.titleChanged.before}</span>
                        </div>
                        <div className="p-2 rounded-lg bg-success-soft text-success">
                          <span className="text-[10px] font-bold block opacity-75">新标题</span>
                          <span>{pDiff.titleChanged.after}</span>
                        </div>
                      </div>
                    )}

                    {pDiff.sectionTypeChanged && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <div className="p-2 rounded-lg bg-danger-soft text-danger">
                          <span className="text-[10px] font-bold block opacity-75">原类型</span>
                          <span>{pDiff.sectionTypeChanged.before}</span>
                        </div>
                        <div className="p-2 rounded-lg bg-success-soft text-success">
                          <span className="text-[10px] font-bold block opacity-75">新类型</span>
                          <span>{pDiff.sectionTypeChanged.after}</span>
                        </div>
                      </div>
                    )}

                    {pDiff.sortOrderChanged && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <div className="p-2 rounded-lg bg-danger-soft text-danger">
                          <span className="text-[10px] font-bold block opacity-75">原篇章顺序</span>
                          <span>#{pDiff.sortOrderChanged.before}</span>
                        </div>
                        <div className="p-2 rounded-lg bg-success-soft text-success">
                          <span className="text-[10px] font-bold block opacity-75">新篇章顺序</span>
                          <span>#{pDiff.sortOrderChanged.after}</span>
                        </div>
                      </div>
                    )}

                    {pDiff.paragraphDiffs.map((chunk) => (
                      <div key={chunk.index} className="space-y-1.5 border border-border rounded-lg p-2.5 bg-surface-2/50">
                        <span className="text-[11px] font-mono font-bold text-fg-muted">
                          第 {chunk.index} 段（{chunk.kind === "added" ? "新增段落" : chunk.kind === "removed" ? "删除段落" : "段落修改"}）
                        </span>
                        <div className="grid grid-cols-1 lg:grid-cols-2 gap-2">
                          {chunk.before !== undefined && (
                            <div className="p-2 rounded-lg bg-danger-soft text-danger whitespace-pre-wrap leading-relaxed font-reading">
                              <span className="text-[10px] font-sans font-bold block opacity-75 mb-0.5">当前线上</span>
                              {chunk.before}
                            </div>
                          )}
                          {chunk.after !== undefined && (
                            <div className="p-2 rounded-lg bg-success-soft text-success whitespace-pre-wrap leading-relaxed font-reading">
                              <span className="text-[10px] font-sans font-bold block opacity-75 mb-0.5">{targetLabel}</span>
                              {chunk.after}
                            </div>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Question Changes */}
          {diff.questionChanges.length > 0 && (
            <div className="rounded-xl border border-border bg-surface overflow-hidden">
              <div className="px-3.5 py-2 bg-surface-2 border-b border-border font-bold text-fg flex items-center gap-1.5">
                <HelpCircle className="w-3.5 h-3.5 text-primary" />
                <span>试题变动明细 ({diff.questionChanges.length} 道)</span>
              </div>
              <div className="divide-y divide-border">
                {diff.questionChanges.map((qDiff) => (
                  <div key={qDiff.key} className="p-3.5 space-y-2.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="px-2 py-0.5 rounded bg-primary-soft text-primary font-mono font-bold text-[11px]">
                        第 {qDiff.displayNo} 题
                      </span>
                      <span className="text-[11px] text-fg-subtle truncate max-w-xs">
                        {qDiff.passageTitle}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-bold inline-flex items-center gap-1 ${
                          qDiff.kind === "added"
                            ? "bg-success-soft text-success"
                            : qDiff.kind === "removed"
                              ? "bg-danger-soft text-danger"
                              : "bg-warning-soft text-warning"
                        }`}
                      >
                        {qDiff.kind === "added" && <Plus className="w-3 h-3" />}
                        {qDiff.kind === "removed" && <Trash2 className="w-3 h-3" />}
                        <span>
                          {qDiff.kind === "added" ? "新增试题" : qDiff.kind === "removed" ? "删除试题" : "字段变更"}
                        </span>
                      </span>
                    </div>

                    <p className="text-xs font-medium text-fg-muted line-clamp-2">
                      {qDiff.stemPreview}
                    </p>

                    <div className="space-y-2">
                      {qDiff.fields.map((f) => (
                        <div key={f.field} className="space-y-1">
                          <span className="text-[11px] font-bold text-fg-muted">{f.label}</span>
                          <div className="grid grid-cols-1 lg:grid-cols-2 gap-2">
                            {qDiff.kind !== "added" && (
                              <div className="p-2 rounded-lg bg-danger-soft text-danger whitespace-pre-wrap leading-relaxed break-words">
                                <span className="text-[10px] font-bold block opacity-75 mb-0.5">当前线上</span>
                                {f.before || "（空）"}
                              </div>
                            )}
                            {qDiff.kind !== "removed" && (
                              <div className="p-2 rounded-lg bg-success-soft text-success whitespace-pre-wrap leading-relaxed break-words">
                                <span className="text-[10px] font-bold block opacity-75 mb-0.5">{targetLabel}</span>
                                {f.after || "（空）"}
                              </div>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
