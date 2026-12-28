"""Gate 1: Static Fail-Closed Integrity Checker (verify_integrity.py).

Supports:
  --ci-light   Validate manifest schema/counts/hashes, .gitignore, and index_code_tracks.html
               (for GitHub Actions where heavy HTMLs are not committed).
  (default)    Full local integrity check across ALL assets, backups, 148 Code SVGs,
               Python-blue/template leaks, raw HTML in code fields, safeRichHtml allowlist,
               GK v17.0 leaks/SVGs/WebP duplicates/links, and 32 standalone courses.
"""

from __future__ import annotations

import argparse
import ast
import base64
import hashlib
import json
import os
import re
import sys
import xml.etree.ElementTree as ET
from pathlib import Path
from typing import Any

ROOT = Path(r"C:\Learning_Tracks_Web_2026")
MANIFEST_PATH = ROOT / "manifest_assets.json"

PYTHON_BLUE_HEX = ("#2563eb", "#1d4ed8", "#3b82f6", "#4f46e5")
RAW_HTML_IN_CODE_RE = re.compile(r"<code\s+dir=\"ltr\"|</code>|<strong>|<br\s*/?>|&rlm;", re.IGNORECASE)
RLM_IN_TAG_RE = re.compile(r"</?[A-Za-z]*\u200f[A-Za-z]*")
SVG_CODE_TAG_RE = re.compile(r"<code\b", re.IGNORECASE)
DUP_ATTR_TAG_RE = re.compile(r"<(?:pattern|svg|rect|text)\s+([^>]+?)/?>", re.IGNORECASE | re.DOTALL)
ATTR_NAME_RE = re.compile(r"\b([A-Za-z_:][A-Za-z0-9_.:-]*)\s*=")
HTML_DOCTYPE_RE = re.compile(r"^\ufeff?\s*<!DOCTYPE\s+html>", re.IGNORECASE)
APP_DATA_JSON_RE = re.compile(r'<script[^>]*\bid=["\']appDataJson["\'][^>]*>(.*?)</script>', re.DOTALL | re.IGNORECASE)
SAFE_RICH_RE = re.compile(r"(?:function\s+safeRichHtml|window\.safeRichHtml\s*=\s*function)\b[\s\S]{0,600}")
WEBP_DATA_URI_RE = re.compile(r"data:image/webp;base64,([A-Za-z0-9+/=]+)")
ATTR_REL_LINK_RE = re.compile(r"""\b(?:href|src)\s*=\s*["']([^"'#?]+)(?:[?#][^"']*)?["']""", re.IGNORECASE)
EXT_CDN_RE = re.compile(r"""<(?:script|link)\b[^>]+(?:src|href)\s*=\s*["']https?://""", re.IGNORECASE)
INLINE_SVG_RE = re.compile(r"<svg\b[\s\S]*?</svg>", re.IGNORECASE)
SCRIPT_TAG_RE = re.compile(r"<script\b[^>]*>[\s\S]*?</script>", re.IGNORECASE)
PREV_STAGE_NON_NULL_RE = re.compile(r'"prev_stage"\s*:\s*\{')
NEXT_STAGE_NON_NULL_RE = re.compile(r'"next_stage"\s*:\s*\{')


