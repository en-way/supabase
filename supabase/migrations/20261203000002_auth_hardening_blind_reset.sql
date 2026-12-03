-- ==============================================================================
-- Auth Hardening & Blind 6-Char Password Reset Verification (Incremental Idempotent)
--
-- Scope:
--   1. Blind verification for unauthenticated password reset requests:
--      - Add verification_code_hash, verify_attempts, max_verify_attempts.
--      - Wipe any residual plaintext verification_code and revoke SELECT on
--        verification_code / verification_code_hash / requested_encrypted_password.
--      - Store only bcrypt-hashed (8 rounds) 6-char code; return plaintext ONCE to requester.
--      - Drop old 3-arg super_admin_review_password_reset overload to prevent bypass.
--      - Replace with 4-arg blind verification RPC that COMMITS verify_attempts on mismatch
--        (via JSONB return rather than RAISE EXCEPTION rollback) and auto-voids at max attempts.
--   2. Mild strong password policy on NEW reset requests (both unauth & auth):
--      - >= 8 chars, <= 72 UTF-8 bytes, must contain at least one letter [A-Za-z] and one digit [0-9].
--      - Zero impact on existing signInWithPassword logins.
--   3. Harden handle_new_user() trigger:
--      - Fail-closed if system_settings(id=1) row is missing or registration_enabled IS DISTINCT FROM true.
--      - Enforce lowercase ^[a-z0-9_-]{3,20}$ username validation for @enway.com signups.
-- ==============================================================================

-- ------------------------------------------------------------------------------
-- 1. Password Reset Blind Verification Schema & Column-Level Privilege Tightening
-- ------------------------------------------------------------------------------
ALTER TABLE public.password_reset_requests
    ADD COLUMN IF NOT EXISTS verification_code_hash TEXT,
    ADD COLUMN IF NOT EXISTS verify_attempts INT NOT NULL DEFAULT 0,
    ADD COLUMN IF NOT EXISTS max_verify_attempts INT NOT NULL DEFAULT 5;

UPDATE public.password_reset_requests
SET verification_code = NULL
WHERE verification_code IS NOT NULL;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint
        WHERE conrelid = 'public.password_reset_requests'::regclass
          AND conname = 'chk_pwd_reset_verify_attempts'
    ) THEN
        ALTER TABLE public.password_reset_requests
            ADD CONSTRAINT chk_pwd_reset_verify_attempts
            CHECK (verify_attempts >= 0 AND max_verify_attempts >= 1 AND max_verify_attempts <= 10);
    END IF;
END $$;

REVOKE SELECT ON public.password_reset_requests FROM PUBLIC, anon, authenticated;
GRANT SELECT (
    id, user_id, username, nickname, role, status,
    created_at, reviewed_at, review_note,
    request_source, expires_at, verify_attempts, max_verify_attempts
) ON public.password_reset_requests TO authenticated;

-- ------------------------------------------------------------------------------
-- 2. Unauthenticated Password Reset Submission (Strong New Password + Blind Hash)
-- ------------------------------------------------------------------------------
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
    v_code_hash TEXT;
    v_last_req TIMESTAMPTZ;
    v_daily_count INT := 0;
    v_has_pending BOOLEAN := false;
    v_now TIMESTAMPTZ := clock_timestamp();
    v_global_hits INT := 0;
    v_code TEXT := public._generate_reset_verification_code();
    v_uniform_msg TEXT := '若该账号符合条件，已受理密码重置申请（24 小时内有效）。下方 6 位核验码仅展示这一次且后台不可见，请立即保存并线下提供给超级管理员核验审批。';
BEGIN
    input_username := trim(COALESCE(input_username, ''));
    IF length(input_username) = 0 THEN
        RAISE EXCEPTION '请输入账号用户名。';
    END IF;

    IF new_plain_password IS NULL
       OR length(new_plain_password) < 8
       OR octet_length(new_plain_password) > 72
       OR new_plain_password !~ '[A-Za-z]'
       OR new_plain_password !~ '[0-9]' THEN
        RAISE EXCEPTION '新密码长度须至少 8 位（不超过 72 字节），且必须同时包含字母和数字。';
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
    v_code_hash := extensions.crypt(upper(v_code), extensions.gen_salt('bf', 8));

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

-- ------------------------------------------------------------------------------
-- 3. Authenticated Self Password Reset Submission (Strong New Password)
-- ------------------------------------------------------------------------------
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
       OR length(new_plain_password) < 8
       OR octet_length(new_plain_password) > 72
       OR new_plain_password !~ '[A-Za-z]'
       OR new_plain_password !~ '[0-9]' THEN
        RAISE EXCEPTION '新密码长度须至少 8 位（不超过 72 字节），且必须同时包含字母和数字。';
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
        requested_encrypted_password = '',
        verification_code = NULL,
        verification_code_hash = NULL
    WHERE user_id = v_uid AND status = 'pending';

    INSERT INTO public.password_reset_requests (
        user_id, username, nickname, role,
        requested_encrypted_password, status,
        request_source, verification_code, verification_code_hash,
        verify_attempts, max_verify_attempts, expires_at
    ) VALUES (
        v_uid, v_user.username, v_user.nickname, v_user.role,
        v_hash, 'pending',
        'authenticated', NULL, NULL,
        0, 5, NULL
    );

    RETURN jsonb_build_object(
        'success', true,
        'message', '已成功提交改密申请！请等待超级管理员审批，审批通过后即可使用新密码。'
    );
