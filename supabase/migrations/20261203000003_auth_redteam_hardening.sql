-- ==============================================================================
-- Migration: 20261203000003_auth_redteam_hardening.sql
-- Purpose:
--   1. P0-1: Atomically migrate all active synthetic auth.users & auth.identities
--      from third-party resolvable @enway.com to RFC 2606 reserved @enway.invalid
--      (auth.identities.email is a GENERATED ALWAYS column derived from
--      identity_data->>'email', so updating identity_data auto-syncs it).
--   2. P1-1: Clean up historical orphan auth.users rows that have no matching
--      public.profiles record (and their lingering sessions/refresh_tokens).
--   3. P0-2: Revoke all active auth.refresh_tokens & auth.sessions when
--      super_admin_review_password_reset() approves a password reset.
--   4. P1-2: Wipe verification_code & verification_code_hash inside
--      cancel_own_password_reset_request().
--   5. P1-1: Harden handle_new_user() to enforce ^[a-z0-9_-]{3,20}$ AND exact
--      synthetic domain match (lower(NEW.email) = username || '@enway.invalid')
--      across all sign-up paths, stopping external-domain and metadata mismatch bypasses.
--   6. P1-1: Make get_registration_quota_status() fail-closed (COALESCE(..., false))
--      when system_settings(id=1) is missing.
--
-- Safety:
--   - Incremental & idempotent; never modifies any historical migration files.
--   - Does NOT affect existing user/admin passwords or active JWTs (sub=UUID).
-- ==============================================================================

-- ------------------------------------------------------------------------------
-- 1. Migrate Active Accounts from @enway.com to RFC 2606 @enway.invalid
-- ------------------------------------------------------------------------------
UPDATE auth.users u
SET email = regexp_replace(u.email, '@enway\.com$', '@enway.invalid', 'i'),
    updated_at = now()
WHERE EXISTS (
    SELECT 1 FROM public.profiles p WHERE p.id = u.id
)
  AND lower(COALESCE(u.email, '')) LIKE '%@enway.com';

UPDATE auth.identities i
SET identity_data = jsonb_set(
        i.identity_data,
        '{email}',
        to_jsonb(regexp_replace(i.identity_data->>'email', '@enway\.com$', '@enway.invalid', 'i')),
        false
    ),
    updated_at = now()
WHERE i.provider = 'email'
  AND EXISTS (
      SELECT 1 FROM public.profiles p WHERE p.id = i.user_id
  )
  AND lower(COALESCE(i.identity_data->>'email', '')) LIKE '%@enway.com';

-- ------------------------------------------------------------------------------
-- 2. Clean Up Historical Orphan auth.users Without Matching public.profiles
-- ------------------------------------------------------------------------------
DELETE FROM auth.refresh_tokens rt
WHERE rt.user_id IN (
    SELECT u.id::text
    FROM auth.users u
    LEFT JOIN public.profiles p ON p.id = u.id
    WHERE p.id IS NULL
);

DELETE FROM auth.sessions s
WHERE s.user_id IN (
    SELECT u.id
    FROM auth.users u
    LEFT JOIN public.profiles p ON p.id = u.id
    WHERE p.id IS NULL
);

DELETE FROM auth.identities i
WHERE i.user_id IN (
    SELECT u.id
    FROM auth.users u
    LEFT JOIN public.profiles p ON p.id = u.id
    WHERE p.id IS NULL
);

DELETE FROM auth.users u
WHERE NOT EXISTS (
    SELECT 1 FROM public.profiles p WHERE p.id = u.id
);

-- ------------------------------------------------------------------------------
-- 3. Upgrade super_admin_review_password_reset(): Revoke Active Sessions on Approve
-- ------------------------------------------------------------------------------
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

    -- P0-2: Immediately revoke all active sessions & refresh tokens of the target user
    DELETE FROM auth.refresh_tokens
    WHERE user_id = v_req.user_id::text;

    DELETE FROM auth.sessions
    WHERE user_id = v_req.user_id;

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
        'message', '已成功核验并批准该改密申请，新密码已正式生效并已强制下线旧登录会话！'
    );
END;
$$;

REVOKE ALL ON FUNCTION public.super_admin_review_password_reset(UUID, BOOLEAN, TEXT, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.super_admin_review_password_reset(UUID, BOOLEAN, TEXT, TEXT) TO authenticated;

-- ------------------------------------------------------------------------------
-- 4. Upgrade cancel_own_password_reset_request(): Wipe Blind Verification Hash
-- ------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.cancel_own_password_reset_request()
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
    v_uid UUID := (SELECT auth.uid());
    v_count INT := 0;
BEGIN
    IF v_uid IS NULL THEN
        RAISE EXCEPTION '未登录。';
    END IF;

    UPDATE public.password_reset_requests
    SET status = 'canceled',
        review_note = '用户自主撤销了改密申请',
        requested_encrypted_password = '',
        verification_code = NULL,
        verification_code_hash = NULL
    WHERE user_id = v_uid AND status = 'pending';

    GET DIAGNOSTICS v_count = ROW_COUNT;

    RETURN jsonb_build_object(
        'success', true,
        'canceled_count', v_count
    );
END;
$$;

REVOKE ALL ON FUNCTION public.cancel_own_password_reset_request() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.cancel_own_password_reset_request() TO authenticated;

-- ------------------------------------------------------------------------------
-- 5. Harden handle_new_user(): Enforce @enway.invalid + Strict Username Match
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

    -- Enforce strict username format AND synthetic RFC 2606 @enway.invalid domain on ALL signups
    IF extracted_username !~ '^[a-z0-9_-]{3,20}$' THEN
        RAISE EXCEPTION '用户名/学号仅支持 3~20 位字母、数字、下划线或短横线。';
    END IF;

    IF lower(COALESCE(NEW.email, '')) <> (extracted_username || '@enway.invalid') THEN
        RAISE EXCEPTION '非法注册邮箱格式，请通过官方入口提交用户名注册。';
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

-- ------------------------------------------------------------------------------
-- 6. Harden get_registration_quota_status(): Fail-Closed Default
-- ------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.get_registration_quota_status()
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_limit INT := 0;
    v_enabled BOOLEAN := false;
    v_student_count INT := 0;
BEGIN
    SELECT max_students_limit, registration_enabled
    INTO v_limit, v_enabled
    FROM public.system_settings
    WHERE id = 1;

    v_limit := COALESCE(v_limit, 0);
    v_enabled := COALESCE(v_enabled, false);

    IF v_limit > 0 THEN
        SELECT count(*)::INT INTO v_student_count
        FROM public.profiles
        WHERE role = 'student';
    END IF;

    RETURN jsonb_build_object(
        'registration_enabled', v_enabled,
        'max_students_limit', v_limit,
        'current_student_count', v_student_count,
        'is_full', (v_limit > 0 AND v_student_count >= v_limit)
    );
END;
$$;

REVOKE ALL ON FUNCTION public.get_registration_quota_status() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_registration_quota_status() TO anon, authenticated;
