"use client";

import type { CloudBackupInfo, UploadBackupOptions } from "@/types/storage";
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
  conflictCloudInfo: CloudBackupInfo | null;
  onCloseConflict: () => void;
  showWipeModal: boolean;
  onCloseWipe: () => void;
  wipeScope: ProfileWipeScope;
  onChangeWipeScope: (scope: ProfileWipeScope) => void;
  onConfirmClear: () => void;
}

export function ProfileModals({
  confirmAction,
  onCloseConfirm,
  restoreMode,
  onChangeRestoreMode,
  isSyncBusy,
  onExecuteUpload,
  onExecuteDownload,
  conflictCloudInfo,
  onCloseConflict,
  showWipeModal,
  onCloseWipe,
  wipeScope,
  onChangeWipeScope,
  onConfirmClear,
}: ProfileModalsProps) {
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
              onClick={onCloseConfirm}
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
        onClose={onCloseConflict}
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
              onClick={onCloseConflict}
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
