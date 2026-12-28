"""Idempotent surgical polish patches for Code Tracks v12.10 & GK Tracks v17.0.

Safety guarantees:
- Verifies immutable clean backups exist under _backups/ BEFORE touching any file.
- NEVER modifies files in _backups/.
- Serializes appDataJson with </script> -> <\\/script> escaping.
- Applies 6 exact verified fixes:
  1. Code Tracks (8 langs): Add `bdi` to every `safeRichHtml` allowlist (15 definitions).
  2. Python `svg_slice_ruler`: Isolate numeric ranges, "PYTHON", and bottom slice exprs in BiDi LTR `<tspan>`.
  3. Python `svg_operator_precedence`: Isolate operator expressions & fix RTL colon placement.
  4. JavaScript `svg_ch3_strings_ieee754`: Remove stray empty `<text>` & isolate `(0-based, Immutable)` and `"JS26"`.
  5. GK v17.0 `index_v7.html`: Enforce offline desktop `min-width: 245px` on `#course-search-input`.
  6. GK v17.0 (all 49 stages): Add click-on-backdrop close listener to `#v16TestOutOverlay`.
"""

from __future__ import annotations

import json
import re
import sys
from pathlib import Path

ROOT = Path(r"C:\Learning_Tracks_Web_2026")
CODE_DIR = ROOT / "01_Code_Tracks_v12_10"
GK_ROOT = ROOT / "02_GK_Tracks_v17_0" / "GK_Tracks_Architecture_v17_0_GoldMaster"
BACKUP_CODE = ROOT / "_backups" / "v12_10_clean"
BACKUP_GK = ROOT / "_backups" / "v17_0_clean" / "GK_Tracks_Architecture_v17_0_GoldMaster"
BACKUP_STUDIOS = ROOT / "_backups" / "interview_studios_clean"
STUDIOS_DIR = ROOT / "03_Interview_Studios"

APP_DATA_RE = re.compile(r'(<script[^>]*\bid=["\']appDataJson["\'][^>]*>)(.*?)(</script>)', re.S | re.I)


def verify_backups() -> None:
    if len(list(BACKUP_CODE.glob("*.html"))) != 10:
        raise RuntimeError(f"FAIL-CLOSED: Expected 10 clean Code Track backups in {BACKUP_CODE}")
    if len(list((BACKUP_GK / "01_Tracks").rglob("*_course_v17.html"))) != 49:
        raise RuntimeError(f"FAIL-CLOSED: Expected 49 clean GK v17.0 stage backups in {BACKUP_GK}")
    if not (BACKUP_STUDIOS / "leetcode_master_studio_v21_gold_hebrew.html").is_file():
        raise RuntimeError(f"FAIL-CLOSED: Missing clean LeetCode backup in {BACKUP_STUDIOS}")


def safe_serialize_json(data: dict) -> str:
    raw = json.dumps(data, ensure_ascii=False, separators=(",", ":"))
    return raw.replace("</script>", "<\\/script>").replace("</SCRIPT>", "<\\/SCRIPT>")


def patch_safe_rich_html() -> list[str]:
    changes: list[str] = []
    # 7 languages with exact allowlist regex missing bdi
    for lang in ("c", "cpp", "java", "javascript", "rust", "sql", "typescript"):
        p = CODE_DIR / f"{lang}_zero_to_100_mastery_v12_10.html"
        html = p.read_text(encoding="utf-8")
        old = "/<(code|strong|em|b|i|br|span)\\b|&rlm;/i"
        new = "/<(code|strong|em|b|i|br|span|bdi)\\b|&rlm;/i"
        cnt = html.count(old)
        if cnt > 0:
            html = html.replace(old, new)
            p.write_text(html, encoding="utf-8")
            changes.append(f"{lang}: safeRichHtml +bdi ({cnt} definitions)")
        elif new in html:
            changes.append(f"{lang}: safeRichHtml already has bdi")
        else:
            raise RuntimeError(f"Unexpected safeRichHtml pattern in {lang}")

    # Go uses window.safeRichHtml with token allowlist
    go_p = CODE_DIR / "go_zero_to_100_mastery_v12_10.html"
    go_html = go_p.read_text(encoding="utf-8")
    go_old = "code|strong|b|em|i|br|span|mark|sub|sup"
    go_new = "code|strong|b|em|i|br|span|bdi|mark|sub|sup"
    if go_old in go_html:
        cnt = go_html.count(go_old)
        go_html = go_html.replace(go_old, go_new)
        go_p.write_text(go_html, encoding="utf-8")
        changes.append(f"go: safeRichHtml +bdi ({cnt} definition)")
    elif go_new in go_html:
        changes.append("go: safeRichHtml already has bdi")
    else:
        raise RuntimeError("Unexpected safeRichHtml pattern in go")

    return changes


def patch_python_svgs() -> list[str]:
    changes: list[str] = []
    p = CODE_DIR / "python_zero_to_100_mastery_v12_10.html"
    html = p.read_text(encoding="utf-8")
    m = APP_DATA_RE.search(html)
    if not m:
        raise RuntimeError("Python appDataJson not found")
    data = json.loads(m.group(2))
    modified = False

    # 1. svg_slice_ruler
    sr_svg = data["svgDiagrams"]["svg_slice_ruler"]["svg"]
    old_sr_top = 'אינדקסים חיוביים (0..5) מול שליליים (-6..-1) על המחרוזת "PYTHON"'
    new_sr_top = (
        'אינדקסים חיוביים (<tspan direction="ltr" unicode-bidi="isolate">0..5</tspan>) '
        'מול שליליים (<tspan direction="ltr" unicode-bidi="isolate">-6..-1</tspan>) '
        'על המחרוזת <tspan font-family="Fira Code, monospace" direction="ltr" unicode-bidi="isolate">"PYTHON"</tspan>'
    )
    if old_sr_top in sr_svg:
        sr_svg = sr_svg.replace(old_sr_top, new_sr_top)
        modified = True
        changes.append("python: svg_slice_ruler title BiDi isolated (0..5, -6..-1, PYTHON)")

    old_sr_bot = '<text x="380" y="154" text-anchor="middle" font-size="12" font-weight="800" fill="#047857">דוגמה מודגשת בירוק: s[1:4] == "YTH"   |   s[::-1] == "NOHTYP"</text>'
    new_sr_bot = (
        '<text x="380" y="154" text-anchor="middle" font-size="12" font-weight="800" fill="#047857" direction="rtl">'
        'דוגמה מודגשת בירוק: '
        '<tspan font-family="Fira Code, monospace" direction="ltr" unicode-bidi="isolate">s[1:4] == "YTH"   |   s[::-1] == "NOHTYP"</tspan>'
        '</text>'
    )
    if old_sr_bot in sr_svg:
        sr_svg = sr_svg.replace(old_sr_bot, new_sr_bot)
        modified = True
        changes.append("python: svg_slice_ruler bottom slice exprs BiDi isolated")

    data["svgDiagrams"]["svg_slice_ruler"]["svg"] = sr_svg

    # 2. svg_operator_precedence
    op_svg = data["svgDiagrams"]["svg_operator_precedence"]["svg"]
    op_replacements = [
        (
            '<text x="380" y="36" text-anchor="middle" font-size="12" font-weight="800" fill="#1e3a8a">1. סוגריים () — עדיפות עליונה</text>',
            '<text x="380" y="36" text-anchor="middle" font-size="12" font-weight="800" fill="#1e3a8a" direction="rtl">1. סוגריים <tspan font-family="Fira Code, monospace" direction="ltr" unicode-bidi="isolate">()</tspan> — עדיפות עליונה</text>',
        ),
        (
            '<text x="380" y="74" text-anchor="middle" font-size="12" font-weight="800" fill="#5b21b6">2. חזקה ** (מימין לשמאל: 2**3**2 = 512)</text>',
            '<text x="380" y="74" text-anchor="middle" font-size="12" font-weight="800" fill="#5b21b6" direction="rtl">2. חזקה <tspan font-family="Fira Code, monospace" direction="ltr" unicode-bidi="isolate">**</tspan> (מימין לשמאל: <tspan font-family="Fira Code, monospace" direction="ltr" unicode-bidi="isolate">2**3**2 = 512</tspan>)</text>',
        ),
        (
            '<text x="380" y="112" text-anchor="middle" font-size="12" font-weight="800" fill="#065f46">3. כפל/חילוק: *  /  //  %   ← ואז חיבור/חיסור: +  -</text>',
            '<text x="380" y="112" text-anchor="middle" font-size="12" font-weight="800" fill="#065f46" direction="rtl">3. כפל/חילוק: <tspan font-family="Fira Code, monospace" direction="ltr" unicode-bidi="isolate">*  /  //  %</tspan>  ←  ואז חיבור/חיסור: <tspan font-family="Fira Code, monospace" direction="ltr" unicode-bidi="isolate">+  -</tspan></text>',
        ),
        (
            '<text x="380" y="150" text-anchor="middle" font-size="12" font-weight="800" fill="#92400e">4. השוואות משורשרות: 0 &lt; x &lt; 10, ==, !=, in, is</text>',
            '<text x="380" y="150" text-anchor="middle" font-size="12" font-weight="800" fill="#92400e" direction="rtl">4. השוואות משורשרות: <tspan font-family="Fira Code, monospace" direction="ltr" unicode-bidi="isolate">0 &lt; x &lt; 10, ==, !=, in, is</tspan></text>',
        ),
        (
            '<text x="380" y="183" text-anchor="middle" font-size="11.5" font-weight="800" fill="#991b1b">5. לוגיקה: not  ←  and (עוצר ב-False)  ←  or (עוצר ב-True)</text>',
            '<text x="380" y="183" text-anchor="middle" font-size="11.5" font-weight="800" fill="#991b1b" direction="rtl">5. לוגיקה: <tspan font-family="Fira Code, monospace" direction="ltr" unicode-bidi="isolate">not</tspan>  ←  <tspan font-family="Fira Code, monospace" direction="ltr" unicode-bidi="isolate">and</tspan> (עוצר ב-<tspan font-family="Fira Code, monospace" direction="ltr" unicode-bidi="isolate">False</tspan>)  ←  <tspan font-family="Fira Code, monospace" direction="ltr" unicode-bidi="isolate">or</tspan> (עוצר ב-<tspan font-family="Fira Code, monospace" direction="ltr" unicode-bidi="isolate">True</tspan>)</text>',
        ),
    ]
    for old_s, new_s in op_replacements:
        if old_s in op_svg:
            op_svg = op_svg.replace(old_s, new_s)
            modified = True
    if modified:
        data["svgDiagrams"]["svg_operator_precedence"]["svg"] = op_svg
        changes.append("python: svg_operator_precedence BiDi rows & colons polished")
        new_json = safe_serialize_json(data)
        new_html = html[: m.start(2)] + new_json + html[m.end(2) :]
        p.write_text(new_html, encoding="utf-8")
    else:
        changes.append("python: SVGs already polished")
    return changes


