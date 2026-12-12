-- ==============================================================================
-- Migration: 20261211000004_round2_deep_security_hardening.sql
-- Purpose:
--   1. [P0] Revoke stray table-level write/TRUNCATE grants from authenticated on
--      site_notifications, categories, and exam_snapshots (Postgres RLS does not
--      block TRUNCATE).
--   2. [P0] Add public.is_current_session_active() verifying JWT session_id still
--      exists in auth.sessions (not_after IS NULL OR not_after > now()), and
--      enforce it across is_admin, is_super_admin, login device RPCs, password
--      RPCs, cloud backup lease/commit RPCs, and touch_user_activity.
--   3. [P1] Separate authenticated forgot-password requests (request_source =
--      'authenticated') from anonymous unauthenticated requests to stop false
--      intrusion alarms & anonymous quota starvation while still enforcing 100%
--      mandatory 6-char blind verification hash in super_admin_review_password_reset.
--   4. [P1] Refresh created_at when publishing a draft notification via
--      super_admin_toggle_notification so newly published drafts trigger unread.
--   5. [P2] Unify strict URL validation (whitespace, control chars, backslash,
--      length caps, link_text/link_url pairing) across both
--      super_admin_upsert_notification and super_admin_update_announcement, and
--      reject malformed usernames before bcrypt in unauthenticated forgot-password.
-- ==============================================================================

-- ------------------------------------------------------------------------------
-- 1. P0: Tighten Table-Level ACLs (Block TRUNCATE / Stray Write Privileges)
-- ------------------------------------------------------------------------------
REVOKE ALL ON TABLE public.site_notifications FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.site_notifications TO authenticated;

REVOKE INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER ON TABLE public.categories FROM PUBLIC, anon, authenticated;
REVOKE INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER ON TABLE public.exam_snapshots FROM PUBLIC, anon, authenticated;

-- ------------------------------------------------------------------------------
-- 2. P0: Active-Session Guard Helper & Role Gate Hardening
-- ------------------------------------------------------------------------------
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
    );
END;
$$;

REVOKE ALL ON FUNCTION public.is_current_session_active() FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
    SELECT public.is_current_session_active()
       AND EXISTS (
           SELECT 1
           FROM public.profiles
           WHERE id = (SELECT auth.uid())
             AND role IN ('admin', 'super_admin')
       );
$$;

CREATE OR REPLACE FUNCTION public.is_super_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
    SELECT public.is_current_session_active()
       AND EXISTS (
           SELECT 1
           FROM public.profiles
           WHERE id = (SELECT auth.uid())
             AND role = 'super_admin'
       );
$$;

