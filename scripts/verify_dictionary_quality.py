#!/usr/bin/env python3
"""
Automated Quality Gate for Enway v3 26-letter offline dictionary shards (public/dict/a-z.json).
Ensures zero regression on shard integrity, IPA phonetic coverage, untruncated definitions,
DOS/niche/person-name hygiene, and 41-exam coverage.
"""

from __future__ import annotations

import json
import re
import sys
from pathlib import Path
from typing import Dict, List, Optional, Tuple

ROOT = Path(__file__).resolve().parent.parent
DICT_DIR = ROOT / "public" / "dict"
EXAMS_DIR = ROOT / "public" / "data" / "exams"

DOS_RE = re.compile(r"DOS\s*(?:外部命令|内部命令|命令)|32MB硬盘分区", re.IGNORECASE)
DANGLING_POS_RE = re.compile(
    r"(?:^|\n|\s)(?:n|v|vt|vi|a|adj|adv|prep|conj|pron|art|num|int|interj|aux|pl|abbr)\.$",
    re.IGNORECASE,
)
BARE_EQUALS_RE = re.compile(
    r"^(?:(?:n|v|vt|vi|a|adj|adv)\.\s*)?(?:（[^）]+）\s*)?=\s*[a-zA-Z-]+\s*$",
    re.IGNORECASE,
)
BAD_PHONETIC_RE = re.compile(r"[\^$@*?#<>{}\\\"|~`=+]|[\u04d9\u0454]")


def load_all_shards() -> Tuple[Dict[str, object], int, Tuple[str, int]]:
    all_dict: Dict[str, object] = {}
    total_bytes = 0
    max_shard = ("", 0)
    for ch in "abcdefghijklmnopqrstuvwxyz":
        p = DICT_DIR / f"{ch}.json"
        if not p.exists():
            raise AssertionError(f"Missing dictionary shard: {p}")
        sz = p.stat().st_size
        total_bytes += sz
        if sz > max_shard[1]:
            max_shard = (p.name, sz)
        data = json.loads(p.read_text("utf-8"))
        if not isinstance(data, dict):
            raise AssertionError(f"Shard {p.name} is not a JSON object")
        all_dict.update(data)
    return all_dict, total_bytes, max_shard


def resolve_entry(all_dict: Dict[str, object], word: str) -> Optional[Dict[str, str]]:
    raw = all_dict.get(word)
    if raw is None:
        return None
    if isinstance(raw, str):
        return {"d": raw, "own_d": raw, "base_d": "", "p": "", "b": "", "m": ""}
    if not isinstance(raw, dict):
        return None
    d = str(raw.get("d") or "")
    p = str(raw.get("p") or "")
    b = str(raw.get("b") or "")
    m = str(raw.get("m") or "")
    base_d = ""
    base_p = ""
    if b and b in all_dict:
        braw = all_dict[b]
        if isinstance(braw, str):
            base_d = braw
        elif isinstance(braw, dict):
            base_d = str(braw.get("d") or "")
            base_p = str(braw.get("p") or "")
    return {
        "d": d or base_d,
        "own_d": d,
        "base_d": base_d,
        "p": p or base_p,
        "b": b,
        "m": m,
    }


