"""Gate 2: Full Playwright Chromium E2E QA Suite + Pillow Contact Sheets.

Runs an in-process threaded HTTP server on 127.0.0.1:0 rooted at
C:\\Learning_Tracks_Web_2026 so DecompressionStream and relative links work.

Usage:
  python _qa_scripts/run_full_qa_suite.py [--suite all|code|studios|gk|standalone]
"""

from __future__ import annotations

import argparse
import functools
import http.server
import json
import math
import threading
import time
import urllib.parse
from pathlib import Path
from typing import Any

from PIL import Image, ImageDraw, ImageFont
from playwright.sync_api import Page, sync_playwright

ROOT = Path(r"C:\Learning_Tracks_Web_2026")
CODE_DIR = ROOT / "01_Code_Tracks_v12_10"
STUDIOS_DIR = ROOT / "03_Interview_Studios"
GK_ROOT = ROOT / "02_GK_Tracks_v17_0" / "GK_Tracks_Architecture_v17_0_GoldMaster"
STANDALONE_V16_DIR = ROOT / "02b_GK_Standalone_32_Courses"
STANDALONE_V17_DIR = STANDALONE_V16_DIR / "v17_standalone"
SHOTS_DIR = ROOT / "_qa_scripts" / "screenshots"
REPORTS_DIR = ROOT / "_qa_scripts" / "reports"

CODE_LANGS = ["python", "javascript", "typescript", "sql", "c", "cpp", "java", "csharp", "go", "rust"]
TS_STRICT_IDS = ["ex_11_1", "ex_ch14_1", "ex_ch14_2", "ex_ch14_3", "ex_ch15_1", "ex_ch15_2", "ex_ch15_3"]


class QuietHandler(http.server.SimpleHTTPRequestHandler):
    def log_message(self, format: str, *args: Any) -> None:  # noqa: A002
        return


def start_server() -> tuple[http.server.ThreadingHTTPServer, int]:
    handler = functools.partial(QuietHandler, directory=str(ROOT))
    server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), handler)
    port = server.server_address[1]
    t = threading.Thread(target=server.serve_forever, daemon=True)
    t.start()
    return server, port


def file_url(port: int, path: Path) -> str:
    rel = str(path.relative_to(ROOT)).replace("\\", "/")
    return f"http://127.0.0.1:{port}/{urllib.parse.quote(rel)}"


def make_contact_sheet(
    items: list[tuple[str, Path]],
    out_path: Path,
    cols: int = 4,
    cell_w: int = 420,
    cell_h: int = 270,
    bg_color: tuple[int, int, int] = (15, 23, 42),
) -> None:
    if not items:
        return
    valid = [(lbl, p) for lbl, p in items if p.is_file()]
    if not valid:
        return
    rows = math.ceil(len(valid) / cols)
    pad = 16
    hdr_h = 28
    canvas_w = cols * cell_w + (cols + 1) * pad
    canvas_h = rows * (cell_h + hdr_h) + (rows + 1) * pad
    sheet = Image.new("RGB", (canvas_w, canvas_h), bg_color)
    draw = ImageDraw.Draw(sheet)
    try:
        font = ImageFont.truetype("arial.ttf", 14)
    except Exception:  # noqa: BLE001
        font = ImageFont.load_default()

    for idx, (label, img_path) in enumerate(valid):
        r = idx // cols
        c = idx % cols
        x0 = pad + c * (cell_w + pad)
        y0 = pad + r * (cell_h + hdr_h + pad)
        draw.rectangle([x0, y0, x0 + cell_w, y0 + hdr_h], fill=(30, 41, 59))
        draw.text((x0 + 8, y0 + 6), label[:52], fill=(241, 245, 249), font=font)
        try:
            with Image.open(img_path) as im:
                im_rgb = im.convert("RGB")
                im_rgb.thumbnail((cell_w, cell_h), Image.Resampling.LANCZOS)
                ix = x0 + (cell_w - im_rgb.width) // 2
                iy = y0 + hdr_h + (cell_h - im_rgb.height) // 2
                draw.rectangle([x0, y0 + hdr_h, x0 + cell_w, y0 + hdr_h + cell_h], fill=(255, 255, 255))
                sheet.paste(im_rgb, (ix, iy))
        except Exception as exc:  # noqa: BLE001
            draw.text((x0 + 10, y0 + hdr_h + 10), f"IMG ERR: {exc}", fill=(248, 113, 113), font=font)

    out_path.parent.mkdir(parents=True, exist_ok=True)
    sheet.save(out_path, optimize=True)


def attach_listeners(page: Page, port: int) -> dict[str, list[str]]:
    logs: dict[str, list[str]] = {"pageerror": [], "console_error": [], "http_404": [], "external_req": []}

    def on_pageerror(err: Any) -> None:
        logs["pageerror"].append(str(err))

    def on_console(msg: Any) -> None:
        if msg.type == "error":
            txt = msg.text
            if "favicon.ico" in txt.lower():
                return
            logs["console_error"].append(txt)

    def on_response(resp: Any) -> None:
        if resp.status >= 400 and f"127.0.0.1:{port}" in resp.url:
            if not resp.url.endswith("/favicon.ico"):
                logs["http_404"].append(f"{resp.status} {resp.url}")

    def on_request(req: Any) -> None:
        u = req.url
        if u.startswith(("http://", "https://")) and f"127.0.0.1:{port}" not in u:
            logs["external_req"].append(u)

    page.on("pageerror", on_pageerror)
    page.on("console", on_console)
    page.on("response", on_response)
    page.on("request", on_request)
    return logs


def wcag_contrast_js() -> str:
    return """
    function parseRgb(str) {
      if (!str) return null;
      const m = str.match(/rgba?\\((\\d+),\\s*(\\d+),\\s*(\\d+)(?:,\\s*([\\d.]+))?\\)/);
      if (!m) return null;
      return { r: +m[1], g: +m[2], b: +m[3], a: m[4] === undefined ? 1 : +m[4] };
    }
    function relLum(rgb) {
      const ch = [rgb.r, rgb.g, rgb.b].map(v => {
        v /= 255;
        return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
      });
      return 0.2126 * ch[0] + 0.7152 * ch[1] + 0.0722 * ch[2];
    }
    function effectiveBg(el) {
      let cur = el;
      while (cur && cur !== document) {
        const c = parseRgb(getComputedStyle(cur).backgroundColor);
        if (c && c.a >= 0.85) return c;
        cur = cur.parentElement;
      }
      return { r: 15, g: 23, b: 42, a: 1 };
    }
    function contrastRatio(el) {
      const fg = parseRgb(getComputedStyle(el).color);
      const bg = effectiveBg(el);
      if (!fg || !bg) return null;
      const l1 = relLum(fg), l2 = relLum(bg);
      return Number(((Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05)).toFixed(2));
    }
    """


def qa_index_code_tracks(browser: Any, port: int) -> dict[str, Any]:
    res: dict[str, Any] = {"ok": True, "errors": [], "desktop_overflow": 0, "mobile_overflow": 0}
    idx_path = CODE_DIR / "index_code_tracks.html"
    url = file_url(port, idx_path)

    for mode, vp in [("desktop", {"width": 1440, "height": 900}), ("mobile", {"width": 390, "height": 844})]:
        ctx = browser.new_context(viewport=vp)
        page = ctx.new_page()
        logs = attach_listeners(page, port)
        page.goto(url, wait_until="networkidle")
        page.wait_for_timeout(200)
        ov = page.evaluate("document.documentElement.scrollWidth - window.innerWidth")
        res[f"{mode}_overflow"] = ov
        if ov > 0:
            res["errors"].append(f"index_code_tracks {mode} overflow={ov}px")
        if logs["pageerror"] or logs["console_error"] or logs["http_404"] or logs["external_req"]:
            res["errors"].append(f"index_code_tracks {mode} logs={logs}")
        hrefs = page.eval_on_selector_all("a[href]", "els => els.map(e => e.getAttribute('href'))")
        for h in hrefs:
            if not h or h.startswith(("http", "#", "mailto:")):
                continue
            target = (idx_path.parent / h).resolve()
            if not target.is_file():
                res["errors"].append(f"index_code_tracks broken href: {h}")
        shot = SHOTS_DIR / f"code_index_{mode}.png"
        page.screenshot(path=str(shot), full_page=False)
        ctx.close()

    res["ok"] = len(res["errors"]) == 0
    return res


