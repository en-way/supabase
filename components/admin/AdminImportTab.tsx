import { useState } from "react";
import { Download, Upload } from "lucide-react";
import { supabase } from "@/lib/supabase";
import type { RawQuestionOptions } from "@/types/exam";
import type { UserRole } from "@/types/user";
import {
  getAdminErrorMessage,
  type ImportExamInput,
  type ImportPassageInput,
  type ImportQuestionInput,
} from "./types";

interface ImportQuestionRow {
  exam_id: string;
  passage_id: string;
  category_id: string;
  q_type: string;
  stem: string;
  options: RawQuestionOptions;
  correct_answer: string;
  explanation: string;
  points: number;
  sort_order: number;
}

interface AdminImportTabProps {
  currentRole: UserRole | null;
  currentUserId?: string;
  onImported: () => void;
  onNotify: (type: "success" | "error", text: string) => void;
}

export function AdminImportTab({
  currentRole,
  currentUserId,
  onImported,
  onNotify,
}: AdminImportTabProps) {
  const [jsonText, setJsonText] = useState("");
  const [importStatus, setImportStatus] = useState<string>("");
  const [isImporting, setIsImporting] = useState(false);
  const isSuperAdmin = currentRole === "super_admin";

  const handleDownloadTemplate = () => {
    const template = {
      title: "2025年全国硕士研究生招生考试英语（一）真题精解(示例)",
      category_id: "ky1",
      year: 2025,
      exam_type: "mock",
      duration_minutes: 75,
      total_score: 60,
      pass_score: 36,
      passages: [
        {
          section_type: "reading",
          title: "Section C: Reading Comprehension",
          content: "Technological innovations in sustainable agriculture are transforming...",
          questions: [
            {
              q_type: "reading_item",
              stem: "What is the primary benefit of modern vertical farming?",
              options: [
                { key: "A", text: "Requires zero energy" },
                { key: "B", text: "Significantly conserves water and land" },
                { key: "C", text: "Completely eliminates the need for seeds" },
                { key: "D", text: "Guarantees lower electricity prices" },
              ],
              correct_answer: "B",
              explanation: "【考点点拨】细节事实题。根据第二段可知闭环水培极大节约了土地与水资源。",
              points: 2.0,
            },
          ],
        },
      ],
    };

    const blob = new Blob([JSON.stringify(template, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "enway_exam_import_template.json";
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleBatchImport = async () => {
    if (isImporting) return;
    setIsImporting(true);
    setImportStatus("正在解析并校验 JSON...");
    try {
      if (new Blob([jsonText]).size > 2 * 1024 * 1024) {
        throw new Error("导入的 JSON 文本超出 2MB 安全上限");
      }
      const parsedRaw: unknown = JSON.parse(jsonText);
      if (!parsedRaw || typeof parsedRaw !== "object" || Array.isArray(parsedRaw)) {
        throw new Error("JSON 格式不符合规范，缺少必要字段 (title, category_id, passages)");
      }
      const data = parsedRaw as ImportExamInput;
      if (
        typeof data.title !== "string" ||
        !data.title.trim() ||
        typeof data.category_id !== "string" ||
        !data.category_id.trim() ||
        !Array.isArray(data.passages)
      ) {
        throw new Error("JSON 格式不符合规范，缺少必要字符串字段 (title, category_id) 或 passages 数组");
      }

      const categoryId = data.category_id.trim();
      const passagesInput = data.passages;
      if (passagesInput.length < 1 || passagesInput.length > 50) {
        throw new Error("单套试卷篇章数量必须在 1 至 50 篇之间");
      }

      let totalQuestionsCount = 0;
      const normalizedPassages = passagesInput.map((p, i) => {
        if (!p || typeof p !== "object") {
          throw new Error(`第 ${i + 1} 个篇章格式无效`);
        }
        if (p.section_type !== undefined && p.section_type !== null && typeof p.section_type !== "string") {
          throw new Error(`第 ${i + 1} 个篇章的 section_type 必须为字符串`);
        }
        if (p.section_type && !["reading", "cloze", "single"].includes(p.section_type)) {
          throw new Error(`第 ${i + 1} 个篇章的 section_type 无效: ${p.section_type}`);
        }
        if (p.title !== undefined && p.title !== null && typeof p.title !== "string") {
          throw new Error(`第 ${i + 1} 个篇章的 title 必须为字符串`);
        }
        if (p.content !== undefined && p.content !== null && typeof p.content !== "string") {
          throw new Error(`第 ${i + 1} 个篇章的 content 必须为字符串`);
        }
        const qs = Array.isArray(p.questions) ? p.questions : [];
        totalQuestionsCount += qs.length;
        if (totalQuestionsCount > 500) {
          throw new Error("单套试卷题目总数不得超过 500 题");
        }
        return {
          section_type: p.section_type || "reading",
          title: (typeof p.title === "string" && p.title.trim()) || `Passage ${i + 1}`,
          content: typeof p.content === "string" ? p.content : "",
          sort_order: i + 1,
          questions: qs.map((q, qIdx) => {
            if (
              !q ||
              typeof q !== "object" ||
              typeof q.stem !== "string" ||
              !q.stem.trim() ||
              typeof q.correct_answer !== "string" ||
              !q.correct_answer.trim()
            ) {
              throw new Error(`第 ${i + 1} 篇第 ${qIdx + 1} 题缺少有效字符串题干或正确答案`);
            }
            if (!Array.isArray(q.options) || q.options.length === 0 || q.options.length > 26) {
              throw new Error(`第 ${i + 1} 篇第 ${qIdx + 1} 题 options 必须为 1 至 26 项的非空数组`);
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
              throw new Error(`第 ${i + 1} 篇第 ${qIdx + 1} 题选项格式须为 { key, text } 字符串对象`);
            }
            if (q.explanation !== undefined && q.explanation !== null && typeof q.explanation !== "string") {
              throw new Error(`第 ${i + 1} 篇第 ${qIdx + 1} 题 explanation 必须为字符串`);
            }
            const pts =
              q.points !== undefined && q.points !== null ? Number(q.points) : 2.0;
            if (!Number.isFinite(pts) || pts <= 0 || pts > 100) {
              throw new Error(
                `第 ${i + 1} 篇第 ${qIdx + 1} 题分值 points 必须为 0 至 100 之间的有效正数`
              );
            }
            return {
              q_type: typeof q.q_type === "string" && q.q_type.trim() ? q.q_type.trim() : "reading_item",
              stem: q.stem.trim(),
              options: q.options,
              correct_answer: q.correct_answer.trim(),
              explanation: typeof q.explanation === "string" && q.explanation.trim() ? q.explanation : "暂无详细解析",
              points: pts,
              sort_order: qIdx + 1,
            };
          }),
        };
      });

      if (totalQuestionsCount < 1) {
        throw new Error("整卷导入至少需包含 1 道有效试题");
      }

      const yearNum = Number(data.year ?? new Date().getFullYear());
      const durationNum = Number(data.duration_minutes ?? 75);
      const totalScoreNum = Number(data.total_score ?? 60);
      const passScoreNum = Number(data.pass_score ?? 36);
      if (!Number.isInteger(yearNum) || yearNum < 1900 || yearNum > 2100) {
        throw new Error("试卷年份 year 必须为 1900 至 2100 的整数");
      }
      if (!Number.isFinite(durationNum) || durationNum <= 0 || durationNum > 600) {
        throw new Error("考试时长 duration_minutes 必须在 1 至 600 分钟之间");
      }
      if (!Number.isFinite(totalScoreNum) || totalScoreNum <= 0 || totalScoreNum > 999.99) {
        throw new Error("试卷总分 total_score 必须在 0 至 999.99 之间");
      }
      if (!Number.isFinite(passScoreNum) || passScoreNum < 0 || passScoreNum > totalScoreNum) {
        throw new Error("及格线 pass_score 必须在 0 至总分之间");
      }

      setImportStatus("正在通过原子事务写入试卷、篇章与题目...");
      const { data: rpcRaw, error: rpcErr } = await supabase.rpc("admin_import_exam_payload", {
        p_payload: {
          title: data.title.trim(),
          category_id: categoryId,
          year: yearNum,
          exam_type: typeof data.exam_type === "string" && data.exam_type ? data.exam_type : "real",
          duration_minutes: durationNum,
          total_score: totalScoreNum,
          pass_score: passScoreNum,
          passages: normalizedPassages,
        },
      });

      if (rpcErr) throw rpcErr;

      const isPublished = Boolean(
        rpcRaw && typeof rpcRaw === "object" && "is_published" in rpcRaw
          ? (rpcRaw as { is_published?: unknown }).is_published
          : currentRole === "super_admin"
      );

      if (isPublished) {
        setImportStatus("✅ 试卷与题目已通过原子事务导入并直接发布！");
        onNotify("success", "试卷原子导入并自动发布成功！");
      } else {
        setImportStatus("⏳ 试卷与题目已通过原子事务上传！已标记为待审核，待超级管理员批准后发布上架。");
        onNotify("success", "试卷上传成功，请等待超级管理员审批！");
      }

      setJsonText("");
      onImported();
    } catch (err: unknown) {
      setImportStatus(`❌ 导入失败: ${getAdminErrorMessage(err, "未知错误")}`);
    } finally {
      setIsImporting(false);
    }
  };

  return (
    <div className="bg-surface rounded-3xl border border-border p-6 sm:p-8 space-y-6 shadow-sm">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-border">
        <div>
          <h3 className="text-base font-bold text-fg">标准 JSON 结构化整卷导入</h3>
          <p className="text-xs text-fg-muted mt-0.5">
            一次性批量导入长篇阅读材料、完形填空、单选题干、选项与详细解析
          </p>
        </div>
        <button
          onClick={handleDownloadTemplate}
          className="px-3.5 py-2 rounded-xl border border-border text-fg hover:bg-surface-2 text-xs font-semibold flex items-center space-x-1.5 transition-colors"
        >
          <Download className="w-3.5 h-3.5 text-fg-muted" />
          <span>下载标准 JSON 示例模版</span>
        </button>
      </div>

      <div>
        <label className="block text-xs font-semibold text-fg mb-2">
          在此粘贴整套试卷 JSON 内容:
        </label>
        <textarea
          rows={14}
          value={jsonText}
          onChange={(e) => setJsonText(e.target.value)}
          placeholder="请粘贴符合规范的标准 JSON 内容..."
          className="w-full font-mono text-xs p-4 bg-surface-2 border border-border text-fg placeholder:text-slate-400 rounded-2xl focus:outline-none focus:ring-2 focus:ring-indigo-500"
        />
      </div>

      {importStatus && (
        <div className="p-3 bg-surface-2 text-fg border border-transparent rounded-xl text-xs font-mono font-medium">
          {importStatus}
        </div>
      )}

      <div className="flex justify-between items-center">
        <span className="text-xs text-fg-subtle">
          {isSuperAdmin ? "超级管理员导入将直接上架" : "普通管理员导入将自动提交超管审批"}
        </span>
        <button
          onClick={handleBatchImport}
          disabled={!jsonText.trim() || isImporting}
          className="px-6 py-2.5 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-40 text-white text-xs font-bold rounded-xl shadow-md shadow-indigo-200 flex items-center space-x-2 transition-[background-color,opacity]"
        >
          <Upload className="w-4 h-4" />
          <span>{isImporting ? "正在导入..." : "开始整卷导入"}</span>
        </button>
      </div>
    </div>
  );
}
