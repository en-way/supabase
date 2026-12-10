"use client";

import { useEffect, useRef, useState } from "react";
import {
  AlertCircle,
  Code2,
  Download,
  FileEdit,
  FileText,
  Info,
  Loader2,
  Save,
  Send,
  Sparkles,
  X,
} from "lucide-react";
import { supabase } from "@/lib/supabase";
import { useBodyScrollLock } from "@/hooks/useBodyScrollLock";
import type { ExamRecord } from "@/types/exam";
import type { UserRole } from "@/types/user";
import {
  getAdminErrorMessage,
  type AdminSaveExamRpcResult,
  type CanonicalExamPayload,
  type CanonicalPassagePayload,
  type EditExamFormData,
  type EditPassageFormItem,
  type ExamEditBundle,
  type ExamEditRequestRecord,
  type ExamSyncActionRpcResult,
  type ImportExamInput,
  type ImportPassageInput,
  type ImportQuestionInput,
} from "./types";

interface AdminExamEditModalProps {
  exam: ExamRecord | null;
  exiting?: boolean;
  currentRole: UserRole | null;
  currentUserId?: string;
  onClose: () => void;
  onSaved: () => void;
  onNotify: (type: "success" | "error", text: string) => void;
}

const DEFAULT_EDIT_FORM_DATA: EditExamFormData = {
  id: "",
  title: "",
  category_id: "ky1",
  year: 2024,
  exam_type: "real",
  duration_minutes: 75,
  total_score: 60,
  pass_score: 36,
  passages: [],
};