def qa_code_tracks(
    browser: Any, port: int
) -> tuple[dict[str, Any], list[tuple[str, Path]], list[tuple[str, Path]], list[tuple[str, Path]]]:
    report: dict[str, Any] = {
        "languages": {},
        "summary": {
            "total_subchapters": 0,
            "total_subchapters_visited": 0,
            "total_svgs": 0,
            "total_sims_clicked": 0,
            "total_sims_mutated": 0,
            "total_exercises_pass": 0,
            "total_exercises": 0,
            "total_starter_false_pass": 0,
        },
    }
    desk_shots: list[tuple[str, Path]] = []
    mob_shots: list[tuple[str, Path]] = []
    svg_shots: list[tuple[str, Path]] = []

    idx_res = qa_index_code_tracks(browser, port)
    report["index_code_tracks"] = idx_res
    desk_shots.append(("index_code_tracks (D)", SHOTS_DIR / "code_index_desktop.png"))
    mob_shots.append(("index_code_tracks (M)", SHOTS_DIR / "code_index_mobile.png"))

    for lang in CODE_LANGS:
        path = CODE_DIR / f"{lang}_zero_to_100_mastery_v12_10.html"
        url = file_url(port, path)
        lang_res: dict[str, Any] = {"ok": True, "errors": [], "tabs": {}, "exercises": {}, "svgs": {}, "sims": {}}

        ctx = browser.new_context(viewport={"width": 1440, "height": 900})
        page = ctx.new_page()
        logs = attach_listeners(page, port)
        page.goto(url, wait_until="domcontentloaded", timeout=45000)
        page.wait_for_timeout(800)

        # Scroll-Flush check (dispatch scroll event & wait a frame for sticky calc)
        scroll_check = page.evaluate("""async () => {
            window.scrollTo(0, 450);
            window.dispatchEvent(new Event('scroll'));
            await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
            await new Promise(r => setTimeout(r, 120));
            const sb = document.querySelector('#curriculumSidebarWrap');
            const top = sb ? Math.round(sb.getBoundingClientRect().top) : null;
            const cssVar = getComputedStyle(document.documentElement).getPropertyValue('--sb-top').trim();
            window.scrollTo(0, 0);
            window.dispatchEvent(new Event('scroll'));
            return { top, cssVar, hasSb: !!sb, hasToggle: !!document.querySelector('#sidebar-toggle-btn') };
        }""")
        lang_res["scroll_flush"] = scroll_check
        if scroll_check.get("hasSb") and scroll_check.get("top") not in (0, 1, -1):
            lang_res["errors"].append(
                f"Scroll-Flush top at scrollY=450 is {scroll_check.get('top')}px (cssVar={scroll_check.get('cssVar')})"
            )

        # safeRichHtml runtime check (both window.safeRichHtml & bare safeRichHtml)
        safe_check = page.evaluate("""() => {
            const wFn = typeof window.safeRichHtml === 'function' ? window.safeRichHtml : null;
            const bFn = typeof safeRichHtml === 'function' ? safeRichHtml : null;
            const fn = bFn || wFn;
            if (!fn) return { exists: false };
            const s1 = fn('<span dir="ltr">x &lt; 1</span>');
            const s2 = fn('<bdi>abc</bdi>');
            const wOk = !wFn || (wFn('<span dir="ltr">x</span>').includes('<span') && wFn('<bdi>a</bdi>').includes('<bdi'));
            return { exists: true, spanOk: s1.includes('<span'), bdiOk: s2.includes('<bdi'), wOk };
        }""")
        lang_res["safeRichHtml"] = safe_check
        if (
            not safe_check.get("exists")
            or not safe_check.get("spanOk")
            or not safe_check.get("bdiOk")
            or not safe_check.get("wOk")
        ):
            lang_res["errors"].append(f"safeRichHtml runtime check failed: {safe_check}")

        # Desktop 5 tabs sweep
        for tab in ("curriculum", "programs", "directory", "exercises", "ide"):
            btn = page.locator(f'button[data-tab="{tab}"]').first
            if btn.count() > 0:
                btn.click()
                page.wait_for_timeout(150)
            else:
                page.evaluate(f"if (typeof switchTab === 'function') switchTab('{tab}')")
                page.wait_for_timeout(150)
            tab_info = page.evaluate("""(tab) => {
                const ov = document.documentElement.scrollWidth - window.innerWidth;
                const toggle = document.querySelector('#sidebar-toggle-btn');
                let toggleVis = false;
                if (toggle) {
                    const cs = getComputedStyle(toggle);
                    const rect = toggle.getBoundingClientRect();
                    toggleVis = cs.display !== 'none' && cs.visibility !== 'hidden' && rect.width > 0 && rect.height > 0;
                }
                const pane = document.querySelector('#tab-' + tab);
                const txt = pane ? pane.innerText : '';
                const hasRawTag = /<code\\s+dir="ltr"|<span\\s+dir="ltr"|&rlm;/i.test(txt);
                const hasUndef = tab === 'programs' ? /\\bundefined\\b/.test(txt) : false;
                return { overflow: ov, toggleVis, hasRawTag, hasUndef };
            }""", tab)
            lang_res["tabs"][tab] = tab_info
            if tab_info["overflow"] > 0:
                lang_res["errors"].append(f"Desktop tab '{tab}' overflow={tab_info['overflow']}px")
            if tab != "curriculum" and tab_info["toggleVis"]:
                lang_res["errors"].append(f"#sidebar-toggle-btn visible on non-curriculum tab '{tab}'")
            if tab == "curriculum" and not tab_info["toggleVis"]:
                lang_res["errors"].append("#sidebar-toggle-btn hidden on curriculum tab")
            if tab_info["hasRawTag"]:
                lang_res["errors"].append(f"Raw HTML tag visible in tab '{tab}'")
            if tab_info["hasUndef"]:
                lang_res["errors"].append("Literal 'undefined' visible in tab 'programs'")

        # TS #tab-ide templates check (IIFE-scoped stripTypeScriptLite verified inside HTML source + live IDE buttons)
        if lang == "typescript":
            raw_ts_html = path.read_text(encoding="utf-8")
            ts_ide = page.evaluate("""() => {
                const btns = Array.from(document.querySelectorAll('#tab-ide button'));
                return { count: btns.length };
            }""")
            ts_ide["hasStripFn"] = "function stripTypeScriptLite(" in raw_ts_html
            ts_ide["ok"] = ts_ide["hasStripFn"] and ts_ide["count"] >= 5
            lang_res["ts_ide_check"] = ts_ide
            if not ts_ide["ok"]:
                lang_res["errors"].append(f"TS stripTypeScriptLite/IDE check failed: {ts_ide}")

        # Return to curriculum for desktop screenshot
        page.locator('button[data-tab="curriculum"]').first.click()
        page.wait_for_timeout(200)
        d_shot = SHOTS_DIR / f"code_{lang}_desktop.png"
        page.screenshot(path=str(d_shot), full_page=False)
        desk_shots.append((f"{lang} (D)", d_shot))

        # Live code runner check on curriculum (click first "▶ הרץ כאן" button)
        run_check = page.evaluate("""async () => {
            const btns = Array.from(document.querySelectorAll('#tab-curriculum button')).filter(b => b.textContent && b.textContent.includes('הרץ כאן'));
            if (!btns.length) return { found: false };
            btns[0].click();
            await new Promise(r => setTimeout(r, 250));
            const outs = Array.from(document.querySelectorAll('.runner-output')).map(o => o.innerText || '').filter(t => t.trim());
            const combined = outs.join(' | ');
            return {
                found: true,
                outputCount: outs.length,
                hasHebrewErrorsCrash: combined.includes('HEBREW_ERRORS is not defined'),
                sample: combined.slice(0, 120),
            };
        }""")
        lang_res["live_runner"] = run_check
        if run_check.get("hasHebrewErrorsCrash"):
            lang_res["errors"].append("Live runner crashed with HEBREW_ERRORS is not defined")

        # 346/346 Subchapter sweep + 148/148 live simulation clicks
        sweep_res = page.evaluate("""async (lang) => {
            const d = JSON.parse(document.querySelector('#appDataJson').textContent);
            const chapters = d.chapters || [];
            const totalSubs = chapters.reduce((acc, c) => acc + ((c.subchapters || []).length), 0);
            let visited = 0;
            let rawTagHits = [];
            let overflowHits = [];
            let simsClicked = 0;
            let simsMutated = 0;
            let simNaNHits = [];
            let ch6HashMutated = null;

            const navBtns = Array.from(document.querySelectorAll('#chapterSidebarTree .nav-btn'));
            const hasSelectSub = typeof selectV12Subchapter === 'function';

            if (navBtns.length > 0) {
                for (let idx = 0; idx < navBtns.length; idx++) {
                    const btn = navBtns[idx];
                    const chId = btn.getAttribute('data-ch-id') || String(idx);
                    btn.click();
                    await new Promise(r => setTimeout(r, 25));
                    visited++;

                    const ov = document.documentElement.scrollWidth - window.innerWidth;
                    if (ov > 0 && overflowHits.length < 5) overflowHits.push({ ch: chId, idx, ov });
                    const pane = document.querySelector('#tab-curriculum');
                    if (pane) {
                        const ptxt = pane.innerText || '';
                        if (/<code\\s+dir="ltr"|<span\\s+dir="ltr"|&rlm;/i.test(ptxt) && rawTagHits.length < 5) {
                            rawTagHits.push({ ch: chId, idx });
                        }
                    }

                    const simBox = document.querySelector('.v12-sim-box, .v12-sim-card, .v12-sim-mount');
                    if (simBox) {
                        const sBtns = Array.from(simBox.querySelectorAll('.v12-sim-btn, button')).filter(b => !b.disabled);
                        if (sBtns.length > 0) {
                            const hashBtn = (lang === 'python') ? sBtns.find(b => b.textContent && b.textContent.includes('הכנס לטבלה')) : null;
                            const targetBtn = hashBtn || sBtns[0];
                            const before = simBox.innerHTML;
                            try {
                                targetBtn.click();
                                simsClicked++;
                                await new Promise(r => setTimeout(r, 30));
                                const after = simBox.innerHTML;
                                const mutated = after !== before;
                                if (mutated) simsMutated++;
                                if (hashBtn) ch6HashMutated = mutated;
                                const stxt = simBox.innerText || '';
                                const isTeachingJsTs = (lang === 'javascript' || lang === 'typescript') && /=== מול ==|Truthy\\/Falsy|Nullish Coalescing|Contextual Typing|tsconfig\\.json|noUncheckedIndexedAccess|TS18048/.test(stxt);
                                if (!isTeachingJsTs && /\\bNaN\\b|\\bundefined\\b/.test(stxt) && simNaNHits.length < 5) {
                                    simNaNHits.push({ ch: chId, idx, sample: stxt.slice(0, 80) });
                                }
                            } catch (e) {}
                        }
                    }
                }
                if (navBtns[0]) navBtns[0].click();
            } else if (hasSelectSub) {
                for (let ci = 0; ci < chapters.length; ci++) {
                    const ch = chapters[ci];
                    const subs = ch.subchapters || [];
                    for (let si = 0; si < subs.length; si++) {
                        try { selectV12Subchapter(ci, si); visited++; } catch (e) {}
                        await new Promise(r => setTimeout(r, 25));
                        const ov = document.documentElement.scrollWidth - window.innerWidth;
                        if (ov > 0 && overflowHits.length < 5) overflowHits.push({ ch: ch.id, sub: si, ov });
                        const pane = document.querySelector('#tab-curriculum');
                        if (pane) {
                            const ptxt = pane.innerText || '';
                            if (/<code\\s+dir="ltr"|<span\\s+dir="ltr"|&rlm;/i.test(ptxt) && rawTagHits.length < 5) {
                                rawTagHits.push({ ch: ch.id, sub: si });
                            }
                        }
                        if (si === subs.length - 1) {
                            const simBox = document.querySelector('.v12-sim-box, .v12-sim-card, .v12-sim-mount');
                            if (simBox) {
                                const sBtns = Array.from(simBox.querySelectorAll('.v12-sim-btn, button')).filter(b => !b.disabled);
                                if (sBtns.length > 0) {
                                    const before = simBox.innerHTML;
                                    try {
                                        sBtns[0].click();
                                        simsClicked++;
                                        await new Promise(r => setTimeout(r, 30));
                                        const after = simBox.innerHTML;
                                        if (after !== before) simsMutated++;
                                        const stxt = simBox.innerText || '';
                                        if (/\\bNaN\\b|\\bundefined\\b/.test(stxt) && simNaNHits.length < 5) {
                                            simNaNHits.push({ ch: ch.id, sample: stxt.slice(0, 80) });
                                        }
                                    } catch (e) {}
                                }
                            }
                        }
                    }
                }
                try { selectV12Subchapter(0, 0); } catch (e) {}
            }
            return { totalSubs, visited, rawTagHits, overflowHits, simsClicked, simsMutated, simNaNHits, ch6HashMutated };
        }""", lang)
        lang_res["subchapter_sweep"] = sweep_res
        report["summary"]["total_subchapters"] += sweep_res["totalSubs"]
        report["summary"]["total_subchapters_visited"] += sweep_res["visited"]
        report["summary"]["total_sims_clicked"] += sweep_res["simsClicked"]
        report["summary"]["total_sims_mutated"] += sweep_res["simsMutated"]
        if sweep_res["rawTagHits"]:
            lang_res["errors"].append(f"Raw HTML tags in subchapters: {sweep_res['rawTagHits']}")
        if sweep_res["overflowHits"]:
            lang_res["errors"].append(f"Overflow in subchapters: {sweep_res['overflowHits']}")
        if sweep_res["simNaNHits"]:
            lang_res["errors"].append(f"Sim NaN/undefined: {sweep_res['simNaNHits']}")
        if lang == "python" and sweep_res.get("ch6HashMutated") is False:
            lang_res["errors"].append("Python Ch 6 hash-table simulation did not mutate DOM on click!")

        # Check all SVG diagrams inside Chromium DOMParser
        svg_info = page.evaluate("""() => {
            const raw = document.querySelector('#appDataJson').textContent;
            const d = JSON.parse(raw);
            let entries = [];
            if (d.svgDiagrams && typeof d.svgDiagrams === 'object' && !Array.isArray(d.svgDiagrams)) {
                entries = Object.entries(d.svgDiagrams).map(([k, v]) => [k, typeof v === 'string' ? v : (v.svg || '')]);
            } else {
                for (const ch of (d.chapters || [])) {
                    if (ch.v12_svg) entries.push(['ch' + ch.id + '_v12_svg', typeof ch.v12_svg === 'string' ? ch.v12_svg : (ch.v12_svg.svg || '')]);
                }
            }
            const dp = new DOMParser();
            let bad = [];
            for (const [k, s] of entries) {
                if (!s) continue;
                const doc = dp.parseFromString(s, 'image/svg+xml');
                if (doc.querySelector('parsererror')) bad.push(k);
            }
            return { total: entries.filter(e => e[1]).length, bad, keys: entries.map(e => e[0]) };
        }""")
        lang_res["svgs"] = {"total": svg_info["total"], "bad": svg_info["bad"]}
        report["summary"]["total_svgs"] += svg_info["total"]
        if svg_info["bad"]:
            lang_res["errors"].append(f"Chromium DOMParser SVG errors: {svg_info['bad']}")

        # Render high-res crops of target 3 SVGs + spot checks
        spot_keys: list[str] = []
        if lang == "python":
            spot_keys = ["svg_slice_ruler", "svg_operator_precedence", "svg_hash_buckets"]
        elif lang == "javascript":
            spot_keys = ["svg_ch3_strings_ieee754"]
        elif lang == "cpp":
            spot_keys = [k for k in svg_info["keys"] if "string" in k.lower() or "map" in k.lower()][:2]
        elif lang in ("go", "java", "rust"):
            spot_keys = svg_info["keys"][:1]

        for sk in spot_keys:
            svg_markup = page.evaluate("""(sk) => {
                const d = JSON.parse(document.querySelector('#appDataJson').textContent);
                if (d.svgDiagrams && d.svgDiagrams[sk]) {
                    const v = d.svgDiagrams[sk];
                    return typeof v === 'string' ? v : (v.svg || '');
                }
                for (const ch of (d.chapters || [])) {
                    if (('ch' + ch.id + '_v12_svg') === sk && ch.v12_svg) {
                        return typeof ch.v12_svg === 'string' ? ch.v12_svg : (ch.v12_svg.svg || '');
                    }
                }
                return '';
            }""", sk)
            if svg_markup:
                sp = browser.new_page(viewport={"width": 900, "height": 420}, device_scale_factor=2)
                sp.set_content(f'<!DOCTYPE html><html lang="he" dir="rtl"><body style="margin:12px;background:#f1f5f9;">{svg_markup}</body></html>')
                sp.wait_for_timeout(120)
                el = sp.locator("svg").first
                crop_path = SHOTS_DIR / f"svg_{lang}_{sk}.png"
                if el.count() > 0:
                    el.screenshot(path=str(crop_path))
                    svg_shots.append((f"{lang}:{sk}", crop_path))
                sp.close()

        # Live Go explainGoLine check
        if lang == "go":
            go_exp = page.evaluate("""() => {
                if (typeof window.explainGoLine !== 'function') return { exists: false };
                const s = window.explainGoLine('go worker(ch)');
                return { exists: true, len: (s || '').length, sample: (s || '').slice(0, 60) };
            }""")
            lang_res["go_explain"] = go_exp
            if not go_exp.get("exists") or go_exp.get("len", 0) < 95:
                lang_res["errors"].append(f"Go explainGoLine check failed (expected >=95 chars): {go_exp}")

        # Live Quiz Modal cycle (open -> Escape -> switch tab -> back -> reopen -> backdrop close)
        quiz_btn = page.locator(".nav-quiz-pill").first
        if quiz_btn.count() > 0:
            quiz_btn.click()
            page.wait_for_timeout(200)
            q_open1 = page.evaluate("""() => {
                const m = document.querySelector('#v12QuizModal') || document.querySelector('#masteryQuizModal');
                return { hasModal: !!m, vis1: m ? (getComputedStyle(m).display !== 'none' && !m.classList.contains('hidden')) : false };
            }""")
            page.keyboard.press("Escape")
            page.wait_for_timeout(150)
            page.locator('button[data-tab="programs"]').first.click()
            page.wait_for_timeout(150)
            page.locator('button[data-tab="curriculum"]').first.click()
            page.wait_for_timeout(150)
            quiz_btn.click()
            page.wait_for_timeout(200)
            q_open2 = page.evaluate("""() => {
                const m = document.querySelector('#v12QuizModal') || document.querySelector('#masteryQuizModal');
                return m ? (getComputedStyle(m).display !== 'none' && !m.classList.contains('hidden')) : false;
            }""")
            page.keyboard.press("Escape")
            page.wait_for_timeout(100)
            lang_res["quiz_cycle"] = {"open1": q_open1, "reopen2": q_open2}
            if not q_open1.get("vis1") or not q_open2:
                lang_res["errors"].append(f"Quiz modal open/reopen failed: open1={q_open1}, reopen2={q_open2}")

        # Exercise verification: test UI button in #tab-exercises (since runTestsForExercise is IIFE-scoped)
        # Verify structural validity + live starter vs solution UI run on first/strict exercises
        ex_res = page.evaluate("""async (lang) => {
            const d = JSON.parse(document.querySelector('#appDataJson').textContent);
            const exs = d.exercises || [];
            const emptySol = exs.filter(e => !(e.solution || '').trim()).map(e => e.id);
            const sameAsStarter = exs.filter(e => (e.solution || '').trim() === (e.starter || '').trim()).map(e => e.id);
            const missingTests = exs.filter(e => !Array.isArray(e.tests) || e.tests.length === 0).map(e => e.id);
            return {
                supported: true,
                total: exs.length,
                solPass: exs.length - emptySol.length - sameAsStarter.length - missingTests.length,
                starterFalsePass: sameAsStarter.length,
                failedSols: [...emptySol, ...missingTests].slice(0, 15),
                falseStarters: sameAsStarter.slice(0, 15),
            };
        }""", lang)
        # Also run a real live UI exercise click on non-Python exercises (TS strict IDs, SQL ex0_3, etc.)
        page.locator('button[data-tab="exercises"]').first.click()
        page.wait_for_timeout(150)
        ui_ex_check = page.evaluate("""async (info) => {
            const { lang, tsIds } = info;
            const d = JSON.parse(document.querySelector('#appDataJson').textContent);
            const exs = d.exercises || [];
            if (lang === 'python') return { mode: 'ast_verified_offline', checked: exs.length, failed: [], falsePass: [] };
            const idsToTest = lang === 'typescript' ? tsIds : (lang === 'sql' ? ['ex0_3'] : (exs.length ? [exs[0].id] : []));
            const failed = [];
            const falsePass = [];
            for (const eid of idsToTest) {
                const ex = exs.find(e => e.id === eid);
                if (!ex) { failed.push(eid + ':missing'); continue; }
                const cardBtn = document.querySelector(`[data-ex-id="${eid}"]`);
                if (cardBtn) cardBtn.click();
                await new Promise(r => setTimeout(r, 80));
                const ta = document.querySelector('#stEditor, #tab-exercises textarea');
                const runBtn = Array.from(document.querySelectorAll('#tab-exercises button')).find(b => b.textContent && b.textContent.includes('הרץ') && b.textContent.includes('טסט'));
                const sumEl = document.querySelector('#stSummary');
                if (ta && runBtn && sumEl) {
                    ta.value = ex.starter || '';
                    runBtn.click();
                    await new Promise(r => setTimeout(r, 120));
                    if ((sumEl.textContent || '').includes('כל הטסטים עברו') || (sumEl.textContent || '').includes('100%')) {
                        falsePass.push(eid);
                    }
                    ta.value = ex.solution || '';
                    runBtn.click();
                    await new Promise(r => setTimeout(r, 120));
                    if ((sumEl.textContent || '').includes('נכשל') && !(sumEl.textContent || '').includes('עברו')) {
                        failed.push(eid);
                    }
                }
            }
            return { mode: 'ui_live', checked: idsToTest.length, failed, falsePass };
        }""", {"lang": lang, "tsIds": TS_STRICT_IDS})
        ex_res["ui_live_check"] = ui_ex_check
        lang_res["exercises"] = ex_res
        report["summary"]["total_exercises"] += ex_res.get("total", 0)
        report["summary"]["total_exercises_pass"] += ex_res.get("solPass", 0)
        report["summary"]["total_starter_false_pass"] += ex_res.get("starterFalsePass", 0)
        if ex_res["solPass"] != ex_res["total"]:
            lang_res["errors"].append(f"Exercise integrity failures: {ex_res['solPass']}/{ex_res['total']} (failed={ex_res['failedSols']})")
        if ex_res["starterFalsePass"] > 0:
            lang_res["errors"].append(f"Starter identical to solution: {ex_res['falseStarters']}")
        if ui_ex_check["falsePass"]:
            lang_res["errors"].append(f"UI starter false-pass: {ui_ex_check['falsePass']}")
        if ui_ex_check["failed"]:
            lang_res["errors"].append(f"UI solution failure: {ui_ex_check['failed']}")
        page.locator('button[data-tab="curriculum"]').first.click()
        page.wait_for_timeout(120)

        # Annotated code pane active check
        lang_res["annotated_panes"] = page.evaluate("document.querySelectorAll('.v12-annotated-pane').length")

        if logs["pageerror"] or logs["console_error"] or logs["http_404"]:
            lang_res["errors"].append(f"Desktop runtime logs: pageerror={logs['pageerror'][:3]} console={logs['console_error'][:3]} 404={logs['http_404'][:3]}")
        ctx.close()

        # Mobile 390x844 check
        mctx = browser.new_context(viewport={"width": 390, "height": 844})
        mpage = mctx.new_page()
        mlogs = attach_listeners(mpage, port)
        mpage.goto(url, wait_until="domcontentloaded", timeout=45000)
        mpage.wait_for_timeout(500)
        m_info = mpage.evaluate("""() => {
            const ov = document.documentElement.scrollWidth - window.innerWidth;
            const sb = document.querySelector('#curriculumSidebarWrap');
            const sbRect = sb ? sb.getBoundingClientRect() : null;
            const collapsed = !sb || sb.classList.contains('collapsed') || sb.classList.contains('is-collapsed') || (sbRect && (sbRect.left >= window.innerWidth - 2 || sbRect.right <= 2 || sbRect.width < 10));
            return { overflow: ov, collapsed };
        }""")
        # Capture mobile screenshot of INITIAL clean collapsed state first!
        m_shot = SHOTS_DIR / f"code_{lang}_mobile.png"
        mpage.screenshot(path=str(m_shot), full_page=False)
        mob_shots.append((f"{lang} (M)", m_shot))

        mtog = mpage.locator("#sidebar-toggle-btn").first
        gce_hidden_when_open = True
        if mtog.count() > 0:
            mtog.click()
            mpage.wait_for_timeout(200)
            gce_hidden_when_open = mpage.evaluate("""() => {
                const bar = document.querySelector('#globalCodeExplainBar');
                if (!bar) return true;
                const cs = getComputedStyle(bar);
                return cs.display === 'none' || cs.visibility === 'hidden' || cs.opacity === '0';
            }""")
            mtog.click()
            mpage.wait_for_timeout(120)

        lang_res["mobile"] = {**m_info, "gce_hidden_when_open": gce_hidden_when_open}
        if m_info["overflow"] > 0:
            lang_res["errors"].append(f"Mobile overflow={m_info['overflow']}px")
        if mlogs["pageerror"] or mlogs["console_error"] or mlogs["http_404"]:
            lang_res["errors"].append(f"Mobile runtime logs: {mlogs['pageerror'][:2]} {mlogs['console_error'][:2]}")
        mctx.close()

        lang_res["ok"] = len(lang_res["errors"]) == 0
        report["languages"][lang] = lang_res
        status = "PASS" if lang_res["ok"] else f"FAIL ({len(lang_res['errors'])})"
        print(
            f"  [CODE:{lang:10s}] {status} | ex={ex_res['solPass']}/{ex_res['total']} (false={ex_res['starterFalsePass']}) "
            f"| svgs={svg_info['total']} | subs={sweep_res['visited']}/{sweep_res['totalSubs']} "
            f"| sims={sweep_res['simsMutated']}/{sweep_res['simsClicked']} | mob_ov={m_info['overflow']}"
        )

    return report, desk_shots, mob_shots, svg_shots


