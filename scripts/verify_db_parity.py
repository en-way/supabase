import sys
import glob
import json
import time
from pathlib import Path

SCRIPTS_DIR = Path(__file__).resolve().parent
REPO_ROOT = SCRIPTS_DIR.parent
sys.path.insert(0, str(SCRIPTS_DIR))
import db_ops

if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8")

print("=== Verifying Supabase DB vs Local JSON Golden Parity ===")

db_questions = db_ops.run_sql("select count(*) as c from questions")
db_passages = db_ops.run_sql("select count(*) as c from passages")
print(f"DB total questions: {db_questions[0]['c']}, passages: {db_passages[0]['c']}")

# Fetch questions in two category chunks to ensure stable HTTP payload transfer
db_q = []
for cat in ["ky1", "ky2"]:
    last_err = None
    for retry in range(5):
        try:
            chunk = db_ops.run_sql(
                f"""
                select e.year, e.category_id, q.sort_order, q.correct_answer, q.explanation, q.stem, q.options
                from questions q
                join exams e on q.exam_id = e.id
                where e.category_id = '{cat}'
                  and e.is_published = true
                  and e.approval_status in ('approved', 'pending_delete')
            """
            )
            db_q.extend(chunk)
            print(f"Loaded {len(chunk)} questions for {cat} from DB.")
            last_err = None
            break
        except Exception as e:
            last_err = e
            print(f"Retry fetching {cat} ({retry + 1}/5): {e}")
            time.sleep(2)
    if last_err is not None:
        print(f"ERROR: Failed fetching {cat} after 5 retries: {last_err}")
        sys.exit(1)

db_q_map = {(r["year"], r["category_id"], r["sort_order"]): r for r in db_q}

diff_count = 0
exam_files = sorted(glob.glob(str(REPO_ROOT / "public" / "data" / "exams" / "*.json")))
for fpath in exam_files:
    with open(fpath, "r", encoding="utf-8") as fp:
        data = json.load(fp)
    yr = data["exam"]["year"]
    cat = data["exam"]["category_id"]
    for q in data["questions"]:
        so = q["sort_order"]
        db_item = db_q_map.get((yr, cat, so))
        if not db_item:
            print(f"Missing in DB: {yr} {cat} Q{so}")
            diff_count += 1
            continue
        if (q.get("explanation") or "").strip() != (db_item.get("explanation") or "").strip():
            print(f"Expl diff: {yr} {cat} Q{so}")
            diff_count += 1
        if q.get("correct_answer") != db_item.get("correct_answer"):
            print(f"Ans diff: {yr} {cat} Q{so}")
            diff_count += 1
        if (q.get("stem") or "").strip() != (db_item.get("stem") or "").strip():
            print(f"Stem diff: {yr} {cat} Q{so}")
            diff_count += 1
        j_opts = json.dumps(q.get("options", []), sort_keys=True)
        d_opts = db_item.get("options")
        if isinstance(d_opts, str):
            try:
                d_opts = json.loads(d_opts)
            except (json.JSONDecodeError, TypeError):
                pass
        d_opts_str = json.dumps(d_opts if isinstance(d_opts, (list, dict)) else [], sort_keys=True)
        if j_opts != d_opts_str:
            print(f"Opts diff: {yr} {cat} Q{so}")
            diff_count += 1

print(f"Total DB vs JSON diffs: {diff_count}")
if diff_count > 0:
    sys.exit(1)
print("SUCCESS: 100% Full Golden Parity Achieved across ALL stems, options, answers, and explanations! 0 differences!")
