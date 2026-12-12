/**
 * Password strength policy for NEW passwords only (registration, password reset, profile change).
 * NEVER call validateNewPassword() on signInWithPassword so legacy accounts and admin passwords
 * remain 100% unaffected.
 */

export const MIN_NEW_PASSWORD_LENGTH = 8;
export const MAX_NEW_PASSWORD_BYTES = 72;
export const NEW_PASSWORD_HINT = "至少 8 位，需同时包含字母和数字";

function getUtf8ByteLength(value: string): number {
  if (typeof TextEncoder !== "undefined") {
    return new TextEncoder().encode(value).length;
  }
  return value.length;
}

export function validateNewPassword(password: string): string | null {
  if (!password || Array.from(password).length < MIN_NEW_PASSWORD_LENGTH) {
    return "新密码长度至少需要 8 位";
  }
  if (getUtf8ByteLength(password) > MAX_NEW_PASSWORD_BYTES) {
    return "新密码过长（英文/数字不超过 72 位，含中文或符号时需更短）";
  }
  if (!/[A-Za-z]/.test(password) || !/[0-9]/.test(password)) {
    return "新密码需同时包含字母和数字";
  }
  return null;
}