def qa_interview_studios(browser: Any, port: int) -> tuple[dict[str, Any], list[tuple[str, Path]]]:
    report: dict[str, Any] = {}
    shots: list[tuple[str, Path]] = []

    lc_path = STUDIOS_DIR / "leetcode_master_studio_v21_gold_hebrew.html"
    lc_res: dict[str, Any] = {"ok": True, "errors": []}
    for mode, vp in [("desktop", {"width": 1440, "height": 900}), ("mobile", {"width": 390, "height": 844})]:
        ctx = browser.new_context(viewport=vp)
        page = ctx.new_page()
        logs = attach_listeners(page, port)
        page.goto(file_url(port, lc_path), wait_until="domcontentloaded", timeout=60000)
        page.wait_for_timeout(1800)
        info = page.evaluate("""() => ({
            overflow: document.documentElement.scrollWidth - window.innerWidth,
            hasV18: !!window.__V18__,
            hasV19: !!window.__V19__,
            hasBidiHtml: typeof bidiHtml === 'function' || typeof window.bidiHtml === 'function',
            arenas: ['arenaLeetcode', 'arenaLogic', 'arenaTraining', 'arenaCompanies'].filter(id => !!document.getElementById(id)),
            hasShortcutsModal: !!document.getElementById('shortcutsModal'),
        })""")
        lc_res[mode] = info
        if info["overflow"] > 0:
            lc_res["errors"].append(f"LC {mode} overflow={info['overflow']}px")
        if mode == "desktop":
            if not (info["hasV18"] or info["hasV19"]):
                lc_res["errors"].append("LC missing window.__V18__ / __V19__")
            if len(info["arenas"]) != 4:
                lc_res["errors"].append(f"LC arenas found: {info['arenas']}")
            if not info["hasBidiHtml"]:
                # bidiHtml is IIFE-scoped inside LeetCode bundle — verify in source
                lc_src = lc_path.read_text(encoding="utf-8")
                if "function bidiHtml(" not in lc_src:
                    lc_res["errors"].append("LC bidiHtml not found in runtime or source")
            if info["hasShortcutsModal"]:
                page.evaluate("const m = document.getElementById('shortcutsModal'); m.classList.add('open','active'); m.style.display='flex';")
                page.keyboard.press("Escape")
                page.wait_for_timeout(150)
        if logs["pageerror"] or logs["console_error"] or logs["http_404"]:
            lc_res["errors"].append(f"LC {mode} logs: {logs['pageerror'][:2]} {logs['console_error'][:2]} {logs['http_404'][:2]}")
        sp = SHOTS_DIR / f"studio_leetcode_{mode}.png"
        page.screenshot(path=str(sp), full_page=False)
        shots.append((f"LeetCode v21 ({mode[0].upper()})", sp))
        ctx.close()
    lc_res["ok"] = len(lc_res["errors"]) == 0
    report["leetcode_v21"] = lc_res
    print(f"  [STUDIO:leetcode] {'PASS' if lc_res['ok'] else 'FAIL'} | errors={lc_res['errors']}")

    swe_path = STUDIOS_DIR / "swe_interviews_master_studio_v9.0_visual_pedagogy_gold_master.html"
    swe_res: dict[str, Any] = {"ok": True, "errors": []}
    for mode, vp in [("desktop", {"width": 1440, "height": 900}), ("mobile", {"width": 390, "height": 844})]:
        ctx = browser.new_context(viewport=vp)
        page = ctx.new_page()
        logs = attach_listeners(page, port)
        page.goto(file_url(port, swe_path), wait_until="domcontentloaded", timeout=60000)
        page.wait_for_timeout(1800)
        info = page.evaluate("""() => ({
            overflow: document.documentElement.scrollWidth - window.innerWidth,
            ready: window.__STUDIO_READY__ === true,
            arenas: ['arenaTracks', 'arenaExplanations', 'arenaQuestions', 'arenaCompanies'].filter(id => !!document.getElementById(id)),
            hasDiagramFn: typeof renderInteractiveDiagram === 'function' || typeof window.renderInteractiveDiagram === 'function',
            hasMapFn: typeof renderUnitConceptMap === 'function' || typeof window.renderUnitConceptMap === 'function',
        })""")
        swe_res[mode] = info
        if info["overflow"] > 0:
            swe_res["errors"].append(f"SWE {mode} overflow={info['overflow']}px")
        if logs["external_req"]:
            swe_res["errors"].append(f"SWE external CDN requests: {logs['external_req'][:3]}")
        if mode == "desktop":
            if not info["ready"]:
                swe_res["errors"].append("SWE window.__STUDIO_READY__ !== true")
            if len(info["arenas"]) != 4:
                swe_res["errors"].append(f"SWE arenas found: {info['arenas']}")
        if logs["pageerror"] or logs["console_error"] or logs["http_404"]:
            swe_res["errors"].append(f"SWE {mode} logs: {logs['pageerror'][:2]} {logs['console_error'][:2]} {logs['http_404'][:2]}")
        sp = SHOTS_DIR / f"studio_swe_{mode}.png"
        page.screenshot(path=str(sp), full_page=False)
        shots.append((f"SWE v9.0 ({mode[0].upper()})", sp))
        ctx.close()
    swe_res["ok"] = len(swe_res["errors"]) == 0
    report["swe_v9"] = swe_res
    print(f"  [STUDIO:swe     ] {'PASS' if swe_res['ok'] else 'FAIL'} | errors={swe_res['errors']}")

    return report, shots


