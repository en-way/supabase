-- ==============================================================================
-- Migration: 20261202000001_round3_security_hardening.sql
-- Description:
-- Round-3 red-team security & resilience incremental hardening:
-- 1. [R3-DB-01] Global sliding-window throttle + concurrency semaphore before
--    bcrypt in submit_unauthenticated_password_reset_request(), username cap,
--    and UTF-8 byte-accurate octet_length(<=72) check in both reset RPCs.
-- 2. [R3-DB-02] Fix SubXID & system_settings lock storm in
--    trig_notify_github_exam_sync() via enway.sync_checked_tx O(1) guard and
--    handle cross-exam UPDATE moves (OLD.exam_id, NEW.exam_id).
-- 3. [R3-DB-03] Close direct-table REST write bypasses on exams/passages/questions
--    (cross-exam passage_id trigger + RLS, created_by = auth.uid(), cross-admin
--    draft isolation, table CHECK bounds, PK immutability) and add atomic RPC
--    admin_import_exam_payload().
-- 4. [R3-DB-04] Block zero-question exam wipes (v_total_questions >= 1),
--    strict sort_order & UUID validation, and full validation at submit time.
-- 5. [R3-DB-05] Harden super_admin_set_user_role() (null/lock/auto-close
--    demoted admin pending edits), super_admin_approve_exam_edit() (mandatory
--    expected hash, published+approved check, active admin submitter, sanitized
--    sync_message), super_admin_restore_exam_snapshot() (sanitized sync_message),
--    and super_admin_handle_approval() (non-empty publish & orphan edit cleanup).
-- 6. [R3-DB-06] Lock down public.system_settings (hide last_sync_dispatched_at,
--    drop direct FOR ALL policy, add CHECKs) & fix super_admin_update_settings
--    NULL fail-open bug.
-- 7. [R3-DB-07] Defense-in-depth grant minimization (revoke TRUNCATE/REFERENCES/
--    TRIGGER and unused anon/auth table DML; explicit EXECUTE grants).
-- ==============================================================================

-- ------------------------------------------------------------------------------
-- 1. [R3-DB-01] Internal Rate-Limit Store & Hardened Password Reset RPCs
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public._security_rate_limits (
    bucket_key TEXT PRIMARY KEY,
    window_start TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
    hit_count INT NOT NULL DEFAULT 0
);

ALTER TABLE public._security_rate_limits ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public._security_rate_limits FROM PUBLIC, anon, authenticated;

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
    v_uniform_msg TEXT := '若该账号符合条件，已受理密码重置申请，请联系超级管理员核验并审批后使用新密码登录。';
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

    -- Silently absorb oversized usernames without spending bcrypt CPU
    IF length(input_username) > 64 THEN
        RETURN jsonb_build_object(
            'success', true,
            'message', v_uniform_msg
        );
    END IF;

    -- Concurrency cap (max 2 concurrent unauthenticated bcrypt workers) before lookup/bcrypt
    IF NOT (pg_try_advisory_xact_lock(79192831, 1) OR pg_try_advisory_xact_lock(79192831, 2)) THEN
        RAISE EXCEPTION '当前密码重置请求繁忙，请稍后再试。';
    END IF;

    -- Global sliding-window throttle (max 15 calls / 60s across all unauthenticated callers)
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

    -- Constant-work bcrypt upfront (bounded by global throttle & concurrency cap above)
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
            'message', v_uniform_msg
        );
    END IF;

    SELECT EXISTS (
        SELECT 1 FROM public.password_reset_requests
        WHERE user_id = v_user.id AND status = 'pending'
    ) INTO v_has_pending;

    IF v_has_pending THEN
        RETURN jsonb_build_object(
            'success', true,
            'message', v_uniform_msg
        );
    END IF;

    SELECT max(created_at) INTO v_last_req
    FROM public.password_reset_requests
    WHERE user_id = v_user.id;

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

    SELECT max(created_at) INTO v_last_req
    FROM public.password_reset_requests
    WHERE user_id = v_uid;

    IF v_last_req IS NOT NULL AND (clock_timestamp() - v_last_req) < interval '60 seconds' THEN
        RAISE EXCEPTION '您刚刚已提交过改密申请，请 60 秒后再试。';
    END IF;

    SELECT count(*)::INT INTO v_daily_count
    FROM public.password_reset_requests
    WHERE user_id = v_uid
      AND created_at > now() - interval '24 hours';

    IF v_daily_count >= 5 THEN
        RAISE EXCEPTION '24 小时内改密申请次数已达上限（5 次），请联系超级管理员处理。';
    END IF;

    v_hash := extensions.crypt(new_plain_password, extensions.gen_salt('bf', 10));

    UPDATE public.password_reset_requests
    SET status = 'canceled',
        review_note = '用户重新提交了改密申请',
        requested_encrypted_password = ''
    WHERE user_id = v_uid AND status = 'pending';

    INSERT INTO public.password_reset_requests (
        user_id, username, nickname, role, requested_encrypted_password, status
    ) VALUES (
        v_uid, v_user.username, v_user.nickname, v_user.role, v_hash, 'pending'
    );

    RETURN jsonb_build_object(
        'success', true,
        'message', '已成功提交改密申请！请等待超级管理员审批，审批通过后即可使用新密码。'
    );