def patch_js_svg() -> list[str]:
    changes: list[str] = []
    p = CODE_DIR / "javascript_zero_to_100_mastery_v12_10.html"
    html = p.read_text(encoding="utf-8")
    m = APP_DATA_RE.search(html)
    if not m:
        raise RuntimeError("JavaScript appDataJson not found")
    data = json.loads(m.group(2))
    svg = data["svgDiagrams"]["svg_ch3_strings_ieee754"]["svg"]
    modified = False

    empty_txt = '<text x="410.0" y="80.4" text-anchor="middle" font-size="14" font-weight="800" fill="#1e293b"></text>'
    if empty_txt in svg:
        svg = svg.replace(empty_txt, "")
        modified = True
        changes.append("javascript: svg_ch3_strings_ieee754 removed stray empty <text>")

    old_hdr = '<text x="410" y="54" text-anchor="middle" font-size="14" font-weight="900" fill="#92400e">אינדקסים במחרוזת (0-based, Immutable): "JS26"</text>'
    new_hdr = (
        '<text x="410" y="54" text-anchor="middle" font-size="14" font-weight="900" fill="#92400e" direction="rtl">'
        'אינדקסים במחרוזת <tspan direction="ltr" unicode-bidi="isolate">(0-based, Immutable)</tspan>: '
        '<tspan font-family="Fira Code, monospace" direction="ltr" unicode-bidi="isolate">"JS26"</tspan>'
        '</text>'
    )
    if old_hdr in svg:
        svg = svg.replace(old_hdr, new_hdr)
        modified = True
        changes.append("javascript: svg_ch3_strings_ieee754 header BiDi isolated")

    if modified:
        data["svgDiagrams"]["svg_ch3_strings_ieee754"]["svg"] = svg
        new_json = safe_serialize_json(data)
        new_html = html[: m.start(2)] + new_json + html[m.end(2) :]
        p.write_text(new_html, encoding="utf-8")
    else:
        changes.append("javascript: svg_ch3_strings_ieee754 already polished")
    return changes


def patch_ts_ex_11_1() -> list[str]:
    changes: list[str] = []
    p = CODE_DIR / "typescript_zero_to_100_mastery_v12_10.html"
    html = p.read_text(encoding="utf-8")
    m = APP_DATA_RE.search(html)
    if not m:
        raise RuntimeError("TypeScript appDataJson not found")
    data = json.loads(m.group(2))
    modified = False
    for ex in data.get("exercises", []):
        if ex.get("id") == "ex_11_1":
            for t in ex.get("tests", []):
                c = t.get("code", "")
                if c == "console.assert(doubleAsync(5) instanceof Promise, 'חייב להחזיר Promise');":
                    t["code"] = "const _p1 = doubleAsync(5); if (_p1 && typeof _p1.catch === 'function') _p1.catch(() => {}); console.assert(_p1 instanceof Promise, 'חייב להחזיר Promise');"
                    modified = True
                elif c == "doubleAsync(12).then((v) => console.assert(v === 24, 'צריך 24'));":
                    t["code"] = "doubleAsync(12).then((v) => console.assert(v === 24, 'צריך 24')).catch(() => {});"
                    modified = True
    if modified:
        new_json = safe_serialize_json(data)
        p.write_text(html[: m.start(2)] + new_json + html[m.end(2) :], encoding="utf-8")
        changes.append("typescript: ex_11_1 async tests guarded with .catch() to prevent unhandled starter rejections")
    else:
        changes.append("typescript: ex_11_1 already guarded")
    return changes


def patch_gk_index_and_testout() -> list[str]:
    changes: list[str] = []

    # 5. GK index_v7.html offline #course-search-input min-width: 245px on desktop
    idx_p = GK_ROOT / "index_v7.html"
    idx_html = idx_p.read_text(encoding="utf-8")
    marker = 'id="v17-offline-search-width-patch"'
    if marker not in idx_html:
        patch_css = f'<style {marker}>@media (min-width: 640px) {{ #course-search-input {{ min-width: 245px !important; }} }}</style>\n</head>'
        if "</head>" not in idx_html:
            raise RuntimeError("index_v7.html missing </head>")
        idx_html = idx_html.replace("</head>", patch_css, 1)
        idx_p.write_text(idx_html, encoding="utf-8")
        changes.append("GK index_v7.html: enforced offline desktop min-width:245px on #course-search-input")
    else:
        changes.append("GK index_v7.html: search width patch already present")

    # 6. GK 49 stages: add click-on-backdrop close handler for #v16TestOutOverlay
    #    + boost Dark Mode contrast on .sb-track-crumb-links a (WCAG AAA #f8fafc on #1e293b)
    needle = '      ov.id = "v16TestOutOverlay";\n      document.body.appendChild(ov);\n    }'
    replacement = (
        '      ov.id = "v16TestOutOverlay";\n'
        '      ov.addEventListener("click", function(ev) { if (ev.target === ov) ov.classList.remove("open"); });\n'
        '      document.body.appendChild(ov);\n    }'
    )
    dm_marker = 'id="v17-dark-sb-contrast-patch"'
    dm_style = (
        f'<style {dm_marker}>'
        'html[data-v16-theme="dark"] .sb-track-crumb-links a { '
        'background: #1e293b !important; color: #f8fafc !important; border: 1px solid #475569 !important; '
        '}'
        'html[data-v16-theme="dark"] .sb-track-crumb-links a:hover { '
        'background: #334155 !important; color: #ffffff !important; '
        '}'
        '</style>\n</head>'
    )
    patched = 0
    dm_patched = 0
    for sp in sorted((GK_ROOT / "01_Tracks").rglob("*_course_v17.html")):
        sh = sp.read_text(encoding="utf-8")
        dirty = False
        if 'ov.addEventListener("click", function(ev) { if (ev.target === ov) ov.classList.remove("open"); });' not in sh:
            if needle not in sh:
                raise RuntimeError(f"Expected #v16TestOutOverlay needle not found in {sp}")
            sh = sh.replace(needle, replacement, 1)
            patched += 1
            dirty = True
        if dm_marker not in sh:
            if "</head>" not in sh:
                raise RuntimeError(f"Missing </head> in {sp}")
            sh = sh.replace("</head>", dm_style, 1)
            dm_patched += 1
            dirty = True
        if dirty:
            sp.write_text(sh, encoding="utf-8")
    changes.append(f"GK 49 stages: #v16TestOutOverlay backdrop close (patched={patched}), dark sidebar contrast AAA (patched={dm_patched})")
    return changes


RAW_CODE_TAG_RE = re.compile(r"<code\s+dir=[\"']ltr[\"']>(.*?)</code>", re.IGNORECASE | re.DOTALL)


def strip_raw_code_tags(val: str) -> str:
    s = RAW_CODE_TAG_RE.sub(r"\1", val)
    return s.replace("&rlm;", "").replace("\u200f", "")


