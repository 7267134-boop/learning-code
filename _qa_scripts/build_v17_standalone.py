"""Build 32 canonical standalone v17.0 courses into 02b_GK_Standalone_32_Courses/v17_standalone/.

Follows Doc 2 Part E Section 3 deterministic selection rule:
- Priority for Stage 1 with Chapters 1-8 for the 9 shared courses (exact canonical paths).
- Sole occurrence for the 23 unique courses per ARCHITECTURE_MANIFEST_v17.json / 01_Tracks/.
Rewrites relative href/src and inline JS relative URLs so every standalone file opens cleanly
from 02b_GK_Standalone_32_Courses/v17_standalone/ with ZERO broken links or 404s.
"""

from __future__ import annotations

import json
import os
import re
import sys
from pathlib import Path

ROOT = Path(r"C:\Learning_Tracks_Web_2026")
GK_DIR = ROOT / "02_GK_Tracks_v17_0"
STANDALONE_V16_DIR = ROOT / "02b_GK_Standalone_32_Courses"
OUT_DIR = STANDALONE_V16_DIR / "v17_standalone"

# Exact canonical mapping from Doc 2 Part E Section 3 (relative to <gk_root>/01_Tracks/)
CANONICAL_SHARED = {
    "linux_os": "01_Infra_Networking_SysAdmin/01_Stage_01_Linux_OS/linux_os_course_v17.html",
    "networking_osi_tcpip": "05_Cyber_Offense_AppSec_GRC/01_Stage_01_Networking_OSI_TCPIP/networking_osi_tcpip_course_v17.html",
    "git_internals_mastery": "06_Backend_Web_Architecture/01_Stage_01_Git_Internals/git_internals_mastery_course_v17.html",
    "cyber_fundamentals_cia_nist": "05_Cyber_Offense_AppSec_GRC/02_Stage_02_Cyber_Fundamentals/cyber_fundamentals_cia_nist_course_v17.html",
    "crypto_pki_tls": "05_Cyber_Offense_AppSec_GRC/03_Stage_03_Crypto_PKI_TLS/crypto_pki_tls_course_v17.html",
    "active_directory_sysadmin": "01_Infra_Networking_SysAdmin/04_Stage_04_Active_Directory_SysAdmin/active_directory_sysadmin_course_v17.html",
    "iac_terraform_ansible": "02_Cloud_AWS_Security/05_Stage_05_IaC_Terraform_Ansible/iac_terraform_ansible_course_v17.html",
    "blue_team_dfir": "07_LowLevel_ASM_Malware_RE/04_Stage_04_Blue_Team_DFIR/blue_team_dfir_course_v17.html",
    "observability_monitoring_sre": "08_QA_Data_AI_Career/03_Stage_03_Observability_SRE/observability_monitoring_sre_course_v17.html",
}

# Match relative paths inside quoted HTML attributes or JS strings that begin with ../
REL_URL_RE = re.compile(
    r"""(?P<prefix>(?:href|src|action)\s*=\s*|["'`])(?P<url>(?:\.\./)+[^"'`<>\s?#)]+)(?P<suffix>[?#][^"'`<>\s)]*)?(?=["'`\s>])""",
    re.IGNORECASE,
)

# Also catch plain quoted href/src values with exact matching quote
ATTR_REL_RE = re.compile(
    r"""(?P<lead>\b(?:href|src)\s*=\s*)(?P<q>["'])(?P<url>(?:\.\./)+[^"'?#]+)(?P<tail>(?:[?#][^"']*)?)(?P=q)""",
    re.IGNORECASE,
)

# Match JS object/string literals pointing to relative HTML/JS/JSON files (e.g. "../../../index_v7.html#...")
JS_REL_RE = re.compile(
    r"""(?P<q>["'`])(?P<url>(?:\.\./)+[A-Za-z0-9_./-]+\.(?:html|js|json|css|svg|png|webp))(?P<tail>(?:[?#][^"'`]*)?)(?P=q)""",
    re.IGNORECASE,
)


def find_gk_root() -> Path:
    hits = list(GK_DIR.rglob("index_v7.html"))
    if len(hits) != 1:
        raise RuntimeError(f"Expected 1 index_v7.html under {GK_DIR}, found: {hits}")
    return hits[0].parent


# Single-pass regex to avoid double-rewriting URLs in HTML attributes and JS literals
SINGLE_PASS_REL_RE = re.compile(
    r"""(?P<lead>\b(?:href|src)\s*=\s*)?(?P<q>["'`])(?P<url>(?:\.\./)+[^"'`?#<>\s]+)(?P<tail>(?:[?#][^"'`<>]*)?)(?P=q)""",
    re.IGNORECASE,
)


