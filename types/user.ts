export type UserRole = "student" | "admin" | "super_admin";

export interface UserProfile {
  id: string;
  username: string;
  nickname?: string | null;
  avatar_url?: string | null;
  role: UserRole;
  created_at?: string;
  updated_at?: string;
  last_active_at?: string | null;
}

export type AnnouncementType = "info" | "warning" | "alert";

export interface SystemAnnouncementRow {
  announcement_enabled?: boolean | null;
  announcement_text?: string | null;
  announcement_type?: string | null;
  announcement_link_text?: string | null;
  announcement_link_url?: string | null;
  announcement_updated_at?: string | null;
}

export interface PasswordResetRequestRecord {
  id: string;
  user_id?: string;
  username?: string;
  nickname?: string | null;
  role?: UserRole;
  status: "pending" | "approved" | "rejected" | "canceled" | "expired";
  request_source?: "authenticated" | "unauthenticated" | null;
  verify_attempts?: number | null;
  max_verify_attempts?: number | null;
  expires_at?: string | null;
  created_at: string;
  reviewed_at?: string | null;
  review_note?: string | null;
}

export interface PasswordReviewOutcome {
  success: boolean;
  error_code?: string;
  invalidated?: boolean;
  attempts_used?: number;
  max_attempts?: number;
  remaining_attempts?: number;
  message?: string;
}

export interface ChangePasswordOutcome {
  success: boolean;
  error_code?:
    | "UNAUTHENTICATED"
    | "MISSING_OLD_PASSWORD"
    | "WEAK_NEW_PASSWORD"
    | "SAME_PASSWORD"
    | "LOCKED"
    | "ACCOUNT_NOT_FOUND"
    | "INVALID_OLD_PASSWORD"
    | string;
  remaining_attempts?: number;
  retry_after_seconds?: number;
  revoked_other_sessions?: number;
  message?: string;
}

export interface LoginSessionItem {
  id: string;
  created_at: string;
  updated_at?: string | null;
  refreshed_at?: string | null;
  user_agent?: string | null;
  masked_ip: string;
  is_current: boolean;
}

export interface RevokeSessionOutcome {
  success: boolean;
  revoked_count?: number;
  message?: string;
}

export interface SiteNotificationItem {
  id: string;
  title: string;
  content: string;
  level: AnnouncementType;
  link_text?: string | null;
  link_url?: string | null;
  is_published: boolean;
  created_at: string;
  updated_at?: string | null;
}