def patch_cpp_and_rust_raw_code_tags() -> list[str]:
    changes: list[str] = []

    def clean_field(obj: dict, key: str) -> int:
        v = obj.get(key)
        if isinstance(v, str):
            nv = strip_raw_code_tags(v)
            if nv != v:
                obj[key] = nv
                return 1
        return 0

    def clean_list(lst: list) -> int:
        cnt = 0
        for i, v in enumerate(lst):
            if isinstance(v, str):
                nv = strip_raw_code_tags(v)
                if nv != v:
                    lst[i] = nv
                    cnt += 1
        return cnt

    # C++ cleanup
    cpp_p = CODE_DIR / "cpp_zero_to_100_mastery_v12_10.html"
    cpp_html = cpp_p.read_text(encoding="utf-8")
    m = APP_DATA_RE.search(cpp_html)
    if not m:
        raise RuntimeError("C++ appDataJson not found")
    cpp_data = json.loads(m.group(2))
    c_cnt = 0
    for ch in cpp_data.get("chapters", []):
        c_cnt += clean_field(ch, "level")
        if isinstance(ch.get("chapter_intro"), dict):
            c_cnt += clean_field(ch["chapter_intro"], "how_it_helps")
        if isinstance(ch.get("pros_cons"), dict):
            c_cnt += clean_field(ch["pros_cons"], "vs_other")
        for sub in ch.get("subchapters", []) or []:
            for ex in sub.get("examples", []) or []:
                if isinstance(ex, dict):
                    c_cnt += clean_field(ex, "title")
            sex = sub.get("exercise")
            if isinstance(sex, dict):
                c_cnt += clean_field(sex, "starter")
                c_cnt += clean_field(sex, "solution")
                c_cnt += clean_field(sex, "title")
                for t in sex.get("tests", []) or []:
                    if isinstance(t, dict):
                        c_cnt += clean_field(t, "title")
                        c_cnt += clean_field(t, "name")
                        if isinstance(t.get("must_contain"), list):
                            c_cnt += clean_list(t["must_contain"])
    for ex in cpp_data.get("exercises", []) or []:
        if isinstance(ex, dict):
            c_cnt += clean_field(ex, "starter")
            c_cnt += clean_field(ex, "solution")
            c_cnt += clean_field(ex, "title")
            for t in ex.get("tests", []) or []:
                if isinstance(t, dict):
                    c_cnt += clean_field(t, "title")
                    c_cnt += clean_field(t, "name")
                    if isinstance(t.get("must_contain"), list):
                        c_cnt += clean_list(t["must_contain"])
    for fp in cpp_data.get("fullPrograms", []) or []:
        if isinstance(fp, dict):
            c_cnt += clean_field(fp, "subtitle")
            if isinstance(fp.get("concepts"), list):
                c_cnt += clean_list(fp["concepts"])
    for sm in (cpp_data.get("simMeta") or {}).values():
        if isinstance(sm, dict):
            c_cnt += clean_field(sm, "title")
            c_cnt += clean_field(sm, "desc")
    for sv in (cpp_data.get("svgDiagrams") or {}).values():
        if isinstance(sv, dict):
            c_cnt += clean_field(sv, "title")
            c_cnt += clean_field(sv, "caption")

    if c_cnt > 0:
        new_json = safe_serialize_json(cpp_data)
        cpp_p.write_text(cpp_html[: m.start(2)] + new_json + cpp_html[m.end(2) :], encoding="utf-8")
        changes.append(f"cpp: stripped raw <code dir='ltr'>/&rlm; from {c_cnt} plain-text/code/must_contain fields")
    else:
        changes.append("cpp: plain-text/code/must_contain fields already clean")

    # Rust cleanup
    rs_p = CODE_DIR / "rust_zero_to_100_mastery_v12_10.html"
    rs_html = rs_p.read_text(encoding="utf-8")
    mr = APP_DATA_RE.search(rs_html)
    if not mr:
        raise RuntimeError("Rust appDataJson not found")
    rs_data = json.loads(mr.group(2))
    r_cnt = 0
    for ch in rs_data.get("chapters", []):
        for sub in ch.get("subchapters", []) or []:
            for ex in sub.get("examples", []) or []:
                if isinstance(ex, dict):
                    r_cnt += clean_field(ex, "title")
            sex = sub.get("exercise")
            if isinstance(sex, dict):
                for t in sex.get("tests", []) or []:
                    if isinstance(t, dict) and isinstance(t.get("must_contain"), list):
                        r_cnt += clean_list(t["must_contain"])
    for ex in rs_data.get("exercises", []) or []:
        if isinstance(ex, dict):
            for t in ex.get("tests", []) or []:
                if isinstance(t, dict) and isinstance(t.get("must_contain"), list):
                    r_cnt += clean_list(t["must_contain"])

    if r_cnt > 0:
        new_json = safe_serialize_json(rs_data)
        rs_p.write_text(rs_html[: mr.start(2)] + new_json + rs_html[mr.end(2) :], encoding="utf-8")
        changes.append(f"rust: stripped raw <code dir='ltr'>/&rlm; from {r_cnt} plain-text/must_contain fields")
    else:
        changes.append("rust: plain-text/must_contain fields already clean")

    return changes


GOOGLE_FONTS_MARKER = 'id="v17-google-fonts-patch"'
GOOGLE_FONTS_BLOCK = (
    '<link rel="preconnect" href="https://fonts.googleapis.com">\n'
    '<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>\n'
    f'<link {GOOGLE_FONTS_MARKER} rel="stylesheet" '
    'href="https://fonts.googleapis.com/css2?family=Assistant:wght@400;600;700;800'
    '&family=Atkinson+Hyperlegible:wght@400;700'
    '&family=Heebo:wght@300;400;500;600;700;800;900'
    '&family=JetBrains+Mono:wght@400;500;600;700'
    '&family=Rubik:wght@400;500;600;700;800&display=swap">\n'
)

TAILWIND_CDN_MARKER = 'id="v17-tailwind-cdn-patch"'
TAILWIND_CDN_TAG = f'<script {TAILWIND_CDN_MARKER} src="https://cdn.tailwindcss.com"></script>\n'

FA_CDN_MARKER = 'id="v17-fa-cdn-patch"'
FA_CDN_TAG = (
    f'<link {FA_CDN_MARKER} rel="stylesheet" '
    'href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.5.2/css/all.min.css" '
    'crossorigin="anonymous" referrerpolicy="no-referrer">\n'
)

INDEX_OFFLINE_FALLBACK_MARKER = 'id="v17-index-icon-fallback-patch-v2"'
INDEX_OFFLINE_FALLBACK_STYLE = (
    f'<style {INDEX_OFFLINE_FALLBACK_MARKER}>\n'
    '/* Offline icon fallbacks ONLY setting content (never font-family, so FontAwesome 6 Brands/Solid wins cleanly online) */\n'
    '.fa-whatsapp::before { content: "💬"; }\n'
    '.fa-linkedin-in::before { content: "in"; }\n'
    '.fa-hand-pointer::before { content: "👆"; }\n'
    '.fa-square-root-variable::before { content: "√x"; }\n'
    '.fa-infinity::before { content: "∞"; }\n'
    '.fa-shapes::before { content: "▲"; }\n'
    '/* Dark Mode alignment for Tailwind translucent surfaces in index_v7.html */\n'
    'html[data-v16-theme="dark"] header,\n'
    'html[data-v16-theme="dark"] .bg-white\\/85,\n'
    'html[data-v16-theme="dark"] .bg-white\\/80,\n'
    'html[data-v16-theme="dark"] .bg-white\\/75,\n'
    'html[data-v16-theme="dark"] .bg-white\\/70,\n'
    'html[data-v16-theme="dark"] .bg-white\\/60 {\n'
    '  background-color: rgba(22, 27, 34, 0.94) !important;\n'
    '  border-color: #30363d !important;\n'
    '  color: #e6edf3 !important;\n'
    '}\n'
    'html[data-v16-theme="dark"] .course-card,\n'
    'html[data-v16-theme="dark"] .course-card > div {\n'
    '  background-image: none !important;\n'
    '  background-color: #161b22 !important;\n'
    '  border-color: #30363d !important;\n'
    '  color: #e6edf3 !important;\n'
    '}\n'
    'html[data-v16-theme="dark"] .filter-pill:not(.active) {\n'
    '  background: #161b22 !important;\n'
    '  color: #e2e8f0 !important;\n'
    '  border-color: #30363d !important;\n'
    '}\n'
    'html[data-v16-theme="dark"] #course-search-input {\n'
    '  background-color: #0d1117 !important;\n'
    '  color: #f1f5f9 !important;\n'
    '  border-color: #30363d !important;\n'
    '}\n'
    'html[data-v16-theme="dark"] .side-rail {\n'
    '  background: #161b22 !important;\n'
    '  border-color: #30363d !important;\n'
    '  color: #e2e8f0 !important;\n'
    '}\n'
    '</style>\n'
)


def inject_google_fonts(html: str) -> tuple[str, bool]:
    if GOOGLE_FONTS_MARKER in html:
        return html, False
    vp_re = re.compile(r'(<meta\s+name=["\']viewport["\'][^>]*>\s*)', re.I)
    m = vp_re.search(html)
    if m:
        return html[: m.end(1)] + GOOGLE_FONTS_BLOCK + html[m.end(1) :], True
    if "</head>" not in html:
        raise RuntimeError("Missing </head> for Google Fonts injection")
    return html.replace("</head>", GOOGLE_FONTS_BLOCK + "</head>", 1), True


