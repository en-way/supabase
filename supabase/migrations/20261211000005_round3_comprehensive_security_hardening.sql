-- ============================================================================
-- Migration: 20261211000005_round3_comprehensive_security_hardening.sql
-- Purpose:
--   1. Strengthen is_current_session_active() with active auth.refresh_tokens
--      check & grant EXECUTE to authenticated for RLS InitPlan usage.
--   2. Add has_active_backup_lease() and bind storage.objects (user-backups)
--      SELECT/INSERT/UPDATE + user-owned RLS tables + release_user_backup_lease
--      to active session (and active backup lease for storage writes).
--   3. Fix Round-2 exam_snapshots DELETE regression via RPC
--      super_admin_delete_exam_snapshot(UUID) while keeping table SELECT-only.
--   4. Encapsulate exam_edit_requests withdrawal in RPC
--      admin_withdraw_exam_edit_request(UUID) and REVOKE direct UPDATE.
--   5. Isolate regular admins from reading other admins' unpublished drafts in
--      exams/passages/questions RLS and admin_get_exam_edit_bundle(UUID).
--   6. Harden forgot-password Option A: authenticated forgot-password
--      auto-cancels prior unauthenticated pending rows; unauthenticated RPC
--      uses per-target rate limit (3/60s) + softer global burst guard (40/60s).
--   7. Append pg_temp to search_path on all remaining public functions and
--      revoke TEMP database privilege where supported.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. Active Session & Backup Lease Helpers
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.is_current_session_active()
RETURNS BOOLEAN
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
    v_uid UUID := (SELECT auth.uid());
    v_sid_text TEXT;
    v_sid UUID;
BEGIN
    IF v_uid IS NULL THEN
        RETURN false;
    END IF;

    v_sid_text := NULLIF(btrim(COALESCE((SELECT auth.jwt()) ->> 'session_id', '')), '');
    IF v_sid_text IS NULL
       OR v_sid_text !~ '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$' THEN
        RETURN false;
    END IF;

    v_sid := v_sid_text::UUID;

    RETURN EXISTS (
        SELECT 1
        FROM auth.sessions s
        WHERE s.id = v_sid
          AND s.user_id = v_uid
          AND (s.not_after IS NULL OR s.not_after > now())
          AND EXISTS (
              SELECT 1
              FROM auth.refresh_tokens rt
              WHERE rt.session_id = s.id
                AND NOT COALESCE(rt.revoked, false)
          )
    );
END;
$$;

REVOKE ALL ON FUNCTION public.is_current_session_active() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_current_session_active() TO authenticated;

CREATE OR REPLACE FUNCTION public.has_active_backup_lease()
RETURNS BOOLEAN
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
    v_uid UUID := (SELECT auth.uid());
BEGIN
    IF v_uid IS NULL THEN
        RETURN false;
    END IF;

    RETURN EXISTS (
        SELECT 1
        FROM public._user_backup_leases l
        WHERE l.user_id = v_uid
          AND l.expires_at > now()
    );
END;
$$;

REVOKE ALL ON FUNCTION public.has_active_backup_lease() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.has_active_backup_lease() TO authenticated;

