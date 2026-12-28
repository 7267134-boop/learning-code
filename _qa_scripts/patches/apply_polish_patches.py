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

APP_DATA_RE = re.compile(r'(<script[^>]*\bid=["\']appDataJson["\'][^>]*>)(.*?)(</script>)', re.S | re.I)


def verify_backups() -> None:
    if len(list(BACKUP_CODE.glob("*.html"))) != 10:
        raise RuntimeError(f"FAIL-CLOSED: Expected 10 clean Code Track backups in {BACKUP_CODE}")
    if len(list((BACKUP_GK / "01_Tracks").rglob("*_course_v17.html"))) != 49:
        raise RuntimeError(f"FAIL-CLOSED: Expected 49 clean GK v17.0 stage backups in {BACKUP_GK}")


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

    print("=== POLISH PATCHES SUMMARY ===")
    for c in all_changes:
        print(f"  - {c}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
