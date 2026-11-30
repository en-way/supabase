-- ==============================================================================
-- Migration: 20261130000003_security_audit_hardening.sql
-- Description:
-- Comprehensive red-team security & resilience remediation:
-- 1. [SEC-02 & SEC-03] Guard exams UPDATE column immutability for regular admins
--    and fix production SELECT policy drift on passages/questions (keep
--    approved & pending_delete exams readable by students, hide drafts).
-- 2. [SEC-04 & SEC-11] Lock down exam_edit_requests direct INSERT/UPDATE bypasses,
--    add proposed_hash TOCTOU bait-and-switch protection, enforce 2MB payload /
--    50 passages / 500 questions bounds and hourly proposal rate limits.
-- 3. [SEC-06 & SEC-13] Column-level UPDATE lock on profiles, case-insensitive
--    username uniqueness, orphan super_admin takeover guard in handle_new_user,
--    and quota lock (FOR UPDATE) on system_settings.
-- 4. [SEC-05 & SEC-17] Harden password reset RPCs (row-level FOR UPDATE lock,
--    cross-status 60s cooldown + 24h cap, 6..72 char bound, anti-enumeration
--    uniform response, anti-hijack pending protection, scrub hashes).
-- 5. [SEC-11, SEC-12 & SEC-17] Constrain user_backups & bucket size (5MB),
--    restrict sync_exams_to_cloudflare to super_admin, ignore draft triggers,
--    fix sync_ok false positives, lock exams FOR SHARE on snapshot save, and
--    validate announcement link URL protocol at DB boundary.
-- ==============================================================================

-- ------------------------------------------------------------------------------
-- 1. [SEC-02 & SEC-03] public.exams UPDATE Guard & Published Content SELECT Sync
-- ------------------------------------------------------------------------------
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

    IF NEW.is_published IS DISTINCT FROM OLD.is_published
       OR NEW.created_by IS DISTINCT FROM OLD.created_by
       OR NEW.created_at IS DISTINCT FROM OLD.created_at THEN
        RAISE EXCEPTION '安全策略拦截：普通管理员无权修改发布状态或创建者元数据。';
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
        RETURN NEW;
    END IF;

    RAISE EXCEPTION '安全策略拦截：当前试卷状态不允许普通管理员直接修改。';
END;
$$;

REVOKE EXECUTE ON FUNCTION public.guard_exams_update() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_guard_exams_update ON public.exams;
CREATE TRIGGER trg_guard_exams_update
    BEFORE UPDATE ON public.exams
    FOR EACH ROW EXECUTE FUNCTION public.guard_exams_update();

DROP POLICY IF EXISTS "Authenticated users can read published exams" ON public.exams;
CREATE POLICY "Authenticated users can read published exams" ON public.exams
    FOR SELECT TO authenticated
    USING ((is_published = true AND approval_status IN ('approved', 'pending_delete')) OR public.is_admin());

DROP POLICY IF EXISTS "Authenticated users can read passages" ON public.passages;
DROP POLICY IF EXISTS "Authenticated users can read approved passages" ON public.passages;
CREATE POLICY "Authenticated users can read approved passages" ON public.passages
    FOR SELECT TO authenticated
    USING (
        public.is_admin()
        OR EXISTS (
            SELECT 1 FROM public.exams e
            WHERE e.id = passages.exam_id
              AND e.is_published = true
              AND e.approval_status IN ('approved', 'pending_delete')
        )
    );

DROP POLICY IF EXISTS "Authenticated users can read questions" ON public.questions;
DROP POLICY IF EXISTS "Authenticated users can read approved questions" ON public.questions;
CREATE POLICY "Authenticated users can read approved questions" ON public.questions
    FOR SELECT TO authenticated
    USING (
        public.is_admin()
        OR EXISTS (
            SELECT 1 FROM public.exams e
            WHERE e.id = questions.exam_id
              AND e.is_published = true
              AND e.approval_status IN ('approved', 'pending_delete')
        )
    );

-- ------------------------------------------------------------------------------
-- 2. [SEC-04 & SEC-11] Harden exam_edit_requests, Validation & Approval RPCs
-- ------------------------------------------------------------------------------
ALTER TABLE public.exam_edit_requests
    ADD COLUMN IF NOT EXISTS proposed_hash TEXT;

UPDATE public.exam_edit_requests
SET proposed_hash = CASE
    WHEN status = 'withdrawn' THEN ''
    ELSE public._compute_exam_payload_hash(proposed_payload)
