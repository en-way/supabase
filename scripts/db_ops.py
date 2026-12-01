import os
import re
import sys
import glob
import json
import time
import urllib.request
import urllib.error

def load_env():
    env_vars = {}
    root_dir = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
    for fname in ('.env', '.env.local'):
        env_path = os.path.join(root_dir, fname)
        if os.path.exists(env_path):
            with open(env_path, 'r', encoding='utf-8') as f:
                for line in f:
                    line = line.strip()
                    if line and not line.startswith('#') and '=' in line:
                        k, v = line.split('=', 1)
                        v = v.strip().strip('"').strip("'")
                        env_vars[k.strip()] = v
    # Explicit process/CI environment variables always take precedence over local .env files
    for k, v in os.environ.items():
        if v:
            env_vars[k] = v
    return env_vars

ENV = load_env()
PROJECT_REF = ENV.get('SUPABASE_PROJECT_REF', '').strip()
if not PROJECT_REF:
    supa_url = ENV.get('SUPABASE_URL') or ENV.get('NEXT_PUBLIC_SUPABASE_URL') or ''
    m = re.match(r'^https://([a-z0-9-]+)\.supabase\.co', supa_url)
    if m:
        PROJECT_REF = m.group(1)
ACCESS_TOKEN = ENV.get('SUPABASE_ACCESS_TOKEN', '').strip()

PROJECT_REF_RE = re.compile(r'^[a-z0-9-]+$')

def run_sql(query: str, retry: bool = False):
    """Execute raw SQL against Supabase project using the Management API."""
    if not PROJECT_REF or not ACCESS_TOKEN:
        raise RuntimeError("Missing SUPABASE_PROJECT_REF or SUPABASE_ACCESS_TOKEN in .env / environment.")
    if not PROJECT_REF_RE.fullmatch(PROJECT_REF):
        raise ValueError(f"Invalid SUPABASE_PROJECT_REF format: {PROJECT_REF}")
    url = f"https://api.supabase.com/v1/projects/{PROJECT_REF}/database/query"
    max_attempts = 5 if retry else 1
    for attempt in range(max_attempts):
        try:
            req = urllib.request.Request(
                url,
                data=json.dumps({"query": query}).encode('utf-8'),
                headers={
                    "Authorization": f"Bearer {ACCESS_TOKEN}",
                    "Content-Type": "application/json"
                }
            )
            with urllib.request.urlopen(req, timeout=30) as resp:
                data = resp.read().decode('utf-8')
                return json.loads(data) if data else []
        except urllib.error.HTTPError as e:
            error_body = e.read().decode('utf-8')
            raise RuntimeError(f"HTTP {e.code}: {error_body}")
        except Exception:
            if attempt == max_attempts - 1:
                raise
            time.sleep(1.5)

def get_tables():
    """List all user tables in the public schema with their row count and columns."""
    sql = """
    SELECT 
        t.table_name,
        COALESCE(
            json_agg(
                json_build_object(
                    'column_name', c.column_name,
                    'data_type', c.data_type,
                    'is_nullable', c.is_nullable,
                    'column_default', c.column_default
                ) ORDER BY c.ordinal_position
            ) FILTER (WHERE c.column_name IS NOT NULL), '[]'
        ) as columns
    FROM information_schema.tables t
    LEFT JOIN information_schema.columns c 
        ON t.table_schema = c.table_schema AND t.table_name = c.table_name
    WHERE t.table_schema = 'public' AND t.table_type = 'BASE TABLE'
    GROUP BY t.table_name
    ORDER BY t.table_name;
    """
    return run_sql(sql, retry=True)

def get_policies():
    """List all Row Level Security (RLS) policies in public schema."""
    sql = """
    SELECT 
        schemaname,
        tablename,
        policyname,
        permissive,
        roles,
        cmd,
        qual,
        with_check
    FROM pg_policies
    WHERE schemaname = 'public'
    ORDER BY tablename, policyname;
    """
    return run_sql(sql, retry=True)

def apply_migrations():
    """Apply any pending SQL migration files from supabase/migrations/."""
    # Ensure migration table exists
    init_meta_sql = """
    CREATE SCHEMA IF NOT EXISTS supabase_migrations;
    CREATE TABLE IF NOT EXISTS supabase_migrations.schema_migrations (
        version character varying(255) PRIMARY KEY,
        statements text[],
        name text
    );
    """
    run_sql(init_meta_sql)

    # Get applied versions
    applied = set()
    res = run_sql("SELECT version FROM supabase_migrations.schema_migrations;")
    for r in res:
        applied.add(str(r.get('version')))

    # Find local migration files
    mig_dir = os.path.join(os.path.dirname(__file__), '..', 'supabase', 'migrations')
    if not os.path.exists(mig_dir):
        os.makedirs(mig_dir, exist_ok=True)
        print("Created supabase/migrations directory.")
        return

    files = sorted(glob.glob(os.path.join(mig_dir, "*.sql")))
    if not files:
        print("No migration files found in supabase/migrations/.")
        return

    real_mig_dir = os.path.realpath(mig_dir)
    mig_name_re = re.compile(r'^[0-9]{14}_[a-zA-Z0-9_]+\.sql$')
    for fpath in files:
        if os.path.islink(fpath):
            raise ValueError(f"Refusing to execute symlinked migration file: {fpath}")
        real_fpath = os.path.realpath(fpath)
        if not real_fpath.startswith(real_mig_dir + os.sep):
            raise ValueError(f"Migration path escapes migrations directory: {fpath}")
        fname = os.path.basename(fpath)
        if not mig_name_re.match(fname):
            raise ValueError(f"Invalid migration filename format: {fname}")
        version = fname.split('_')[0]
        if version in applied:
            print(f"Skipping already applied: {fname}")
            continue

        print(f"Applying migration: {fname} ...")
        with open(real_fpath, 'r', encoding='utf-8') as f:
            sql_content = f.read()

        # Execute migration + record version atomically in one transaction
        safe_version = version.replace("'", "''")
        safe_fname = fname.replace("'", "''")
        atomic_sql = f"""
        BEGIN;
        {sql_content}
        INSERT INTO supabase_migrations.schema_migrations (version, name)
        VALUES ('{safe_version}', '{safe_fname}')
        ON CONFLICT (version) DO NOTHING;
        COMMIT;
        """
        run_sql(atomic_sql, retry=False)
        print(f"Migration applied successfully: {fname}")

if __name__ == '__main__':
    cmd = sys.argv[1] if len(sys.argv) > 1 else 'status'
    if cmd == 'status':
        print(f"Connected to project: {PROJECT_REF}")
        tables = get_tables()
        print(f"Found {len(tables)} tables in 'public' schema.")
        for t in tables:
            print(f" - {t['table_name']} ({len(t.get('columns', []))} columns)")
    elif cmd == 'migrate':
        apply_migrations()
    elif cmd == 'policies':
        policies = get_policies()
        print(f"Found {len(policies)} RLS policies.")
        for p in policies:
            print(f" - [{p['tablename']}] {p['policyname']} ({p['cmd']})")
    else:
        print(f"Unknown command: {cmd}")