def patch_gk_typography_and_index_design() -> list[str]:
    changes: list[str] = []

    # 1. index_v7.html: Google Fonts + Tailwind CDN + FontAwesome 6 + restore radial-gradient canvas & Heebo priority
    idx_p = GK_ROOT / "index_v7.html"
    idx_html = idx_p.read_text(encoding="utf-8")
    idx_mods: list[str] = []

    idx_html, added_gf = inject_google_fonts(idx_html)
    if added_gf:
        idx_mods.append("Google Fonts")

    # Inject Tailwind CDN right before the existing tailwind.config script
    if TAILWIND_CDN_MARKER not in idx_html:
        tw_anchor = "<script>\n        if (typeof tailwind !== 'undefined') tailwind.config"
        if tw_anchor not in idx_html:
            tw_anchor_crlf = tw_anchor.replace("\n", "\r\n")
            if tw_anchor_crlf in idx_html:
                idx_html = idx_html.replace(tw_anchor_crlf, TAILWIND_CDN_TAG + "    " + tw_anchor_crlf, 1)
                idx_mods.append("Tailwind CDN")
            else:
                raise RuntimeError("Could not find tailwind.config anchor in index_v7.html")
        else:
            idx_html = idx_html.replace(tw_anchor, TAILWIND_CDN_TAG + "    " + tw_anchor, 1)
            idx_mods.append("Tailwind CDN")

    # Restore Heebo font priority & dotted sky-gradient body background inside #v162OfflineCss
    old_html_font = 'html { font-family: system-ui, -apple-system, "Segoe UI", "Heebo", "Assistant", Arial, sans-serif; line-height: 1.5; }'
    new_html_font = 'html { font-family: "Heebo", "Rubik", "Assistant", system-ui, -apple-system, "Segoe UI", Arial, sans-serif; line-height: 1.5; }'
    if old_html_font in idx_html:
        idx_html = idx_html.replace(old_html_font, new_html_font, 1)
        idx_mods.append("Heebo priority")

    old_body_bg = 'body { margin: 0; background: #f8fafc; color: #0f172a; }'
    new_body_bg = 'body { margin: 0; color: #0f172a; }'
    if old_body_bg in idx_html:
        idx_html = idx_html.replace(old_body_bg, new_body_bg, 1)
        idx_mods.append("gradient canvas restored")

    # Add/upgrade offline icon fallbacks + Dark Mode Tailwind alignment BEFORE FontAwesome 6 CSS
    old_fb_re = re.compile(r'<style id="v17-index-icon-fallback-patch">.*?</style>\s*', re.S)
    if old_fb_re.search(idx_html):
        idx_html = old_fb_re.sub(INDEX_OFFLINE_FALLBACK_STYLE, idx_html, count=1)
        idx_mods.append("upgraded icon fallback & dark mode alignment v2")
    elif INDEX_OFFLINE_FALLBACK_MARKER not in idx_html:
        if FA_CDN_MARKER in idx_html:
            idx_html = idx_html.replace(FA_CDN_TAG, INDEX_OFFLINE_FALLBACK_STYLE + FA_CDN_TAG, 1)
        else:
            idx_html = idx_html.replace("</head>", INDEX_OFFLINE_FALLBACK_STYLE + "</head>", 1)
        idx_mods.append("offline icon fallbacks & dark mode alignment v2")

    if FA_CDN_MARKER not in idx_html:
        idx_html = idx_html.replace("</head>", FA_CDN_TAG + "</head>", 1)
        idx_mods.append("FontAwesome 6 CSS")

    if idx_mods:
        idx_p.write_text(idx_html, encoding="utf-8")
        changes.append(f"GK index_v7.html: upgraded ({', '.join(idx_mods)})")
    else:
        changes.append("GK index_v7.html: typography, Tailwind & FontAwesome already applied")

    # 2. practice-hub.html & error-ledger.html: Google Fonts + Heebo/Rubik font-family
    for home_name in ("practice-hub.html", "error-ledger.html"):
        hp = GK_ROOT / home_name
        hh = hp.read_text(encoding="utf-8")
        h_dirty = False
        hh, added = inject_google_fonts(hh)
        if added:
            h_dirty = True
        old_bf = 'font-family: system-ui, -apple-system, "Segoe UI", Roboto, sans-serif;'
        new_bf = 'font-family: "Heebo", "Rubik", "Assistant", system-ui, -apple-system, "Segoe UI", Roboto, sans-serif;'
        if old_bf in hh:
            hh = hh.replace(old_bf, new_bf, 1)
            h_dirty = True
        if h_dirty:
            hp.write_text(hh, encoding="utf-8")
            changes.append(f"GK {home_name}: Google Fonts + Heebo/Rubik typography applied")
        else:
            changes.append(f"GK {home_name}: typography already applied")

    # 3. All 49 GK v17.0 stage files: inject Google Fonts (CSS already targets Heebo, Rubik, Atkinson Hyperlegible, JetBrains Mono)
    gf_patched = 0
    for sp in sorted((GK_ROOT / "01_Tracks").rglob("*_course_v17.html")):
        sh = sp.read_text(encoding="utf-8")
        sh, added = inject_google_fonts(sh)
        if added:
            sp.write_text(sh, encoding="utf-8")
            gf_patched += 1
    changes.append(f"GK 49 stages: Google Fonts (Heebo, Rubik, Assistant, Atkinson Hyperlegible, JetBrains Mono) injected (patched={gf_patched})")

    return changes


EDITOR_CARET_MARKER = 'id="v12-editor-caret-alignment-patch-v2"'
EDITOR_CARET_CSS = (
    f'<style {EDITOR_CARET_MARKER}>\n'
    '/* 100% pixel-exact 1:1 caret, selection, height & wrap alignment between transparent <textarea> and .code-hl-backdrop */\n'
    '.code-hl-wrap > textarea.runner-editor,\n'
    '.code-hl-wrap > .code-hl-backdrop {\n'
    '  direction: ltr !important;\n'
    '  text-align: left !important;\n'
    '  font-family: \'Fira Code\', ui-monospace, SFMono-Regular, Menlo, Consolas, monospace !important;\n'
    '  font-size: 0.87rem !important;\n'
    '  line-height: 1.68 !important;\n'
    '  letter-spacing: 0 !important;\n'
    '  word-spacing: 0 !important;\n'
    '  tab-size: 4 !important;\n'
    '  white-space: pre-wrap !important;\n'
    '  word-break: break-word !important;\n'
    '  overflow-wrap: break-word !important;\n'
    '  font-weight: 400 !important;\n'
    '  font-style: normal !important;\n'
    '  font-variant-ligatures: none !important;\n'
    '  font-feature-settings: "liga" 0, "calt" 0 !important;\n'
    '  padding: 1rem 1.2rem !important;\n'
    '  border: 0 !important;\n'
    '  margin: 0 !important;\n'
    '  box-sizing: border-box !important;\n'
    '}\n'
    '/* Lock <textarea> height 1:1 to .code-hl-backdrop so .code-hl-wrap NEVER scrolls top lines out of view */\n'
    '.code-hl-wrap:has(#ideCodeInput) > .code-hl-backdrop,\n'
    '.code-hl-wrap:has(#progEditor) > .code-hl-backdrop {\n'
    '  min-height: 280px !important;\n'
    '}\n'
    '.code-hl-wrap > textarea.runner-editor {\n'
    '  top: 0 !important;\n'
    '  bottom: 0 !important;\n'
    '  min-height: 0 !important;\n'
    '  height: 100% !important;\n'
    '}\n'
    '.code-hl-wrap.v12-has-live-gutter > textarea.runner-editor {\n'
    '  left: 3.1rem !important;\n'
    '  width: calc(100% - 3.1rem) !important;\n'
    '  padding: 1rem 1.2rem !important;\n'
    '}\n'
    '.code-hl-wrap.has-line-gutter:not(.v12-has-live-gutter) > textarea.runner-editor {\n'
    '  left: 2.55rem !important;\n'
    '  width: calc(100% - 2.55rem) !important;\n'
    '  padding: 1rem 1.2rem !important;\n'
    '}\n'
    '/* Neutralize bolding & BiDi-isolate differences inside live editable backdrop so caret NEVER drifts */\n'
    '.code-hl-backdrop span,\n'
    '.code-hl-backdrop bdi {\n'
    '  font-weight: 400 !important;\n'
    '  font-style: normal !important;\n'
    '  letter-spacing: 0 !important;\n'
    '  unicode-bidi: normal !important;\n'
    '}\n'
    '/* Align line-number gutter buttons 1:1 with editor rows (0.87rem * 1.68 = 1.4616rem) */\n'
    '.code-hl-wrap.v12-has-live-gutter > .v12-live-gutter {\n'
    '  padding-top: 1rem !important;\n'
    '  padding-bottom: 1rem !important;\n'
    '}\n'
    '.code-hl-wrap.v12-has-live-gutter > .v12-live-gutter .v12-gutter-btn {\n'
    '  height: 1.4616rem !important;\n'
    '  line-height: 1.4616rem !important;\n'
    '}\n'
    '</style>\n'
)

CODAPI_SANDBOX_MAP = {
    "c": "gcc",
    "cpp": "cpp",
    "java": "java",
    "csharp": "dotnet",
    "go": "go",
    "rust": "rust",
}