END
WHERE proposed_hash IS NULL;

DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'chk_exam_edit_req_payload_size') THEN
        ALTER TABLE public.exam_edit_requests
            ADD CONSTRAINT chk_exam_edit_req_payload_size
            CHECK (octet_length(proposed_payload::text) <= 2097152);
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'chk_exam_edit_req_summary_len') THEN
        ALTER TABLE public.exam_edit_requests
            ADD CONSTRAINT chk_exam_edit_req_summary_len
            CHECK (length(change_summary) <= 1000);
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'chk_exam_edit_req_hash_len') THEN
        ALTER TABLE public.exam_edit_requests
            ADD CONSTRAINT chk_exam_edit_req_hash_len
            CHECK (length(base_hash) <= 128);
    END IF;
END $$;

-- Force all submissions through admin_submit_exam_edit_request() RPC
DROP POLICY IF EXISTS "Admins can submit pending exam edit requests" ON public.exam_edit_requests;

-- Restrict direct UPDATE strictly to pending -> withdrawn
DROP POLICY IF EXISTS "Admins can update or withdraw own pending exam edit requests" ON public.exam_edit_requests;
DROP POLICY IF EXISTS "Admins can withdraw own pending exam edit requests" ON public.exam_edit_requests;
CREATE POLICY "Admins can withdraw own pending exam edit requests" ON public.exam_edit_requests
    FOR UPDATE TO authenticated
    USING (
        public.is_admin()
        AND submitted_by = (select auth.uid())
        AND status = 'pending'
    )
    WITH CHECK (
        public.is_admin()
        AND submitted_by = (select auth.uid())
        AND status = 'withdrawn'
        AND reviewed_by IS NULL
        AND reviewed_at IS NULL
        AND review_note IS NULL
    );

CREATE OR REPLACE FUNCTION public.guard_exam_edit_request_update()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
    IF NEW.status = 'withdrawn' AND OLD.status = 'pending' THEN
        IF (select auth.uid()) IS NOT NULL AND NOT public.is_super_admin() THEN
            IF NEW.exam_id IS DISTINCT FROM OLD.exam_id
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

DROP TRIGGER IF EXISTS trg_guard_exam_edit_request_update ON public.exam_edit_requests;
CREATE TRIGGER trg_guard_exam_edit_request_update
    BEFORE UPDATE ON public.exam_edit_requests
    FOR EACH ROW EXECUTE FUNCTION public.guard_exam_edit_request_update();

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

    IF jsonb_array_length(p_payload->'passages') > 50 THEN
        RAISE EXCEPTION '单套试卷篇章数量不得超过 50 篇。';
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
    v_exam_exists BOOLEAN;
    v_existing_id UUID;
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

    SELECT EXISTS (SELECT 1 FROM public.exams WHERE id = p_exam_id) INTO v_exam_exists;
    IF NOT v_exam_exists THEN
        RAISE EXCEPTION '未找到指定试卷 (id=%)。', p_exam_id;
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

    SELECT id INTO v_existing_id
    FROM public.exam_edit_requests
    WHERE exam_id = p_exam_id
      AND submitted_by = v_uid
      AND status = 'pending'
    FOR UPDATE;

    IF v_existing_id IS NOT NULL THEN
        UPDATE public.exam_edit_requests
        SET proposed_payload = p_proposed_payload,
            proposed_hash = v_proposed_hash,
            base_hash = v_clean_base_hash,
            change_summary = v_clean_summary,
            updated_at = now()
        WHERE id = v_existing_id;

        RETURN jsonb_build_object(
            'success', true,
            'request_id', v_existing_id,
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

    IF (p_payload ? 'year') AND NULLIF(trim(COALESCE(p_payload->>'year', '')), '') IS NOT NULL THEN
        v_year := (p_payload->>'year')::INT;
    ELSE
        v_year := v_exam.year;
    END IF;

    v_exam_type := COALESCE(NULLIF(trim(COALESCE(p_payload->>'exam_type', '')), ''), 'real');
    IF v_exam_type NOT IN ('real', 'mock') THEN
        RAISE EXCEPTION '试卷类型 exam_type 必须为 real 或 mock。';
    END IF;

    v_duration := COALESCE(NULLIF(trim(COALESCE(p_payload->>'duration_minutes', '')), '')::INT, 75);
    IF v_duration <= 0 THEN
        RAISE EXCEPTION '考试时长 duration_minutes 必须大于 0。';
    END IF;

    v_total_score := COALESCE(NULLIF(trim(COALESCE(p_payload->>'total_score', '')), '')::NUMERIC, 60.00);
    IF v_total_score <= 0 THEN
        RAISE EXCEPTION '试卷总分 total_score 必须大于 0。';
    END IF;

    v_pass_score := COALESCE(NULLIF(trim(COALESCE(p_payload->>'pass_score', '')), '')::NUMERIC, 36.00);
    IF v_pass_score < 0 THEN
        RAISE EXCEPTION '及格线 pass_score 不能为负数。';
    END IF;

    IF jsonb_typeof(p_payload->'passages') <> 'array' THEN
        RAISE EXCEPTION 'passages 字段必须为 JSON 数组。';
    END IF;

    IF jsonb_array_length(p_payload->'passages') > 50 THEN
        RAISE EXCEPTION '单套试卷篇章数量不得超过 50 篇。';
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
                IF v_q_options IS NULL OR jsonb_typeof(v_q_options) = 'null' THEN
                    RAISE EXCEPTION '第 % 个篇章的第 % 道题目缺少 options 选项。', v_p_ord, v_q_ord;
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
                v_q_points := COALESCE(NULLIF(trim(COALESCE(v_q->>'points', '')), '')::NUMERIC, 2.00);
                IF v_q_points < 0 THEN
                    RAISE EXCEPTION '第 % 个篇章的第 % 道题目分值 points 不能为负数。', v_p_ord, v_q_ord;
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

-- ------------------------------------------------------------------------------
-- 3. [SEC-06 & SEC-13] Profiles Column Lock, Lowercase Uniqueness & Role Guards
-- ------------------------------------------------------------------------------
REVOKE UPDATE ON public.profiles FROM anon, authenticated;
GRANT UPDATE (nickname, avatar_url, updated_at) ON public.profiles TO authenticated;

CREATE UNIQUE INDEX IF NOT EXISTS ux_profiles_username_lower
    ON public.profiles (lower(username));

DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'chk_profiles_nickname_len') THEN
        ALTER TABLE public.profiles
            ADD CONSTRAINT chk_profiles_nickname_len
            CHECK (nickname IS NULL OR length(nickname) <= 64);
    END IF;
