-- ==============================================================================
-- Migration: 20261203000001_round4_deep_hardening.sql
-- Description: Round 4 Deep Security & Distributed State Hardening
-- 1. [P0-1 / P1-4] Cloud backup CAS lease closing:
--    - prepare_user_backup_upload: CONFLICT check before 3s cooldown, 60s lease TTL,
--      p_force cannot steal active unexpired lease, expired leftover lease signals
--      uncommitted_drift (CONFLICT + drift_token) until acknowledged post-merge.
--    - release_user_backup_lease(UUID): clean lease release on pre-write upload failure.
--    - commit_user_backup_metadata: unconditional lease ownership & expires_at check
--      (even when p_force = true); keeps expired lease row as drift marker on LEASE_LOST.
-- 2. [P1-1] Revoke direct PostgREST writes on passages/questions & exams INSERT,
--    restrict exams UPDATE to super_admin, add rate-limited admin_request_exam_delete(),
--    and enforce upper bounds (50 passages / 500 questions) in approve_upload.
-- 3. [P1-2] Unauthenticated password reset anti-pre-planting & quota isolation:
--    - request_source, 6-char anti-enumeration verification_code, 24h expires_at.
--    - Authenticated 24h reset quota isolated to request_source = 'authenticated'.
-- 4. [P1-3] Strict jsonb_typeof = 'string', length caps & options schema validation
--    in _validate_exam_payload_uuids() and admin_submit_exam_edit_request().
-- 5. [P2-1] Admin concurrency & least privilege:
--    - Canonical lock order (exams -> profiles FOR SHARE -> exam_edit_requests) in
--      super_admin_approve_exam_edit().
--    - Dual optimistic hash guard (expected snapshot + live hash) in
--      super_admin_restore_exam_snapshot().
--    - Validate Vault secret BEFORE updating cooldown in sync_exams_to_cloudflare().
--    - Tighten profiles SELECT RLS policy to self or super_admin.
-- ==============================================================================

-- ------------------------------------------------------------------------------
-- 1. [P0-1 / P1-4] Cloud Backup CAS Lease & Drift Hardening
-- ------------------------------------------------------------------------------
DROP FUNCTION IF EXISTS public.prepare_user_backup_upload(TEXT, BOOLEAN);