END;
$$;

REVOKE EXECUTE ON FUNCTION public.submit_password_reset_request(TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.submit_password_reset_request(TEXT) TO authenticated;

-- ------------------------------------------------------------------------------
-- 2. [R3-DB-02] Sync Trigger SubXID / Lock-Storm Fix & Cross-Exam Move Guard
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
    v_txid TEXT := txid_current()::text;
BEGIN
    IF current_setting('enway.sync_dispatched_tx', true) = v_txid
       OR current_setting('enway.sync_checked_tx', true) = v_txid THEN
        RETURN NULL;
    END IF;

    IF TG_LEVEL = 'ROW' THEN
        IF TG_TABLE_NAME = 'exams' THEN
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
            IF TG_OP = 'UPDATE' THEN
                SELECT EXISTS (
                    SELECT 1 FROM public.exams e
                    WHERE e.id IN (OLD.exam_id, NEW.exam_id) AND e.is_published = true
                ) INTO v_touches_published;
            ELSIF TG_OP = 'DELETE' THEN
                SELECT EXISTS (
                    SELECT 1 FROM public.exams e
                    WHERE e.id = OLD.exam_id AND e.is_published = true
                ) INTO v_touches_published;
            ELSE
                SELECT EXISTS (
                    SELECT 1 FROM public.exams e
                    WHERE e.id = NEW.exam_id AND e.is_published = true
                ) INTO v_touches_published;
            END IF;
        END IF;
    ELSE
        v_touches_published := true;
    END IF;

    IF NOT v_touches_published THEN
        RETURN NULL;
    END IF;

    -- Mark checked before entering subtransaction so bulk row updates allocate at most 1 SubXID
    PERFORM set_config('enway.sync_checked_tx', v_txid, true);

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
                PERFORM set_config('enway.sync_dispatched_tx', v_txid, true);
            END IF;
        END IF;
    EXCEPTION WHEN OTHERS THEN
        RAISE WARNING '[trig_notify_github_exam_sync] sync dispatch failed: %', SQLERRM;
    END;

    RETURN NULL;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.trig_notify_github_exam_sync() FROM PUBLIC, anon, authenticated;

-- ------------------------------------------------------------------------------
-- 3. [R3-DB-03] Direct-Table Write Hardening & Cross-Admin Draft Isolation
-- ------------------------------------------------------------------------------
DROP POLICY IF EXISTS "Admins can insert exams" ON public.exams;
CREATE POLICY "Admins can insert exams" ON public.exams
    FOR INSERT TO authenticated
    WITH CHECK (
        public.is_super_admin()
        OR (
            public.is_admin()
            AND is_published = false
            AND approval_status = 'pending_upload'
            AND created_by = (select auth.uid())
        )
    );

DROP POLICY IF EXISTS "Admins can insert passages" ON public.passages;
CREATE POLICY "Admins can insert passages" ON public.passages
    FOR INSERT TO authenticated
    WITH CHECK (
        public.is_super_admin()
        OR (
            public.is_admin()
            AND EXISTS (
                SELECT 1 FROM public.exams e
                WHERE e.id = passages.exam_id
                  AND e.is_published = false
                  AND e.approval_status IN ('pending_upload', 'rejected')
                  AND e.created_by = (select auth.uid())
            )
        )
    );

DROP POLICY IF EXISTS "Admins can update passages" ON public.passages;
CREATE POLICY "Admins can update passages" ON public.passages
    FOR UPDATE TO authenticated
    USING (
        public.is_super_admin()
        OR (
            public.is_admin()
            AND EXISTS (
                SELECT 1 FROM public.exams e
                WHERE e.id = passages.exam_id
                  AND e.is_published = false
                  AND e.approval_status IN ('pending_upload', 'rejected')
                  AND e.created_by = (select auth.uid())
            )
        )
    )
    WITH CHECK (
        public.is_super_admin()
        OR (
            public.is_admin()
            AND EXISTS (
                SELECT 1 FROM public.exams e
                WHERE e.id = passages.exam_id
                  AND e.is_published = false
                  AND e.approval_status IN ('pending_upload', 'rejected')
                  AND e.created_by = (select auth.uid())
            )
        )
    );

DROP POLICY IF EXISTS "Admins can delete passages" ON public.passages;
CREATE POLICY "Admins can delete passages" ON public.passages
    FOR DELETE TO authenticated
    USING (
        public.is_super_admin()
        OR (
            public.is_admin()
            AND EXISTS (
                SELECT 1 FROM public.exams e
                WHERE e.id = passages.exam_id
                  AND e.is_published = false
                  AND e.approval_status IN ('pending_upload', 'rejected')
                  AND e.created_by = (select auth.uid())
            )
        )
    );

DROP POLICY IF EXISTS "Admins can insert questions" ON public.questions;
CREATE POLICY "Admins can insert questions" ON public.questions
    FOR INSERT TO authenticated
    WITH CHECK (
        public.is_super_admin()
        OR (
            public.is_admin()
            AND EXISTS (
                SELECT 1 FROM public.exams e
                WHERE e.id = questions.exam_id
                  AND e.is_published = false
                  AND e.approval_status IN ('pending_upload', 'rejected')
                  AND e.created_by = (select auth.uid())
            )
            AND (
                questions.passage_id IS NULL
                OR EXISTS (
                    SELECT 1 FROM public.passages p
                    WHERE p.id = questions.passage_id
                      AND p.exam_id = questions.exam_id
                )
            )
        )
    );

DROP POLICY IF EXISTS "Admins can update questions" ON public.questions;
CREATE POLICY "Admins can update questions" ON public.questions
    FOR UPDATE TO authenticated
    USING (
        public.is_super_admin()
        OR (
            public.is_admin()
            AND EXISTS (
                SELECT 1 FROM public.exams e
                WHERE e.id = questions.exam_id
                  AND e.is_published = false
                  AND e.approval_status IN ('pending_upload', 'rejected')
                  AND e.created_by = (select auth.uid())
            )
        )
    )
    WITH CHECK (
        public.is_super_admin()
        OR (
            public.is_admin()
            AND EXISTS (
                SELECT 1 FROM public.exams e
                WHERE e.id = questions.exam_id
                  AND e.is_published = false
                  AND e.approval_status IN ('pending_upload', 'rejected')
                  AND e.created_by = (select auth.uid())
            )
            AND (
                questions.passage_id IS NULL
                OR EXISTS (
                    SELECT 1 FROM public.passages p
                    WHERE p.id = questions.passage_id
                      AND p.exam_id = questions.exam_id
                )
            )
        )
    );

DROP POLICY IF EXISTS "Admins can delete questions" ON public.questions;
CREATE POLICY "Admins can delete questions" ON public.questions
    FOR DELETE TO authenticated
    USING (
        public.is_super_admin()
        OR (
            public.is_admin()
            AND EXISTS (
                SELECT 1 FROM public.exams e
                WHERE e.id = questions.exam_id
                  AND e.is_published = false
                  AND e.approval_status IN ('pending_upload', 'rejected')
                  AND e.created_by = (select auth.uid())
            )
        )
    );

CREATE OR REPLACE FUNCTION public.guard_questions_passage_exam()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
    IF NEW.passage_id IS NOT NULL THEN
        IF NOT EXISTS (
            SELECT 1 FROM public.passages p
            WHERE p.id = NEW.passage_id
              AND p.exam_id = NEW.exam_id
        ) THEN
            RAISE EXCEPTION '安全校验拦截：题目关联的篇章 passage_id (%) 不属于目标试卷 exam_id (%)。', NEW.passage_id, NEW.exam_id;
        END IF;
    END IF;
    RETURN NEW;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.guard_questions_passage_exam() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_guard_questions_passage_exam ON public.questions;
CREATE TRIGGER trg_guard_questions_passage_exam
    BEFORE INSERT OR UPDATE ON public.questions
    FOR EACH ROW EXECUTE FUNCTION public.guard_questions_passage_exam();

CREATE OR REPLACE FUNCTION public.guard_exams_update()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
    IF (select auth.uid()) IS NULL OR public.is_super_admin() THEN
        RETURN NEW;
    END IF;

    IF NOT public.is_admin() THEN
        RAISE EXCEPTION '权限不足：仅管理员可更新试卷。';
    END IF;

    IF NEW.id IS DISTINCT FROM OLD.id
       OR NEW.is_published IS DISTINCT FROM OLD.is_published
       OR NEW.created_by IS DISTINCT FROM OLD.created_by
       OR NEW.created_at IS DISTINCT FROM OLD.created_at THEN
        RAISE EXCEPTION '安全策略拦截：普通管理员无权修改主键、发布状态或创建者元数据。';
    END IF;

    IF OLD.approval_status = 'approved' AND NEW.approval_status = 'pending_delete' THEN
        IF NEW.title IS DISTINCT FROM OLD.title
           OR NEW.category_id IS DISTINCT FROM OLD.category_id
           OR NEW.year IS DISTINCT FROM OLD.year
           OR NEW.exam_type IS DISTINCT FROM OLD.exam_type
           OR NEW.duration_minutes IS DISTINCT FROM OLD.duration_minutes
           OR NEW.total_score IS DISTINCT FROM OLD.total_score
           OR NEW.pass_score IS DISTINCT FROM OLD.pass_score THEN
            RAISE EXCEPTION '安全策略拦截：申请删除已发布试卷时禁止篡改试卷元数据。';
        END IF;
        RETURN NEW;
    END IF;

    IF OLD.is_published = false
       AND OLD.approval_status IN ('pending_upload', 'rejected')
       AND NEW.approval_status IN ('pending_upload', 'rejected') THEN
        IF OLD.created_by IS DISTINCT FROM (select auth.uid()) THEN
            RAISE EXCEPTION '安全策略拦截：普通管理员仅允许修改本人创建的待审/已驳回草稿。';
        END IF;
        RETURN NEW;
    END IF;

    RAISE EXCEPTION '安全策略拦截：当前试卷状态不允许普通管理员直接修改。';
END;
$$;

REVOKE EXECUTE ON FUNCTION public.guard_exams_update() FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.guard_exam_edit_request_update()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
    IF NEW.status = 'withdrawn' AND OLD.status = 'pending' THEN
        IF (select auth.uid()) IS NOT NULL AND NOT public.is_super_admin() THEN
            IF NEW.id IS DISTINCT FROM OLD.id
               OR NEW.exam_id IS DISTINCT FROM OLD.exam_id
               OR NEW.submitted_by IS DISTINCT FROM OLD.submitted_by
               OR NEW.proposed_payload IS DISTINCT FROM OLD.proposed_payload
               OR NEW.base_hash IS DISTINCT FROM OLD.base_hash
               OR NEW.change_summary IS DISTINCT FROM OLD.change_summary
               OR NEW.created_at IS DISTINCT FROM OLD.created_at THEN
                RAISE EXCEPTION '安全策略拦截：撤回提案时禁止修改提案内容或目标试卷。';
            END IF;
        END IF;
        NEW.proposed_payload := '{}'::jsonb;
        NEW.proposed_hash := '';
        NEW.updated_at := now();
        RETURN NEW;
    END IF;
    RETURN NEW;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.guard_exam_edit_request_update() FROM PUBLIC, anon, authenticated;

DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'chk_exams_bounds') THEN
        ALTER TABLE public.exams
            ADD CONSTRAINT chk_exams_bounds CHECK (
                length(trim(title)) BETWEEN 1 AND 300
                AND year BETWEEN 1900 AND 2100
                AND duration_minutes BETWEEN 1 AND 600
                AND total_score > 0 AND total_score <= 999.99
                AND pass_score >= 0 AND pass_score <= total_score
            ) NOT VALID;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'chk_passages_bounds') THEN
        ALTER TABLE public.passages
            ADD CONSTRAINT chk_passages_bounds CHECK (
                length(title) <= 500
                AND octet_length(content) <= 524288
                AND sort_order BETWEEN 0 AND 99999
            ) NOT VALID;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'chk_questions_bounds') THEN
        ALTER TABLE public.questions
            ADD CONSTRAINT chk_questions_bounds CHECK (
                length(trim(stem)) >= 1 AND octet_length(stem) <= 65536
                AND octet_length(explanation) <= 131072
                AND length(trim(correct_answer)) BETWEEN 1 AND 64
                AND jsonb_typeof(options) = 'array' AND jsonb_array_length(options) >= 1
                AND octet_length(options::text) <= 65536
                AND points >= 0 AND points <= 999.99
                AND sort_order BETWEEN 0 AND 99999
            ) NOT VALID;
    END IF;
