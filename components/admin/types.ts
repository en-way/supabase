import { getCircuitBreakerState } from "@/lib/quotaSentinel";
import type { RawQuestionOptions } from "@/types/exam";
import type { AnnouncementType, UserProfile } from "@/types/user";

export type AdminTab =
  | "exams"
  | "approvals"
  | "pwdApprovals"
  | "notifications"
  | "import"
  | "users"
  | "settings";

export interface AdminNotice {
  type: "success" | "warning" | "error";
  text: string;
  actionLabel?: string;
  onAction?: () => void;
  persistent?: boolean;
}

export interface AdminSettingsState {
  maxStudentsLimit: number;
  registrationEnabled: boolean;
}

export interface AdminAnnouncementState {
  enabled: boolean;
  text: string;
  type: AnnouncementType;
  linkText: string;
  linkUrl: string;
  updatedAt: string;
}

export type ExamApprovalActionType =
  | "approve_upload"
  | "reject_upload"
  | "approve_delete"
  | "reject_delete";

export type SentinelStatusState = ReturnType<typeof getCircuitBreakerState>;

export interface EditPassageFormItem {
  id?: string;
  title: string;
  section_type: string;
  content: string;
  sort_order: number;
}

export interface EditExamFormData {
  id: string;
  title: string;
  category_id: string;
  year: number;
  exam_type: string;
  duration_minutes: number;
  total_score: number;
  pass_score: number;
  passages: EditPassageFormItem[];
}

export interface ImportQuestionInput {
  id?: string;
  q_type?: string;
  stem?: string;
  options?: RawQuestionOptions;
  correct_answer?: string;
  explanation?: string;
  points?: number | null;
  sort_order?: number;
}

export interface ImportPassageInput {
  id?: string;
  section_type?: string;
  title?: string;
  content?: string;
  sort_order?: number;
  questions?: ImportQuestionInput[];
}

export interface ImportExamInput {
  title?: string;
  category_id?: string;
  year?: number;
  exam_type?: string;
  duration_minutes?: number;
  total_score?: number;
  pass_score?: number | null;
  passages?: ImportPassageInput[];
}

export type AdminSaveExamRpcResult = {
  success?: boolean;
  exam_id?: string;
  passages_count?: number;
  questions_count?: number;
} | null;

export interface CanonicalQuestionPayload {
  id?: string;
  q_type: string;
  stem: string;
  options: RawQuestionOptions;
  correct_answer: string;
  explanation: string;
  points: number;
  sort_order: number;
}

export interface CanonicalPassagePayload {
  id?: string;
  section_type: string;
  title: string;
  content: string;
  sort_order: number;
  questions: CanonicalQuestionPayload[];
}

export interface CanonicalExamPayload {
  title: string;
  category_id: string;
  year: number;
  exam_type: string;
  duration_minutes: number;
  total_score: number;
  pass_score: number;
  passages: CanonicalPassagePayload[];
}

export interface ExamEditBundle {
  exam_id: string;
  is_published: boolean;
  approval_status: string;
  payload: CanonicalExamPayload;
  payload_hash: string;
}

export type ExamEditRequestStatus = "pending" | "approved" | "rejected" | "withdrawn";

export interface ExamEditRequestRecord {
  id: string;
  exam_id: string;
  submitted_by: string;
  status: ExamEditRequestStatus;
  proposed_payload: CanonicalExamPayload;
  proposed_hash?: string | null;
  base_hash: string;
  change_summary: string;
  reviewed_by?: string | null;
  review_note?: string | null;
  reviewed_at?: string | null;
  created_at: string;
  updated_at: string;
  exams?: {
    id: string;
    title: string;
    category_id: string;
    year: number;
  } | null;
  submitter?: {
    username: string;
    nickname?: string | null;
  } | null;
}

export interface ExamSnapshotRecord {
  id: string;
  exam_id: string;
  slot_no: 1 | 2 | 3;
  snapshot_payload: CanonicalExamPayload;
  payload_hash: string;
  note: string;
  created_by?: string | null;
  created_at: string;
}

export interface ExamSyncActionRpcResult {
  success?: boolean;
  request_id?: string;
  exam_id?: string;
  updated_existing?: boolean;
  backup_slot?: number | null;
  restored_slot?: number;
  slot_no?: number;
  payload_hash?: string;
  passages_count?: number;
  questions_count?: number;
  save_result?: AdminSaveExamRpcResult;
  sync_ok?: boolean;
  sync_message?: string;
}

export function getAdminErrorMessage(err: unknown, fallback: string): string {
  if (err instanceof Error && err.message) return err.message;
  if (typeof err === "object" && err !== null && "message" in err) {
    const msg = (err as { message?: unknown }).message;
    if (typeof msg === "string" && msg) return msg;
  }
  return fallback;
}

/**
 * 0-WebSocket presence check: 20-minute window aligned with client throttled heartbeat.
 */
export function isUserOnline(
  u: Pick<UserProfile, "last_active_at"> | null | undefined
): boolean {
  if (!u?.last_active_at) return false;
  const diff = Date.now() - new Date(u.last_active_at).getTime();
  return Number.isFinite(diff) && diff >= -5 * 60 * 1000 && diff <= 20 * 60 * 1000;
}

export function formatRelativeTime(isoString?: string | null): string {
  if (!isoString) return "从未在线";
  const date = new Date(isoString);
  const diffMs = Date.now() - date.getTime();
  if (diffMs < 0 || Number.isNaN(diffMs)) return "刚刚 (在线)";
  const diffSec = Math.floor(diffMs / 1000);
  if (diffSec < 60) return "刚刚 (在线)";
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin <= 5) return "刚刚 (在线)";
  if (diffMin < 60) return `${diffMin}分钟前`;
  const diffHour = Math.floor(diffMin / 60);
  if (diffHour < 24) return `${diffHour}小时前`;
  const diffDay = Math.floor(diffHour / 24);
  if (diffDay < 30) return `${diffDay}天前`;
  return date.toLocaleDateString();
}

export function normalizeAnnouncementType(val: unknown): AnnouncementType {
  if (val === "warning" || val === "alert") return val;
  return "info";
}

export function notifyExamSyncOutcome(
  res: ExamSyncActionRpcResult | null,
  successPrefix: string,
  onNotify: (
    type: "success" | "warning" | "error",
    text: string,
    options?: { actionLabel?: string; onAction?: () => void; persistent?: boolean }
  ) => void,
  onRetrySync?: () => void
): void {
  if (res && res.sync_ok === false) {
    onNotify(
      "warning",
      `${successPrefix}，但边缘同步未触发或异常：${res.sync_message || "请手动重试边缘同步"}`,
      onRetrySync
        ? {
            actionLabel: "重试边缘同步",
            onAction: onRetrySync,
            persistent: true,
          }
        : { persistent: true }
    );
  } else {
    const syncHint = res?.sync_message ? `；边缘同步：${res.sync_message}` : "";
    onNotify("success", `${successPrefix}${syncHint}`);
  }
}
