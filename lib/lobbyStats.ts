import type { ExamRecord } from "@/types/exam";
import type { BadgeTone } from "@/components/ui/Badge";
import type { CardAccent } from "@/components/ui/Card";

export type ResumeTarget =
  | {
      kind: "exam-draft";
      exam: ExamRecord;
      answeredCount: number;
      remainingSeconds: number;
      lastUpdated: string;
    }
  | {
      kind: "practice-draft";
      exam: ExamRecord;
      answeredCount: number;
      lastUpdated: string;
    }
  | {
      kind: "latest-exam";
      exam: ExamRecord;
    };

export function formatRemainingMinutes(seconds: number): string {
  const mins = Math.max(0, Math.ceil(seconds / 60));
  return `剩余约 ${mins} 分钟`;
}

export function getExamAccent(categoryId?: string): CardAccent {
  const id = (categoryId || "").toLowerCase();
  if (id.includes("2") || id.includes("two") || id.includes("ii")) return "sky";
  if (id.includes("1") || id.includes("one") || id.includes("i")) return "brand";
  return "coral";
}

export function getExamCategoryBadgeTone(categoryId?: string): BadgeTone {
  const accent = getExamAccent(categoryId);
  if (accent === "sky") return "sky";
  if (accent === "brand") return "violet";
  return "coral";
}