CREATE OR REPLACE FUNCTION public.prepare_user_backup_upload(
  p_expected_hash TEXT DEFAULT NULL,
  p_force BOOLEAN DEFAULT false,
  p_ack_drift_token UUID DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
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
    v_is_legacy := COALESCE((v_row.summary ->> 'schemaVersion') <> '2', true);
    v_current_hash := NULLIF(btrim(COALESCE(v_row.summary ->> 'dataHash', '')), '');

    -- Check hash CAS divergence BEFORE 3s cooldown so diverged clients merge immediately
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

  -- Never allow p_force to steal an active unexpired upload lease
  IF v_has_lease AND v_lease.expires_at > v_now THEN
    v_wait_sec := GREATEST(1, CEIL(EXTRACT(EPOCH FROM (v_lease.expires_at - v_now)))::INTEGER);
    RETURN jsonb_build_object(
      'ok', false,
      'code', 'LEASE_BUSY',
      'retry_after_seconds', LEAST(60, v_wait_sec)
    );
  END IF;

  -- An expired uncleaned lease proves a prior upload may have written Storage without committing metadata
  IF v_has_lease
     AND v_lease.expires_at <= v_now
     AND NOT COALESCE(p_force, false)
     AND p_ack_drift_token IS DISTINCT FROM v_lease.lease_token THEN
    RETURN jsonb_build_object(
      'ok', false,
      'code', 'CONFLICT',
      'uncommitted_drift', true,
      'drift_token', v_lease.lease_token,
      'current_hash', v_current_hash,
      'current_version', CASE WHEN v_has_row THEN v_row.version ELSE 0 END,
      'updated_at', CASE WHEN v_has_row THEN v_row.updated_at ELSE NULL END,
      'summary', CASE WHEN v_has_row THEN v_row.summary ELSE NULL END
    );
  END IF;

  -- Enforce 3-second per-user cooldown before issuing a new upload lease
  IF v_has_row AND v_row.updated_at IS NOT NULL AND v_now - v_row.updated_at < interval '3 seconds' THEN
    v_wait_sec := GREATEST(1, CEIL(EXTRACT(EPOCH FROM ((v_row.updated_at + interval '3 seconds') - v_now)))::INTEGER);
    RETURN jsonb_build_object(
      'ok', false,
      'code', 'RATE_LIMITED',
      'retry_after_seconds', v_wait_sec,
      'current_version', v_row.version,
      'updated_at', v_row.updated_at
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
    v_now + interval '60 seconds',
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
    'expires_in_seconds', 60,
    'current_version', CASE WHEN v_has_row THEN v_row.version ELSE 0 END,
    'current_hash', v_current_hash,
    'is_legacy_v1', v_is_legacy
  );
END;
$$;

REVOKE ALL ON FUNCTION public.prepare_user_backup_upload(TEXT, BOOLEAN, UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.prepare_user_backup_upload(TEXT, BOOLEAN, UUID) TO authenticated;

CREATE OR REPLACE FUNCTION public.release_user_backup_lease(
  p_lease_token UUID
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := (SELECT auth.uid());
  v_deleted BOOLEAN := false;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  IF p_lease_token IS NULL THEN
    RETURN jsonb_build_object('ok', true, 'released', false);
  END IF;

  PERFORM pg_advisory_xact_lock(hashtext('user_backup:' || v_uid::text));

  DELETE FROM public._user_backup_leases
  WHERE user_id = v_uid
    AND lease_token = p_lease_token;
  v_deleted := FOUND;

  RETURN jsonb_build_object('ok', true, 'released', v_deleted);
END;
$$;

REVOKE ALL ON FUNCTION public.release_user_backup_lease(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.release_user_backup_lease(UUID) TO authenticated;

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

-- ------------------------------------------------------------------------------
-- 2. [P1-1] Revoke Direct PostgREST Writes on passages/questions & exams INSERT
--    + Add Rate-Limited admin_request_exam_delete() + approve_upload Upper Bounds
-- ------------------------------------------------------------------------------
DROP POLICY IF EXISTS "Admins can insert passages" ON public.passages;
DROP POLICY IF EXISTS "Admins can update passages" ON public.passages;
DROP POLICY IF EXISTS "Admins can delete passages" ON public.passages;
DROP POLICY IF EXISTS "Admins can manage passages" ON public.passages;
REVOKE INSERT, UPDATE, DELETE ON public.passages FROM anon, authenticated;

DROP POLICY IF EXISTS "Admins can insert questions" ON public.questions;
DROP POLICY IF EXISTS "Admins can update questions" ON public.questions;
DROP POLICY IF EXISTS "Admins can delete questions" ON public.questions;
DROP POLICY IF EXISTS "Admins can manage questions" ON public.questions;
REVOKE INSERT, UPDATE, DELETE ON public.questions FROM anon, authenticated;

DROP POLICY IF EXISTS "Admins can insert exams" ON public.exams;
REVOKE INSERT ON public.exams FROM anon, authenticated;

DROP POLICY IF EXISTS "Admins can update exams" ON public.exams;
DROP POLICY IF EXISTS "Super admins can update exams" ON public.exams;
CREATE POLICY "Super admins can update exams" ON public.exams
    FOR UPDATE TO authenticated
    USING (public.is_super_admin())
    WITH CHECK (public.is_super_admin());

CREATE OR REPLACE FUNCTION public.admin_request_exam_delete(p_exam_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_uid UUID := (SELECT auth.uid());
    v_now TIMESTAMPTZ := clock_timestamp();
    v_exam RECORD;
    v_hits INT := 0;
BEGIN
    IF NOT public.is_admin() OR v_uid IS NULL THEN
        RAISE EXCEPTION '权限不足：仅管理员可申请删除试卷。';
    END IF;

    IF p_exam_id IS NULL THEN
        RAISE EXCEPTION '试卷 ID 不能为空。';
    END IF;

    -- Per-admin rate limit: max 5 delete requests per hour (super_admin exempt)
    IF NOT public.is_super_admin() THEN
        INSERT INTO public._security_rate_limits (bucket_key, window_start, hit_count)
        VALUES ('admin_req_delete:' || v_uid::text, v_now, 1)
        ON CONFLICT (bucket_key) DO UPDATE
        SET window_start = CASE
                WHEN public._security_rate_limits.window_start < (v_now - interval '1 hour') THEN v_now
                ELSE public._security_rate_limits.window_start
            END,
            hit_count = CASE
                WHEN public._security_rate_limits.window_start < (v_now - interval '1 hour') THEN 1
                ELSE public._security_rate_limits.hit_count + 1
            END
        RETURNING hit_count INTO v_hits;

        IF v_hits > 5 THEN
            RAISE EXCEPTION '申请过于频繁：每小时最多提交 5 次删卷申请，请稍后再试。';
        END IF;
    END IF;

    SELECT id, approval_status, is_published INTO v_exam
    FROM public.exams
    WHERE id = p_exam_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION '未找到指定试卷 (id=%)。', p_exam_id;
    END IF;

    IF COALESCE(v_exam.approval_status, '') <> 'approved' THEN
        RAISE EXCEPTION '状态冲突：仅已审核（approved）状态的试卷支持提交删除申请（当前: %）。', v_exam.approval_status;
    END IF;

    UPDATE public.exams
    SET approval_status = 'pending_delete'
    WHERE id = p_exam_id;

    RETURN jsonb_build_object(
        'success', true,
        'exam_id', p_exam_id,
        'approval_status', 'pending_delete'
    );
END;
$$;

REVOKE ALL ON FUNCTION public.admin_request_exam_delete(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_request_exam_delete(UUID) TO authenticated;

CREATE OR REPLACE FUNCTION public.super_admin_handle_approval(exam_id UUID, action_type TEXT)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_exam RECORD;
    v_passage_count INT := 0;
    v_question_count INT := 0;
BEGIN
    IF NOT public.is_super_admin() THEN
        RAISE EXCEPTION '权限不足：仅超级管理员可审批试卷。';
    END IF;

    IF exam_id IS NULL THEN
        RAISE EXCEPTION '试卷 ID 不能为空。';
    END IF;

    SELECT id, approval_status, is_published INTO v_exam
    FROM public.exams
    WHERE id = exam_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION '未找到指定试卷 (id=%)。', exam_id;
    END IF;

    IF action_type = 'approve_upload' THEN
        IF v_exam.approval_status <> 'pending_upload' THEN
            RAISE EXCEPTION '状态冲突：仅 pending_upload 状态允许执行 approve_upload（当前: %）。', v_exam.approval_status;
        END IF;
        SELECT count(*)::INT INTO v_passage_count FROM public.passages WHERE public.passages.exam_id = super_admin_handle_approval.exam_id;
        SELECT count(*)::INT INTO v_question_count FROM public.questions WHERE public.questions.exam_id = super_admin_handle_approval.exam_id;
        IF v_passage_count < 1 OR v_passage_count > 50 OR v_question_count < 1 OR v_question_count > 500 THEN
            RAISE EXCEPTION '审批拦截：待发布试卷须包含 1-50 篇阅读材料且 1-500 道试题（当前 % 篇 / % 题）。', v_passage_count, v_question_count;
        END IF;
        UPDATE public.exams
        SET approval_status = 'approved', is_published = true
        WHERE id = exam_id;
    ELSIF action_type = 'reject_upload' THEN
        IF v_exam.approval_status <> 'pending_upload' THEN
            RAISE EXCEPTION '状态冲突：仅 pending_upload 状态允许执行 reject_upload（当前: %）。', v_exam.approval_status;
        END IF;
        UPDATE public.exams
        SET approval_status = 'rejected', is_published = false
        WHERE id = exam_id;
        UPDATE public.exam_edit_requests
        SET status = 'rejected',
            reviewed_by = (select auth.uid()),
            review_note = '关联试卷上传被驳回，自动关闭关联提案',
            reviewed_at = now(),
            proposed_payload = '{}'::jsonb,
            proposed_hash = '',
            updated_at = now()
        WHERE public.exam_edit_requests.exam_id = super_admin_handle_approval.exam_id
          AND status = 'pending';
    ELSIF action_type = 'approve_delete' THEN
        IF v_exam.approval_status <> 'pending_delete' THEN
            RAISE EXCEPTION '状态冲突：仅 pending_delete 状态允许执行 approve_delete（当前: %）。', v_exam.approval_status;
        END IF;
        DELETE FROM public.exams WHERE id = exam_id;
    ELSIF action_type = 'reject_delete' THEN
        IF v_exam.approval_status <> 'pending_delete' THEN
            RAISE EXCEPTION '状态冲突：仅 pending_delete 状态允许执行 reject_delete（当前: %）。', v_exam.approval_status;
        END IF;
        UPDATE public.exams
        SET approval_status = 'approved'
        WHERE id = exam_id;
    ELSE
        RAISE EXCEPTION '未知的审批操作类型: %', action_type;
    END IF;

    RETURN true;
END;
$$;

REVOKE ALL ON FUNCTION public.super_admin_handle_approval(UUID, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.super_admin_handle_approval(UUID, TEXT) TO authenticated;

-- ------------------------------------------------------------------------------
-- 3. [P1-2] Password Reset Anti-Pre-Planting Verification Code, 24h TTL & Quota Isolation
-- ------------------------------------------------------------------------------
ALTER TABLE public.password_reset_requests
    ADD COLUMN IF NOT EXISTS request_source TEXT NOT NULL DEFAULT 'unauthenticated',
    ADD COLUMN IF NOT EXISTS verification_code TEXT,
    ADD COLUMN IF NOT EXISTS expires_at TIMESTAMPTZ;

DO $$
DECLARE
    v_con_name TEXT;
BEGIN
    -- Widen status check constraint idempotently to allow 'expired'
    FOR v_con_name IN
        SELECT c.conname
        FROM pg_constraint c
        WHERE c.conrelid = 'public.password_reset_requests'::regclass
          AND c.contype = 'c'
          AND pg_get_constraintdef(c.oid) LIKE '%status%'
    LOOP
        EXECUTE format('ALTER TABLE public.password_reset_requests DROP CONSTRAINT IF EXISTS %I', v_con_name);
    END LOOP;

    ALTER TABLE public.password_reset_requests
        ADD CONSTRAINT chk_pwd_reset_status
        CHECK (status IN ('pending', 'approved', 'rejected', 'canceled', 'expired'));

    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint
        WHERE conrelid = 'public.password_reset_requests'::regclass
          AND conname = 'chk_pwd_reset_source'
    ) THEN
        ALTER TABLE public.password_reset_requests
            ADD CONSTRAINT chk_pwd_reset_source
            CHECK (request_source IN ('authenticated', 'unauthenticated'));
    END IF;
END $$;

REVOKE SELECT ON public.password_reset_requests FROM PUBLIC, anon, authenticated;
GRANT SELECT (
    id, user_id, username, nickname, role, status,
    created_at, reviewed_at, review_note,
    request_source, verification_code, expires_at
) ON public.password_reset_requests TO authenticated;

CREATE OR REPLACE FUNCTION public._generate_reset_verification_code()
RETURNS TEXT
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
    v_chars CONSTANT TEXT := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    v_bytes BYTEA := extensions.gen_random_bytes(6);
    v_out TEXT := '';
    v_i INT;
    v_idx INT;
BEGIN
    FOR v_i IN 0..5 LOOP
        v_idx := (get_byte(v_bytes, v_i) % length(v_chars)) + 1;
        v_out := v_out || substr(v_chars, v_idx, 1);
    END LOOP;
    RETURN v_out;
END;
$$;

REVOKE ALL ON FUNCTION public._generate_reset_verification_code() FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.submit_unauthenticated_password_reset_request(
    input_username TEXT,
    new_plain_password TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
    v_user RECORD;
    v_hash TEXT;
    v_last_req TIMESTAMPTZ;
    v_daily_count INT := 0;
    v_has_pending BOOLEAN := false;
    v_now TIMESTAMPTZ := clock_timestamp();
    v_global_hits INT := 0;
    v_code TEXT := public._generate_reset_verification_code();
    v_uniform_msg TEXT := '若该账号符合条件，已受理密码重置申请（24 小时内有效）。请向超级管理员提供下方 6 位核验码核对审批，切勿泄露给他人。';
BEGIN
    input_username := trim(COALESCE(input_username, ''));
    IF length(input_username) = 0 THEN
        RAISE EXCEPTION '请输入账号用户名。';
    END IF;

    IF new_plain_password IS NULL
       OR length(new_plain_password) < 6
       OR octet_length(new_plain_password) > 72 THEN
        RAISE EXCEPTION '新密码长度须为 6 位以上且不超过 72 字节。';
    END IF;

    IF length(input_username) > 64 THEN
        RETURN jsonb_build_object(
            'success', true,
            'verification_code', v_code,
            'expires_in_hours', 24,
            'message', v_uniform_msg
        );
    END IF;

    IF NOT (pg_try_advisory_xact_lock(79192831, 1) OR pg_try_advisory_xact_lock(79192831, 2)) THEN
        RAISE EXCEPTION '当前密码重置请求繁忙，请稍后再试。';
    END IF;

    INSERT INTO public._security_rate_limits (bucket_key, window_start, hit_count)
    VALUES ('unauth_pwd_reset', v_now, 1)
    ON CONFLICT (bucket_key) DO UPDATE
    SET window_start = CASE
            WHEN public._security_rate_limits.window_start < (v_now - interval '60 seconds') THEN v_now
            ELSE public._security_rate_limits.window_start
        END,
        hit_count = CASE
            WHEN public._security_rate_limits.window_start < (v_now - interval '60 seconds') THEN 1
            ELSE public._security_rate_limits.hit_count + 1
        END
    RETURNING hit_count INTO v_global_hits;

    IF v_global_hits > 15 THEN
        RAISE EXCEPTION '当前密码重置请求过于频繁，请 1 分钟后再试。';
    END IF;

    v_hash := extensions.crypt(new_plain_password, extensions.gen_salt('bf', 10));

    SELECT id, username, nickname, role INTO v_user
    FROM public.profiles
    WHERE lower(username) = lower(input_username)
    ORDER BY created_at ASC
    LIMIT 1
    FOR UPDATE;

    IF NOT FOUND OR v_user.role = 'super_admin' THEN
        RETURN jsonb_build_object(
            'success', true,
            'verification_code', v_code,
            'expires_in_hours', 24,
            'message', v_uniform_msg
        );
    END IF;

    -- Auto-expire stale unauthenticated pending requests (>24h) before checking pending state
    UPDATE public.password_reset_requests
    SET status = 'expired',
        review_note = '未登录改密申请超过 24 小时已自动失效',
        requested_encrypted_password = ''
    WHERE user_id = v_user.id
      AND status = 'pending'
      AND expires_at IS NOT NULL
      AND expires_at < v_now;

    SELECT EXISTS (
        SELECT 1 FROM public.password_reset_requests
        WHERE user_id = v_user.id AND status = 'pending'
    ) INTO v_has_pending;

    IF v_has_pending THEN
        RETURN jsonb_build_object(
            'success', true,
            'verification_code', v_code,
            'expires_in_hours', 24,
            'message', v_uniform_msg
        );
    END IF;

    SELECT max(created_at) INTO v_last_req
    FROM public.password_reset_requests
    WHERE user_id = v_user.id
      AND request_source = 'unauthenticated';

    IF v_last_req IS NOT NULL AND (v_now - v_last_req) < interval '60 seconds' THEN
        RETURN jsonb_build_object(
            'success', true,
            'verification_code', v_code,
            'expires_in_hours', 24,
            'message', v_uniform_msg
        );
    END IF;

    SELECT count(*)::INT INTO v_daily_count
    FROM public.password_reset_requests
    WHERE user_id = v_user.id
      AND request_source = 'unauthenticated'
      AND created_at > now() - interval '24 hours';

    IF v_daily_count >= 5 THEN
        RETURN jsonb_build_object(
            'success', true,
            'verification_code', v_code,
            'expires_in_hours', 24,
            'message', v_uniform_msg
        );
    END IF;

    INSERT INTO public.password_reset_requests (
        user_id, username, nickname, role,
        requested_encrypted_password, status,
        request_source, verification_code, expires_at
    ) VALUES (
        v_user.id, v_user.username, v_user.nickname, v_user.role,
        v_hash, 'pending',
        'unauthenticated', v_code, v_now + interval '24 hours'
    );

    RETURN jsonb_build_object(
        'success', true,
        'verification_code', v_code,
        'expires_in_hours', 24,
        'message', v_uniform_msg
    );
END;
$$;

REVOKE ALL ON FUNCTION public.submit_unauthenticated_password_reset_request(TEXT, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.submit_unauthenticated_password_reset_request(TEXT, TEXT) TO anon, authenticated;

CREATE OR REPLACE FUNCTION public.submit_password_reset_request(new_plain_password TEXT)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
    v_uid UUID := (SELECT auth.uid());
    v_user RECORD;
    v_hash TEXT;
    v_last_req TIMESTAMPTZ;
    v_daily_count INT := 0;
BEGIN
    IF v_uid IS NULL THEN
        RAISE EXCEPTION '未检测到有效登录状态，请先登录。';
    END IF;

    IF new_plain_password IS NULL
       OR length(new_plain_password) < 6
       OR octet_length(new_plain_password) > 72 THEN
        RAISE EXCEPTION '新密码长度须为 6 位以上且不超过 72 字节。';
    END IF;

    SELECT id, username, nickname, role INTO v_user
    FROM public.profiles
    WHERE id = v_uid
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION '未找到当前用户档案。';
    END IF;

    IF v_user.role = 'super_admin' THEN
        RAISE EXCEPTION '超级管理员请在个人中心直接修改密码，无需提交审批。';
    END IF;

    -- Scope cooldown & 24h cap exclusively to authenticated self-requests (immune to anon spam)
    SELECT max(created_at) INTO v_last_req
    FROM public.password_reset_requests
    WHERE user_id = v_uid
      AND request_source = 'authenticated';

    IF v_last_req IS NOT NULL AND (clock_timestamp() - v_last_req) < interval '60 seconds' THEN
        RAISE EXCEPTION '您刚刚已提交过改密申请，请 60 秒后再试。';
    END IF;

    SELECT count(*)::INT INTO v_daily_count
    FROM public.password_reset_requests
    WHERE user_id = v_uid
      AND request_source = 'authenticated'
      AND created_at > now() - interval '24 hours';

    IF v_daily_count >= 5 THEN
        RAISE EXCEPTION '24 小时内改密申请次数已达上限（5 次），请联系超级管理员处理。';
    END IF;

    v_hash := extensions.crypt(new_plain_password, extensions.gen_salt('bf', 10));

    UPDATE public.password_reset_requests
    SET status = 'canceled',
        review_note = '用户本人登录态重新提交了改密申请',
        requested_encrypted_password = ''
    WHERE user_id = v_uid AND status = 'pending';

    INSERT INTO public.password_reset_requests (
        user_id, username, nickname, role,
        requested_encrypted_password, status,
        request_source, verification_code, expires_at
    ) VALUES (
        v_uid, v_user.username, v_user.nickname, v_user.role,
        v_hash, 'pending',
        'authenticated', NULL, NULL
    );

    RETURN jsonb_build_object(
        'success', true,
        'message', '已成功提交改密申请！请等待超级管理员审批，审批通过后即可使用新密码。'
    );
END;
$$;

REVOKE ALL ON FUNCTION public.submit_password_reset_request(TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.submit_password_reset_request(TEXT) TO authenticated;

CREATE OR REPLACE FUNCTION public.super_admin_review_password_reset(
    request_id UUID,
    approve BOOLEAN,
    note TEXT DEFAULT NULL::TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
    v_req RECORD;
    v_target_role TEXT;
BEGIN
    IF NOT public.is_super_admin() THEN
        RAISE EXCEPTION '权限不足：仅超级管理员有权审批改密申请。';
    END IF;

    IF approve IS NULL THEN
        RAISE EXCEPTION '审批决定 approve 不能为空。';
    END IF;

    SELECT * INTO v_req
    FROM public.password_reset_requests
    WHERE id = request_id AND status = 'pending'
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION '未找到对应的待审批改密申请或该申请已被处理。';
    END IF;

    IF v_req.expires_at IS NOT NULL AND v_req.expires_at < now() THEN
        UPDATE public.password_reset_requests
        SET status = 'expired',
            reviewed_at = now(),
            reviewed_by = (SELECT auth.uid()),
            review_note = '未登录改密申请超过 24 小时已自动失效',
            requested_encrypted_password = ''
        WHERE id = request_id;

        IF approve THEN
            RAISE EXCEPTION '该未登录改密申请已超过 24 小时自动失效，请让用户重新提交并核对新核验码。';
        END IF;

        RETURN jsonb_build_object(
            'success', true,
            'message', '该申请已超过 24 小时，已归档为自动过期。'
        );
    END IF;

    IF approve THEN
        SELECT role INTO v_target_role FROM public.profiles WHERE id = v_req.user_id;
        IF v_target_role = 'super_admin' THEN
            RAISE EXCEPTION '安全策略拦截：禁止通过审批队列修改超级管理员密码。';
        END IF;

        IF v_req.requested_encrypted_password IS NULL OR length(v_req.requested_encrypted_password) < 20 THEN
            RAISE EXCEPTION '申请密文无效，请让用户重新提交。';
        END IF;

        UPDATE auth.users
        SET encrypted_password = v_req.requested_encrypted_password,
            updated_at = now()
        WHERE id = v_req.user_id;

        UPDATE public.password_reset_requests
        SET status = 'approved',
            reviewed_at = now(),
            reviewed_by = (SELECT auth.uid()),
            review_note = COALESCE(note, '超级管理员审批通过'),
            requested_encrypted_password = ''
        WHERE id = request_id;

        RETURN jsonb_build_object(
            'success', true,
            'message', '已成功批准该改密申请，新密码已正式生效！'
        );
    ELSE
        UPDATE public.password_reset_requests
        SET status = 'rejected',
            reviewed_at = now(),
            reviewed_by = (SELECT auth.uid()),
            review_note = COALESCE(note, '管理员驳回申请'),
            requested_encrypted_password = ''
        WHERE id = request_id;

        RETURN jsonb_build_object(
            'success', true,
            'message', '已驳回该改密申请。'
        );
    END IF;
END;
$$;

REVOKE ALL ON FUNCTION public.super_admin_review_password_reset(UUID, BOOLEAN, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.super_admin_review_password_reset(UUID, BOOLEAN, TEXT) TO authenticated;

-- ------------------------------------------------------------------------------
-- 4. [P1-3] Strict JSONB Type, Length & Options Schema Validation
-- ------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public._validate_exam_payload_uuids(
    p_exam_id UUID,
    p_payload JSONB,
    p_allow_missing_ids BOOLEAN DEFAULT false
)
RETURNS VOID
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
    v_allow_missing BOOLEAN := COALESCE(p_allow_missing_ids, false);

    v_raw_num TEXT;
    v_year INT;
    v_exam_type TEXT;
    v_duration INT;
    v_total_score NUMERIC(5,2);
    v_pass_score NUMERIC(5,2);

    v_p JSONB;
    v_p_ord INT;
    v_raw_p_id TEXT;
    v_p_uuid UUID;
    v_seen_p_ids UUID[] := ARRAY[]::UUID[];
    v_p_section_type TEXT;

    v_q JSONB;
    v_q_ord INT;
    v_raw_q_id TEXT;
    v_q_uuid UUID;
    v_seen_q_ids UUID[] := ARRAY[]::UUID[];
    v_q_type TEXT;
    v_q_stem TEXT;
    v_q_correct TEXT;
    v_q_points NUMERIC(5,2);
    v_opt JSONB;
    v_opt_ord INT;

    v_total_questions INT := 0;
    v_passage_count INT := 0;
BEGIN
    IF p_payload IS NULL OR jsonb_typeof(p_payload) <> 'object' THEN
        RAISE EXCEPTION '提交的试卷数据必须为有效 JSON 对象。';
    END IF;

    IF octet_length(p_payload::text) > 2097152 THEN
        RAISE EXCEPTION '试卷载荷大小超出 2MB 安全上限。';
    END IF;

    -- Strict string-type guards on top-level text fields
    IF (p_payload ? 'title') AND jsonb_typeof(p_payload->'title') <> 'null' THEN
        IF jsonb_typeof(p_payload->'title') <> 'string' THEN
            RAISE EXCEPTION '试卷标题 title 必须为字符串类型。';
        END IF;
        IF length(trim(p_payload->>'title')) > 300 THEN
            RAISE EXCEPTION '试卷标题 title 长度不能超过 300 字符。';
        END IF;
    END IF;

    IF (p_payload ? 'category_id') AND jsonb_typeof(p_payload->'category_id') <> 'null' THEN
        IF jsonb_typeof(p_payload->'category_id') <> 'string' THEN
            RAISE EXCEPTION '试卷科目分类 category_id 必须为字符串类型。';
        END IF;
    END IF;

    IF (p_payload ? 'exam_type') AND jsonb_typeof(p_payload->'exam_type') <> 'null' THEN
        IF jsonb_typeof(p_payload->'exam_type') <> 'string' THEN
            RAISE EXCEPTION '试卷类型 exam_type 必须为字符串类型。';
        END IF;
    END IF;

    IF (p_payload ? 'year') THEN
        IF jsonb_typeof(p_payload->'year') NOT IN ('number', 'string', 'null') THEN
            RAISE EXCEPTION '试卷年份 year 类型不合法。';
        END IF;
        v_raw_num := NULLIF(trim(COALESCE(p_payload->>'year', '')), '');
        IF v_raw_num IS NOT NULL THEN
            IF v_raw_num !~ '^\d{4}$' THEN
                RAISE EXCEPTION '试卷年份 year 格式不合法: %', v_raw_num;
            END IF;
            v_year := v_raw_num::INT;
            IF v_year < 1900 OR v_year > 2100 THEN
                RAISE EXCEPTION '试卷年份 year 必须在 1900 至 2100 之间。';
            END IF;
        END IF;
    END IF;

    v_exam_type := COALESCE(NULLIF(trim(COALESCE(p_payload->>'exam_type', '')), ''), 'real');
    IF v_exam_type NOT IN ('real', 'mock') THEN
        RAISE EXCEPTION '试卷类型 exam_type 必须为 real 或 mock。';
    END IF;

    IF (p_payload ? 'duration_minutes') AND jsonb_typeof(p_payload->'duration_minutes') NOT IN ('number', 'string', 'null') THEN
        RAISE EXCEPTION '考试时长 duration_minutes 类型不合法。';
    END IF;
    v_raw_num := NULLIF(trim(COALESCE(p_payload->>'duration_minutes', '')), '');
    IF v_raw_num IS NOT NULL THEN
        IF v_raw_num !~ '^\d{1,4}$' THEN
            RAISE EXCEPTION '考试时长 duration_minutes 格式不合法: %', v_raw_num;
        END IF;
        v_duration := v_raw_num::INT;
        IF v_duration <= 0 OR v_duration > 600 THEN
            RAISE EXCEPTION '考试时长 duration_minutes 必须在 1 至 600 分钟之间。';
        END IF;
    END IF;

    IF (p_payload ? 'total_score') AND jsonb_typeof(p_payload->'total_score') NOT IN ('number', 'string', 'null') THEN
        RAISE EXCEPTION '试卷总分 total_score 类型不合法。';
    END IF;
    v_raw_num := NULLIF(trim(COALESCE(p_payload->>'total_score', '')), '');
    IF v_raw_num IS NOT NULL THEN
        IF v_raw_num !~ '^\d{1,3}(\.\d{1,2})?$' THEN
            RAISE EXCEPTION '试卷总分 total_score 格式不合法或超出上限: %', v_raw_num;
        END IF;
        v_total_score := v_raw_num::NUMERIC(5,2);
    ELSE
        v_total_score := 60.00;
    END IF;
    IF v_total_score <= 0 OR v_total_score > 999.99 THEN
        RAISE EXCEPTION '试卷总分 total_score 必须在 0 至 999.99 之间。';
    END IF;

    IF (p_payload ? 'pass_score') AND jsonb_typeof(p_payload->'pass_score') NOT IN ('number', 'string', 'null') THEN
        RAISE EXCEPTION '及格线 pass_score 类型不合法。';
    END IF;
    v_raw_num := NULLIF(trim(COALESCE(p_payload->>'pass_score', '')), '');
    IF v_raw_num IS NOT NULL THEN
        IF v_raw_num !~ '^\d{1,3}(\.\d{1,2})?$' THEN
            RAISE EXCEPTION '及格线 pass_score 格式不合法或超出上限: %', v_raw_num;
        END IF;
        v_pass_score := v_raw_num::NUMERIC(5,2);
    ELSE
        v_pass_score := 36.00;
    END IF;
    IF v_pass_score < 0 OR v_pass_score > v_total_score THEN
        RAISE EXCEPTION '及格线 pass_score 必须在 0 至总分 (%) 之间。', v_total_score;
    END IF;

    IF jsonb_typeof(p_payload->'passages') <> 'array' THEN
        RAISE EXCEPTION 'passages 字段必须为 JSON 数组。';
    END IF;

    v_passage_count := jsonb_array_length(p_payload->'passages');
    IF v_passage_count < 1 OR v_passage_count > 50 THEN
        RAISE EXCEPTION '单套试卷篇章数量必须在 1 至 50 篇之间（当前: %）。', v_passage_count;
    END IF;

    FOR v_p, v_p_ord IN
        SELECT elem, ord::INT
        FROM jsonb_array_elements(p_payload->'passages') WITH ORDINALITY AS t(elem, ord)
    LOOP
        IF jsonb_typeof(v_p) <> 'object' THEN
            RAISE EXCEPTION '第 % 个篇章格式必须为 JSON 对象。', v_p_ord;
        END IF;

        IF (v_p ? 'title') AND jsonb_typeof(v_p->'title') <> 'null' THEN
            IF jsonb_typeof(v_p->'title') <> 'string' THEN
                RAISE EXCEPTION '第 % 个篇章的 title 必须为字符串类型。', v_p_ord;
            END IF;
            IF length(v_p->>'title') > 300 THEN
                RAISE EXCEPTION '第 % 个篇章的 title 长度不能超过 300 字符。', v_p_ord;
            END IF;
        END IF;

        IF (v_p ? 'content') AND jsonb_typeof(v_p->'content') <> 'null' THEN
            IF jsonb_typeof(v_p->'content') <> 'string' THEN
                RAISE EXCEPTION '第 % 个篇章的 content 必须为字符串类型。', v_p_ord;
            END IF;
            IF octet_length(v_p->>'content') > 524288 THEN
                RAISE EXCEPTION '第 % 个篇章的正文大小超出 512KB 上限。', v_p_ord;
            END IF;
        END IF;

        IF (v_p ? 'section_type') AND jsonb_typeof(v_p->'section_type') <> 'null' AND jsonb_typeof(v_p->'section_type') <> 'string' THEN
            RAISE EXCEPTION '第 % 个篇章的 section_type 必须为字符串类型。', v_p_ord;
        END IF;

        v_p_section_type := COALESCE(NULLIF(trim(COALESCE(v_p->>'section_type', '')), ''), 'reading');
        IF v_p_section_type NOT IN ('reading', 'cloze', 'single') THEN
            RAISE EXCEPTION '第 % 个篇章的 section_type 不合法: %', v_p_ord, v_p_section_type;
        END IF;

        v_raw_num := NULLIF(trim(COALESCE(v_p->>'sort_order', '')), '');
        IF v_raw_num IS NOT NULL AND v_raw_num !~ '^\d{1,5}$' THEN
            RAISE EXCEPTION '第 % 个篇章的 sort_order 必须为 0 至 99999 的整数: %', v_p_ord, v_raw_num;
        END IF;

        IF (v_p ? 'id') AND jsonb_typeof(v_p->'id') <> 'null' AND jsonb_typeof(v_p->'id') <> 'string' THEN
            RAISE EXCEPTION '第 % 个篇章的 id 必须为字符串类型。', v_p_ord;
        END IF;

        v_raw_p_id := NULLIF(trim(COALESCE(v_p->>'id', '')), '');
        IF v_raw_p_id IS NOT NULL THEN
            IF v_raw_p_id !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' THEN
                RAISE EXCEPTION '第 % 个篇章包含非法 UUID: %', v_p_ord, v_raw_p_id;
            END IF;
            v_p_uuid := v_raw_p_id::UUID;
            IF v_p_uuid = ANY(v_seen_p_ids) THEN
                RAISE EXCEPTION '检测到重复的篇章 ID: %', v_p_uuid;
            END IF;

            IF p_exam_id IS NOT NULL THEN
                IF v_allow_missing THEN
                    IF EXISTS (
                        SELECT 1 FROM public.passages p
                        WHERE p.id = v_p_uuid AND p.exam_id <> p_exam_id
                    ) THEN
                        RAISE EXCEPTION '安全校验拦截：篇章 ID % 属于其他试卷，禁止跨卷恢复。', v_p_uuid;
                    END IF;
                ELSE
                    IF NOT EXISTS (
                        SELECT 1 FROM public.passages p
                        WHERE p.id = v_p_uuid AND p.exam_id = p_exam_id
                    ) THEN
                        RAISE EXCEPTION '安全校验拦截：篇章 ID % 不属于当前试卷。', v_p_uuid;
                    END IF;
                END IF;
            END IF;

            v_seen_p_ids := array_append(v_seen_p_ids, v_p_uuid);
        END IF;

        IF (v_p ? 'questions') AND jsonb_typeof(v_p->'questions') <> 'null' THEN
            IF jsonb_typeof(v_p->'questions') <> 'array' THEN
                RAISE EXCEPTION '第 % 个篇章的 questions 必须为 JSON 数组。', v_p_ord;
            END IF;

            v_total_questions := v_total_questions + jsonb_array_length(v_p->'questions');
            IF v_total_questions > 500 THEN
                RAISE EXCEPTION '单套试卷题目总数不得超过 500 题。';
            END IF;

            FOR v_q, v_q_ord IN
                SELECT elem, ord::INT
                FROM jsonb_array_elements(v_p->'questions') WITH ORDINALITY AS t(elem, ord)
            LOOP
                IF jsonb_typeof(v_q) <> 'object' THEN
                    RAISE EXCEPTION '第 % 个篇章第 % 题格式必须为 JSON 对象。', v_p_ord, v_q_ord;
                END IF;

                IF jsonb_typeof(v_q->'stem') <> 'string' THEN
                    RAISE EXCEPTION '第 % 个篇章第 % 题的题干 stem 必须为字符串。', v_p_ord, v_q_ord;
                END IF;
                v_q_stem := trim(v_q->>'stem');
                IF length(v_q_stem) = 0 OR octet_length(v_q_stem) > 32768 THEN
                    RAISE EXCEPTION '第 % 个篇章第 % 题题干 stem 不能为空且不得超过 32KB。', v_p_ord, v_q_ord;
                END IF;

                IF jsonb_typeof(v_q->'options') <> 'array'
                   OR jsonb_array_length(v_q->'options') < 1
                   OR jsonb_array_length(v_q->'options') > 26 THEN
                    RAISE EXCEPTION '第 % 个篇章第 % 题的 options 必须为 1 至 26 项的 JSON 数组。', v_p_ord, v_q_ord;
                END IF;

                IF octet_length((v_q->'options')::text) > 65536 THEN
                    RAISE EXCEPTION '第 % 个篇章第 % 题的 options 载荷超出 64KB 上限。', v_p_ord, v_q_ord;
                END IF;

                FOR v_opt, v_opt_ord IN
                    SELECT elem, ord::INT
                    FROM jsonb_array_elements(v_q->'options') WITH ORDINALITY AS o(elem, ord)
                LOOP
                    IF jsonb_typeof(v_opt) <> 'object'
                       OR jsonb_typeof(v_opt->'key') <> 'string'
                       OR jsonb_typeof(v_opt->'text') <> 'string'
                       OR length(trim(v_opt->>'key')) = 0
                       OR length(trim(v_opt->>'key')) > 16
                       OR octet_length(v_opt::text) > 8192 THEN
                        RAISE EXCEPTION '第 % 个篇章第 % 题的第 % 个选项格式不合法（须含字符串 key 与 text）。', v_p_ord, v_q_ord, v_opt_ord;
                    END IF;
                END LOOP;

                IF jsonb_typeof(v_q->'correct_answer') <> 'string' THEN
                    RAISE EXCEPTION '第 % 个篇章第 % 题的 correct_answer 必须为字符串。', v_p_ord, v_q_ord;
                END IF;
                v_q_correct := trim(v_q->>'correct_answer');
                IF length(v_q_correct) = 0 OR length(v_q_correct) > 256 THEN
                    RAISE EXCEPTION '第 % 个篇章第 % 题正确答案 correct_answer 不能为空且不得超过 256 字符。', v_p_ord, v_q_ord;
                END IF;

                IF (v_q ? 'explanation') AND jsonb_typeof(v_q->'explanation') <> 'null' THEN
                    IF jsonb_typeof(v_q->'explanation') <> 'string' THEN
                        RAISE EXCEPTION '第 % 个篇章第 % 题的解析 explanation 必须为字符串。', v_p_ord, v_q_ord;
                    END IF;
                    IF octet_length(v_q->>'explanation') > 131072 THEN
                        RAISE EXCEPTION '第 % 个篇章第 % 题的解析 explanation 超出 128KB 上限。', v_p_ord, v_q_ord;
                    END IF;
                END IF;

                IF (v_q ? 'q_type') AND jsonb_typeof(v_q->'q_type') <> 'null' AND jsonb_typeof(v_q->'q_type') <> 'string' THEN
                    RAISE EXCEPTION '第 % 个篇章第 % 题的 q_type 必须为字符串。', v_p_ord, v_q_ord;
                END IF;
                v_q_type := COALESCE(NULLIF(trim(COALESCE(v_q->>'q_type', '')), ''), 'reading_item');
                IF v_q_type NOT IN ('choice', 'cloze_item', 'reading_item') THEN
                    RAISE EXCEPTION '第 % 个篇章第 % 题的 q_type 不合法: %', v_p_ord, v_q_ord, v_q_type;
                END IF;

                v_raw_num := NULLIF(trim(COALESCE(v_q->>'points', '')), '');
                IF v_raw_num IS NOT NULL THEN
                    IF v_raw_num !~ '^\d{1,3}(\.\d{1,2})?$' THEN
                        RAISE EXCEPTION '第 % 个篇章第 % 题分值 points 格式不合法: %', v_p_ord, v_q_ord, v_raw_num;
                    END IF;
                    v_q_points := v_raw_num::NUMERIC(5,2);
                    IF v_q_points < 0 OR v_q_points > 999.99 THEN
                        RAISE EXCEPTION '第 % 个篇章第 % 题分值 points 必须在 0 至 999.99 之间。', v_p_ord, v_q_ord;
                    END IF;
                END IF;

                v_raw_num := NULLIF(trim(COALESCE(v_q->>'sort_order', '')), '');
                IF v_raw_num IS NOT NULL AND v_raw_num !~ '^\d{1,5}$' THEN
                    RAISE EXCEPTION '第 % 个篇章第 % 题的 sort_order 必须为 0 至 99999 的整数: %', v_p_ord, v_q_ord, v_raw_num;
                END IF;

                IF (v_q ? 'id') AND jsonb_typeof(v_q->'id') <> 'null' AND jsonb_typeof(v_q->'id') <> 'string' THEN
                    RAISE EXCEPTION '第 % 个篇章第 % 题的 id 必须为字符串。', v_p_ord, v_q_ord;
                END IF;
                v_raw_q_id := NULLIF(trim(COALESCE(v_q->>'id', '')), '');
                IF v_raw_q_id IS NOT NULL THEN
                    IF v_raw_q_id !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' THEN
                        RAISE EXCEPTION '第 % 个篇章第 % 题包含非法 UUID: %', v_p_ord, v_q_ord, v_raw_q_id;
                    END IF;
                    v_q_uuid := v_raw_q_id::UUID;
                    IF v_q_uuid = ANY(v_seen_q_ids) THEN
                        RAISE EXCEPTION '检测到重复的题目 ID: %', v_q_uuid;
                    END IF;

                    IF p_exam_id IS NOT NULL THEN
                        IF v_allow_missing THEN
                            IF EXISTS (
                                SELECT 1 FROM public.questions q
                                WHERE q.id = v_q_uuid AND q.exam_id <> p_exam_id
                            ) THEN
                                RAISE EXCEPTION '安全校验拦截：题目 ID % 属于其他试卷，禁止跨卷恢复。', v_q_uuid;
                            END IF;
                        ELSE
                            IF NOT EXISTS (
                                SELECT 1 FROM public.questions q
                                WHERE q.id = v_q_uuid AND q.exam_id = p_exam_id
                            ) THEN
                                RAISE EXCEPTION '安全校验拦截：题目 ID % 不属于当前试卷。', v_q_uuid;
                            END IF;
                        END IF;
                    END IF;

                    v_seen_q_ids := array_append(v_seen_q_ids, v_q_uuid);
                END IF;
            END LOOP;
        END IF;
    END LOOP;

    IF v_total_questions < 1 THEN
        RAISE EXCEPTION '单套试卷至少需包含 1 道有效题目（当前: 0 题），已拦截清空风险。';
    END IF;
END;
$$;

REVOKE ALL ON FUNCTION public._validate_exam_payload_uuids(UUID, JSONB, BOOLEAN) FROM PUBLIC, anon, authenticated;

-- ------------------------------------------------------------------------------
-- 5. [P2-1] Admin Concurrency Lock Order, Dual-Hash Snapshot Restore,
--    Vault-Before-Cooldown Sync & Profiles Least Privilege
-- ------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.sync_exams_to_cloudflare()
RETURNS TEXT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions, vault
AS $$
DECLARE
    req_id BIGINT;
    v_last_dispatched TIMESTAMPTZ;
    v_now TIMESTAMPTZ := clock_timestamp();
    v_cooldown INTERVAL := interval '60 seconds';
    v_token TEXT;
BEGIN
    IF NOT public.is_super_admin() THEN
        RAISE EXCEPTION '权限不足：仅超级管理员允许手动触发边缘同步。';
    END IF;

    IF current_setting('enway.sync_dispatched_tx', true) = txid_current()::text THEN
        RETURN '已随本次主表事务自动触发边缘同步';
    END IF;

    -- Validate Vault secret BEFORE mutating cooldown timestamp
    SELECT decrypted_secret INTO v_token
    FROM vault.decrypted_secrets
    WHERE name = 'github_dispatch_token'
    LIMIT 1;

    IF v_token IS NULL OR length(v_token) = 0 THEN
        RAISE EXCEPTION 'Supabase Vault 中未找到配置的 github_dispatch_token 密钥凭据。';
    END IF;

    SELECT last_sync_dispatched_at INTO v_last_dispatched
    FROM public.system_settings
    WHERE id = 1
    FOR UPDATE;

    IF v_last_dispatched IS NOT NULL AND (v_now - v_last_dispatched) <= v_cooldown THEN
        RETURN '同步请求已跳过：系统处于 60 秒防抖保护中（已于 ' || to_char(v_last_dispatched, 'HH24:MI:SS') || ' 触发过同步，请勿频繁点击）';
    END IF;

    UPDATE public.system_settings
    SET last_sync_dispatched_at = v_now
    WHERE id = 1;

    SELECT net.http_post(
        url := 'https://api.github.com/repos/en-way/supabase/dispatches',
        body := '{"event_type": "supabase_exam_sync"}'::jsonb,
        headers := jsonb_build_object(
            'Content-Type', 'application/json',
            'Authorization', 'Bearer ' || v_token,
            'User-Agent', 'Supabase-Webhook',
            'Accept', 'application/vnd.github.v3+json'
        )
    ) INTO req_id;

    PERFORM set_config('enway.sync_dispatched_tx', txid_current()::text, true);

    RETURN '已成功向 GitHub Actions 发送构建指令 (Request ID: ' || req_id || ')';
END;
$$;

REVOKE ALL ON FUNCTION public.sync_exams_to_cloudflare() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.sync_exams_to_cloudflare() TO authenticated;

CREATE OR REPLACE FUNCTION public.super_admin_approve_exam_edit(
    p_request_id UUID,
    p_review_note TEXT DEFAULT '',
    p_force_overwrite BOOLEAN DEFAULT false,
    p_backup_slot SMALLINT DEFAULT NULL,
    p_expected_proposed_hash TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
    v_uid UUID := (select auth.uid());
    v_target_exam_id UUID;
    v_target_submitter UUID;
    v_req RECORD;
    v_exam RECORD;
    v_submitter_role TEXT;
    v_current_hash TEXT;
    v_actual_proposed_hash TEXT;
    v_expected_hash TEXT := NULLIF(trim(COALESCE(p_expected_proposed_hash, '')), '');
    v_save_res JSONB;
    v_backup_note TEXT;
    v_sync_ok BOOLEAN := false;
    v_sync_msg TEXT := '';
BEGIN
    IF NOT public.is_super_admin() THEN
        RAISE EXCEPTION '权限不足：仅超级管理员有权批准真题修改提案。';
    END IF;

    IF p_request_id IS NULL THEN
        RAISE EXCEPTION '修改提案 ID 不能为空。';
    END IF;

    IF v_expected_hash IS NULL THEN
        RAISE EXCEPTION '[STALE_PROPOSAL] 缺少提案内容校验指纹，请刷新审批页面后重试。';
    END IF;

    -- Read target IDs unlocked first, then lock in canonical order: exams -> profiles -> exam_edit_requests
    SELECT exam_id, submitted_by INTO v_target_exam_id, v_target_submitter
    FROM public.exam_edit_requests
    WHERE id = p_request_id AND status = 'pending';

    IF NOT FOUND THEN
        RAISE EXCEPTION '未找到对应的待审批修改提案，或该提案已被处理。';
    END IF;

    SELECT id, COALESCE(is_published, false) AS is_published, COALESCE(approval_status, '') AS approval_status
    INTO v_exam
    FROM public.exams
    WHERE id = v_target_exam_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION '关联试卷不存在或已被删除 (exam_id=%)。', v_target_exam_id;
    END IF;

    SELECT role INTO v_submitter_role
    FROM public.profiles
    WHERE id = v_target_submitter
    FOR SHARE;

    SELECT * INTO v_req
    FROM public.exam_edit_requests
    WHERE id = p_request_id AND status = 'pending'
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION '未找到对应的待审批修改提案，或该提案已被处理。';
    END IF;

    IF COALESCE(v_submitter_role, '') NOT IN ('admin', 'super_admin') THEN
        RAISE EXCEPTION '安全校验拦截：提案提交者的管理员权限已撤销，无法批准该提案。';
    END IF;

    v_actual_proposed_hash := COALESCE(
        NULLIF(v_req.proposed_hash, ''),
        public._compute_exam_payload_hash(v_req.proposed_payload)
    );

    IF v_actual_proposed_hash IS DISTINCT FROM v_expected_hash THEN
        RAISE EXCEPTION '[STALE_PROPOSAL] 修改提案内容自页面打开后已发生变动，请刷新重新核对 Diff 后再批准。';
    END IF;

    IF NOT v_exam.is_published OR v_exam.approval_status <> 'approved' THEN
        RAISE EXCEPTION '状态冲突：仅处于已发布且已审核（approved）状态的试卷允许批准修改提案（当前: %）。', v_exam.approval_status;
    END IF;

    v_current_hash := public._compute_exam_payload_hash(
        public._build_exam_canonical_payload(v_req.exam_id)
    );

    IF v_current_hash IS DISTINCT FROM v_req.base_hash AND NOT COALESCE(p_force_overwrite, false) THEN
        RAISE EXCEPTION '[CONFLICT] 并发修改冲突：该试卷自提交修改提案后已发生线上变动，请核对最新差异并勾选强制覆盖后再批准。';
    END IF;

    IF p_backup_slot IS NOT NULL THEN
        IF p_backup_slot NOT IN (1, 2, 3) THEN
            RAISE EXCEPTION '备份槽位必须为 1、2 或 3。';
        END IF;
        v_backup_note := '审批前自动备份：' || COALESCE(
            NULLIF(trim(COALESCE(p_review_note, '')), ''),
            NULLIF(left(trim(COALESCE(v_req.change_summary, '')), 40), ''),
            '批准修改前线上快照'
        );
        PERFORM public.super_admin_save_exam_snapshot(v_req.exam_id, p_backup_slot, v_backup_note);
    END IF;

    PERFORM public._validate_exam_payload_uuids(v_req.exam_id, v_req.proposed_payload, false);

    v_save_res := public.admin_save_exam_payload(v_req.exam_id, v_req.proposed_payload, false);

    UPDATE public.exam_edit_requests
    SET status = 'approved',
        reviewed_by = v_uid,
        review_note = COALESCE(NULLIF(trim(COALESCE(p_review_note, '')), ''), '超级管理员审批通过'),
        reviewed_at = now(),
        updated_at = now()
    WHERE id = p_request_id;

    BEGIN
        v_sync_msg := public.sync_exams_to_cloudflare();
        v_sync_ok := (v_sync_msg NOT LIKE '同步请求已跳过%');
    EXCEPTION WHEN OTHERS THEN
        RAISE WARNING '[super_admin_approve_exam_edit] sync_exams_to_cloudflare failed: %', SQLERRM;
        v_sync_ok := false;
        v_sync_msg := '主表修改已保存，但边缘静态同步触发异常，请稍后手动触发同步。';
    END;

    RETURN jsonb_build_object(
        'success', true,
        'request_id', p_request_id,
        'exam_id', v_req.exam_id,
        'backup_slot', p_backup_slot,
        'save_result', v_save_res,
        'sync_ok', v_sync_ok,
        'sync_message', v_sync_msg
    );
END;
$$;

REVOKE ALL ON FUNCTION public.super_admin_approve_exam_edit(UUID, TEXT, BOOLEAN, SMALLINT, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.super_admin_approve_exam_edit(UUID, TEXT, BOOLEAN, SMALLINT, TEXT) TO authenticated;

DROP FUNCTION IF EXISTS public.super_admin_restore_exam_snapshot(UUID, SMALLINT, SMALLINT);

CREATE OR REPLACE FUNCTION public.super_admin_restore_exam_snapshot(
    p_exam_id UUID,
    p_slot_no SMALLINT,
    p_backup_slot SMALLINT DEFAULT NULL,
    p_expected_snapshot_hash TEXT DEFAULT NULL,
    p_expected_live_hash TEXT DEFAULT NULL,
    p_force BOOLEAN DEFAULT false
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
    v_is_published BOOLEAN := false;
    v_snap RECORD;
    v_actual_snap_hash TEXT;
    v_actual_live_hash TEXT;
    v_exp_snap TEXT := NULLIF(trim(COALESCE(p_expected_snapshot_hash, '')), '');
    v_exp_live TEXT := NULLIF(trim(COALESCE(p_expected_live_hash, '')), '');
    v_save_res JSONB;
    v_sync_ok BOOLEAN := false;
    v_sync_msg TEXT := '';
BEGIN
    IF NOT public.is_super_admin() THEN
        RAISE EXCEPTION '权限不足：仅超级管理员有权回滚真题存档。';
    END IF;

    IF p_exam_id IS NULL THEN
        RAISE EXCEPTION '试卷 ID 不能为空。';
    END IF;

    IF p_slot_no IS NULL OR p_slot_no NOT IN (1, 2, 3) THEN
        RAISE EXCEPTION '目标存档槽位必须为 1、2 或 3。';
    END IF;

    SELECT COALESCE(is_published, false) INTO v_is_published
    FROM public.exams
    WHERE id = p_exam_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION '未找到指定试卷 (id=%)。', p_exam_id;
    END IF;

    SELECT * INTO v_snap
    FROM public.exam_snapshots
    WHERE exam_id = p_exam_id AND slot_no = p_slot_no
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION '槽位 % 暂无存档记录，无法回滚。', p_slot_no;
    END IF;

    -- Dual optimistic hash guard against stale-tab restore
    IF NOT COALESCE(p_force, false) THEN
        IF v_exp_snap IS NOT NULL THEN
            v_actual_snap_hash := COALESCE(
                NULLIF(v_snap.payload_hash, ''),
                public._compute_exam_payload_hash(v_snap.snapshot_payload)
            );
            IF v_actual_snap_hash IS DISTINCT FROM v_exp_snap THEN
                RAISE EXCEPTION '[STALE_SNAPSHOT] 槽位 % 的存档内容已发生变动，请刷新重新核对后再恢复。', p_slot_no;
            END IF;
        END IF;

        IF v_exp_live IS NOT NULL THEN
            v_actual_live_hash := public._compute_exam_payload_hash(
                public._build_exam_canonical_payload(p_exam_id)
            );
            IF v_actual_live_hash IS DISTINCT FROM v_exp_live THEN
                RAISE EXCEPTION '[CONFLICT] 当前线上试卷内容自您打开快照对比后已发生变动，请刷新重新核对后再恢复。';
            END IF;
        END IF;
    END IF;

    IF p_backup_slot IS NOT NULL THEN
        IF p_backup_slot NOT IN (1, 2, 3) OR p_backup_slot = p_slot_no THEN
            RAISE EXCEPTION '恢复前备份槽位必须为不同于目标槽位 (%) 的有效槽位 (1/2/3)。', p_slot_no;
        END IF;
        PERFORM public.super_admin_save_exam_snapshot(
            p_exam_id,
            p_backup_slot,
            '回滚至槽位 ' || p_slot_no || ' 前自动备份线上版'
        );
    END IF;

    PERFORM public._validate_exam_payload_uuids(p_exam_id, v_snap.snapshot_payload, true);

    v_save_res := public.admin_save_exam_payload(p_exam_id, v_snap.snapshot_payload, true);

    IF v_is_published THEN
        BEGIN
            v_sync_msg := public.sync_exams_to_cloudflare();
            v_sync_ok := (v_sync_msg NOT LIKE '同步请求已跳过%');
        EXCEPTION WHEN OTHERS THEN
            RAISE WARNING '[super_admin_restore_exam_snapshot] sync_exams_to_cloudflare failed: %', SQLERRM;
            v_sync_ok := false;
            v_sync_msg := '存档已成功回滚，但边缘静态同步触发异常，请稍后手动触发同步。';
        END;
    ELSE
        v_sync_ok := true;
        v_sync_msg := '未发布草稿无需触发边缘同步';
    END IF;

    RETURN jsonb_build_object(
        'success', true,
        'exam_id', p_exam_id,
        'restored_slot', p_slot_no,
        'backup_slot', p_backup_slot,
        'save_result', v_save_res,
        'sync_ok', v_sync_ok,
        'sync_message', v_sync_msg
    );
END;
$$;

REVOKE ALL ON FUNCTION public.super_admin_restore_exam_snapshot(UUID, SMALLINT, SMALLINT, TEXT, TEXT, BOOLEAN) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.super_admin_restore_exam_snapshot(UUID, SMALLINT, SMALLINT, TEXT, TEXT, BOOLEAN) TO authenticated;

-- Tighten profiles SELECT RLS policy to self or super_admin (least privilege)
DROP POLICY IF EXISTS "Users can read own profile" ON public.profiles;
CREATE POLICY "Users can read own profile" ON public.profiles
    FOR SELECT TO authenticated
    USING (
        ((select auth.uid()) = id)
        OR public.is_super_admin()
    );