END $$;

CREATE OR REPLACE FUNCTION public.prevent_role_escalation()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
    IF NEW.role IS DISTINCT FROM OLD.role THEN
        IF (select auth.uid()) IS NULL THEN
            RETURN NEW;
        END IF;
        IF OLD.role = 'super_admin' OR NEW.role = 'super_admin' THEN
            RAISE EXCEPTION '安全策略拦截：严禁通过客户端接口更改或授予超级管理员席位。';
        END IF;
        IF NOT public.is_super_admin() THEN
            RAISE EXCEPTION '安全策略拦截：仅超级管理员有权修改用户角色。';
        END IF;
    END IF;
    RETURN NEW;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.prevent_role_escalation() FROM PUBLIC, anon, authenticated;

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
    extracted_username := trim(COALESCE(raw_user_meta->>'username', split_part(NEW.email, '@', 1)));
    extracted_nickname := left(trim(COALESCE(NULLIF(raw_user_meta->>'nickname', ''), extracted_username)), 64);

    INSERT INTO public.profiles (id, username, nickname, role, created_at, updated_at)
    VALUES (NEW.id, extracted_username, extracted_nickname, assigned_role, now(), now())
    ON CONFLICT (id) DO UPDATE SET
        updated_at = now();

    RETURN NEW;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM PUBLIC, anon, authenticated;

-- ------------------------------------------------------------------------------
-- 4. [SEC-05 & SEC-17] Password Reset RPC Hardening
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

    IF new_plain_password IS NULL OR length(new_plain_password) < 6 OR length(new_plain_password) > 72 THEN
        RAISE EXCEPTION '新密码长度须为 6 至 72 位。';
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

    IF v_last_req IS NOT NULL AND (clock_timestamp() - v_last_req) < interval '60 seconds' THEN
        RAISE EXCEPTION '操作过于频繁，请 60 秒后再试。';
    END IF;

    SELECT count(*)::INT INTO v_daily_count
    FROM public.password_reset_requests
    WHERE user_id = v_user.id
      AND created_at > now() - interval '24 hours';

    IF v_daily_count >= 5 THEN
        RAISE EXCEPTION '该账号今日重置申请已达上限，请直接联系超级管理员处理。';
    END IF;

    v_hash := extensions.crypt(new_plain_password, extensions.gen_salt('bf', 10));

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
        requested_encrypted_password = ''
    WHERE user_id = v_uid AND status = 'pending';

    GET DIAGNOSTICS v_count = ROW_COUNT;

    RETURN jsonb_build_object(
        'success', true,
        'canceled_count', v_count
    );
