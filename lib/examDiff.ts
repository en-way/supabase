import { normalizeOptions } from "@/lib/storage/local";
import type {
  CanonicalExamPayload,
  CanonicalPassagePayload,
  CanonicalQuestionPayload,
} from "@/components/admin/types";

export interface MetaFieldDiff {
  field: string;
  label: string;
  before: string;
  after: string;
}

export interface ParagraphDiffChunk {
  index: number;
  kind: "added" | "removed" | "modified";
  before?: string;
  after?: string;
}

export interface PassageDiffItem {
  key: string;
  passageOrder: number;
  title: string;
  kind: "added" | "removed" | "modified";
  titleChanged?: { before: string; after: string };
  sectionTypeChanged?: { before: string; after: string };
  sortOrderChanged?: { before: number; after: number };
  contentChanged: boolean;
  paragraphDiffs: ParagraphDiffChunk[];
}

export interface QuestionFieldDiff {
  field:
    | "passage"
    | "sort_order"
    | "q_type"
    | "stem"
    | "options"
    | "correct_answer"
    | "explanation"
    | "points";
  label: string;
  before: string;
  after: string;
}

export interface QuestionDiffItem {
  key: string;
  displayNo: number;
  passageTitle: string;
  kind: "added" | "removed" | "modified";
  stemPreview: string;
  fields: QuestionFieldDiff[];
}

export interface ExamPayloadDiff {
  metaChanges: MetaFieldDiff[];
  passageChanges: PassageDiffItem[];
  questionChanges: QuestionDiffItem[];
  currentPassageCount: number;
  targetPassageCount: number;
  currentQuestionCount: number;
  targetQuestionCount: number;
  deletedQuestionCount: number;
  addedQuestionCount: number;
  modifiedQuestionCount: number;
  hasAnyChanges: boolean;
}

function toSafeText(val: unknown): string {
  if (typeof val === "string") return val;
  if (val === null || val === undefined) return "";
  try {
    return JSON.stringify(val);
  } catch {
    return String(val);
  }
}

function formatOptionsForDiff(raw: CanonicalQuestionPayload["options"]): string {
  const normalized = normalizeOptions(raw);
  if (normalized.length === 0) return "（无选项）";
  const formatted = normalized.map((o) => `${o.key}. ${toSafeText(o.text)}`).join("\n");
  // Expose malformed / extra raw option payloads so they cannot slip past visual diff inspection
  if (Array.isArray(raw)) {
    const hasNonStandard = raw.some(
      (item) =>
        !item ||
        typeof item !== "object" ||
        typeof (item as { key?: unknown }).key !== "string" ||
        typeof (item as { text?: unknown }).text !== "string" ||
        Object.keys(item as object).some((k) => k !== "key" && k !== "text")
    );
    if (hasNonStandard) {
      return `${formatted}\n[原始异常结构: ${toSafeText(raw).slice(0, 400)}]`;
    }
  }
  return formatted;
}

function splitParagraphs(content: unknown): string[] {
  return toSafeText(content)
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean);
}

function diffParagraphs(beforeContent: unknown, afterContent: unknown): ParagraphDiffChunk[] {
  const safeBefore = toSafeText(beforeContent);
  const safeAfter = toSafeText(afterContent);
  const a = splitParagraphs(safeBefore);
  const b = splitParagraphs(safeAfter);
  const maxLen = Math.max(a.length, b.length);
  const chunks: ParagraphDiffChunk[] = [];

  for (let i = 0; i < maxLen; i++) {
    const pA = a[i];
    const pB = b[i];
    if (pA === undefined && pB !== undefined) {
      chunks.push({ index: i + 1, kind: "added", after: pB });
    } else if (pA !== undefined && pB === undefined) {
      chunks.push({ index: i + 1, kind: "removed", before: pA });
    } else if (pA !== pB) {
      chunks.push({ index: i + 1, kind: "modified", before: pA, after: pB });
    }
  }
  if (chunks.length === 0 && safeBefore !== safeAfter) {
    chunks.push({
      index: 1,
      kind: "modified",
      before: safeBefore,
      after: safeAfter,
    });
  }
  return chunks;
}

function safePassages(payload?: CanonicalExamPayload | null): CanonicalPassagePayload[] {
  return Array.isArray(payload?.passages) ? payload.passages : [];
}

function safeQuestions(passage?: CanonicalPassagePayload | null): CanonicalQuestionPayload[] {
  return Array.isArray(passage?.questions) ? passage.questions : [];
}

interface FlatQuestionEntry {
  key: string;
  displayNo: number;
  passageKey: string;
  passageTitle: string;
  effectiveSortOrder: number;
  question: CanonicalQuestionPayload;
}