END $$;

-- ------------------------------------------------------------------------------
-- 4. [R3-DB-04 & R3-DB-03] Full Payload Validation, Save & Atomic Import RPCs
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

    v_total_questions INT := 0;
    v_passage_count INT := 0;
BEGIN
    IF p_payload IS NULL OR jsonb_typeof(p_payload) <> 'object' THEN
        RAISE EXCEPTION '提交的试卷数据必须为有效 JSON 对象。';
    END IF;

    IF octet_length(p_payload::text) > 2097152 THEN
        RAISE EXCEPTION '试卷载荷大小超出 2MB 安全上限。';
    END IF;

    IF (p_payload ? 'year') THEN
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

        v_raw_num := NULLIF(trim(COALESCE(v_p->>'sort_order', '')), '');
        IF v_raw_num IS NOT NULL AND v_raw_num !~ '^\d{1,5}$' THEN
            RAISE EXCEPTION '第 % 个篇章的 sort_order 必须为 0 至 99999 的整数: %', v_p_ord, v_raw_num;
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

                v_q_stem := trim(COALESCE(v_q->>'stem', ''));
                IF length(v_q_stem) = 0 THEN
                    RAISE EXCEPTION '第 % 个篇章第 % 题缺少题干 stem。', v_p_ord, v_q_ord;
                END IF;

                IF jsonb_typeof(v_q->'options') <> 'array' OR jsonb_array_length(v_q->'options') < 1 THEN
                    RAISE EXCEPTION '第 % 个篇章第 % 题的 options 必须为非空 JSON 数组。', v_p_ord, v_q_ord;
                END IF;

                v_q_correct := trim(COALESCE(v_q->>'correct_answer', ''));
                IF length(v_q_correct) = 0 THEN
                    RAISE EXCEPTION '第 % 个篇章第 % 题缺少正确答案 correct_answer。', v_p_ord, v_q_ord;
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

