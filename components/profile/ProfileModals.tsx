"use client";

import { useEffect, useState } from "react";
import type {
  CloudBackupInfo,
  CloudBackupSummary,
  UploadBackupOptions,
} from "@/types/storage";
import { evaluateOverwriteShrinkRisk } from "@/lib/storage/syncState";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { AlertTriangle, Info } from "lucide-react";

export type ProfileConfirmAction = null | "upload" | "force_upload" | "download";
export type ProfileWipeScope =
  | "all"
  | "mistakes"
  | "vocab"
  | "examDrafts"
  | "practiceDrafts";

export interface ProfileModalsProps {
  confirmAction: ProfileConfirmAction;
  onCloseConfirm: () => void;
  restoreMode: "merge" | "overwrite";
  onChangeRestoreMode: (mode: "merge" | "overwrite") => void;
  isSyncBusy: boolean;
  onExecuteUpload: (options?: UploadBackupOptions) => void;
  onExecuteDownload: (mode: "merge" | "overwrite") => void;
  localSummary?: CloudBackupSummary;
  cloudInfo?: CloudBackupInfo | null;
  conflictCloudInfo: CloudBackupInfo | null;
  onCloseConflict: () => void;
  showWipeModal: boolean;
  onCloseWipe: () => void;
  wipeScope: ProfileWipeScope;
  onChangeWipeScope: (scope: ProfileWipeScope) => void;
  onConfirmClear: () => void;
}

function SyncComparisonTable({
  localSummary,
  cloudSummary,
  cloudUpdatedAt,
}: {
  localSummary?: CloudBackupSummary;
  cloudSummary?: CloudBackupSummary;
  cloudUpdatedAt?: string;
}) {
  if (!localSummary && !cloudSummary) return null;

  const rows: Array<{
    label: string;
    localText: string;
    cloudText: string;
    diff: number;
  }> = [
    {
      label: "精读进度",
      localText: `${localSummary?.practiceExamsCount ?? 0} 卷 / ${localSummary?.practiceAnsweredCount ?? 0} 题`,
      cloudText: `${cloudSummary?.practiceExamsCount ?? 0} 卷 / ${cloudSummary?.practiceAnsweredCount ?? 0} 题`,
      diff:
        (localSummary?.practiceAnsweredCount ?? 0) -
        (cloudSummary?.practiceAnsweredCount ?? 0),
    },
    {
      label: "未交卷模考",
      localText: `${localSummary?.examDraftsCount ?? 0} 份`,
      cloudText: `${cloudSummary?.examDraftsCount ?? 0} 份`,
      diff: (localSummary?.examDraftsCount ?? 0) - (cloudSummary?.examDraftsCount ?? 0),
    },
    {
      label: "已完成模考",
      localText: `${localSummary?.examsCount ?? 0} 份`,
      cloudText: `${cloudSummary?.examsCount ?? 0} 份`,
      diff: (localSummary?.examsCount ?? 0) - (cloudSummary?.examsCount ?? 0),
    },
    {
      label: "错题本",
      localText: `${localSummary?.mistakesCount ?? 0} 道`,
      cloudText: `${cloudSummary?.mistakesCount ?? 0} 道`,
      diff: (localSummary?.mistakesCount ?? 0) - (cloudSummary?.mistakesCount ?? 0),
    },
    {
      label: "生词本",
      localText: `${localSummary?.vocabCount ?? 0} 词`,
      cloudText: `${cloudSummary?.vocabCount ?? 0} 词`,
      diff: (localSummary?.vocabCount ?? 0) - (cloudSummary?.vocabCount ?? 0),
    },
    {
      label: "题目收藏",
      localText: `${localSummary?.favoritesCount ?? 0} 道`,
      cloudText: `${cloudSummary?.favoritesCount ?? 0} 道`,
      diff: (localSummary?.favoritesCount ?? 0) - (cloudSummary?.favoritesCount ?? 0),
    },
    {
      label: "原文高亮",
      localText: `${localSummary?.highlightsCount ?? 0} 条`,
      cloudText: `${cloudSummary?.highlightsCount ?? 0} 条`,
      diff: (localSummary?.highlightsCount ?? 0) - (cloudSummary?.highlightsCount ?? 0),
    },
  ];

  const formattedUpdatedAt =
    cloudUpdatedAt && Number.isFinite(Date.parse(cloudUpdatedAt))
      ? new Date(cloudUpdatedAt).toLocaleString()
      : null;

  return (
    <div className="rounded-xl border border-border bg-surface-2/70 overflow-hidden text-[11px]">
      <div className="grid grid-cols-3 gap-2 px-3 py-2 bg-surface-2 border-b border-border font-bold text-fg">
        <span>档案模块</span>
        <span className="text-right">本机</span>
        <span className="text-right">云端</span>
      </div>
      <div className="divide-y divide-border/60 font-mono tabular-nums">
        {rows.map((row) => (
          <div
            key={row.label}
            className={`grid grid-cols-3 gap-2 px-3 py-1.5 ${
              row.diff !== 0 ? "bg-warning-soft/30" : ""
            }`}
          >
            <span className="font-sans text-fg-muted">{row.label}</span>
            <span
              className={`text-right ${
                row.diff > 0
                  ? "text-success font-bold"
                  : row.diff < 0
                    ? "text-danger font-bold"
                    : "text-fg"
              }`}
            >
              {row.localText}
            </span>
            <span className="text-right text-fg">{row.cloudText}</span>
          </div>
        ))}
      </div>
      {formattedUpdatedAt && (
        <div className="px-3 py-1.5 border-t border-border bg-surface/60 text-[10px] text-fg-subtle flex items-center justify-between">
          <span>云端上次同步</span>
          <span className="font-mono tabular-nums">{formattedUpdatedAt}</span>
        </div>
      )}
    </div>
  );
}

