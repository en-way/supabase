-- ==============================================================================
-- Migration: 20261130000004_round2_security_hardening.sql
-- Description:
-- Round-2 red-team security & resilience incremental hardening:
-- 1. [R2-SEC-01] Fix trig_notify_github_exam_sync() statement-level crash guard
--    (TG_LEVEL = 'ROW'), add per-tx O(1) short-circuit, skip status-only
--    approved<->pending_delete toggles, isolate Vault/pg_net exceptions, check
--    v_token before burning cooldown, and convert sync triggers to FOR EACH ROW.
-- 2. [R2-SEC-03] Eliminate username enumeration (error-message oracle + bcrypt
--    timing side-channel) in submit_unauthenticated_password_reset_request().
-- 3. [R2-SEC-04] Add FOR UPDATE row lock, NOT FOUND check, and strict state
--    machine transition guards to super_admin_handle_approval().
-- 4. [R2-SEC-09] Require published+approved exam & 5s update cooldown in
--    admin_submit_exam_edit_request(); only dispatch edge sync for published
--    exams in super_admin_approve_exam_edit() & super_admin_restore_exam_snapshot().
-- 5. [R2-SEC-10] Block empty passages: [] exam wipes, require non-empty JSON
--    array for question options, and enforce year/score numeric bounds in
--    _validate_exam_payload_uuids() and admin_save_exam_payload().
-- 6. [R2-SEC-11] Constrain profiles.avatar_url length/protocol and fix
--    handle_new_user() whitespace-only username fallback + 64-char cap.
-- 7. [Perf & DiD] Add composite indexes for rate-limit queries and revoke
--    residual DML grants on password_reset_requests.
-- ==============================================================================

-- ------------------------------------------------------------------------------
-- 1. [R2-SEC-01] Sync Trigger Safety, Error Isolation & Row-Level Conversion
-- ------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.trig_notify_github_exam_sync()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions, vault
AS $$
DECLARE
    v_last_dispatched TIMESTAMPTZ;
    v_now TIMESTAMPTZ := clock_timestamp();
    v_cooldown INTERVAL := interval '60 seconds';
    v_token TEXT;
    v_touches_published BOOLEAN := false;
    v_exam_id UUID;
BEGIN
    -- O(1) short-circuit if already dispatched in this transaction
    IF current_setting('enway.sync_dispatched_tx', true) = txid_current()::text THEN
        RETURN NULL;
    END IF;

    IF TG_LEVEL = 'ROW' THEN
        IF TG_TABLE_NAME = 'exams' THEN
            -- Skip status-only toggle between approved <-> pending_delete when
            -- published flag and exam content metadata are unchanged
            IF TG_OP = 'UPDATE'
               AND COALESCE(OLD.is_published, false) = true
               AND COALESCE(NEW.is_published, false) = true
               AND OLD.approval_status IN ('approved', 'pending_delete')
               AND NEW.approval_status IN ('approved', 'pending_delete')
               AND NEW.approval_status IS DISTINCT FROM OLD.approval_status
               AND NEW.title IS NOT DISTINCT FROM OLD.title
               AND NEW.category_id IS NOT DISTINCT FROM OLD.category_id
               AND NEW.year IS NOT DISTINCT FROM OLD.year
               AND NEW.exam_type IS NOT DISTINCT FROM OLD.exam_type
               AND NEW.duration_minutes IS NOT DISTINCT FROM OLD.duration_minutes
               AND NEW.total_score IS NOT DISTINCT FROM OLD.total_score
               AND NEW.pass_score IS NOT DISTINCT FROM OLD.pass_score THEN
                RETURN NULL;
            END IF;

            v_touches_published := (
                (TG_OP IN ('INSERT', 'UPDATE') AND COALESCE(NEW.is_published, false))
                OR (TG_OP IN ('UPDATE', 'DELETE') AND COALESCE(OLD.is_published, false))
            );
        ELSE
            v_exam_id := CASE WHEN TG_OP = 'DELETE' THEN OLD.exam_id ELSE NEW.exam_id END;
            SELECT EXISTS (
                SELECT 1 FROM public.exams e
                WHERE e.id = v_exam_id AND e.is_published = true
            ) INTO v_touches_published;
        END IF;
    ELSE
        v_touches_published := true;
    END IF;

    IF NOT v_touches_published THEN
        RETURN NULL;
    END IF;

    BEGIN
        SELECT last_sync_dispatched_at INTO v_last_dispatched
        FROM public.system_settings
        WHERE id = 1
        FOR UPDATE;

        IF v_last_dispatched IS NULL OR (v_now - v_last_dispatched) > v_cooldown THEN
            SELECT decrypted_secret INTO v_token
            FROM vault.decrypted_secrets
            WHERE name = 'github_dispatch_token'
            LIMIT 1;

            IF v_token IS NOT NULL AND length(v_token) > 0 THEN
                UPDATE public.system_settings
                SET last_sync_dispatched_at = v_now
                WHERE id = 1;

                PERFORM net.http_post(
                    url := 'https://api.github.com/repos/en-way/supabase/dispatches',
                    body := '{"event_type": "supabase_exam_sync"}'::jsonb,
                    headers := jsonb_build_object(
                        'Content-Type', 'application/json',
                        'Authorization', 'Bearer ' || v_token,
                        'User-Agent', 'Supabase-Webhook',
                        'Accept', 'application/vnd.github.v3+json'
                    )
                );
                PERFORM set_config('enway.sync_dispatched_tx', txid_current()::text, true);
            END IF;
        END IF;
    EXCEPTION WHEN OTHERS THEN
        RAISE WARNING '[trig_notify_github_exam_sync] sync dispatch failed: %', SQLERRM;
    END;

    RETURN NULL;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.trig_notify_github_exam_sync() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS tr_exams_sync ON public.exams;