REVOKE EXECUTE ON FUNCTION public._validate_exam_payload_uuids(UUID, JSONB, BOOLEAN) FROM PUBLIC, anon, authenticated;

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

    SELECT * INTO v_exam
    FROM public.exams
    WHERE id = p_exam_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION '未找到指定试卷 (id=%)。', p_exam_id;
    END IF;

    IF NOT public.is_super_admin() THEN
        IF v_exam.is_published = true
           OR COALESCE(v_exam.approval_status, '') NOT IN ('pending_upload', 'rejected') THEN
            RAISE EXCEPTION '权限不足：仅未发布的待审核/已驳回草稿允许普通管理员直接修改，已审核发布或待审删除的试卷仅超级管理员可修改内容。';
        END IF;
        IF v_exam.created_by IS DISTINCT FROM (select auth.uid()) THEN
            RAISE EXCEPTION '权限不足：普通管理员仅允许编辑本人创建的待审核/已驳回草稿。';
        END IF;
    END IF;

    -- Full structural, UUID, bounds & non-empty questions validation upfront
    PERFORM public._validate_exam_payload_uuids(p_exam_id, p_payload, v_preserve_missing);

    v_title := trim(COALESCE(p_payload->>'title', ''));
    IF length(v_title) = 0 OR length(v_title) > 300 THEN
        RAISE EXCEPTION '试卷标题 title 长度须在 1 至 300 字符之间。';
    END IF;

    v_category_id := trim(COALESCE(p_payload->>'category_id', ''));
    IF length(v_category_id) = 0 OR NOT EXISTS (SELECT 1 FROM public.categories WHERE id = v_category_id) THEN
        RAISE EXCEPTION '试卷科目分类 category_id 无效: %', v_category_id;
    END IF;

    v_raw_num := NULLIF(trim(COALESCE(p_payload->>'year', '')), '');
    IF (p_payload ? 'year') AND v_raw_num IS NOT NULL THEN
        v_year := v_raw_num::INT;
    ELSE
        v_year := v_exam.year;
    END IF;

    v_exam_type := COALESCE(NULLIF(trim(COALESCE(p_payload->>'exam_type', '')), ''), 'real');
    v_raw_num := NULLIF(trim(COALESCE(p_payload->>'duration_minutes', '')), '');
    v_duration := COALESCE(v_raw_num::INT, 75);
    v_raw_num := NULLIF(trim(COALESCE(p_payload->>'total_score', '')), '');
    v_total_score := COALESCE(v_raw_num::NUMERIC(5,2), 60.00);
    v_raw_num := NULLIF(trim(COALESCE(p_payload->>'pass_score', '')), '');
    v_pass_score := COALESCE(v_raw_num::NUMERIC(5,2), 36.00);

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
        v_p_section_type := COALESCE(NULLIF(trim(COALESCE(v_p->>'section_type', '')), ''), 'reading');
        v_p_title := COALESCE(NULLIF(trim(COALESCE(v_p->>'title', '')), ''), 'Passage ' || v_p_ord);
        v_p_content := COALESCE(v_p->>'content', '');
        v_raw_num := NULLIF(trim(COALESCE(v_p->>'sort_order', '')), '');
        v_p_sort_order := COALESCE(v_raw_num::INT, v_p_ord);

        v_raw_p_id := NULLIF(trim(COALESCE(v_p->>'id', '')), '');
        v_candidate_p_uuid := NULL;
        v_p_uuid := NULL;

        IF v_raw_p_id IS NOT NULL THEN
            v_candidate_p_uuid := v_raw_p_id::UUID;
            SELECT id INTO v_p_uuid
            FROM public.passages
            WHERE id = v_candidate_p_uuid AND exam_id = p_exam_id;
        END IF;

        IF v_p_uuid IS NOT NULL THEN
            UPDATE public.passages
            SET category_id = v_category_id,
                section_type = v_p_section_type,
                title = v_p_title,
                content = v_p_content,
                sort_order = v_p_sort_order
            WHERE id = v_p_uuid AND exam_id = p_exam_id;
        ELSIF v_preserve_missing AND v_candidate_p_uuid IS NOT NULL THEN
            INSERT INTO public.passages (id, exam_id, category_id, section_type, title, content, sort_order)
            VALUES (v_candidate_p_uuid, p_exam_id, v_category_id, v_p_section_type, v_p_title, v_p_content, v_p_sort_order)
            RETURNING id INTO v_p_uuid;
        ELSE
            INSERT INTO public.passages (exam_id, category_id, section_type, title, content, sort_order)
            VALUES (p_exam_id, v_category_id, v_p_section_type, v_p_title, v_p_content, v_p_sort_order)
            RETURNING id INTO v_p_uuid;
        END IF;

        v_kept_passage_ids := array_append(v_kept_passage_ids, v_p_uuid);

        IF (v_p ? 'questions') AND jsonb_typeof(v_p->'questions') = 'array' THEN
            FOR v_q, v_q_ord IN
                SELECT elem, ord::INT
                FROM jsonb_array_elements(v_p->'questions') WITH ORDINALITY AS t(elem, ord)
            LOOP
                v_total_questions := v_total_questions + 1;
                v_q_stem := trim(COALESCE(v_q->>'stem', ''));
                v_q_options := v_q->'options';
                v_q_correct := trim(COALESCE(v_q->>'correct_answer', ''));
                v_q_type := COALESCE(NULLIF(trim(COALESCE(v_q->>'q_type', '')), ''), 'reading_item');
                v_q_explanation := COALESCE(NULLIF(trim(COALESCE(v_q->>'explanation', '')), ''), '暂无详细解析');
                v_raw_num := NULLIF(trim(COALESCE(v_q->>'points', '')), '');
                v_q_points := COALESCE(v_raw_num::NUMERIC(5,2), 2.00);
                v_raw_num := NULLIF(trim(COALESCE(v_q->>'sort_order', '')), '');
                v_q_sort_order := COALESCE(v_raw_num::INT, v_q_ord);

                v_raw_q_id := NULLIF(trim(COALESCE(v_q->>'id', '')), '');
                v_candidate_q_uuid := NULL;
                v_q_uuid := NULL;

                IF v_raw_q_id IS NOT NULL THEN
                    v_candidate_q_uuid := v_raw_q_id::UUID;
                    SELECT id INTO v_q_uuid
                    FROM public.questions
                    WHERE id = v_candidate_q_uuid AND exam_id = p_exam_id;
                END IF;

                IF v_q_uuid IS NOT NULL THEN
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

