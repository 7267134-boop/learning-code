/* ============================================================================
 * learning-theme-manager.js — Unified Theme Manager + Course Progress Hub
 * 100% Private Browser-Local Storage (localStorage) — Zero Backend / Zero Telemetry
 * Supports:
 *   - All 81 GK Courses (v17.0: 49 track stages + 32 standalone)
 *   - All 10 Programming Language Courses (v12.10)
 * Features:
 *   - Zero-FOUC Theme Manager (Normal / Dark / Reading)
 *   - Top-Sidebar 3-Part Rounded-Square Control Hub (#cp-control-hub)
 *     with hover sky/stars animation, forward-flow resume, and rising liquid wave
 *   - Continuous Zero-Jitter 360° Circular Progress Modal + autoMarkOnNext toggle
 *   - Standardized Symmetric 3-Column Footer:
 *     [→ הקודם] | [✓ נלמד · 🔖 לחזרה בהמשך · ○ לא נלמד] | [הבא ←]
 *   - Track Intro ("הצגת המסלול") bottom Next button -> Unit 1.1
 *   - Last Sub-Chapter Next button -> Next Stage in Track
 *   - Soft-Green (✓) / Soft-Amber (🔖) Sidebar Status Tints
 *   - Cross-origin sync summary (lc_global_progress_v1 + #lc_sync on return links)
 * ============================================================================ */