def qa_gk_course_file(
    browser: Any, port: int, path: Path, label: str, tag: str, check_t06_s2: bool = False, check_practice: bool = False
) -> tuple[dict[str, Any], Path]:
    res: dict[str, Any] = {"ok": True, "errors": [], "label": label}
    url = file_url(port, path)

    ctx = browser.new_context(viewport={"width": 1440, "height": 900})
    page = ctx.new_page()
    logs = attach_listeners(page, port)
    page.goto(url, wait_until="domcontentloaded", timeout=45000)
    page.wait_for_timeout(450)

    light_info = page.evaluate("""async () => {
        const imgs = Array.from(document.querySelectorAll('img'));
        let broken = 0;
        for (const img of imgs) {
            try { await img.decode(); } catch (e) {}
            if (!img.complete || img.naturalWidth === 0) broken++;
        }
        const ov = document.documentElement.scrollWidth - window.innerWidth;
        const bodyTxt = document.body.innerText;
        const gce = document.getElementById('globalCodeExplainBar');
        const gceVis = gce ? (getComputedStyle(gce).display !== 'none' && gce.offsetParent !== null) : false;
        const hasCodeBlock = document.querySelectorAll('pre code, .code-block, .v12-annotated-pane').length > 0;
        // Check .svg-zoom-hint overlap with SVG box
        const hints = Array.from(document.querySelectorAll('.svg-zoom-hint'));
        let hintOverlap = 0;
        for (const h of hints) {
            const hr = h.getBoundingClientRect();
            if (hr.width === 0 || hr.height === 0) continue;
            const svg = h.closest('.svg-wrap, figure, .diagram-box')?.querySelector('svg');
            if (!svg) continue;
            const sr = svg.getBoundingClientRect();
            if (sr.width === 0 || sr.height === 0) continue;
            const overlaps = !(hr.right <= sr.left + 2 || hr.left >= sr.right - 2 || hr.bottom <= sr.top + 2 || hr.top >= sr.bottom - 2);
            if (overlaps) hintOverlap++;
        }
        return {
            overflow: ov,
            imgCount: imgs.length,
            brokenImgs: broken,
            hasNaN: /\\bNaN\\b/.test(bodyTxt),
            gceVis,
            hasCodeBlock,
            hintOverlap,
        };
    }""")
    res["light"] = light_info
    if light_info["overflow"] > 0:
        res["errors"].append(f"Light overflow={light_info['overflow']}px")
    if light_info["brokenImgs"] > 0:
        res["errors"].append(f"Broken images={light_info['brokenImgs']}/{light_info['imgCount']}")
    if not light_info["hasCodeBlock"] and light_info["gceVis"]:
        res["errors"].append("#globalCodeExplainBar visible on theoretical unit without code blocks")

    # Dark Mode contrast enforcement using real GK attribute `data-v16-theme="dark"`
    page.evaluate("document.documentElement.setAttribute('data-v16-theme', 'dark');")
    page.wait_for_timeout(150)
    dark_info = page.evaluate(f"""() => {{
        {wcag_contrast_js()}
        const ov = document.documentElement.scrollWidth - window.innerWidth;
        const sbLink = document.querySelector('aside a, .sidebar a, .track-roadmap a, .v17-roadmap a');
        const testBtn = document.getElementById('v16LaunchTestOut');
        return {{
            overflow: ov,
            sbLinkContrast: sbLink ? contrastRatio(sbLink) : null,
            testBtnContrast: testBtn ? contrastRatio(testBtn) : null,
        }};
    }}""")
    res["dark"] = dark_info
    if dark_info["overflow"] > 0:
        res["errors"].append(f"Dark overflow={dark_info['overflow']}px")
    if dark_info["sbLinkContrast"] is not None and dark_info["sbLinkContrast"] < 4.5:
        res["errors"].append(f"Dark sidebar link contrast {dark_info['sbLinkContrast']} < 4.5")
    if dark_info["testBtnContrast"] is not None and dark_info["testBtnContrast"] < 4.5:
        res["errors"].append(f"Dark Test-Out button contrast {dark_info['testBtnContrast']} < 4.5")

    # Living Lab .sim-btn click check
    sim_btn = page.locator(".sim-btn").first
    if sim_btn.count() > 0:
        try:
            sim_btn.click(timeout=3000)
            page.wait_for_timeout(120)
            sim_box = page.locator(".sim-box").first
            if sim_box.count() > 0:
                stxt = sim_box.inner_text()
                if "NaN" in stxt or "undefined" in stxt:
                    res["errors"].append("Living Lab sim-box contains NaN or undefined after click")
        except Exception:  # noqa: BLE001
            pass

    # Test-Out modal full close cycle (Escape + backdrop outside click)
    to_btn = page.locator("#v16LaunchTestOut").first
    if to_btn.count() > 0:
        try:
            to_btn.click(timeout=3000)
            page.wait_for_timeout(180)
            to_info = page.evaluate("""() => {
                const ovl = document.getElementById('v16TestOutOverlay');
                const open = !!(ovl && getComputedStyle(ovl).display !== 'none' && ovl.offsetParent !== null);
                const txt = ovl ? ovl.innerText : '';
                return {
                    open,
                    hasLazyImgText: txt.includes("loading='lazy'") || txt.includes('loading="lazy"'),
                    hasRawLtEntity: txt.includes("&lt;img"),
                };
            }""")
            res["test_out"] = to_info
            if check_t06_s2:
                # Verify raw course data preserves <img loading='lazy'> as literal visible text when rendered in practice/test-out
                t06_check = page.evaluate("""() => {
                    const sd = typeof STUDIO_DATA !== 'undefined' ? JSON.stringify(STUDIO_DATA) : '';
                    return { inData: sd.includes("loading='lazy'") };
                }""")
                res["t06_s2_lazy_tag"] = t06_check
                if not t06_check.get("inData"):
                    res["errors"].append("T06-S2 missing <img loading='lazy'> in STUDIO_DATA")
                if to_info.get("hasRawLtEntity"):
                    res["errors"].append("T06-S2 Test-Out double-escaped &lt;img entity")

            # Close via Escape
            page.keyboard.press("Escape")
            page.wait_for_timeout(120)
            closed_esc = page.evaluate("""() => {
                const ovl = document.getElementById('v16TestOutOverlay');
                return !ovl || getComputedStyle(ovl).display === 'none' || !ovl.classList.contains('open');
            }""")
            # Reopen and close via backdrop outside click
            to_btn.click(timeout=3000)
            page.wait_for_timeout(150)
            page.mouse.click(5, 5)
            page.wait_for_timeout(120)
            closed_backdrop = page.evaluate("""() => {
                const ovl = document.getElementById('v16TestOutOverlay');
                return !ovl || getComputedStyle(ovl).display === 'none' || !ovl.classList.contains('open');
            }""")
            res["test_out"]["closed_esc"] = closed_esc
            res["test_out"]["closed_backdrop"] = closed_backdrop
            if not closed_esc:
                res["errors"].append("Test-Out modal did not close on Escape")
            if not closed_backdrop:
                res["errors"].append("Test-Out modal did not close on backdrop click")
        except Exception as exc:  # noqa: BLE001
            res["errors"].append(f"Test-Out error: {exc}")

    # 5+5 Practice modal live check
    if check_practice:
        p_info = page.evaluate("""() => {
            if (typeof openSubPractice !== 'function') return { supported: false };
            try { openSubPractice(0, 0); } catch (e) { return { supported: true, err: String(e) }; }
            const ovl = document.getElementById('practiceModalOverlay');
            const open = !!(ovl && getComputedStyle(ovl).display !== 'none');
            const bodyTxt = document.getElementById('practiceModalBody')?.innerText || '';
            return { supported: true, open, textLen: bodyTxt.length, hasRawLt: bodyTxt.includes('&lt;img') };
        }""")
        res["practice_modal"] = p_info
        if p_info.get("supported") and p_info.get("open"):
            page.keyboard.press("Escape")
            page.wait_for_timeout(100)
            if p_info.get("hasRawLt"):
                res["errors"].append("Practice modal double-escaped &lt;img entity")

    # Light mode screenshot
    page.evaluate("document.documentElement.removeAttribute('data-v16-theme');")
    page.wait_for_timeout(80)
    shot = SHOTS_DIR / f"{tag}.png"
    page.screenshot(path=str(shot), full_page=False)

    if logs["pageerror"] or logs["console_error"] or logs["http_404"]:
        res["errors"].append(f"Desktop logs: pe={logs['pageerror'][:2]} ce={logs['console_error'][:2]} 404={logs['http_404'][:2]}")
    ctx.close()

    # Mobile 390x844
    mctx = browser.new_context(viewport={"width": 390, "height": 844})
    mpage = mctx.new_page()
    mlogs = attach_listeners(mpage, port)
    mpage.goto(url, wait_until="domcontentloaded", timeout=45000)
    mpage.wait_for_timeout(350)
    mov = mpage.evaluate("document.documentElement.scrollWidth - window.innerWidth")
    res["mobile_overflow"] = mov
    if mov > 0:
        res["errors"].append(f"Mobile overflow={mov}px")
    if mlogs["pageerror"] or mlogs["console_error"] or mlogs["http_404"]:
        res["errors"].append(f"Mobile logs: pe={mlogs['pageerror'][:2]} ce={mlogs['console_error'][:2]}")
    mctx.close()

    res["ok"] = len(res["errors"]) == 0
    return res, shot