END;
$$;

REVOKE ALL ON FUNCTION public.submit_password_reset_request(TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.submit_password_reset_request(TEXT) TO authenticated;

-- ------------------------------------------------------------------------------
-- 4. Super Admin Blind Verification Review RPC (Drop Legacy 3-Arg Overload First)
-- ------------------------------------------------------------------------------
DROP FUNCTION IF EXISTS public.super_admin_review_password_reset(UUID, BOOLEAN, TEXT);

CREATE OR REPLACE FUNCTION public.super_admin_review_password_reset(
    request_id UUID,
    approve BOOLEAN,
    note TEXT DEFAULT NULL::TEXT,
    p_verification_code TEXT DEFAULT NULL::TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
    v_req RECORD;
    v_target_role TEXT;
    v_clean_code TEXT;
    v_next_attempts INT;
    v_max_attempts INT;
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

    -- Commit expiry cleanly rather than rolling back via RAISE EXCEPTION
    IF v_req.expires_at IS NOT NULL AND v_req.expires_at < now() THEN
        UPDATE public.password_reset_requests
        SET status = 'expired',
            reviewed_at = now(),
            reviewed_by = (SELECT auth.uid()),
            review_note = '未登录改密申请超过 24 小时已自动失效',
            requested_encrypted_password = '',
            verification_code = NULL,
            verification_code_hash = NULL
        WHERE id = request_id;

        IF approve THEN
            RETURN jsonb_build_object(
                'success', false,
                'error_code', 'EXPIRED',
                'invalidated', true,
                'message', '该未登录改密申请已超过 24 小时自动失效，请让用户重新提交并报出新核验码。'
            );
        END IF;

        RETURN jsonb_build_object(
            'success', true,
            'message', '该申请已超过 24 小时，已归档为自动过期。'
        );
    END IF;

    IF NOT approve THEN
        UPDATE public.password_reset_requests
        SET status = 'rejected',
            reviewed_at = now(),
            reviewed_by = (SELECT auth.uid()),
            review_note = COALESCE(NULLIF(trim(COALESCE(note, '')), ''), '管理员驳回申请'),
            requested_encrypted_password = '',
            verification_code = NULL,
            verification_code_hash = NULL
        WHERE id = request_id;

        RETURN jsonb_build_object(
            'success', true,
            'message', '已驳回该改密申请。'
        );
    END IF;

    -- Hard block super_admin password changes through approval queue
    SELECT role INTO v_target_role FROM public.profiles WHERE id = v_req.user_id;
    IF v_target_role = 'super_admin' THEN
        RAISE EXCEPTION '安全策略拦截：禁止通过审批队列修改超级管理员密码。';
    END IF;

    -- Blind 6-char verification code check for unauthenticated reset requests
    IF v_req.request_source = 'unauthenticated' OR v_req.verification_code_hash IS NOT NULL THEN
        v_max_attempts := GREATEST(1, COALESCE(v_req.max_verify_attempts, 5));

        IF v_req.verification_code_hash IS NULL OR length(v_req.verification_code_hash) < 20 THEN
            UPDATE public.password_reset_requests
            SET status = 'rejected',
                reviewed_at = now(),
                reviewed_by = (SELECT auth.uid()),
                review_note = '该申请缺少有效的盲核哈希，已自动作废',
                requested_encrypted_password = '',
                verification_code = NULL,
                verification_code_hash = NULL
            WHERE id = request_id;

            RETURN jsonb_build_object(
                'success', false,
                'error_code', 'INVALID_HASH',
                'invalidated', true,
                'message', '该申请缺少有效的盲核凭据，已自动作废，请让用户重新提交。'
            );
        END IF;

        v_clean_code := upper(regexp_replace(COALESCE(p_verification_code, ''), '\s+', '', 'g'));
        IF length(v_clean_code) <> 6 THEN
            RETURN jsonb_build_object(
                'success', false,
                'error_code', 'MISSING_CODE',
                'invalidated', false,
                'attempts_used', COALESCE(v_req.verify_attempts, 0),
                'max_attempts', v_max_attempts,
                'remaining_attempts', GREATEST(0, v_max_attempts - COALESCE(v_req.verify_attempts, 0)),
                'message', '请输入用户线下提供的完整 6 位核验码。'
            );
        END IF;

        IF extensions.crypt(v_clean_code, v_req.verification_code_hash) IS DISTINCT FROM v_req.verification_code_hash THEN
            v_next_attempts := COALESCE(v_req.verify_attempts, 0) + 1;

            IF v_next_attempts >= v_max_attempts THEN
                UPDATE public.password_reset_requests
                SET verify_attempts = v_next_attempts,
                    status = 'rejected',
                    reviewed_at = now(),
                    reviewed_by = (SELECT auth.uid()),
                    review_note = format('未登录改密核验码连续输错达上限（%s/%s 次），申请已自动作废', v_next_attempts, v_max_attempts),
                    requested_encrypted_password = '',
                    verification_code = NULL,
                    verification_code_hash = NULL
                WHERE id = request_id;

                RETURN jsonb_build_object(
                    'success', false,
                    'error_code', 'ATTEMPTS_EXCEEDED',
                    'invalidated', true,
                    'attempts_used', v_next_attempts,
                    'max_attempts', v_max_attempts,
                    'remaining_attempts', 0,
                    'message', format('核验码错误且已达上限（%s/%s 次），该改密申请已自动作废，请让用户重新发起申请。', v_next_attempts, v_max_attempts)
                );
            END IF;

            UPDATE public.password_reset_requests
            SET verify_attempts = v_next_attempts
            WHERE id = request_id;

            RETURN jsonb_build_object(
                'success', false,
                'error_code', 'INVALID_CODE',
                'invalidated', false,
                'attempts_used', v_next_attempts,
                'max_attempts', v_max_attempts,
                'remaining_attempts', v_max_attempts - v_next_attempts,
                'message', format('核验码不匹配，请向申请人复核（剩余 %s 次机会）。', v_max_attempts - v_next_attempts)
            );
        END IF;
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
        review_note = COALESCE(NULLIF(trim(COALESCE(note, '')), ''), '超级管理员审批通过'),
        requested_encrypted_password = '',
        verification_code = NULL,
        verification_code_hash = NULL
    WHERE id = request_id;

    RETURN jsonb_build_object(
        'success', true,
        'message', '已成功核验并批准该改密申请，新密码已正式生效！'
    );
END;
$$;

REVOKE ALL ON FUNCTION public.super_admin_review_password_reset(UUID, BOOLEAN, TEXT, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.super_admin_review_password_reset(UUID, BOOLEAN, TEXT, TEXT) TO authenticated;

-- ------------------------------------------------------------------------------
-- 5. Harden handle_new_user() Trigger (Fail-Closed Switch + Username Validation)
-- ------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    super_admin_count INT;
    total_profiles_count INT;
    student_count INT;
    assigned_role TEXT;
    raw_user_meta JSONB;
    extracted_username TEXT;
    extracted_nickname TEXT;
    settings_limit INT := 0;
    settings_reg_enabled BOOLEAN := false;
    settings_found BOOLEAN := false;
BEGIN
    SELECT max_students_limit, registration_enabled
    INTO settings_limit, settings_reg_enabled
    FROM public.system_settings
    WHERE id = 1
    FOR UPDATE;
    settings_found := FOUND;

    -- Fail-closed if system_settings(id=1) is missing or registration_enabled is not explicitly true
    IF NOT settings_found OR settings_reg_enabled IS DISTINCT FROM true THEN
        RAISE EXCEPTION '系统已关闭新用户注册，请联系管理员。';
    END IF;

    SELECT count(*)::INT INTO super_admin_count FROM public.profiles WHERE role = 'super_admin';
    SELECT count(*)::INT INTO total_profiles_count FROM public.profiles;

    -- Only cold-start empty database may mint initial super_admin
    IF super_admin_count = 0 AND total_profiles_count = 0 THEN
        assigned_role := 'super_admin';
    ELSE
        assigned_role := 'student';

        IF COALESCE(settings_limit, 0) > 0 THEN
            SELECT count(*)::INT INTO student_count FROM public.profiles WHERE role = 'student';
            IF student_count >= settings_limit THEN
                RAISE EXCEPTION '当前注册学员人数已达系统上限（%人），暂停新用户注册。', settings_limit;
            END IF;
        END IF;
    END IF;

    raw_user_meta := NEW.raw_user_meta_data;
    extracted_username := lower(left(
        COALESCE(
            NULLIF(trim(COALESCE(raw_user_meta->>'username', '')), ''),
            split_part(COALESCE(NEW.email, ''), '@', 1)
        ),
        64
    ));

    -- Enforce strict username format on @enway.com self-registrations to stop API bypass
    IF lower(COALESCE(NEW.email, '')) LIKE '%@enway.com'
       AND extracted_username !~ '^[a-z0-9_-]{3,20}$' THEN
        RAISE EXCEPTION '用户名/学号仅支持 3~20 位字母、数字、下划线或短横线。';
    END IF;

    extracted_nickname := left(
        COALESCE(
            NULLIF(trim(COALESCE(raw_user_meta->>'nickname', '')), ''),
            extracted_username
        ),
        32
    );

    INSERT INTO public.profiles (id, username, nickname, role, created_at, updated_at)
    VALUES (NEW.id, extracted_username, extracted_nickname, assigned_role, now(), now())
    ON CONFLICT (id) DO UPDATE SET
        updated_at = now();

    RETURN NEW;
END;
$$;
