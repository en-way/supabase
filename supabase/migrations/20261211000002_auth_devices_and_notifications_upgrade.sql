-- ==============================================================================
-- Migration: 20261211000002_auth_devices_and_notifications_upgrade.sql
-- Purpose:
--   1. Private brute-force lockout table public._password_change_attempts (RLS + 0 policies)
--   2. Unified self-service RPC public.change_own_password(old, new) for ALL roles
--      (bcrypt old-password check, 15m/5-attempt lockout with non-rolling-back JSONB,
--       revokes other devices' sessions while keeping current session_id, cancels pending resets)
--   3. Native login devices RPCs: public.get_my_login_sessions() (masked IP) &
--      public.revoke_my_login_session(p_session_id, p_revoke_all_others)
--   4. Contract Super Admin password approval strictly to forgot-password blind resets:
--      DROP submit_password_reset_request(TEXT), enforce 100% blind 6-char code check
--   5. Multi-message inbox notifications table public.site_notifications (non-pinned,
--      bell-only) with RLS + super_admin RPCs (upsert / toggle / delete)
-- ==============================================================================

-- ------------------------------------------------------------------------------
-- 1. Private Brute-Force Lockout Table for Self-Service Password Changes
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public._password_change_attempts (
    user_id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    failed_attempts INT NOT NULL DEFAULT 0,
    window_started_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    locked_until TIMESTAMPTZ,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public._password_change_attempts ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public._password_change_attempts FROM PUBLIC, anon, authenticated;

-- ------------------------------------------------------------------------------
-- 2. Unified Self-Service Password Change RPC (All Roles Must Verify Old Password)
-- ------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.change_own_password(
    old_plain_password TEXT,
    new_plain_password TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
    v_uid UUID := (SELECT auth.uid());
    v_now TIMESTAMPTZ := now();
    v_current_hash TEXT;
    v_attempt public._password_change_attempts%ROWTYPE;
    v_has_attempt BOOLEAN := false;
    v_next_attempts INT := 1;
    v_max_attempts CONSTANT INT := 5;
    v_window CONSTANT INTERVAL := interval '15 minutes';
    v_retry_sec INT := 0;
    v_session_id_text TEXT;
    v_current_session_id UUID := NULL;
    v_revoked_sessions INT := 0;
BEGIN
    IF v_uid IS NULL THEN
        RETURN jsonb_build_object(
            'success', false,
            'error_code', 'UNAUTHENTICATED',
            'message', '未检测到有效登录状态，请先登录后重试。'
        );
    END IF;

    IF old_plain_password IS NULL OR length(old_plain_password) = 0 THEN
        RETURN jsonb_build_object(
            'success', false,
            'error_code', 'MISSING_OLD_PASSWORD',
            'message', '请输入当前正在使用的原密码。'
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
            'message', '新密码长度须至少 8 位（不超过 72 字节），且必须同时包含字母和数字。'
        );
    END IF;

    IF new_plain_password = old_plain_password THEN
        RETURN jsonb_build_object(
            'success', false,
            'error_code', 'SAME_PASSWORD',
            'message', '新密码不能与原密码相同，请设置一个新密码。'
        );
    END IF;

    PERFORM pg_advisory_xact_lock(hashtext('change_own_password:' || v_uid::text));

    SELECT * INTO v_attempt
    FROM public._password_change_attempts
    WHERE user_id = v_uid
    FOR UPDATE;
    v_has_attempt := FOUND;

    IF v_has_attempt AND v_attempt.locked_until IS NOT NULL AND v_attempt.locked_until > v_now THEN
        v_retry_sec := GREATEST(1, CEIL(EXTRACT(EPOCH FROM (v_attempt.locked_until - v_now)))::INT);
        RETURN jsonb_build_object(
            'success', false,
            'error_code', 'LOCKED',
            'remaining_attempts', 0,
            'retry_after_seconds', v_retry_sec,
            'message', format('原密码连续输错次数过多，账号改密已临时锁定，请 %s 分钟后再试。', GREATEST(1, CEIL(v_retry_sec / 60.0)::INT))
        );
    END IF;

    SELECT u.encrypted_password INTO v_current_hash
    FROM auth.users u
    WHERE u.id = v_uid
    FOR UPDATE;

    IF NOT FOUND OR v_current_hash IS NULL OR length(v_current_hash) < 20 THEN
        RETURN jsonb_build_object(
            'success', false,
            'error_code', 'ACCOUNT_NOT_FOUND',
            'message', '未找到当前账号凭据，请重新登录后再试。'
        );
    END IF;

    IF extensions.crypt(old_plain_password, v_current_hash) IS DISTINCT FROM v_current_hash THEN
        IF v_has_attempt AND (v_now - v_attempt.window_started_at) <= v_window THEN
            v_next_attempts := COALESCE(v_attempt.failed_attempts, 0) + 1;
        ELSE
            v_next_attempts := 1;
        END IF;

        IF v_next_attempts >= v_max_attempts THEN
            INSERT INTO public._password_change_attempts (
                user_id, failed_attempts, window_started_at, locked_until, updated_at
            ) VALUES (
                v_uid, v_next_attempts,
                CASE WHEN v_has_attempt AND (v_now - v_attempt.window_started_at) <= v_window THEN v_attempt.window_started_at ELSE v_now END,
                v_now + v_window,
                v_now
            )
            ON CONFLICT (user_id) DO UPDATE SET
                failed_attempts = EXCLUDED.failed_attempts,
                window_started_at = EXCLUDED.window_started_at,
                locked_until = EXCLUDED.locked_until,
                updated_at = EXCLUDED.updated_at;

            RETURN jsonb_build_object(
                'success', false,
                'error_code', 'LOCKED',
                'remaining_attempts', 0,
                'retry_after_seconds', 900,
                'message', '原密码连续输错已达 5 次上限，为保护账号安全已锁定改密 15 分钟。如忘记原密码，请点击下方「忘记原密码」申请超管重置。'
            );
        END IF;

        INSERT INTO public._password_change_attempts (
            user_id, failed_attempts, window_started_at, locked_until, updated_at
        ) VALUES (
            v_uid, v_next_attempts,
            CASE WHEN v_has_attempt AND (v_now - v_attempt.window_started_at) <= v_window THEN v_attempt.window_started_at ELSE v_now END,
            NULL,
            v_now
        )
        ON CONFLICT (user_id) DO UPDATE SET
            failed_attempts = EXCLUDED.failed_attempts,
            window_started_at = EXCLUDED.window_started_at,
            locked_until = NULL,
            updated_at = EXCLUDED.updated_at;

        RETURN jsonb_build_object(
            'success', false,
            'error_code', 'INVALID_OLD_PASSWORD',
            'remaining_attempts', GREATEST(0, v_max_attempts - v_next_attempts),
            'message', format('原密码不正确，还可重试 %s 次。', GREATEST(0, v_max_attempts - v_next_attempts))
        );
    END IF;

    -- Old password verified: atomically update password hash
    UPDATE auth.users
    SET encrypted_password = extensions.crypt(new_plain_password, extensions.gen_salt('bf', 10)),
        updated_at = v_now
    WHERE id = v_uid;

    -- Clear failed attempts record
    DELETE FROM public._password_change_attempts
    WHERE user_id = v_uid;

    -- Keep current device session alive while revoking all OTHER devices' sessions
    v_session_id_text := NULLIF(btrim(COALESCE((SELECT auth.jwt()) ->> 'session_id', '')), '');
    IF v_session_id_text IS NOT NULL AND v_session_id_text ~ '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$' THEN
        v_current_session_id := v_session_id_text::UUID;

        DELETE FROM auth.refresh_tokens
        WHERE user_id = v_uid::text
          AND session_id IS DISTINCT FROM v_current_session_id;

        DELETE FROM auth.sessions
        WHERE user_id = v_uid
          AND id <> v_current_session_id;
        GET DIAGNOSTICS v_revoked_sessions = ROW_COUNT;
    END IF;

    -- Cancel any pending forgot-password reset requests & wipe hashes
    UPDATE public.password_reset_requests
    SET status = 'canceled',
        review_note = '用户本人已通过原密码自助修改密码，挂起申请自动作废',
        requested_encrypted_password = '',
        verification_code = NULL,
        verification_code_hash = NULL
    WHERE user_id = v_uid AND status = 'pending';

    RETURN jsonb_build_object(
        'success', true,
        'revoked_other_sessions', v_revoked_sessions,
        'message', CASE
            WHEN v_revoked_sessions > 0 THEN format('密码修改成功，即刻生效！已自动下线其他 %s 台设备的登录状态。', v_revoked_sessions)
            ELSE '密码修改成功，即刻生效！当前设备已保持登录状态。'
        END
    );
END;
$$;

REVOKE ALL ON FUNCTION public.change_own_password(TEXT, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.change_own_password(TEXT, TEXT) TO authenticated;

-- ------------------------------------------------------------------------------
-- 3. Native Login Device Inspection & Remote Sign-Out RPCs (Masked IP)
-- ------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public._mask_session_ip(p_ip INET)
RETURNS TEXT
LANGUAGE plpgsql
IMMUTABLE
SET search_path = public, pg_temp
AS $$
DECLARE
    v_host TEXT;
    v_parts TEXT[];
BEGIN
    IF p_ip IS NULL THEN
        RETURN '未知网络';
    END IF;
    v_host := host(p_ip);
    IF family(p_ip) = 4 THEN
        v_parts := string_to_array(v_host, '.');
        IF array_length(v_parts, 1) = 4 THEN
            RETURN v_parts[1] || '.' || v_parts[2] || '.*.*';
        END IF;
        RETURN '*.*.*.*';
    ELSE
        v_parts := string_to_array(v_host, ':');
        RETURN COALESCE(NULLIF(v_parts[1], ''), '0') || ':' || COALESCE(NULLIF(v_parts[2], ''), '0') || ':*:*';
    END IF;
END;
$$;

REVOKE ALL ON FUNCTION public._mask_session_ip(INET) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.get_my_login_sessions()
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
    v_uid UUID := (SELECT auth.uid());
    v_session_id_text TEXT;
    v_current_session_id UUID := NULL;
    v_sessions JSONB := '[]'::jsonb;
BEGIN
    IF v_uid IS NULL THEN
        RAISE EXCEPTION '未登录，无法查询登录设备。';
    END IF;

    v_session_id_text := NULLIF(btrim(COALESCE((SELECT auth.jwt()) ->> 'session_id', '')), '');
    IF v_session_id_text IS NOT NULL AND v_session_id_text ~ '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$' THEN
        v_current_session_id := v_session_id_text::UUID;
    END IF;

    SELECT COALESCE(
        jsonb_agg(
            jsonb_build_object(
                'id', sub.id,
                'created_at', sub.created_at,
                'updated_at', sub.updated_at,
                'refreshed_at', sub.refreshed_at_utc,
                'user_agent', COALESCE(sub.user_agent, ''),
                'masked_ip', public._mask_session_ip(sub.ip),
                'is_current', (v_current_session_id IS NOT NULL AND sub.id = v_current_session_id)
            )
            ORDER BY (v_current_session_id IS NOT NULL AND sub.id = v_current_session_id) DESC,
                     sub.last_seen DESC
        ),
        '[]'::jsonb
    )
    INTO v_sessions
    FROM (
        SELECT
            s.id,
            s.created_at,
            s.updated_at,
            CASE WHEN s.refreshed_at IS NOT NULL THEN (s.refreshed_at AT TIME ZONE 'UTC') ELSE NULL END AS refreshed_at_utc,
            COALESCE(
                CASE WHEN s.refreshed_at IS NOT NULL THEN (s.refreshed_at AT TIME ZONE 'UTC') ELSE NULL END,
                s.updated_at,
                s.created_at
            ) AS last_seen,
            s.user_agent,
            s.ip
        FROM auth.sessions s
        WHERE s.user_id = v_uid
          AND (s.not_after IS NULL OR s.not_after > now())
        ORDER BY last_seen DESC
        LIMIT 30
    ) sub;

    RETURN jsonb_build_object(
        'success', true,
        'current_session_id', v_current_session_id,
        'sessions', v_sessions
    );
END;
$$;

REVOKE ALL ON FUNCTION public.get_my_login_sessions() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_my_login_sessions() TO authenticated;

CREATE OR REPLACE FUNCTION public.revoke_my_login_session(
    p_session_id UUID DEFAULT NULL,
    p_revoke_all_others BOOLEAN DEFAULT false
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
    v_uid UUID := (SELECT auth.uid());
    v_session_id_text TEXT;
    v_current_session_id UUID := NULL;
    v_revoked_count INT := 0;
BEGIN
    IF v_uid IS NULL THEN
        RAISE EXCEPTION '未登录，无法管理登录设备。';
    END IF;

    v_session_id_text := NULLIF(btrim(COALESCE((SELECT auth.jwt()) ->> 'session_id', '')), '');
    IF v_session_id_text IS NOT NULL AND v_session_id_text ~ '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$' THEN
        v_current_session_id := v_session_id_text::UUID;
    END IF;

    IF COALESCE(p_revoke_all_others, false) THEN
        IF v_current_session_id IS NULL THEN
            RETURN jsonb_build_object(
                'success', false,
                'revoked_count', 0,
                'message', '无法识别当前设备会话，已中止批量下线以防误踢本机。'
            );
        END IF;

        DELETE FROM auth.refresh_tokens
        WHERE user_id = v_uid::text
          AND session_id IS DISTINCT FROM v_current_session_id;

        DELETE FROM auth.sessions
        WHERE user_id = v_uid
          AND id <> v_current_session_id;
        GET DIAGNOSTICS v_revoked_count = ROW_COUNT;

        RETURN jsonb_build_object(
            'success', true,
            'revoked_count', v_revoked_count,
            'message', CASE
                WHEN v_revoked_count > 0 THEN format('已强制下线其他 %s 台登录设备！', v_revoked_count)
                ELSE '当前没有其他在线设备。'
            END
        );
    END IF;

    IF p_session_id IS NULL THEN
        RETURN jsonb_build_object(
            'success', false,
            'revoked_count', 0,
            'message', '请指定需要下线的设备会话。'
        );
    END IF;

    IF v_current_session_id IS NOT NULL AND p_session_id = v_current_session_id THEN
        RETURN jsonb_build_object(
            'success', false,
            'revoked_count', 0,
            'message', '当前正在使用的设备请通过「安全退出系统」退出登录。'
        );
    END IF;

    DELETE FROM auth.refresh_tokens
    WHERE user_id = v_uid::text
      AND session_id = p_session_id;

    DELETE FROM auth.sessions
    WHERE user_id = v_uid
      AND id = p_session_id;
    GET DIAGNOSTICS v_revoked_count = ROW_COUNT;

    IF v_revoked_count = 0 THEN
        RETURN jsonb_build_object(
            'success', false,
            'revoked_count', 0,
            'message', '该设备会话已失效或已被下线。'
        );
    END IF;

    RETURN jsonb_build_object(
        'success', true,
        'revoked_count', v_revoked_count,
        'message', '已成功将目标设备强制下线！'
    );
END;
$$;

REVOKE ALL ON FUNCTION public.revoke_my_login_session(UUID, BOOLEAN) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.revoke_my_login_session(UUID, BOOLEAN) TO authenticated;

-- ------------------------------------------------------------------------------
-- 4. Contract Password Approval Strictly to Forgot-Password Blind Resets
-- ------------------------------------------------------------------------------
DROP FUNCTION IF EXISTS public.submit_password_reset_request(TEXT);

UPDATE public.password_reset_requests
SET status = 'canceled',
    review_note = '系统升级为原密码自助改密，旧免核验申请已自动作废',
    requested_encrypted_password = '',
    verification_code = NULL,
    verification_code_hash = NULL
WHERE status = 'pending'
  AND request_source IS DISTINCT FROM 'unauthenticated';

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
        RAISE EXCEPTION '权限不足：仅超级管理员有权审批忘记密码重置申请。';
    END IF;

    IF approve IS NULL THEN
        RAISE EXCEPTION '审批决定 approve 不能为空。';
    END IF;

    SELECT * INTO v_req
    FROM public.password_reset_requests
    WHERE id = request_id AND status = 'pending'
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION '未找到对应的待审批重置申请或该申请已被处理。';
    END IF;

    -- Commit expiry cleanly rather than rolling back via RAISE EXCEPTION
    IF v_req.expires_at IS NOT NULL AND v_req.expires_at < now() THEN
        UPDATE public.password_reset_requests
        SET status = 'expired',
            reviewed_at = now(),
            reviewed_by = (SELECT auth.uid()),
            review_note = '忘记密码申请超过 24 小时已自动失效',
            requested_encrypted_password = '',
            verification_code = NULL,
            verification_code_hash = NULL
        WHERE id = request_id;

        IF approve THEN
            RETURN jsonb_build_object(
                'success', false,
                'error_code', 'EXPIRED',
                'invalidated', true,
                'message', '该忘记密码申请已超过 24 小时自动失效，请让用户重新提交并报出新核验码。'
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
            'message', '已驳回该忘记密码重置申请。'
        );
    END IF;

    -- Hard block super_admin password changes through approval queue
    SELECT role INTO v_target_role FROM public.profiles WHERE id = v_req.user_id;
    IF v_target_role = 'super_admin' THEN
        RAISE EXCEPTION '安全策略拦截：禁止通过审批队列修改超级管理员密码。';
    END IF;

    -- Unconditionally require forgot-password (unauthenticated) + blind 6-char verification code
    IF v_req.request_source IS DISTINCT FROM 'unauthenticated'
       OR v_req.verification_code_hash IS NULL
       OR length(v_req.verification_code_hash) < 20 THEN
        UPDATE public.password_reset_requests
        SET status = 'rejected',
            reviewed_at = now(),
            reviewed_by = (SELECT auth.uid()),
            review_note = '非忘记密码盲核申请或缺少有效盲核哈希，已自动作废',
            requested_encrypted_password = '',
            verification_code = NULL,
            verification_code_hash = NULL
        WHERE id = request_id;

        RETURN jsonb_build_object(
            'success', false,
            'error_code', 'INVALID_HASH',
            'invalidated', true,
            'message', '该申请缺少有效的忘记密码盲核凭据，已自动作废；记得原密码的用户请在个人中心自助修改。'
        );
    END IF;

    v_max_attempts := GREATEST(1, COALESCE(v_req.max_verify_attempts, 5));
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
                review_note = format('忘记密码核验码连续输错达上限（%s/%s 次），申请已自动作废', v_next_attempts, v_max_attempts),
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
                'message', format('核验码错误且已达上限（%s/%s 次），该重置申请已自动作废，请让用户重新发起。', v_next_attempts, v_max_attempts)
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

    IF v_req.requested_encrypted_password IS NULL OR length(v_req.requested_encrypted_password) < 20 THEN
        RAISE EXCEPTION '申请密文无效，请让用户重新提交。';
    END IF;

    UPDATE auth.users
    SET encrypted_password = v_req.requested_encrypted_password,
        updated_at = now()
    WHERE id = v_req.user_id;

    -- Immediately revoke all active sessions & refresh tokens of the target user
    DELETE FROM auth.refresh_tokens
    WHERE user_id = v_req.user_id::text;

    DELETE FROM auth.sessions
    WHERE user_id = v_req.user_id;

    UPDATE public.password_reset_requests
    SET status = 'approved',
        reviewed_at = now(),
        reviewed_by = (SELECT auth.uid()),
        review_note = COALESCE(NULLIF(trim(COALESCE(note, '')), ''), '超级管理员盲核审批通过'),
        requested_encrypted_password = '',
        verification_code = NULL,
        verification_code_hash = NULL
    WHERE id = request_id;

    RETURN jsonb_build_object(
        'success', true,
        'message', '已成功盲核并批准该忘记密码重置申请，新密码即刻生效并已强制下线旧会话！'
    );
END;
$$;

REVOKE ALL ON FUNCTION public.super_admin_review_password_reset(UUID, BOOLEAN, TEXT, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.super_admin_review_password_reset(UUID, BOOLEAN, TEXT, TEXT) TO authenticated;

-- ------------------------------------------------------------------------------
-- 5. Multi-Message Inbox Notifications (Bell-Only, Non-Pinned) + Super Admin RPCs
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.site_notifications (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    title TEXT NOT NULL CHECK (char_length(btrim(title)) BETWEEN 1 AND 80),
    content TEXT NOT NULL CHECK (char_length(btrim(content)) BETWEEN 1 AND 1000),
    level TEXT NOT NULL DEFAULT 'info' CHECK (level IN ('info', 'warning', 'alert')),
    link_text TEXT NOT NULL DEFAULT '' CHECK (char_length(link_text) <= 40),
    link_url TEXT NOT NULL DEFAULT '' CHECK (char_length(link_url) <= 300),
    is_published BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL
);

CREATE INDEX IF NOT EXISTS idx_site_notifications_published_created
    ON public.site_notifications (is_published, created_at DESC);

ALTER TABLE public.site_notifications ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.site_notifications FROM PUBLIC, anon;
GRANT SELECT ON TABLE public.site_notifications TO authenticated;

DROP POLICY IF EXISTS "Authenticated can read published site notifications" ON public.site_notifications;
CREATE POLICY "Authenticated can read published site notifications"
    ON public.site_notifications
    FOR SELECT
    TO authenticated
    USING (is_published = true OR public.is_super_admin());

CREATE OR REPLACE FUNCTION public.super_admin_upsert_notification(
    p_id UUID DEFAULT NULL,
    p_title TEXT DEFAULT '',
    p_content TEXT DEFAULT '',
    p_level TEXT DEFAULT 'info',
    p_link_text TEXT DEFAULT '',
    p_link_url TEXT DEFAULT '',
    p_is_published BOOLEAN DEFAULT true
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
    v_uid UUID := (SELECT auth.uid());
    v_title TEXT := btrim(COALESCE(p_title, ''));
    v_content TEXT := btrim(COALESCE(p_content, ''));
    v_level TEXT := lower(btrim(COALESCE(p_level, 'info')));
    v_link_text TEXT := btrim(COALESCE(p_link_text, ''));
    v_link_url TEXT := btrim(COALESCE(p_link_url, ''));
    v_published BOOLEAN := COALESCE(p_is_published, true);
    v_row public.site_notifications%ROWTYPE;
BEGIN
    IF NOT public.is_super_admin() THEN
        RAISE EXCEPTION '权限不足：仅超级管理员有权发布或编辑通知中心消息。';
    END IF;

    IF char_length(v_title) < 1 OR char_length(v_title) > 80 THEN
        RAISE EXCEPTION '通知标题长度须在 1 到 80 个字符之间。';
    END IF;

    IF char_length(v_content) < 1 OR char_length(v_content) > 1000 THEN
        RAISE EXCEPTION '通知正文长度须在 1 到 1000 个字符之间。';
    END IF;

    IF v_level NOT IN ('info', 'warning', 'alert') THEN
        v_level := 'info';
    END IF;

    IF char_length(v_link_text) > 40 THEN
        RAISE EXCEPTION '跳转按钮文案最多 40 个字符。';
    END IF;

    IF char_length(v_link_url) > 300 THEN
        RAISE EXCEPTION '跳转链接长度不可超过 300 个字符。';
    END IF;

    IF v_link_url <> '' THEN
        IF NOT (
            (left(v_link_url, 1) = '/' AND left(v_link_url, 2) <> '//')
            OR v_link_url ~* '^https?://'
        ) THEN
            RAISE EXCEPTION '跳转链接仅允许站内相对路径（/开头）或 http(s):// 网址。';
        END IF;
    END IF;

    IF p_id IS NULL THEN
        INSERT INTO public.site_notifications (
            title, content, level, link_text, link_url, is_published, created_by
        ) VALUES (
            v_title, v_content, v_level, v_link_text, v_link_url, v_published, v_uid
        )
        RETURNING * INTO v_row;
    ELSE
        UPDATE public.site_notifications
        SET title = v_title,
            content = v_content,
            level = v_level,
            link_text = v_link_text,
            link_url = v_link_url,
            is_published = v_published,
            updated_at = now()
        WHERE id = p_id
        RETURNING * INTO v_row;

        IF NOT FOUND THEN
            RAISE EXCEPTION '未找到对应的通知消息，可能已被删除。';
        END IF;
    END IF;

    RETURN jsonb_build_object(
        'success', true,
        'notification', to_jsonb(v_row)
    );
END;
$$;

REVOKE ALL ON FUNCTION public.super_admin_upsert_notification(UUID, TEXT, TEXT, TEXT, TEXT, TEXT, BOOLEAN) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.super_admin_upsert_notification(UUID, TEXT, TEXT, TEXT, TEXT, TEXT, BOOLEAN) TO authenticated;

CREATE OR REPLACE FUNCTION public.super_admin_toggle_notification(
    p_id UUID,
    p_is_published BOOLEAN
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
    v_row public.site_notifications%ROWTYPE;
BEGIN
    IF NOT public.is_super_admin() THEN
        RAISE EXCEPTION '权限不足：仅超级管理员有权切换通知上架状态。';
    END IF;

    IF p_id IS NULL THEN
        RAISE EXCEPTION '通知 ID 不能为空。';
    END IF;

    UPDATE public.site_notifications
    SET is_published = COALESCE(p_is_published, false),
        updated_at = now()
    WHERE id = p_id
    RETURNING * INTO v_row;

    IF NOT FOUND THEN
        RAISE EXCEPTION '未找到对应的通知消息。';
    END IF;

    RETURN jsonb_build_object(
        'success', true,
        'notification', to_jsonb(v_row)
    );
END;
$$;

REVOKE ALL ON FUNCTION public.super_admin_toggle_notification(UUID, BOOLEAN) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.super_admin_toggle_notification(UUID, BOOLEAN) TO authenticated;

CREATE OR REPLACE FUNCTION public.super_admin_delete_notification(
    p_id UUID
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
    v_deleted INT := 0;
BEGIN
    IF NOT public.is_super_admin() THEN
        RAISE EXCEPTION '权限不足：仅超级管理员有权删除通知消息。';
    END IF;

    IF p_id IS NULL THEN
        RAISE EXCEPTION '通知 ID 不能为空。';
    END IF;

    DELETE FROM public.site_notifications
    WHERE id = p_id;
    GET DIAGNOSTICS v_deleted = ROW_COUNT;

    IF v_deleted = 0 THEN
        RAISE EXCEPTION '未找到对应的通知消息或已被删除。';
    END IF;

    RETURN jsonb_build_object(
        'success', true,
        'deleted', v_deleted
    );
END;
$$;

REVOKE ALL ON FUNCTION public.super_admin_delete_notification(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.super_admin_delete_notification(UUID) TO authenticated;