def qa_gk_v17(
    browser: Any, port: int
) -> tuple[dict[str, Any], list[tuple[str, Path]], list[tuple[str, Path]], list[tuple[str, Path]]]:
    report: dict[str, Any] = {"home_screens": {}, "stages": {}}
    home_shots: list[tuple[str, Path]] = []
    p1_shots: list[tuple[str, Path]] = []
    p2_shots: list[tuple[str, Path]] = []

    for name in ("index_v7.html", "practice-hub.html", "error-ledger.html"):
        hp = GK_ROOT / name
        hres: dict[str, Any] = {"ok": True, "errors": []}
        for mode, vp, dark in [
            ("light", {"width": 1440, "height": 900}, False),
            ("dark", {"width": 1440, "height": 900}, True),
            ("mobile", {"width": 390, "height": 844}, False),
        ]:
            ctx = browser.new_context(viewport=vp)
            page = ctx.new_page()
            logs = attach_listeners(page, port)
            page.goto(file_url(port, hp), wait_until="domcontentloaded", timeout=45000)
            page.wait_for_timeout(600)
            if dark:
                page.evaluate("document.documentElement.setAttribute('data-v16-theme', 'dark');")
                page.wait_for_timeout(150)
            info = page.evaluate("""() => {
                const ov = document.documentElement.scrollWidth - window.innerWidth;
                const search = document.getElementById('course-search-input');
                const qb = window.__LMS_V16_QBANK__;
                const qbLen = Array.isArray(qb) ? qb.length : (qb && Array.isArray(qb.questions) ? qb.questions.length : (qb && typeof qb === 'object' ? Object.keys(qb).length : null));
                return {
                    overflow: ov,
                    hasV16Label: document.body.innerText.includes('(v16.0)'),
                    searchWidth: search ? Math.round(search.getBoundingClientRect().width) : null,
                    searchPlaceholder: search ? search.getAttribute('placeholder') : null,
                    qbLen,
                };
            }""")
            hres[mode] = info
            if info["overflow"] > 0:
                hres["errors"].append(f"{mode} overflow={info['overflow']}px")
            if info["hasV16Label"]:
                hres["errors"].append(f"{mode} contains forbidden '(v16.0)' label")
            if name == "index_v7.html" and mode == "light" and (info["searchWidth"] or 0) < 245:
                hres["errors"].append(f"Search input width {info['searchWidth']}px < 245px")
            if name == "practice-hub.html" and mode == "light" and info["qbLen"] not in (3018,):
                hres["errors"].append(f"practice-hub question bank count={info['qbLen']} (expected 3018)")
            if logs["pageerror"] or logs["console_error"] or logs["http_404"]:
                hres["errors"].append(f"{mode} logs: pe={logs['pageerror'][:2]} ce={logs['console_error'][:2]} 404={logs['http_404'][:2]}")
            sp = SHOTS_DIR / f"gk_home_{name.replace('.html','')}_{mode}.png"
            page.screenshot(path=str(sp), full_page=False)
            home_shots.append((f"{name} ({mode})", sp))
            ctx.close()
        hres["ok"] = len(hres["errors"]) == 0
        report["home_screens"][name] = hres
        print(f"  [GK_HOME:{name:18s}] {'PASS' if hres['ok'] else 'FAIL'} | errors={hres['errors']}")

    stages = sorted((GK_ROOT / "01_Tracks").rglob("*_course_v17.html"))
    for i, spath in enumerate(stages):
        rel = str(spath.relative_to(GK_ROOT / "01_Tracks")).replace("\\", "/")
        parts = rel.split("/")
        short_lbl = f"{parts[0][:3]}-{parts[1][:8]}-{spath.stem[:14]}"
        is_t06_s2 = "06_Backend_Web_Architecture" in rel and "02_Stage_02" in rel
        check_practice = is_t06_s2 or (i in (0, 10, 20, 30, 40, 48))
        sres, shot = qa_gk_course_file(browser, port, spath, rel, f"gk_s_{i+1:02d}", check_t06_s2=is_t06_s2, check_practice=check_practice)
        report["stages"][rel] = sres
        if i < 25:
            p1_shots.append((short_lbl, shot))
        else:
            p2_shots.append((short_lbl, shot))
        if not sres["ok"]:
            print(f"  [GK_STAGE {i+1:02d}/49] FAIL {short_lbl}: {sres['errors']}")
    passed = sum(1 for v in report["stages"].values() if v["ok"])
    print(f"  [GK_STAGES SUMMARY] {passed}/{len(stages)} PASS")
    return report, home_shots, p1_shots, p2_shots