END;
$$;

REVOKE EXECUTE ON FUNCTION public.cancel_own_password_reset_request() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.cancel_own_password_reset_request() TO authenticated;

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

REVOKE EXECUTE ON FUNCTION public.super_admin_review_password_reset(UUID, BOOLEAN, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.super_admin_review_password_reset(UUID, BOOLEAN, TEXT) TO authenticated;

-- ------------------------------------------------------------------------------
-- 5. [SEC-11, SEC-12 & SEC-17] Backups, Sync Trigger/RPC, Snapshots & Announcements
-- ------------------------------------------------------------------------------
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'chk_user_backups_summary_size') THEN
        ALTER TABLE public.user_backups
            ADD CONSTRAINT chk_user_backups_summary_size
            CHECK (summary IS NULL OR octet_length(summary::text) <= 8192);
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'chk_user_backups_file_path') THEN
        ALTER TABLE public.user_backups
            ADD CONSTRAINT chk_user_backups_file_path
            CHECK (file_path IS NULL OR file_path = (user_id::text || '/backup.json'));
    END IF;
END $$;

UPDATE storage.buckets
SET file_size_limit = 5242880
WHERE id = 'user-backups';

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
    IF TG_TABLE_NAME = 'exams' THEN
        v_touches_published := (
            (TG_OP IN ('INSERT', 'UPDATE') AND COALESCE(NEW.is_published, false))
            OR (TG_OP IN ('UPDATE', 'DELETE') AND COALESCE(OLD.is_published, false))
        );
    ELSE
        IF TG_OP = 'DELETE' THEN
            v_exam_id := OLD.exam_id;
        ELSE
            v_exam_id := NEW.exam_id;
        END IF;
        SELECT EXISTS (
            SELECT 1 FROM public.exams e
            WHERE e.id = v_exam_id AND e.is_published = true
        ) INTO v_touches_published;
    END IF;

    -- Do not burn CI/CD quota on unpublished draft edits
    IF NOT v_touches_published THEN
        RETURN NULL;
    END IF;

    SELECT last_sync_dispatched_at INTO v_last_dispatched
    FROM public.system_settings
    WHERE id = 1
    FOR UPDATE;

    IF v_last_dispatched IS NULL OR (v_now - v_last_dispatched) > v_cooldown THEN
        UPDATE public.system_settings
        SET last_sync_dispatched_at = v_now
        WHERE id = 1;

        SELECT decrypted_secret INTO v_token
        FROM vault.decrypted_secrets
        WHERE name = 'github_dispatch_token'
        LIMIT 1;

        IF v_token IS NOT NULL AND length(v_token) > 0 THEN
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

    RETURN NULL;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.trig_notify_github_exam_sync() FROM PUBLIC, anon, authenticated;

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

    SELECT decrypted_secret INTO v_token
    FROM vault.decrypted_secrets
    WHERE name = 'github_dispatch_token'
    LIMIT 1;

    IF v_token IS NULL OR length(v_token) = 0 THEN
        RAISE EXCEPTION 'Supabase Vault 中未找到配置的 github_dispatch_token 密钥凭据。';
    END IF;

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

REVOKE EXECUTE ON FUNCTION public.sync_exams_to_cloudflare() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.sync_exams_to_cloudflare() TO authenticated;

