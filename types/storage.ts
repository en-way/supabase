import type { QuestionOption } from "./exam";

export type { QuestionOption };

export interface MistakeItem {
  questionId: string;
  examId?: string;
  categoryId?: string;
  wrongAnswer: string;
  wrongCount: number;
  isMastered: boolean;
  lastWrongAt: string;
  updatedAt?: string;
  // Optional legacy fields that may exist in older backups
  stem?: string;
  options?: QuestionOption[];
  correctAnswer?: string;
  explanation?: string;
}

export interface VocabItem {
  word: string;
  phonetic?: string;
  translation: string;
  context?: string;
  addedAt: string;
  mastered?: boolean;
  reviewCount?: number;
  lastReviewedAt?: string;
}

export interface FavoriteItem {
  questionId: string;
  examId?: string;
  stem?: string;
  options?: QuestionOption[];
  correctAnswer?: string;
  explanation?: string;
  note?: string;
  addedAt: string;
  updatedAt?: string;
}

export interface ExamDraft {
  examId: string;
  answers: Record<string, string>;
  remainingSeconds: number;
  focusedIndex?: number;
  lastUpdated: string;
}

export interface PracticeDraft {
  examId: string;
  answers: Record<string, string>;
  currentIndex: number;
  lastUpdated: string;
  score?: number;
  correctCount?: number;
  totalQuestions?: number;
  answeredCount?: number;
  statsDirty?: boolean;
}

export interface ExamResult {
  examId: string;
  examTitle: string;
  score: number;
  totalScore: number;
  isPassed: boolean;
  durationSeconds: number;
  submittedAt: string;
  answers: Record<string, { userAnswer: string; isCorrect: boolean }>;
}

export type TombstoneDomain =
  | "mistakes"
  | "vocabulary"
  | "favorites"
  | "examResults"
  | "examDrafts"
  | "practiceDrafts"
  | "highlights";

export interface CloudBackupTombstonesV2 {
  mistakes?: Record<string, string>;
  vocabulary?: Record<string, string>;
  favorites?: Record<string, string>;
  examResults?: Record<string, string>;
  examDrafts?: Record<string, string>;
  practiceDrafts?: Record<string, string>;
  highlights?: Record<string, string>;
}

export interface LocalLearningState {
  mistakes: MistakeItem[];
  vocabulary: VocabItem[];
  favorites: FavoriteItem[];
  examResults: Record<string, ExamResult>;
  examDrafts: Record<string, ExamDraft>;
  practiceDrafts?: Record<string, PracticeDraft>;
  tombstones?: CloudBackupTombstonesV2;
}

export interface ExamCardStats {
  hasExamRecord: boolean;
  examScore: number;
  examTotalScore: number;
  examAccuracy: number;
  examIsPassed: boolean;
  examSubmittedAt?: string;

  hasPracticeRecord: boolean;
  practiceAnsweredCount: number;
  practiceTotalQuestions: number;
  practicePercent: number;
  practiceScore: number;
  practiceCorrectCount: number;
  practiceAccuracy: number;
  practiceStatsDirty?: boolean;
}

export interface HighlightItem {
  id: string;
  text: string;
  color: "yellow" | "green";
  createdAt: number;
}

export interface CloudBackupPracticeDraftV2 {
  examId: string;
  answers: Record<string, string>;
  currentIndex: number;
  updatedAt: string;
  score?: number;
  correctCount?: number;
  totalQuestions?: number;
  answeredCount?: number;
  statsDirty?: boolean;
}

export interface CloudBackupExamDraftV2 {
  examId: string;
  answers: Record<string, string>;
  remainingSeconds: number;
  focusedIndex: number;
  updatedAt: string;
}

export interface CloudBackupDataV2 {
  practiceDrafts: Record<string, CloudBackupPracticeDraftV2>;
  examDrafts: Record<string, CloudBackupExamDraftV2>;
  examResults: Record<string, ExamResult>;
  mistakes: Array<{
    questionId: string;
    examId: string;
    categoryId: string;
    wrongAnswer: string;
    wrongCount: number;
    isMastered: boolean;
    lastWrongAt: string;
    updatedAt?: string;
  }>;
  vocabulary: Array<{
    word: string;
    phonetic: string;
    translation: string;
    context: string;
    addedAt: string;
    mastered: boolean;
    reviewCount: number;
    lastReviewedAt: string;
  }>;
  favorites: Array<{
    questionId: string;
    examId: string;
    note: string;
    addedAt: string;
    updatedAt?: string;
  }>;
  highlights: Record<string, HighlightItem[]>;
  tombstones?: CloudBackupTombstonesV2;
}

export interface CloudBackupPayloadV2 {
  schemaVersion: 2;
  exportedAt: string;
  data: CloudBackupDataV2;
}

export type SanitizedLearningBackup = CloudBackupDataV2;

export interface CloudBackupSummary {
  schemaVersion?: number;
  practiceExamsCount?: number;
  practiceAnsweredCount?: number;
  examDraftsCount?: number;
  mistakesCount?: number;
  vocabCount?: number;
  favoritesCount?: number;
  examsCount?: number;
  highlightsCount?: number;
  storageType?: string;
  backedUpAt?: string;
  dataHash?: string;
}

export interface CloudBackupInfo {
  exists: boolean;
  schemaVersion?: number;
  isLegacyV1?: boolean;
  summary?: CloudBackupSummary;
  updatedAt?: string;
  version?: number;
  dataHash?: string;
  driftToken?: string;
  error?: string;
}

export interface UploadBackupOptions {
  force?: boolean;
  onConflict?: "prompt" | "merge" | "overwrite";
  expectedCloudHash?: string;
  ackDriftToken?: string;
}

export interface DownloadBackupOptions {
  mode?: "merge" | "overwrite";
  force?: boolean;
}

export type CloudSyncStatus =
  | "error"
  | "no_cloud"
  | "legacy_v1"
  | "synced"
  | "local_ahead"
  | "cloud_ahead"
  | "diverged"
  | "local_empty_cloud_has_data";

export interface OverwriteShrinkWarning {
  isEmptyLocal: boolean;
  isSevereShrink: boolean;
  localTotalCount: number;
  cloudTotalCount: number;
  lostTotalCount: number;
  reasons: string[];
}

export interface CloudBackupActionResult {
  success: boolean;
  isIdentical?: boolean;
  conflict?: boolean;
  legacyV1?: boolean;
  merged?: boolean;
  needsUpload?: boolean;
  noCloudBackup?: boolean;
  direction?: "noop" | "upload" | "download" | "merge_push";
  cloudInfo?: CloudBackupInfo;
  message?: string;
  summary?: CloudBackupSummary;
  error?: string;
}

export interface ReconcileResult {
  completed: boolean;
  hasChanges: boolean;
  deletedQuestionsCount: number;
  fixedAnswersCount: number;
  deletedExamsCount: number;
  summaryText: string;
}

export type SubmissionTaskPayload =
  | { examId: string; score: number }
  | Record<string, unknown>;