def main() -> int:
    failures: List[str] = []
    all_dict, total_bytes, max_shard = load_all_shards()
    total_mb = total_bytes / (1024 * 1024)
    max_mb = max_shard[1] / (1024 * 1024)

    if len(all_dict) < 50_000:
        failures.append(f"Too few dictionary entries: {len(all_dict)} (< 50,000)")
    if total_mb > 12.5:
        failures.append(f"Total 26-shard size exceeds 12.5 MB budget: {total_mb:.2f} MB")
    if max_mb > 1.6:
        failures.append(f"Largest shard {max_shard[0]} exceeds 1.6 MB budget: {max_mb:.2f} MB")

    dos_hits: List[str] = []
    ellipsis_hits: List[str] = []
    dangling_pos_hits: List[str] = []
    bare_equals_hits: List[str] = []
    empty_orphan_hits: List[str] = []
    bad_phonetic_hits: List[str] = []
    broken_base_links: List[str] = []
    empty_after_1_hop: List[str] = []
    base_cycles: List[str] = []
    fake_comparatives: List[str] = []

    for w, raw in all_dict.items():
        if isinstance(raw, str):
            d, p, b, m = raw, "", "", ""
        elif isinstance(raw, dict):
            d = str(raw.get("d") or "")
            p = str(raw.get("p") or "")
            b = str(raw.get("b") or "")
            m = str(raw.get("m") or "")
        else:
            failures.append(f"Invalid entry type for {w}")
            continue

        if not d and not b:
            empty_orphan_hits.append(w)
        if b:
            if b not in all_dict:
                broken_base_links.append(f"{w}->{b}")
            else:
                braw = all_dict[b]
                bd = braw if isinstance(braw, str) else str(braw.get("d") or "")
                bb = "" if isinstance(braw, str) else str(braw.get("b") or "")
                if bb == w:
                    base_cycles.append(f"{w}<->{b}")
                if not d and not bd:
                    empty_after_1_hop.append(f"{w}->{b}")
                if m in ("比较级", "最高级") and bd and not re.search(r"(?:^|\n)(?:adj|adv)\.", bd):
                    fake_comparatives.append(f"{w}->{b}")
        if p and BAD_PHONETIC_RE.search(p):
            bad_phonetic_hits.append(f"{w}:{p}")
        if d:
            if DOS_RE.search(d):
                dos_hits.append(w)
            if d.endswith("…") or d.endswith("..."):
                ellipsis_hits.append(w)
            if DANGLING_POS_RE.search(d.strip()):
                dangling_pos_hits.append(w)
            if BARE_EQUALS_RE.match(d.strip()):
                bare_equals_hits.append(w)

    if dos_hits:
        failures.append(f"DOS command-line noise found in {len(dos_hits)} entries: {dos_hits[:8]}")
    if ellipsis_hits:
        failures.append(f"Ellipsis-truncated definitions found in {len(ellipsis_hits)} entries: {ellipsis_hits[:8]}")
    if dangling_pos_hits:
        failures.append(f"Dangling trailing POS markers in {len(dangling_pos_hits)} entries: {dangling_pos_hits[:8]}")
    if bare_equals_hits:
        failures.append(f"Bare =redirect stubs in {len(bare_equals_hits)} entries: {bare_equals_hits[:8]}")
    if empty_orphan_hits:
        failures.append(f"Empty orphan entries without baseWord: {len(empty_orphan_hits)}: {empty_orphan_hits[:8]}")
    if broken_base_links:
        failures.append(f"Broken baseWord links: {len(broken_base_links)}: {broken_base_links[:8]}")
    if empty_after_1_hop:
        failures.append(f"2-hop empty base chains (empty after 1 hop): {len(empty_after_1_hop)}: {empty_after_1_hop[:8]}")
    if base_cycles:
        failures.append(f"Circular baseWord links: {len(base_cycles)}: {base_cycles[:8]}")
    if fake_comparatives:
        failures.append(f"Fake comparative/superlative links (non-adj/adv base): {len(fake_comparatives)}: {fake_comparatives[:8]}")
    if bad_phonetic_hits:
        failures.append(f"Unnormalized/corrupt IPA phonetics: {len(bad_phonetic_hits)}: {bad_phonetic_hits[:8]}")

    # 41-exam real coverage & phonetic ratio gate
    token_re = re.compile(r"[A-Za-z]+(?:[-'\u2019][A-Za-z]+)*")
    exam_words = set()
    for ep in sorted(EXAMS_DIR.glob("*.json")):
        ex = json.loads(ep.read_text("utf-8"))
        texts = [pa.get("content", "") for pa in ex.get("passages", [])]
        for q in ex.get("questions", []):
            texts.append(q.get("stem", ""))
            opts = q.get("options") or {}
            if isinstance(opts, dict):
                texts.extend(str(v) for v in opts.values())
            elif isinstance(opts, list):
                for item in opts:
                    texts.append(str(item.get("text", "") if isinstance(item, dict) else item))
        for t in texts:
            for m in token_re.finditer(t):
                raw_tok = m.group(0).strip().lower().replace("\u2019", "'")
                if raw_tok.endswith("'s"):
                    raw_tok = raw_tok[:-2]
                elif raw_tok.endswith("'"):
                    raw_tok = raw_tok[:-1]
                if "'" in raw_tok:
                    continue
                clean = re.sub(r"^[^a-z]+|[^a-z]+$", "", raw_tok)
                if len(clean) >= 2 and re.match(r"^[a-z][a-z-]{1,34}$", clean):
                    exam_words.add(clean)

    resolved_count = 0
    phonetic_count = 0
    for w in exam_words:
        res = resolve_entry(all_dict, w)
        if res and res["d"]:
            resolved_count += 1
            if res["p"]:
                phonetic_count += 1
        elif "-" in w and any(resolve_entry(all_dict, part) for part in w.split("-") if len(part) >= 2):
            resolved_count += 1
            phonetic_count += 1

    cov_pct = resolved_count / max(1, len(exam_words)) * 100
    ph_pct = phonetic_count / max(1, resolved_count) * 100
    if cov_pct < 98.0:
        failures.append(f"41-exam direct/compound coverage below 98%: {cov_pct:.2f}%")
    if ph_pct < 90.0:
        failures.append(f"41-exam IPA phonetic coverage below 90%: {ph_pct:.2f}%")

    # Golden regression assertions
    golden_checks = [
        ("courses", lambda r: "课程" in r["d"] and "月经" not in r["d"] and r["b"] == "course"),
        ("funding", lambda r: "资金" in r["d"] and "债务转期" not in r["d"] and r["b"] == "fund"),
        ("higher", lambda r: "高的" in r["d"] and "上扬" not in r["d"] and r["b"] == "high"),
        ("parks", lambda r: "公园" in r["d"] and "帕克斯" not in r["d"] and r["b"] == "park"),
        ("weeks", lambda r: "星期" in r["d"] and "威克斯" not in r["d"] and r["b"] == "week"),
        ("brought", lambda r: "带来" in r["d"] and r["b"] == "bring" and bool(r["p"])),
        ("still", lambda r: "仍然" in r["d"] and bool(r["p"])),
        ("work", lambda r: "vt." in r["d"] and "工作" in r["d"]),
        ("find", lambda r: "发现" in r["d"] and "DOS" not in r["d"] and "标准输出" not in r["d"]),
        ("sharing", lambda r: "分享" in r["d"] and "硬盘" not in r["d"] and r["b"] == "share"),
        ("specialisation", lambda r: "专业化" in r["d"] and "=" not in r["d"]),
        ("e-commerce", lambda r: "电子商务" in r["d"]),
        ("found", lambda r: "建立" in r["own_d"] and "发现" in r["base_d"] and r["b"] == "find"),
        ("went", lambda r: "去" in r["d"] and r["b"] == "go"),
        ("bits", lambda r: "一点" in r["d"] and r["b"] == "bit"),
        ("bit", lambda r: "一点" in r["own_d"] and "咬" in r["base_d"] and r["b"] == "bite"),
        ("bores", lambda r: "厌烦" in r["d"] and r["b"] == "bore"),
        ("bore", lambda r: "厌烦" in r["own_d"] and r["b"] == "bear"),
        ("bent", lambda r: "弯曲" in r["own_d"] and r["b"] == "bend"),
        ("camper", lambda r: "露营" in r["d"] and r["m"] != "比较级"),
        ("banter", lambda r: bool(r["d"]) and r["m"] != "比较级"),
        ("lives", lambda r: "居住" in r["own_d"] and "生命" in r["base_d"] and r["b"] == "life"),
        ("leaves", lambda r: "叶子" in r["own_d"] and "离开" in r["base_d"] and r["b"] == "leave"),
        ("sales", lambda r: "销售额" in r["own_d"] and r["b"] == "sale"),
    ]
    for w, pred in golden_checks:
        r = resolve_entry(all_dict, w)
        if not r or not pred(r):
            failures.append(f"Golden dictionary check failed for '{w}': {r}")

    if failures:
        print("FAIL | Dictionary Quality Gate:")
        for item in failures:
            print(f"  - {item}")
        return 1

    print(
        f"✅ Dictionary v4 Quality Gate: {len(all_dict):,} entries ({total_mb:.2f} MB, max {max_shard[0]} "
        f"{max_shard[1]/1024:.1f} KB) | 41-exam coverage {cov_pct:.2f}% | IPA phonetics {ph_pct:.2f}% | "
        f"0 DOS/ellipsis/dangling-POS/bare-redirect/2-hop-empty/cycle/fake-comparative defects | "
        f"{len(golden_checks)}/{len(golden_checks)} golden checks passed"
    )
    return 0


if __name__ == "__main__":
    sys.exit(main())