export function AdminExamEditModal({
  exam,
  exiting = false,
  currentRole,
  currentUserId,
  onClose,
  onSaved,
  onNotify,
}: AdminExamEditModalProps) {
  const [editTab, setEditTab] = useState<"form" | "json">("form");
  const [editLoading, setEditLoading] = useState(false);
  const [isSavingEdit, setIsSavingEdit] = useState(false);
  const [jsonSyntaxError, setJsonSyntaxError] = useState<string | null>(null);
  const [editFormData, setEditFormData] = useState<EditExamFormData>(DEFAULT_EDIT_FORM_DATA);
  const [editJsonText, setEditJsonText] = useState("");
  const [baseHash, setBaseHash] = useState<string>("");
  const [changeSummary, setChangeSummary] = useState<string>("");
  const [existingPendingReq, setExistingPendingReq] = useState<ExamEditRequestRecord | null>(null);
  const [canonicalPassages, setCanonicalPassages] = useState<CanonicalPassagePayload[]>([]);

  const mountedRef = useRef(true);
  const editLoadSeqRef = useRef(0);
  const onNotifyRef = useRef(onNotify);
  onNotifyRef.current = onNotify;

  useBodyScrollLock(Boolean(exam) && !exiting);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const [loadedBundleMeta, setLoadedBundleMeta] = useState<{
    is_published: boolean;
    approval_status: string;
  } | null>(null);
  const [modalError, setModalError] = useState<string | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);

  const isProposalMode = Boolean(
    exam &&
      currentRole !== "super_admin" &&
      (loadedBundleMeta
        ? loadedBundleMeta.approval_status === "approved" && loadedBundleMeta.is_published
        : exam.approval_status === "approved" && Boolean(exam.is_published))
  );

  const applyPayloadToEditors = (targetExamId: string, payload: CanonicalExamPayload) => {
    const passagesList = Array.isArray(payload.passages) ? payload.passages : [];
    setCanonicalPassages(passagesList);

    const formPassages: EditPassageFormItem[] = passagesList.map((p, idx) => ({
      id: p.id,
      title: p.title || "",
      section_type: p.section_type || "reading",
      content: p.content || "",
      sort_order: p.sort_order ?? idx + 1,
    }));

    setEditFormData({
      id: targetExamId,
      title: payload.title || "",
      category_id: payload.category_id || "ky1",
      year: Number(payload.year || 2024),
      exam_type: payload.exam_type || "real",
      duration_minutes: Number(payload.duration_minutes || 75),
      total_score: Number(payload.total_score || 60),
      pass_score: Number(payload.pass_score ?? 36),
      passages: formPassages,
    });

    const editorJson = {
      id: targetExamId,
      ...payload,
    };
    setEditJsonText(JSON.stringify(editorJson, null, 2));
  };

  useEffect(() => {
    if (!exam) return;
    const targetExam = exam;
    const seq = ++editLoadSeqRef.current;

    setEditLoading(true);
    setEditTab("form");
    setJsonSyntaxError(null);
    setModalError(null);
    setLoadFailed(false);
    setBaseHash("");
    setChangeSummary("");
    setExistingPendingReq(null);
    setLoadedBundleMeta(null);
    setCanonicalPassages([]);
    setEditJsonText("");
    setEditFormData({
      id: targetExam.id,
      title: "",
      category_id: targetExam.category_id || "ky1",
      year: targetExam.year || 2024,
      exam_type: targetExam.exam_type || "real",
      duration_minutes: targetExam.duration_minutes || 75,
      total_score: targetExam.total_score || 60,
      pass_score: targetExam.pass_score ?? 36,
      passages: [],
    });

    async function loadDetail() {
      try {
        const { data: bundleRaw, error: bundleErr } = await supabase.rpc(
          "admin_get_exam_edit_bundle",
          { p_exam_id: targetExam.id }
        );
        if (bundleErr || !bundleRaw) {
          throw bundleErr || new Error("获取试卷编辑数据包失败");
        }
        if (!mountedRef.current || seq !== editLoadSeqRef.current) return;

        const bundle = bundleRaw as ExamEditBundle;
        setLoadedBundleMeta({
          is_published: Boolean(bundle.is_published),
          approval_status: bundle.approval_status || "",
        });
        setBaseHash(bundle.payload_hash || "");
        applyPayloadToEditors(targetExam.id, bundle.payload);

        if (
          currentRole !== "super_admin" &&
          currentUserId &&
          bundle.approval_status === "approved" &&
          Boolean(bundle.is_published)
        ) {
          const { data: pendingRow } = await supabase
            .from("exam_edit_requests")
            .select("*")
            .eq("exam_id", targetExam.id)
            .eq("submitted_by", currentUserId)
            .eq("status", "pending")
            .maybeSingle();

          if (mountedRef.current && seq === editLoadSeqRef.current && pendingRow) {
            const req = pendingRow as ExamEditRequestRecord;
            setExistingPendingReq(req);
            setChangeSummary(req.change_summary || "");
          }
        }
      } catch (err: unknown) {
        if (mountedRef.current && seq === editLoadSeqRef.current) {
          const msg = `获取试卷材料失败: ${getAdminErrorMessage(err, "未知错误")}`;
          setLoadFailed(true);
          setModalError(msg);
          onNotifyRef.current("error", msg);
        }
      } finally {
        if (mountedRef.current && seq === editLoadSeqRef.current) {
          setEditLoading(false);
        }
      }
    }

    loadDetail();
  }, [exam, currentRole, currentUserId]);

  if (!exam) return null;

  const reportModalError = (msg: string) => {
    setModalError(msg);
    onNotify("error", msg);
  };

  const validateFormBasics = (): { durationNum: number; totalScoreNum: number; passScoreNum: number } | null => {
    const yearNum = Number(editFormData.year);
    const durationNum = Number(editFormData.duration_minutes);
    const totalScoreNum = Number(editFormData.total_score);
    const passScoreNum = Number(editFormData.pass_score);
    if (!editFormData.title.trim() || editFormData.title.trim().length > 300) {
      reportModalError("试卷标题长度须在 1 至 300 字符之间");
      return null;
    }
    if (!Number.isInteger(yearNum) || yearNum < 1900 || yearNum > 2100) {
      reportModalError("试卷年份必须为 1900 至 2100 的整数");
      return null;
    }
    if (!Number.isFinite(durationNum) || durationNum <= 0 || durationNum > 600) {
      reportModalError("考试时长必须在 1 至 600 分钟之间");
      return null;
    }
    if (!Number.isFinite(totalScoreNum) || totalScoreNum <= 0 || totalScoreNum > 999.99) {
      reportModalError("试卷满分必须在 0 至 999.99 分之间");
      return null;
    }
    if (!Number.isFinite(passScoreNum) || passScoreNum < 0 || passScoreNum > totalScoreNum) {
      reportModalError("及格线必须在 0 至总分之间");
      return null;
    }
    setModalError(null);
    return { durationNum, totalScoreNum, passScoreNum };
  };

  const buildCanonicalPayloadFromForm = (): CanonicalExamPayload | null => {
    const nums = validateFormBasics();
    if (!nums) return null;

    const mergedPassages: CanonicalPassagePayload[] = editFormData.passages.map((p, idx) => {
      const originP =
        canonicalPassages.find((cp) => p.id && cp.id === p.id) || canonicalPassages[idx];
      return {
        id: p.id,
        section_type: p.section_type || originP?.section_type || "reading",
        title: p.title.trim() || `Passage ${idx + 1}`,
        content: p.content,
        sort_order: p.sort_order ?? idx + 1,
        questions: originP?.questions || [],
      };
    });

    return {
      title: editFormData.title.trim(),
      category_id: editFormData.category_id,
      year: Number(editFormData.year || exam.year),
      exam_type: editFormData.exam_type || "real",
      duration_minutes: nums.durationNum,
      total_score: nums.totalScoreNum,
      pass_score: nums.passScoreNum,
      passages: mergedPassages,
    };
  };

  const parseCanonicalPayloadFromJson = (): CanonicalExamPayload => {
    if (new Blob([editJsonText]).size > 2 * 1024 * 1024) {
      throw new Error("JSON 文本超出 2MB 安全上限");
    }
    let parsedRaw: unknown;
    try {
      parsedRaw = JSON.parse(editJsonText);
    } catch (parseErr: unknown) {
      setJsonSyntaxError(`JSON 语法解析错误: ${getAdminErrorMessage(parseErr, "格式有误")}`);
      throw new Error("JSON 语法格式有误，请修正后再保存");
    }

    if (!parsedRaw || typeof parsedRaw !== "object" || Array.isArray(parsedRaw)) {
      throw new Error("JSON 顶层结构必须为对象");
    }

    const parsed = parsedRaw as ImportExamInput;
    const cleanTitle = typeof parsed.title === "string" ? parsed.title.trim() : "";
    const cleanCatId = typeof parsed.category_id === "string" ? parsed.category_id.trim() : "";
    if (!cleanTitle || !cleanCatId || !Array.isArray(parsed.passages)) {
      throw new Error("JSON 缺少必要结构字段 (title, category_id, passages)");
    }

    const normalizedPassages: CanonicalPassagePayload[] = parsed.passages.map(
      (p: ImportPassageInput, pIdx: number) => ({
        id: typeof p?.id === "string" && p.id.trim() ? p.id.trim() : undefined,
        section_type: p?.section_type || "reading",
        title: typeof p?.title === "string" && p.title.trim() ? p.title : `Passage ${pIdx + 1}`,
        content: typeof p?.content === "string" ? p.content : "",
        sort_order: typeof p?.sort_order === "number" ? p.sort_order : pIdx + 1,
        questions: Array.isArray(p?.questions)
          ? p.questions.map((q: ImportQuestionInput, qIdx: number) => {
              const stem = typeof q?.stem === "string" ? q.stem.trim() : "";
              const correct = typeof q?.correct_answer === "string" ? q.correct_answer.trim() : "";
              const pts = q?.points !== undefined && q?.points !== null ? Number(q.points) : 2.0;
              if (!stem) {
                throw new Error(`第 ${pIdx + 1} 篇第 ${qIdx + 1} 题缺少题干 stem`);
              }
              if (!correct) {
                throw new Error(`第 ${pIdx + 1} 篇第 ${qIdx + 1} 题缺少正确答案 correct_answer`);
              }
              if (!Array.isArray(q?.options) || q.options.length === 0 || q.options.length > 26) {
                throw new Error(`第 ${pIdx + 1} 篇第 ${qIdx + 1} 题 options 必须为 1 至 26 项的非空数组`);
              }
              const badOpt = q.options.some(
                (o) =>
                  !o ||
                  typeof o !== "object" ||
                  typeof (o as { key?: unknown }).key !== "string" ||
                  !(o as { key: string }).key.trim() ||
                  typeof (o as { text?: unknown }).text !== "string"
              );
              if (badOpt) {
                throw new Error(`第 ${pIdx + 1} 篇第 ${qIdx + 1} 题选项格式须为 { key, text } 字符串对象`);
              }
              if (!Number.isFinite(pts) || pts < 0) {
                throw new Error(`第 ${pIdx + 1} 篇第 ${qIdx + 1} 题分值 points 必须为非负数字`);
              }
              return {
                id: typeof q?.id === "string" && q.id.trim() ? q.id.trim() : undefined,
                q_type: q?.q_type || "reading_item",
                stem,
                options: q.options,
                correct_answer: correct,
                explanation:
                  typeof q?.explanation === "string" && q.explanation.trim()
                    ? q.explanation
                    : "暂无详细解析",
                points: pts,
                sort_order: typeof q?.sort_order === "number" ? q.sort_order : qIdx + 1,
              };
            })
          : [],
      })
    );

    const totalQuestionsCount = normalizedPassages.reduce((sum, p) => sum + p.questions.length, 0);
    if (totalQuestionsCount < 1) {
      throw new Error("单套试卷至少需包含 1 道有效题目");
    }

    const parsedYear = Number(parsed.year ?? exam.year);
    if (!Number.isInteger(parsedYear) || parsedYear < 1900 || parsedYear > 2100) {
      throw new Error("试卷年份 year 必须为 1900 至 2100 的整数");
    }

    const duration = Number(parsed.duration_minutes ?? 75);
    const totalScore = Number(parsed.total_score ?? 60);
    const passScore =
      parsed.pass_score !== undefined && parsed.pass_score !== null
        ? Number(parsed.pass_score)
        : 36;
    if (!Number.isFinite(duration) || duration <= 0 || duration > 600) {
      throw new Error("考试时长 duration_minutes 必须在 1 至 600 分钟之间");
    }
    if (!Number.isFinite(totalScore) || totalScore <= 0 || totalScore > 999.99) {
      throw new Error("试卷总分 total_score 必须在 0 至 999.99 之间");
    }
    if (!Number.isFinite(passScore) || passScore < 0 || passScore > totalScore) {
      throw new Error("及格线 pass_score 必须在 0 至总分之间");
    }

    return {
      title: cleanTitle,
      category_id: cleanCatId,
      year: parsedYear,
      exam_type: parsed.exam_type || "real",
      duration_minutes: duration,
      total_score: totalScore,
      pass_score: passScore,
      passages: normalizedPassages,
    };
  };

  const submitProposalPayload = async (payload: CanonicalExamPayload) => {
    const summaryText =
      changeSummary.trim() ||
      (editTab === "form" ? "修改试卷基础信息与篇章材料" : "通过 JSON 编辑器修订试题与材料");

    const { data: rpcRaw, error: rpcErr } = await supabase.rpc(
      "admin_submit_exam_edit_request",
      {
        p_exam_id: exam.id,
        p_proposed_payload: payload,
        p_base_hash: baseHash,
        p_change_summary: summaryText,
      }
    );
    if (rpcErr) throw rpcErr;

    const res = (rpcRaw as ExamSyncActionRpcResult | null) ?? null;
    onNotify(
      "success",
      res?.updated_existing
        ? "已更新您对该试卷的待审修改提案，请等待超级管理员审批！"
        : "已成功提交修改提案！经超级管理员审批通过后正式写入线上并同步。"
    );
    onClose();
    onSaved();
  };

  const handleSaveFormEdit = async () => {
    const fullPayload = buildCanonicalPayloadFromForm();
    if (!fullPayload) return;

    setIsSavingEdit(true);
    setModalError(null);
    try {
      if (isProposalMode) {
        await submitProposalPayload(fullPayload);
        return;
      }

      const { error: rpcErr } = await supabase.rpc("admin_save_exam_payload", {
        p_exam_id: exam.id,
        p_payload: fullPayload,
      });
      if (rpcErr) throw rpcErr;

      onNotify("success", "试卷与篇章材料已原子事务保存更新（保留原 UUID）！");
      onClose();
      onSaved();
    } catch (err: unknown) {
      reportModalError(`保存失败: ${getAdminErrorMessage(err, "未知错误")}`);
    } finally {
      setIsSavingEdit(false);
    }
  };

  const handleSaveJsonEdit = async () => {
    setIsSavingEdit(true);
    setJsonSyntaxError(null);
    setModalError(null);

    try {
      const normalizedPayload = parseCanonicalPayloadFromJson();

      if (isProposalMode) {
        await submitProposalPayload(normalizedPayload);
        return;
      }

      const { data: rpcRaw, error: rpcErr } = await supabase.rpc("admin_save_exam_payload", {
        p_exam_id: exam.id,
        p_payload: normalizedPayload,
      });
      if (rpcErr) throw rpcErr;

      const rpcRes = (rpcRaw as AdminSaveExamRpcResult) ?? null;
      const pCount = rpcRes?.passages_count ?? normalizedPayload.passages.length;
      const qCount =
        rpcRes?.questions_count ??
        normalizedPayload.passages.reduce((sum, p) => sum + p.questions.length, 0);
      onNotify(
        "success",
        `已事务原子保存 ${pCount} 篇材料与 ${qCount} 道试题（保留现有题目 UUID）！`
      );
      onClose();
      onSaved();
    } catch (err: unknown) {
      const msg = getAdminErrorMessage(err, "保存失败");
      setJsonSyntaxError(msg);
      reportModalError(msg);
    } finally {
      setIsSavingEdit(false);
    }
  };

  const handleSwitchTab = (targetTab: "form" | "json") => {
    if (targetTab === editTab) return;
    if (targetTab === "json") {
      const payloadFromForm = buildCanonicalPayloadFromForm();
      if (!payloadFromForm) return;
      setCanonicalPassages(payloadFromForm.passages);
      setEditJsonText(JSON.stringify({ id: exam.id, ...payloadFromForm }, null, 2));
      setJsonSyntaxError(null);
      setModalError(null);
      setEditTab("json");
    } else {
      try {
        const parsed = parseCanonicalPayloadFromJson();
        applyPayloadToEditors(exam.id, parsed);
        setJsonSyntaxError(null);
        setModalError(null);
        setEditTab("form");
      } catch (err: unknown) {
        const msg = `JSON 存在语法或字段错误，修正后方可切回表单：${getAdminErrorMessage(err, "格式错误")}`;
        setJsonSyntaxError(msg);
        setModalError(msg);
      }
    }
  };

  const handleFormatJson = () => {
    try {
      const parsed: unknown = JSON.parse(editJsonText);
      setEditJsonText(JSON.stringify(parsed, null, 2));
      setJsonSyntaxError(null);
    } catch (err: unknown) {
      setJsonSyntaxError(`无法格式化，JSON 语法有误: ${getAdminErrorMessage(err, "格式错误")}`);
    }
  };

  const handleDownloadCurrentJson = () => {
    try {
      const blob = new Blob([editJsonText], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      const safeTitle = (exam.title || "exam").replace(/[^a-zA-Z0-9_\u4e00-\u9fa5-]/g, "_");
      a.download = `${safeTitle}.json`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err: unknown) {
      onNotify("error", `下载失败: ${getAdminErrorMessage(err, "未知错误")}`);
    }
  };

  return (
    <div
      data-exiting={exiting ? "true" : undefined}
      className={`fixed inset-0 z-modal flex items-center justify-center p-3 sm:p-4 overflow-y-auto ${
        exiting ? "pointer-events-none" : ""
      }`}
      role="dialog"
      aria-modal="true"
      aria-label="编辑试卷材料与完整数据"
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
          <div className="flex items-center space-x-3 min-w-0">
            <div className="p-2.5 bg-primary-soft text-primary rounded-2xl border border-primary/25 shrink-0">
              <FileEdit className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center flex-wrap gap-2">
                <h3 className="font-bold text-fg text-base">
                  {isProposalMode ? "修订已发布真题（提交审批流）" : "编辑试卷材料与完整数据"}
                </h3>
                <span
                  className={`px-2 py-0.5 rounded-md text-[10px] font-bold ${
                    isProposalMode
                      ? "bg-warning-soft text-warning"
                      : "bg-success-soft text-success"
                  }`}
                >
                  {isProposalMode ? "普通管理员 · 需超管审批" : currentRole === "super_admin" ? "超管直改即时生效" : "未发布草稿编辑"}
                </span>
              </div>
              <p className="text-xs text-fg-muted mt-0.5 truncate max-w-md">
                {exam.title || "正在加载试卷信息..."}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl text-fg-subtle hover:text-fg hover:bg-surface transition-colors shrink-0"
            title="关闭窗口"
            aria-label="关闭编辑窗口"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Proposal Mode Banner & Change Summary */}
        {isProposalMode && !editLoading && (
          <div className="px-5 py-3 bg-warning-soft border-b border-warning/30 space-y-2.5 shrink-0">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-fg">
              <div className="flex items-start gap-2">
                <Info className="w-4 h-4 text-warning shrink-0 mt-0.5" />
                <div className="space-y-0.5">
                  <p className="font-bold">
                    该试卷已审核上架，您的修改将提交至独立提案队列，经超级管理员 Diff 核验批准后才会写入主表并同步上线。
                  </p>
                  {existingPendingReq && (
                    <p className="text-[11px] text-warning font-semibold">
                      提示：您已有一条待审提案（提交于 {new Date(existingPendingReq.created_at).toLocaleString()}），再次提交将自动覆盖更新该待审提案。
                    </p>
                  )}
                </div>
              </div>
              {existingPendingReq && (
                <button
                  type="button"
                  onClick={() => {
                    applyPayloadToEditors(exam.id, existingPendingReq.proposed_payload);
                    // Preserve original proposal base_hash so concurrent live changes are never masked
                    setBaseHash(existingPendingReq.base_hash || "");
                    setChangeSummary(existingPendingReq.change_summary || "");
                    onNotify("success", "已载入您上次提交的待审提案内容（保留原基线指纹）");
                  }}
                  className="px-2.5 py-1 rounded-lg bg-surface border border-warning/40 text-warning text-[11px] font-bold hover:bg-surface-2 transition-colors shrink-0"
                >
                  载入我的待审草稿
                </button>
              )}
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center gap-2">
              <label className="text-xs font-bold text-fg shrink-0">修改说明：</label>
              <input
                type="text"
                value={changeSummary}
                onChange={(e) => setChangeSummary(e.target.value)}
                placeholder="请简要描述本次勘误或调整内容（例如：修正 2018 Q32 选项文本与解析）"
                className="flex-1 px-3 py-1.5 bg-surface border border-border text-fg placeholder:text-fg-subtle rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-primary/40"
              />
            </div>
          </div>
        )}

        {/* Inline Modal Error Banner */}
        {modalError && (
          <div
            role="alert"
            className="px-5 py-2.5 bg-danger-soft border-b border-danger/30 text-danger text-xs font-medium flex items-center justify-between gap-2 shrink-0"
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

        {/* Sub-Header Tabs */}
        <div className="flex items-center justify-between px-5 pt-3 pb-2 border-b border-border shrink-0 bg-surface">
          <div className="flex items-center space-x-2">
            <button
              type="button"
              disabled={editLoading || loadFailed}
              onClick={() => handleSwitchTab("form")}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-[background-color,color] flex items-center space-x-1.5 disabled:opacity-50 ${
                editTab === "form"
                  ? "bg-primary text-primary-fg shadow-sm"
                  : "text-fg-muted hover:text-fg hover:bg-surface-2"
              }`}
            >
              <FileText className="w-3.5 h-3.5" />
              <span>基础信息与篇章材料</span>
            </button>

            <button
              type="button"
              disabled={editLoading || loadFailed}
              onClick={() => handleSwitchTab("json")}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-[background-color,color] flex items-center space-x-1.5 disabled:opacity-50 ${
                editTab === "json"
                  ? "bg-primary text-primary-fg shadow-sm"
                  : "text-fg-muted hover:text-fg hover:bg-surface-2"
              }`}
            >
              <Code2 className="w-3.5 h-3.5" />
              <span>完整 JSON / 试题与文件修改</span>
            </button>
          </div>

          {editTab === "json" && (
            <div className="flex items-center space-x-2">
              <button
                type="button"
                onClick={handleFormatJson}
                className="px-2.5 py-1 text-xs font-semibold text-fg-muted hover:bg-surface-2 rounded-lg transition-colors flex items-center space-x-1"
                title="格式化 JSON 缩进"
              >
                <Sparkles className="w-3.5 h-3.5 text-warning" />
                <span>格式化</span>
              </button>
              <button
                type="button"
                onClick={handleDownloadCurrentJson}
                className="px-2.5 py-1 text-xs font-semibold text-primary hover:bg-primary-soft rounded-lg transition-colors flex items-center space-x-1"
                title="下载当前试卷完整 JSON 文件到本地"
              >
                <Download className="w-3.5 h-3.5" />
                <span>下载文件</span>
              </button>
            </div>
          )}
        </div>

        {/* Modal Body */}
        <div className="p-5 flex-1 overflow-y-auto overscroll-contain space-y-4">
          {editLoading ? (
            <div className="flex flex-col items-center justify-center py-20 space-y-3">
              <Loader2 className="w-7 h-7 text-primary animate-spin" />
              <p className="text-xs text-fg-subtle">正在同步加载试卷全部篇章与试题数据...</p>
            </div>
          ) : editTab === "form" ? (
            <div className="space-y-5">
              {/* Basic Metadata Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3.5 bg-surface-2 p-4 rounded-2xl border border-border">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-bold text-fg mb-1">试卷标题</label>
                  <input
                    type="text"
                    value={editFormData.title}
                    onChange={(e) => setEditFormData({ ...editFormData, title: e.target.value })}
                    className="w-full px-3 py-2 bg-surface border border-border text-fg rounded-xl text-xs font-medium focus:outline-none focus:ring-2 focus:ring-primary/40"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-fg mb-1">科目分类</label>
                  <select
                    value={editFormData.category_id}
                    onChange={(e) =>
                      setEditFormData({ ...editFormData, category_id: e.target.value })
                    }
                    className="w-full px-3 py-2 bg-surface border border-border text-fg rounded-xl text-xs font-medium focus:outline-none focus:ring-2 focus:ring-primary/40"
                  >
                    <option value="ky1">考研英语一 (KY-1)</option>
                    <option value="ky2">考研英语二 (KY-2)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-fg mb-1">考试年份</label>
                  <input
                    type="number"
                    value={editFormData.year}
                    onChange={(e) =>
                      setEditFormData({ ...editFormData, year: Number(e.target.value) })
                    }
                    className="w-full px-3 py-2 bg-surface border border-border text-fg rounded-xl text-xs font-medium focus:outline-none focus:ring-2 focus:ring-primary/40"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-fg mb-1">
                    考试时长 (分钟)
                  </label>
                  <input
                    type="number"
                    value={editFormData.duration_minutes}
                    onChange={(e) =>
                      setEditFormData({
                        ...editFormData,
                        duration_minutes: Number(e.target.value),
                      })
                    }
                    className="w-full px-3 py-2 bg-surface border border-border text-fg rounded-xl text-xs font-medium focus:outline-none focus:ring-2 focus:ring-primary/40"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-fg mb-1">
                    满分 / 及格分 (分)
                  </label>
                  <div className="flex items-center space-x-1.5">
                    <input
                      type="number"
                      value={editFormData.total_score}
                      onChange={(e) =>
                        setEditFormData({
                          ...editFormData,
                          total_score: Number(e.target.value),
                        })
                      }
                      placeholder="满分"
                      className="w-1/2 px-3 py-2 bg-surface border border-border text-fg rounded-xl text-xs font-medium focus:outline-none focus:ring-2 focus:ring-primary/40"
                    />
                    <span className="text-fg-subtle text-xs">/</span>
                    <input
                      type="number"
                      value={editFormData.pass_score}
                      onChange={(e) =>
                        setEditFormData({
                          ...editFormData,
                          pass_score: Number(e.target.value),
                        })
                      }
                      placeholder="及格"
                      className="w-1/2 px-3 py-2 bg-surface border border-border text-fg rounded-xl text-xs font-medium focus:outline-none focus:ring-2 focus:ring-primary/40"
                    />
                  </div>
                </div>
              </div>

              {/* Passages List */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-bold text-fg">
                    篇章材料列表 ({editFormData.passages.length} 篇)
                  </h4>
                  <span className="text-[11px] text-fg-subtle">
                    {isProposalMode
                      ? "修改将保留全部现有题目与 UUID，提审后由超管核验生效"
                      : "管理员可在此直接校对与修改阅读材料原文"}
                  </span>
                </div>

                {editFormData.passages.map((p, pIdx) => (
                  <div
                    key={p.id || pIdx}
                    className="p-4 bg-surface rounded-2xl border border-border space-y-2.5 shadow-sm"
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center space-x-2">
                        <span className="px-2 py-0.5 rounded-md font-mono font-bold text-[10px] bg-surface-2 text-fg">
                          Passage #{pIdx + 1}
                        </span>
                        <span className="text-[10px] uppercase font-semibold text-fg-subtle">
                          {p.section_type}
                        </span>
                      </div>
                      <span className="text-[10px] text-fg-subtle">
                        {p.content?.length || 0} 字符
                      </span>
                    </div>

                    <div>
                      <label className="block text-[11px] font-semibold text-fg-muted mb-1">
                        材料标题 / 描述
                      </label>
                      <input
                        type="text"
                        value={p.title}
                        onChange={(e) => {
                          const updated = editFormData.passages.map((item, idx) =>
                            idx === pIdx ? { ...item, title: e.target.value } : item
                          );
                          setEditFormData({ ...editFormData, passages: updated });
                        }}
                        className="w-full px-3 py-1.5 bg-surface border border-border text-fg rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-primary/40"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-semibold text-fg-muted mb-1">
                        篇章材料正文 (支持改错与微调)
                      </label>
                      <textarea
                        rows={5}
                        value={p.content}
                        onChange={(e) => {
                          const updated = editFormData.passages.map((item, idx) =>
                            idx === pIdx ? { ...item, content: e.target.value } : item
                          );
                          setEditFormData({ ...editFormData, passages: updated });
                        }}
                        className="w-full px-3 py-2 bg-surface-2 border border-border text-fg rounded-xl text-xs font-mono leading-relaxed focus:outline-none focus:ring-2 focus:ring-primary/40"
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="p-3 bg-info-soft border border-info/25 rounded-2xl text-xs text-fg flex items-start space-x-2">
                <Info className="w-4 h-4 shrink-0 mt-0.5 text-info" />
                <p className="leading-relaxed">
                  <strong>试卷完整 JSON 代码编辑器</strong>：可在此对试卷元数据、篇章及所有试题、选项、答案、解析进行修改。
                  {isProposalMode
                    ? " 请勿擅自改动既有 id (UUID)，提交后将生成结构化 Diff 供超管审批。"
                    : " 保存时将按 UUID 事务原子更新数据库。"}
                </p>
              </div>

              {jsonSyntaxError && (
                <div className="p-3 bg-danger-soft border border-danger/30 rounded-2xl text-xs text-danger flex items-center space-x-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{jsonSyntaxError}</span>
                </div>
              )}

              <div className="relative rounded-2xl overflow-hidden border border-border shadow-inner">
                <textarea
                  rows={20}
                  value={editJsonText}
                  onChange={(e) => {
                    setEditJsonText(e.target.value);
                    if (jsonSyntaxError) setJsonSyntaxError(null);
                  }}
                  className="w-full p-4 bg-surface-2 text-fg font-mono text-xs leading-relaxed focus:outline-none focus:ring-2 focus:ring-primary/40 resize-y"
                  placeholder={'{\n  "title": ...\n}'}
                />
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="p-4 sm:p-5 border-t border-border flex items-center justify-between shrink-0 bg-surface-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-semibold text-fg-muted hover:bg-surface rounded-xl transition-colors"
          >
            取消
          </button>

          <div className="flex items-center space-x-2">
            {editTab === "form" ? (
              <button
                type="button"
                onClick={handleSaveFormEdit}
                disabled={isSavingEdit || editLoading || loadFailed || !editFormData.title.trim()}
                className="px-5 py-2.5 text-xs font-bold bg-primary hover:opacity-95 text-primary-fg rounded-xl shadow-sm flex items-center space-x-1.5 transition-colors disabled:opacity-50"
              >
                {isSavingEdit ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : isProposalMode ? (
                  <Send className="w-4 h-4" />
                ) : (
                  <Save className="w-4 h-4" />
                )}
                <span>
                  {isProposalMode
                    ? "提交修改审批（超管批准后生效）"
                    : "保存基础与篇章材料修改"}
                </span>
              </button>
            ) : (
              <button
                type="button"
                onClick={handleSaveJsonEdit}
                disabled={isSavingEdit || editLoading || loadFailed || !editJsonText.trim()}
                className="px-5 py-2.5 text-xs font-bold bg-primary hover:opacity-95 text-primary-fg rounded-xl shadow-sm flex items-center space-x-1.5 transition-colors disabled:opacity-50"
              >
                {isSavingEdit ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : isProposalMode ? (
                  <Send className="w-4 h-4" />
                ) : (
                  <Save className="w-4 h-4" />
                )}
                <span>
                  {isProposalMode
                    ? "提交修改审批（超管批准后生效）"
                    : "保存并同步更新试题与材料"}
                </span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