def patch_code_editors_caret_and_codapi() -> list[str]:
    changes: list[str] = []
    caret_patched = 0
    sync_patched = 0
    codapi_patched = 0

    all_langs = ["python", "javascript", "typescript", "sql", "c", "cpp", "java", "csharp", "go", "rust"]
    piston_re = re.compile(
        r"try\s*\{\s*const resp = await fetch\('https://emkc\.org/api/v2/piston/execute'.*?\}\s*catch\s*\(_\)\s*\{\}",
        re.S,
    )

    for lang in all_langs:
        p = CODE_DIR / f"{lang}_zero_to_100_mastery_v12_10.html"
        html = p.read_text(encoding="utf-8")
        dirty = False

        # 1. Inject/upgrade 1:1 caret alignment CSS into all 10 languages
        old_caret_re = re.compile(r'<style id="v12-editor-caret-alignment-patch">.*?</style>\s*', re.S)
        if old_caret_re.search(html):
            html = old_caret_re.sub(EDITOR_CARET_CSS, html, count=1)
            caret_patched += 1
            dirty = True
        elif EDITOR_CARET_MARKER not in html:
            if "</head>" not in html:
                raise RuntimeError(f"Missing </head> in {p.name}")
            html = html.replace("</head>", EDITOR_CARET_CSS + "</head>", 1)
            caret_patched += 1
            dirty = True

        # 2. Enforce dir="ltr" + scroll sync in syncHighlightEditor
        old_sync = (
            "        const pre = wrap.querySelector('.code-hl-backdrop');\n"
            "        if (pre) {\n"
            "          // Trailing newline prevents height mismatch on empty last line\n"
            "          pre.innerHTML = highlightPython(ta.value) + '\\n';\n"
            "          const h = Math.max(pre.scrollHeight, 92);\n"
            "          ta.style.height = h + 'px';\n"
            "        }"
        )
        new_sync = (
            "        ta.setAttribute('dir', 'ltr');\n"
            "        const pre = wrap.querySelector('.code-hl-backdrop');\n"
            "        if (pre) {\n"
            "          pre.setAttribute('dir', 'ltr');\n"
            "          // Trailing newline prevents height mismatch on empty last line\n"
            "          pre.innerHTML = highlightPython(ta.value) + '\\n';\n"
            "          const h = Math.max(pre.scrollHeight, 92);\n"
            "          ta.style.height = h + 'px';\n"
            "          pre.scrollTop = ta.scrollTop;\n"
            "          pre.scrollLeft = ta.scrollLeft;\n"
            "        }"
        )
        if old_sync in html:
            html = html.replace(old_sync, new_sync, 1)
            sync_patched += 1
            dirty = True
        elif old_sync.replace("\n", "\r\n") in html:
            html = html.replace(old_sync.replace("\n", "\r\n"), new_sync.replace("\n", "\r\n"), 1)
            sync_patched += 1
            dirty = True

        # 3. Replace defunct emkc.org Piston API (HTTP 401 since Feb 2026) with live Codapi CORS API on all 6 compiled languages
        if lang in CODAPI_SANDBOX_MAP:
            sb = CODAPI_SANDBOX_MAP[lang]
            cs_prep = (
                "const _runCode = /\\busing\\s+System\\b/.test(code) ? code : ('using System;\\nusing System.Collections.Generic;\\nusing System.Linq;\\nusing System.Text;\\n' + code);\n          "
                if lang == "csharp"
                else "const _runCode = code;\n          "
            )
            codapi_block = (
                "try {\n"
                f"          {cs_prep}"
                "const resp = await fetch('https://api.codapi.org/v1/exec', {\n"
                "            method: 'POST',\n"
                "            headers: { 'Content-Type': 'application/json' },\n"
                f"            body: JSON.stringify({{ sandbox: '{sb}', command: 'run', files: {{ '': _runCode }} }})\n"
                "          });\n"
                "          if (resp.ok) {\n"
                "            const data = await resp.json();\n"
                "            if (data.ok) {\n"
                "              return (function(_s,_e){ return { out: _s, err: _e, stdout: _s, error: _e }; })(data.stdout || '(רץ בהצלחה ללא פלט הדפסה)', data.stderr || '');\n"
                "            }\n"
                "            if (data.stderr || data.stdout) {\n"
                "              return (function(_s,_e){ return { out: _s, err: _e, stdout: _s, error: _e }; })(data.stdout || '', data.stderr || 'שגיאת קומפילציה / ריצה');\n"
                "            }\n"
                "          }\n"
                "        } catch (_) {}"
            )
            if "api.codapi.org/v1/exec" not in html:
                new_html, n_sub = piston_re.subn(lambda _m: codapi_block, html, count=1)
                if n_sub != 1:
                    raise RuntimeError(f"Expected Piston fetch block not found in {lang}")
                html = new_html
                codapi_patched += 1
                dirty = True
            elif lang == "csharp" and "_runCode" not in html:
                old_cs_codapi_re = re.compile(
                    r"try\s*\{\s*const resp = await fetch\('https://api\.codapi\.org/v1/exec'.*?\}\s*catch\s*\(_\)\s*\{\}",
                    re.S,
                )
                new_html, n_sub = old_cs_codapi_re.subn(lambda _m: codapi_block, html, count=1)
                if n_sub != 1:
                    raise RuntimeError("Could not upgrade C# Codapi block with implicit usings")
                html = new_html
                codapi_patched += 1
                dirty = True

        if dirty:
            p.write_text(html, encoding="utf-8")

    changes.append(
        f"Code Tracks (10 langs): 1:1 caret alignment CSS (patched={caret_patched}), "
        f"LTR/scroll sync (patched={sync_patched}), Codapi live compiler for 6 compiled langs (patched={codapi_patched})"
    )
    return changes