CREATE OR REPLACE FUNCTION public.super_admin_save_exam_snapshot(
    p_exam_id UUID,
    p_slot_no SMALLINT,
    p_note TEXT DEFAULT ''
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
    v_uid UUID := (select auth.uid());
    v_payload JSONB;
    v_hash TEXT;
    v_passages_count INT := 0;
    v_questions_count INT := 0;
    v_snap_id UUID;
    v_created_at TIMESTAMPTZ;
BEGIN
    IF NOT public.is_super_admin() THEN
        RAISE EXCEPTION '权限不足：仅超级管理员有权管理真题存档槽位。';
    END IF;

    IF p_exam_id IS NULL THEN
        RAISE EXCEPTION '试卷 ID 不能为空。';
    END IF;

    IF p_slot_no IS NULL OR p_slot_no NOT IN (1, 2, 3) THEN
        RAISE EXCEPTION '存档槽位必须为 1、2 或 3。';
    END IF;

    PERFORM 1 FROM public.exams WHERE id = p_exam_id FOR SHARE;
    IF NOT FOUND THEN
        RAISE EXCEPTION '未找到指定试卷 (id=%)。', p_exam_id;
    END IF;

    v_payload := public._build_exam_canonical_payload(p_exam_id);
    v_hash := public._compute_exam_payload_hash(v_payload);

    v_passages_count := COALESCE(jsonb_array_length(v_payload->'passages'), 0);
    SELECT COALESCE(SUM(jsonb_array_length(COALESCE(p->'questions', '[]'::jsonb))), 0)::INT
    INTO v_questions_count
    FROM jsonb_array_elements(v_payload->'passages') AS p;

    INSERT INTO public.exam_snapshots (
        exam_id,
        slot_no,
        snapshot_payload,
        payload_hash,
        note,
        created_by,
        created_at
    )
    VALUES (
        p_exam_id,
        p_slot_no,
        v_payload,
        v_hash,
        left(trim(COALESCE(p_note, '')), 500),
        v_uid,
        now()
    )
    ON CONFLICT (exam_id, slot_no) DO UPDATE
    SET snapshot_payload = EXCLUDED.snapshot_payload,
        payload_hash = EXCLUDED.payload_hash,
        note = EXCLUDED.note,
        created_by = EXCLUDED.created_by,
        created_at = now()
    RETURNING id, created_at INTO v_snap_id, v_created_at;

    RETURN jsonb_build_object(
        'success', true,
        'snapshot_id', v_snap_id,
        'exam_id', p_exam_id,
        'slot_no', p_slot_no,
        'payload_hash', v_hash,
        'passages_count', v_passages_count,
        'questions_count', v_questions_count,
        'created_at', v_created_at
    );
END;
$$;

REVOKE EXECUTE ON FUNCTION public.super_admin_save_exam_snapshot(UUID, SMALLINT, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.super_admin_save_exam_snapshot(UUID, SMALLINT, TEXT) TO authenticated;

DROP FUNCTION IF EXISTS public.super_admin_approve_exam_edit(UUID, TEXT, BOOLEAN, SMALLINT);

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

    PERFORM 1 FROM public.exams WHERE id = v_req.exam_id FOR UPDATE;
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

    BEGIN
        v_sync_msg := public.sync_exams_to_cloudflare();
        v_sync_ok := (v_sync_msg NOT LIKE '同步请求已跳过%');
    EXCEPTION WHEN OTHERS THEN
        v_sync_ok := false;
        v_sync_msg := SQLERRM;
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

    PERFORM 1 FROM public.exams WHERE id = p_exam_id FOR UPDATE;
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

    BEGIN
        v_sync_msg := public.sync_exams_to_cloudflare();
        v_sync_ok := (v_sync_msg NOT LIKE '同步请求已跳过%');
    EXCEPTION WHEN OTHERS THEN
        v_sync_ok := false;
        v_sync_msg := SQLERRM;
    END;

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
SET search_path = public
AS $$
DECLARE
    v_clean_url TEXT := trim(COALESCE(p_link_url, ''));
BEGIN
    IF NOT public.is_super_admin() THEN
        RAISE EXCEPTION '权限不足：仅超级管理员可发布与修改全站公告。';
    END IF;

    IF length(v_clean_url) > 0 THEN
        IF v_clean_url ~ '[\x00-\x1f\x7f\\]' THEN
            RAISE EXCEPTION '公告链接包含非法控制字符或反斜杠。';
        END IF;
        IF NOT (
            (v_clean_url ~ '^/[^/]' OR v_clean_url = '/')
            OR v_clean_url ~* '^https?://'
        ) THEN
            RAISE EXCEPTION '公告链接仅支持站内单斜杠路径或 http/https 协议。';
        END IF;
    END IF;

    UPDATE public.system_settings
    SET announcement_enabled = COALESCE(p_enabled, false),
        announcement_text = COALESCE(p_text, ''),
        announcement_type = CASE WHEN p_type IN ('info', 'warning', 'alert') THEN p_type ELSE 'info' END,
        announcement_link_text = COALESCE(p_link_text, ''),
        announcement_link_url = v_clean_url,
        announcement_updated_at = now(),
        updated_at = now()
    WHERE id = 1;

    RETURN true;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.super_admin_update_announcement(BOOLEAN, TEXT, TEXT, TEXT, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.super_admin_update_announcement(BOOLEAN, TEXT, TEXT, TEXT, TEXT) TO authenticated;

NOTIFY pgrst, 'reload schema';
