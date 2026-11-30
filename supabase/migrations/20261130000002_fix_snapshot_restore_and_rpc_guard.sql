-- ==============================================================================
-- Migration: 20261130000002_fix_snapshot_restore_and_rpc_guard.sql
-- Description:
-- 1. Fix P0 snapshot rollback failure after accidental passage/question deletion:
--    - Extend _validate_exam_payload_uuids with p_allow_missing_ids (DEFAULT false)
--      so proposal/approval paths remain strict while snapshot restore allows
--      deleted original IDs from the same exam (still blocking cross-exam IDs).
--    - Extend admin_save_exam_payload with p_preserve_missing_ids (DEFAULT false,
--      super_admin-only) so restored passages/questions keep 100% original UUIDs,
--      protecting user localStorage and Supabase Storage Gzip backups.
--    - Update super_admin_restore_exam_snapshot to invoke both with true.
-- 2. Harden P1 admin_save_exam_payload authorization boundary:
--    - Align non-super-admin write guard strictly with table RLS whitelist:
--      is_published = false AND approval_status IN ('pending_upload', 'rejected').
--    - Block cross-exam UUID collisions in all modes and standardize search_path.
-- ==============================================================================

-- ------------------------------------------------------------------------------
-- 1. Replace _validate_exam_payload_uuids (2-arg -> 3-arg with DEFAULT false)
-- ------------------------------------------------------------------------------
DROP FUNCTION IF EXISTS public._validate_exam_payload_uuids(UUID, JSONB);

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

-- ------------------------------------------------------------------------------
-- 2. Replace admin_save_exam_payload (preserve deleted UUIDs on snapshot restore
--    + harden direct-call authorization boundary to match table RLS whitelist)
-- ------------------------------------------------------------------------------
DROP FUNCTION IF EXISTS public.admin_save_exam_payload(UUID, JSONB);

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

    SELECT * INTO v_exam
    FROM public.exams
    WHERE id = p_exam_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION '未找到指定试卷 (id=%)。', p_exam_id;
    END IF;

    -- Strictly aligned with table RLS whitelist: regular admin may only edit
    -- unpublished drafts in ('pending_upload', 'rejected')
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

    -- Update main exam metadata (never alters is_published / approval_status / created_by)
    UPDATE public.exams
    SET title = v_title,
        category_id = v_category_id,
        year = v_year,
        exam_type = v_exam_type,
        duration_minutes = v_duration,
        total_score = v_total_score,
        pass_score = v_pass_score
    WHERE id = p_exam_id;

    -- Upsert passages in place to preserve existing (or snapshot-restored) passage UUIDs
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

        -- Upsert child questions under this passage preserving existing (or snapshot-restored) UUIDs
        IF (v_p ? 'questions') AND jsonb_typeof(v_p->'questions') <> 'null' THEN
            IF jsonb_typeof(v_p->'questions') <> 'array' THEN
                RAISE EXCEPTION '第 % 个篇章的 questions 必须为 JSON 数组。', v_p_ord;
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

    -- Remove omitted questions first, then omitted passages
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
-- 3. Update super_admin_restore_exam_snapshot to allow & preserve original UUIDs
-- ------------------------------------------------------------------------------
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

    -- Allow missing (previously deleted) IDs from this exam, still forbidding cross-exam collisions
    PERFORM public._validate_exam_payload_uuids(p_exam_id, v_snap.snapshot_payload, true);

    -- Re-insert deleted passages/questions with their exact original UUIDs
    v_save_res := public.admin_save_exam_payload(p_exam_id, v_snap.snapshot_payload, true);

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

NOTIFY pgrst, 'reload schema';