export function ProfileModals({
  confirmAction,
  onCloseConfirm,
  restoreMode,
  onChangeRestoreMode,
  isSyncBusy,
  onExecuteUpload,
  onExecuteDownload,
  localSummary,
  cloudInfo,
  conflictCloudInfo,
  onCloseConflict,
  showWipeModal,
  onCloseWipe,
  wipeScope,
  onChangeWipeScope,
  onConfirmClear,
}: ProfileModalsProps) {
  const [shrinkConfirmed, setShrinkConfirmed] = useState(false);

  useEffect(() => {
    setShrinkConfirmed(false);
  }, [confirmAction, conflictCloudInfo]);

  const forceUploadShrinkRisk =
    confirmAction === "force_upload"
      ? evaluateOverwriteShrinkRisk(localSummary, cloudInfo?.summary)
      : null;
  const forceUploadNeedsGuard = Boolean(
    forceUploadShrinkRisk &&
      (forceUploadShrinkRisk.isEmptyLocal || forceUploadShrinkRisk.isSevereShrink)
  );

  const conflictShrinkRisk = conflictCloudInfo
    ? evaluateOverwriteShrinkRisk(localSummary, conflictCloudInfo.summary)
    : null;
  const conflictOverwriteNeedsGuard = Boolean(
    conflictShrinkRisk &&
      (conflictShrinkRisk.isEmptyLocal || conflictShrinkRisk.isSevereShrink)
  );
  return (
    <>
      {/* Cloud Sync Confirmation & Restore Mode Modal */}
      <Modal
        open={confirmAction !== null}
        onClose={onCloseConfirm}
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
                    onChange={() => onChangeRestoreMode("merge")}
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
                    onChange={() => onChangeRestoreMode("overwrite")}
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
            <div className="space-y-3">
              <div className="flex items-start gap-2.5 text-fg-muted text-xs leading-relaxed">
                <Info className="w-4 h-4 text-primary shrink-0 mt-0.5" />
                <span>
                  {confirmAction === "force_upload"
                    ? "强制覆盖上传将以本机当前全部数据直接替换云端 V2 存档，并跳过多端自动合并。请仔细核对下方本机与云端数据对比。"
                    : "即将把本机全部学习数据（精读进度、模考草稿与成绩、错题、生词、收藏与原文高亮）备份至云端；若检测到另一台设备更新过云端，系统会自动拦截并提示您合并。"}
                </span>
              </div>

              {forceUploadNeedsGuard && forceUploadShrinkRisk && (
                <div className="p-3 rounded-xl bg-danger-soft border border-danger/40 text-xs text-danger space-y-2">
                  <div className="flex items-start gap-2 font-bold">
                    <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>
                      {forceUploadShrinkRisk.isEmptyLocal
                        ? "高危警告：本机档案为空，继续强制覆盖将清空云端全部学习记录！"
                        : `高危警告：本机数据明显少于云端（将净减少约 ${forceUploadShrinkRisk.lostTotalCount} 条记录）！`}
                    </span>
                  </div>
                  {forceUploadShrinkRisk.reasons.length > 0 && (
                    <ul className="list-disc pl-5 space-y-0.5 text-[11px] text-fg">
                      {forceUploadShrinkRisk.reasons.slice(0, 4).map((reason) => (
                        <li key={reason}>{reason}</li>
                      ))}
                    </ul>
                  )}
                  <label className="flex items-start gap-2 pt-1.5 border-t border-danger/20 cursor-pointer text-[11px] text-fg font-semibold">
                    <input
                      type="checkbox"
                      checked={shrinkConfirmed}
                      onChange={(e) => setShrinkConfirmed(e.target.checked)}
                      className="mt-0.5"
                    />
                    <span>我已核对差异，确认强制覆盖并永久丢弃云端多余的学习记录</span>
                  </label>
                </div>
              )}
            </div>
          )}

          {cloudInfo?.exists && !cloudInfo?.isLegacyV1 && (
            <SyncComparisonTable
              localSummary={localSummary}
              cloudSummary={cloudInfo.summary}
              cloudUpdatedAt={cloudInfo.updatedAt}
            />
          )}

          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={onCloseConfirm}
            >
              取消
            </Button>
            <Button
              type="button"
              variant={
                (confirmAction === "download" && restoreMode === "overwrite") ||
                confirmAction === "force_upload"
                  ? "danger"
                  : "primary"
              }
              size="sm"
              disabled={
                isSyncBusy ||
                (confirmAction === "force_upload" &&
                  forceUploadNeedsGuard &&
                  !shrinkConfirmed)
              }
              onClick={() => {
                const action = confirmAction;
                const mode = restoreMode;
                onCloseConfirm();
                if (action === "upload") {
                  onExecuteUpload({ onConflict: "prompt" });
                } else if (action === "force_upload") {
                  onExecuteUpload({ force: true, onConflict: "overwrite" });
                } else if (action === "download") {
                  onExecuteDownload(mode);
                }
              }}
            >
              {confirmAction === "force_upload"
                ? "确认强制覆盖云端"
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
        onClose={onCloseConflict}
        title="检测到多设备云端存档冲突"
      >
        <div className="space-y-4">
          <div className="p-3 rounded-xl bg-warning-soft border border-warning/30 text-xs text-fg flex items-start gap-2">
            <AlertTriangle className="w-4 h-4 text-warning shrink-0 mt-0.5" />
            <div className="space-y-1">
              <p className="font-bold">另一台设备已更新过云端存档，已拦截盲目覆盖</p>
              <p className="text-fg-muted">
                推荐选择「先与云端智能合并再上传」，系统将按题与按记录时间戳双向合并，避免丢失任意一端进度。
              </p>
            </div>
          </div>

          <SyncComparisonTable
            localSummary={localSummary}
            cloudSummary={conflictCloudInfo?.summary}
            cloudUpdatedAt={conflictCloudInfo?.updatedAt}
          />

          {conflictOverwriteNeedsGuard && conflictShrinkRisk && (
            <div className="p-3 rounded-xl bg-danger-soft border border-danger/40 text-xs text-danger space-y-2">
              <div className="flex items-start gap-2 font-bold">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>
                  {conflictShrinkRisk.isEmptyLocal
                    ? "本机当前无数据，若点击「强制用本机覆盖云端」将清空云端档案！"
                    : `若强制覆盖云端，将丢失约 ${conflictShrinkRisk.lostTotalCount} 条云端记录！`}
                </span>
              </div>
              <label className="flex items-start gap-2 pt-1 border-t border-danger/20 cursor-pointer text-[11px] text-fg font-semibold">
                <input
                  type="checkbox"
                  checked={shrinkConfirmed}
                  onChange={(e) => setShrinkConfirmed(e.target.checked)}
                  className="mt-0.5"
                />
                <span>我确认放弃合并，强制用本机数据覆盖云端</span>
              </label>
            </div>
          )}

          <div className="flex flex-col sm:flex-row justify-end gap-2 pt-1">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={onCloseConflict}
            >
              取消
            </Button>
            <Button
              type="button"
              variant="danger"
              size="sm"
              disabled={isSyncBusy || (conflictOverwriteNeedsGuard && !shrinkConfirmed)}
              onClick={() => {
                const expectedHash = conflictCloudInfo?.dataHash;
                const driftToken = conflictCloudInfo?.driftToken;
                onCloseConflict();
                onExecuteUpload({
                  onConflict: "overwrite",
                  expectedCloudHash: expectedHash,
                  ackDriftToken: driftToken,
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
                onCloseConflict();
                onExecuteUpload({ onConflict: "merge" });
              }}
            >
              先与云端智能合并再上传（推荐）
            </Button>
          </div>
        </div>
      </Modal>

      <Modal
        open={showWipeModal}
        onClose={onCloseWipe}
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
                onChange={() => onChangeWipeScope("all")}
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
                onChange={() => onChangeWipeScope("mistakes")}
              />
              <span>仅清空【错题本】</span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="radio"
                name="wipeScope"
                checked={wipeScope === "vocab"}
                onChange={() => onChangeWipeScope("vocab")}
              />
              <span>仅清空【生词本】</span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="radio"
                name="wipeScope"
                checked={wipeScope === "examDrafts"}
                onChange={() => onChangeWipeScope("examDrafts")}
              />
              <span>仅清空【未交卷模考草稿】</span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="radio"
                name="wipeScope"
                checked={wipeScope === "practiceDrafts"}
                onChange={() => onChangeWipeScope("practiceDrafts")}
              />
              <span>仅清空【精读练习进度】</span>
            </label>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={onCloseWipe}
            >
              取消
            </Button>
            <Button
              type="button"
              variant="danger"
              size="sm"
              disabled={isSyncBusy}
              onClick={onConfirmClear}
            >
              确认清除
            </Button>
          </div>
        </div>
      </Modal>
    </>
  );
}