CREATE TRIGGER tr_exams_sync
    AFTER INSERT OR UPDATE OR DELETE ON public.exams
    FOR EACH ROW EXECUTE FUNCTION public.trig_notify_github_exam_sync();

DROP TRIGGER IF EXISTS tr_passages_sync ON public.passages;
CREATE TRIGGER tr_passages_sync
    AFTER INSERT OR UPDATE OR DELETE ON public.passages
    FOR EACH ROW EXECUTE FUNCTION public.trig_notify_github_exam_sync();

DROP TRIGGER IF EXISTS tr_questions_sync ON public.questions;
CREATE TRIGGER tr_questions_sync
    AFTER INSERT OR UPDATE OR DELETE ON public.questions
    FOR EACH ROW EXECUTE FUNCTION public.trig_notify_github_exam_sync();

-- ------------------------------------------------------------------------------
-- 2. [R2-SEC-03] Anti-Enumeration & Constant-Work Unauthenticated Password Reset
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
    v_last_req TIMESTAMPTZ;
    v_daily_count INT := 0;
    v_has_pending BOOLEAN := false;
    v_uniform_msg TEXT := '若该账号符合条件，已受理密码重置申请，请联系超级管理员核验并审批后使用新密码登录。';
BEGIN
    input_username := trim(COALESCE(input_username, ''));
    IF length(input_username) = 0 THEN
        RAISE EXCEPTION '请输入账号用户名。';
    END IF;

    IF new_plain_password IS NULL OR length(new_plain_password) < 6 OR length(new_plain_password) > 72 THEN
        RAISE EXCEPTION '新密码长度须为 6 至 72 位。';
    END IF;

    -- Constant-work bcrypt upfront to eliminate timing side-channel across branches
    v_hash := extensions.crypt(new_plain_password, extensions.gen_salt('bf', 10));

    SELECT id, username, nickname, role INTO v_user
    FROM public.profiles
    WHERE lower(username) = lower(input_username)
    ORDER BY created_at ASC
    LIMIT 1
    FOR UPDATE;

    -- Anti-enumeration: identical uniform response for missing users & super_admin
    IF NOT FOUND OR v_user.role = 'super_admin' THEN
        RETURN jsonb_build_object(
            'success', true,
            'message', v_uniform_msg
        );
    END IF;

    SELECT EXISTS (
        SELECT 1 FROM public.password_reset_requests
        WHERE user_id = v_user.id AND status = 'pending'
    ) INTO v_has_pending;

    -- Anti-hijack: never let unauthenticated request cancel/overwrite an active pending request
    IF v_has_pending THEN
        RETURN jsonb_build_object(
            'success', true,
            'message', v_uniform_msg
        );
    END IF;

    SELECT max(created_at) INTO v_last_req
    FROM public.password_reset_requests
    WHERE user_id = v_user.id;

    -- Silent uniform response on cooldown/daily cap to prevent username oracle
    IF v_last_req IS NOT NULL AND (clock_timestamp() - v_last_req) < interval '60 seconds' THEN
        RETURN jsonb_build_object(
            'success', true,
            'message', v_uniform_msg
        );
    END IF;

    SELECT count(*)::INT INTO v_daily_count
    FROM public.password_reset_requests
    WHERE user_id = v_user.id
      AND created_at > now() - interval '24 hours';

    IF v_daily_count >= 5 THEN
        RETURN jsonb_build_object(
            'success', true,
            'message', v_uniform_msg
        );
    END IF;

    INSERT INTO public.password_reset_requests (
        user_id, username, nickname, role, requested_encrypted_password, status
    ) VALUES (
        v_user.id, v_user.username, v_user.nickname, v_user.role, v_hash, 'pending'
    );

    RETURN jsonb_build_object(
        'success', true,
        'message', v_uniform_msg
    );