def patch_python_pyodide_hardening() -> list[str]:
    changes: list[str] = []
    p = CODE_DIR / "python_zero_to_100_mastery_v12_10.html"
    html = p.read_text(encoding="utf-8")
    marker = "/* v12-pyodide-hardened-v1 */"
    if marker in html:
        changes.append("python: Pyodide hardening already applied")
        return changes

    # 1. Replace ensurePyodide + runPythonSnippet with hardened, self-healing, sqlite3/asyncio/input/SystemExit-safe version
    old_py_re = re.compile(
        r"async function ensurePyodide\(\)\s*\{.*?async function runPythonSnippet\(code\)\s*\{.*?return JSON\.parse\(resultJson\);\s*\}",
        re.S,
    )
    new_py_block = (
        f"{marker}\n"
        "      function resetPyodide() {\n"
        "        pyodideInstance = null;\n"
        "        pyodideLoadingPromise = null;\n"
        "      }\n\n"
        "      async function ensurePyodide() {\n"
        "        if (pyodideInstance) return pyodideInstance;\n"
        "        if (pyodideLoadingPromise) return pyodideLoadingPromise;\n"
        "        setPyStatus('#f59e0b', 'טוען Python 3...');\n"
        "        pyodideLoadingPromise = (async () => {\n"
        "          try {\n"
        "            if (typeof window.loadPyodide !== 'function') {\n"
        "              await new Promise((resolve, reject) => {\n"
        "                const existing = document.querySelector('script[data-v12-pyodide=\"1\"]');\n"
        "                if (existing) existing.remove();\n"
        "                const s = document.createElement('script');\n"
        "                s.src = PYODIDE_URL;\n"
        "                s.dataset.v12Pyodide = '1';\n"
        "                s.onload = resolve;\n"
        "                s.onerror = () => reject(new Error('להרצה חיה יש לפתוח בדפדפן (Chrome/Edge) עם חיבור אינטרנט פעיל.'));\n"
        "                document.head.appendChild(s);\n"
        "              });\n"
        "            }\n"
        "            const py = await window.loadPyodide({ indexURL: 'https://cdn.jsdelivr.net/pyodide/v0.27.5/full/' });\n"
        "            pyodideInstance = py;\n"
        "            setPyStatus('#10b981', 'Python 3.12 חי');\n"
        "            return py;\n"
        "          } catch (err) {\n"
        "            resetPyodide();\n"
        "            setPyStatus('#ef4444', 'שגיאת טעינה — נסה שוב');\n"
        "            throw err;\n"
        "          }\n"
        "        })();\n"
        "        return pyodideLoadingPromise;\n"
        "      }\n\n"
        "      async function ensurePythonPackages(py, code) {\n"
        "        if (/\\bsqlite3\\b/.test(code) && !py._v12SqliteLoaded) {\n"
        "          try { await py.loadPackage('sqlite3'); py._v12SqliteLoaded = true; } catch (_) {}\n"
        "        }\n"
        "      }\n\n"
        "      const PY_V12_EXEC_HELPER = `\n"
        "import sys, os, io, ast, json, inspect, builtins, traceback, contextlib\n"
        "async def _v12_exec_safe(_src, _filename, _ns):\n"
        "    _orig_input = builtins.input\n"
        "    _orig_os_exit = getattr(os, '_exit', None)\n"
        "    def _safe_input(_prompt=''):\n"
        "        if isinstance(sys.stdin, io.StringIO):\n"
        "            return _orig_input(_prompt)\n"
        "        try:\n"
        "            import js\n"
        "            _ans = js.window.prompt(str(_prompt) if _prompt else 'הזן קלט עבור התוכנית:')\n"
        "            if _prompt:\n"
        "                print(_prompt, end='')\n"
        "            if _ans is None:\n"
        "                print('')\n"
        "                return ''\n"
        "            print(_ans)\n"
        "            return str(_ans)\n"
        "        except Exception:\n"
        "            return ''\n"
        "    def _safe_os_exit(_code=0):\n"
        "        raise SystemExit(_code)\n"
        "    builtins.input = _safe_input\n"
        "    os._exit = _safe_os_exit\n"
        "    try:\n"
        "        _tree = ast.parse(_src, filename=_filename, mode='exec')\n"
        "        _uses_async_run = False\n"
        "        class _AsyncRunRewriter(ast.NodeTransformer):\n"
        "            def __init__(self):\n"
        "                self._sync_depth = 0\n"
        "            def visit_FunctionDef(self, node):\n"
        "                self._sync_depth += 1\n"
        "                self.generic_visit(node)\n"
        "                self._sync_depth -= 1\n"
        "                return node\n"
        "            def visit_Call(self, node):\n"
        "                nonlocal _uses_async_run\n"
        "                self.generic_visit(node)\n"
        "                if (self._sync_depth == 0\n"
        "                    and isinstance(node.func, ast.Attribute)\n"
        "                    and isinstance(node.func.value, ast.Name)\n"
        "                    and node.func.value.id == 'asyncio'\n"
        "                    and node.func.attr == 'run'\n"
        "                    and len(node.args) >= 1):\n"
        "                    _uses_async_run = True\n"
        "                    return ast.copy_location(ast.Await(value=node.args[0]), node)\n"
        "                return node\n"
        "        _tree = _AsyncRunRewriter().visit(_tree)\n"
        "        ast.fix_missing_locations(_tree)\n"
        "        if _uses_async_run:\n"
        "            _code_obj = compile(_tree, _filename, 'exec', flags=ast.PyCF_ALLOW_TOP_LEVEL_AWAIT)\n"
        "            _res = eval(_code_obj, _ns)\n"
        "            if inspect.isawaitable(_res):\n"
        "                await _res\n"
        "        else:\n"
        "            exec(compile(_src, _filename, 'exec'), _ns)\n"
        "    finally:\n"
        "        builtins.input = _orig_input\n"
        "        if _orig_os_exit is not None:\n"
        "            os._exit = _orig_os_exit\n"
        "`;\n\n"
        "      async function runPythonSnippet(code, _retry) {\n"
        "        try {\n"
        "          const py = await ensurePyodide();\n"
        "          await ensurePythonPackages(py, code);\n"
        "          py.globals.set('__user_code__', code);\n"
        "          const resultJson = await py.runPythonAsync(PY_V12_EXEC_HELPER + `\n"
        "_buf = io.StringIO()\n"
        "_err = ''\n"
        "_ns = {'__name__': '__main__'}\n"
        "try:\n"
        "    with contextlib.redirect_stdout(_buf), contextlib.redirect_stderr(_buf):\n"
        "        await _v12_exec_safe(__user_code__, '<main.py>', _ns)\n"
        "except SystemExit as _se:\n"
        "    if _se.code not in (None, 0):\n"
        "        _err = f'SystemExit: התוכנית הסתיימה עם קוד יציאה ({_se.code})'\n"
        "except BaseException:\n"
        "    _err = traceback.format_exc()\n"
        "json.dumps({'out': _buf.getvalue(), 'err': _err})\n"
        "          `);\n"
        "          return JSON.parse(resultJson);\n"
        "        } catch (err) {\n"
        "          const msg = String(err && err.message ? err.message : err);\n"
        "          if (!_retry && /ExitStatus|Program terminated|unreachable|Aborted|Memory/i.test(msg)) {\n"
        "            resetPyodide();\n"
        "            return runPythonSnippet(code, true);\n"
        "          }\n"
        "          return { out: '', err: 'שגיאת מנוע Pyodide: ' + msg };\n"
        "        }\n"
        "      }"
    )

    new_html, n1 = old_py_re.subn(lambda _m: new_py_block, html, count=1)
    if n1 != 1:
        raise RuntimeError("Could not locate ensurePyodide + runPythonSnippet block in Python track")
    html = new_html

    # 2. Harden runTestsForExercise (support asyncio.run, sqlite3, BaseException/SystemExit, WASM recovery)
    old_test_re = re.compile(
        r"const py = await ensurePyodide\(\);\s*py\.globals\.set\('__sol_code__', code\);\s*py\.globals\.set\('__tests_json__', JSON\.stringify\(ex\.tests\)\);\s*const outJson = await py\.runPythonAsync\(`.*?json\.dumps\(_results\)\s*`\);",
        re.S,
    )
    new_test_block = (
        "const py = await ensurePyodide();\n"
        "          await ensurePythonPackages(py, code + '\\n' + JSON.stringify(ex.tests));\n"
        "          py.globals.set('__sol_code__', code);\n"
        "          py.globals.set('__tests_json__', JSON.stringify(ex.tests));\n"
        "          const outJson = await py.runPythonAsync(PY_V12_EXEC_HELPER + `\n"
        "_tests = json.loads(__tests_json__)\n"
        "_ns = {'__name__': '__main__'}\n"
        "_results = []\n"
        "_compile_err = ''\n"
        "try:\n"
        "    await _v12_exec_safe(__sol_code__, '<solution.py>', _ns)\n"
        "except SystemExit as _se:\n"
        "    if _se.code not in (None, 0):\n"
        "        _compile_err = f'SystemExit: הקוד קרא ל-exit({_se.code})'\n"
        "except BaseException:\n"
        "    _compile_err = traceback.format_exc()\n"
        "if _compile_err:\n"
        "    for t in _tests:\n"
        "        _results.append({'name': t['name'], 'code': t['code'], 'explain': t.get('explain',''), 'passed': False, 'err': _compile_err})\n"
        "else:\n"
        "    for t in _tests:\n"
        "        try:\n"
        "            await _v12_exec_safe(t['code'], '<test>', dict(_ns))\n"
        "            _results.append({'name': t['name'], 'code': t['code'], 'explain': t.get('explain',''), 'passed': True, 'err': ''})\n"
        "        except BaseException:\n"
        "            _results.append({'name': t['name'], 'code': t['code'], 'explain': t.get('explain',''), 'passed': False, 'err': traceback.format_exc()})\n"
        "json.dumps(_results)\n"
        "          `);"
    )
    new_html, n2 = old_test_re.subn(lambda _m: new_test_block, html, count=1)
    if n2 != 1:
        raise RuntimeError("Could not locate runTestsForExercise Pyodide block in Python track")
    html = new_html

    # 3. Expand HEBREW_ERRORS with SystemExit, ModuleNotFoundError, and browser threading explanation
    old_he_end = "AssertionError: ['בדיקת assert נכשלה (AssertionError): הפלט שהפונקציה החזירה שונה מהמצופה בטסט.', 'בדוק את קוד הטסט המוסבר למטה, ודא שהשתמשת ב-return ולא print, ובדוק מקרי קצה.'],"
    new_he_end = (
        old_he_end + "\n"
        "        SystemExit: ['התוכנית עצרה במכוון באמצעות sys.exit() / exit().', 'בסביבת תרגול בדפדפן מומלץ להחזיר ערך (return) או לזרוק Exception במקום sys.exit().'],\n"
        "        ModuleNotFoundError: ['מודול חיצוני לא נמצא בסביבת הדפדפן (ModuleNotFoundError).', 'השתמש בספרייה התקנית של Python (כגון json, math, sqlite3, asyncio) או הרץ מקומית במחשב לאחר pip install.'],\n"
        "        \"can't start new thread\": ['מגבלת אבטחת דפדפן: יצירת Threads מקבילים (threading) אינה זמינה בתוך WebAssembly ללא SharedArrayBuffer.', 'למקביליות חיה בדפדפן השתמש ב-asyncio + await, או הרץ את דוגמת ה-threading במחשב המקומי עם python3.'],"
    )
    if old_he_end in html:
        html = html.replace(old_he_end, new_he_end, 1)

    p.write_text(html, encoding="utf-8")
    changes.append("python: hardened Pyodide (self-healing ExitStatus/resetPyodide, BaseException/SystemExit catch, asyncio.run AST await, sqlite3 auto-load, safe input() prompt bridge)")
    return changes


