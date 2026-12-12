"use client";

import { AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";

export type ProfileWipeScope =
  | "all"
  | "mistakes"
  | "vocab"
  | "examDrafts"
  | "practiceDrafts";

interface WipeLocalDataModalProps {
  open: boolean;
  onClose: () => void;
  wipeScope: ProfileWipeScope;
  onChangeWipeScope: (scope: ProfileWipeScope) => void;
  onConfirmClear: () => void;
  busy?: boolean;
}

export function WipeLocalDataModal({
  open,
  onClose,
  wipeScope,
  onChangeWipeScope,
  onConfirmClear,
  busy = false,
}: WipeLocalDataModalProps) {
  return (
    <Modal open={open} onClose={onClose} title="清除本地数据">
      <div className="space-y-4">
        <div className="flex items-start gap-2.5 text-danger text-xs leading-relaxed">
          <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5" />
          <span>
            清除后本机数据无法恢复，如有重要进度请先在个人中心同步至云端。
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
            <span className="font-bold text-danger">清空全部本地数据</span>
          </label>
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="radio"
              name="wipeScope"
              checked={wipeScope === "practiceDrafts"}
              onChange={() => onChangeWipeScope("practiceDrafts")}
            />
            <span>仅清除精读做题记录</span>
          </label>
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="radio"
              name="wipeScope"
              checked={wipeScope === "examDrafts"}
              onChange={() => onChangeWipeScope("examDrafts")}
            />
            <span>仅清除未交卷模考草稿</span>
          </label>
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="radio"
              name="wipeScope"
              checked={wipeScope === "mistakes"}
              onChange={() => onChangeWipeScope("mistakes")}
            />
            <span>仅清除错题本记录</span>
          </label>
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="radio"
              name="wipeScope"
              checked={wipeScope === "vocab"}
              onChange={() => onChangeWipeScope("vocab")}
            />
            <span>仅清除生词本记录</span>
          </label>
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="secondary" size="sm" onClick={onClose} disabled={busy}>
            取消
          </Button>
          <Button type="button" variant="danger" size="sm" onClick={onConfirmClear} disabled={busy}>
            确认清除
          </Button>
        </div>
      </div>
    </Modal>
  );
}