(function () {
  'use strict';

  var AUTH_SITE = 'https://all-the-courses.pages.dev';
  var THEME_KEY = 'site-theme';
  var GLOBAL_KEY = 'lc_global_progress_v1';

  // ==================== PART A: ZERO-FOUC THEME MANAGER ====================
  function getTheme() {
    try {
      var t = localStorage.getItem(THEME_KEY);
      if (t === 'dark' || t === 'reading' || t === 'normal') return t;
      var v16 = JSON.parse(localStorage.getItem('lms_v16_prefs') || '{}');
      if (v16.theme === 'dark') return 'dark';
      if (v16.theme === 'sepia') return 'reading';
    } catch (_) {}
    return 'normal';
  }

  function applyTheme(theme) {
    var d = document.documentElement;
    d.classList.remove('dark', 'cp-theme-dark', 'cp-theme-reading');
    if (theme === 'dark') {
      d.classList.add('dark', 'cp-theme-dark');
      d.setAttribute('data-v16-theme', 'dark');
    } else if (theme === 'reading') {
      d.classList.add('cp-theme-reading');
      d.setAttribute('data-v16-theme', 'sepia');
    } else {
      d.setAttribute('data-v16-theme', 'light');
    }
    try {
      localStorage.setItem(THEME_KEY, theme);
      var v16 = JSON.parse(localStorage.getItem('lms_v16_prefs') || '{}');
      v16.theme = theme === 'dark' ? 'dark' : (theme === 'reading' ? 'sepia' : 'light');
      localStorage.setItem('lms_v16_prefs', JSON.stringify(v16));
    } catch (_) {}
    updateThemeIcons(theme);
  }

  function updateThemeIcons(theme) {
    var icon = theme === 'dark' ? '🌙' : (theme === 'reading' ? '📖' : '☀️');
    var title = theme === 'dark' ? 'מצב כהה (לחץ למעבר למצב קריאה)'
              : (theme === 'reading' ? 'מצב קריאה (לחץ למעבר למצב רגיל)'
              : 'מצב בהיר (לחץ למעבר למצב כהה)');
    var btn = document.getElementById('cp-theme-toggle-btn');
    if (btn) { btn.textContent = icon; btn.title = title; }
  }

  window.cpToggleTheme = function () {
    var cur = getTheme();
    var next = cur === 'normal' ? 'dark' : (cur === 'dark' ? 'reading' : 'normal');
    applyTheme(next);
  };

  // Apply synchronously before first paint
  applyTheme(getTheme());

  // ==================== PART B: COURSE DETECTION & CONFIG ====================
  function detectCourse() {
    var p = (window.location.pathname || '').replace(/\\/g, '/');
    var stem = p.split('/').pop().replace(/\.html?$/i, '') || 'course';

    // Mode 1: GK Course (STUDIO_DATA)
    if (typeof window.STUDIO_DATA !== 'undefined' && window.STUDIO_DATA && Array.isArray(window.STUDIO_DATA.chapters)) {
      var ctx = (typeof window.V15_CTX !== 'undefined' && window.V15_CTX) ? window.V15_CTX : null;
      var slug = (ctx && ctx.slug) ? ctx.slug : stem.replace(/_course_v1[67]$/i, '');
      var trackId = (ctx && ctx.track_id) ? ctx.track_id : '';
      var courseId = trackId ? ('gk_' + trackId + '_' + slug) : ('gk_' + slug);
      var units = (window.STUDIO_DATA.chapters || []).map(function (ch, ci) {
        return {
          id: String(ci),
          index: ci,
          title: String(ch.title || ('פרק ' + (ci + 1))).replace(/<[^>]+>/g, '').trim(),
          tabs: (ch.subchapters || []).map(function (s, si) {
            return {
              id: ci + '_' + si,
              ci: ci,
              si: si,
              shortNum: (ci + 1) + '.' + (si + 1),
              label: String(s.title || ('תת-פרק ' + (ci + 1) + '.' + (si + 1))).replace(/<[^>]+>/g, '').trim()
            };
          })
        };
      });
      return {
        engine: 'gk',
        kind: 'career',
        courseId: courseId,
        slug: slug,
        trackId: trackId,
        title: (ctx && ctx.book_title_he) ? ctx.book_title_he : String(window.STUDIO_DATA.title || slug),
        pagePath: p.replace(/\.html?$/i, ''),
        ctx: ctx,
        units: units
      };
    }

    // Mode 2: Programming Language Code Track (appDataJson)
    var appEl = document.getElementById('appDataJson');
    if (appEl) {
      var data = null;
      try { data = JSON.parse(appEl.textContent || '{}'); } catch (_) {}
      if (data && Array.isArray(data.chapters)) {
        var langSlug = stem.replace(/_zero_to_100_mastery_v\d+_\d+$/i, '');
        var units2 = data.chapters.map(function (ch, ci) {
          var chId = typeof ch.id !== 'undefined' ? ch.id : ci;
          return {
            id: String(chId),
            index: ci,
            chId: chId,
            title: String(ch.title || ('פרק ' + (ci + 1))).replace(/<[^>]+>/g, '').trim(),
            tabs: (ch.subchapters || []).map(function (sc, si) {
              var cleanTitle = String(sc.heading || sc.title || '').replace(/<[^>]+>/g, '').replace(/^\d+\.\d+\s*/, '').trim();
              var badge = String(sc.num_badge || ((ci + 1) + '.' + (si + 1)));
              return {
                id: String(sc.id || (chId + '_' + si)),
                ci: ci,
                si: si,
                chId: chId,
                shortNum: badge,
                label: cleanTitle || ('שיעור ' + badge)
              };
            })
          };
        });
        return {
          engine: 'code',
          kind: 'lang',
          courseId: 'lang_' + langSlug,
          slug: langSlug,
          trackId: '',
          title: document.title.split('—')[0].trim() || langSlug,
          pagePath: p.replace(/\.html?$/i, ''),
          ctx: null,
          units: units2
        };
      }
    }
    return null;
  }

  // ==================== PART C: STATE & STORAGE ====================
  var CFG = null;
  var STORAGE_KEY = '';

  function loadState() {
    var def = { statuses: {}, lastVisited: null, settings: { autoMarkOnNext: true } };
    if (!STORAGE_KEY) return def;
    try {
      var raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return def;
      var p = JSON.parse(raw);
      return {
        statuses: (p && typeof p.statuses === 'object' && p.statuses) ? p.statuses : {},
        lastVisited: (p && p.lastVisited) ? p.lastVisited : null,
        settings: {
          autoMarkOnNext: (p && p.settings && typeof p.settings.autoMarkOnNext === 'boolean') ? p.settings.autoMarkOnNext : true
        }
      };
    } catch (_) { return def; }
  }

  function computeStats(st) {
    var total = 0, learned = 0, review = 0;
    var unitStats = CFG.units.map(function (u) {
      var uTot = u.tabs.length, uL = 0, uR = 0;
      u.tabs.forEach(function (t) {
        total++;
        var s = st.statuses[t.id];
        if (s === 'learned') { learned++; uL++; }
        else if (s === 'review') { review++; uR++; }
      });
      return { unit: u, total: uTot, learned: uL, review: uR, pct: uTot ? Math.round((uL / uTot) * 100) : 0 };
    });
    return {
      total: total,
      learned: learned,
      review: review,
      pct: total ? Math.round((learned / total) * 100) : 0,
      unitStats: unitStats
    };
  }

  function saveState(st) {
    if (!STORAGE_KEY) return;
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(st)); } catch (_) {}
    syncGlobalSummary(st);
  }

  function syncGlobalSummary(st) {
    if (!CFG) return;
    try {
      var g = JSON.parse(localStorage.getItem(GLOBAL_KEY) || '{}');
      if (!g.courses) g.courses = {};
      if (!g.lastByKind) g.lastByKind = {};
      var stats = computeStats(st);
      var lv = st.lastVisited;
      var hashSuffix = '';
      if (lv) {
        hashSuffix = CFG.engine === 'gk' ? ('#sub=' + lv.subId) : ('#sub=' + encodeURIComponent(lv.subId));
      }
      var fullHref = window.location.origin + CFG.pagePath + hashSuffix;
      var lastLabel = lv ? lv.shortLabel : (CFG.units[0] && CFG.units[0].tabs[0] ? ('פרק ' + CFG.units[0].tabs[0].shortNum) : '');

      // Store under canonical slug (merge highest progress if course appears in multiple tracks)
      var prev = g.courses[CFG.slug];
      var bestDone = prev && prev.done > stats.learned && prev.total === stats.total ? prev.done : stats.learned;
      var bestPct = stats.total ? Math.round((bestDone / stats.total) * 100) : 0;

      g.courses[CFG.slug] = {
        kind: CFG.kind,
        slug: CFG.slug,
        courseId: CFG.courseId,
        title: CFG.title,
        done: bestDone,
        total: stats.total,
        pct: bestPct,
        lastLabel: lastLabel,
        lastHref: fullHref,
        lastTs: Date.now()
      };
      if (lv) {
        g.lastByKind[CFG.kind] = {
          slug: CFG.slug,
          courseId: CFG.courseId,
          title: CFG.title,
          lastLabel: lastLabel,
          lastHref: fullHref,
          lastTs: Date.now()
        };
      }
      g.updatedAt = Date.now();
      localStorage.setItem(GLOBAL_KEY, JSON.stringify(g));
    } catch (_) {}
  }

  function getFlatTabs() {
    var out = [];
    CFG.units.forEach(function (u) {
      u.tabs.forEach(function (t) { out.push(t); });
    });
    return out;
  }

  function setStatus(subId, status) {
    var st = loadState();
    if (status === 'unlearned') {
      st.statuses[subId] = 'unlearned';
    } else if (status === 'learned' || status === 'review') {
      st.statuses[subId] = status;
    } else {
      delete st.statuses[subId];
    }
    saveState(st);
    refreshAllUI();
  }

  function autoMarkIfUntouched(subId) {
    if (!subId) return;
    var st = loadState();
    if (!st.settings || !st.settings.autoMarkOnNext) return;
    if (typeof st.statuses[subId] === 'undefined') {
      st.statuses[subId] = 'learned';
      saveState(st);
      refreshAllUI();
    }
  }

  function recordVisit(tabObj) {
    if (!tabObj) return;
    var st = loadState();
    st.lastVisited = {
      subId: tabObj.id,
      ci: tabObj.ci,
      si: tabObj.si,
      chId: tabObj.chId,
      shortNum: tabObj.shortNum,
      shortLabel: (CFG.engine === 'code' ? 'שיעור ' : 'פרק ') + tabObj.shortNum,
      title: tabObj.label,
      ts: Date.now()
    };
    saveState(st);
    updateControlHub();
  }

  function jumpToTab(tabObj) {
    if (!tabObj) return;
    recordVisit(tabObj);
    if (CFG.engine === 'gk' && typeof window.selectSub === 'function') {
      window.selectSub(tabObj.ci, tabObj.si);
      return;
    }
    if (CFG.engine === 'code') {
      if (typeof window.jumpToSubchapter === 'function') {
        window.jumpToSubchapter(tabObj.chId, tabObj.id);
      } else {
        if (typeof window.selectChapter === 'function') window.selectChapter(tabObj.chId);
        else if (typeof window.renderChapter === 'function') window.renderChapter(tabObj.chId);
        setTimeout(function () {
          var el = document.getElementById(tabObj.id);
          if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }, 70);
      }
      setTimeout(refreshAllUI, 120);
    }
  }

  function esc(s) {
    return String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  // ==================== PART D: STYLES (EXACT 3-PART HUB + MODAL + 3-COL FOOTER) ====================
  function injectStyles() {
    if (document.getElementById('cp-unified-styles')) return;
    var style = document.createElement('style');
    style.id = 'cp-unified-styles';
    style.textContent = [
      '/* Hide legacy single complete bar & old floating Aa/Search dock */',
      '#v16CompleteBar, .v16-complete-bar, #v16ToolbarDock, #v16AaPopover, #v16CmdOverlay { display: none !important; }',

      '/* Reading Mode Sepia Support for Code Tracks */',
      'html.cp-theme-reading body { background: #f4ede1 !important; color: #2c241b !important; }',
      'html.cp-theme-reading .subchapter-card, html.cp-theme-reading .glass-panel, html.cp-theme-reading .sidebar-panel { background: #fbf6ec !important; border-color: #dfd3be !important; }',

      '/* 3-Part Rounded-Square Control Hub inside Sidebar Top */',
      '#cp-control-hub {',
      '  width: 100%; max-width: 240px; margin: 0 auto 0.85rem auto; direction: rtl;',
      '  border-radius: 22px; background: rgba(255, 255, 255, 0.9);',
      '  backdrop-filter: blur(14px); -webkit-backdrop-filter: blur(14px);',
      '  border: 1.5px solid rgba(148, 163, 184, 0.45);',
      '  box-shadow: 0 8px 22px rgba(15, 23, 42, 0.1), inset 0 1px 0 rgba(255, 255, 255, 0.95);',
      '  overflow: hidden; display: flex; flex-direction: column;',
      '  transition: transform 0.25s cubic-bezier(0.22,1,0.36,1), box-shadow 0.25s ease;',
      '  font-family: inherit; user-select: none;',
      '}',
      'html.dark #cp-control-hub, html[data-v16-theme="dark"] #cp-control-hub {',
      '  background: rgba(22, 27, 34, 0.92); border-color: rgba(148, 163, 184, 0.28);',
      '  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.35);',
      '}',
      '#cp-control-hub:hover { transform: translateY(-1px); box-shadow: 0 12px 28px rgba(2, 132, 199, 0.18); }',
      '.cp-hub-top {',
      '  display: grid; grid-template-columns: 52px 1fr; align-items: stretch; min-height: 54px;',
      '  border-bottom: 1px solid rgba(186, 230, 253, 0.75); background: rgba(255, 255, 255, 0.55);',
      '}',
      'html.dark .cp-hub-top, html[data-v16-theme="dark"] .cp-hub-top { background: rgba(30, 41, 59, 0.65); border-color: rgba(148,163,184,0.22); }',
      '#cp-hub-theme-slot {',
      '  position: relative; overflow: hidden; display: flex; align-items: center; justify-content: center;',
      '  border-left: 1px solid rgba(186, 230, 253, 0.75); background: rgba(255, 255, 255, 0.7);',
      '}',
      'html.dark #cp-hub-theme-slot, html[data-v16-theme="dark"] #cp-hub-theme-slot { background: rgba(15, 23, 42, 0.7); border-color: rgba(148,163,184,0.22); }',
      '.cp-theme-sky-bg {',
      '  position: absolute; inset: 0; z-index: 0; opacity: 0; pointer-events: none;',
      '  background: linear-gradient(180deg, #bae6fd 0%, #fef08a 18%, #fdba74 34%, #818cf8 52%, #1e293b 68%, #fde68a 86%, #bae6fd 100%);',
      '  background-size: 100% 500%; transition: opacity 0.35s ease;',
      '}',
      '.cp-theme-stars {',
      '  position: absolute; inset: 0; z-index: 1; opacity: 0; pointer-events: none;',
      '  background-image: radial-gradient(1.3px 1.3px at 22% 24%, #fff 50%, transparent 100%), radial-gradient(1.1px 1.1px at 74% 30%, #fff 50%, transparent 100%), radial-gradient(1.4px 1.4px at 36% 74%, #fff 50%, transparent 100%);',
      '}',
      '#cp-hub-theme-slot:hover .cp-theme-sky-bg { opacity: 0.75; animation: cpSkyCycle 5.5s ease-in-out infinite; }',
      '#cp-hub-theme-slot:hover .cp-theme-stars { animation: cpStarsCycle 5.5s ease-in-out infinite; }',
      '@keyframes cpSkyCycle { 0%{background-position:0% 0%} 50%{background-position:0% 72%} 100%{background-position:0% 100%} }',
      '@keyframes cpStarsCycle { 0%,34%,82%,100%{opacity:0} 50%,66%{opacity:0.9} }',
      '#cp-theme-toggle-btn {',
      '  position: relative; z-index: 2; width: 100%; height: 100%; border: none; background: transparent;',
      '  font-size: 1.25rem; cursor: pointer; display: flex; align-items: center; justify-content: center;',
      '  transition: transform 0.3s ease;',
      '}',
      '#cp-hub-theme-slot:hover #cp-theme-toggle-btn { animation: cpOrbFloat 2.4s ease-in-out infinite; }',
      '@keyframes cpOrbFloat { 0%,100%{transform:translateY(0) scale(1.08)} 50%{transform:translateY(-2px) scale(1.14) rotate(8deg)} }',

      '#cp-hub-resume-btn {',
      '  position: relative; overflow: hidden; display: flex; flex-direction: column; align-items: center; justify-content: center;',
      '  gap: 3px; padding: 6px 8px; border: none; cursor: pointer; color: #0c4a6e; min-width: 0; text-align: center;',
      '  background: linear-gradient(135deg, rgba(240, 249, 255, 0.92), rgba(224, 242, 254, 0.95));',
      '}',
      'html.dark #cp-hub-resume-btn, html[data-v16-theme="dark"] #cp-hub-resume-btn { background: linear-gradient(135deg, rgba(14,116,144,0.28), rgba(30,58,138,0.32)); color: #e0f2fe; }',
      '.cp-resume-flow-bg {',
      '  position: absolute; inset: 0; z-index: 0; opacity: 0; pointer-events: none;',
      '  background: repeating-linear-gradient(-60deg, transparent 0 10px, rgba(56,189,248,0.22) 10px 20px);',
      '  background-size: 40px 40px; transition: opacity 0.3s ease;',
      '}',
      '#cp-hub-resume-btn:hover .cp-resume-flow-bg { opacity: 1; animation: cpFlow 1.4s linear infinite; }',
      '@keyframes cpFlow { 0%{background-position:40px 0} 100%{background-position:0 0} }',
      '.cp-resume-top-line { position: relative; z-index: 2; display: inline-flex; align-items: center; gap: 5px; }',
      '.cp-resume-icon { width: 19px; height: 19px; border-radius: 999px; background: linear-gradient(135deg,#0284c7,#2563eb); color:#fff; display:flex; align-items:center; justify-content:center; flex-shrink:0; }',
      '#cp-hub-resume-btn:hover .cp-resume-icon { animation: cpPulse 1.5s ease-out infinite; }',
      '@keyframes cpPulse { 0%{box-shadow:0 0 0 0 rgba(14,165,233,0.55)} 70%{box-shadow:0 0 0 7px rgba(14,165,233,0)} 100%{box-shadow:0 0 0 0 rgba(14,165,233,0)} }',
      '.cp-resume-title { font-size: 0.76rem; font-weight: 900; line-height: 1; }',
      '.cp-resume-loc { position: relative; z-index: 2; font-size: 0.65rem; font-weight: 800; color: #0369a1; background: rgba(255,255,255,0.88); border: 1px solid rgba(125,211,252,0.75); padding: 1px 8px; border-radius: 999px; max-width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }',
      'html.dark .cp-resume-loc, html[data-v16-theme="dark"] .cp-resume-loc { background: rgba(15,23,42,0.85); color: #7dd3fc; border-color: rgba(56,189,248,0.4); }',

      '#cp-hub-progress-btn {',
      '  position: relative; display: flex; align-items: center; justify-content: center; width: 100%; height: 64px;',
      '  padding: 6px 10px; border: none; background: transparent; cursor: pointer; overflow: hidden; color: #0f172a;',
      '}',
      'html.dark #cp-hub-progress-btn, html[data-v16-theme="dark"] #cp-hub-progress-btn { color: #f1f5f9; }',
      '.cp-liquid-wrap { position: absolute; inset: 0; pointer-events: none; overflow: hidden; z-index: 0; background: linear-gradient(180deg, rgba(240,253,244,0.6), rgba(224,242,254,0.45)); }',
      'html.dark .cp-liquid-wrap, html[data-v16-theme="dark"] .cp-liquid-wrap { background: linear-gradient(180deg, rgba(6,78,59,0.22), rgba(15,23,42,0.55)); }',
      '.cp-liquid-fill { position: absolute; left: 0; right: 0; bottom: 0; height: var(--cp-fill-pct, 0%); background: linear-gradient(180deg, rgba(16,185,129,0.72), rgba(5,150,105,0.86)); transition: height 0.9s cubic-bezier(0.22,1,0.36,1); }',
      '.cp-liquid-wave, .cp-liquid-wave-back { position: absolute; left: 0; width: 200%; height: 14px; top: -11px; }',
      '.cp-liquid-wave { animation: cpWave 4.2s linear infinite; }',
      '.cp-liquid-wave-back { animation: cpWaveBack 6.5s linear infinite; opacity: 0.7; }',
      '@keyframes cpWave { 0%{transform:translateX(0)} 100%{transform:translateX(-50%)} }',
      '@keyframes cpWaveBack { 0%{transform:translateX(-50%)} 100%{transform:translateX(0)} }',
      '.cp-hub-progress-content { position: relative; z-index: 2; display: flex; flex-direction: column; align-items: center; line-height: 1.15; }',
      '.cp-hub-pct { font-size: 1.15rem; font-weight: 900; text-shadow: 0 1px 4px rgba(255,255,255,0.7); }',
      'html.dark .cp-hub-pct, html[data-v16-theme="dark"] .cp-hub-pct { text-shadow: 0 1px 4px rgba(0,0,0,0.7); }',
      '.cp-hub-sub { font-size: 0.68rem; font-weight: 800; opacity: 0.88; }',

      '/* Symmetric 3-Column Footer: Prev | Status Bar | Next */',
      '.cp-footer-grid {',
      '  display: grid !important; grid-template-columns: 1fr auto 1fr !important; align-items: center !important;',
      '  gap: 0.75rem !important; margin-top: 1.4rem; padding: 0.9rem 1rem; border-radius: 1rem;',
      '  background: rgba(248, 250, 252, 0.92); border: 1.5px solid rgba(203, 213, 225, 0.85);',
      '  box-shadow: 0 4px 16px rgba(15, 23, 42, 0.05);',
      '}',
      'html.dark .cp-footer-grid, html[data-v16-theme="dark"] .cp-footer-grid { background: rgba(22, 27, 34, 0.92); border-color: rgba(71, 85, 105, 0.5); }',
      '.cp-footer-slot-prev { justify-self: start; display: flex; align-items: center; }',
      '.cp-footer-slot-center { justify-self: center; display: flex; justify-content: center; }',
      '.cp-footer-slot-next { justify-self: end; display: flex; align-items: center; }',
      '.cp-nav-btn {',
      '  display: inline-flex; align-items: center; gap: 6px; padding: 0.55rem 1.05rem; border-radius: 999px;',
      '  font-family: inherit; font-size: 0.84rem; font-weight: 800; cursor: pointer; text-decoration: none;',
      '  border: 1.5px solid #cbd5e1; background: #ffffff; color: #1e293b; white-space: nowrap;',
      '  transition: transform 0.15s ease, box-shadow 0.15s ease, border-color 0.15s ease;',
      '}',
      '.cp-nav-btn:hover { transform: translateY(-1px); border-color: #0284c7; color: #0369a1; box-shadow: 0 4px 12px rgba(2,132,199,0.14); text-decoration: none; }',
      '.cp-nav-btn.cp-next { background: linear-gradient(135deg, #0284c7, #2563eb); color: #ffffff !important; border-color: transparent; box-shadow: 0 4px 14px rgba(37,99,235,0.28); }',
      '.cp-nav-btn.cp-next:hover { filter: brightness(1.06); box-shadow: 0 6px 18px rgba(37,99,235,0.36); color: #ffffff !important; }',
      'html.dark .cp-nav-btn:not(.cp-next), html[data-v16-theme="dark"] .cp-nav-btn:not(.cp-next) { background: #1e293b; color: #e2e8f0; border-color: #334155; }',
      '.cp-nav-placeholder {',
      '  display: inline-flex; align-items: center; gap: 5px; padding: 0.52rem 0.95rem; border-radius: 999px;',
      '  border: 1px solid rgba(148,163,184,0.45); background: rgba(248,250,252,0.6); color: #94a3b8;',
      '  font-size: 0.8rem; font-weight: 800; white-space: nowrap; cursor: not-allowed; opacity: 0.55; user-select: none;',
      '}',
      '.cp-status-bar {',
      '  display: inline-flex; align-items: center; gap: 4px; padding: 4px; border-radius: 999px;',
      '  background: rgba(226, 232, 240, 0.7); border: 1px solid rgba(148, 163, 184, 0.35);',
      '}',
      'html.dark .cp-status-bar, html[data-v16-theme="dark"] .cp-status-bar { background: rgba(30, 41, 59, 0.85); border-color: rgba(71, 85, 105, 0.5); }',
      '.cp-st-btn {',
      '  border: none; background: transparent; padding: 0.38rem 0.72rem; border-radius: 999px;',
      '  font-family: inherit; font-size: 0.76rem; font-weight: 800; color: #475569; cursor: pointer;',
      '  white-space: nowrap; transition: background 0.16s ease, color 0.16s ease, box-shadow 0.16s ease;',
      '}',
      'html.dark .cp-st-btn, html[data-v16-theme="dark"] .cp-st-btn { color: #cbd5e1; }',
      '.cp-st-btn.active-learned { background: linear-gradient(135deg, #10b981, #059669); color: #fff !important; box-shadow: 0 2px 8px rgba(16,185,129,0.35); }',
      '.cp-st-btn.active-review { background: linear-gradient(135deg, #f59e0b, #d97706); color: #fff !important; box-shadow: 0 2px 8px rgba(245,158,11,0.35); }',
      '.cp-st-btn.active-unlearned { background: #ffffff; color: #0f172a; box-shadow: 0 1px 4px rgba(15,23,42,0.12); }',
      'html.dark .cp-st-btn.active-unlearned, html[data-v16-theme="dark"] .cp-st-btn.active-unlearned { background: #334155; color: #f8fafc; }',
      '@media (max-width: 720px) {',
      '  .cp-footer-grid { display: flex !important; flex-wrap: wrap !important; justify-content: center !important; }',
      '  .cp-footer-slot-prev, .cp-footer-slot-center, .cp-footer-slot-next { justify-self: auto; }',
      '}',

      '/* Sidebar Soft-Green (Learned) & Soft-Amber (Review) Tints */',
      '.cp-nav-learned {',
      '  background: linear-gradient(135deg, #ecfdf5, #d1fae5) !important;',
      '  border-color: #6ee7b7 !important; border-right: 3.5px solid #10b981 !important; color: #065f46 !important;',
      '}',
      'html.dark .cp-nav-learned, html[data-v16-theme="dark"] .cp-nav-learned { background: rgba(16,185,129,0.18) !important; color: #a7f3d0 !important; border-right: 3.5px solid #10b981 !important; }',
      '.cp-nav-review {',
      '  background: linear-gradient(135deg, #fffbeb, #fef3c7) !important;',
      '  border-color: #fcd34d !important; border-right: 3.5px solid #f59e0b !important; color: #92400e !important;',
      '}',
      'html.dark .cp-nav-review, html[data-v16-theme="dark"] .cp-nav-review { background: rgba(245,158,11,0.18) !important; color: #fde68a !important; border-right: 3.5px solid #f59e0b !important; }',
      '.cp-sb-badge { font-size: 0.7rem; font-weight: 900; padding: 1px 6px; border-radius: 999px; margin-right: 4px; flex-shrink: 0; }',
      '.cp-sb-badge-l { background: #10b981; color: #fff; }',
      '.cp-sb-badge-r { background: #f59e0b; color: #fff; }',

      '/* Continuous Zero-Jitter Circular Progress Modal */',
      '#cp-progress-modal {',
      '  position: fixed; inset: 0; z-index: 99900; background: rgba(15, 23, 42, 0.58);',
      '  backdrop-filter: blur(6px); display: none; align-items: center; justify-content: center; padding: 1rem; direction: rtl;',
      '}',
      '#cp-progress-modal.open { display: flex; }',
      '.cp-modal-box {',
      '  width: min(860px, 100%); max-height: 90vh; overflow-y: auto; border-radius: 26px;',
      '  background: #ffffff; color: #0f172a; padding: 1.35rem 1.5rem;',
      '  box-shadow: 0 28px 70px rgba(15, 23, 42, 0.32); border: 1.5px solid rgba(148, 163, 184, 0.3);',
      '}',
      'html.dark .cp-modal-box, html[data-v16-theme="dark"] .cp-modal-box { background: #161b22; color: #f1f5f9; border-color: #30363d; }',
      '.cp-modal-head { display: flex; align-items: center; justify-content: space-between; gap: 0.75rem; margin-bottom: 1rem; }',
      '.cp-modal-body { display: grid; grid-template-columns: 280px 1fr; gap: 1.25rem; align-items: start; }',
      '@media (max-width: 740px) { .cp-modal-body { grid-template-columns: 1fr; } }',
      '.cp-ring-wrap { position: relative; width: 260px; height: 260px; margin: 0 auto; }',
      '.cp-ring-center {',
      '  position: absolute; inset: 46px; border-radius: 50%; overflow: hidden; display: flex; flex-direction: column;',
      '  align-items: center; justify-content: center; text-align: center; padding: 0.65rem;',
      '  background: #f8fafc; border: 2px solid #e2e8f0; pointer-events: none;',
      '}',
      'html.dark .cp-ring-center, html[data-v16-theme="dark"] .cp-ring-center { background: #0f172a; border-color: #334155; }',
      '.cp-inspector-list { max-height: 310px; overflow-y: auto; display: flex; flex-direction: column; gap: 0.45rem; }',
      '.cp-insp-item {',
      '  display: flex; align-items: center; justify-content: space-between; gap: 0.5rem;',
      '  padding: 0.5rem 0.75rem; border-radius: 12px; border: 1px solid #e2e8f0; background: #f8fafc;',
      '  font-size: 0.82rem; font-weight: 700;',
      '}',
      'html.dark .cp-insp-item, html[data-v16-theme="dark"] .cp-insp-item { background: #1e293b; border-color: #334155; }',
      '.cp-settings-strip {',
      '  display: flex; align-items: center; justify-content: space-between; gap: 0.75rem; flex-wrap: wrap;',
      '  margin-top: 1rem; padding: 0.65rem 0.9rem; border-radius: 14px; background: #f1f5f9; font-size: 0.82rem; font-weight: 800;',
      '}',
      'html.dark .cp-settings-strip, html[data-v16-theme="dark"] .cp-settings-strip { background: #1e293b; }',
      '.cp-privacy-strip {',
      '  margin-top: 0.75rem; padding: 0.6rem 0.9rem; border-radius: 12px;',
      '  background: #ecfdf5; border: 1px solid #6ee7b7; color: #065f46; font-size: 0.75rem; font-weight: 700;',
      '}',
      'html.dark .cp-privacy-strip, html[data-v16-theme="dark"] .cp-privacy-strip { background: rgba(16,185,129,0.12); border-color: rgba(16,185,129,0.35); color: #a7f3d0; }'
    ].join('\n');
    document.head.appendChild(style);
  }

  // ==================== PART E: CONTROL HUB IN SIDEBAR TOP ====================
  function mountControlHub() {
    var host = CFG.engine === 'gk'
      ? document.querySelector('.sb-header')
      : (document.getElementById('curriculumSidebarWrap') || document.querySelector('.sidebar-panel'));
    if (!host) return;
    if (document.getElementById('cp-control-hub')) {
      updateControlHub();
      return;
    }
    var hub = document.createElement('div');
    hub.id = 'cp-control-hub';
    hub.setAttribute('role', 'region');
    hub.setAttribute('aria-label', 'פאנל שליטה: תצוגה, המשך למידה והתקדמות');
    hub.innerHTML =
      '<div class="cp-hub-top">' +
        '<div id="cp-hub-theme-slot" title="החלף ערכת נושא (רגיל ← כהה ← קריאה)">' +
          '<div class="cp-theme-sky-bg" aria-hidden="true"></div>' +
          '<div class="cp-theme-stars" aria-hidden="true"></div>' +
          '<button id="cp-theme-toggle-btn" type="button" aria-label="החלף מצב תצוגה">☀️</button>' +
        '</div>' +
        '<button id="cp-hub-resume-btn" type="button" title="המשך מהמקום האחרון שבו עצרת">' +
          '<div class="cp-resume-flow-bg" aria-hidden="true"></div>' +
          '<span class="cp-resume-top-line">' +
            '<span class="cp-resume-icon" aria-hidden="true"><svg width="9" height="9" viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z"></path></svg></span>' +
            '<span class="cp-resume-title" id="cp-resume-title-text">התחל</span>' +
          '</span>' +
          '<span class="cp-resume-loc" id="cp-resume-loc-text">פרק 1.1</span>' +
        '</button>' +
      '</div>' +
      '<button id="cp-hub-progress-btn" type="button" title="פתיחת מפת ההתקדמות והפרקים שנלמדו">' +
        '<div class="cp-liquid-wrap">' +
          '<div class="cp-liquid-fill" id="cp-hub-liquid-fill" style="--cp-fill-pct: 0%;">' +
            '<svg class="cp-liquid-wave-back" viewBox="0 0 240 20" preserveAspectRatio="none"><path d="M0,10 C30,2 60,18 90,10 C120,2 150,18 180,10 C210,2 225,14 240,10 L240,20 L0,20 Z" fill="rgba(52,211,153,0.75)"></path></svg>' +
            '<svg class="cp-liquid-wave" viewBox="0 0 240 20" preserveAspectRatio="none"><path d="M0,10 C30,18 60,2 90,10 C120,18 150,2 180,10 C210,18 225,6 240,10 L240,20 L0,20 Z" fill="rgba(16,185,129,0.88)"></path></svg>' +
          '</div>' +
        '</div>' +
        '<div class="cp-hub-progress-content">' +
          '<span class="cp-hub-pct" id="cp-hub-pct-text">0%</span>' +
          '<span class="cp-hub-sub" id="cp-hub-sub-text">0/0 נלמדו</span>' +
        '</div>' +
      '</button>';

    host.insertBefore(hub, host.firstChild);
    document.getElementById('cp-theme-toggle-btn').addEventListener('click', window.cpToggleTheme);
    document.getElementById('cp-hub-progress-btn').addEventListener('click', openProgressModal);
    document.getElementById('cp-hub-resume-btn').addEventListener('click', function () {
      var st = loadState();
      var flat = getFlatTabs();
      var target = flat[0];
      if (st.lastVisited) {
        var found = flat.find(function (t) { return t.id === st.lastVisited.subId; });
        if (found) target = found;
      }
      if (target) jumpToTab(target);
    });
    updateThemeIcons(getTheme());
    updateControlHub();
  }

  function updateControlHub() {
    if (!CFG) return;
    var st = loadState();
    var stats = computeStats(st);
    var fill = document.getElementById('cp-hub-liquid-fill');
    var pctEl = document.getElementById('cp-hub-pct-text');
    var subEl = document.getElementById('cp-hub-sub-text');
    var rTitle = document.getElementById('cp-resume-title-text');
    var rLoc = document.getElementById('cp-resume-loc-text');
    if (fill) fill.style.setProperty('--cp-fill-pct', stats.pct + '%');
    if (pctEl) pctEl.textContent = stats.pct + '%';
    if (subEl) subEl.textContent = stats.learned + '/' + stats.total + ' נלמדו';
    if (st.lastVisited) {
      if (rTitle) rTitle.textContent = 'המשך';
      if (rLoc) rLoc.textContent = st.lastVisited.shortLabel;
    } else {
      var first = getFlatTabs()[0];
      if (rTitle) rTitle.textContent = 'התחל';
      if (rLoc) rLoc.textContent = first ? ((CFG.engine === 'code' ? 'שיעור ' : 'פרק ') + first.shortNum) : 'פרק 1.1';
    }
  }

  // ==================== PART F: CONTINUOUS 360° CIRCULAR PROGRESS MODAL ====================
  function polarToCartesian(cx, cy, r, deg) {
    var rad = (deg - 90) * Math.PI / 180.0;
    return { x: cx + r * Math.cos(rad), y: cy + r * Math.sin(rad) };
  }
  function describeArc(cx, cy, r, startDeg, endDeg) {
    var span = Math.min(359.95, Math.max(0.1, endDeg - startDeg));
    var s = polarToCartesian(cx, cy, r, startDeg);
    var e = polarToCartesian(cx, cy, r, startDeg + span);
    var large = span > 180 ? 1 : 0;
    return 'M ' + s.x.toFixed(2) + ' ' + s.y.toFixed(2) + ' A ' + r + ' ' + r + ' 0 ' + large + ' 1 ' + e.x.toFixed(2) + ' ' + e.y.toFixed(2);
  }

  var activeModalUnitIdx = null;

  function openProgressModal() {
    var modal = document.getElementById('cp-progress-modal');
    if (!modal) {
      modal = document.createElement('div');
      modal.id = 'cp-progress-modal';
      modal.setAttribute('role', 'dialog');
      modal.setAttribute('aria-modal', 'true');
      modal.addEventListener('click', function (ev) {
        if (ev.target === modal) modal.classList.remove('open');
      });
      document.body.appendChild(modal);
    }
    activeModalUnitIdx = null;
    renderProgressModal();
    modal.classList.add('open');
  }

  function renderProgressModal() {
    var modal = document.getElementById('cp-progress-modal');
    if (!modal || !CFG) return;
    var st = loadState();
    var stats = computeStats(st);
    var n = Math.max(1, stats.unitStats.length);
    var segDeg = 360 / n;
    var cx = 130, cy = 130, r = 100;

    var progressArcs = '';
    var hoverHalos = '';
    var dividers = '';
    var hitArcs = '';

    stats.unitStats.forEach(function (us, idx) {
      var a0 = idx * segDeg;
      var a1 = a0 + segDeg;
      var fillSpan = segDeg * (us.pct / 100);
      if (fillSpan > 0.2) {
        progressArcs += '<path d="' + describeArc(cx, cy, r, a0, a0 + fillSpan) + '" fill="none" stroke="' + (us.pct === 100 ? '#059669' : '#10b981') + '" stroke-width="24" stroke-linecap="butt"></path>';
      }
      hoverHalos += '<path class="cp-seg-halo" data-uidx="' + idx + '" d="' + describeArc(cx, cy, r + 15, a0 + 0.6, a1 - 0.6) + '" fill="none" stroke="rgba(16,185,129,0.55)" stroke-width="6" stroke-linecap="butt" style="opacity:' + (activeModalUnitIdx === idx ? '1' : '0') + ';transition:opacity 0.18s ease;"></path>';
      var p1 = polarToCartesian(cx, cy, r - 13, a0);
      var p2 = polarToCartesian(cx, cy, r + 13, a0);
      dividers += '<line x1="' + p1.x.toFixed(1) + '" y1="' + p1.y.toFixed(1) + '" x2="' + p2.x.toFixed(1) + '" y2="' + p2.y.toFixed(1) + '" stroke="#ffffff" stroke-width="1.8"></line>';
      hitArcs += '<path class="cp-seg-hit" data-uidx="' + idx + '" d="' + describeArc(cx, cy, r, a0, a1) + '" fill="none" stroke="transparent" stroke-width="46" style="cursor:pointer;pointer-events:stroke;"></path>';
    });

    var shownUnit = (activeModalUnitIdx !== null && stats.unitStats[activeModalUnitIdx]) ? stats.unitStats[activeModalUnitIdx] : null;
    var centerPct = shownUnit ? shownUnit.pct : stats.pct;
    var centerTitle = shownUnit ? ('פרק ' + (shownUnit.unit.index + 1)) : 'סה״כ בקורס';
    var centerSub = shownUnit ? (shownUnit.learned + '/' + shownUnit.total + ' נלמדו') : (stats.learned + '/' + stats.total + ' נלמדו');

    var inspListHtml = '';
    if (shownUnit) {
      inspListHtml = '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:0.55rem;">' +
        '<strong style="font-size:0.9rem;">' + esc(shownUnit.unit.title) + '</strong>' +
        '<button type="button" id="cpModalAllBtn" style="border:none;background:#e2e8f0;color:#0f172a;padding:3px 10px;border-radius:999px;font-size:0.74rem;font-weight:800;cursor:pointer;">כל הפרקים</button>' +
      '</div>' +
      shownUnit.unit.tabs.map(function (t) {
        var s = st.statuses[t.id] || 'unlearned';
        var bTxt = s === 'learned' ? '✓ נלמד' : (s === 'review' ? '🔖 לחזרה' : '○ לא נלמד');
        var bCol = s === 'learned' ? '#10b981' : (s === 'review' ? '#f59e0b' : '#94a3b8');
        return '<div class="cp-insp-item">' +
          '<button type="button" class="cp-modal-jump" data-subid="' + esc(t.id) + '" style="border:none;background:transparent;color:inherit;text-align:right;font:inherit;cursor:pointer;flex:1;">' + esc(t.shortNum + ' · ' + t.label) + '</button>' +
          '<button type="button" class="cp-modal-cycle" data-subid="' + esc(t.id) + '" style="border:none;background:' + bCol + ';color:#fff;padding:3px 9px;border-radius:999px;font-size:0.72rem;font-weight:800;cursor:pointer;white-space:nowrap;">' + bTxt + '</button>' +
        '</div>';
      }).join('');
    } else {
      inspListHtml = stats.unitStats.map(function (us, idx) {
        return '<div class="cp-insp-item">' +
          '<button type="button" class="cp-modal-unit-pick" data-uidx="' + idx + '" style="border:none;background:transparent;color:inherit;text-align:right;font:inherit;cursor:pointer;flex:1;">' + esc((idx + 1) + '. ' + us.unit.title) + '</button>' +
          '<span style="font-size:0.76rem;font-weight:900;color:' + (us.pct === 100 ? '#059669' : '#0284c7') + ';white-space:nowrap;">' + us.learned + '/' + us.total + ' (' + us.pct + '%)</span>' +
        '</div>';
      }).join('');
    }

    modal.innerHTML =
      '<div class="cp-modal-box">' +
        '<div class="cp-modal-head">' +
          '<div><h3 style="margin:0;font-size:1.1rem;font-weight:900;">📊 מפת התקדמות — ' + esc(CFG.title) + '</h3>' +
          '<div style="font-size:0.78rem;opacity:0.72;">לחץ או רחף על כל פרק בטבעת כדי לצפות בתתי-הפרקים ולסמן התקדמות</div></div>' +
          '<button type="button" id="cpModalCloseBtn" style="border:none;background:#e2e8f0;color:#0f172a;width:34px;height:34px;border-radius:999px;font-weight:900;cursor:pointer;">✕</button>' +
        '</div>' +
        '<div class="cp-modal-body">' +
          '<div class="cp-ring-wrap">' +
            '<svg id="cpRingSvg" viewBox="0 0 260 260" width="260" height="260">' +
              '<circle cx="130" cy="130" r="100" fill="none" stroke="rgba(148,163,184,0.22)" stroke-width="24"></circle>' +
              progressArcs + hoverHalos + dividers + hitArcs +
            '</svg>' +
            '<div class="cp-ring-center">' +
              '<div class="cp-liquid-fill" id="cpModalWave" style="--cp-fill-pct:' + centerPct + '%;opacity:0.24;"></div>' +
              '<div style="position:relative;z-index:2;font-size:1.85rem;font-weight:900;" id="cpModalPct">' + centerPct + '%</div>' +
              '<div style="position:relative;z-index:2;font-size:0.76rem;font-weight:800;opacity:0.8;" id="cpModalTitle">' + esc(centerTitle) + '</div>' +
              '<div style="position:relative;z-index:2;font-size:0.72rem;font-weight:700;opacity:0.7;" id="cpModalSub">' + esc(centerSub) + '</div>' +
            '</div>' +
          '</div>' +
          '<div class="cp-inspector-list">' + inspListHtml + '</div>' +
        '</div>' +
        '<div class="cp-settings-strip">' +
          '<label style="display:inline-flex;align-items:center;gap:0.55rem;cursor:pointer;">' +
            '<input type="checkbox" id="cpAutoMarkChk" ' + (st.settings.autoMarkOnNext ? 'checked' : '') + ' style="width:18px;height:18px;accent-color:#10b981;cursor:pointer;"/>' +
            '<span>⚙️ סימון אוטומטי כ"נלמד" במעבר ל"הבא"</span>' +
          '</label>' +
          '<span style="font-size:0.76rem;opacity:0.78;">🔖 לחזרה בהמשך: ' + stats.review + '</span>' +
        '</div>' +
        '<div class="cp-privacy-strip">🔒 פרטיות מלאה: כל סימוני ההתקדמות והמיקום האחרון נשמרים באופן מקומי בלבד בזיכרון הדפדפן שלך (localStorage) ואינם נשלחים לשום שרת חיצוני.</div>' +
      '</div>';

    document.getElementById('cpModalCloseBtn').onclick = function () { modal.classList.remove('open'); };
    document.getElementById('cpAutoMarkChk').onchange = function (ev) {
      var s2 = loadState();
      s2.settings.autoMarkOnNext = !!ev.target.checked;
      saveState(s2);
    };
    var allBtn = document.getElementById('cpModalAllBtn');
    if (allBtn) allBtn.onclick = function () { activeModalUnitIdx = null; renderProgressModal(); };

    var svg = document.getElementById('cpRingSvg');
    svg.querySelectorAll('.cp-seg-hit').forEach(function (el) {
      var idx = Number(el.getAttribute('data-uidx'));
      el.addEventListener('mouseenter', function () {
        svg.querySelectorAll('.cp-seg-halo').forEach(function (h) {
          h.style.opacity = Number(h.getAttribute('data-uidx')) === idx ? '1' : '0';
        });
        var us = stats.unitStats[idx];
        if (us) {
          document.getElementById('cpModalPct').textContent = us.pct + '%';
          document.getElementById('cpModalTitle').textContent = 'פרק ' + (idx + 1);
          document.getElementById('cpModalSub').textContent = us.learned + '/' + us.total + ' נלמדו';
          document.getElementById('cpModalWave').style.setProperty('--cp-fill-pct', us.pct + '%');
        }
      });
      el.addEventListener('click', function () {
        activeModalUnitIdx = idx;
        renderProgressModal();
      });
    });
    svg.addEventListener('mouseleave', function () {
      if (activeModalUnitIdx !== null) return;
      svg.querySelectorAll('.cp-seg-halo').forEach(function (h) { h.style.opacity = '0'; });
      document.getElementById('cpModalPct').textContent = stats.pct + '%';
      document.getElementById('cpModalTitle').textContent = 'סה״כ בקורס';
      document.getElementById('cpModalSub').textContent = stats.learned + '/' + stats.total + ' נלמדו';
      document.getElementById('cpModalWave').style.setProperty('--cp-fill-pct', stats.pct + '%');
    });

    modal.querySelectorAll('.cp-modal-unit-pick').forEach(function (b) {
      b.onclick = function () { activeModalUnitIdx = Number(b.getAttribute('data-uidx')); renderProgressModal(); };
    });
    modal.querySelectorAll('.cp-modal-jump').forEach(function (b) {
      b.onclick = function () {
        var sid = b.getAttribute('data-subid');
        var t = getFlatTabs().find(function (x) { return x.id === sid; });
        if (t) { modal.classList.remove('open'); jumpToTab(t); }
      };
    });
    modal.querySelectorAll('.cp-modal-cycle').forEach(function (b) {
      b.onclick = function () {
        var sid = b.getAttribute('data-subid');
        var cur = loadState().statuses[sid] || 'unlearned';
        var nxt = cur === 'unlearned' ? 'learned' : (cur === 'learned' ? 'review' : 'unlearned');
        setStatus(sid, nxt);
        renderProgressModal();
      };
    });
  }

  // ==================== PART G: 3-STATE CENTER STATUS BAR BUILDER ====================
  function buildStatusBarHtml(subId) {
    var s = loadState().statuses[subId] || 'unlearned';
    return '<div class="cp-status-bar" data-cp-subid="' + esc(subId) + '">' +
      '<button type="button" class="cp-st-btn ' + (s === 'learned' ? 'active-learned' : '') + '" data-cp-set="learned" data-cp-subid="' + esc(subId) + '">✓ נלמד</button>' +
      '<button type="button" class="cp-st-btn ' + (s === 'review' ? 'active-review' : '') + '" data-cp-set="review" data-cp-subid="' + esc(subId) + '">🔖 לחזרה בהמשך</button>' +
      '<button type="button" class="cp-st-btn ' + (s === 'unlearned' ? 'active-unlearned' : '') + '" data-cp-set="unlearned" data-cp-subid="' + esc(subId) + '">○ לא נלמד</button>' +
    '</div>';
  }

  // ==================== PART H: GK COURSE INTEGRATION (81 COURSES) ====================
  function enhanceGkFooterAndSidebar() {
    var st = loadState();
    var flat = getFlatTabs();

    // 1. Sidebar soft-green / soft-amber tints
    var sbBtns = document.querySelectorAll('#sbNav .sb-sub-btn');
    sbBtns.forEach(function (btn) {
      var oc = btn.getAttribute('onclick') || '';
      var m = oc.match(/selectSub\(\s*(\d+)\s*,\s*(\d+)\s*\)/);
      if (!m) return;
      var sid = m[1] + '_' + m[2];
      var s = st.statuses[sid];
      btn.classList.remove('cp-nav-learned', 'cp-nav-review');
      var oldB = btn.querySelector('.cp-sb-badge');
      if (oldB) oldB.remove();
      if (s === 'learned') {
        btn.classList.add('cp-nav-learned');
        var sp = document.createElement('span');
        sp.className = 'cp-sb-badge cp-sb-badge-l';
        sp.textContent = '✓';
        btn.appendChild(sp);
      } else if (s === 'review') {
        btn.classList.add('cp-nav-review');
        var sp2 = document.createElement('span');
        sp2.className = 'cp-sb-badge cp-sb-badge-r';
        sp2.textContent = '🔖';
        btn.appendChild(sp2);
      }
    });

    // 2. Track Intro ("הצגת המסלול") bottom Next button -> Unit 1.1
    var trackHub = document.getElementById('trackHubView');
    if (trackHub && !document.getElementById('cpTrackIntroFooter')) {
      var introFoot = document.createElement('div');
      introFoot.id = 'cpTrackIntroFooter';
      introFoot.className = 'cp-footer-grid';
      var prevStageHtml = (CFG.ctx && CFG.ctx.prev_stage && CFG.ctx.prev_stage.href)
        ? '<a class="cp-nav-btn" href="' + esc(CFG.ctx.prev_stage.href) + '" title="' + esc(CFG.ctx.prev_stage.book_title_he) + '">→ לשלב הקודם</a>'
        : '<span class="cp-nav-placeholder">→ הקודם</span>';
      introFoot.innerHTML =
        '<div class="cp-footer-slot-prev">' + prevStageHtml + '</div>' +
        '<div class="cp-footer-slot-center"><span style="font-size:0.8rem;font-weight:800;opacity:0.75;">מבוא למסלול • מוכנים להתחיל?</span></div>' +
        '<div class="cp-footer-slot-next"><button type="button" class="cp-nav-btn cp-next" id="cpIntroStartNext">הבא ←</button></div>';
      trackHub.appendChild(introFoot);
      document.getElementById('cpIntroStartNext').onclick = function () {
        if (typeof window.selectSub === 'function') window.selectSub(0, 0);
      };
    }

    // 3. Sub-chapter standardized 3-column footer (→ הקודם | Status | הבא ←)
    var navFooter = document.querySelector('#contentRoot .nav-footer');
    if (navFooter && typeof window.activeChIdx === 'number' && typeof window.activeSubIdx === 'number') {
      var curId = window.activeChIdx + '_' + window.activeSubIdx;
      var pos = flat.findIndex(function (t) { return t.id === curId; });
      if (pos >= 0) {
        var curTab = flat[pos];
        var prevTab = pos > 0 ? flat[pos - 1] : null;
        var nextTab = pos < flat.length - 1 ? flat[pos + 1] : null;

        var prevHtml = prevTab
          ? '<button type="button" class="cp-nav-btn" id="cpGkPrevBtn" title="' + esc(prevTab.shortNum + ' ' + prevTab.label) + '">→ הקודם</button>'
          : ((CFG.ctx && CFG.ctx.prev_stage && CFG.ctx.prev_stage.href)
              ? '<a class="cp-nav-btn" href="' + esc(CFG.ctx.prev_stage.href) + '" title="' + esc(CFG.ctx.prev_stage.book_title_he) + '">→ לשלב הקודם</a>'
              : '<span class="cp-nav-placeholder">→ הקודם</span>');

        var nextHtml = nextTab
          ? '<button type="button" class="cp-nav-btn cp-next" id="cpGkNextBtn" title="' + esc(nextTab.shortNum + ' ' + nextTab.label) + '">הבא ←</button>'
          : ((CFG.ctx && CFG.ctx.next_stage && CFG.ctx.next_stage.href)
              ? '<a class="cp-nav-btn cp-next" id="cpGkNextStageBtn" href="' + esc(CFG.ctx.next_stage.href) + '" title="' + esc(CFG.ctx.next_stage.book_title_he) + '">לשלב הבא ←</a>'
              : '<a class="cp-nav-btn cp-next" id="cpGkFinishBtn" href="' + esc((CFG.ctx && CFG.ctx.index_track_href) || (AUTH_SITE + '/')) + '">לכל המסלולים ←</a>');

        navFooter.className = 'nav-footer cp-footer-grid';
        navFooter.innerHTML =
          '<div class="cp-footer-slot-prev">' + prevHtml + '</div>' +
          '<div class="cp-footer-slot-center">' + buildStatusBarHtml(curTab.id) + '</div>' +
          '<div class="cp-footer-slot-next">' + nextHtml + '</div>';

        var pb = document.getElementById('cpGkPrevBtn');
        if (pb) pb.onclick = function () { jumpToTab(prevTab); };
        var nb = document.getElementById('cpGkNextBtn');
        if (nb) nb.onclick = function () { autoMarkIfUntouched(curTab.id); jumpToTab(nextTab); };
        var nsb = document.getElementById('cpGkNextStageBtn');
        if (nsb) nsb.onclick = function () { autoMarkIfUntouched(curTab.id); };
        var fb = document.getElementById('cpGkFinishBtn');
        if (fb) fb.onclick = function () { autoMarkIfUntouched(curTab.id); };
      }
    }
  }

  // ==================== PART I: CODE TRACKS INTEGRATION (10 LANGUAGES) ====================
  function enhanceCodeFootersAndSidebar() {
    var st = loadState();
    var flat = getFlatTabs();

    // 1. Sidebar soft-green / soft-amber tints on .subch-link
    document.querySelectorAll('.subch-link').forEach(function (btn) {
      var sid = btn.getAttribute('data-scroll-id') || btn.getAttribute('data-sc-id') || '';
      if (!sid) return;
      var s = st.statuses[sid];
      btn.classList.remove('cp-nav-learned', 'cp-nav-review');
      var oldB = btn.querySelector('.cp-sb-badge');
      if (oldB) oldB.remove();
      if (s === 'learned') {
        btn.classList.add('cp-nav-learned');
        var sp = document.createElement('span');
        sp.className = 'cp-sb-badge cp-sb-badge-l';
        sp.textContent = '✓';
        btn.appendChild(sp);
      } else if (s === 'review') {
        btn.classList.add('cp-nav-review');
        var sp2 = document.createElement('span');
        sp2.className = 'cp-sb-badge cp-sb-badge-r';
        sp2.textContent = '🔖';
        btn.appendChild(sp2);
      }
    });

    // 2. Replace every .subch-nav-footer with clean 3-col Prev | Status | Next (preserving quiz button cleanly above)
    document.querySelectorAll('.subch-nav-footer').forEach(function (footer) {
      var sid = footer.getAttribute('data-nav-for') || '';
      if (!sid) return;
      var pos = flat.findIndex(function (t) { return t.id === sid; });
      if (pos < 0) return;
      var curTab = flat[pos];
      var prevTab = pos > 0 ? flat[pos - 1] : null;
      var nextTab = pos < flat.length - 1 ? flat[pos + 1] : null;

      // Preserve existing quiz button (if any) cleanly right above the 3-col footer
      var quizBtn = footer.querySelector('.v12-open-quiz-btn');
      if (quizBtn && !footer.previousElementSibling?.classList.contains('cp-quiz-strip')) {
        var qWrap = document.createElement('div');
        qWrap.className = 'cp-quiz-strip';
        qWrap.style.cssText = 'display:flex;justify-content:center;margin-top:0.9rem;';
        qWrap.appendChild(quizBtn);
        footer.parentNode.insertBefore(qWrap, footer);
      }

      var prevHtml = prevTab
        ? '<button type="button" class="cp-nav-btn cp-code-prev" data-target-idx="' + (pos - 1) + '" title="' + esc(prevTab.shortNum + ' ' + prevTab.label) + '">→ הקודם</button>'
        : '<span class="cp-nav-placeholder">→ הקודם</span>';

      var nextHtml = nextTab
        ? '<button type="button" class="cp-nav-btn cp-next cp-code-next" data-cur-id="' + esc(curTab.id) + '" data-target-idx="' + (pos + 1) + '" title="' + esc(nextTab.shortNum + ' ' + nextTab.label) + '">הבא ←</button>'
        : '<a class="cp-nav-btn cp-next cp-code-finish" data-cur-id="' + esc(curTab.id) + '" href="' + AUTH_SITE + '/">לכל המסלולים ←</a>';

      footer.className = 'subch-nav-footer cp-footer-grid';
      footer.innerHTML =
        '<div class="cp-footer-slot-prev">' + prevHtml + '</div>' +
        '<div class="cp-footer-slot-center">' + buildStatusBarHtml(curTab.id) + '</div>' +
        '<div class="cp-footer-slot-next">' + nextHtml + '</div>';
    });
  }

  // ==================== PART J: GLOBAL EVENT DELEGATION & RETURN-LINK SYNC ====================
  function refreshAllUI() {
    if (!CFG) return;
    updateControlHub();
    if (CFG.engine === 'gk') enhanceGkFooterAndSidebar();
    else if (CFG.engine === 'code') enhanceCodeFootersAndSidebar();
  }

  function encodeSyncPayload() {
    try {
      var g = JSON.parse(localStorage.getItem(GLOBAL_KEY) || '{}');
      var compact = { c: {}, l: g.lastByKind || {} };
      Object.keys(g.courses || {}).forEach(function (slug) {
        var x = g.courses[slug];
        compact.c[slug] = [x.done || 0, x.total || 0, x.lastLabel || '', x.lastHref || ''];
      });
      var json = JSON.stringify(compact);
      var bytes = new TextEncoder().encode(json);
      var bin = '';
      for (var i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
      return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    } catch (_) { return ''; }
  }

  function attachDelegatedHandlers() {
    document.addEventListener('click', function (ev) {
      // 3-state status button click
      var stBtn = ev.target.closest('.cp-st-btn[data-cp-set]');
      if (stBtn) {
        var sid = stBtn.getAttribute('data-cp-subid');
        var val = stBtn.getAttribute('data-cp-set');
        setStatus(sid, val);
        return;
      }

      // Code tracks Prev / Next clicks
      var cPrev = ev.target.closest('.cp-code-prev');
      if (cPrev) {
        var t = getFlatTabs()[Number(cPrev.getAttribute('data-target-idx'))];
        if (t) jumpToTab(t);
        return;
      }
      var cNext = ev.target.closest('.cp-code-next');
      if (cNext) {
        autoMarkIfUntouched(cNext.getAttribute('data-cur-id'));
        var t2 = getFlatTabs()[Number(cNext.getAttribute('data-target-idx'))];
        if (t2) jumpToTab(t2);
        return;
      }
      var cFin = ev.target.closest('.cp-code-finish');
      if (cFin) {
        autoMarkIfUntouched(cFin.getAttribute('data-cur-id'));
      }

      // Track lastVisited when clicking sidebar subch-link in Code Tracks
      var sLink = ev.target.closest('.subch-link');
      if (sLink && CFG && CFG.engine === 'code') {
        var lid = sLink.getAttribute('data-scroll-id') || sLink.getAttribute('data-sc-id');
        var found = getFlatTabs().find(function (x) { return x.id === lid; });
        if (found) recordVisit(found);
      }

      // Append #lc_sync=... when navigating back to all-the-courses.pages.dev so progress syncs across origins!
      var link = ev.target.closest('a[href]');
      if (link && link.href && link.href.indexOf(AUTH_SITE) === 0) {
        var tok = encodeSyncPayload();
        if (tok && tok.length < 3500) {
          var baseHref = link.getAttribute('href').split('#')[0];
          var origHash = (link.getAttribute('href').split('#')[1] || '').replace(/&?lc_sync=[^&]*/g, '');
          var nextHash = origHash ? (origHash + '&lc_sync=' + tok) : ('lc_sync=' + tok);
          link.setAttribute('href', baseHref + '#' + nextHash);
        }
      }
    });

    // Cross-tab live sync
    window.addEventListener('storage', function (ev) {
      if (ev.key === STORAGE_KEY || ev.key === THEME_KEY) {
        if (ev.key === THEME_KEY) applyTheme(getTheme());
        refreshAllUI();
      }
    });
  }

  function init() {
    CFG = detectCourse();
    if (!CFG) return;
    STORAGE_KEY = 'course_progress_v1_' + CFG.courseId;

    injectStyles();
    mountControlHub();
    attachDelegatedHandlers();

    // Hook GK view renders
    if (CFG.engine === 'gk') {
      if (typeof window.selectSub === 'function') {
        var _origSelectSub = window.selectSub;
        window.selectSub = function (ci, si) {
          var r = _origSelectSub.apply(this, arguments);
          var tab = getFlatTabs().find(function (t) { return t.ci === ci && t.si === si; });
          if (tab) recordVisit(tab);
          setTimeout(refreshAllUI, 20);
          return r;
        };
      }
      if (typeof window.renderCurrentView === 'function') {
        var _origRender = window.renderCurrentView;
        window.renderCurrentView = function () {
          var r = _origRender.apply(this, arguments);
          setTimeout(refreshAllUI, 20);
          return r;
        };
      }
      if (typeof window.renderSidebar === 'function') {
        var _origSb = window.renderSidebar;
        window.renderSidebar = function () {
          var r = _origSb.apply(this, arguments);
          setTimeout(enhanceGkFooterAndSidebar, 15);
          return r;
        };
      }
    }

    // Hook Code Track dynamic chapter renders via MutationObserver on main content
    if (CFG.engine === 'code') {
      var tmr = null;
      var obs = new MutationObserver(function () {
        clearTimeout(tmr);
        tmr = setTimeout(enhanceCodeFootersAndSidebar, 45);
      });
      var main = document.querySelector('main') || document.body;
      obs.observe(main, { childList: true, subtree: true });

      // Deep-link #sub=<scId> support on load
      var h = (window.location.hash || '').replace(/^#/, '');
      var mSub = h.match(/^sub=([^&]+)/);
      if (mSub) {
        var targetId = decodeURIComponent(mSub[1]);
        var targetTab = getFlatTabs().find(function (x) { return x.id === targetId; });
        if (targetTab) setTimeout(function () { jumpToTab(targetTab); }, 180);
      } else {
        var firstT = getFlatTabs()[0];
        if (firstT && !loadState().lastVisited) recordVisit(firstT);
      }
    }

    // Sync initial summary & render UI
    syncGlobalSummary(loadState());
    setTimeout(refreshAllUI, 80);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function () { setTimeout(init, 30); });
  } else {
    setTimeout(init, 30);
  }
})();
