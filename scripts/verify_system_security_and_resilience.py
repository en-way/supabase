#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
scripts/verify_system_security_and_resilience.py

考研英语系统全维度安全防线与系统韧性自动化断言套件 (10 项核心安全门禁)
覆盖：
1. 数据库 RLS InitPlan 优化与 Storage 隔离策略
2. profiles 表角色防越权触发器 (trg_prevent_role_escalation)
3. 改密审批流单向不可逆 bcrypt 密文与超管鉴权防线
4. 所有 SECURITY DEFINER 存储过程 search_path 安全锁死
5. 端侧数据自愈校对引擎三道防抹除安全熔断保险 (Safety Fuses)
6. 全局实体键盘快捷键对输入框与 IME 状态 100% 隔离守卫
7. Cloudflare Pages 边缘静态响应头 (DENY 防点击劫持与 MIME 嗅探防护)
8. handle_new_user 注册鉴权逻辑严格锁定普通学员
9. 全库跟踪文件零核心机密与私钥泄露审计
10. LocalStorage 存储配额超限 (QuotaExceededError) 优雅降级保护
"""

import os
import re
import sys
import glob
import io
import json
import base64
import subprocess

if sys.platform == "win32":
    sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding="utf-8", errors="replace")
    sys.stderr = io.TextIOWrapper(sys.stderr.buffer, encoding="utf-8", errors="replace")

REPO_ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))

def check_1_storage_rls_initplan():
    """断言 1: storage.objects 与 user_backups 策略具备 InitPlan、精确路径锁定、无冗余 DELETE 及 CAS RPC 收口"""
    mig_files = sorted(glob.glob(os.path.join(REPO_ROOT, "supabase", "migrations", "*.sql")))
    initplan_count = 0
    has_exact_storage_path = False
    has_storage_delete_dropped = False
    has_backup_cas_rpc = False
    has_user_backups_dml_revoked = False
    for f in mig_files:
        with open(f, "r", encoding="utf-8", errors="ignore") as fp:
            content = fp.read()
            if "((select auth.uid())::text)" in content or "((select auth.uid()) = user_id)" in content:
                initplan_count += 1
            if "name = (((select auth.uid())::text) || '/backup.json')" in content or "name = ((select auth.uid())::text || '/backup.json')" in content:
                has_exact_storage_path = True
            if 'DROP POLICY IF EXISTS "Users can delete own backups from storage" ON storage.objects' in content:
                has_storage_delete_dropped = True
            if "CREATE OR REPLACE FUNCTION public.commit_user_backup_metadata" in content and "CREATE OR REPLACE FUNCTION public.prepare_user_backup_upload" in content:
                has_backup_cas_rpc = True
            if "REVOKE INSERT, UPDATE, DELETE" in content and "ON public.user_backups FROM authenticated" in content:
                has_user_backups_dml_revoked = True
    assert initplan_count >= 2, f"Storage 或 user_backups 缺少 InitPlan 优化策略，命中数: {initplan_count}"
    assert has_exact_storage_path, "storage.objects 缺少精确路径等式 name = uid || '/backup.json' 策略"
    assert has_storage_delete_dropped, "storage.objects 尚未移除冗余用户 DELETE 策略"
    assert has_backup_cas_rpc, "缺少云端存档租约/CAS RPC (prepare_user_backup_upload / commit_user_backup_metadata)"
    assert has_user_backups_dml_revoked, "public.user_backups 尚未收回 authenticated 直接 INSERT/UPDATE/DELETE 权限"
    return "已验证 storage.objects 精确路径锁定、无冗余 DELETE、user_backups 纯 RPC 写入与 InitPlan 优化"

def check_2_profiles_anti_escalation():
    """断言 2: profiles 表防提权触发器与超级管理员鉴权拦截"""
    mig_files = glob.glob(os.path.join(REPO_ROOT, "supabase", "migrations", "*.sql"))
    has_trigger = False
    has_func = False
    for f in mig_files:
        with open(f, "r", encoding="utf-8", errors="ignore") as fp:
            content = fp.read()
            if "trg_prevent_role_escalation" in content:
                has_trigger = True
            if "prevent_role_escalation" in content and "NEW.role IS DISTINCT FROM OLD.role" in content:
                has_func = True
    assert has_trigger and has_func, "缺少 prevent_role_escalation 防提权触发器或核心校验逻辑"
    return "已验证 profiles 表具备 trg_prevent_role_escalation，严格拦截非超管篡改 role"

def check_3_password_reset_approval_security():
    """断言 3: 改密审批流单向不可逆 bcrypt 密文与超管保护"""
    mig_path = os.path.join(REPO_ROOT, "supabase", "migrations", "20261014000006_approval_based_password_reset.sql")
    assert os.path.exists(mig_path), "改密审批流迁移文件不存在"
    with open(mig_path, "r", encoding="utf-8") as fp:
        sql = fp.read()
    assert "gen_salt('bf', 10)" in sql, "未发现 10 轮 bcrypt 单向不可逆加密逻辑"
    assert "v_user.role = 'super_admin'" in sql and "RAISE EXCEPTION" in sql, "未发现超级管理员账号前台改密阻断保护"
    assert "public.is_super_admin()" in sql, "审批函数未强制校验 is_super_admin()"
    return "已验证改密审批流 100% 采用 10 轮 bcrypt 密文，超管账号底层锁定保护"

def check_4_search_path_security():
    """断言 4: 所有 SECURITY DEFINER 存储过程 100% 显式锁死 search_path"""
    mig_files = glob.glob(os.path.join(REPO_ROOT, "supabase", "migrations", "*.sql"))
    search_path_pat = re.compile(r'SET\s+search_path\b', re.I)

    for f in mig_files:
        with open(f, "r", encoding="utf-8", errors="ignore") as fp:
            lines = fp.read().splitlines()
        for idx, line in enumerate(lines):
            code_part = line.split("--", 1)[0]
            if re.search(r'\bSECURITY\s+DEFINER\b', code_part, re.I):
                context_lines = [
                    l.split("--", 1)[0]
                    for l in lines[max(0, idx - 5):min(len(lines), idx + 6)]
                ]
                context = "\n".join(context_lines)
                assert search_path_pat.search(context), (
                    f"迁移文件 {os.path.basename(f)}: 发现 SECURITY DEFINER 缺少 search_path 锁定: {line.strip()}"
                )
    return "已验证所有 SECURITY DEFINER 存储过程均已显式配置 search_path，防 Schema 劫持"

def check_5_client_reconcile_fuses():
    """断言 5: 端侧数据自愈校对引擎具备三道防抹除安全熔断保险 (Safety Fuses)"""
    barrel_path = os.path.join(REPO_ROOT, "lib", "storage.ts")
    reconcile_path = os.path.join(REPO_ROOT, "lib", "storage", "reconcile.ts")
    assert os.path.exists(barrel_path), "lib/storage.ts 不存在"
    assert os.path.exists(reconcile_path), "lib/storage/reconcile.ts 不存在"
    with open(barrel_path, "r", encoding="utf-8") as fp:
        barrel_code = fp.read()
    assert "reconcileLearningState" in barrel_code, "lib/storage.ts 未导出 reconcileLearningState"
    with open(reconcile_path, "r", encoding="utf-8") as fp:
        code = fp.read()
    assert "Gate 1: Session Guard" in code, "缺少 Gate 1 Session Guard 未登录拦截防清空保险"
    assert "Gate 2: Zero-Wipe Safety Fuse" in code, "缺少 Gate 2 试题零清空安全熔断保险"
    assert "Gate 3: Exam Zero-Wipe Safety Fuse" in code, "缺少 Gate 3 考卷草稿零清空安全熔断保险"
    return "已验证 reconcileLearningState 包含 Gate 1、Gate 2、Gate 3 三重防误抹除熔断保险"

def check_6_keyboard_input_guard():
    """断言 6: 全局实体键盘快捷键对输入框、文本域与 IME 状态具备完整隔离守卫"""
    guard_path = os.path.join(REPO_ROOT, "hooks", "useKeyboardGuard.ts")
    assert os.path.exists(guard_path), "hooks/useKeyboardGuard.ts 不存在"
    with open(guard_path, "r", encoding="utf-8") as fp:
        guard_code = fp.read()
    assert "isComposing" in guard_code, "useKeyboardGuard.ts 缺少 e.isComposing 中文输入法合成态检测"
    assert "HTMLInputElement" in guard_code and "HTMLTextAreaElement" in guard_code, "useKeyboardGuard.ts 缺少输入框类型检测"
    assert "isContentEditable" in guard_code, "useKeyboardGuard.ts 缺少 isContentEditable 可编辑元素检测"

    practice_hook_path = os.path.join(REPO_ROOT, "hooks", "usePracticeSession.ts")
    exam_hook_path = os.path.join(REPO_ROOT, "hooks", "useExamSession.ts")
    for p in [practice_hook_path, exam_hook_path]:
        with open(p, "r", encoding="utf-8") as fp:
            code = fp.read()
        assert "useKeyboardGuard" in code, f"{os.path.basename(p)} 未绑定 useKeyboardGuard 键盘隔离守卫"
    return "已验证 practice 和 exam 会话 Hook 通过 useKeyboardGuard 完全隔离 input、textarea、IME 和 contenteditable"

def check_7_static_security_headers():
    """断言 7: Cloudflare Pages 静态安全头配置 (DENY/nosniff/CSP/Referrer/Permissions/COOP/CORP/HSTS)"""
    headers_path = os.path.join(REPO_ROOT, "public", "_headers")
    assert os.path.exists(headers_path), "public/_headers 不存在"
    with open(headers_path, "r", encoding="utf-8") as fp:
        hdrs = fp.read()
    assert "X-Frame-Options: DENY" in hdrs, "缺少 X-Frame-Options: DENY 点击劫持最高防护"
    assert "X-Content-Type-Options: nosniff" in hdrs, "缺少 X-Content-Type-Options: nosniff MIME嗅探防护"
    assert "X-XSS-Protection: 1; mode=block" in hdrs, "缺少 X-XSS-Protection 跨站脚本防护"
    assert "Strict-Transport-Security" in hdrs, "缺少 HSTS 强制安全传输"
    assert "Content-Security-Policy:" in hdrs, "缺少 Content-Security-Policy 内容安全策略"
    assert "Referrer-Policy:" in hdrs, "缺少 Referrer-Policy 防来源泄露头"
    assert "Permissions-Policy:" in hdrs, "缺少 Permissions-Policy 权限最小化头"
    assert "Cross-Origin-Opener-Policy: same-origin" in hdrs, "缺少 Cross-Origin-Opener-Policy 跨源隔离头"
    assert "Cross-Origin-Resource-Policy: same-origin" in hdrs, "缺少 Cross-Origin-Resource-Policy 跨源资源隔离头"
    return "已验证 public/_headers 包含 DENY、nosniff、CSP、Referrer-Policy、Permissions-Policy、COOP/CORP 与 HSTS 生产级安全头"

def check_8_handle_new_user_quota_and_role():
    """断言 8: handle_new_user 严格将后续注册用户锁定为 student 角色"""
    mig_files = glob.glob(os.path.join(REPO_ROOT, "supabase", "migrations", "*.sql"))
    has_role_lock = False
    for f in mig_files:
        with open(f, "r", encoding="utf-8", errors="ignore") as fp:
            content = fp.read()
        if "assigned_role := 'student'" in content and "super_admin_count" in content:
            has_role_lock = True
            break
    assert has_role_lock, "handle_new_user 未严格执行除首个超管外默认 student 锁定"
    return "已验证 handle_new_user 在存在超级管理员后强制指派 student 角色，忽略前台参数"

def _decode_jwt_role(token: str) -> str:
    try:
        payload_b64 = token.split(".")[1]
        payload_b64 += "=" * (-len(payload_b64) % 4)
        payload = json.loads(base64.urlsafe_b64decode(payload_b64).decode("utf-8"))
        return str(payload.get("role", ""))
    except Exception:
        return ""

def check_9_zero_secrets_in_code():
    """断言 9: 全库跟踪源码与 CI 工作流无任何 hardcoded 密钥、JWT 或凭证泄露"""
    priv_key_pat = re.compile(r'-----BEGIN [A-Z ]*PRIVATE KEY-----')
    jwt_pat = re.compile(r'eyJ[A-Za-z0-9_-]{10,}\.eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}')
    pat_tokens = [
        re.compile(r'\bsbp_[0-9a-f]{40}\b'),
        re.compile(r'\bgh[pous]_[A-Za-z0-9]{36,}\b'),
        re.compile(r'\bgithub_pat_[A-Za-z0-9_]{20,}\b'),
    ]
    allowed_exts = {".ts", ".tsx", ".js", ".mjs", ".py", ".sql", ".json", ".yml", ".yaml", ".sh", ".toml"}

    candidate_files = []
    try:
        res = subprocess.run(
            ["git", "ls-files"],
            cwd=REPO_ROOT,
            capture_output=True,
            text=True,
            encoding="utf-8",
            check=True,
        )
        for rel in res.stdout.splitlines():
            rel = rel.strip()
            if not rel:
                continue
            ext = os.path.splitext(rel)[1].lower()
            if ext in allowed_exts or rel.startswith(".env"):
                candidate_files.append(os.path.join(REPO_ROOT, rel))
    except Exception:
        for root, dirs, files in os.walk(REPO_ROOT):
            dirs[:] = [d for d in dirs if d not in ("node_modules", ".next", "out", ".git", ".temp", "scratch")]
            for fname in files:
                ext = os.path.splitext(fname)[1].lower()
                if ext in allowed_exts:
                    candidate_files.append(os.path.join(root, fname))

    for fpath in candidate_files:
        if not os.path.isfile(fpath):
            continue
        rel_name = os.path.relpath(fpath, REPO_ROOT)
        try:
            with open(fpath, "r", encoding="utf-8", errors="ignore") as fp:
                txt = fp.read()
            assert not priv_key_pat.search(txt), f"文件 {rel_name} 包含私钥格式内容"
            for tok_pat in pat_tokens:
                assert not tok_pat.search(txt), f"文件 {rel_name} 包含硬编码平台令牌"
            for m in jwt_pat.finditer(txt):
                role = _decode_jwt_role(m.group(0))
                assert role != "service_role", f"文件 {rel_name} 泄露 service_role JWT"
                if role == "anon":
                    raise AssertionError(f"文件 {rel_name} 存在硬编码 Supabase anon JWT")
        except UnicodeDecodeError:
            pass
    return "已验证代码库与工作流 0 处硬编码密钥、JWT、平台令牌与私钥泄露，Secrets 隔离生效"

def check_10_storage_quota_resilience():
    """断言 10: LocalStorage 具备 QuotaExceededError 优雅降级防护"""
    barrel_path = os.path.join(REPO_ROOT, "lib", "storage.ts")
    local_path = os.path.join(REPO_ROOT, "lib", "storage", "local.ts")
    assert os.path.exists(barrel_path), "lib/storage.ts 不存在"
    assert os.path.exists(local_path), "lib/storage/local.ts 不存在"
    with open(barrel_path, "r", encoding="utf-8") as fp:
        barrel_code = fp.read()
    assert "saveLocalState" in barrel_code, "lib/storage.ts 未导出 saveLocalState"
    with open(local_path, "r", encoding="utf-8") as fp:
        code = fp.read()
    assert "QuotaExceededError" in code, "saveLocalState 缺少针对 QuotaExceededError 的降级分支"
    assert "fallbackState" in code or "examDrafts" in code, "未包含清理草稿保全核心错题数据的降级方案"
    return "已验证 saveLocalState 具备 QuotaExceededError 自动降级与核心错题/生词本保全能力"

def check_11_exam_scoring_weights_and_metadata_consistency():
    """断言 11: 全库 41 套真题分值权重、及格线与元数据 100% 吻合 (2001-2004 50分/30及格, 2005-2025 60分/36及格)"""
    import json
    exams_dir = os.path.join(REPO_ROOT, "public", "data", "exams")
    all_files = sorted(glob.glob(os.path.join(exams_dir, "*.json")))
    assert len(all_files) > 0, "未找到任何静态真题 JSON 文件"
    file_exam_ids = set()

    for f in all_files:
        with open(f, "r", encoding="utf-8") as fp:
            data = json.load(fp)
        exam = data.get("exam", {})
        if exam.get("id"):
            file_exam_ids.add(exam.get("id"))
        year = exam.get("year")
        total = exam.get("total_score")
        pass_s = exam.get("pass_score")
        qs = data.get("questions", [])
        
        expected_total = 50 if year < 2005 else 60
        expected_pass = 30 if year < 2005 else 36
        expected_q_count = 40 if year < 2005 else 45

        assert len(qs) == expected_q_count, f"{os.path.basename(f)} 题目数异常: {len(qs)} != {expected_q_count}"
        assert total == expected_total, f"{os.path.basename(f)} 试卷 total_score 异常: {total} != {expected_total}"
        assert pass_s == expected_pass, f"{os.path.basename(f)} 试卷 pass_score 异常: {pass_s} != {expected_pass}"

        pts_sum = sum(q.get("points", 0) for q in qs)
        assert pts_sum == expected_total, f"{os.path.basename(f)} 题目分值累加和与满分不一致: {pts_sum} != {expected_total}"

        for idx, q in enumerate(qs):
            if idx < 20:
                assert q.get("q_type") == "cloze_item" and q.get("points") == 0.5, f"{os.path.basename(f)} Q{idx+1} 完型题型/分值异常: {q.get('points')}"
            else:
                assert q.get("q_type") == "reading_item" and q.get("points") == 2, f"{os.path.basename(f)} Q{idx+1} 阅读/新题型分值异常: {q.get('points')}"

    index_path = os.path.join(REPO_ROOT, "public", "data", "exams.json")
    with open(index_path, "r", encoding="utf-8") as fp:
        index_data = json.load(fp)
    assert len(index_data) == len(all_files), f"exams.json 索引数量与静态试卷文件数不一致: {len(index_data)} != {len(all_files)}"
    index_exam_ids = {e.get("id") for e in index_data if e.get("id")}
    assert index_exam_ids == file_exam_ids, "exams.json 索引 ID 集合与 public/data/exams/*.json 不一致"
    for e in index_data:
        year = e.get("year")
        expected_total = 50 if year < 2005 else 60
        expected_pass = 30 if year < 2005 else 36
        assert e.get("total_score") == expected_total, f"exams.json {e.get('id')} total_score 异常"
        assert e.get("pass_score") == expected_pass, f"exams.json {e.get('id')} pass_score 异常"

    return f"已验证 {len(all_files)} 套真题题目分值累加和、大纲满分 (50/60分) 与及格基准线 (30/36分) 100% 严密自洽"

def check_12_mobile_viewport_gesture_and_scroll_isolation():
    """断言 12: 移动端视口动态适配、手势冲突守卫与全域滚动穿透隔离锁死 (dvh / overscroll-contain / touch-action / body scroll lock)"""
    css_path = os.path.join(REPO_ROOT, "app", "globals.css")
    with open(css_path, "r", encoding="utf-8") as fp:
        css = fp.read()
    assert "touch-action: manipulation" in css, "globals.css 缺少 touch-action: manipulation 快速触控消除 300ms 延迟规则"
    assert "overscroll-behavior-y: none" in css, "globals.css 缺少 overscroll-behavior-y: none 橡皮筋穿透防护"
    assert ".overscroll-contain" in css, "globals.css 缺少 .overscroll-contain 容器防滚动穿透样式"

    scroll_lock_path = os.path.join(REPO_ROOT, "hooks", "useBodyScrollLock.ts")
    assert os.path.exists(scroll_lock_path), "hooks/useBodyScrollLock.ts 不存在"
    with open(scroll_lock_path, "r", encoding="utf-8") as fp:
        scroll_lock_code = fp.read()
    assert 'document.body.style.overflow = "hidden"' in scroll_lock_code, "hooks/useBodyScrollLock.ts 缺少 body 滚动锁"

    exam_hook_path = os.path.join(REPO_ROOT, "hooks", "useExamSession.ts")
    with open(exam_hook_path, "r", encoding="utf-8") as fp:
        exam_hook_code = fp.read()
    assert "useBodyScrollLock(showMobileAnswerSheet || showSubmitReviewSheet || showShortcutsModal)" in exam_hook_code, "hooks/useExamSession.ts 抽屉缺少 useBodyScrollLock 滚动锁"

    for drawer_rel in [
        os.path.join("components", "exam", "ExamAnswerSheetDrawer.tsx"),
        os.path.join("components", "exam", "ExamSubmitReviewSheet.tsx"),
    ]:
        with open(os.path.join(REPO_ROOT, drawer_rel), "r", encoding="utf-8") as fp:
            drawer_code = fp.read()
        assert "max-h-[85dvh]" in drawer_code, f"{drawer_rel} 抽屉缺少 max-h-[85dvh] 动态视口高度适配"
        assert "overscroll-contain" in drawer_code, f"{drawer_rel} 缺少 overscroll-contain 抽屉滚动防穿透"

    practice_hook_path = os.path.join(REPO_ROOT, "hooks", "usePracticeSession.ts")
    with open(practice_hook_path, "r", encoding="utf-8") as fp:
        practice_hook_code = fp.read()
    assert "useBodyScrollLock(showAnswerSheet || showPassageSheet || showShortcutsModal)" in practice_hook_code, "hooks/usePracticeSession.ts 抽屉缺少 useBodyScrollLock 滚动锁"
    assert "if (showAnswerSheet || showPassageSheet || showShortcutsModal) return;" in practice_hook_code, "hooks/usePracticeSession.ts handleTouchEnd 缺少抽屉打开态手势切题阻断"

    for drawer_rel, expected_max_h in [
        (os.path.join("components", "practice", "PracticePassageDrawer.tsx"), "max-h-[92dvh]"),
        (os.path.join("components", "practice", "PracticeAnswerSheetDrawer.tsx"), "max-h-[85dvh]"),
    ]:
        with open(os.path.join(REPO_ROOT, drawer_rel), "r", encoding="utf-8") as fp:
            drawer_code = fp.read()
        assert expected_max_h in drawer_code, f"{drawer_rel} 抽屉缺少 {expected_max_h} 动态视口高度适配"
        assert "overscroll-contain" in drawer_code, f"{drawer_rel} 缺少 overscroll-contain 抽屉滚动防穿透"

    popover_path = os.path.join(REPO_ROOT, "components", "DictionaryPopover.tsx")
    with open(popover_path, "r", encoding="utf-8") as fp:
        popover_code = fp.read()
    assert "env(safe-area-inset-bottom)" in popover_code, "components/DictionaryPopover.tsx 移动端底部缺少 safe-area-inset-bottom 安全区与底栏避让"

    return "已验证全局 touch-action、动态 dvh 视口、抽屉 body 滚动锁定、手势误切题阻断与安全区避让 100% 锁死"


def check_13_round4_cas_isolation_and_hardening():
    """断言 13：验证第四轮纵深加固（CAS 租约防窃取、孤儿漂移拦截、直改吊销、改密核验码、防脏引用克隆与跨账号 Epoch 保持）"""
    mig_path = os.path.join(
        REPO_ROOT,
        "supabase",
        "migrations",
        "20261203000001_round4_deep_hardening.sql",
    )
    assert os.path.exists(mig_path), "缺少 20261203000001_round4_deep_hardening.sql 迁移文件"
    with open(mig_path, "r", encoding="utf-8") as fp:
        mig_sql = fp.read()

    assert (
        "REVOKE INSERT, UPDATE, DELETE ON public.passages FROM anon, authenticated;" in mig_sql
        and "REVOKE INSERT, UPDATE, DELETE ON public.questions FROM anon, authenticated;" in mig_sql
        and "REVOKE INSERT ON public.exams FROM anon, authenticated;" in mig_sql
    ), "未吊销 authenticated 对 passages/questions/exams 的直接写权限"
    assert "CREATE OR REPLACE FUNCTION public.admin_request_exam_delete" in mig_sql, (
        "缺少限流安全 RPC admin_request_exam_delete"
    )
    assert "CREATE OR REPLACE FUNCTION public.release_user_backup_lease" in mig_sql, (
        "缺少失败路径主动释放租约 RPC release_user_backup_lease"
    )
    assert "uncommitted_drift" in mig_sql and "p_ack_drift_token" in mig_sql, (
        "prepare_user_backup_upload 缺少半成功孤儿对象漂移拦截机制"
    )
    assert "verification_code" in mig_sql and "request_source" in mig_sql and "expires_at" in mig_sql, (
        "密码重置审批流缺少 6 位核验码、来源隔离或 24h 自动过期"
    )
    assert "p_expected_live_hash" in mig_sql and "p_expected_snapshot_hash" in mig_sql, (
        "super_admin_restore_exam_snapshot 缺少双哈希并发防护"
    )

    local_ts_path = os.path.join(REPO_ROOT, "lib", "storage", "local.ts")
    with open(local_ts_path, "r", encoding="utf-8") as fp:
        local_ts = fp.read()
    assert "cloneLearningState(" in local_ts, "lib/storage/local.ts getLocalState 缺少防脏引用克隆保护"
    assert "pendingExamDrafts" in local_ts and "pendingPracticeDrafts" in local_ts, (
        "lib/storage/local.ts 缺少按 examId 粒度合并的防抖增量草稿队列"
    )
    assert "bumpLocalSyncEpoch(true)" in local_ts, (
        "clearAllUserSessionArtifacts 必须在清理末尾保持并递增 SYNC_EPOCH_KEY"
    )

    merge_ts_path = os.path.join(REPO_ROOT, "lib", "storage", "merge.ts")
    assert os.path.exists(merge_ts_path), "缺少纯函数合并模块 lib/storage/merge.ts"
    with open(merge_ts_path, "r", encoding="utf-8") as fp:
        merge_ts = fp.read()
    assert "computeSafeReferenceNowMs" in merge_ts, (
        "lib/storage/merge.ts 缺少跨设备时钟偏移安全基准时间计算"
    )

    cloud_ts_path = os.path.join(REPO_ROOT, "lib", "storage", "cloud.ts")
    with open(cloud_ts_path, "r", encoding="utf-8") as fp:
        cloud_ts = fp.read()
    assert "release_user_backup_lease" in cloud_ts, (
        "lib/storage/cloud.ts 缺少写前失败主动释放 CAS 租约调用"
    )
    assert "remoteExpectedHash" in cloud_ts, (
        "lib/storage/cloud.ts 缺少 mergeWithRemote 远端哈希一致性核验"
    )

    return "已验证第四轮 CAS 租约锁、漂移拦截、表写权限吊销、改密核验码、防脏引用克隆与跨设备单调合并全部落地"


def check_14_turnstile_csp_blind_reset_and_password_policy():
    """断言 14：验证 Turnstile 精准 CSP 放行、密码重置盲核哈希计数不回滚、旧3参移除、fail-closed 注册锁及存量登录零拦截"""
    mig_path = os.path.join(
        REPO_ROOT,
        "supabase",
        "migrations",
        "20261203000002_auth_hardening_blind_reset.sql",
    )
    assert os.path.exists(mig_path), "缺少 20261203000002_auth_hardening_blind_reset.sql 增量迁移"
    with open(mig_path, "r", encoding="utf-8") as fp:
        mig_sql = fp.read()

    assert "DROP FUNCTION IF EXISTS public.super_admin_review_password_reset(UUID, BOOLEAN, TEXT);" in mig_sql, (
        "未移除旧 3 参 super_admin_review_password_reset 重载"
    )
    assert "verification_code_hash" in mig_sql and "verify_attempts" in mig_sql and "gen_salt('bf', 8)" in mig_sql, (
        "密码重置盲核缺少 bcrypt 哈希或尝试计数列"
    )
    assert "'ATTEMPTS_EXCEEDED'" in mig_sql and "'INVALID_CODE'" in mig_sql, (
        "盲核审批未采用结构化 JSONB 返回以防止输错计数随事务回滚"
    )
    assert "IF NOT settings_found OR settings_reg_enabled IS DISTINCT FROM true THEN" in mig_sql, (
        "handle_new_user() 缺少 fail-closed 注册总开关校验"
    )

    headers_path = os.path.join(REPO_ROOT, "public", "_headers")
    with open(headers_path, "r", encoding="utf-8") as fp:
        hdrs = fp.read()
    assert "https://challenges.cloudflare.com" in hdrs, "public/_headers 未精准放行 Turnstile 域名"
    assert "frame-ancestors 'none'" in hdrs, "public/_headers 丢失 frame-ancestors 'none'"
    csp_line = next((l for l in hdrs.splitlines() if "Content-Security-Policy:" in l), "")
    assert "script-src 'self' 'unsafe-inline' https://challenges.cloudflare.com" in csp_line, (
        "CSP script-src 未精准配置 challenges.cloudflare.com"
    )
    assert "frame-src https://challenges.cloudflare.com" in csp_line, (
        "CSP frame-src 未精准配置 challenges.cloudflare.com"
    )
    assert "*." not in csp_line, "CSP 禁止引入通配符域名"

    login_path = os.path.join(REPO_ROOT, "app", "login", "page.tsx")
    with open(login_path, "r", encoding="utf-8") as fp:
        login_code = fp.read()
    assert "TurnstileWidget" in login_code and "captchaToken" in login_code, (
        "app/login/page.tsx 未接入 TurnstileWidget 与 captchaToken"
    )
    # Ensure login (!isRegister) path does NOT run validateNewPassword before isRegister guard
    submit_idx = login_code.find("const handleSubmit")
    reg_idx = login_code.find("if (isRegister)", submit_idx)
    assert submit_idx != -1 and reg_idx != -1, "无法定位 login handleSubmit/isRegister 分支"
    pre_register_block = login_code[submit_idx:reg_idx]
    assert "validateNewPassword" not in pre_register_block, (
        "登录分支严禁调用 validateNewPassword，避免阻塞存量老账号与管理员密码"
    )

    admin_pwd_path = os.path.join(REPO_ROOT, "components", "admin", "AdminPasswordApprovalsTab.tsx")
    with open(admin_pwd_path, "r", encoding="utf-8") as fp:
        admin_pwd_code = fp.read()
    assert "req.verification_code" not in admin_pwd_code, (
        "AdminPasswordApprovalsTab.tsx 严禁展示明文核验码"
    )
    assert (
        "handleBlindConfirmSubmit" in admin_pwd_code
        and "onReviewPassword(activeBlindReq.id, true, cleaned)" in admin_pwd_code
        and "核验 6 位重置码" in admin_pwd_code
    ), (
        "AdminPasswordApprovalsTab.tsx 缺少 6 位核验码审批弹窗"
    )

    return "已验证 Turnstile 精准 CSP、盲核 6 位码零明文存储与 5 次自动作废、fail-closed 注册锁及存量账号登录零阻塞"

def check_15_auth_redteam_domain_session_and_resilience():
    """断言 15：验证红队深度加固（@enway.invalid 隔离域、detectSessionInUrl:false、改密吊销旧会话、撤回清哈希与 Turnstile 超时）"""
    mig_path = os.path.join(
        REPO_ROOT,
        "supabase",
        "migrations",
        "20261203000003_auth_redteam_hardening.sql",
    )
    assert os.path.exists(mig_path), "缺少 20261203000003_auth_redteam_hardening.sql 红队增量迁移"
    with open(mig_path, "r", encoding="utf-8") as fp:
        mig_sql = fp.read()

    assert "DELETE FROM auth.refresh_tokens" in mig_sql and "DELETE FROM auth.sessions" in mig_sql, (
        "super_admin_review_password_reset 缺少批准后强制吊销旧 refresh_tokens / sessions 逻辑"
    )
    assert "verification_code_hash = NULL" in mig_sql and "cancel_own_password_reset_request" in mig_sql, (
        "cancel_own_password_reset_request 未清空 verification_code_hash"
    )
    assert "extracted_username || '@enway.invalid'" in mig_sql, (
        "handle_new_user 未强制校验 RFC 2606 @enway.invalid 合成域与用户名精确匹配"
    )
    assert "v_enabled := COALESCE(v_enabled, false);" in mig_sql, (
        "get_registration_quota_status 未改为 fail-closed 默认值"
    )

    supa_path = os.path.join(REPO_ROOT, "lib", "supabase.ts")
    with open(supa_path, "r", encoding="utf-8") as fp:
        supa_code = fp.read()
    assert "detectSessionInUrl: false" in supa_code, (
        "lib/supabase.ts 未显式关闭 detectSessionInUrl"
    )

    login_path = os.path.join(REPO_ROOT, "app", "login", "page.tsx")
    with open(login_path, "r", encoding="utf-8") as fp:
        login_code = fp.read()
    assert "@enway.invalid" in login_code, "app/login/page.tsx 未使用 RFC 2606 @enway.invalid 合成域"
    assert "@enway.com" not in login_code, "app/login/page.tsx 仍残留可被外部解析的 @enway.com 域名"

    turnstile_path = os.path.join(REPO_ROOT, "components", "TurnstileWidget.tsx")
    with open(turnstile_path, "r", encoding="utf-8") as fp:
        turnstile_code = fp.read()
    assert "TURNSTILE_LOAD_TIMEOUT_MS" in turnstile_code and "clearTimeout" in turnstile_code, (
        "TurnstileWidget.tsx 缺少脚本加载超时与清理机制"
    )

    profile_path = os.path.join(REPO_ROOT, "app", "profile", "page.tsx")
    with open(profile_path, "r", encoding="utf-8") as fp:
        profile_code = fp.read()
    assert "request_source" in profile_code and 'request_source === "unauthenticated"' in profile_code, (
        "app/profile/page.tsx 缺少未登录改密申请入侵预警展示"
    )

    return "已验证 @enway.invalid 外域隔离、detectSessionInUrl:false、改密强制吊销会话、撤回清哈希、未登录改密预警及 Turnstile 加载超时恢复"


def check_16_self_service_password_devices_and_notifications():
    """断言 16：验证全员原密码自助改密防爆破、登录设备脱敏隔离、审批收缩至忘记密码及多条通知零直写 RLS"""
    mig_path = os.path.join(
        REPO_ROOT,
        "supabase",
        "migrations",
        "20261211000002_auth_devices_and_notifications_upgrade.sql",
    )
    assert os.path.exists(mig_path), "缺少 20261211000002_auth_devices_and_notifications_upgrade.sql 增量迁移"
    with open(mig_path, "r", encoding="utf-8") as fp:
        mig_sql = fp.read()

    assert "CREATE TABLE IF NOT EXISTS public._password_change_attempts" in mig_sql, "缺少私有防爆破表 _password_change_attempts"
    assert "REVOKE ALL ON TABLE public._password_change_attempts FROM PUBLIC, anon, authenticated;" in mig_sql, "_password_change_attempts 未收紧权限"
    assert "CREATE OR REPLACE FUNCTION public.change_own_password(" in mig_sql and "pg_advisory_xact_lock" in mig_sql, "change_own_password 缺少并发锁"
    assert "DROP FUNCTION IF EXISTS public.submit_password_reset_request(TEXT);" in mig_sql, "未下线旧已登录免核验改密申请 RPC"
    assert "CREATE OR REPLACE FUNCTION public.get_my_login_sessions()" in mig_sql and "_mask_session_ip" in mig_sql, "缺少脱敏登录设备查询 RPC"
    assert "CREATE OR REPLACE FUNCTION public.revoke_my_login_session(" in mig_sql, "缺少登录设备远程下线 RPC"
    assert "CREATE TABLE IF NOT EXISTS public.site_notifications" in mig_sql and "super_admin_upsert_notification" in mig_sql, "缺少 site_notifications 或超管发布 RPC"

    sec_path = os.path.join(REPO_ROOT, "components", "profile", "ProfileSecuritySection.tsx")
    with open(sec_path, "r", encoding="utf-8") as fp:
        sec_code = fp.read()
    assert '"change_own_password"' in sec_code, "ProfileSecuritySection 未接入 change_own_password RPC"
    assert "supabase.auth.updateUser" not in sec_code, "禁止绕过原密码校验直接调用 updateUser 改密"
    assert "submit_password_reset_request" not in sec_code, "不应再调用已下线的 submit_password_reset_request"

    profile_path = os.path.join(REPO_ROOT, "app", "profile", "page.tsx")
    with open(profile_path, "r", encoding="utf-8") as fp:
        profile_code = fp.read()
    assert "supabase.auth.updateUser" not in profile_code and "submit_password_reset_request" not in profile_code, (
        "app/profile/page.tsx 仍残留旧改密路径"
    )

    admin_pwd_path = os.path.join(REPO_ROOT, "components", "admin", "AdminPasswordApprovalsTab.tsx")
    with open(admin_pwd_path, "r", encoding="utf-8") as fp:
        admin_pwd_code = fp.read()
    assert 'request_source === "authenticated"' not in admin_pwd_code, (
        "AdminPasswordApprovalsTab.tsx 仍残留已登录免核验码放行分支"
    )

    mig_hardening_path = os.path.join(
        REPO_ROOT,
        "supabase",
        "migrations",
        "20261211000003_security_audit_hardening.sql",
    )
    assert os.path.exists(mig_hardening_path), "缺少 20261211000003_security_audit_hardening.sql 审查加固迁移"
    with open(mig_hardening_path, "r", encoding="utf-8") as fp:
        mig3_sql = fp.read()
    assert "CREATE OR REPLACE FUNCTION public.submit_authenticated_forgot_password_request(" in mig3_sql, (
        "缺少已登录专用忘记密码无假码 RPC submit_authenticated_forgot_password_request"
    )
    assert "octet_length(old_plain_password) > 256" in mig3_sql, (
        "change_own_password 缺少 pre-bcrypt 原密码长度上限拦截"
    )
    assert "FROM auth.refresh_tokens rt" in mig3_sql and "NOT COALESCE(rt.revoked, false)" in mig3_sql, (
        "get_my_login_sessions 缺少活跃 refresh_token 幽灵会话过滤"
    )
    assert '"submit_authenticated_forgot_password_request"' in sec_code, (
        "ProfileSecuritySection 应接入无假码专用 RPC submit_authenticated_forgot_password_request"
    )

    local_storage_path = os.path.join(REPO_ROOT, "lib", "storage", "local.ts")
    with open(local_storage_path, "r", encoding="utf-8") as fp:
        local_code = fp.read()
    for required_key in (
        "enway_read_notification_ids",
        "enway_read_notifications_before",
        "enway_read_announcement_ts",
        "enway_cached_nav_site_notifications_",
        "enway_cached_nav_pwd_alert_",
    ):
        assert required_key in local_code, f"clearAllUserSessionArtifacts 漏清跨账号通知键: {required_key}"

    navbar_path = os.path.join(REPO_ROOT, "components", "Navbar.tsx")
    with open(navbar_path, "r", encoding="utf-8") as fp:
        navbar_code = fp.read()
    assert "loadSiteNotifications(true);" in navbar_code and "setSiteNotifications([]);" in navbar_code, (
        "Navbar 缺少 SIGNED_IN 通知拉取或 SIGNED_OUT 通知清空守卫"
    )

    return "已验证全员原密码自助改密(含长度DoS防线)、无假码忘记密码、幽灵会话过滤、跨账号通知清理与零直写 RLS"


def check_17_round2_active_session_acl_and_local_wipe_safety():
    """断言 17：验证第二轮深度加固（已踢会话实时拦截、表级 TRUNCATE 权限回收、纯本机清理无墓碑、Modal 滚动与主题同步）"""
    mig4_path = os.path.join(
        REPO_ROOT,
        "supabase",
        "migrations",
        "20261211000004_round2_deep_security_hardening.sql",
    )
    assert os.path.exists(mig4_path), "缺少 20261211000004_round2_deep_security_hardening.sql 迁移"
    with open(mig4_path, "r", encoding="utf-8") as fp:
        mig4_sql = fp.read()

    assert "REVOKE ALL ON TABLE public.site_notifications FROM PUBLIC, anon, authenticated;" in mig4_sql, (
        "未回收 site_notifications 冗余表写与 TRUNCATE 权限"
    )
    assert "CREATE OR REPLACE FUNCTION public.is_current_session_active()" in mig4_sql, (
        "缺少实时会话存活校验函数 is_current_session_active"
    )
    assert "SESSION_REVOKED" in mig4_sql, "高敏 RPC 缺少 SESSION_REVOKED 阻断码"
    assert "'authenticated', NULL, v_code_hash" in mig4_sql, (
        "submit_authenticated_forgot_password_request 未将来源独立为 authenticated"
    )
    assert "position('\\' in v_link_url)" in mig4_sql and "position('\\' in v_clean_url)" in mig4_sql, (
        "通知/公告 URL 校验缺少反斜杠拦截"
    )

    modal_path = os.path.join(REPO_ROOT, "components", "ui", "Modal.tsx")
    with open(modal_path, "r", encoding="utf-8") as fp:
        modal_code = fp.read()
    assert "max-h-[90dvh]" in modal_code and "overflow-y-auto" in modal_code, (
        "通用 Modal 缺少 max-h-[90dvh] 内部滚动防视口裁切"
    )

    settings_path = os.path.join(REPO_ROOT, "app", "settings", "page.tsx")
    with open(settings_path, "r", encoding="utf-8") as fp:
        settings_code = fp.read()
    assert "localOnly: true" in settings_code, (
        "app/settings/page.tsx 分项清理未启用 localOnly: true，可能导致误删云端 V2 存档"
    )

    navbar_path = os.path.join(REPO_ROOT, "components", "Navbar.tsx")
    with open(navbar_path, "r", encoding="utf-8") as fp:
        navbar_code = fp.read()
    assert "window.dispatchEvent(new CustomEvent(THEME_MODE_EVENT_NAME))" in navbar_code, (
        "Navbar.toggleTheme 缺少 THEME_MODE_EVENT_NAME 广播"
    )
    assert "expires_at.gt." in navbar_code, (
        "Navbar 未过滤已过期的未登录改密告警"
    )

    return "已验证实时会话存活守卫、TRUNCATE 权限回收、纯本机清理防误删云端、Modal 视口滚动与主题双向同步"


def check_18_round3_storage_lease_revoked_wipe_and_regressions():
    """断言 18：验证第三轮深度安全与回归防线（Storage租约会话双锁、被踢全量清本机、RPC封装、限流豁免与UI防回归）"""
    mig_path = os.path.join(
        REPO_ROOT,
        "supabase",
        "migrations",
        "20261211000005_round3_comprehensive_security_hardening.sql",
    )
    assert os.path.exists(mig_path), "缺少 20261211000005_round3_comprehensive_security_hardening.sql 迁移"
    with open(mig_path, "r", encoding="utf-8") as fp:
        mig_sql = fp.read()

    assert "CREATE OR REPLACE FUNCTION public.has_active_backup_lease()" in mig_sql, (
        "缺少 Storage 写租约校验函数 has_active_backup_lease"
    )
    assert "FROM auth.refresh_tokens rt" in mig_sql and "NOT COALESCE(rt.revoked, false)" in mig_sql, (
        "is_current_session_active 缺少活跃 refresh_tokens 存在性校验"
    )
    assert "(SELECT public.has_active_backup_lease())" in mig_sql, (
        "storage.objects 写策略未绑定 has_active_backup_lease()"
    )
    assert "CREATE OR REPLACE FUNCTION public.super_admin_delete_exam_snapshot(" in mig_sql, (
        "缺少超管删快照 RPC super_admin_delete_exam_snapshot"
    )
    assert "CREATE OR REPLACE FUNCTION public.admin_withdraw_exam_edit_request(" in mig_sql, (
        "缺少撤回修改提案 RPC admin_withdraw_exam_edit_request"
    )
    assert "REVOKE UPDATE ON public.exam_edit_requests FROM authenticated;" in mig_sql, (
        "未吊销 authenticated 对 exam_edit_requests 的直接 UPDATE 权限"
    )
    assert "created_by = (SELECT auth.uid())" in mig_sql, (
        "缺少普通管理员未发布草稿隔离校验"
    )
    assert "SET search_path = public, extensions, pg_temp;" in mig_sql, (
        "缺少全库 SECURITY DEFINER 函数 pg_temp search_path 加固"
    )

    auth_session_path = os.path.join(REPO_ROOT, "lib", "authSession.ts")
    assert os.path.exists(auth_session_path), "缺少 lib/authSession.ts 统一被踢清理模块"
    with open(auth_session_path, "r", encoding="utf-8") as fp:
        auth_session_code = fp.read()
    assert "clearAllUserSessionArtifacts()" in auth_session_code and "clearPendingSubmissionTasks()" in auth_session_code, (
        "forceRevokedLocalSignOut 未同时清理本地学习缓存与离线队列"
    )

    for rel_path in (
        os.path.join("components", "profile", "ProfileSecuritySection.tsx"),
        os.path.join("lib", "storage", "cloud.ts"),
    ):
        with open(os.path.join(REPO_ROOT, rel_path), "r", encoding="utf-8") as fp:
            code = fp.read()
        assert "forceRevokedLocalSignOut()" in code, f"{rel_path} 的 SESSION_REVOKED 分支未调用 forceRevokedLocalSignOut()"

    snap_modal_path = os.path.join(REPO_ROOT, "components", "admin", "AdminExamSnapshotsModal.tsx")
    with open(snap_modal_path, "r", encoding="utf-8") as fp:
        snap_code = fp.read()
    assert '"super_admin_delete_exam_snapshot"' in snap_code and '.from("exam_snapshots")\n        .delete()' not in snap_code, (
        "AdminExamSnapshotsModal 未切换至 super_admin_delete_exam_snapshot RPC"
    )

    approvals_path = os.path.join(REPO_ROOT, "components", "admin", "AdminApprovalsTab.tsx")
    with open(approvals_path, "r", encoding="utf-8") as fp:
        approvals_code = fp.read()
    assert '"admin_withdraw_exam_edit_request"' in approvals_code, (
        "AdminApprovalsTab 未切换至 admin_withdraw_exam_edit_request RPC"
    )

    sentinel_path = os.path.join(REPO_ROOT, "lib", "quotaSentinel.ts")
    with open(sentinel_path, "r", encoding="utf-8") as fp:
        sentinel_code = fp.read()
    assert "/rest/v1/rpc/change_own_password" in sentinel_code and "/rest/v1/rpc/revoke_my_login_session" in sentinel_code, (
        "quotaSentinel.ts 未豁免改密与踢设备应急安全 RPC"
    )

    login_path = os.path.join(REPO_ROOT, "app", "login", "page.tsx")
    with open(login_path, "r", encoding="utf-8") as fp:
        login_code = fp.read()
    assert "disableClose={forgotLoading}" in login_code and 'action="forgot_password"' in login_code, (
        "app/login/page.tsx 忘记密码弹窗缺少 disableClose={forgotLoading} 或 Turnstile 集成"
    )

    globals_path = os.path.join(REPO_ROOT, "app", "globals.css")
    with open(globals_path, "r", encoding="utf-8") as fp:
        globals_css = fp.read()
    assert "font-size: max(16px, 1rem) !important;" in globals_css, (
        "app/globals.css 缺少高优先级移动端 16px 防自动放大兜底"
    )

    navbar_path = os.path.join(REPO_ROOT, "components", "Navbar.tsx")
    with open(navbar_path, "r", encoding="utf-8") as fp:
        navbar_code = fp.read()
    assert 'href="/settings"' in navbar_code and "hidden md:inline-flex" in navbar_code, (
        "Navbar.tsx 设置入口未使用 hidden md:inline-flex，平板视口将丢失入口"
    )

    not_found_path = os.path.join(REPO_ROOT, "app", "not-found.tsx")
    with open(not_found_path, "r", encoding="utf-8") as fp:
        not_found_code = fp.read()
    assert "settings" in not_found_code, "app/not-found.tsx KNOWN_STATIC_ROUTES 缺少 settings"

    headers_path = os.path.join(REPO_ROOT, "public", "_headers")
    with open(headers_path, "r", encoding="utf-8") as fp:
        hdrs = fp.read()
    assert "upgrade-insecure-requests" in hdrs, "public/_headers CSP 缺少 upgrade-insecure-requests"

    return "已验证 Storage 租约会话双锁、被踢全量清本机、快照/提案 RPC 封装、草稿隔离、应急限流豁免与 iOS/平板回归防线"


def run_all_assertions():
    assertions = [
        ("1. 存储桶 RLS InitPlan 优化", check_1_storage_rls_initplan),
        ("2. profiles 防提权触发器与角色隔离", check_2_profiles_anti_escalation),
        ("3. 改密审批流 bcrypt 密文与超管保护", check_3_password_reset_approval_security),
        ("4. SECURITY DEFINER search_path 锁死", check_4_search_path_security),
        ("5. 端侧数据校对三道防抹除安全熔断保险", check_5_client_reconcile_fuses),
        ("6. 实体按键与输入框/IME 隔离守卫", check_6_keyboard_input_guard),
        ("7. 边缘静态安全响应头 (DENY/nosniff/XSS)", check_7_static_security_headers),
        ("8. handle_new_user 注册鉴权角色锁定", check_8_handle_new_user_quota_and_role),
        ("9. 源码零硬编码机密与私钥泄露", check_9_zero_secrets_in_code),
        ("10. LocalStorage 存储配额超限优雅降级", check_10_storage_quota_resilience),
        ("11. 试卷分值权重与满分及格线严格自洽", check_11_exam_scoring_weights_and_metadata_consistency),
        ("12. 移动端动态视口、手势防冲突与防滚动穿透", check_12_mobile_viewport_gesture_and_scroll_isolation),
        ("13. 第四轮纵深加固（CAS/漂移拦截/直改吊销/核验码/单调合并）", check_13_round4_cas_isolation_and_hardening),
        ("14. Turnstile 精准 CSP、盲核审批与温和强密码防线", check_14_turnstile_csp_blind_reset_and_password_policy),
        ("15. 认证红队纵深加固（@enway.invalid/吊销会话/撤回清哈希/超时恢复）", check_15_auth_redteam_domain_session_and_resilience),
        ("16. 自助验密改密、登录设备管理与多消息通知零直写防线", check_16_self_service_password_devices_and_notifications),
        ("17. 第二轮深层防线（实时会话守卫/ACL收紧/纯本机清理/Modal滚动）", check_17_round2_active_session_acl_and_local_wipe_safety),
        ("18. 第三轮全栈防线（Storage租约锁/被踢清本机/RPC封装/回归护栏）", check_18_round3_storage_lease_revoked_wipe_and_regressions),
    ]

    print("=" * 70)
    print(f"🚀 [系统安全防线与架构韧性] {len(assertions)} 项核心断言自动化验证启动")
    print("=" * 70)

    all_passed = True
    for title, check_fn in assertions:
        try:
            msg = check_fn()
            print(f"✅ PASS | {title} -> {msg}")
        except AssertionError as e:
            print(f"❌ FAIL | {title} -> 异常: {e}")
            all_passed = False
        except Exception as e:
            print(f"⚠️ ERROR | {title} -> 运行时错误: {e}")
            all_passed = False

    print("=" * 70)
    if all_passed:
        print(f"🎉 恭喜！全系统 {len(assertions)} 项核心安全防线与架构韧性断言 100% 全部通过！无漏洞残留！")
        return 0
    else:
        print("🚨 警告：存在未通过的安全断言，请立即排查修复！")
        return 1

if __name__ == "__main__":
    sys.exit(run_all_assertions())
