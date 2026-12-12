/**
 * Sanitizes client-facing error messages so raw PostgREST / PostgreSQL
 * diagnostics (table/column/constraint/RLS identifiers) are never surfaced
 * to end users in production, while preserving intentional localized Chinese
 * business messages from RPC RAISE EXCEPTION responses.
 */

const INTERNAL_DIAGNOSTIC_PATTERNS: RegExp[] = [
  /\bPGRST\d+\b/i,
  /\bSQLSTATE\b/i,
  /\bpermission denied\b/i,
  /\brow-level security\b/i,
  /\bviolates\s+(?:row-level|foreign key|unique|check|not-null)\b/i,
  /\brelation\s+"[^"]+"/i,
  /\bcolumn\s+"[^"]+"/i,
  /\bschema\s+"[^"]+"/i,
  /\bfunction\s+[a-z0-9_."]+\(/i,
  /\bduplicate key value\b/i,
  /\binvalid input syntax\b/i,
  /\bnull value in column\b/i,
  /\bstack depth limit\b/i,
  /\bdeadlock detected\b/i,
  /\bcanceling statement due to\b/i,
  /\bJWT\b.*(?:expired|malformed|invalid)/i,
  /\bfailed to fetch\b/i,
  /\bnetworkerror\b/i,
  /\btypeerror\b/i,
  /\baborterror\b/i,
];

const HAS_CJK_RE = /[\u4e00-\u9fff]/;

export function extractRawErrorMessage(err: unknown): string {
  if (typeof err === "string") return err.trim();
  if (err instanceof Error && typeof err.message === "string") {
    return err.message.trim();
  }
  if (err && typeof err === "object" && "message" in err) {
    const msg = (err as { message?: unknown }).message;
    if (typeof msg === "string") return msg.trim();
  }
  return "";
}

export function sanitizeClientErrorMessage(err: unknown, fallback: string): string {
  const raw = extractRawErrorMessage(err);
  if (!raw) return fallback;

  if (/^SESSION_REVOKED\b/i.test(raw)) {
    return "当前设备登录已失效，请重新登录";
  }

  if (/failed to fetch|networkerror|load failed/i.test(raw)) {
    return "网络连接异常，请检查网络后重试";
  }

  if (/too many requests|rate limit/i.test(raw)) {
    return "操作过于频繁，请稍后再试";
  }

  // Strip internal prefix codes like "ERR_CODE: 中文提示"
  const stripped = raw.replace(/^[A-Z][A-Z0-9_]{2,32}:\s*/, "").trim();

  for (const pattern of INTERNAL_DIAGNOSTIC_PATTERNS) {
    if (pattern.test(stripped)) {
      return fallback;
    }
  }

  // Preserve localized Chinese business messages (e.g. RPC RAISE EXCEPTION)
  if (HAS_CJK_RE.test(stripped) && stripped.length <= 220) {
    return stripped;
  }

  return fallback;
}
