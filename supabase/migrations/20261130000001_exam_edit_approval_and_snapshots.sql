-- ==============================================================================
-- Migration: 20261130000001_exam_edit_approval_and_snapshots.sql
-- Description:
-- 1. Create public.exam_edit_requests (regular admin edit proposals -> super_admin approval)
-- 2. Create public.exam_snapshots (super_admin 3-slot manual snapshot & rollback)
-- 3. Strict InitPlan RLS policies (never relaxing main exams/passages/questions RLS)
-- 4. Canonical payload builder, SHA-256 hash, UUID ownership guard, and atomic RPCs
--    reusing admin_save_exam_payload() + fault-tolerant sync_exams_to_cloudflare()
-- ==============================================================================

-- ------------------------------------------------------------------------------
-- 1. public.exam_edit_requests
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.exam_edit_requests (
    id UUID PRIMARY KEY DEFAULT extensions.uuid_generate_v4(),
    exam_id UUID NOT NULL REFERENCES public.exams(id) ON DELETE CASCADE,
    submitted_by UUID NOT NULL CONSTRAINT exam_edit_requests_submitted_by_fkey REFERENCES public.profiles(id) ON DELETE CASCADE,
    status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected', 'withdrawn')),
    proposed_payload JSONB NOT NULL,
    base_hash TEXT NOT NULL,
    change_summary TEXT NOT NULL DEFAULT '',
    reviewed_by UUID CONSTRAINT exam_edit_requests_reviewed_by_fkey REFERENCES public.profiles(id) ON DELETE SET NULL,
    review_note TEXT,
    reviewed_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS ux_exam_edit_requests_one_pending_per_admin
    ON public.exam_edit_requests (exam_id, submitted_by)
    WHERE status = 'pending';

CREATE INDEX IF NOT EXISTS idx_exam_edit_requests_status_created
    ON public.exam_edit_requests (status, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_exam_edit_requests_exam_id
    ON public.exam_edit_requests (exam_id, created_at DESC);

ALTER TABLE public.exam_edit_requests ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Admins can read own or all exam edit requests" ON public.exam_edit_requests;
CREATE POLICY "Admins can read own or all exam edit requests" ON public.exam_edit_requests
    FOR SELECT TO authenticated
    USING (
        public.is_super_admin()
        OR (
            public.is_admin()
            AND submitted_by = (select auth.uid())
        )
    );

DROP POLICY IF EXISTS "Admins can submit pending exam edit requests" ON public.exam_edit_requests;
CREATE POLICY "Admins can submit pending exam edit requests" ON public.exam_edit_requests
    FOR INSERT TO authenticated
    WITH CHECK (
        public.is_admin()
        AND submitted_by = (select auth.uid())
        AND status = 'pending'
        AND reviewed_by IS NULL
        AND reviewed_at IS NULL
        AND review_note IS NULL
    );

DROP POLICY IF EXISTS "Admins can update or withdraw own pending exam edit requests" ON public.exam_edit_requests;
CREATE POLICY "Admins can update or withdraw own pending exam edit requests" ON public.exam_edit_requests
    FOR UPDATE TO authenticated
    USING (
        public.is_admin()
        AND submitted_by = (select auth.uid())
        AND status = 'pending'
    )
    WITH CHECK (
        public.is_admin()
        AND submitted_by = (select auth.uid())
        AND status IN ('pending', 'withdrawn')
        AND reviewed_by IS NULL
        AND reviewed_at IS NULL
        AND review_note IS NULL
    );

-- ------------------------------------------------------------------------------
-- 2. public.exam_snapshots (max 3 slots per exam enforced by UNIQUE + CHECK)
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.exam_snapshots (
    id UUID PRIMARY KEY DEFAULT extensions.uuid_generate_v4(),
    exam_id UUID NOT NULL REFERENCES public.exams(id) ON DELETE CASCADE,
    slot_no SMALLINT NOT NULL CHECK (slot_no IN (1, 2, 3)),
    snapshot_payload JSONB NOT NULL,
    payload_hash TEXT NOT NULL,
    note TEXT NOT NULL DEFAULT '',
    created_by UUID CONSTRAINT exam_snapshots_created_by_fkey REFERENCES public.profiles(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (exam_id, slot_no)
);

CREATE INDEX IF NOT EXISTS idx_exam_snapshots_exam_slot
    ON public.exam_snapshots (exam_id, slot_no);

ALTER TABLE public.exam_snapshots ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Super admins can manage exam snapshots" ON public.exam_snapshots;
CREATE POLICY "Super admins can manage exam snapshots" ON public.exam_snapshots
    FOR ALL TO authenticated
    USING (public.is_super_admin())
    WITH CHECK (public.is_super_admin());

-- ------------------------------------------------------------------------------
-- 3. Internal Canonical Payload Builder, Hash & UUID Ownership Validator
-- ------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public._build_exam_canonical_payload(
    p_exam_id UUID
)
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
    v_exam RECORD;
    v_passages JSONB;
BEGIN
    SELECT
        id,
        title,
        category_id,
        year,
        exam_type,
        duration_minutes,
        total_score,
        pass_score
    INTO v_exam
    FROM public.exams
    WHERE id = p_exam_id;

    IF NOT FOUND THEN
        RAISE EXCEPTION '未找到指定试卷 (id=%)。', p_exam_id;
    END IF;

    SELECT COALESCE(
        jsonb_agg(
            jsonb_build_object(
                'id', p.id::text,
                'section_type', p.section_type,
                'title', COALESCE(p.title, ''),
                'content', COALESCE(p.content, ''),
                'sort_order', COALESCE(p.sort_order, 1),
                'questions', COALESCE((
                    SELECT jsonb_agg(
                        jsonb_build_object(
                            'id', q.id::text,
                            'q_type', q.q_type,
                            'stem', COALESCE(q.stem, ''),
                            'options', COALESCE(q.options, '[]'::jsonb),
                            'correct_answer', COALESCE(q.correct_answer, ''),
                            'explanation', COALESCE(q.explanation, ''),
                            'points', round(COALESCE(q.points, 2.00)::numeric, 2),
                            'sort_order', COALESCE(q.sort_order, 1)
                        )
                        ORDER BY q.sort_order ASC NULLS LAST, q.id ASC
                    )
                    FROM public.questions q
                    WHERE q.exam_id = p_exam_id
                      AND q.passage_id = p.id
                ), '[]'::jsonb)
            )
            ORDER BY p.sort_order ASC NULLS LAST, p.id ASC
        ),
        '[]'::jsonb
    )
    INTO v_passages
    FROM public.passages p
    WHERE p.exam_id = p_exam_id;

    RETURN jsonb_build_object(
        'title', COALESCE(v_exam.title, ''),
        'category_id', COALESCE(v_exam.category_id, 'ky1'),
        'year', v_exam.year,
        'exam_type', COALESCE(v_exam.exam_type, 'real'),
        'duration_minutes', COALESCE(v_exam.duration_minutes, 75),
        'total_score', round(COALESCE(v_exam.total_score, 60.00)::numeric, 2),
        'pass_score', round(COALESCE(v_exam.pass_score, 36.00)::numeric, 2),
        'passages', v_passages
    );
END;
$$;

REVOKE EXECUTE ON FUNCTION public._build_exam_canonical_payload(UUID) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public._compute_exam_payload_hash(
    p_payload JSONB
)
RETURNS TEXT
LANGUAGE sql
IMMUTABLE
SECURITY DEFINER
SET search_path = public, extensions
AS $$
    SELECT encode(extensions.digest(COALESCE(p_payload, '{}'::jsonb)::text, 'sha256'), 'hex');
$$;

REVOKE EXECUTE ON FUNCTION public._compute_exam_payload_hash(JSONB) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public._validate_exam_payload_uuids(
    p_exam_id UUID,
    p_payload JSONB
)
RETURNS VOID
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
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
BEGIN
    IF p_payload IS NULL OR jsonb_typeof(p_payload) <> 'object' THEN
        RAISE EXCEPTION '提交的试卷数据必须为有效 JSON 对象。';
    END IF;

    IF jsonb_typeof(p_payload->'passages') <> 'array' THEN
        RAISE EXCEPTION 'passages 字段必须为 JSON 数组。';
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
            IF NOT EXISTS (
                SELECT 1 FROM public.passages p
                WHERE p.id = v_p_uuid AND p.exam_id = p_exam_id
            ) THEN
                RAISE EXCEPTION '安全校验拦截：篇章 ID % 不属于当前试卷。', v_p_uuid;
            END IF;
            v_seen_p_ids := array_append(v_seen_p_ids, v_p_uuid);
        END IF;

        IF (v_p ? 'questions') AND jsonb_typeof(v_p->'questions') <> 'null' THEN
            IF jsonb_typeof(v_p->'questions') <> 'array' THEN
                RAISE EXCEPTION '第 % 个篇章的 questions 必须为 JSON 数组。', v_p_ord;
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
                    IF NOT EXISTS (
                        SELECT 1 FROM public.questions q
                        WHERE q.id = v_q_uuid AND q.exam_id = p_exam_id
                    ) THEN
                        RAISE EXCEPTION '安全校验拦截：题目 ID % 不属于当前试卷。', v_q_uuid;
                    END IF;
                    v_seen_q_ids := array_append(v_seen_q_ids, v_q_uuid);
                END IF;
            END LOOP;
        END IF;
    END LOOP;
END;
$$;

REVOKE EXECUTE ON FUNCTION public._validate_exam_payload_uuids(UUID, JSONB) FROM PUBLIC, anon, authenticated;

-- ------------------------------------------------------------------------------
-- 4. Public Admin / Super-Admin RPCs
-- ------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.admin_get_exam_edit_bundle(
    p_exam_id UUID
)
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, extensions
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

    SELECT id, is_published, approval_status INTO v_exam
    FROM public.exams
    WHERE id = p_exam_id;

    IF NOT FOUND THEN
        RAISE EXCEPTION '未找到指定试卷 (id=%)。', p_exam_id;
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

REVOKE EXECUTE ON FUNCTION public.admin_get_exam_edit_bundle(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_get_exam_edit_bundle(UUID) TO authenticated;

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
    v_title TEXT;
    v_category_id TEXT;
BEGIN
    IF NOT public.is_admin() OR v_uid IS NULL THEN
        RAISE EXCEPTION '权限不足：仅管理员可提交真题修改提案。';
    END IF;

    IF p_exam_id IS NULL THEN
        RAISE EXCEPTION '试卷 ID 不能为空。';
    END IF;

    SELECT EXISTS (SELECT 1 FROM public.exams WHERE id = p_exam_id) INTO v_exam_exists;
    IF NOT v_exam_exists THEN
        RAISE EXCEPTION '未找到指定试卷 (id=%)。', p_exam_id;
    END IF;

    PERFORM public._validate_exam_payload_uuids(p_exam_id, p_proposed_payload);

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

    SELECT id INTO v_existing_id
    FROM public.exam_edit_requests
    WHERE exam_id = p_exam_id
      AND submitted_by = v_uid
      AND status = 'pending'
    FOR UPDATE;

    IF v_existing_id IS NOT NULL THEN
        UPDATE public.exam_edit_requests
        SET proposed_payload = p_proposed_payload,
            base_hash = v_clean_base_hash,
            change_summary = v_clean_summary,
            updated_at = now()
        WHERE id = v_existing_id;

        RETURN jsonb_build_object(
            'success', true,
            'request_id', v_existing_id,
            'updated_existing', true
        );
    END IF;

    INSERT INTO public.exam_edit_requests (
        exam_id,
        submitted_by,
        status,
        proposed_payload,
        base_hash,
        change_summary
    )
    VALUES (
        p_exam_id,
        v_uid,
        'pending',
        p_proposed_payload,
        v_clean_base_hash,
        v_clean_summary
    )
    RETURNING id INTO v_req_id;

    RETURN jsonb_build_object(
        'success', true,
        'request_id', v_req_id,
        'updated_existing', false
    );
END;
$$;

REVOKE EXECUTE ON FUNCTION public.admin_submit_exam_edit_request(UUID, JSONB, TEXT, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_submit_exam_edit_request(UUID, JSONB, TEXT, TEXT) TO authenticated;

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
        trim(COALESCE(p_note, '')),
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

CREATE OR REPLACE FUNCTION public.super_admin_approve_exam_edit(
    p_request_id UUID,
    p_review_note TEXT DEFAULT '',
    p_force_overwrite BOOLEAN DEFAULT false,
    p_backup_slot SMALLINT DEFAULT NULL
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

    PERFORM public._validate_exam_payload_uuids(v_req.exam_id, v_req.proposed_payload);

    v_save_res := public.admin_save_exam_payload(v_req.exam_id, v_req.proposed_payload);

    UPDATE public.exam_edit_requests
    SET status = 'approved',
        reviewed_by = v_uid,
        review_note = COALESCE(NULLIF(trim(COALESCE(p_review_note, '')), ''), '超级管理员审批通过'),
        reviewed_at = now(),
        updated_at = now()
    WHERE id = p_request_id;

    BEGIN
        v_sync_msg := public.sync_exams_to_cloudflare();
        v_sync_ok := true;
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

REVOKE EXECUTE ON FUNCTION public.super_admin_approve_exam_edit(UUID, TEXT, BOOLEAN, SMALLINT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.super_admin_approve_exam_edit(UUID, TEXT, BOOLEAN, SMALLINT) TO authenticated;

CREATE OR REPLACE FUNCTION public.super_admin_reject_exam_edit(
    p_request_id UUID,
    p_review_note TEXT DEFAULT ''
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
    v_uid UUID := (select auth.uid());
    v_req RECORD;
BEGIN
    IF NOT public.is_super_admin() THEN
        RAISE EXCEPTION '权限不足：仅超级管理员有权驳回真题修改提案。';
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

    UPDATE public.exam_edit_requests
    SET status = 'rejected',
        reviewed_by = v_uid,
        review_note = COALESCE(NULLIF(trim(COALESCE(p_review_note, '')), ''), '超级管理员驳回修改提案'),
        reviewed_at = now(),
        updated_at = now()
    WHERE id = p_request_id;

    RETURN jsonb_build_object(
        'success', true,
        'request_id', p_request_id
    );
END;
$$;

REVOKE EXECUTE ON FUNCTION public.super_admin_reject_exam_edit(UUID, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.super_admin_reject_exam_edit(UUID, TEXT) TO authenticated;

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

    PERFORM public._validate_exam_payload_uuids(p_exam_id, v_snap.snapshot_payload);

    v_save_res := public.admin_save_exam_payload(p_exam_id, v_snap.snapshot_payload);

    BEGIN
        v_sync_msg := public.sync_exams_to_cloudflare();
        v_sync_ok := true;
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
