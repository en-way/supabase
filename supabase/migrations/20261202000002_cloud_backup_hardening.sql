-- ============================================================================
-- Migration: 20261202000002_cloud_backup_hardening.sql
-- Purpose:
--   Round-2 deep security hardening focused on the V2 Cloud Backup subsystem:
--   1. Internal upload lease table (`_user_backup_leases`) + atomic CAS RPCs
--      (`prepare_user_backup_upload`, `commit_user_backup_metadata`) with
--      per-user advisory lock serialization, server-enforced timestamps/paths,
--      strict JSONB schema/hash/counter validation, and 3s anti-spam cooldown.
--   2. Lock down `public.user_backups` direct writes (SELECT-only for
--      authenticated) so PostgREST cannot poison `summary`, `dataHash`,
--      `schemaVersion`, `updated_at`, or `file_path`.
--   3. Remove unused user DELETE policy on `storage.objects` (`user-backups`)
--      and DELETE grant on `public.user_backups` to eliminate permanent merge
--      deadlocks and orphaned storage blobs.
--   4. Clean up duplicate FK (`user_backups_user_id_fkey`), enforce non-null
--      `file_path` and object `summary`, and lock bucket MIME/size settings.
-- ============================================================================

-- 1. Internal lease table (never directly accessible to client roles)
CREATE TABLE IF NOT EXISTS public._user_backup_leases (
  user_id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  lease_token UUID NOT NULL,
  expected_hash TEXT,
  expires_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public._user_backup_leases ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public._user_backup_leases FROM PUBLIC, anon, authenticated;

-- 2. Tighten public.user_backups schema & constraints
ALTER TABLE public.user_backups
  ADD COLUMN IF NOT EXISTS version BIGINT NOT NULL DEFAULT 1;

UPDATE public.user_backups
SET file_path = user_id::text || '/backup.json'
WHERE file_path IS NULL
   OR file_path <> user_id::text || '/backup.json';

UPDATE public.user_backups
SET summary = '{}'::jsonb
WHERE summary IS NULL
   OR jsonb_typeof(summary) <> 'object';

ALTER TABLE public.user_backups
  ALTER COLUMN file_path SET NOT NULL;

ALTER TABLE public.user_backups
  DROP CONSTRAINT IF EXISTS chk_user_backups_file_path;

ALTER TABLE public.user_backups
  ADD CONSTRAINT chk_user_backups_file_path
  CHECK (file_path = (user_id::text || '/backup.json'));

ALTER TABLE public.user_backups
  DROP CONSTRAINT IF EXISTS chk_user_backups_summary_object;

ALTER TABLE public.user_backups
  ADD CONSTRAINT chk_user_backups_summary_object
  CHECK (jsonb_typeof(summary) = 'object');

-- Remove duplicate FK when named fk_user_backups_user is present
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.user_backups'::regclass
      AND conname = 'fk_user_backups_user'
  ) AND EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.user_backups'::regclass
      AND conname = 'user_backups_user_id_fkey'
  ) THEN
    ALTER TABLE public.user_backups DROP CONSTRAINT user_backups_user_id_fkey;
  END IF;
END
$$;

-- 3. Tighten storage bucket MIME allowlist & drop unused DELETE policy on user-backups
UPDATE storage.buckets
SET
  public = false,
  file_size_limit = 5242880,
  allowed_mime_types = ARRAY[
    'application/json',
    'application/gzip',
    'application/x-gzip',
    'application/octet-stream'
  ]
WHERE id = 'user-backups';

DROP POLICY IF EXISTS "Users can delete own backups from storage" ON storage.objects;

-- 4. Lock down public.user_backups direct DML; retain SELECT-only RLS for client reads
DROP POLICY IF EXISTS "Users can manage own backup" ON public.user_backups;
DROP POLICY IF EXISTS "Users can read own backup metadata" ON public.user_backups;

CREATE POLICY "Users can read own backup metadata"
  ON public.user_backups
  FOR SELECT
  TO authenticated
  USING ((select auth.uid()) = user_id);

REVOKE ALL ON public.user_backups FROM PUBLIC, anon;
REVOKE INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER ON public.user_backups FROM authenticated;
GRANT SELECT ON public.user_backups TO authenticated;

