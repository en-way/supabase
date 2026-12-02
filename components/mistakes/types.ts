export interface OnlineQuestionDetail {
  id: string;
  exam_id: string;
  passage_id?: string | null;
  category_id: string;
  q_type: string;
  stem: string;
  options: { key: string; text: string }[];
  correct_answer: string;
  explanation: string;
  points: number;
  sort_order: number;
  passages?: {
    id: string;
    title: string;
    content: string;
    section_type: string;
  } | null;
  exams?: {
    id: string;
    title: string;
    year: number;
  } | null;
}
