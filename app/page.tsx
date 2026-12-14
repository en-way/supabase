import fs from "node:fs";
import path from "node:path";
import type { CategoryRecord, ExamRecord } from "@/types/exam";
import HomeLobbyClient from "@/components/lobby/HomeLobbyClient";

function loadStaticLobbySnapshot(): {
  categories: CategoryRecord[];
  exams: ExamRecord[];
} {
  try {
    const dataDir = path.join(process.cwd(), "public", "data");
    const catsRaw = fs.readFileSync(path.join(dataDir, "categories.json"), "utf8");
    const examsRaw = fs.readFileSync(path.join(dataDir, "exams.json"), "utf8");
    const catsParsed = JSON.parse(catsRaw);
    const examsParsed = JSON.parse(examsRaw);

    const categories: CategoryRecord[] = Array.isArray(catsParsed)
      ? catsParsed.map((c) => ({
          id: String(c.id || ""),
          name: String(c.name || ""),
          description: typeof c.description === "string" ? c.description : undefined,
          sort_order: typeof c.sort_order === "number" ? c.sort_order : undefined,
        }))
      : [];

    const exams: ExamRecord[] = Array.isArray(examsParsed)
      ? examsParsed.map((e) => ({
          id: String(e.id || ""),
          category_id: String(e.category_id || ""),
          title: String(e.title || ""),
          year: Number(e.year) || 0,
          exam_type: typeof e.exam_type === "string" ? e.exam_type : undefined,
          duration_minutes: Number(e.duration_minutes) || 120,
          total_score: Number(e.total_score) || 60,
          pass_score: typeof e.pass_score === "number" ? e.pass_score : undefined,
          questions: Array.isArray(e.questions) ? e.questions : undefined,
          passages: Array.isArray(e.passages) ? e.passages : undefined,
        }))
      : [];

    return { categories, exams };
  } catch {
    return { categories: [], exams: [] };
  }
}

export default function HomePage() {
  const { categories, exams } = loadStaticLobbySnapshot();
  return <HomeLobbyClient initialCategories={categories} initialExams={exams} />;
}