-- Atomic Exam Import RPC (replaces fragile multi-step client inserts in AdminImportTab)
CREATE OR REPLACE FUNCTION public.admin_import_exam_payload(p_payload JSONB)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
    v_uid UUID := (select auth.uid());
    v_is_super BOOLEAN := public.is_super_admin();
    v_recent_imports INT := 0;
    v_title TEXT;
    v_category_id TEXT;
    v_year INT;
    v_exam_type TEXT;
    v_duration INT;
    v_total_score NUMERIC(5,2);
    v_pass_score NUMERIC(5,2);
    v_raw_num TEXT;
    v_approval_status TEXT;
    v_is_published BOOLEAN;
    v_exam_id UUID;
    v_passages_count INT := 0;
    v_questions_count INT := 0;

    v_p JSONB;
    v_p_ord INT;
    v_p_uuid UUID;
    v_p_section_type TEXT;
    v_p_title TEXT;
    v_p_content TEXT;
    v_p_sort_order INT;

    v_q JSONB;
    v_q_ord INT;
    v_q_type TEXT;
    v_q_stem TEXT;
    v_q_options JSONB;
    v_q_correct TEXT;
    v_q_explanation TEXT;
    v_q_points NUMERIC(5,2);
    v_q_sort_order INT;
BEGIN
    IF NOT public.is_admin() OR v_uid IS NULL THEN
        RAISE EXCEPTION '权限不足：仅管理员有权导入真题试卷。';
    END IF;

    -- Rate-limit regular admins (max 20 imports per hour)
    IF NOT v_is_super THEN
        PERFORM 1 FROM public.profiles WHERE id = v_uid FOR UPDATE;
        SELECT count(*)::INT INTO v_recent_imports
        FROM public.exams
        WHERE created_by = v_uid
          AND created_at > now() - interval '1 hour';
        IF v_recent_imports >= 20 THEN
            RAISE EXCEPTION '导入过于频繁：1 小时内最多导入 20 套试卷，请稍后再试。';
        END IF;
    END IF;

    PERFORM public._validate_exam_payload_uuids(NULL, p_payload, true);

    v_title := trim(COALESCE(p_payload->>'title', ''));
    IF length(v_title) = 0 OR length(v_title) > 300 THEN
        RAISE EXCEPTION '试卷标题 title 长度须在 1 至 300 字符之间。';
    END IF;

    v_category_id := trim(COALESCE(p_payload->>'category_id', ''));
    IF length(v_category_id) = 0 OR NOT EXISTS (SELECT 1 FROM public.categories WHERE id = v_category_id) THEN
        RAISE EXCEPTION '试卷科目分类 category_id 无效: %', v_category_id;
    END IF;

    v_raw_num := NULLIF(trim(COALESCE(p_payload->>'year', '')), '');
    v_year := COALESCE(v_raw_num::INT, EXTRACT(YEAR FROM now())::INT);
    v_exam_type := COALESCE(NULLIF(trim(COALESCE(p_payload->>'exam_type', '')), ''), 'real');
    v_raw_num := NULLIF(trim(COALESCE(p_payload->>'duration_minutes', '')), '');
    v_duration := COALESCE(v_raw_num::INT, 75);
    v_raw_num := NULLIF(trim(COALESCE(p_payload->>'total_score', '')), '');
    v_total_score := COALESCE(v_raw_num::NUMERIC(5,2), 60.00);
    v_raw_num := NULLIF(trim(COALESCE(p_payload->>'pass_score', '')), '');
    v_pass_score := COALESCE(v_raw_num::NUMERIC(5,2), 36.00);

    v_is_published := v_is_super;
    v_approval_status := CASE WHEN v_is_super THEN 'approved' ELSE 'pending_upload' END;

    INSERT INTO public.exams (
        title, category_id, year, exam_type, duration_minutes,
        total_score, pass_score, is_published, approval_status, created_by
    )
    VALUES (
        v_title, v_category_id, v_year, v_exam_type, v_duration,
        v_total_score, v_pass_score, v_is_published, v_approval_status, v_uid
    )
    RETURNING id INTO v_exam_id;

    FOR v_p, v_p_ord IN
        SELECT elem, ord::INT
        FROM jsonb_array_elements(p_payload->'passages') WITH ORDINALITY AS t(elem, ord)
    LOOP
        v_p_section_type := COALESCE(NULLIF(trim(COALESCE(v_p->>'section_type', '')), ''), 'reading');
        v_p_title := COALESCE(NULLIF(trim(COALESCE(v_p->>'title', '')), ''), 'Passage ' || v_p_ord);
        v_p_content := COALESCE(v_p->>'content', '');
        v_raw_num := NULLIF(trim(COALESCE(v_p->>'sort_order', '')), '');
        v_p_sort_order := COALESCE(v_raw_num::INT, v_p_ord);

        INSERT INTO public.passages (exam_id, category_id, section_type, title, content, sort_order)
        VALUES (v_exam_id, v_category_id, v_p_section_type, v_p_title, v_p_content, v_p_sort_order)
        RETURNING id INTO v_p_uuid;
        v_passages_count := v_passages_count + 1;

        IF (v_p ? 'questions') AND jsonb_typeof(v_p->'questions') = 'array' THEN
            FOR v_q, v_q_ord IN
                SELECT elem, ord::INT
                FROM jsonb_array_elements(v_p->'questions') WITH ORDINALITY AS t(elem, ord)
            LOOP
                v_q_stem := trim(COALESCE(v_q->>'stem', ''));
                v_q_options := v_q->'options';
                v_q_correct := trim(COALESCE(v_q->>'correct_answer', ''));
                v_q_type := COALESCE(NULLIF(trim(COALESCE(v_q->>'q_type', '')), ''), 'reading_item');
                v_q_explanation := COALESCE(NULLIF(trim(COALESCE(v_q->>'explanation', '')), ''), '暂无详细解析');
                v_raw_num := NULLIF(trim(COALESCE(v_q->>'points', '')), '');
                v_q_points := COALESCE(v_raw_num::NUMERIC(5,2), 2.00);
                v_raw_num := NULLIF(trim(COALESCE(v_q->>'sort_order', '')), '');
                v_q_sort_order := COALESCE(v_raw_num::INT, v_q_ord);

                INSERT INTO public.questions (
                    exam_id, passage_id, category_id, q_type,
                    stem, options, correct_answer, explanation, points, sort_order
                )
                VALUES (
                    v_exam_id, v_p_uuid, v_category_id, v_q_type,
                    v_q_stem, v_q_options, v_q_correct, v_q_explanation, v_q_points, v_q_sort_order
                );
                v_questions_count := v_questions_count + 1;
            END LOOP;
        END IF;
    END LOOP;

    RETURN jsonb_build_object(
        'success', true,
        'exam_id', v_exam_id,
        'is_published', v_is_published,
        'approval_status', v_approval_status,
        'passages_count', v_passages_count,
        'questions_count', v_questions_count
    );
