-- ==============================================================================
-- Migration: 20261211000003_security_audit_hardening.sql
-- Purpose:
--   1. Add authenticated-only forgot-password RPC
--      public.submit_authenticated_forgot_password_request(new_plain_password)
--      so logged-in users receive honest cooldown / cap / pending errors instead
--      of fake anti-enumeration decoy codes (still enforces 6-char blind check).
--   2. Harden public.change_own_password with pre-bcrypt octet_length cap (<=256)
--      against oversized-input CPU DoS.
--   3. Filter ghost sessions (all refresh tokens revoked) out of
--      public.get_my_login_sessions().
--   4. Tighten public.super_admin_upsert_notification link_url control/whitespace
--      checks and link_text/link_url pairing validation.
--   5. Resolve Supabase Advisor items: add covering index on
--      site_notifications(created_by) and merge duplicate user_backups SELECT
--      policies into a single permissive policy.
-- ==============================================================================

-- ------------------------------------------------------------------------------
-- 1. Authenticated Forgot-Password RPC (Honest Errors, Mandatory 6-Char Blind Code)
-- ------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.submit_authenticated_forgot_password_request(
    new_plain_password TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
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
            'message', '超级管理员账号不可通过审批流重置，请使用原密码自助修改或在 Supabase 控制台恢复。'
        );
    END IF;

    -- Auto-expire stale >24h pending requests first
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
            'message', '您已有正在审批中的忘记密码重置申请，请先联系超级管理员处理或撤销后再重新提交。'
        );
    END IF;

    -- Shared 60s cooldown & 5/24h daily cap with unauthenticated forgot-password endpoint
    SELECT max(created_at) INTO v_last_req
    FROM public.password_reset_requests
    WHERE user_id = v_uid
      AND request_source = 'unauthenticated';

    IF v_last_req IS NOT NULL AND (v_now - v_last_req) < interval '60 seconds' THEN
        v_wait_sec := GREATEST(1, CEIL(EXTRACT(EPOCH FROM (interval '60 seconds' - (v_now - v_last_req))))::INT);
        RETURN jsonb_build_object(
            'success', false,
            'error_code', 'COOLDOWN',
            'retry_after_seconds', v_wait_sec,
            'message', format('提交过于频繁，请 %s 秒后再重新发起忘记密码申请。', v_wait_sec)
        );
    END IF;

    SELECT count(*)::INT INTO v_daily_count
    FROM public.password_reset_requests
    WHERE user_id = v_uid
      AND request_source = 'unauthenticated'
      AND created_at > now() - interval '24 hours';

    IF v_daily_count >= 5 THEN
        RETURN jsonb_build_object(
            'success', false,
            'error_code', 'DAILY_LIMIT',
            'message', '24 小时内忘记密码申请次数已达 5 次上限，请稍后再试或直接联系超级管理员。'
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
        'unauthenticated', NULL, v_code_hash,
        0, 5, v_now + interval '24 hours'
    );

    RETURN jsonb_build_object(
        'success', true,
        'verification_code', v_code,
        'expires_in_hours', 24,
        'message', '已提交忘记密码重置申请（24 小时内有效）。下方 6 位核验码仅展示这一次且后台不可见，请立即保存并提供给超级管理员盲核批准。'
    );
END;
$$;

REVOKE ALL ON FUNCTION public.submit_authenticated_forgot_password_request(TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.submit_authenticated_forgot_password_request(TEXT) TO authenticated;

-- ------------------------------------------------------------------------------
-- 2. Harden change_own_password with Pre-Bcrypt Old-Password Length Cap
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

    IF octet_length(old_plain_password) > 256 THEN
        RETURN jsonb_build_object(
            'success', false,
            'error_code', 'INVALID_OLD_PASSWORD_LENGTH',
            'message', '原密码长度异常，请重新核对后输入。'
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

    UPDATE auth.users
    SET encrypted_password = extensions.crypt(new_plain_password, extensions.gen_salt('bf', 10)),
        updated_at = v_now
    WHERE id = v_uid;

    DELETE FROM public._password_change_attempts
    WHERE user_id = v_uid;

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
-- 3. Filter Ghost Sessions (All Refresh Tokens Revoked) in get_my_login_sessions
-- ------------------------------------------------------------------------------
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
          AND (
              (v_current_session_id IS NOT NULL AND s.id = v_current_session_id)
              OR EXISTS (
                  SELECT 1
                  FROM auth.refresh_tokens rt
                  WHERE rt.session_id = s.id
                    AND NOT COALESCE(rt.revoked, false)
              )
          )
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

-- ------------------------------------------------------------------------------
-- 4. Tighten Link URL & Link Text Pairing in super_admin_upsert_notification
-- ------------------------------------------------------------------------------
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

    IF v_link_text <> '' AND v_link_url = '' THEN
        RAISE EXCEPTION '填写了跳转按钮文案时，必须同时填写有效的跳转链接地址。';
    END IF;

    IF v_link_url <> '' THEN
        IF v_link_url ~ '[[:space:][:cntrl:]]' THEN
            RAISE EXCEPTION '跳转链接不可包含空白字符或控制字符。';
        END IF;

        IF NOT (
            (left(v_link_url, 1) = '/' AND left(v_link_url, 2) <> '//')
            OR v_link_url ~* '^https?://'
        ) THEN
            RAISE EXCEPTION '跳转链接仅允许站内相对路径（/开头）或 http(s):// 网址。';
        END IF;

        IF v_link_text = '' THEN
            v_link_text := '查看详情';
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

-- ------------------------------------------------------------------------------
-- 5. Supabase Advisor Cleanups (Covering Index + Merge Duplicate SELECT Policies)
-- ------------------------------------------------------------------------------
CREATE INDEX IF NOT EXISTS idx_site_notifications_created_by
    ON public.site_notifications (created_by);

DROP POLICY IF EXISTS "Users can read own backup metadata" ON public.user_backups;
DROP POLICY IF EXISTS "Super admins can read backup metadata" ON public.user_backups;
DROP POLICY IF EXISTS "Users or super admins can read backup metadata" ON public.user_backups;

CREATE POLICY "Users or super admins can read backup metadata"
    ON public.user_backups
    FOR SELECT
    TO authenticated
    USING (((SELECT auth.uid()) = user_id) OR public.is_super_admin());