def patch_leetcode_live_judge() -> list[str]:
    changes: list[str] = []
    lc_path = STUDIOS_DIR / "leetcode_master_studio_v21_gold_hebrew.html"
    judge_js_path = Path(__file__).parent / "lc_live_judge.js"
    if not judge_js_path.is_file():
        raise RuntimeError(f"Missing {judge_js_path}")

    judge_js = judge_js_path.read_text(encoding="utf-8").replace("</script>", "<\\/script>")
    html = lc_path.read_text(encoding="utf-8")
    dirty = False

    script_tag = f'<script id="v21-lc-live-judge-script">\n{judge_js}\n</script>'
    existing_re = re.compile(r'<script id="v21-lc-live-judge-script">.*?</script>', re.S)
    if existing_re.search(html):
        new_html = existing_re.sub(lambda _m: script_tag, html, count=1)
        if new_html != html:
            html = new_html
            dirty = True
            changes.append("leetcode_v21: updated v21-lc-live-judge-script from lc_live_judge.js")
        else:
            changes.append("leetcode_v21: v21-lc-live-judge-script already up-to-date")
    else:
        anchor = "global.TestEngine10Lang = { runTests, stripTypeScript };\n})(window);\n\n</script>"
        if anchor not in html:
            anchor_crlf = anchor.replace("\n", "\r\n")
            if anchor_crlf in html:
                html = html.replace(anchor_crlf, anchor_crlf + "\r\n" + script_tag, 1)
                dirty = True
                changes.append("leetcode_v21: injected v21-lc-live-judge-script (Pyodide + Codapi $0 live judge)")
            else:
                raise RuntimeError("Could not find TestEngine10Lang anchor in leetcode_master_studio_v21_gold_hebrew.html")
        else:
            html = html.replace(anchor, anchor + "\n" + script_tag, 1)
            dirty = True
            changes.append("leetcode_v21: injected v21-lc-live-judge-script (Pyodide + Codapi $0 live judge)")

    # Wire $('btnRunTests') to call async runTestsAsync with instant button feedback, auto-scroll, error guard & engine badge
    new_handler = (
        "$('btnRunTests')?.addEventListener('click', async () => {\n"
        "      const runBtnEl = $('btnRunTests');\n"
        "      const resBoxEl = $('practiceTestResults');\n"
        "      const origBtnText = runBtnEl ? runBtnEl.textContent : '';\n"
        "      if (runBtnEl) { runBtnEl.disabled = true; runBtnEl.textContent = (STATE.uiLang === 'en' ? '⏳ Running...' : '⏳ מריץ טסטים...'); }\n"
        "      let customCase = null;\n"
        "      const cArgsRaw = ($('customTcArgs')?.value || '').trim();\n"
        "      const cExpRaw = ($('customTcExp')?.value || '').trim();\n"
        "      if (cArgsRaw) {\n"
        "        try {\n"
        "          const parsedArgs = JSON.parse(cArgsRaw);\n"
        "          if (Array.isArray(parsedArgs)) {\n"
        "            customCase = { rawArgs: parsedArgs, hasExpected: !!cExpRaw, rawExp: cExpRaw ? JSON.parse(cExpRaw) : undefined };\n"
        "          }\n"
        "        } catch (_) {}\n"
        "      }\n"
        "      const info = global.SolutionsEngine.getLangInfo(STATE.activeLang);\n"
        "      const isEn = STATE.uiLang === 'en';\n"
        "      const onStatus = (msg) => {\n"
        "        if (runBtnEl) runBtnEl.textContent = msg.slice(0, 34);\n"
        "        if (resBoxEl) {\n"
        "          resBoxEl.innerHTML = `<div class=\"test-summary static-info\"><span>${esc(msg)}</span></div>`;\n"
        "          resBoxEl.scrollIntoView({ behavior: 'smooth', block: 'nearest' });\n"
        "        }\n"
        "      };\n"
        "      let res;\n"
        "      try {\n"
        "        res = (typeof global.TestEngine10Lang.runTestsAsync === 'function')\n"
        "          ? await global.TestEngine10Lang.runTestsAsync(p, editor.value, STATE.activeLang, STATE.uiLang, customCase, onStatus)\n"
        "          : global.TestEngine10Lang.runTests(p, editor.value, STATE.activeLang, STATE.uiLang, customCase);\n"
        "      } catch (err) {\n"
        "        if (resBoxEl) resBoxEl.innerHTML = `<div class=\"test-summary fail\"><span>⚠️ ${esc(String(err && err.message ? err.message : err))}</span></div>`;\n"
        "        return;\n"
        "      } finally {\n"
        "        if (runBtnEl) { runBtnEl.disabled = false; runBtnEl.textContent = origBtnText; }\n"
        "      }\n"
        "      let summaryHtml = '';\n"
        "      if (res.live) {\n"
        "        const allOk = res.passed === res.total && res.total > 0;\n"
        "        const engBadge = res.engine ? ` · ${res.engine}` : '';\n"
        "        summaryHtml = `<div class=\"test-summary ${allOk ? 'ok' : 'fail'}\"><span>${esc(t('tests_summary', res.passed, res.total, info.label, res.elapsedMs))}${esc(engBadge)}</span></div>`;"
    )
    existing_handler_re = re.compile(
        r"\$\('btnRunTests'\)\?\.addEventListener\('click',\s*(?:async\s*)?\(\)\s*=>\s*\{.*?summaryHtml = `<div class=\"test-summary \$\{allOk \? 'ok' : 'fail'\}\"><span>\$\{esc\(t\('tests_summary', res\.passed, res\.total, info\.label, res\.elapsedMs\)\)\}(?:\$\{esc\(engBadge\)\})?</span></div>`;",
        re.S,
    )
    if "origBtnText" not in html:
        new_html, n_h = existing_handler_re.subn(lambda _m: new_handler, html, count=1)
        if n_h != 1:
            raise RuntimeError("Could not locate #btnRunTests handler in leetcode_master_studio_v21_gold_hebrew.html")
        html = new_html
        dirty = True
        changes.append("leetcode_v21: upgraded #btnRunTests with live spinner text, auto-scroll, and error guard")
    else:
        changes.append("leetcode_v21: #btnRunTests live UX already upgraded")

    # Auto-scroll results table into view right after rendering results
    old_res_end = "      $('practiceTestResults').innerHTML = `"
    new_res_end = "      $('practiceTestResults').innerHTML = `"
    if "scrollIntoView({ behavior: 'smooth', block: 'nearest' }); /* lc-res-scroll */" not in html:
        scroll_anchor = "      if (res.live && res.passed === res.total && res.total > 0) {"
        if scroll_anchor in html:
            html = html.replace(
                scroll_anchor,
                "      $('practiceTestResults')?.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); /* lc-res-scroll */\n" + scroll_anchor,
                1,
            )
            dirty = True
            changes.append("leetcode_v21: added auto-scroll to #practiceTestResults after run")

    # Update stale buildPracticeHtml isLive check + banner text so Python/Java/C#/C++/Go/Rust show live judge badge
    old_is_live = "const isLive = (STATE.activeLang === 'javascript' || STATE.activeLang === 'typescript') && (p.ts || []).length > 0;"
    new_is_live = "const isLive = ['python','javascript','typescript','java','csharp','cpp','go','rust','kotlin'].includes(STATE.activeLang) && (p.ts || []).length > 0;"
    if old_is_live in html:
        html = html.replace(old_is_live, new_is_live, 1)
        dirty = True
        changes.append("leetcode_v21: updated buildPracticeHtml isLive for all 9 live-judged languages")

    old_static_banner = "isEn ? '🔍 Static syntax check only — switch to JavaScript / TypeScript for live execution' : '🔍 בדיקת תחביר סטטית בלבד — להרצה חיה מול קלטים בחר JavaScript / TypeScript'"
    new_static_banner = "isEn ? '🔍 Static syntax check for this language/problem — switch to Python / JS / TS / Java / C# / C++ / Go / Rust for live tests' : '🔍 בדיקת תחביר סטטית לשפה/בעיה זו — להרצה חיה מול קלטים בחר Python / JS / TS / Java / C# / C++ / Go / Rust'"
    if old_static_banner in html:
        html = html.replace(old_static_banner, new_static_banner, 1)
        dirty = True

    # Silently pre-warm Pyodide when user opens the Python practice editor so first click is instant!
    old_wire = "  function wirePracticePanel(p) {\n    const editor = $('practiceEditor');"
    new_wire = "  function wirePracticePanel(p) {\n    if (STATE.activeLang === 'python' && global.TestEngine10Lang && typeof global.TestEngine10Lang.prewarmPython === 'function') global.TestEngine10Lang.prewarmPython();\n    const editor = $('practiceEditor');"
    if "prewarmPython()" not in html and old_wire in html:
        html = html.replace(old_wire, new_wire, 1)
        dirty = True
        changes.append("leetcode_v21: added background Pyodide pre-warm on Python practice panel open")

    if dirty:
        lc_path.write_text(html, encoding="utf-8")
    return changes