-- 5. Helper: extract validated non-negative integer counter from JSONB summary
CREATE OR REPLACE FUNCTION public._extract_backup_counter(
  p_summary JSONB,
  p_key TEXT
)
RETURNS INTEGER
LANGUAGE plpgsql
IMMUTABLE
SET search_path = public
AS $$
DECLARE
  v_raw TEXT;
  v_val BIGINT;
BEGIN
  IF p_summary IS NULL OR NOT (p_summary ? p_key) THEN
    RETURN 0;
  END IF;
  IF jsonb_typeof(p_summary -> p_key) = 'null' THEN
    RETURN 0;
  END IF;
  IF jsonb_typeof(p_summary -> p_key) <> 'number' THEN
    RAISE EXCEPTION 'Invalid numeric counter in backup summary: %', p_key;
  END IF;
  v_raw := p_summary ->> p_key;
  IF v_raw !~ '^\d{1,7}$' THEN
    RAISE EXCEPTION 'Backup summary counter out of range: %', p_key;
  END IF;
  v_val := v_raw::BIGINT;
  IF v_val < 0 OR v_val > 1000000 THEN
    RAISE EXCEPTION 'Backup summary counter out of range: %', p_key;
  END IF;
  RETURN v_val::INTEGER;
END;
$$;

REVOKE ALL ON FUNCTION public._extract_backup_counter(JSONB, TEXT) FROM PUBLIC, anon, authenticated;