def sha256_file(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as f:
        for chunk in iter(lambda: f.read(1024 * 1024), b""):
            h.update(chunk)
    return h.hexdigest().lower()


def check_ci_light(repo_root: Path) -> list[str]:
    failures: list[str] = []
    manifest_path = repo_root / "manifest_assets.json"
    if not manifest_path.is_file():
        return [f"Missing manifest_assets.json at {manifest_path}"]

    try:
        manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
    except Exception as exc:  # noqa: BLE001
        return [f"Invalid JSON in manifest_assets.json: {exc}"]

    expected_counts = {
        "code_tracks_v12_10": 10,
        "interview_studios": 2,
        "gk_v17_split_parts": 7,
        "gk_v17_extracted": 56,
        "gk_standalone_v16": 32,
        "gk_standalone_v17": 32,
        "index_pages": 1,
    }
    counts = manifest.get("counts", {})
    for key, exp in expected_counts.items():
        got = counts.get(key)
        if got != exp:
            failures.append(f"manifest counts[{key}] = {got}, expected {exp}")
        if key in manifest and len(manifest[key]) != exp:
            failures.append(f"manifest len({key}) = {len(manifest[key])}, expected {exp}")

    # Verify every sha256 is 64 lowercase hex chars
    def validate_entry(section: str, e: dict[str, Any]) -> None:
        sha = e.get("sha256", "")
        if not re.fullmatch(r"[0-9a-f]{64}", sha):
            failures.append(f"Invalid sha256 in {section}/{e.get('rel_path')}: {sha}")
        if not isinstance(e.get("size_bytes"), int) or e["size_bytes"] <= 0:
            failures.append(f"Invalid size_bytes in {section}/{e.get('rel_path')}")

    for key in expected_counts:
        for e in manifest.get(key, []):
            validate_entry(key, e)
    if "gk_v17_zip" in manifest:
        validate_entry("gk_v17_zip", manifest["gk_v17_zip"])

    # Verify .gitignore keeps heavy files out and includes index_code_tracks.html
    gi = repo_root / ".gitignore"
    if not gi.is_file():
        failures.append("Missing .gitignore")
    else:
        gi_text = gi.read_text(encoding="utf-8")
        for req in [".venv/", "_backups/", "*.zip", "!01_Code_Tracks_v12_10/index_code_tracks.html"]:
            if req not in gi_text:
                failures.append(f".gitignore missing required rule: {req}")

    # Verify index_code_tracks.html
    idx = repo_root / "01_Code_Tracks_v12_10" / "index_code_tracks.html"
    if not idx.is_file():
        failures.append("Missing 01_Code_Tracks_v12_10/index_code_tracks.html")
    else:
        html = idx.read_text(encoding="utf-8")
        if not HTML_DOCTYPE_RE.match(html):
            failures.append("index_code_tracks.html does not start with <!DOCTYPE html>")
        if EXT_CDN_RE.search(html):
            failures.append("index_code_tracks.html references an external CDN URL")
        if len(re.findall(r'class="lang-card"', html)) != 10:
            failures.append("index_code_tracks.html must contain exactly 10 lang-card links")
        if len(re.findall(r'class="studio-card"', html)) != 2:
            failures.append("index_code_tracks.html must contain exactly 2 studio-card links")
        actual_sha = sha256_file(idx)
        for e in manifest.get("index_pages", []):
            if e.get("rel_path") == "01_Code_Tracks_v12_10/index_code_tracks.html":
                if e.get("sha256") != actual_sha:
                    failures.append(
                        f"index_code_tracks.html sha256 mismatch vs manifest: got {actual_sha}, manifest {e.get('sha256')}"
                    )

    return failures


def verify_manifest_files(manifest: dict[str, Any]) -> list[str]:
    failures: list[str] = []
    sections = [
        "code_tracks_v12_10",
        "interview_studios",
        "gk_v17_split_parts",
        "gk_v17_extracted",
        "gk_standalone_v16",
        "gk_standalone_v17",
        "index_pages",
    ]
    entries: list[tuple[str, dict[str, Any]]] = []
    for sec in sections:
        for e in manifest.get(sec, []):
            entries.append((sec, e))
    if "gk_v17_zip" in manifest:
        entries.append(("gk_v17_zip", manifest["gk_v17_zip"]))

    for sec, e in entries:
        p = ROOT / e["rel_path"]
        if not p.is_file():
            failures.append(f"[MANIFEST] Missing {sec}: {e['rel_path']}")
            continue
        actual_size = p.stat().st_size
        if actual_size != e["size_bytes"]:
            failures.append(f"[MANIFEST] Size mismatch {e['rel_path']}: got {actual_size}, expected {e['size_bytes']}")
        actual_sha = sha256_file(p)
        if actual_sha != e["sha256"]:
            failures.append(f"[MANIFEST] SHA-256 mismatch {e['rel_path']}: got {actual_sha}, expected {e['sha256']}")

        if "clean_backup_rel_path" in e:
            bp = ROOT / e["clean_backup_rel_path"]
            if not bp.is_file():
                failures.append(f"[BACKUP] Missing clean backup: {e['clean_backup_rel_path']}")
            else:
                bsha = sha256_file(bp)
                if bsha != e["clean_backup_sha256"]:
                    failures.append(
                        f"[BACKUP] Immutable backup altered! {e['clean_backup_rel_path']}: got {bsha}, expected {e['clean_backup_sha256']}"
                    )
    return failures


def check_svg_xml(svg_text: str, label: str) -> list[str]:
    errs: list[str] = []
    if SVG_CODE_TAG_RE.search(svg_text):
        errs.append(f"[SVG] Illegal <code> tag inside {label}")
    # Check duplicate attributes on <pattern>/<svg>/<rect>/<text>
    for m in DUP_ATTR_TAG_RE.finditer(svg_text):
        attr_names = [a.lower() for a in ATTR_NAME_RE.findall(m.group(1))]
        if len(attr_names) != len(set(attr_names)):
            dups = sorted({a for a in attr_names if attr_names.count(a) > 1})
            errs.append(f"[SVG] Duplicate attributes {dups} in {label}")
    # Check raw newlines inside <text>...</text>
    for tm in re.finditer(r"<text\b[^>]*>(.*?)</text>", svg_text, re.DOTALL | re.IGNORECASE):
        if "\n" in tm.group(1):
            errs.append(f"[SVG] Raw newline inside <text> in {label}")
            break
    try:
        root_el = ET.fromstring(svg_text)
        if not root_el.tag.lower().endswith("svg"):
            errs.append(f"[SVG] Root tag is not <svg> in {label}: {root_el.tag}")
    except ET.ParseError as exc:
        errs.append(f"[SVG] XML ParseError in {label}: {exc}")
    return errs


def verify_code_tracks() -> tuple[list[str], dict[str, Any]]:
    failures: list[str] = []
    code_dir = ROOT / "01_Code_Tracks_v12_10"
    stats: dict[str, Any] = {"languages": 0, "total_svgs": 0, "bad_xml_svgs": 0, "python_ast_pass": 0}

    files = sorted(code_dir.glob("*_zero_to_100_mastery_v12_10.html"))
    if len(files) != 10:
        failures.append(f"[CODE] Expected 10 v12_10 HTML files, found {len(files)}")
        return failures, stats

    for path in files:
        lang = path.name.split("_zero_to_100_")[0]
        is_python = lang == "python"
        stats["languages"] += 1
        html = path.read_text(encoding="utf-8")

        if not HTML_DOCTYPE_RE.match(html):
            failures.append(f"[CODE:{lang}] Missing <!DOCTYPE html>")

        # EVERY safeRichHtml definition must allow span and bdi
        safe_matches = list(SAFE_RICH_RE.finditer(html))
        if not safe_matches:
            failures.append(f"[CODE:{lang}] safeRichHtml function not found")
        else:
            for si, m_safe in enumerate(safe_matches):
                snippet = m_safe.group(0)
                if "span" not in snippet or "bdi" not in snippet:
                    failures.append(f"[CODE:{lang}] safeRichHtml#{si+1} missing span and/or bdi allowlist")

        # \u200f inside HTML tag names
        if RLM_IN_TAG_RE.search(html):
            failures.append(f"[CODE:{lang}] Found \\u200f inside HTML tag name!")

        # Parse appDataJson
        m_data = APP_DATA_JSON_RE.search(html)
        if not m_data:
            failures.append(f"[CODE:{lang}] Missing <script id='appDataJson'>")
            continue
        raw_json = m_data.group(1).strip()
        try:
            data = json.loads(raw_json)
        except json.JSONDecodeError as exc:
            failures.append(f"[CODE:{lang}] Invalid JSON in appDataJson: {exc}")
            continue

        # Strip JSON payload when checking CSS/JS outside appDataJson
        html_no_data = html[: m_data.start(1)] + html[m_data.end(1) :]

        # Check 148 SVGs (9 languages in svgDiagrams, Go in chapters[].v12_svg)
        svg_items: list[tuple[str, Any]] = []
        svg_diagrams = data.get("svgDiagrams", {})
        if isinstance(svg_diagrams, dict):
            svg_items.extend(list(svg_diagrams.items()))
        elif isinstance(svg_diagrams, list):
            svg_items.extend([(str(i), v) for i, v in enumerate(svg_diagrams)])
        if not svg_items:
            for ch in data.get("chapters", []):
                v12_svg = ch.get("v12_svg")
                if v12_svg:
                    svg_items.append((f"ch{ch.get('id', '?')}_v12_svg", v12_svg))
        for svg_key, svg_val in svg_items:
            svg_str = svg_val if isinstance(svg_val, str) else (svg_val.get("svg", "") if isinstance(svg_val, dict) else "")
            if not svg_str:
                continue
            stats["total_svgs"] += 1
            errs = check_svg_xml(svg_str, f"{lang}:{svg_key}")
            if errs:
                stats["bad_xml_svgs"] += 1
                failures.extend(errs)
            if not is_python:
                low_svg = svg_str.lower()
                for hx in PYTHON_BLUE_HEX:
                    if hx in low_svg:
                        failures.append(f"[LEAK:{lang}] Python-blue {hx} in svgDiagrams[{svg_key}]")

        # Non-Python checks: Python blue hex & Python template leaks
        if not is_python:
            low_shell = html_no_data.lower()
            for hx in PYTHON_BLUE_HEX:
                if hx in low_shell:
                    failures.append(f"[LEAK:{lang}] Python-blue {hx} found in CSS/JS shell")
            # Check extra_guide_html inside chapters/subchapters
            for ch in data.get("chapters", []):
                eg = str(ch.get("extra_guide_html", "")).lower()
                for hx in PYTHON_BLUE_HEX:
                    if hx in eg:
                        failures.append(f"[LEAK:{lang}] Python-blue {hx} in ch {ch.get('id')} extra_guide_html")
            # Template leak keywords in visible UI / JS / directory titles
            for marker in ("PYTHON FUNCTION DIRECTORY",):
                if marker in html_no_data:
                    failures.append(f"[LEAK:{lang}] Python template marker '{marker}'")

        # Check raw HTML tags in code fields
        fd = data.get("functionDirectory", [])
        for idx, item in enumerate(fd):
            if not isinstance(item, dict):
                continue
            for field in ("syntax", "code", "example"):
                val = item.get(field)
                if isinstance(val, str) and RAW_HTML_IN_CODE_RE.search(val):
                    failures.append(f"[RAW_HTML:{lang}] functionDirectory[{idx}].{field} contains raw HTML tag")
            # Check Python functionDirectory[117] regex fix
            if is_python and idx == 117:
                joined = json.dumps(item, ensure_ascii=False)
                if "(?P<code dir=" in joined:
                    failures.append("[CODE:python] functionDirectory[117] still has corrupted (?P<code dir= regex")
                if "(?P<code>" not in joined:
                    failures.append("[CODE:python] functionDirectory[117] missing clean (?P<code> group")

        for ch in data.get("chapters", []):
            for ex_i, ex in enumerate(ch.get("examples", []) or []):
                code_str = ex.get("code") if isinstance(ex, dict) else ""
                if isinstance(code_str, str) and RAW_HTML_IN_CODE_RE.search(code_str):
                    failures.append(f"[RAW_HTML:{lang}] ch {ch.get('id')} examples[{ex_i}].code contains raw HTML tag")
            for sub in ch.get("subchapters", []) or []:
                sex = sub.get("exercise")
                if isinstance(sex, dict):
                    for field in ("starter", "solution"):
                        sval = sex.get(field)
                        if isinstance(sval, str) and RAW_HTML_IN_CODE_RE.search(sval):
                            failures.append(
                                f"[RAW_HTML:{lang}] ch {ch.get('id')} sub {sub.get('id')} exercise.{field} contains raw HTML tag"
                            )
            # C & Rust generic open questions regression guard
            if lang in ("c", "rust"):
                for sub in ch.get("subchapters", []) or []:
                    for q_i, q in enumerate(sub.get("open", []) or []):
                        qtxt = json.dumps(q, ensure_ascii=False)
                        if "שפות מנוהלות" in qtxt or "שפה אחרת שאתה מכיר" in qtxt:
                            failures.append(f"[PEDAGOGY:{lang}] Generic open[{q_i}] in ch {ch.get('id')} sub {sub.get('id')}")
            if lang == "go":
                for sub in ch.get("subchapters", []) or []:
                    for q_i, q in enumerate(sub.get("open", []) or []):
                        if isinstance(q, dict) and not (q.get("a") or "").strip():
                            failures.append(f"[CODE:go] Missing .a in open[{q_i}] ch {ch.get('id')} sub {sub.get('id')}")

        # Exercises checks
        exercises = data.get("exercises", [])
        for ex in exercises:
            eid = ex.get("id", "?")
            for field in ("starter", "solution"):
                val = ex.get(field)
                if isinstance(val, str) and RAW_HTML_IN_CODE_RE.search(val):
                    failures.append(f"[RAW_HTML:{lang}] exercise {eid}.{field} contains raw HTML tag")
            for ti, t in enumerate(ex.get("tests", []) or []):
                if isinstance(t, dict) and isinstance(t.get("must_contain"), list):
                    for mci, mc in enumerate(t["must_contain"]):
                        if isinstance(mc, str) and RAW_HTML_IN_CODE_RE.search(mc):
                            failures.append(
                                f"[RAW_HTML:{lang}] exercise {eid}.tests[{ti}].must_contain[{mci}] contains raw HTML tag"
                            )
            if is_python:
                sol = ex.get("solution", "")
                if isinstance(sol, str) and sol.strip():
                    try:
                        ast.parse(sol)
                        stats["python_ast_pass"] += 1
                    except SyntaxError as exc:
                        failures.append(f"[PY_AST] exercise {eid} syntax error: {exc}")

        # Literal [object Object] inside JSON strings (exempt JS pedagogical coercion prose)
        if lang != "javascript" and "[object Object]" in raw_json:
            failures.append(f"[DATA:{lang}] Literal '[object Object]' inside appDataJson")
        elif lang == "javascript":
            # For JS, only flag exact standalone "[object Object]" field values (not prose)
            if re.search(r':\s*"\[object Object\]"', raw_json):
                failures.append("[DATA:javascript] Exact standalone '[object Object]' value in appDataJson")

        # Dual array/object support check for fdSubcategories in Java/C#/Go/Rust
        if lang in ("java", "csharp", "go", "rust"):
            if "fdSubcategories" in html_no_data and "Array.isArray" not in html_no_data:
                failures.append(f"[REGR:{lang}] Missing Array.isArray guard for fdSubcategories")

        # Go explainGoLine check
        if lang == "go" and "explainGoLine" not in html_no_data:
            failures.append("[REGR:go] explainGoLine not defined in Go studio")

    if stats["total_svgs"] != 148:
        failures.append(f"[SVG] Expected 148 total Code Track SVGs, found {stats['total_svgs']}")
    return failures, stats


def verify_interview_studios() -> list[str]:
    failures: list[str] = []
    studios_dir = ROOT / "03_Interview_Studios"
    expected = [
        "leetcode_master_studio_v21_gold_hebrew.html",
        "swe_interviews_master_studio_v9.0_visual_pedagogy_gold_master.html",
    ]
    for fn in expected:
        p = studios_dir / fn
        if not p.is_file():
            failures.append(f"[STUDIO] Missing {fn}")
            continue
        html = p.read_text(encoding="utf-8")
        if not HTML_DOCTYPE_RE.match(html):
            failures.append(f"[STUDIO] {fn} missing <!DOCTYPE html>")
        # Per Doc 1 Part E Section 3: do NOT check #2563eb or version-in-title!
        if "swe_interviews" in fn and EXT_CDN_RE.search(html):
            failures.append(f"[STUDIO] {fn} references external CDN URL")
    return failures


def verify_gk_html_file(path: Path, label: str, check_v16_leaks: bool = True, check_links: bool = True) -> tuple[list[str], int]:
    failures: list[str] = []
    html = path.read_text(encoding="utf-8")
    if not HTML_DOCTYPE_RE.match(html):
        failures.append(f"[GK:{label}] Missing <!DOCTYPE html>")

    if check_v16_leaks:
        for pat in ("00_General_Catalog", "_course_v16.html", "(v16.0)"):
            if pat in html:
                failures.append(f"[GK_LEAK:{label}] Found forbidden reference '{pat}'")

    # Parse inline SVGs outside <script> tags, and decode JSON-escaped SVGs inside <script>
    svg_count = 0
    html_no_scripts = SCRIPT_TAG_RE.sub("", html)
    for m in INLINE_SVG_RE.finditer(html_no_scripts):
        svg_s = m.group(0)
        if "${" in svg_s:
            continue
        svg_count += 1
        errs = check_svg_xml(svg_s, f"GK:{label}:dom_svg#{svg_count}")
        failures.extend(errs[:2])

    # Extract embedded JSON strings containing SVGs from <script> tags (e.g., STUDIO_DATA)
    for sm in SCRIPT_TAG_RE.finditer(html):
        s_body = sm.group(0)
        for m in INLINE_SVG_RE.finditer(s_body):
            raw_svg = m.group(0)
            if "${" in raw_svg:
                continue
            # Skip unescaped JS concatenation fragments like '<svg ...>' + var
            if "' +" in raw_svg or "+ '" in raw_svg or '" +' in raw_svg or '+ "' in raw_svg:
                continue
            if '\\"' in raw_svg or "\\n" in raw_svg:
                try:
                    decoded = json.loads('"' + raw_svg.replace("\r", "\\r").replace("\n", "\\n") + '"')
                except Exception:  # noqa: BLE001
                    continue
            else:
                decoded = raw_svg
            svg_count += 1
            errs = check_svg_xml(decoded, f"GK:{label}:script_svg#{svg_count}")
            failures.extend(errs[:2])

    # Check embedded WebP SHA-256 duplicates inside a single course
    if "_course_v17.html" in path.name:
        seen_hashes: dict[str, int] = {}
        for m in WEBP_DATA_URI_RE.finditer(html):
            try:
                raw = base64.b64decode(m.group(1), validate=False)
                if len(raw) < 128:
                    continue
                dig = hashlib.sha256(raw).hexdigest()
                seen_hashes[dig] = seen_hashes.get(dig, 0) + 1
            except Exception:  # noqa: BLE001
                continue
        dups = [h for h, cnt in seen_hashes.items() if cnt > 1]
        if dups:
            failures.append(f"[GK_IMG:{label}] {len(dups)} duplicate embedded WebP image(s)")

    # Verify relative href/src links resolve locally
    if check_links:
        for m in ATTR_REL_LINK_RE.finditer(html):
            href = m.group(1).strip()
            if (
                not href
                or href.startswith(("http://", "https://", "data:", "mailto:", "javascript:", "${", "#"))
                or "{{" in href
                or "{" in href
            ):
                continue
            if href.startswith("/"):
                target = Path(os.path.normpath(str(ROOT / href.lstrip("/"))))
                exists = target.exists() or (target.suffix == "" and target.with_suffix(".html").exists())
            else:
                target = Path(os.path.normpath(str(path.parent / href)))
                exists = target.exists() or (target.suffix == "" and target.with_suffix(".html").exists())
            if not exists:
                failures.append(f"[GK_LINK:{label}] Broken relative link: {href}")

    return failures, svg_count


def verify_gk_v17_and_standalone() -> tuple[list[str], dict[str, Any]]:
    failures: list[str] = []
    stats: dict[str, Any] = {"gk_stages": 0, "gk_svgs": 0, "standalone_v17": 0, "standalone_v16": 0}

    gk_hits = list((ROOT / "02_GK_Tracks_v17_0").rglob("index_v7.html"))
    if len(gk_hits) != 1:
        failures.append(f"[GK] Expected 1 index_v7.html, found {len(gk_hits)}")
        return failures, stats
    gk_root = gk_hits[0].parent

    # Check root JS/JSON files for v16 leaks
    for js_name in ("v17_question_bank.js", "v17_search_index.js", "ARCHITECTURE_MANIFEST_v17.json"):
        jp = gk_root / js_name
        if not jp.is_file():
            failures.append(f"[GK] Missing root file: {js_name}")
            continue
        txt = jp.read_text(encoding="utf-8")
        if js_name == "ARCHITECTURE_MANIFEST_v17.json":
            # Exempt the single descriptive architecture label
            txt_chk = txt.replace('"architecture": "100% Track-First (Zero 00_General_Catalog)"', "")
        else:
            txt_chk = txt
        for pat in ("00_General_Catalog", "_course_v16.html", "(v16.0)"):
            if pat in txt_chk:
                failures.append(f"[GK_LEAK:{js_name}] Found forbidden reference '{pat}'")

    # Check root HTML files
    for h_name in ("index.html", "index_v7.html", "practice-hub.html", "error-ledger.html"):
        hp = gk_root / h_name
        if not hp.is_file():
            failures.append(f"[GK] Missing root HTML: {h_name}")
            continue
        errs, svgs = verify_gk_html_file(hp, h_name, check_v16_leaks=True, check_links=True)
        failures.extend(errs)
        stats["gk_svgs"] += svgs

    # Check 49 stage files
    stages = sorted((gk_root / "01_Tracks").rglob("*_course_v17.html"))
    stats["gk_stages"] = len(stages)
    if len(stages) != 49:
        failures.append(f"[GK] Expected 49 stage HTML files, found {len(stages)}")

    roadmap_ok = 0
    prev_anchor_ok = 0
    next_anchor_ok = 0
    for sp in stages:
        rel = str(sp.relative_to(gk_root)).replace("\\", "/")
        errs, svgs = verify_gk_html_file(sp, rel, check_v16_leaks=True, check_links=True)
        failures.extend(errs)
        stats["gk_svgs"] += svgs

        html = sp.read_text(encoding="utf-8")
        if "v17-roadmap" in html or "track-roadmap" in html or "מפת המסלול" in html:
            roadmap_ok += 1
        if PREV_STAGE_NON_NULL_RE.search(html):
            prev_anchor_ok += 1
        if NEXT_STAGE_NON_NULL_RE.search(html):
            next_anchor_ok += 1

    stats["roadmap_ok"] = roadmap_ok
    stats["prev_anchor_ok"] = prev_anchor_ok
    stats["next_anchor_ok"] = next_anchor_ok
    if roadmap_ok != 49:
        failures.append(f"[GK] Sidebar track roadmap found in {roadmap_ok}/49 stages")
    if prev_anchor_ok != 41 or next_anchor_ok != 41:
        failures.append(f"[GK] Expected 41/41 non-null prev_stage/next_stage, got prev={prev_anchor_ok}, next={next_anchor_ok}")

    # Check 32 standalone v17 courses
    s17_files = sorted((ROOT / "02b_GK_Standalone_32_Courses" / "v17_standalone").glob("*_course_v17.html"))
    stats["standalone_v17"] = len(s17_files)
    if len(s17_files) != 32:
        failures.append(f"[STANDALONE_V17] Expected 32 files, found {len(s17_files)}")
    for p in s17_files:
        errs, _ = verify_gk_html_file(p, f"v17_standalone/{p.name}", check_v16_leaks=True, check_links=True)
        failures.extend(errs)

    # Check 32 original v16.2 standalone courses (existence + DOCTYPE only, do not flag v16 strings)
    s16_files = sorted((ROOT / "02b_GK_Standalone_32_Courses").glob("*_course_v16.html"))
    stats["standalone_v16"] = len(s16_files)
    if len(s16_files) != 32:
        failures.append(f"[STANDALONE_V16] Expected 32 files, found {len(s16_files)}")
    for p in s16_files:
        html = p.read_text(encoding="utf-8")
        if not HTML_DOCTYPE_RE.match(html):
            failures.append(f"[STANDALONE_V16] {p.name} missing <!DOCTYPE html>")

    return failures, stats


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--ci-light", action="store_true", help="Light CI check without heavy HTML files")
    args = parser.parse_args()

    if args.ci_light:
        repo_root = Path(__file__).resolve().parent.parent
        failures = check_ci_light(repo_root)
        if failures:
            print(f"CI-LIGHT FAILED ({len(failures)} error(s)):", file=sys.stderr)
            for f in failures:
                print(f"  - {f}", file=sys.stderr)
            return 1
        print("CI-LIGHT INTEGRITY PASS: manifest_assets.json, .gitignore, and index_code_tracks.html verified.")
        return 0

    if not MANIFEST_PATH.is_file():
        print(f"FAIL-CLOSED: Missing {MANIFEST_PATH}", file=sys.stderr)
        return 1

    manifest = json.loads(MANIFEST_PATH.read_text(encoding="utf-8"))
    failures: list[str] = []

    print("[1/4] Verifying manifest_assets.json sizes, SHA-256, and immutable backups...")
    failures.extend(verify_manifest_files(manifest))

    print("[2/4] Verifying 10 Code Tracks v12.10 (SVGs, XML, leaks, safeRichHtml, Python AST)...")
    code_errs, code_stats = verify_code_tracks()
    failures.extend(code_errs)
    print(f"      Code stats: {code_stats}")

    print("[3/4] Verifying 2 Interview Studios (exclusions respected)...")
    failures.extend(verify_interview_studios())

    print("[4/4] Verifying GK v17.0 (56 files) + 32 v17_standalone + 32 v16.2...")
    gk_errs, gk_stats = verify_gk_v17_and_standalone()
    failures.extend(gk_errs)
    print(f"      GK stats: {gk_stats}")

    if failures:
        print(f"\nVERIFY_INTEGRITY FAILED ({len(failures)} issue(s)):", file=sys.stderr)
        for f in failures[:80]:
            print(f"  - {f}", file=sys.stderr)
        if len(failures) > 80:
            print(f"  ... and {len(failures) - 80} more.", file=sys.stderr)
        return 1

    print("\nVERIFY_INTEGRITY PASSED 100% (0 errors).")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
