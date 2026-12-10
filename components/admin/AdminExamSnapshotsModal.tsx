"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import {
  AlertTriangle,
  Archive,
  CheckCircle2,
  Eye,
  History,
  Loader2,
  RotateCcw,
  Save,
  Trash2,
  X,
} from "lucide-react";
import { supabase } from "@/lib/supabase";
import { useBodyScrollLock } from "@/hooks/useBodyScrollLock";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import type { ExamRecord } from "@/types/exam";
import {
  getAdminErrorMessage,
  type CanonicalExamPayload,
  type ExamEditBundle,
  type ExamSnapshotRecord,
  type ExamSyncActionRpcResult,
} from "./types";

const ExamDiffViewer = dynamic(
  () => import("./ExamDiffViewer").then((mod) => mod.ExamDiffViewer),
  { ssr: false }
);

interface AdminExamSnapshotsModalProps {
  exam: ExamRecord | null;
  exiting?: boolean;
  onClose: () => void;
  onRestored: () => void;
  onRetrySync?: () => void;
  onNotify: (
    type: "success" | "warning" | "error",
    text: string,
    options?: { actionLabel?: string; onAction?: () => void; persistent?: boolean }
  ) => void;
}

const SLOTS: Array<1 | 2 | 3> = [1, 2, 3];

function countPayloadStats(payload?: CanonicalExamPayload | null) {
  const passages = Array.isArray(payload?.passages) ? payload.passages : [];
  const questionsCount = passages.reduce(
    (sum, p) => sum + (Array.isArray(p?.questions) ? p.questions.length : 0),
    0
  );
  return { passagesCount: passages.length, questionsCount };
}