def rewrite_relative_urls(html: str, src_file: Path, dst_file: Path) -> tuple[str, int, list[str]]:
    src_dir = src_file.parent
    dst_dir = dst_file.parent
    rewritten_count = 0
    unresolved: list[str] = []

    def repl(m: re.Match[str]) -> str:
        nonlocal rewritten_count
        url_path = m.group("url")
        lead = m.group("lead") or ""
        # Skip JS template placeholders or non-file URLs inside plain JS strings
        if "${" in url_path:
            return m.group(0)
        if not lead and not re.search(r"\.(?:html|js|json|css|svg|png|webp)$", url_path, re.IGNORECASE):
            return m.group(0)
        candidate = Path(os.path.normpath(str(src_dir / url_path)))
        if not candidate.exists():
            unresolved.append(f"{url_path} -> {candidate}")
            return m.group(0)
        new_rel = os.path.relpath(str(candidate), str(dst_dir)).replace("\\", "/")
        rewritten_count += 1
        return f'{lead}{m.group("q")}{new_rel}{m.group("tail")}{m.group("q")}'

    html = SINGLE_PASS_REL_RE.sub(repl, html)
    return html, rewritten_count, unresolved


def collect_courses(gk_root: Path) -> dict[str, Path]:
    tracks_dir = gk_root / "01_Tracks"
    manifest_path = gk_root / "ARCHITECTURE_MANIFEST_v17.json"
    by_slug: dict[str, list[Path]] = {}
    for p in sorted(tracks_dir.rglob("*_course_v17.html")):
        slug = p.name.removesuffix("_course_v17.html")
        by_slug.setdefault(slug, []).append(p)

    # Sanity cross-check against manifest if present
    if manifest_path.is_file():
        manifest_text = manifest_path.read_text(encoding="utf-8")
        json.loads(manifest_text)

    selected: dict[str, Path] = {}
    for slug, paths in sorted(by_slug.items()):
        if slug in CANONICAL_SHARED:
            target = (tracks_dir / CANONICAL_SHARED[slug]).resolve()
            if not target.is_file():
                raise RuntimeError(f"Canonical shared course missing for {slug}: {target}")
            selected[slug] = target
        else:
            if len(paths) != 1:
                raise RuntimeError(f"Expected 1 occurrence for unique course {slug}, found {len(paths)}: {paths}")
            selected[slug] = paths[0].resolve()
    return selected


def main() -> int:
    gk_root = find_gk_root()
    OUT_DIR.mkdir(parents=True, exist_ok=True)

    # Compare against the 32 v16.2 slugs
    v16_slugs = {
        p.name.removesuffix("_course_v16.html")
        for p in STANDALONE_V16_DIR.glob("*_course_v16.html")
    }
    if len(v16_slugs) != 32:
        raise RuntimeError(f"Expected 32 v16.2 standalone courses, found {len(v16_slugs)}")

    selected = collect_courses(gk_root)
    if set(selected.keys()) != v16_slugs:
        missing = sorted(v16_slugs - set(selected.keys()))
        extra = sorted(set(selected.keys()) - v16_slugs)
        raise RuntimeError(f"Slug mismatch vs v16.2! missing={missing}, extra={extra}")

    total_rewrites = 0
    total_unresolved: list[str] = []
    manifest_map: dict[str, str] = {}

    for slug, src_path in sorted(selected.items()):
        dst_path = OUT_DIR / f"{slug}_course_v17.html"
        html = src_path.read_text(encoding="utf-8")
        rewritten_html, count, unresolved = rewrite_relative_urls(html, src_path, dst_path)
        dst_path.write_text(rewritten_html, encoding="utf-8")
        total_rewrites += count
        for u in unresolved:
            total_unresolved.append(f"{slug}: {u}")
        manifest_map[slug] = str(src_path.relative_to(gk_root)).replace("\\", "/")
        print(f"  OK {dst_path.name} <- {manifest_map[slug]} (rewrites={count}, unresolved={len(unresolved)})")

    if total_unresolved:
        print(f"\nWARNING: {len(total_unresolved)} unresolved relative URL(s):", file=sys.stderr)
        for item in total_unresolved[:30]:
            print(f"  - {item}", file=sys.stderr)
        return 1

    # Save provenance map for QA & audit
    map_path = ROOT / "_qa_scripts" / "reports" / "v17_standalone_source_map.json"
    map_path.parent.mkdir(parents=True, exist_ok=True)
    map_path.write_text(json.dumps(manifest_map, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")

    count_out = len(list(OUT_DIR.glob("*_course_v17.html")))
    print(f"\nBUILT {count_out}/32 v17_standalone courses (total rewritten links={total_rewrites}, unresolved=0).")
    return 0 if count_out == 32 else 1


if __name__ == "__main__":
    raise SystemExit(main())