-- ------------------------------------------------------------------------------
-- 3. P0: Enforce Active Session on Login Devices, Password & Backup RPCs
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
        RETURN jsonb_build_object(
            'success', false,
            'error_code', 'UNAUTHENTICATED',
            'message', '未登录，无法查询登录设备。'
        );
    END IF;

    IF NOT public.is_current_session_active() THEN
        RETURN jsonb_build_object(
            'success', false,
            'error_code', 'SESSION_REVOKED',
            'message', '当前设备登录会话已失效或已被远程下线，请重新登录。'
        );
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
        RETURN jsonb_build_object(
            'success', false,
            'error_code', 'UNAUTHENTICATED',
            'revoked_count', 0,
            'message', '未登录，无法管理登录设备。'
        );
    END IF;

    IF NOT public.is_current_session_active() THEN
        RETURN jsonb_build_object(
            'success', false,
            'error_code', 'SESSION_REVOKED',
            'revoked_count', 0,
            'message', '当前设备登录会话已失效或已被远程下线，请重新登录。'
        );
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
    v_role TEXT := 'student';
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

    IF NOT public.is_current_session_active() THEN
        RETURN jsonb_build_object(
            'success', false,
            'error_code', 'SESSION_REVOKED',
            'message', '当前设备登录会话已失效或已被远程下线，请重新登录。'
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

    SELECT COALESCE(p.role, 'student') INTO v_role
    FROM public.profiles p
    WHERE p.id = v_uid;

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
                'message', CASE
                    WHEN v_role = 'super_admin' THEN '原密码连续输错已达 5 次上限，为保护账号安全已锁定改密 15 分钟。请 15 分钟后重试，或在 Supabase 控制台恢复。'
                    ELSE '原密码连续输错已达 5 次上限，为保护账号安全已锁定改密 15 分钟。如忘记原密码，请点击下方「忘记原密码」申请超管重置。'
                END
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

    IF NOT public.is_current_session_active() THEN
        RAISE EXCEPTION 'SESSION_REVOKED: 当前设备登录会话已失效或已被远程下线，请重新登录。';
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

CREATE OR REPLACE FUNCTION public.touch_user_activity()
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
    IF public.is_current_session_active() THEN
        UPDATE public.profiles
        SET last_active_at = now()
        WHERE id = (SELECT auth.uid())
          AND (last_active_at IS NULL OR last_active_at < now() - INTERVAL '5 minutes');
    END IF;
END;
$$;

CREATE OR REPLACE FUNCTION public.prepare_user_backup_upload(
    p_expected_hash TEXT DEFAULT NULL::TEXT,
    p_force BOOLEAN DEFAULT false,
    p_ack_drift_token UUID DEFAULT NULL::UUID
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
    v_lease_token UUID;
    v_wait_sec INTEGER;
    v_expected_hash TEXT := NULLIF(btrim(COALESCE(p_expected_hash, '')), '');
BEGIN
    IF v_uid IS NULL THEN
        RAISE EXCEPTION 'Authentication required';
    END IF;

    IF NOT public.is_current_session_active() THEN
        RAISE EXCEPTION 'SESSION_REVOKED: 当前设备登录会话已失效或已被远程下线，请重新登录。';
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

    IF v_has_lease AND v_lease.expires_at > v_now THEN
        v_wait_sec := GREATEST(1, CEIL(EXTRACT(EPOCH FROM (v_lease.expires_at - v_now)))::INTEGER);
        RETURN jsonb_build_object(
            'ok', false,
            'code', 'LEASE_BUSY',
            'retry_after_seconds', LEAST(60, v_wait_sec)
        );
    END IF;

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

CREATE OR REPLACE FUNCTION public.commit_user_backup_metadata(
    p_lease_token UUID,
    p_summary JSONB,
    p_expected_hash TEXT DEFAULT NULL::TEXT,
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

    IF NOT public.is_current_session_active() THEN
        RAISE EXCEPTION 'SESSION_REVOKED: 当前设备登录会话已失效或已被远程下线，请重新登录。';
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

-- ------------------------------------------------------------------------------
-- 4. P1: Separate Authenticated vs Unauthenticated Forgot-Password + 100% Blind Check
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

    -- Dedicated quota isolated from anonymous /login spam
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
            'message', format('提交过于频繁，请 %s 秒后再重新发起忘记密码申请。', v_wait_sec)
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
        'authenticated', NULL, v_code_hash,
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

    SELECT role INTO v_target_role FROM public.profiles WHERE id = v_req.user_id;
    IF v_target_role = 'super_admin' THEN
        RAISE EXCEPTION '安全策略拦截：禁止通过审批队列修改超级管理员密码。';
    END IF;

    -- Both authenticated forgot-password and unauthenticated forgot-password MUST carry a valid blind hash
    IF v_req.request_source NOT IN ('authenticated', 'unauthenticated')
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

-- Reject malformed usernames before spending bcrypt cycles on unauthenticated forgot-password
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
    input_username := lower(trim(COALESCE(input_username, '')));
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

    IF input_username !~ '^[a-z0-9_-]{3,20}$' THEN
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

-- ------------------------------------------------------------------------------
-- 5. P1/P2: Draft Publish Timestamp + Unified Backslash/Whitespace/Length Validation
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
        IF position('\' in v_link_url) > 0 OR v_link_url ~ '[[:space:][:cntrl:]]' THEN
            RAISE EXCEPTION '跳转链接不可包含空白字符、控制字符或反斜杠。';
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
            created_at = CASE WHEN NOT is_published AND v_published THEN now() ELSE created_at END,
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
    v_target BOOLEAN := COALESCE(p_is_published, false);
BEGIN
    IF NOT public.is_super_admin() THEN
        RAISE EXCEPTION '权限不足：仅超级管理员有权切换通知上架状态。';
    END IF;

    IF p_id IS NULL THEN
        RAISE EXCEPTION '通知 ID 不能为空。';
    END IF;

    UPDATE public.site_notifications
    SET created_at = CASE WHEN NOT is_published AND v_target THEN now() ELSE created_at END,
        is_published = v_target,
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

CREATE OR REPLACE FUNCTION public.super_admin_update_announcement(
    p_enabled BOOLEAN,
    p_text TEXT,
    p_type TEXT,
    p_link_text TEXT,
    p_link_url TEXT
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
    v_enabled BOOLEAN := COALESCE(p_enabled, false);
    v_text TEXT := btrim(COALESCE(p_text, ''));
    v_link_text TEXT := btrim(COALESCE(p_link_text, ''));
    v_clean_url TEXT := btrim(COALESCE(p_link_url, ''));
BEGIN
    IF NOT public.is_super_admin() THEN
        RAISE EXCEPTION '权限不足：仅超级管理员可发布与修改全站公告。';
    END IF;

    IF v_enabled AND char_length(v_text) = 0 THEN
        RAISE EXCEPTION '开启全站置顶公告时，公告正文不能为空。';
    END IF;

    IF char_length(v_text) > 500 THEN
        RAISE EXCEPTION '全站置顶公告正文不可超过 500 个字符。';
    END IF;

    IF char_length(v_link_text) > 40 THEN
        RAISE EXCEPTION '公告按钮文案不可超过 40 个字符。';
    END IF;

    IF char_length(v_clean_url) > 300 THEN
        RAISE EXCEPTION '公告链接长度不可超过 300 个字符。';
    END IF;

    IF v_link_text <> '' AND v_clean_url = '' THEN
        RAISE EXCEPTION '填写了公告按钮文案时，必须同时填写有效的跳转链接地址。';
    END IF;

    IF char_length(v_clean_url) > 0 THEN
        IF position('\' in v_clean_url) > 0 OR v_clean_url ~ '[[:space:][:cntrl:]]' THEN
            RAISE EXCEPTION '公告链接不可包含空白字符、控制字符或反斜杠。';
        END IF;
        IF NOT (
            (v_clean_url ~ '^/[^/]' OR v_clean_url = '/')
            OR v_clean_url ~* '^https?://'
        ) THEN
            RAISE EXCEPTION '公告链接仅支持站内单斜杠路径或 http/https 协议。';
        END IF;
        IF v_link_text = '' THEN
            v_link_text := '查看详情';
        END IF;
    END IF;

    UPDATE public.system_settings
    SET announcement_enabled = v_enabled,
        announcement_text = v_text,
        announcement_type = CASE WHEN p_type IN ('info', 'warning', 'alert') THEN p_type ELSE 'info' END,
        announcement_link_text = v_link_text,
        announcement_link_url = v_clean_url,
        announcement_updated_at = now(),
        updated_at = now()
    WHERE id = 1;

    RETURN true;
END;
$$;

REVOKE ALL ON FUNCTION public.super_admin_update_announcement(BOOLEAN, TEXT, TEXT, TEXT, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.super_admin_update_announcement(BOOLEAN, TEXT, TEXT, TEXT, TEXT) TO authenticated;