export function AdminExamSnapshotsModal({
  exam,
  exiting = false,
  onClose,
  onRestored,
  onRetrySync,
  onNotify,
}: AdminExamSnapshotsModalProps) {
  const [loading, setLoading] = useState(false);
  const [bundle, setBundle] = useState<ExamEditBundle | null>(null);
  const [snapshots, setSnapshots] = useState<ExamSnapshotRecord[]>([]);

  const [saveTargetSlot, setSaveTargetSlot] = useState<1 | 2 | 3 | null>(null);
  const [saveNote, setSaveNote] = useState("");
  const [savingSlot, setSavingSlot] = useState(false);

  const [diffSlot, setDiffSlot] = useState<1 | 2 | 3 | null>(null);
  const [restoreTargetSlot, setRestoreTargetSlot] = useState<1 | 2 | 3 | null>(null);
  const [restoreBackupSlot, setRestoreBackupSlot] = useState<"" | "1" | "2" | "3">("");
  const [restoring, setRestoring] = useState(false);
  const [deletingSlot, setDeletingSlot] = useState<1 | 2 | 3 | null>(null);

  const mountedRef = useRef(true);
  const seqRef = useRef(0);
  const onNotifyRef = useRef(onNotify);
  onNotifyRef.current = onNotify;

  useBodyScrollLock(Boolean(exam) && !exiting);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const loadData = useCallback(async (targetExamId: string) => {
    const seq = ++seqRef.current;
    setLoading(true);
    try {
      const [bundleRes, snapRes] = await Promise.all([
        supabase.rpc("admin_get_exam_edit_bundle", { p_exam_id: targetExamId }),
        supabase
          .from("exam_snapshots")
          .select("*")
          .eq("exam_id", targetExamId)
          .order("slot_no", { ascending: true }),
      ]);

      if (!mountedRef.current || seq !== seqRef.current) return;
      if (bundleRes.error) throw bundleRes.error;
      if (snapRes.error) throw snapRes.error;

      setBundle(bundleRes.data as ExamEditBundle);
      setSnapshots((snapRes.data as ExamSnapshotRecord[] | null) || []);
    } catch (err: unknown) {
      if (mountedRef.current && seq === seqRef.current) {
        const msg = `加载存档失败: ${getAdminErrorMessage(err, "未知错误")}`;
        setModalError(msg);
        onNotifyRef.current("error", msg);
      }
    } finally {
      if (mountedRef.current && seq === seqRef.current) {
        setLoading(false);
      }
    }
  }, []);

  const [modalError, setModalError] = useState<string | null>(null);

  useEffect(() => {
    if (!exam) return;
    setBundle(null);
    setSnapshots([]);
    setModalError(null);
    setSaveTargetSlot(null);
    setSaveNote("");
    setDiffSlot(null);
    setRestoreTargetSlot(null);
    setRestoreBackupSlot("");
    loadData(exam.id);
  }, [exam, loadData]);

  if (!exam) return null;

  const slotMap = new Map<1 | 2 | 3, ExamSnapshotRecord>();
  snapshots.forEach((s) => slotMap.set(s.slot_no, s));

  const occupiedCount = snapshots.length;
  const oldestSlotNo: 1 | 2 | 3 | null =
    occupiedCount === 3
      ? [...snapshots].sort(
          (a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime()
        )[0]?.slot_no ?? null
      : null;

  const handleOpenSaveSlot = (slotNo: 1 | 2 | 3) => {
    setSaveTargetSlot(slotNo);
    const existing = slotMap.get(slotNo);
    setSaveNote(existing ? "" : `存档版本 #${slotNo}`);
  };

  const handleConfirmSaveSlot = async () => {
    if (!saveTargetSlot || savingSlot) return;
    setSavingSlot(true);
    try {
      const { error } = await supabase.rpc("super_admin_save_exam_snapshot", {
        p_exam_id: exam.id,
        p_slot_no: saveTargetSlot,
        p_note: saveNote.trim() || `手动存档槽位 #${saveTargetSlot}`,
      });
      if (error) throw error;
      onNotify("success", `已成功将当前线上版保存至槽位 ${saveTargetSlot}！`);
      setSaveTargetSlot(null);
      setSaveNote("");
      await loadData(exam.id);
    } catch (err: unknown) {
      const msg = `存档失败: ${getAdminErrorMessage(err, "未知错误")}`;
      setModalError(msg);
      onNotify("error", msg);
    } finally {
      setSavingSlot(false);
    }
  };

  const handleDeleteSlot = async (slotNo: 1 | 2 | 3) => {
    const targetSnap = slotMap.get(slotNo);
    if (!targetSnap) return;
    if (!window.confirm(`确定清空槽位 ${slotNo} 的存档吗？清空后不可恢复。`)) return;
    setDeletingSlot(slotNo);
    try {
      const { error } = await supabase
        .from("exam_snapshots")
        .delete()
        .eq("id", targetSnap.id);
      if (error) throw error;
      if (diffSlot === slotNo) setDiffSlot(null);
      onNotify("success", `已清空槽位 ${slotNo}`);
      await loadData(exam.id);
    } catch (err: unknown) {
      const msg = `清空槽位失败: ${getAdminErrorMessage(err, "未知错误")}`;
      setModalError(msg);
      onNotify("error", msg);
    } finally {
      setDeletingSlot(null);
    }
  };

  const handleConfirmRestore = async () => {
    if (!restoreTargetSlot || restoring) return;
    const snapToRestore = slotMap.get(restoreTargetSlot);
    setRestoring(true);
    try {
      const backupSlotNum = restoreBackupSlot ? Number(restoreBackupSlot) : null;
      const { data: rpcRaw, error } = await supabase.rpc(
        "super_admin_restore_exam_snapshot",
        {
          p_exam_id: exam.id,
          p_slot_no: restoreTargetSlot,
          p_backup_slot: backupSlotNum,
          p_expected_snapshot_hash: snapToRestore?.payload_hash || null,
          p_expected_live_hash: bundle?.payload_hash || null,
          p_force: false,
        }
      );
      if (error) throw error;

      const res = (rpcRaw as ExamSyncActionRpcResult | null) ?? null;
      if (res && res.sync_ok === false) {
        onNotify(
          "warning",
          `已安全回滚至槽位 ${restoreTargetSlot}（原题目 UUID 已 100% 保留），但边缘同步未触发或异常：${res.sync_message || "请手动重试边缘同步"}`,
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
          `已安全回滚至槽位 ${restoreTargetSlot}（原题目 UUID 已 100% 保留）${syncHint}`
        );
      }
      setRestoreTargetSlot(null);
      setRestoreBackupSlot("");
      await loadData(exam.id);
      onRestored();
    } catch (err: unknown) {
      const rawMsg = getAdminErrorMessage(err, "未知错误");
      const msg = `回滚失败: ${rawMsg}`;
      setModalError(msg);
      onNotify("error", msg);
      if (/CONFLICT|STALE_SNAPSHOT|已被更新|已变化|并发/i.test(rawMsg)) {
        setRestoreTargetSlot(null);
        setRestoreBackupSlot("");
        void loadData(exam.id);
      }
    } finally {
      setRestoring(false);
    }
  };

  const diffSnap = diffSlot ? slotMap.get(diffSlot) || null : null;
  const restoreSnap = restoreTargetSlot ? slotMap.get(restoreTargetSlot) || null : null;
  const existingSaveTargetSnap = saveTargetSlot ? slotMap.get(saveTargetSlot) || null : null;

  return (
    <div
      data-exiting={exiting ? "true" : undefined}
      className={`fixed inset-0 z-modal flex items-center justify-center p-3 sm:p-4 overflow-y-auto ${
        exiting ? "pointer-events-none" : ""
      }`}
      role="dialog"
      aria-modal="true"
      aria-label="真题 3 档手动存档与回滚"
    >
      <div
        className={`fixed inset-0 bg-overlay transition-opacity duration-200 ${
          exiting ? "opacity-0" : "opacity-100 animate-fade-only"
        }`}
      />
      <div
        className={`relative z-modal bg-surface rounded-3xl max-w-4xl w-full max-h-[92vh] flex flex-col shadow-pop border border-border overflow-hidden ${
          exiting ? "animate-modal-out" : "animate-modal-in"
        }`}
      >
        {/* Header */}
        <div className="p-4 sm:p-5 border-b border-border flex items-center justify-between shrink-0 bg-surface-2">
          <div className="flex items-center gap-3 min-w-0">
            <div className="p-2.5 bg-primary-soft text-primary rounded-2xl border border-primary/25 shrink-0">
              <History className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="font-bold text-fg text-base">真题 3 档手动存档与安全回滚</h3>
                <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-info-soft text-info">
                  超级管理员专属
                </span>
              </div>
              <p className="text-xs text-fg-muted mt-0.5 truncate max-w-lg">{exam.title}</p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="关闭存档窗口"
            className="p-2 rounded-xl text-fg-subtle hover:text-fg hover:bg-surface transition-colors shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 flex-1 overflow-y-auto overscroll-contain space-y-5">
          {modalError && (
            <div
              role="alert"
              className="p-3 rounded-xl bg-danger-soft border border-danger/30 text-danger text-xs font-medium flex items-center justify-between gap-2"
            >
              <span className="break-words">{modalError}</span>
              <button
                type="button"
                onClick={() => setModalError(null)}
                aria-label="关闭错误提示"
                className="p-1 rounded-md opacity-75 hover:opacity-100 shrink-0"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
          {loading ? (
            <div className="py-16 flex flex-col items-center justify-center gap-3 text-fg-subtle">
              <Loader2 className="w-7 h-7 animate-spin text-primary" />
              <span className="text-xs">正在加载当前线上版本与 3 档存档状态...</span>
            </div>
          ) : (
            <>
              {/* Current Live Version Summary + Full Warning */}
              <div className="p-4 rounded-2xl bg-surface-2 border border-border flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-1 text-xs">
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-fg">当前线上版本</span>
                    <span className="font-mono text-[11px] px-2 py-0.5 rounded bg-surface border border-border text-fg-muted">
                      {countPayloadStats(bundle?.payload).passagesCount} 篇 /{" "}
                      {countPayloadStats(bundle?.payload).questionsCount} 题
                    </span>
                  </div>
                  <p className="text-[11px] text-fg-subtle">
                    每套试卷最多保留 3 个时间点存档槽位；回滚时 100% 保留原有题目与篇章 UUID 并自动联动 Cloudflare 同步。
                  </p>
                </div>

                {occupiedCount === 3 && (
                  <div className="px-3 py-1.5 rounded-xl bg-warning-soft border border-warning/30 text-warning text-[11px] font-semibold shrink-0">
                    3 档已满 · 请在下方手动选择要覆盖的目标槽位
                  </div>
                )}
              </div>

              {/* 3 Slots Grid */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {SLOTS.map((slotNo) => {
                  const snap = slotMap.get(slotNo);
                  const isIdentical = Boolean(
                    snap && bundle?.payload_hash && snap.payload_hash === bundle.payload_hash
                  );
                  const isOldest = oldestSlotNo === slotNo;
                  const stats = snap ? countPayloadStats(snap.snapshot_payload) : null;

                  return (
                    <div
                      key={slotNo}
                      className={`p-4 rounded-2xl border flex flex-col justify-between gap-4 transition-colors ${
                        snap
                          ? isOldest
                            ? "bg-surface border-warning/40"
                            : "bg-surface border-border"
                          : "bg-surface-2/60 border-dashed border-border"
                      }`}
                    >
                      <div className="space-y-2.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="px-2.5 py-0.5 rounded-lg bg-surface-2 border border-border font-mono font-bold text-xs text-fg">
                            槽位 #{slotNo}
                          </span>
                          {snap ? (
                            <span
                              className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                                isIdentical
                                  ? "bg-success-soft text-success"
                                  : "bg-info-soft text-info"
                              }`}
                            >
                              {isIdentical ? "与线上一致" : "与线上有差异"}
                            </span>
                          ) : (
                            <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-surface text-fg-subtle border border-border">
                              空槽位
                            </span>
                          )}
                        </div>

                        {snap ? (
                          <div className="space-y-1.5 text-xs">
                            <p className="font-bold text-fg line-clamp-2">
                              {snap.note || `槽位 #${slotNo} 存档`}
                            </p>
                            <p className="text-[11px] text-fg-muted font-mono tabular-nums">
                              {stats?.passagesCount} 篇 / {stats?.questionsCount} 题
                            </p>
                            <p className="text-[11px] text-fg-subtle">
                              存档时间：{new Date(snap.created_at).toLocaleString()}
                            </p>
                            {isOldest && (
                              <p className="text-[10px] font-bold text-warning">
                                最早一档存档（满档时可优先选择覆盖此位）
                              </p>
                            )}
                          </div>
                        ) : (
                          <div className="py-4 text-center text-xs text-fg-subtle">
                            <Archive className="w-6 h-6 mx-auto mb-1.5 opacity-50" />
                            <span>该槽位暂无存档</span>
                          </div>
                        )}
                      </div>

                      <div className="space-y-2 pt-2 border-t border-border">
                        <Button
                          variant={snap ? "secondary" : "primary"}
                          size="sm"
                          className="w-full"
                          onClick={() => handleOpenSaveSlot(slotNo)}
                        >
                          <Save className="w-3.5 h-3.5" />
                          <span>{snap ? "覆盖存档到槽位 " + slotNo : "存入当前线上版"}</span>
                        </Button>

                        {snap && (
                          <div className="flex items-center gap-1.5">
                            <Button
                              variant="secondary"
                              size="sm"
                              className="flex-1"
                              onClick={() =>
                                setDiffSlot((prev) => (prev === slotNo ? null : slotNo))
                              }
                            >
                              <Eye className="w-3.5 h-3.5" />
                              <span>{diffSlot === slotNo ? "收起对比" : "对比线上"}</span>
                            </Button>

                            <Button
                              size="sm"
                              className="flex-1"
                              disabled={isIdentical}
                              title={isIdentical ? "与当前线上完全一致，无需回滚" : "回滚到此存档版本"}
                              onClick={() => {
                                setRestoreTargetSlot(slotNo);
                                setRestoreBackupSlot("");
                              }}
                            >
                              <RotateCcw className="w-3.5 h-3.5" />
                              <span>恢复</span>
                            </Button>

                            <button
                              type="button"
                              onClick={() => handleDeleteSlot(slotNo)}
                              disabled={deletingSlot === slotNo}
                              title={`清空槽位 ${slotNo}`}
                              aria-label={`清空槽位 ${slotNo}`}
                              className="p-2 rounded-xl text-fg-subtle hover:text-danger hover:bg-danger-soft border border-border transition-colors shrink-0 disabled:opacity-50"
                            >
                              {deletingSlot === slotNo ? (
                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              ) : (
                                <Trash2 className="w-3.5 h-3.5" />
                              )}
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Diff Preview Area */}
              {diffSnap && bundle?.payload && (
                <div className="p-4 rounded-2xl bg-surface-2/60 border border-border space-y-3">
                  <div className="flex items-center justify-between">
                    <h4 className="text-xs font-bold text-fg">
                      槽位 #{diffSnap.slot_no}（{diffSnap.note || "未命名存档"}）vs 当前线上差异对比
                    </h4>
                    <button
                      type="button"
                      onClick={() => setDiffSlot(null)}
                      className="text-xs text-fg-muted hover:text-fg"
                    >
                      收起
                    </button>
                  </div>
                  <ExamDiffViewer
                    currentPayload={bundle.payload}
                    targetPayload={diffSnap.snapshot_payload}
                    targetLabel={`槽位 #${diffSnap.slot_no} 存档`}
                  />
                </div>
              )}
            </>
          )}
        </div>

        <div className="p-4 border-t border-border bg-surface-2 flex justify-end shrink-0">
          <Button variant="secondary" size="sm" onClick={onClose}>
            关闭
          </Button>
        </div>
      </div>

      {/* Save / Overwrite Slot Confirmation Modal */}
      <Modal
        open={saveTargetSlot !== null}
        onClose={() => {
          if (!savingSlot) setSaveTargetSlot(null);
        }}
        disableClose={savingSlot}
        title={
          existingSaveTargetSnap
            ? `确认覆盖槽位 #${saveTargetSlot}`
            : `保存当前线上版到槽位 #${saveTargetSlot}`
        }
        subtitle={exam.title}
        footer={
          <>
            <Button
              variant="secondary"
              size="sm"
              disabled={savingSlot}
              onClick={() => setSaveTargetSlot(null)}
            >
              取消
            </Button>
            <Button size="sm" loading={savingSlot} onClick={handleConfirmSaveSlot}>
              <Save className="w-3.5 h-3.5" />
              <span>{existingSaveTargetSnap ? "确认覆盖存档" : "确认存入槽位"}</span>
            </Button>
          </>
        }
      >
        <div className="space-y-3 text-xs">
          {existingSaveTargetSnap && (
            <div className="p-3 rounded-xl bg-warning-soft border border-warning/30 text-warning flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <div className="space-y-0.5">
                <p className="font-bold">该槽位当前已有存档，继续操作将永久覆盖旧存档</p>
                <p className="text-[11px] opacity-90">
                  原存档：{existingSaveTargetSnap.note || "无备注"}（
                  {new Date(existingSaveTargetSnap.created_at).toLocaleString()}）
                </p>
              </div>
            </div>
          )}

          <div>
            <label className="block text-xs font-bold text-fg mb-1.5">存档备注说明</label>
            <input
              type="text"
              value={saveNote}
              onChange={(e) => setSaveNote(e.target.value)}
              placeholder="例如：2026-11 校准终版（回滚基准）"
              className="w-full px-3 py-2 rounded-xl bg-surface-2 border border-border text-fg text-xs focus:outline-none focus:ring-2 focus:ring-primary/40"
            />
          </div>
        </div>
      </Modal>

      {/* Restore Confirmation Modal */}
      <Modal
        open={restoreTargetSlot !== null}
        onClose={() => {
          if (!restoring) setRestoreTargetSlot(null);
        }}
        disableClose={restoring}
        title={`确认回滚至槽位 #${restoreTargetSlot}`}
        subtitle={restoreSnap?.note || exam.title}
        footer={
          <>
            <Button
              variant="secondary"
              size="sm"
              disabled={restoring}
              onClick={() => setRestoreTargetSlot(null)}
            >
              取消
            </Button>
            <Button size="sm" loading={restoring} onClick={handleConfirmRestore}>
              <RotateCcw className="w-3.5 h-3.5" />
              <span>确认恢复并同步上线</span>
            </Button>
          </>
        }
      >
        <div className="space-y-3.5 text-xs">
          <div className="p-3 rounded-xl bg-warning-soft border border-warning/30 text-warning flex items-start gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <p className="font-bold">回滚操作将原子覆盖当前线上真题数据</p>
              <p className="text-[11px] opacity-90">
                将调用 `admin_save_exam_payload` 完整还原所有原有篇章与题目 UUID（不影响学员既有错题本与模考记录），并在恢复后自动触发 Cloudflare 静态镜像同步。
              </p>
            </div>
          </div>

          <div className="p-3 rounded-xl bg-surface-2 border border-border space-y-1.5">
            <div className="flex items-center gap-1.5 font-bold text-fg">
              <CheckCircle2 className="w-3.5 h-3.5 text-success" />
              <span>目标存档信息</span>
            </div>
            <p className="text-fg-muted">
              备注：{restoreSnap?.note || "无"} · 存档于{" "}
              {restoreSnap ? new Date(restoreSnap.created_at).toLocaleString() : "--"}
            </p>
          </div>

          <div>
            <label className="block text-xs font-bold text-fg mb-1.5">
              恢复前先备份当前线上版（可选，推荐）
            </label>
            <select
              value={restoreBackupSlot}
              onChange={(e) => setRestoreBackupSlot(e.target.value as "" | "1" | "2" | "3")}
              className="w-full px-3 py-2 rounded-xl bg-surface-2 border border-border text-fg text-xs focus:outline-none focus:ring-2 focus:ring-primary/40"
            >
              <option value="">不备份当前线上版，直接回滚</option>
              {SLOTS.filter((s) => s !== restoreTargetSlot).map((s) => {
                const existing = slotMap.get(s);
                return (
                  <option key={s} value={String(s)}>
                    先备份当前线上版到槽位 #{s}
                    {existing ? `（将覆盖：${existing.note || "已有存档"}）` : "（空槽位）"}
                  </option>
                );
              })}
            </select>
          </div>
        </div>
      </Modal>
    </div>
  );
}
