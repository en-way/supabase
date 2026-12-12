"use client";

import { supabase } from "./supabase";
import { clearAllUserSessionArtifacts } from "./storage/local";
import { clearPendingSubmissionTasks } from "./submissionQueue";

const SUPABASE_AUTH_KEY_RE = /^sb-[a-z0-9_-]+-auth-token/i;

function purgeResidualSupabaseAuthTokens() {
  if (typeof window === "undefined") return;
  try {
    const lsKeys: string[] = [];
    for (let i = 0; i < localStorage.length; i += 1) {
      const k = localStorage.key(i);
      if (k && (SUPABASE_AUTH_KEY_RE.test(k) || k === "supabase.auth.token")) {
        lsKeys.push(k);
      }
    }
    lsKeys.forEach((k) => localStorage.removeItem(k));
  } catch {}
  try {
    const ssKeys: string[] = [];
    for (let i = 0; i < sessionStorage.length; i += 1) {
      const k = sessionStorage.key(i);
      if (k && (SUPABASE_AUTH_KEY_RE.test(k) || k === "supabase.auth.token")) {
        ssKeys.push(k);
      }
    }
    ssKeys.forEach((k) => sessionStorage.removeItem(k));
  } catch {}
}

/**
 * Unified local wipe + signOut handler for SESSION_REVOKED events.
 * Ensures a remotely revoked or password-rotated device never leaves
 * local learning state, notes, highlights, offline queues, or auth tokens behind.
 */
export async function forceRevokedLocalSignOut(): Promise<void> {
  clearPendingSubmissionTasks();
  clearAllUserSessionArtifacts();
  purgeResidualSupabaseAuthTokens();
  try {
    await supabase.auth.signOut({ scope: "local" });
  } catch {}
  purgeResidualSupabaseAuthTokens();
}