-- Enforce active session on release_user_backup_lease as well
CREATE OR REPLACE FUNCTION public.release_user_backup_lease(p_lease_token UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
    v_uid UUID := (SELECT auth.uid());
    v_deleted BOOLEAN := false;
BEGIN
    IF v_uid IS NULL THEN
        RAISE EXCEPTION 'Authentication required';
    END IF;

    IF NOT public.is_current_session_active() THEN
        RAISE EXCEPTION 'SESSION_REVOKED: 当前设备登录会话已失效或已被远程下线，请重新登录。';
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

-- ----------------------------------------------------------------------------
-- 2. Storage (user-backups) & User Table RLS Active-Session + Lease Guards
-- ----------------------------------------------------------------------------
DROP POLICY IF EXISTS "Users can read own backups from storage" ON storage.objects;
CREATE POLICY "Users can read own backups from storage"
    ON storage.objects
    FOR SELECT
    TO authenticated
    USING (
        bucket_id = 'user-backups'
        AND name = (((SELECT auth.uid())::text) || '/backup.json')
        AND (SELECT public.is_current_session_active())
    );

DROP POLICY IF EXISTS "Users can upload own backups to storage" ON storage.objects;
CREATE POLICY "Users can upload own backups to storage"
    ON storage.objects
    FOR INSERT
    TO authenticated
    WITH CHECK (
        bucket_id = 'user-backups'
        AND name = (((SELECT auth.uid())::text) || '/backup.json')
        AND (SELECT public.is_current_session_active())
        AND (SELECT public.has_active_backup_lease())
    );

DROP POLICY IF EXISTS "Users can update own backups in storage" ON storage.objects;
CREATE POLICY "Users can update own backups in storage"
    ON storage.objects
    FOR UPDATE
    TO authenticated
    USING (
        bucket_id = 'user-backups'
        AND name = (((SELECT auth.uid())::text) || '/backup.json')
        AND (SELECT public.is_current_session_active())
        AND (SELECT public.has_active_backup_lease())
    )
    WITH CHECK (
        bucket_id = 'user-backups'
        AND name = (((SELECT auth.uid())::text) || '/backup.json')
        AND (SELECT public.is_current_session_active())
        AND (SELECT public.has_active_backup_lease())
    );

DROP POLICY IF EXISTS "Users can read own profile" ON public.profiles;
CREATE POLICY "Users can read own profile"
    ON public.profiles
    FOR SELECT
    TO authenticated
    USING (
        (((SELECT auth.uid()) = id) AND (SELECT public.is_current_session_active()))
        OR (SELECT public.is_super_admin())
    );

DROP POLICY IF EXISTS "Users can update own profile" ON public.profiles;
CREATE POLICY "Users can update own profile"
    ON public.profiles
    FOR UPDATE
    TO authenticated
    USING (
        (((SELECT auth.uid()) = id) AND (SELECT public.is_current_session_active()))
        OR (SELECT public.is_super_admin())
    )
    WITH CHECK (
        (((SELECT auth.uid()) = id) AND (SELECT public.is_current_session_active()))
        OR (SELECT public.is_super_admin())
    );

DROP POLICY IF EXISTS "Users or super admins can read backup metadata" ON public.user_backups;
CREATE POLICY "Users or super admins can read backup metadata"
    ON public.user_backups
    FOR SELECT
    TO authenticated
    USING (
        (((SELECT auth.uid()) = user_id) AND (SELECT public.is_current_session_active()))
        OR (SELECT public.is_super_admin())
    );

DROP POLICY IF EXISTS "Users can read own password reset requests" ON public.password_reset_requests;
CREATE POLICY "Users can read own password reset requests"
    ON public.password_reset_requests
    FOR SELECT
    TO authenticated
    USING (
        (((SELECT auth.uid()) = user_id) AND (SELECT public.is_current_session_active()))
        OR (SELECT public.is_super_admin())
    );

DROP POLICY IF EXISTS "Authenticated can read published site notifications" ON public.site_notifications;
CREATE POLICY "Authenticated can read published site notifications"
    ON public.site_notifications
    FOR SELECT
    TO authenticated
    USING (
        (is_published = true AND (SELECT public.is_current_session_active()))
        OR (SELECT public.is_super_admin())
    );

-- ----------------------------------------------------------------------------
-- 3. Regular Admin Draft Isolation (exams / passages / questions + bundle RPC)
-- ----------------------------------------------------------------------------
DROP POLICY IF EXISTS "Authenticated users can read published exams" ON public.exams;
CREATE POLICY "Authenticated users can read published exams"
    ON public.exams
    FOR SELECT
    TO authenticated
    USING (
        (
            is_published = true
            AND approval_status = ANY (ARRAY['approved'::text, 'pending_delete'::text])
            AND (SELECT public.is_current_session_active())
        )
        OR (SELECT public.is_super_admin())
        OR ((SELECT public.is_admin()) AND created_by = (SELECT auth.uid()))
    );

DROP POLICY IF EXISTS "Authenticated users can read approved passages" ON public.passages;
CREATE POLICY "Authenticated users can read approved passages"
    ON public.passages
    FOR SELECT
    TO authenticated
    USING (
        (SELECT public.is_super_admin())
        OR EXISTS (
            SELECT 1
            FROM public.exams e
            WHERE e.id = passages.exam_id
              AND (
                  (
                      e.is_published = true
                      AND e.approval_status = ANY (ARRAY['approved'::text, 'pending_delete'::text])
                      AND (SELECT public.is_current_session_active())
                  )
                  OR ((SELECT public.is_admin()) AND e.created_by = (SELECT auth.uid()))
              )
        )
    );

DROP POLICY IF EXISTS "Authenticated users can read approved questions" ON public.questions;
CREATE POLICY "Authenticated users can read approved questions"
    ON public.questions
    FOR SELECT
    TO authenticated
    USING (
        (SELECT public.is_super_admin())
        OR EXISTS (
            SELECT 1
            FROM public.exams e
            WHERE e.id = questions.exam_id
              AND (
                  (
                      e.is_published = true
                      AND e.approval_status = ANY (ARRAY['approved'::text, 'pending_delete'::text])
                      AND (SELECT public.is_current_session_active())
                  )
                  OR ((SELECT public.is_admin()) AND e.created_by = (SELECT auth.uid()))
              )
        )
    );

CREATE OR REPLACE FUNCTION public.admin_get_exam_edit_bundle(p_exam_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, extensions, pg_temp
AS $$
DECLARE
    v_exam RECORD;
    v_payload JSONB;
    v_hash TEXT;
BEGIN
    IF NOT public.is_admin() THEN
        RAISE EXCEPTION '权限不足：仅管理员有权读取试卷编辑数据。';
    END IF;

    IF p_exam_id IS NULL THEN
        RAISE EXCEPTION '试卷 ID 不能为空。';
    END IF;

    SELECT id, is_published, approval_status, created_by INTO v_exam
    FROM public.exams
    WHERE id = p_exam_id;

    IF NOT FOUND THEN
        RAISE EXCEPTION '未找到指定试卷。';
    END IF;

    IF NOT public.is_super_admin()
       AND NOT COALESCE(v_exam.is_published, false)
       AND v_exam.created_by IS DISTINCT FROM (SELECT auth.uid()) THEN
        RAISE EXCEPTION '权限不足：普通管理员仅可查看已发布试卷或本人创建的草稿。';
    END IF;

    v_payload := public._build_exam_canonical_payload(p_exam_id);
    v_hash := public._compute_exam_payload_hash(v_payload);

    RETURN jsonb_build_object(
        'exam_id', v_exam.id,
        'is_published', v_exam.is_published,
        'approval_status', v_exam.approval_status,
        'payload', v_payload,
        'payload_hash', v_hash
    );
END;
$$;

REVOKE ALL ON FUNCTION public.admin_get_exam_edit_bundle(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_get_exam_edit_bundle(UUID) TO authenticated;

-- ----------------------------------------------------------------------------
-- 4. RPC Encapsulation for Snapshot Deletion & Edit-Request Withdrawal
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.super_admin_delete_exam_snapshot(p_snapshot_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
    v_deleted BOOLEAN := false;
BEGIN
    IF NOT public.is_super_admin() THEN
        RAISE EXCEPTION '权限不足：仅超级管理员可清空试卷存档槽位。';
    END IF;

    IF p_snapshot_id IS NULL THEN
        RAISE EXCEPTION '存档 ID 不能为空。';
    END IF;

    DELETE FROM public.exam_snapshots
    WHERE id = p_snapshot_id;
    v_deleted := FOUND;

    RETURN jsonb_build_object(
        'ok', true,
        'deleted', v_deleted
    );
END;
$$;

REVOKE ALL ON FUNCTION public.super_admin_delete_exam_snapshot(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.super_admin_delete_exam_snapshot(UUID) TO authenticated;

CREATE OR REPLACE FUNCTION public.admin_withdraw_exam_edit_request(p_request_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
    v_uid UUID := (SELECT auth.uid());
    v_withdrawn BOOLEAN := false;
BEGIN
    IF NOT public.is_admin() THEN
        RAISE EXCEPTION '权限不足：仅管理员可撤回修改提案。';
    END IF;

    IF p_request_id IS NULL THEN
        RAISE EXCEPTION '提案 ID 不能为空。';
    END IF;

    UPDATE public.exam_edit_requests
    SET status = 'withdrawn',
        updated_at = now()
    WHERE id = p_request_id
      AND submitted_by = v_uid
      AND status = 'pending';
    v_withdrawn := FOUND;

    RETURN jsonb_build_object(
        'ok', true,
        'withdrawn', v_withdrawn
    );
END;
$$;

REVOKE ALL ON FUNCTION public.admin_withdraw_exam_edit_request(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_withdraw_exam_edit_request(UUID) TO authenticated;

DROP POLICY IF EXISTS "Admins can withdraw own pending exam edit requests" ON public.exam_edit_requests;
REVOKE UPDATE ON public.exam_edit_requests FROM authenticated;

-- ----------------------------------------------------------------------------
-- 5. Forgot-Password Option A Hardening (Anti-Lockout + Layered Rate Limiting)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.submit_authenticated_forgot_password_request(
    new_plain_password TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions, pg_temp
AS $$
DECLARE
    v_uid UUID := (SELECT auth.uid());
    v_user RECORD;
    v_now TIMESTAMPTZ := clock_timestamp();
    v_has_pending BOOLEAN := false;
    v_last_req TIMESTAMPTZ;
    v_wait_sec INT := 0;
    v_daily_count INT := 0;
    v_code TEXT;
    v_hash TEXT;
    v_code_hash TEXT;
BEGIN
    IF v_uid IS NULL THEN
        RETURN jsonb_build_object(
            'success', false,
            'error_code', 'UNAUTHENTICATED',
            'message', '未检测到有效登录状态，请先登录后重试。'
        );
    END IF;

    IF NOT public.is_current_session_active() THEN
        RETURN jsonb_build_object(
            'success', false,
            'error_code', 'SESSION_REVOKED',
            'message', '当前设备登录会话已失效或已被远程下线，请重新登录。'
        );
    END IF;

    IF new_plain_password IS NULL
       OR length(new_plain_password) < 8
       OR octet_length(new_plain_password) > 72
       OR new_plain_password !~ '[A-Za-z]'
       OR new_plain_password !~ '[0-9]' THEN
        RETURN jsonb_build_object(
            'success', false,
            'error_code', 'WEAK_NEW_PASSWORD',
            'message', '新密码须至少 8 位（英文/数字不超过 72 位），且同时包含字母和数字。'
        );
    END IF;

    PERFORM pg_advisory_xact_lock(hashtext('forgot_pwd_auth:' || v_uid::text));

    SELECT id, username, nickname, role INTO v_user
    FROM public.profiles
    WHERE id = v_uid
    FOR UPDATE;

    IF NOT FOUND THEN
        RETURN jsonb_build_object(
            'success', false,
            'error_code', 'PROFILE_NOT_FOUND',
            'message', '未找到当前账号档案，请刷新后重试。'
        );
    END IF;

    IF v_user.role = 'super_admin' THEN
        RETURN jsonb_build_object(
            'success', false,
            'error_code', 'FORBIDDEN_ROLE',
            'message', '超级管理员账号不可通过审批流重置，请使用原密码直接修改。'
        );
    END IF;

    -- Expire stale pending requests first
    UPDATE public.password_reset_requests
    SET status = 'expired',
        review_note = '忘记密码重置申请超过 24 小时已自动失效',
        requested_encrypted_password = '',
        verification_code = NULL,
        verification_code_hash = NULL
    WHERE user_id = v_uid
      AND status = 'pending'
      AND expires_at IS NOT NULL
      AND expires_at < v_now;

    -- Auto-cancel any prior unauthenticated pending request so external spam
    -- cannot lock out the real authenticated account owner for 24 hours.
    UPDATE public.password_reset_requests
    SET status = 'canceled',
        review_note = '用户本人登录发起新重置申请自动覆盖',
        requested_encrypted_password = '',
        verification_code = NULL,
        verification_code_hash = NULL
    WHERE user_id = v_uid
      AND status = 'pending'
      AND request_source = 'unauthenticated';

    SELECT EXISTS (
        SELECT 1
        FROM public.password_reset_requests
        WHERE user_id = v_uid
          AND status = 'pending'
    ) INTO v_has_pending;

    IF v_has_pending THEN
        RETURN jsonb_build_object(
            'success', false,
            'error_code', 'ALREADY_PENDING',
            'message', '您已有正在审批中的密码重置申请，请等待管理员处理或撤销后再提交。'
        );
    END IF;

    SELECT max(created_at) INTO v_last_req
    FROM public.password_reset_requests
    WHERE user_id = v_uid
      AND request_source = 'authenticated';

    IF v_last_req IS NOT NULL AND (v_now - v_last_req) < interval '60 seconds' THEN
        v_wait_sec := GREATEST(1, CEIL(EXTRACT(EPOCH FROM (interval '60 seconds' - (v_now - v_last_req))))::INT);
        RETURN jsonb_build_object(
            'success', false,
            'error_code', 'COOLDOWN',
            'retry_after_seconds', v_wait_sec,
            'message', format('提交过于频繁，请 %s 秒后再试。', v_wait_sec)
        );
    END IF;

    SELECT count(*)::INT INTO v_daily_count
    FROM public.password_reset_requests
    WHERE user_id = v_uid
      AND request_source = 'authenticated'
      AND created_at > now() - interval '24 hours';

    IF v_daily_count >= 5 THEN
        RETURN jsonb_build_object(
            'success', false,
            'error_code', 'DAILY_LIMIT',
            'message', '24 小时内重置申请已达 5 次上限，请稍后再试或联系管理员。'
        );
    END IF;

    v_code := public._generate_reset_verification_code();
    v_hash := extensions.crypt(new_plain_password, extensions.gen_salt('bf', 10));
    v_code_hash := extensions.crypt(upper(v_code), extensions.gen_salt('bf', 8));

    INSERT INTO public.password_reset_requests (
        user_id, username, nickname, role,
        requested_encrypted_password, status,
        request_source, verification_code, verification_code_hash,
        verify_attempts, max_verify_attempts, expires_at
    ) VALUES (
        v_user.id, v_user.username, v_user.nickname, v_user.role,
        v_hash, 'pending',
        'authenticated', NULL, v_code_hash,
        0, 5, v_now + interval '24 hours'
    );

    RETURN jsonb_build_object(
        'success', true,
        'verification_code', v_code,
        'expires_in_hours', 24,
        'message', '已提交密码重置申请（24 小时内有效）。请妥善保存下方 6 位核验码并告知管理员审核。'
    );
END;
$$;

REVOKE ALL ON FUNCTION public.submit_authenticated_forgot_password_request(TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.submit_authenticated_forgot_password_request(TEXT) TO authenticated;

CREATE OR REPLACE FUNCTION public.submit_unauthenticated_password_reset_request(
    input_username TEXT,
    new_plain_password TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions, pg_temp
AS $$
DECLARE
    v_user RECORD;
    v_hash TEXT;
    v_code_hash TEXT;
    v_last_req TIMESTAMPTZ;
    v_daily_count INT := 0;
    v_has_pending BOOLEAN := false;
    v_now TIMESTAMPTZ := clock_timestamp();
    v_global_hits INT := 0;
    v_target_hits INT := 0;
    v_target_bucket TEXT;
    v_code TEXT := public._generate_reset_verification_code();
    v_uniform_msg TEXT := '若该账号符合条件，已受理密码重置申请（24 小时内有效）。请妥善保存下方 6 位核验码并告知管理员审核。';
BEGIN
    input_username := lower(trim(COALESCE(input_username, '')));
    IF length(input_username) = 0 THEN
        RAISE EXCEPTION '请输入账号用户名。';
    END IF;

    IF new_plain_password IS NULL
       OR length(new_plain_password) < 8
       OR octet_length(new_plain_password) > 72
       OR new_plain_password !~ '[A-Za-z]'
       OR new_plain_password !~ '[0-9]' THEN
        RAISE EXCEPTION '新密码须至少 8 位（英文/数字不超过 72 位），且同时包含字母和数字。';
    END IF;

    IF input_username !~ '^[a-z0-9_-]{3,20}$' THEN
        RETURN jsonb_build_object(
            'success', true,
            'verification_code', v_code,
            'expires_in_hours', 24,
            'message', v_uniform_msg
        );
    END IF;

    IF NOT (pg_try_advisory_xact_lock(79192831, 1) OR pg_try_advisory_xact_lock(79192831, 2)) THEN
        RAISE EXCEPTION '当前请求繁忙，请稍后再试。';
    END IF;

    -- Layer 1: Softer site-wide burst guard (40/60s) to protect DB CPU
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

    IF v_global_hits > 40 THEN
        RAISE EXCEPTION '当前密码重置请求过于频繁，请 1 分钟后再试。';
    END IF;

    -- Layer 2: Per-target-username bucket (3/60s, uniform decoy response)
    v_target_bucket := 'unauth_pwd_target:' || input_username;
    DELETE FROM public._security_rate_limits
    WHERE bucket_key LIKE 'unauth_pwd_target:%'
      AND window_start < (v_now - interval '10 minutes');

    INSERT INTO public._security_rate_limits (bucket_key, window_start, hit_count)
    VALUES (v_target_bucket, v_now, 1)
    ON CONFLICT (bucket_key) DO UPDATE
    SET window_start = CASE
            WHEN public._security_rate_limits.window_start < (v_now - interval '60 seconds') THEN v_now
            ELSE public._security_rate_limits.window_start
        END,
        hit_count = CASE
            WHEN public._security_rate_limits.window_start < (v_now - interval '60 seconds') THEN 1
            ELSE public._security_rate_limits.hit_count + 1
        END
    RETURNING hit_count INTO v_target_hits;

    IF v_target_hits > 3 THEN
        RETURN jsonb_build_object(
            'success', true,
            'verification_code', v_code,
            'expires_in_hours', 24,
            'message', v_uniform_msg
        );
    END IF;

    v_hash := extensions.crypt(new_plain_password, extensions.gen_salt('bf', 10));
    v_code_hash := extensions.crypt(upper(v_code), extensions.gen_salt('bf', 8));

    SELECT id, username, nickname, role INTO v_user
    FROM public.profiles
    WHERE lower(username) = input_username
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

    UPDATE public.password_reset_requests
    SET status = 'expired',
        review_note = '未登录改密申请超过 24 小时已自动失效',
        requested_encrypted_password = '',
        verification_code = NULL,
        verification_code_hash = NULL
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
        request_source, verification_code, verification_code_hash,
        verify_attempts, max_verify_attempts, expires_at
    ) VALUES (
        v_user.id, v_user.username, v_user.nickname, v_user.role,
        v_hash, 'pending',
        'unauthenticated', NULL, v_code_hash,
        0, 5, v_now + interval '24 hours'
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

-- ----------------------------------------------------------------------------
-- 6. Batch Harden search_path With Trailing pg_temp Across All public Functions
-- ----------------------------------------------------------------------------
ALTER FUNCTION public._build_exam_canonical_payload(uuid) SET search_path = public, extensions, pg_temp;
ALTER FUNCTION public._compute_exam_payload_hash(jsonb) SET search_path = public, extensions, pg_temp;
ALTER FUNCTION public._extract_backup_counter(jsonb, text) SET search_path = public, pg_temp;
ALTER FUNCTION public._generate_reset_verification_code() SET search_path = public, extensions, pg_temp;
ALTER FUNCTION public._validate_exam_payload_uuids(uuid, jsonb, boolean) SET search_path = public, extensions, pg_temp;
ALTER FUNCTION public.admin_import_exam_payload(jsonb) SET search_path = public, extensions, pg_temp;
ALTER FUNCTION public.admin_request_exam_delete(uuid) SET search_path = public, pg_temp;
ALTER FUNCTION public.admin_save_exam_payload(uuid, jsonb, boolean) SET search_path = public, extensions, pg_temp;
ALTER FUNCTION public.admin_submit_exam_edit_request(uuid, jsonb, text, text) SET search_path = public, extensions, pg_temp;
ALTER FUNCTION public.cancel_own_password_reset_request() SET search_path = public, extensions, pg_temp;
ALTER FUNCTION public.change_own_password(text, text) SET search_path = public, extensions, pg_temp;
ALTER FUNCTION public.get_registration_quota_status() SET search_path = public, pg_temp;
ALTER FUNCTION public.guard_exam_edit_request_update() SET search_path = public, pg_temp;
ALTER FUNCTION public.guard_exams_update() SET search_path = public, pg_temp;
ALTER FUNCTION public.guard_questions_passage_exam() SET search_path = public, pg_temp;
ALTER FUNCTION public.handle_new_user() SET search_path = public, pg_temp;
ALTER FUNCTION public.prevent_role_escalation() SET search_path = public, pg_temp;
ALTER FUNCTION public.prevent_super_admin_deletion() SET search_path = public, pg_temp;
ALTER FUNCTION public.super_admin_approve_exam_edit(uuid, text, boolean, smallint, text) SET search_path = public, extensions, pg_temp;
ALTER FUNCTION public.super_admin_handle_approval(uuid, text) SET search_path = public, pg_temp;
ALTER FUNCTION public.super_admin_reject_exam_edit(uuid, text) SET search_path = public, extensions, pg_temp;
ALTER FUNCTION public.super_admin_restore_exam_snapshot(uuid, smallint, smallint, text, text, boolean) SET search_path = public, extensions, pg_temp;
ALTER FUNCTION public.super_admin_review_password_reset(uuid, boolean, text, text) SET search_path = public, extensions, pg_temp;
ALTER FUNCTION public.super_admin_save_exam_snapshot(uuid, smallint, text) SET search_path = public, extensions, pg_temp;
ALTER FUNCTION public.super_admin_set_user_role(uuid, text) SET search_path = public, pg_temp;
ALTER FUNCTION public.super_admin_update_settings(integer, boolean) SET search_path = public, pg_temp;
ALTER FUNCTION public.sync_exams_to_cloudflare() SET search_path = public, extensions, vault, pg_temp;
ALTER FUNCTION public.trig_notify_github_exam_sync() SET search_path = public, extensions, vault, pg_temp;

DO $$
BEGIN
    REVOKE TEMP ON DATABASE postgres FROM PUBLIC, anon, authenticated;
EXCEPTION
    WHEN insufficient_privilege THEN
        NULL;
END;
$$;