function flattenQuestions(payload: CanonicalExamPayload): FlatQuestionEntry[] {
  const result: FlatQuestionEntry[] = [];
  let displayNo = 0;
  safePassages(payload).forEach((p, pIdx) => {
    const pTitle = p.title || `Passage ${pIdx + 1}`;
    const pKey = p.id?.trim() ? `id:${p.id.trim()}` : `idx:${pIdx}`;
    safeQuestions(p).forEach((q, qIdx) => {
      displayNo += 1;
      const effectiveSortOrder = Number(q.sort_order ?? qIdx + 1);
      const key = q.id?.trim() ? `id:${q.id.trim()}` : `pos:${pIdx}:${effectiveSortOrder}:${qIdx}`;
      result.push({
        key,
        displayNo,
        passageKey: pKey,
        passageTitle: pTitle,
        effectiveSortOrder,
        question: q,
      });
    });
  });
  return result;
}

export function computeExamPayloadDiff(
  current: CanonicalExamPayload,
  target: CanonicalExamPayload
): ExamPayloadDiff {
  const metaFields: Array<{
    field: keyof Omit<CanonicalExamPayload, "passages">;
    label: string;
  }> = [
    { field: "title", label: "试卷标题" },
    { field: "category_id", label: "科目分类" },
    { field: "year", label: "年份" },
    { field: "exam_type", label: "试卷类型" },
    { field: "duration_minutes", label: "考试时长 (分钟)" },
    { field: "total_score", label: "满分" },
    { field: "pass_score", label: "及格线" },
  ];

  const metaChanges: MetaFieldDiff[] = [];
  for (const mf of metaFields) {
    const bVal = current?.[mf.field];
    const aVal = target?.[mf.field];
    const isNumeric = mf.field === "year" || mf.field === "duration_minutes" || mf.field === "total_score" || mf.field === "pass_score";
    const equal = isNumeric
      ? Number(bVal ?? 0) === Number(aVal ?? 0)
      : String(bVal ?? "") === String(aVal ?? "");
    if (!equal) {
      metaChanges.push({
        field: mf.field,
        label: mf.label,
        before: String(bVal ?? ""),
        after: String(aVal ?? ""),
      });
    }
  }

  const curPassages = safePassages(current);
  const tgtPassages = safePassages(target);

  const passageKey = (p: CanonicalPassagePayload, idx: number) =>
    p.id?.trim() ? `id:${p.id.trim()}` : `idx:${idx}`;

  const curPMap = new Map<string, { p: CanonicalPassagePayload; idx: number }>();
  curPassages.forEach((p, idx) => curPMap.set(passageKey(p, idx), { p, idx }));

  const tgtPMap = new Map<string, { p: CanonicalPassagePayload; idx: number }>();
  tgtPassages.forEach((p, idx) => tgtPMap.set(passageKey(p, idx), { p, idx }));

  const passageChanges: PassageDiffItem[] = [];

  tgtPassages.forEach((tgtP, idx) => {
    const k = passageKey(tgtP, idx);
    const curEntry = curPMap.get(k);
    if (!curEntry) {
      passageChanges.push({
        key: k,
        passageOrder: idx + 1,
        title: tgtP.title || `Passage ${idx + 1}`,
        kind: "added",
        contentChanged: true,
        paragraphDiffs: splitParagraphs(tgtP.content || "").map((text, pIdx) => ({
          index: pIdx + 1,
          kind: "added",
          after: text,
        })),
      });
      return;
    }

    const curP = curEntry.p;
    const titleChanged =
      (curP.title || "") !== (tgtP.title || "")
        ? { before: curP.title || "", after: tgtP.title || "" }
        : undefined;
    const sectionTypeChanged =
      (curP.section_type || "") !== (tgtP.section_type || "")
        ? { before: curP.section_type || "", after: tgtP.section_type || "" }
        : undefined;
    const curSort = Number(curP.sort_order ?? curEntry.idx + 1);
    const tgtSort = Number(tgtP.sort_order ?? idx + 1);
    const sortOrderChanged =
      curSort !== tgtSort ? { before: curSort, after: tgtSort } : undefined;
    const contentChanged = (curP.content || "") !== (tgtP.content || "");
    const paragraphDiffs = contentChanged ? diffParagraphs(curP.content || "", tgtP.content || "") : [];

    if (titleChanged || sectionTypeChanged || sortOrderChanged || contentChanged) {
      passageChanges.push({
        key: k,
        passageOrder: idx + 1,
        title: tgtP.title || curP.title || `Passage ${idx + 1}`,
        kind: "modified",
        titleChanged,
        sectionTypeChanged,
        sortOrderChanged,
        contentChanged,
        paragraphDiffs,
      });
    }
  });

  curPassages.forEach((curP, idx) => {
    const k = passageKey(curP, idx);
    if (!tgtPMap.has(k)) {
      passageChanges.push({
        key: k,
        passageOrder: idx + 1,
        title: curP.title || `Passage ${idx + 1}`,
        kind: "removed",
        contentChanged: true,
        paragraphDiffs: splitParagraphs(curP.content || "").map((text, pIdx) => ({
          index: pIdx + 1,
          kind: "removed",
          before: text,
        })),
      });
    }
  });

  const curFlat = flattenQuestions(current);
  const tgtFlat = flattenQuestions(target);

  const curQMap = new Map<string, FlatQuestionEntry>();
  curFlat.forEach((entry) => curQMap.set(entry.key, entry));

  const tgtQMap = new Map<string, FlatQuestionEntry>();
  tgtFlat.forEach((entry) => tgtQMap.set(entry.key, entry));

  const questionChanges: QuestionDiffItem[] = [];
  let addedQuestionCount = 0;
  let modifiedQuestionCount = 0;
  let removedExplicitCount = 0;

  tgtFlat.forEach((tgtEntry) => {
    const curEntry = curQMap.get(tgtEntry.key);
    if (!curEntry) {
      addedQuestionCount += 1;
      const q = tgtEntry.question;
      questionChanges.push({
        key: tgtEntry.key,
        displayNo: tgtEntry.displayNo,
        passageTitle: tgtEntry.passageTitle,
        kind: "added",
        stemPreview: q.stem || "（新题）",
        fields: [
          { field: "stem", label: "题干", before: "", after: q.stem || "" },
          { field: "options", label: "选项", before: "", after: formatOptionsForDiff(q.options) },
          { field: "correct_answer", label: "正确答案", before: "", after: q.correct_answer || "" },
          { field: "points", label: "分值", before: "", after: String(q.points ?? 2) },
          { field: "explanation", label: "考点解析", before: "", after: q.explanation || "" },
        ],
      });
      return;
    }

    const cQ = curEntry.question;
    const tQ = tgtEntry.question;
    const fields: QuestionFieldDiff[] = [];

    if (curEntry.passageKey !== tgtEntry.passageKey) {
      fields.push({
        field: "passage",
        label: "归属篇章",
        before: curEntry.passageTitle,
        after: tgtEntry.passageTitle,
      });
    }
    if (curEntry.effectiveSortOrder !== tgtEntry.effectiveSortOrder) {
      fields.push({
        field: "sort_order",
        label: "题号排序",
        before: String(curEntry.effectiveSortOrder),
        after: String(tgtEntry.effectiveSortOrder),
      });
    }
    if ((cQ.q_type || "") !== (tQ.q_type || "")) {
      fields.push({
        field: "q_type",
        label: "题型",
        before: cQ.q_type || "",
        after: tQ.q_type || "",
      });
    }
    if ((cQ.stem || "") !== (tQ.stem || "")) {
      fields.push({
        field: "stem",
        label: "题干",
        before: cQ.stem || "",
        after: tQ.stem || "",
      });
    }
    const cOptsStr = formatOptionsForDiff(cQ.options);
    const tOptsStr = formatOptionsForDiff(tQ.options);
    if (cOptsStr !== tOptsStr) {
      fields.push({
        field: "options",
        label: "选项",
        before: cOptsStr,
        after: tOptsStr,
      });
    }
    if ((cQ.correct_answer || "") !== (tQ.correct_answer || "")) {
      fields.push({
        field: "correct_answer",
        label: "正确答案",
        before: cQ.correct_answer || "",
        after: tQ.correct_answer || "",
      });
    }
    if (Number(cQ.points ?? 2) !== Number(tQ.points ?? 2)) {
      fields.push({
        field: "points",
        label: "分值",
        before: String(Number(cQ.points ?? 2)),
        after: String(Number(tQ.points ?? 2)),
      });
    }
    if ((cQ.explanation || "") !== (tQ.explanation || "")) {
      fields.push({
        field: "explanation",
        label: "考点解析",
        before: cQ.explanation || "",
        after: tQ.explanation || "",
      });
    }

    if (fields.length > 0) {
      modifiedQuestionCount += 1;
      questionChanges.push({
        key: tgtEntry.key,
        displayNo: tgtEntry.displayNo,
        passageTitle: tgtEntry.passageTitle,
        kind: "modified",
        stemPreview: tQ.stem || cQ.stem || "",
        fields,
      });
    }
  });

  curFlat.forEach((curEntry) => {
    if (!tgtQMap.has(curEntry.key)) {
      removedExplicitCount += 1;
      const q = curEntry.question;
      questionChanges.push({
        key: curEntry.key,
        displayNo: curEntry.displayNo,
        passageTitle: curEntry.passageTitle,
        kind: "removed",
        stemPreview: q.stem || "（已删除试题）",
        fields: [
          { field: "stem", label: "题干", before: q.stem || "", after: "" },
          { field: "options", label: "选项", before: formatOptionsForDiff(q.options), after: "" },
          { field: "correct_answer", label: "正确答案", before: q.correct_answer || "", after: "" },
        ],
      });
    }
  });

  questionChanges.sort((a, b) => a.displayNo - b.displayNo);

  const countDrop = Math.max(0, curFlat.length - tgtFlat.length);
  const deletedQuestionCount = Math.max(removedExplicitCount, countDrop);

  const hasAnyChanges =
    metaChanges.length > 0 || passageChanges.length > 0 || questionChanges.length > 0;

  return {
    metaChanges,
    passageChanges,
    questionChanges,
    currentPassageCount: curPassages.length,
    targetPassageCount: tgtPassages.length,
    currentQuestionCount: curFlat.length,
    targetQuestionCount: tgtFlat.length,
    deletedQuestionCount,
    addedQuestionCount,
    modifiedQuestionCount,
    hasAnyChanges,
  };
}