CP_BUBBLE_BASE_CSS = """
/* Exact OS/PL Zero-Point Compact Hover Bubble (#cp-hover-bubble) flush right BELOW/ABOVE hovered line */
#cp-hover-bubble {
  position: fixed;
  z-index: 10050;
  max-width: min(460px, calc(100vw - 24px));
  min-width: 180px;
  padding: 10px 14px;
  border-radius: 13px;
  background: rgba(255, 255, 255, 0.98);
  color: #0f172a;
  border: 1.5px solid rgba(56, 189, 248, 0.55);
  box-shadow: 0 12px 30px -8px rgba(15, 23, 42, 0.28), 0 3px 10px -2px rgba(2, 132, 199, 0.16);
  font-size: 13.5px;
  line-height: 1.55;
  font-weight: 600;
  direction: rtl;
  text-align: right;
  pointer-events: none;
  opacity: 0;
  transform: translateY(4px);
  transition: opacity 0.1s ease, transform 0.1s ease;
}
#cp-hover-bubble.visible {
  opacity: 1;
  transform: translateY(0);
}
#cp-hover-bubble.place-above {
  transform: translateY(-4px);
}
#cp-hover-bubble.place-above.visible {
  transform: translateY(0);
}
#cp-hover-bubble::before {
  content: '';
  position: absolute;
  width: 10px;
  height: 10px;
  background: rgba(255, 255, 255, 0.98);
  border-left: 1.5px solid rgba(56, 189, 248, 0.55);
  border-top: 1.5px solid rgba(56, 189, 248, 0.55);
  left: var(--cp-arrow-x, 28px);
  transform: translateX(-50%) rotate(45deg);
  top: -6px;
}
#cp-hover-bubble.place-above::before {
  top: auto;
  bottom: -6px;
  transform: translateX(-50%) rotate(225deg);
}
html.dark #cp-hover-bubble,
html[data-v16-theme="dark"] #cp-hover-bubble,
html[data-theme="dark"] #cp-hover-bubble,
body.dark #cp-hover-bubble {
  background: rgba(15, 23, 42, 0.98);
  color: #f1f5f9;
  border-color: rgba(56, 189, 248, 0.65);
  box-shadow: 0 14px 34px -8px rgba(0, 0, 0, 0.65);
}
html.dark #cp-hover-bubble::before,
html[data-v16-theme="dark"] #cp-hover-bubble::before,
html[data-theme="dark"] #cp-hover-bubble::before,
body.dark #cp-hover-bubble::before {
  background: rgba(15, 23, 42, 0.98);
  border-left-color: rgba(56, 189, 248, 0.65);
  border-top-color: rgba(56, 189, 248, 0.65);
}
.cp-row-active {
  background: rgba(56, 189, 248, 0.16) !important;
  box-shadow: inset 3px 0 0 #38bdf8 !important;
}
#cp-hover-bubble code,
#cp-hover-bubble .code-pill,
#cp-hover-bubble span[dir="ltr"] {
  background: #e0f2fe !important;
  color: #0c4a6e !important;
  border: 1px solid #bae6fd !important;
  padding: 1px 5px !important;
  border-radius: 5px !important;
  font-weight: 700 !important;
  font-family: 'Fira Code', 'JetBrains Mono', ui-monospace, Consolas, monospace !important;
  font-size: 0.9em !important;
  unicode-bidi: isolate !important;
}
html.dark #cp-hover-bubble code,
html.dark #cp-hover-bubble .code-pill,
html.dark #cp-hover-bubble span[dir="ltr"],
html[data-v16-theme="dark"] #cp-hover-bubble code,
html[data-theme="dark"] #cp-hover-bubble code,
body.dark #cp-hover-bubble code {
  background: rgba(56, 189, 248, 0.18) !important;
  color: #7dd3fc !important;
  border-color: rgba(56, 189, 248, 0.35) !important;
}
"""


def _upsert_tag(html: str, tag_id: str, tag_name: str, inner: str, before: str) -> tuple[str, bool]:
    full_tag = f'<{tag_name} id="{tag_id}">\n{inner}\n</{tag_name}>'
    pat = re.compile(rf'<{tag_name} id="{re.escape(tag_id)}">.*?</{tag_name}>', re.S)
    if pat.search(html):
        new_html = pat.sub(lambda _m: full_tag, html, count=1)
        return new_html, new_html != html
    if before not in html:
        raise RuntimeError(f"Anchor {before!r} not found for {tag_id}")
    return html.replace(before, full_tag + "\n" + before, 1), True


def patch_cp_hover_bubble_universal() -> list[str]:
    changes: list[str] = []
    patches_dir = Path(__file__).parent

    # 1. All 10 Code Tracks
    code_js = (patches_dir / "cp_hover_bubble_code.js").read_text(encoding="utf-8").replace("</script>", "<\\/script>")
    code_css = (
        CP_BUBBLE_BASE_CSS
        + "#globalCodeExplainBar, #progFloatingTooltip, .raw-bulb { display: none !important; }\n"
        + ".v12-gutter-btn > span:nth-child(2) { display: none !important; }\n"
        + ".v12-gutter-btn { justify-content: center !important; }\n"
        + ".raw-code-line { cursor: default !important; border-radius: 3px; transition: background 0.08s ease; }\n"
    )
    c_patched = 0
    for lang in ("python", "javascript", "typescript", "sql", "c", "cpp", "java", "csharp", "go", "rust"):
        p = CODE_DIR / f"{lang}_zero_to_100_mastery_v12_10.html"
        html = p.read_text(encoding="utf-8")
        html, d1 = _upsert_tag(html, "v12-cp-hover-bubble-css", "style", code_css, "</head>")
        html, d2 = _upsert_tag(html, "v12-cp-hover-bubble-js", "script", code_js, "</body>")
        d3 = False
        if " (לפי הבורר משמאל)" in html:
            html = html.replace(" (לפי הבורר משמאל)", "")
            d3 = True
        if "💡 לחץ או רחף על כל שורה בקוד" in html:
            html = html.replace("💡 לחץ או רחף על כל שורה בקוד", "✨ העבר עכבר על כל שורה בקוד")
            d3 = True
        if d1 or d2 or d3:
            p.write_text(html, encoding="utf-8")
            c_patched += 1
    changes.append(f"Code Tracks (10 langs): sleek OS/PL #cp-hover-bubble hover tooltips + hide bulky side bar (patched={c_patched})")

    # 2. All 49 GK v17.0 stages (build_v17_standalone.py propagates to 32 v17_standalone)
    gk_js = (patches_dir / "cp_hover_bubble_gk.js").read_text(encoding="utf-8").replace("</script>", "<\\/script>")
    gk_css = (
        CP_BUBBLE_BASE_CSS
        + "#globalCodeExplainBar, #codeTooltip { display: none !important; }\n"
        + ".code-line { cursor: default !important; }\n"
    )
    g_patched = 0
    for sp in sorted((GK_ROOT / "01_Tracks").rglob("*_course_v17.html")):
        sh = sp.read_text(encoding="utf-8")
        sh, d1 = _upsert_tag(sh, "v17-cp-hover-bubble-css", "style", gk_css, "</head>")
        sh, d2 = _upsert_tag(sh, "v17-cp-hover-bubble-js", "script", gk_js, "</body>")
        if d1 or d2:
            sp.write_text(sh, encoding="utf-8")
            g_patched += 1
    changes.append(f"GK 49 stages: sleek OS/PL #cp-hover-bubble hover tooltips on authored code explanations (patched={g_patched})")

    # 3. LeetCode Master Studio v21 (sleek #cp-hover-bubble + specific non-generic line explainer + practice gutter hover + remove bulky side panel)
    lc_js = (patches_dir / "cp_hover_bubble_lc.js").read_text(encoding="utf-8").replace("</script>", "<\\/script>")
    lc_css = (
        CP_BUBBLE_BASE_CSS
        + "#codeHoverPopover, .code-side-panel, #codeSidePanel { display: none !important; }\n"
        + ".code-side-layout { display: block !important; grid-template-columns: 1fr !important; }\n"
        + ".code-line { cursor: default !important; transition: background 0.08s ease; }\n"
        + "#editorGutter { cursor: help; }\n"
    )
    lc_p = STUDIOS_DIR / "leetcode_master_studio_v21_gold_hebrew.html"
    lc_h = lc_p.read_text(encoding="utf-8")
    lc_h, d1 = _upsert_tag(lc_h, "v21-cp-hover-bubble-css", "style", lc_css, "</head>")
    lc_h, d2 = _upsert_tag(lc_h, "v21-cp-hover-bubble-js", "script", lc_js, "</body>")
    enrich_js = (patches_dir / "lc_enrich_loader.js").read_text(encoding="utf-8").replace("</script>", "<\\/script>")
    lc_h, d4 = _upsert_tag(lc_h, "v21-lc-enrich-loader-js", "script", enrich_js, "</body>")
    old_hint = "hover_hint: '💡 רחף על שורה בקוד לצפייה בהסבר צף · לחץ לנעיצה',"
    new_hint = "hover_hint: '✨ העבר עכבר על כל שורה בקוד להסבר מדויק בבועית מתחת לשורה',"
    d3 = False
    if old_hint in lc_h:
        lc_h = lc_h.replace(old_hint, new_hint, 1)
        d3 = True
    if d1 or d2 or d3 or d4:
        lc_p.write_text(lc_h, encoding="utf-8")
        changes.append("leetcode_v21: #cp-hover-bubble (10-lang deep explainer) + lazy gzipped enrichment shards (+12,839 solutions)")
    else:
        changes.append("leetcode_v21: #cp-hover-bubble + enrichment loader already up-to-date")

    return changes


def main() -> int:
    verify_backups()
    all_changes: list[str] = []
    all_changes.extend(patch_safe_rich_html())
    all_changes.extend(patch_python_svgs())
    all_changes.extend(patch_js_svg())
    all_changes.extend(patch_ts_ex_11_1())
    all_changes.extend(patch_cpp_and_rust_raw_code_tags())
    all_changes.extend(patch_gk_index_and_testout())
    all_changes.extend(patch_gk_typography_and_index_design())
    all_changes.extend(patch_code_editors_caret_and_codapi())
    all_changes.extend(patch_python_pyodide_hardening())
    all_changes.extend(patch_leetcode_live_judge())
    all_changes.extend(patch_cp_hover_bubble_universal())

    print("=== POLISH PATCHES SUMMARY ===")
    for c in all_changes:
        print(f"  - {c}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
