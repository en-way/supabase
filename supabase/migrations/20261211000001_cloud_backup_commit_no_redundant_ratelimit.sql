-- Remove redundant 3-second RATE_LIMITED check inside commit_user_backup_metadata.
-- Per-user upload rate limiting is already enforced upfront by prepare_user_backup_upload
-- before issuing a lease token and before the client writes backup.json to Storage.
-- Re-rejecting during commit could leave Storage updated while user_backups metadata stays stale.

CREATE OR REPLACE FUNCTION public.commit_user_backup_metadata(
  p_lease_token UUID,
  p_summary JSONB,
  p_expected_hash TEXT DEFAULT NULL,
  p_force BOOLEAN DEFAULT false
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_uid UUID := (SELECT auth.uid());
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

  -- Unconditionally require an active, unexpired, matching lease token (even when p_force = true)
  IF NOT v_has_lease
     OR v_lease.lease_token <> p_lease_token
     OR v_lease.expires_at < v_now THEN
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