-- 6. RPC: prepare_user_backup_upload (pre-upload CAS check + 15s lease + 3s cooldown)
CREATE OR REPLACE FUNCTION public.prepare_user_backup_upload(
  p_expected_hash TEXT DEFAULT NULL,
  p_force BOOLEAN DEFAULT false
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_now TIMESTAMPTZ := now();
  v_row public.user_backups%ROWTYPE;
  v_has_row BOOLEAN := false;
  v_current_hash TEXT := NULL;
  v_is_legacy BOOLEAN := false;
  v_lease public._user_backup_leases%ROWTYPE;
  v_has_lease BOOLEAN := false;
  v_lease_token UUID;
  v_wait_sec INTEGER;
  v_expected_hash TEXT := NULLIF(btrim(COALESCE(p_expected_hash, '')), '');
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  IF v_expected_hash IS NOT NULL THEN
    IF v_expected_hash !~ '^([0-9a-f]{64}|hash-[0-9a-f]{16})$' THEN
      RAISE EXCEPTION 'Invalid expected_hash format';
    END IF;
  END IF;

  PERFORM pg_advisory_xact_lock(hashtext('user_backup:' || v_uid::text));

  SELECT * INTO v_row
  FROM public.user_backups
  WHERE user_id = v_uid;
  v_has_row := FOUND;

  IF v_has_row THEN
    IF v_row.updated_at IS NOT NULL AND v_now - v_row.updated_at < interval '3 seconds' THEN
      v_wait_sec := GREATEST(1, CEIL(EXTRACT(EPOCH FROM ((v_row.updated_at + interval '3 seconds') - v_now)))::INTEGER);
      RETURN jsonb_build_object(
        'ok', false,
        'code', 'RATE_LIMITED',
        'retry_after_seconds', v_wait_sec,
        'current_version', v_row.version,
        'updated_at', v_row.updated_at
      );
    END IF;

    v_is_legacy := COALESCE((v_row.summary ->> 'schemaVersion') <> '2', true);
    v_current_hash := NULLIF(btrim(COALESCE(v_row.summary ->> 'dataHash', '')), '');

    IF NOT v_is_legacy
       AND v_current_hash IS NOT NULL
       AND NOT COALESCE(p_force, false)
       AND v_expected_hash IS DISTINCT FROM v_current_hash THEN
      RETURN jsonb_build_object(
        'ok', false,
        'code', 'CONFLICT',
        'current_hash', v_current_hash,
        'current_version', v_row.version,
        'updated_at', v_row.updated_at,
        'summary', v_row.summary
      );
    END IF;
  END IF;

  SELECT * INTO v_lease
  FROM public._user_backup_leases
  WHERE user_id = v_uid;
  v_has_lease := FOUND;

  IF v_has_lease AND v_lease.expires_at > v_now AND NOT COALESCE(p_force, false) THEN
    v_wait_sec := GREATEST(1, CEIL(EXTRACT(EPOCH FROM (v_lease.expires_at - v_now)))::INTEGER);
    RETURN jsonb_build_object(
      'ok', false,
      'code', 'LEASE_BUSY',
      'retry_after_seconds', LEAST(15, v_wait_sec)
    );
  END IF;

  v_lease_token := gen_random_uuid();

  INSERT INTO public._user_backup_leases (
    user_id,
    lease_token,
    expected_hash,
    expires_at,
    created_at
  )
  VALUES (
    v_uid,
    v_lease_token,
    v_expected_hash,
    v_now + interval '15 seconds',
    v_now
  )
  ON CONFLICT (user_id) DO UPDATE SET
    lease_token = EXCLUDED.lease_token,
    expected_hash = EXCLUDED.expected_hash,
    expires_at = EXCLUDED.expires_at,
    created_at = EXCLUDED.created_at;

  RETURN jsonb_build_object(
    'ok', true,
    'lease_token', v_lease_token,
    'current_version', CASE WHEN v_has_row THEN v_row.version ELSE 0 END,
    'current_hash', v_current_hash,
    'is_legacy_v1', v_is_legacy
  );
END;
$$;

REVOKE ALL ON FUNCTION public.prepare_user_backup_upload(TEXT, BOOLEAN) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.prepare_user_backup_upload(TEXT, BOOLEAN) TO authenticated;

-- 7. RPC: commit_user_backup_metadata (validated CAS commit + server-authoritative metadata)
CREATE OR REPLACE FUNCTION public.commit_user_backup_metadata(
  p_lease_token UUID,
  p_summary JSONB,
  p_expected_hash TEXT DEFAULT NULL,
  p_force BOOLEAN DEFAULT false
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_now TIMESTAMPTZ := now();
  v_row public.user_backups%ROWTYPE;
  v_has_row BOOLEAN := false;
  v_current_hash TEXT := NULL;
  v_is_legacy BOOLEAN := false;
  v_lease public._user_backup_leases%ROWTYPE;
  v_has_lease BOOLEAN := false;
  v_new_hash TEXT;
  v_storage_type TEXT;
  v_clean_summary JSONB;
  v_next_version BIGINT;
  v_wait_sec INTEGER;
  v_expected_hash TEXT := NULLIF(btrim(COALESCE(p_expected_hash, '')), '');
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  IF p_lease_token IS NULL THEN
    RAISE EXCEPTION 'Missing upload lease token';
  END IF;

  IF p_summary IS NULL OR jsonb_typeof(p_summary) <> 'object' THEN
    RAISE EXCEPTION 'Invalid backup summary payload';
  END IF;

  IF octet_length(p_summary::text) > 8192 THEN
    RAISE EXCEPTION 'Backup summary exceeds 8KB limit';
  END IF;

  IF (p_summary ->> 'schemaVersion') IS DISTINCT FROM '2' THEN
    RAISE EXCEPTION 'Backup summary schemaVersion must be 2';
  END IF;

  v_new_hash := NULLIF(btrim(COALESCE(p_summary ->> 'dataHash', '')), '');
  IF v_new_hash IS NULL OR v_new_hash !~ '^([0-9a-f]{64}|hash-[0-9a-f]{16})$' THEN
    RAISE EXCEPTION 'Invalid backup dataHash format';
  END IF;

  v_storage_type := COALESCE(p_summary ->> 'storageType', '');
  IF v_storage_type NOT IN ('supabase_storage_bucket_gzip', 'supabase_storage_bucket_json') THEN
    RAISE EXCEPTION 'Invalid backup storageType';
  END IF;

  IF v_expected_hash IS NOT NULL THEN
    IF v_expected_hash !~ '^([0-9a-f]{64}|hash-[0-9a-f]{16})$' THEN
      RAISE EXCEPTION 'Invalid expected_hash format';
    END IF;
  END IF;

  v_clean_summary := jsonb_build_object(
    'schemaVersion', 2,
    'practiceExamsCount', public._extract_backup_counter(p_summary, 'practiceExamsCount'),
    'practiceAnsweredCount', public._extract_backup_counter(p_summary, 'practiceAnsweredCount'),
    'examDraftsCount', public._extract_backup_counter(p_summary, 'examDraftsCount'),
    'examsCount', public._extract_backup_counter(p_summary, 'examsCount'),
    'mistakesCount', public._extract_backup_counter(p_summary, 'mistakesCount'),
    'vocabCount', public._extract_backup_counter(p_summary, 'vocabCount'),
    'favoritesCount', public._extract_backup_counter(p_summary, 'favoritesCount'),
    'highlightsCount', public._extract_backup_counter(p_summary, 'highlightsCount'),
    'storageType', v_storage_type,
    'backedUpAt', to_char(v_now AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'),
    'dataHash', v_new_hash
  );

  PERFORM pg_advisory_xact_lock(hashtext('user_backup:' || v_uid::text));

  SELECT * INTO v_lease
  FROM public._user_backup_leases
  WHERE user_id = v_uid;
  v_has_lease := FOUND;

  IF v_has_lease AND v_lease.lease_token <> p_lease_token THEN
    RETURN jsonb_build_object(
      'ok', false,
      'code', 'LEASE_LOST'
    );
  END IF;

  IF NOT v_has_lease AND NOT COALESCE(p_force, false) THEN
    RETURN jsonb_build_object(
      'ok', false,
      'code', 'LEASE_LOST'
    );
  END IF;

  SELECT * INTO v_row
  FROM public.user_backups
  WHERE user_id = v_uid;
  v_has_row := FOUND;

  IF v_has_row THEN
    IF v_row.updated_at IS NOT NULL AND v_now - v_row.updated_at < interval '3 seconds' THEN
      v_wait_sec := GREATEST(1, CEIL(EXTRACT(EPOCH FROM ((v_row.updated_at + interval '3 seconds') - v_now)))::INTEGER);
      RETURN jsonb_build_object(
        'ok', false,
        'code', 'RATE_LIMITED',
        'retry_after_seconds', v_wait_sec
      );
    END IF;

    v_is_legacy := COALESCE((v_row.summary ->> 'schemaVersion') <> '2', true);
    v_current_hash := NULLIF(btrim(COALESCE(v_row.summary ->> 'dataHash', '')), '');

    IF NOT v_is_legacy
       AND v_current_hash IS NOT NULL
       AND NOT COALESCE(p_force, false)
       AND v_expected_hash IS DISTINCT FROM v_current_hash THEN
      DELETE FROM public._user_backup_leases
      WHERE user_id = v_uid AND lease_token = p_lease_token;
      RETURN jsonb_build_object(
        'ok', false,
        'code', 'CONFLICT',
        'current_hash', v_current_hash,
        'current_version', v_row.version,
        'updated_at', v_row.updated_at,
        'summary', v_row.summary
      );
    END IF;
  END IF;

  v_next_version := CASE WHEN v_has_row THEN COALESCE(v_row.version, 0) + 1 ELSE 1 END;

  INSERT INTO public.user_backups (
    user_id,
    summary,
    file_path,
    updated_at,
    version
  )
  VALUES (
    v_uid,
    v_clean_summary,
    v_uid::text || '/backup.json',
    v_now,
    v_next_version
  )
  ON CONFLICT (user_id) DO UPDATE SET
    summary = EXCLUDED.summary,
    file_path = EXCLUDED.file_path,
    updated_at = EXCLUDED.updated_at,
    version = EXCLUDED.version;

  DELETE FROM public._user_backup_leases
  WHERE user_id = v_uid;

  RETURN jsonb_build_object(
    'ok', true,
    'version', v_next_version,
    'updated_at', v_now,
    'summary', v_clean_summary
  );
END;
$$;

REVOKE ALL ON FUNCTION public.commit_user_backup_metadata(UUID, JSONB, TEXT, BOOLEAN) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.commit_user_backup_metadata(UUID, JSONB, TEXT, BOOLEAN) TO authenticated;