END;
$$;

REVOKE EXECUTE ON FUNCTION public.admin_import_exam_payload(JSONB) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_import_exam_payload(JSONB) TO authenticated;

-- ------------------------------------------------------------------------------
-- 5. [R3-DB-05] Workflow & State-Machine Hardening + Error Sanitization
-- ------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.super_admin_set_user_role(
    target_user_id UUID,
    new_role TEXT
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_target RECORD;
BEGIN
    IF NOT public.is_super_admin() THEN
        RAISE EXCEPTION '权限不足：仅超级管理员可修改用户角色。';
    END IF;

    IF target_user_id IS NULL THEN
        RAISE EXCEPTION '目标用户 ID 不能为空。';
    END IF;

    IF new_role IS NULL OR new_role NOT IN ('student', 'admin') THEN
        RAISE EXCEPTION '无效的角色设置，只能设置为 student 或 admin。';
    END IF;

    SELECT id, role INTO v_target
    FROM public.profiles
    WHERE id = target_user_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION '未找到目标用户档案。';
    END IF;

    IF v_target.role = 'super_admin' THEN
        RAISE EXCEPTION '安全策略拦截：无法降级或修改超级管理员角色。';
    END IF;

    UPDATE public.profiles
    SET role = new_role,
        updated_at = now()
    WHERE id = target_user_id;

    -- Auto-close & scrub pending edit proposals when demoting an admin to student
    IF v_target.role = 'admin' AND new_role = 'student' THEN
        UPDATE public.exam_edit_requests
        SET status = 'rejected',
            reviewed_by = (select auth.uid()),
            review_note = '管理员权限已撤销，系统自动关闭待审提案',
            reviewed_at = now(),
            proposed_payload = '{}'::jsonb,
            proposed_hash = '',
            updated_at = now()
        WHERE submitted_by = target_user_id
          AND status = 'pending';
    END IF;

    RETURN true;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.super_admin_set_user_role(UUID, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.super_admin_set_user_role(UUID, TEXT) TO authenticated;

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
        IF v_passage_count < 1 OR v_question_count < 1 THEN
            RAISE EXCEPTION '审批拦截：待发布试卷至少需包含 1 篇阅读材料与 1 道试题（当前 % 篇 / % 题）。', v_passage_count, v_question_count;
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

REVOKE EXECUTE ON FUNCTION public.super_admin_handle_approval(UUID, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.super_admin_handle_approval(UUID, TEXT) TO authenticated;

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

    SELECT * INTO v_req
    FROM public.exam_edit_requests
    WHERE id = p_request_id AND status = 'pending'
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION '未找到对应的待审批修改提案，或该提案已被处理。';
    END IF;

    SELECT role INTO v_submitter_role
    FROM public.profiles
    WHERE id = v_req.submitted_by;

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

    SELECT id, COALESCE(is_published, false) AS is_published, COALESCE(approval_status, '') AS approval_status
    INTO v_exam
    FROM public.exams
    WHERE id = v_req.exam_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION '关联试卷不存在或已被删除 (exam_id=%)。', v_req.exam_id;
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

REVOKE EXECUTE ON FUNCTION public.super_admin_restore_exam_snapshot(UUID, SMALLINT, SMALLINT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.super_admin_restore_exam_snapshot(UUID, SMALLINT, SMALLINT) TO authenticated;

-- ------------------------------------------------------------------------------
-- 6. [R3-DB-06] Lock Down public.system_settings & Fix NULL Fail-Open Quota Bug
-- ------------------------------------------------------------------------------
DROP POLICY IF EXISTS "Super admins can update system settings" ON public.system_settings;

REVOKE ALL ON public.system_settings FROM PUBLIC, anon, authenticated;
GRANT SELECT (
    id,
    max_students_limit,
    registration_enabled,
    updated_at,
    announcement_enabled,
    announcement_text,
    announcement_type,
    announcement_link_text,
    announcement_link_url,
    announcement_updated_at
) ON public.system_settings TO anon, authenticated;

DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'chk_system_settings_singleton') THEN
        ALTER TABLE public.system_settings
            ADD CONSTRAINT chk_system_settings_singleton CHECK (id = 1) NOT VALID;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'chk_system_settings_limit') THEN
        ALTER TABLE public.system_settings
            ADD CONSTRAINT chk_system_settings_limit CHECK (max_students_limit BETWEEN 0 AND 1000000) NOT VALID;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'chk_system_settings_announcement_url') THEN
        ALTER TABLE public.system_settings
            ADD CONSTRAINT chk_system_settings_announcement_url CHECK (
                announcement_link_url IS NULL
                OR announcement_link_url = ''
                OR (
                    length(announcement_link_url) <= 512
                    AND announcement_link_url !~ '[\x01-\x1f\x7f\\]'
                    AND (announcement_link_url ~ '^/[^/]' OR announcement_link_url = '/' OR announcement_link_url ~* '^https?://')
                )
            ) NOT VALID;
    END IF;
END $$;

CREATE OR REPLACE FUNCTION public.super_admin_update_settings(new_limit INT, is_enabled BOOLEAN)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
    IF NOT public.is_super_admin() THEN
        RAISE EXCEPTION '权限不足：仅超级管理员可修改系统配置。';
    END IF;

    IF new_limit IS NULL OR new_limit < 0 OR new_limit > 1000000 THEN
        RAISE EXCEPTION '学员上限 new_limit 必须为 0 至 1000000 的有效整数。';
    END IF;

    IF is_enabled IS NULL THEN
        RAISE EXCEPTION '注册开关 is_enabled 不能为空。';
    END IF;

    UPDATE public.system_settings
    SET max_students_limit = new_limit,
        registration_enabled = is_enabled,
        updated_at = now()
    WHERE id = 1;

    RETURN true;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.super_admin_update_settings(INT, BOOLEAN) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.super_admin_update_settings(INT, BOOLEAN) TO authenticated;

-- ------------------------------------------------------------------------------
-- 7. [R3-DB-07] Defense-in-Depth Grant Minimization & Explicit Execute Grants
-- ------------------------------------------------------------------------------
REVOKE TRUNCATE, REFERENCES, TRIGGER ON
    public.categories,
    public.exams,
    public.passages,
    public.questions,
    public.profiles,
    public.user_backups,
    public.password_reset_requests,
    public.exam_edit_requests,
    public.exam_snapshots,
    public.system_settings
FROM PUBLIC, anon, authenticated;

REVOKE ALL ON
    public.categories,
    public.exams,
    public.passages,
    public.questions,
    public.profiles,
    public.user_backups,
    public.password_reset_requests,
    public.exam_edit_requests,
    public.exam_snapshots
FROM anon;

REVOKE INSERT ON public.profiles FROM authenticated;
REVOKE INSERT, DELETE ON public.exam_edit_requests FROM authenticated;

GRANT EXECUTE ON FUNCTION public.is_admin() TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_super_admin() TO authenticated;

NOTIFY pgrst, 'reload schema';