END;
$$;

REVOKE EXECUTE ON FUNCTION public.submit_unauthenticated_password_reset_request(TEXT, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.submit_unauthenticated_password_reset_request(TEXT, TEXT) TO anon, authenticated;

-- ------------------------------------------------------------------------------
-- 3. [R2-SEC-04] Strict State Machine & Row Lock for super_admin_handle_approval
-- ------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.super_admin_handle_approval(exam_id UUID, action_type TEXT)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_exam RECORD;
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

REVOKE EXECUTE ON FUNCTION public.super_admin_handle_approval(UUID, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.super_admin_handle_approval(UUID, TEXT) TO authenticated;

-- ------------------------------------------------------------------------------
-- 4. [R2-SEC-09 & R2-SEC-10] Payload Bounds, Non-Empty Passages/Options & Cooldowns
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

    v_p JSONB;
    v_p_ord INT;
    v_raw_p_id TEXT;
    v_p_uuid UUID;
    v_seen_p_ids UUID[] := ARRAY[]::UUID[];

    v_q JSONB;
    v_q_ord INT;
    v_raw_q_id TEXT;
    v_q_uuid UUID;
    v_seen_q_ids UUID[] := ARRAY[]::UUID[];
    v_total_questions INT := 0;
    v_passage_count INT := 0;
BEGIN
    IF p_payload IS NULL OR jsonb_typeof(p_payload) <> 'object' THEN
        RAISE EXCEPTION '提交的试卷数据必须为有效 JSON 对象。';
    END IF;

    IF octet_length(p_payload::text) > 2097152 THEN
        RAISE EXCEPTION '试卷载荷大小超出 2MB 安全上限。';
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

        v_raw_p_id := NULLIF(trim(COALESCE(v_p->>'id', '')), '');
        IF v_raw_p_id IS NOT NULL THEN
            IF v_raw_p_id !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' THEN
                RAISE EXCEPTION '第 % 个篇章包含非法 UUID: %', v_p_ord, v_raw_p_id;
            END IF;
            v_p_uuid := v_raw_p_id::UUID;
            IF v_p_uuid = ANY(v_seen_p_ids) THEN
                RAISE EXCEPTION '检测到重复的篇章 ID: %', v_p_uuid;
            END IF;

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

                IF jsonb_typeof(v_q->'options') <> 'array' OR jsonb_array_length(v_q->'options') < 1 THEN
                    RAISE EXCEPTION '第 % 个篇章第 % 题的 options 必须为非空 JSON 数组。', v_p_ord, v_q_ord;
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

                    v_seen_q_ids := array_append(v_seen_q_ids, v_q_uuid);
                END IF;
            END LOOP;
        END IF;
    END LOOP;
END;
$$;

REVOKE EXECUTE ON FUNCTION public._validate_exam_payload_uuids(UUID, JSONB, BOOLEAN) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.admin_submit_exam_edit_request(
    p_exam_id UUID,
    p_proposed_payload JSONB,
    p_base_hash TEXT,
    p_change_summary TEXT DEFAULT ''
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
    v_uid UUID := (select auth.uid());
    v_exam RECORD;
    v_existing RECORD;
    v_req_id UUID;
    v_clean_summary TEXT := trim(COALESCE(p_change_summary, ''));
    v_clean_base_hash TEXT := trim(COALESCE(p_base_hash, ''));
    v_proposed_hash TEXT;
    v_recent_count INT := 0;
    v_title TEXT;
    v_category_id TEXT;
BEGIN
    IF NOT public.is_admin() OR v_uid IS NULL THEN
        RAISE EXCEPTION '权限不足：仅管理员可提交真题修改提案。';
    END IF;

    IF p_exam_id IS NULL THEN
        RAISE EXCEPTION '试卷 ID 不能为空。';
    END IF;

    IF length(v_clean_summary) > 1000 THEN
        RAISE EXCEPTION '修改摘要长度不能超过 1000 字符。';
    END IF;

    IF length(v_clean_base_hash) > 128 THEN
        RAISE EXCEPTION '基线哈希长度不合法。';
    END IF;

    SELECT id, is_published, approval_status INTO v_exam
    FROM public.exams
    WHERE id = p_exam_id;

    IF NOT FOUND THEN
        RAISE EXCEPTION '未找到指定试卷 (id=%)。', p_exam_id;
    END IF;

    IF COALESCE(v_exam.is_published, false) <> true OR COALESCE(v_exam.approval_status, '') <> 'approved' THEN
        RAISE EXCEPTION '仅已发布的已审核试卷支持提交修改提案（草稿请直接编辑）。';
    END IF;

    PERFORM public._validate_exam_payload_uuids(p_exam_id, p_proposed_payload, false);

    v_title := trim(COALESCE(p_proposed_payload->>'title', ''));
    IF length(v_title) = 0 THEN
        RAISE EXCEPTION '试卷标题 title 不能为空。';
    END IF;

    v_category_id := trim(COALESCE(p_proposed_payload->>'category_id', ''));
    IF length(v_category_id) = 0 OR NOT EXISTS (SELECT 1 FROM public.categories WHERE id = v_category_id) THEN
        RAISE EXCEPTION '试卷科目分类 category_id 无效: %', v_category_id;
    END IF;

    IF length(v_clean_base_hash) = 0 THEN
        v_clean_base_hash := public._compute_exam_payload_hash(public._build_exam_canonical_payload(p_exam_id));
    END IF;

    v_proposed_hash := public._compute_exam_payload_hash(p_proposed_payload);

    -- Serialize concurrent requests per admin profile
    PERFORM 1 FROM public.profiles WHERE id = v_uid FOR UPDATE;

    SELECT id, updated_at INTO v_existing
    FROM public.exam_edit_requests
    WHERE exam_id = p_exam_id
      AND submitted_by = v_uid
      AND status = 'pending'
    FOR UPDATE;

    IF FOUND THEN
        IF v_existing.updated_at IS NOT NULL AND (clock_timestamp() - v_existing.updated_at) < interval '5 seconds' THEN
            RAISE EXCEPTION '更新提案过于频繁，请 5 秒后再试。';
        END IF;

        UPDATE public.exam_edit_requests
        SET proposed_payload = p_proposed_payload,
            proposed_hash = v_proposed_hash,
            base_hash = v_clean_base_hash,
            change_summary = v_clean_summary,
            updated_at = now()
        WHERE id = v_existing.id;

        RETURN jsonb_build_object(
            'success', true,
            'request_id', v_existing.id,
            'proposed_hash', v_proposed_hash,
            'updated_existing', true
        );
    END IF;

    SELECT count(*)::INT INTO v_recent_count
    FROM public.exam_edit_requests
    WHERE submitted_by = v_uid
      AND created_at > now() - interval '1 hour';

    IF v_recent_count >= 20 THEN
        RAISE EXCEPTION '提交过于频繁：1 小时内最多新建 20 条修改提案，请稍后再试。';
    END IF;

    INSERT INTO public.exam_edit_requests (
        exam_id,
        submitted_by,
        status,
        proposed_payload,
        proposed_hash,
        base_hash,
        change_summary
    )
    VALUES (
        p_exam_id,
        v_uid,
        'pending',
        p_proposed_payload,
        v_proposed_hash,
        v_clean_base_hash,
        v_clean_summary
    )
    RETURNING id INTO v_req_id;

    RETURN jsonb_build_object(
        'success', true,
        'request_id', v_req_id,
        'proposed_hash', v_proposed_hash,
        'updated_existing', false
    );
END;
$$;

REVOKE EXECUTE ON FUNCTION public.admin_submit_exam_edit_request(UUID, JSONB, TEXT, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_submit_exam_edit_request(UUID, JSONB, TEXT, TEXT) TO authenticated;

CREATE OR REPLACE FUNCTION public.admin_save_exam_payload(
    p_exam_id UUID,
    p_payload JSONB,
    p_preserve_missing_ids BOOLEAN DEFAULT false
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
    v_preserve_missing BOOLEAN := COALESCE(p_preserve_missing_ids, false);

    v_exam RECORD;
    v_title TEXT;
    v_category_id TEXT;
    v_year INT;
    v_exam_type TEXT;
    v_duration INT;
    v_total_score NUMERIC(5,2);
    v_pass_score NUMERIC(5,2);
    v_raw_num TEXT;
    v_passage_count INT := 0;

    v_kept_passage_ids UUID[] := ARRAY[]::UUID[];
    v_kept_question_ids UUID[] := ARRAY[]::UUID[];
    v_total_questions INT := 0;

    v_p JSONB;
    v_p_ord INT;
    v_raw_p_id TEXT;
    v_candidate_p_uuid UUID;
    v_p_uuid UUID;
    v_p_section_type TEXT;
    v_p_title TEXT;
    v_p_content TEXT;
    v_p_sort_order INT;

    v_q JSONB;
    v_q_ord INT;
    v_raw_q_id TEXT;
    v_candidate_q_uuid UUID;
    v_q_uuid UUID;
    v_q_type TEXT;
    v_q_stem TEXT;
    v_q_options JSONB;
    v_q_correct TEXT;
    v_q_explanation TEXT;
    v_q_points NUMERIC(5,2);
    v_q_sort_order INT;
BEGIN
    IF NOT public.is_admin() THEN
        RAISE EXCEPTION '权限不足：仅管理员有权编辑试卷内容。';
    END IF;

    IF v_preserve_missing AND NOT public.is_super_admin() THEN
        RAISE EXCEPTION '权限不足：仅超级管理员允许指定原 UUID 恢复写入。';
    END IF;

    IF p_exam_id IS NULL THEN
        RAISE EXCEPTION '试卷 ID 不能为空。';
    END IF;

    IF p_payload IS NULL OR jsonb_typeof(p_payload) <> 'object' THEN
        RAISE EXCEPTION '提交的试卷 JSON 必须为有效对象。';
    END IF;

    IF octet_length(p_payload::text) > 2097152 THEN
        RAISE EXCEPTION '试卷载荷大小超出 2MB 安全上限。';
    END IF;

    SELECT * INTO v_exam
    FROM public.exams
    WHERE id = p_exam_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION '未找到指定试卷 (id=%)。', p_exam_id;
    END IF;

    IF NOT public.is_super_admin() AND (
        v_exam.is_published = true
        OR COALESCE(v_exam.approval_status, '') NOT IN ('pending_upload', 'rejected')
    ) THEN
        RAISE EXCEPTION '权限不足：仅未发布的待审核/已驳回草稿允许普通管理员直接修改，已审核发布或待审删除的试卷仅超级管理员可修改内容。';
    END IF;

    v_title := trim(COALESCE(p_payload->>'title', ''));
    IF length(v_title) = 0 THEN
        RAISE EXCEPTION '试卷标题 title 不能为空。';
    END IF;

    v_category_id := trim(COALESCE(p_payload->>'category_id', ''));
    IF length(v_category_id) = 0 OR NOT EXISTS (SELECT 1 FROM public.categories WHERE id = v_category_id) THEN
        RAISE EXCEPTION '试卷科目分类 category_id 无效: %', v_category_id;
    END IF;

    v_raw_num := NULLIF(trim(COALESCE(p_payload->>'year', '')), '');
    IF (p_payload ? 'year') AND v_raw_num IS NOT NULL THEN
        IF v_raw_num !~ '^\d{4}$' THEN
            RAISE EXCEPTION '试卷年份 year 格式不合法: %', v_raw_num;
        END IF;
        v_year := v_raw_num::INT;
        IF v_year < 1900 OR v_year > 2100 THEN
            RAISE EXCEPTION '试卷年份 year 必须在 1900 至 2100 之间。';
        END IF;
    ELSE
        v_year := v_exam.year;
    END IF;

    v_exam_type := COALESCE(NULLIF(trim(COALESCE(p_payload->>'exam_type', '')), ''), 'real');
    IF v_exam_type NOT IN ('real', 'mock') THEN
        RAISE EXCEPTION '试卷类型 exam_type 必须为 real 或 mock。';
    END IF;

    v_raw_num := NULLIF(trim(COALESCE(p_payload->>'duration_minutes', '')), '');
    IF v_raw_num IS NOT NULL THEN
        IF v_raw_num !~ '^\d{1,4}$' THEN
            RAISE EXCEPTION '考试时长 duration_minutes 格式不合法: %', v_raw_num;
        END IF;
        v_duration := v_raw_num::INT;
    ELSE
        v_duration := 75;
    END IF;
    IF v_duration <= 0 OR v_duration > 600 THEN
        RAISE EXCEPTION '考试时长 duration_minutes 必须在 1 至 600 分钟之间。';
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

    UPDATE public.exams
    SET title = v_title,
        category_id = v_category_id,
        year = v_year,
        exam_type = v_exam_type,
        duration_minutes = v_duration,
        total_score = v_total_score,
        pass_score = v_pass_score
    WHERE id = p_exam_id;

    FOR v_p, v_p_ord IN
        SELECT elem, ord::INT
        FROM jsonb_array_elements(p_payload->'passages') WITH ORDINALITY AS t(elem, ord)
    LOOP
        IF jsonb_typeof(v_p) <> 'object' THEN
            RAISE EXCEPTION '第 % 个篇章格式必须为 JSON 对象。', v_p_ord;
        END IF;

        v_p_section_type := COALESCE(NULLIF(trim(COALESCE(v_p->>'section_type', '')), ''), 'reading');
        IF v_p_section_type NOT IN ('reading', 'cloze', 'single') THEN
            RAISE EXCEPTION '第 % 个篇章的 section_type 不合法: %', v_p_ord, v_p_section_type;
        END IF;

        v_p_title := COALESCE(NULLIF(trim(COALESCE(v_p->>'title', '')), ''), 'Passage ' || v_p_ord);
        v_p_content := COALESCE(v_p->>'content', '');
        v_p_sort_order := COALESCE(NULLIF(trim(COALESCE(v_p->>'sort_order', '')), '')::INT, v_p_ord);

        v_raw_p_id := NULLIF(trim(COALESCE(v_p->>'id', '')), '');
        v_candidate_p_uuid := NULL;
        v_p_uuid := NULL;

        IF v_raw_p_id ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' THEN
            v_candidate_p_uuid := v_raw_p_id::UUID;
            SELECT id INTO v_p_uuid
            FROM public.passages
            WHERE id = v_candidate_p_uuid AND exam_id = p_exam_id;

            IF v_p_uuid IS NULL AND EXISTS (
                SELECT 1 FROM public.passages
                WHERE id = v_candidate_p_uuid AND exam_id <> p_exam_id
            ) THEN
                RAISE EXCEPTION '安全校验拦截：篇章 ID % 属于其他试卷，禁止跨卷写入。', v_candidate_p_uuid;
            END IF;
        ELSIF v_raw_p_id IS NOT NULL AND v_preserve_missing THEN
            RAISE EXCEPTION '第 % 个篇章包含非法 UUID: %', v_p_ord, v_raw_p_id;
        END IF;

        IF v_p_uuid IS NOT NULL THEN
            IF v_p_uuid = ANY(v_kept_passage_ids) THEN
                RAISE EXCEPTION '检测到重复的篇章 ID: %', v_p_uuid;
            END IF;
            UPDATE public.passages
            SET category_id = v_category_id,
                section_type = v_p_section_type,
                title = v_p_title,
                content = v_p_content,
                sort_order = v_p_sort_order
            WHERE id = v_p_uuid AND exam_id = p_exam_id;
        ELSIF v_preserve_missing AND v_candidate_p_uuid IS NOT NULL THEN
            IF v_candidate_p_uuid = ANY(v_kept_passage_ids) THEN
                RAISE EXCEPTION '检测到重复的篇章 ID: %', v_candidate_p_uuid;
            END IF;
            INSERT INTO public.passages (id, exam_id, category_id, section_type, title, content, sort_order)
            VALUES (v_candidate_p_uuid, p_exam_id, v_category_id, v_p_section_type, v_p_title, v_p_content, v_p_sort_order)
            RETURNING id INTO v_p_uuid;
        ELSE
            INSERT INTO public.passages (exam_id, category_id, section_type, title, content, sort_order)
            VALUES (p_exam_id, v_category_id, v_p_section_type, v_p_title, v_p_content, v_p_sort_order)
            RETURNING id INTO v_p_uuid;
        END IF;

        v_kept_passage_ids := array_append(v_kept_passage_ids, v_p_uuid);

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
                    RAISE EXCEPTION '第 % 个篇章的第 % 道题目格式必须为 JSON 对象。', v_p_ord, v_q_ord;
                END IF;

                v_q_stem := trim(COALESCE(v_q->>'stem', ''));
                IF length(v_q_stem) = 0 THEN
                    RAISE EXCEPTION '第 % 个篇章的第 % 道题目缺少题干 stem。', v_p_ord, v_q_ord;
                END IF;

                v_q_options := v_q->'options';
                IF v_q_options IS NULL OR jsonb_typeof(v_q_options) <> 'array' OR jsonb_array_length(v_q_options) < 1 THEN
                    RAISE EXCEPTION '第 % 个篇章的第 % 道题目 options 必须为非空 JSON 数组。', v_p_ord, v_q_ord;
                END IF;

                v_q_correct := trim(COALESCE(v_q->>'correct_answer', ''));
                IF length(v_q_correct) = 0 THEN
                    RAISE EXCEPTION '第 % 个篇章的第 % 道题目缺少正确答案 correct_answer。', v_p_ord, v_q_ord;
                END IF;

                v_q_type := COALESCE(NULLIF(trim(COALESCE(v_q->>'q_type', '')), ''), 'reading_item');
                IF v_q_type NOT IN ('choice', 'cloze_item', 'reading_item') THEN
                    RAISE EXCEPTION '第 % 个篇章的第 % 道题目 q_type 不合法: %', v_p_ord, v_q_ord, v_q_type;
                END IF;

                v_q_explanation := COALESCE(NULLIF(trim(COALESCE(v_q->>'explanation', '')), ''), '暂无详细解析');

                v_raw_num := NULLIF(trim(COALESCE(v_q->>'points', '')), '');
                IF v_raw_num IS NOT NULL THEN
                    IF v_raw_num !~ '^\d{1,3}(\.\d{1,2})?$' THEN
                        RAISE EXCEPTION '第 % 个篇章的第 % 道题目分值 points 格式不合法: %', v_p_ord, v_q_ord, v_raw_num;
                    END IF;
                    v_q_points := v_raw_num::NUMERIC(5,2);
                ELSE
                    v_q_points := 2.00;
                END IF;
                IF v_q_points < 0 OR v_q_points > 999.99 THEN
                    RAISE EXCEPTION '第 % 个篇章的第 % 道题目分值 points 必须在 0 至 999.99 之间。', v_p_ord, v_q_ord;
                END IF;

                v_q_sort_order := COALESCE(NULLIF(trim(COALESCE(v_q->>'sort_order', '')), '')::INT, v_q_ord);

                v_raw_q_id := NULLIF(trim(COALESCE(v_q->>'id', '')), '');
                v_candidate_q_uuid := NULL;
                v_q_uuid := NULL;

                IF v_raw_q_id ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' THEN
                    v_candidate_q_uuid := v_raw_q_id::UUID;
                    SELECT id INTO v_q_uuid
                    FROM public.questions
                    WHERE id = v_candidate_q_uuid AND exam_id = p_exam_id;

                    IF v_q_uuid IS NULL AND EXISTS (
                        SELECT 1 FROM public.questions
                        WHERE id = v_candidate_q_uuid AND exam_id <> p_exam_id
                    ) THEN
                        RAISE EXCEPTION '安全校验拦截：题目 ID % 属于其他试卷，禁止跨卷写入。', v_candidate_q_uuid;
                    END IF;
                ELSIF v_raw_q_id IS NOT NULL AND v_preserve_missing THEN
                    RAISE EXCEPTION '第 % 个篇章的第 % 道题目包含非法 UUID: %', v_p_ord, v_q_ord, v_raw_q_id;
                END IF;

                IF v_q_uuid IS NOT NULL THEN
                    IF v_q_uuid = ANY(v_kept_question_ids) THEN
                        RAISE EXCEPTION '检测到重复的题目 ID: %', v_q_uuid;
                    END IF;
                    UPDATE public.questions
                    SET passage_id = v_p_uuid,
                        category_id = v_category_id,
                        q_type = v_q_type,
                        stem = v_q_stem,
                        options = v_q_options,
                        correct_answer = v_q_correct,
                        explanation = v_q_explanation,
                        points = v_q_points,
                        sort_order = v_q_sort_order
                    WHERE id = v_q_uuid AND exam_id = p_exam_id;
                ELSIF v_preserve_missing AND v_candidate_q_uuid IS NOT NULL THEN
                    IF v_candidate_q_uuid = ANY(v_kept_question_ids) THEN
                        RAISE EXCEPTION '检测到重复的题目 ID: %', v_candidate_q_uuid;
                    END IF;
                    INSERT INTO public.questions (
                        id, exam_id, passage_id, category_id, q_type,
                        stem, options, correct_answer, explanation, points, sort_order
                    )
                    VALUES (
                        v_candidate_q_uuid, p_exam_id, v_p_uuid, v_category_id, v_q_type,
                        v_q_stem, v_q_options, v_q_correct, v_q_explanation, v_q_points, v_q_sort_order
                    )
                    RETURNING id INTO v_q_uuid;
                ELSE
                    INSERT INTO public.questions (
                        exam_id, passage_id, category_id, q_type,
                        stem, options, correct_answer, explanation, points, sort_order
                    )
                    VALUES (
                        p_exam_id, v_p_uuid, v_category_id, v_q_type,
                        v_q_stem, v_q_options, v_q_correct, v_q_explanation, v_q_points, v_q_sort_order
                    )
                    RETURNING id INTO v_q_uuid;
                END IF;

                v_kept_question_ids := array_append(v_kept_question_ids, v_q_uuid);
            END LOOP;
        END IF;
    END LOOP;

    DELETE FROM public.questions
    WHERE exam_id = p_exam_id
      AND NOT (id = ANY(v_kept_question_ids));

    DELETE FROM public.passages
    WHERE exam_id = p_exam_id
      AND NOT (id = ANY(v_kept_passage_ids));

    RETURN jsonb_build_object(
        'success', true,
        'exam_id', p_exam_id,
        'passages_count', COALESCE(array_length(v_kept_passage_ids, 1), 0),
        'questions_count', COALESCE(array_length(v_kept_question_ids, 1), 0)
    );
END;
$$;

REVOKE EXECUTE ON FUNCTION public.admin_save_exam_payload(UUID, JSONB, BOOLEAN) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_save_exam_payload(UUID, JSONB, BOOLEAN) TO authenticated;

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
    v_req RECORD;
    v_is_published BOOLEAN := false;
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

    SELECT * INTO v_req
    FROM public.exam_edit_requests
    WHERE id = p_request_id AND status = 'pending'
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION '未找到对应的待审批修改提案，或该提案已被处理。';
    END IF;

    v_actual_proposed_hash := COALESCE(
        NULLIF(v_req.proposed_hash, ''),
        public._compute_exam_payload_hash(v_req.proposed_payload)
    );

    IF v_expected_hash IS NOT NULL AND v_actual_proposed_hash IS DISTINCT FROM v_expected_hash THEN
        RAISE EXCEPTION '[STALE_PROPOSAL] 修改提案内容自页面打开后已发生变动，请刷新重新核对 Diff 后再批准。';
    END IF;

    SELECT COALESCE(is_published, false) INTO v_is_published
    FROM public.exams
    WHERE id = v_req.exam_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION '关联试卷不存在或已被删除 (exam_id=%)。', v_req.exam_id;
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

    IF v_is_published THEN
        BEGIN
            v_sync_msg := public.sync_exams_to_cloudflare();
            v_sync_ok := (v_sync_msg NOT LIKE '同步请求已跳过%');
        EXCEPTION WHEN OTHERS THEN
            v_sync_ok := false;
            v_sync_msg := SQLERRM;
        END;
    ELSE
        v_sync_ok := true;
        v_sync_msg := '未发布草稿无需触发边缘同步';
    END IF;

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

REVOKE EXECUTE ON FUNCTION public.super_admin_approve_exam_edit(UUID, TEXT, BOOLEAN, SMALLINT, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.super_admin_approve_exam_edit(UUID, TEXT, BOOLEAN, SMALLINT, TEXT) TO authenticated;

CREATE OR REPLACE FUNCTION public.super_admin_restore_exam_snapshot(
    p_exam_id UUID,
    p_slot_no SMALLINT,
    p_backup_slot SMALLINT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
    v_is_published BOOLEAN := false;
    v_snap RECORD;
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
            v_sync_ok := false;
            v_sync_msg := SQLERRM;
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

REVOKE EXECUTE ON FUNCTION public.super_admin_restore_exam_snapshot(UUID, SMALLINT, SMALLINT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.super_admin_restore_exam_snapshot(UUID, SMALLINT, SMALLINT) TO authenticated;

-- ------------------------------------------------------------------------------
-- 5. [R2-SEC-11] profiles.avatar_url Validation & handle_new_user() Fallback Fix
-- ------------------------------------------------------------------------------
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'chk_profiles_avatar_url') THEN
        ALTER TABLE public.profiles
            ADD CONSTRAINT chk_profiles_avatar_url
            CHECK (
                avatar_url IS NULL
                OR avatar_url = ''
                OR (
                    length(avatar_url) <= 512
                    AND avatar_url !~ '[\x01-\x1f\x7f\\]'
                    AND (avatar_url ~ '^/[^/]' OR avatar_url ~* '^https?://')
                )
            );
    END IF;
END $$;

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
    settings_reg_enabled BOOLEAN := true;
BEGIN
    SELECT max_students_limit, registration_enabled
    INTO settings_limit, settings_reg_enabled
    FROM public.system_settings
    WHERE id = 1
    FOR UPDATE;

    IF settings_reg_enabled = false THEN
        RAISE EXCEPTION '系统已关闭新用户注册，请联系管理员。';
    END IF;

    SELECT count(*)::INT INTO super_admin_count FROM public.profiles WHERE role = 'super_admin';
    SELECT count(*)::INT INTO total_profiles_count FROM public.profiles;

    -- Only cold-start empty database may mint initial super_admin
    IF super_admin_count = 0 AND total_profiles_count = 0 THEN
        assigned_role := 'super_admin';
    ELSE
        assigned_role := 'student';

        IF settings_limit > 0 THEN
            SELECT count(*)::INT INTO student_count FROM public.profiles WHERE role = 'student';
            IF student_count >= settings_limit THEN
                RAISE EXCEPTION '当前注册学员人数已达系统上限（%人），暂停新用户注册。', settings_limit;
            END IF;
        END IF;
    END IF;

    raw_user_meta := NEW.raw_user_meta_data;
    extracted_username := left(
        COALESCE(
            NULLIF(trim(COALESCE(raw_user_meta->>'username', '')), ''),
            split_part(NEW.email, '@', 1)
        ),
        64
    );
    extracted_nickname := left(
        COALESCE(
            NULLIF(trim(COALESCE(raw_user_meta->>'nickname', '')), ''),
            extracted_username
        ),
        64
    );

    INSERT INTO public.profiles (id, username, nickname, role, created_at, updated_at)
    VALUES (NEW.id, extracted_username, extracted_nickname, assigned_role, now(), now())
    ON CONFLICT (id) DO UPDATE SET
        updated_at = now();

    RETURN NEW;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM PUBLIC, anon, authenticated;

-- ------------------------------------------------------------------------------
-- 6. [Perf & Defense-in-Depth] Rate-Limit Indexes & Residual DML Revocation
-- ------------------------------------------------------------------------------
CREATE INDEX IF NOT EXISTS idx_pwd_requests_user_created
    ON public.password_reset_requests (user_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_exam_edit_requests_submitted_created
    ON public.exam_edit_requests (submitted_by, created_at DESC);

REVOKE INSERT, UPDATE, DELETE ON public.password_reset_requests FROM anon, authenticated;

NOTIFY pgrst, 'reload schema';