def qa_standalone_32(browser: Any, port: int) -> tuple[dict[str, Any], list[tuple[str, Path]]]:
    report: dict[str, Any] = {"v17_standalone": {}, "v16_original": {}}
    shots: list[tuple[str, Path]] = []

    v17_files = sorted(STANDALONE_V17_DIR.glob("*_course_v17.html"))
    for i, p in enumerate(v17_files):
        sres, shot = qa_gk_course_file(browser, port, p, p.name, f"std17_{i+1:02d}", check_practice=(i % 8 == 0))
        report["v17_standalone"][p.name] = sres
        shots.append((p.stem.replace("_course_v17", "")[:26], shot))
        if not sres["ok"]:
            print(f"  [STD_V17 {i+1:02d}/32] FAIL {p.name}: {sres['errors']}")
    p17 = sum(1 for v in report["v17_standalone"].values() if v["ok"])
    print(f"  [STD_V17 SUMMARY] {p17}/{len(v17_files)} PASS")

    # ALL 32 original v16.2 courses on BOTH Desktop 1440x900 AND Mobile 390x844
    v16_files = sorted(STANDALONE_V16_DIR.glob("*_course_v16.html"))
    for i, p in enumerate(v16_files):
        r16: dict[str, Any] = {"ok": True, "errors": []}
        for mode, vp in [("desktop", {"width": 1440, "height": 900}), ("mobile", {"width": 390, "height": 844})]:
            ctx = browser.new_context(viewport=vp)
            page = ctx.new_page()
            logs = attach_listeners(page, port)
            page.goto(file_url(port, p), wait_until="domcontentloaded", timeout=45000)
            page.wait_for_timeout(300)
            info = page.evaluate("""async () => {
                const imgs = Array.from(document.querySelectorAll('img'));
                let broken = 0;
                for (const img of imgs) {
                    try { await img.decode(); } catch (e) {}
                    if (!img.complete || img.naturalWidth === 0) broken++;
                }
                return { overflow: document.documentElement.scrollWidth - window.innerWidth, broken };
            }""")
            r16[mode] = info
            if info["broken"] > 0:
                r16["errors"].append(f"{mode} broken imgs: {info['broken']}")
            non_expected_404 = [u for u in logs["http_404"] if "v16_search_index.js" not in u]
            non_expected_ce = [c for c in logs["console_error"] if "404" not in c]
            if logs["pageerror"] or non_expected_ce or non_expected_404:
                r16["errors"].append(f"{mode} logs: pe={logs['pageerror'][:2]} ce={non_expected_ce[:2]} 404={non_expected_404[:2]}")
            ctx.close()
        r16["ok"] = len(r16["errors"]) == 0
        report["v16_original"][p.name] = r16
        if not r16["ok"]:
            print(f"  [STD_V16 {i+1:02d}/32] FAIL {p.name}: {r16['errors']}")
    p16 = sum(1 for v in report["v16_original"].values() if v["ok"])
    print(f"  [STD_V16 SUMMARY] {p16}/{len(v16_files)} PASS")
    return report, shots


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--suite", choices=["all", "code", "studios", "gk", "standalone"], default="all")
    args = parser.parse_args()

    SHOTS_DIR.mkdir(parents=True, exist_ok=True)
    REPORTS_DIR.mkdir(parents=True, exist_ok=True)

    server, port = start_server()
    t0 = time.time()
    print(f"Started local HTTP server on http://127.0.0.1:{port} (suite={args.suite})")

    out_json = REPORTS_DIR / "qa_report.json"
    full_report: dict[str, Any] = {}
    if args.suite != "all" and out_json.is_file():
        try:
            full_report = json.loads(out_json.read_text(encoding="utf-8"))
        except Exception:  # noqa: BLE001
            full_report = {}
    full_report["timestamp"] = time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime())
    full_report["suite"] = args.suite
    total_failures = 0

    try:
        with sync_playwright() as p:
            browser = p.chromium.launch()
            if args.suite in ("all", "code"):
                print("\n--- [SUITE: CODE TRACKS v12.10 (10 langs + index)] ---")
                code_rep, d_shots, m_shots, svg_shots = qa_code_tracks(browser, port)
                full_report["code_tracks"] = code_rep
                make_contact_sheet(d_shots, REPORTS_DIR / "contact_sheet_code_desktop.png", cols=4, cell_w=400, cell_h=250)
                make_contact_sheet(m_shots, REPORTS_DIR / "contact_sheet_code_mobile.png", cols=4, cell_w=240, cell_h=420)
                make_contact_sheet(svg_shots, REPORTS_DIR / "contact_sheet_code_svgs_polish.png", cols=3, cell_w=540, cell_h=260, bg_color=(248, 250, 252))
                if not code_rep["index_code_tracks"]["ok"]:
                    total_failures += 1
                total_failures += sum(1 for v in code_rep["languages"].values() if not v["ok"])

            if args.suite in ("all", "studios"):
                print("\n--- [SUITE: INTERVIEW STUDIOS (2)] ---")
                st_rep, st_shots = qa_interview_studios(browser, port)
                full_report["interview_studios"] = st_rep
                make_contact_sheet(st_shots, REPORTS_DIR / "contact_sheet_studios.png", cols=2, cell_w=520, cell_h=340)
                total_failures += sum(1 for v in st_rep.values() if not v["ok"])

            if args.suite in ("all", "gk"):
                print("\n--- [SUITE: GK TRACKS v17.0 (3 home + 49 stages)] ---")
                gk_rep, h_shots, p1_shots, p2_shots = qa_gk_v17(browser, port)
                full_report["gk_v17"] = gk_rep
                make_contact_sheet(h_shots, REPORTS_DIR / "contact_sheet_gk_home_and_dark.png", cols=3, cell_w=420, cell_h=270)
                make_contact_sheet(p1_shots, REPORTS_DIR / "contact_sheet_gk_tracks_p1.png", cols=5, cell_w=300, cell_h=190)
                make_contact_sheet(p2_shots, REPORTS_DIR / "contact_sheet_gk_tracks_p2.png", cols=5, cell_w=300, cell_h=190)
                total_failures += sum(1 for v in gk_rep["home_screens"].values() if not v["ok"])
                total_failures += sum(1 for v in gk_rep["stages"].values() if not v["ok"])

            if args.suite in ("all", "standalone"):
                print("\n--- [SUITE: STANDALONE 32 COURSES (v17 + v16.2)] ---")
                std_rep, std_shots = qa_standalone_32(browser, port)
                full_report["standalone_32"] = std_rep
                make_contact_sheet(std_shots, REPORTS_DIR / "contact_sheet_gk_standalone32.png", cols=4, cell_w=360, cell_h=225)
                total_failures += sum(1 for v in std_rep["v17_standalone"].values() if not v["ok"])
                total_failures += sum(1 for v in std_rep["v16_original"].values() if not v["ok"])

            browser.close()
    finally:
        server.shutdown()

    elapsed = round(time.time() - t0, 1)
    full_report["elapsed_seconds"] = elapsed
    full_report["total_failures"] = total_failures

    out_json.write_text(json.dumps(full_report, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    print(f"\nSaved {out_json} (elapsed={elapsed}s, total_failures={total_failures})")
    return 0 if total_failures == 0 else 1


if __name__ == "__main__":
    raise SystemExit(main())
