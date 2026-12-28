/* v12-cp-hover-bubble-code-v1 — Exact OS/PL Zero-Point Compact Hover Bubble for all 10 Code Tracks
 * - Sleek explanation-only floating bubble (#cp-hover-bubble) flush right BELOW the hovered line (flips ABOVE if near bottom)
 * - Pure mouseover/hover — zero clicking, zero bulky side bar (#globalCodeExplainBar hidden), zero bulb clutter
 * - Prioritizes hand-authored fullPrograms[].line_explanations[ln] before deep language-specific line explainers
 */
(function initCodeTracksHoverBubble() {
  'use strict';
  if (window.__v12CpHoverBubbleInit) return;
  window.__v12CpHoverBubbleInit = true;

  var bubbleEl = null;
  var activeRow = null;

  function ensureBubble() {
    if (!bubbleEl || !document.body.contains(bubbleEl)) {
      bubbleEl = document.getElementById('cp-hover-bubble');
      if (!bubbleEl) {
        bubbleEl = document.createElement('div');
        bubbleEl.id = 'cp-hover-bubble';
        bubbleEl.setAttribute('role', 'tooltip');
        document.body.appendChild(bubbleEl);
      }
    }
    return bubbleEl;
  }

  function hideBubble() {
    if (activeRow) {
      activeRow.classList.remove('cp-row-active');
      activeRow = null;
    }
    if (bubbleEl) {
      bubbleEl.classList.remove('visible');
    }
    var legacy = document.getElementById('progFloatingTooltip');
    if (legacy) legacy.classList.add('hidden');
  }

  function getAuthoredProgramNote(targetEl, lineNum) {
    try {
      if (!targetEl.closest('#progEditorWrap, #tab-programs, #programsSection') && !targetEl.closest('.code-hl-wrap')?.querySelector('#progEditor')) {
        return '';
      }
      var dataEl = document.getElementById('appDataJson');
      if (!dataEl) return '';
      if (!window.__v12ParsedProgramsCache) {
        var parsed = JSON.parse(dataEl.textContent || '{}');
        window.__v12ParsedProgramsCache = parsed.fullPrograms || [];
      }
      var progs = window.__v12ParsedProgramsCache;
      var ta = document.getElementById('progEditor');
      var curCode = ta ? ta.value : '';
      for (var i = 0; i < progs.length; i++) {
        if (progs[i] && progs[i].line_explanations && progs[i].code && curCode.trim() === progs[i].code.trim()) {
          var note = progs[i].line_explanations[String(lineNum)] || progs[i].line_explanations[lineNum];
          if (note) return String(note);
        }
      }
    } catch (_) {}
    return '';
  }

  function getLineExplanation(targetEl, rawCode, lineNum) {
    var trimmed = String(rawCode || '').trim();
    if (!trimmed) return '';

    // 1. Hand-authored specific explanation (e.g. fullPrograms[].line_explanations)
    var authored = getAuthoredProgramNote(targetEl, lineNum);
    if (authored) return authored;

    // 2. Language-specific deep explainer already embedded in the track
    var html = '';
    var fnNames = [
      'explainJavaLineDeep', 'explainJsLineDeep', 'explainTsLineDeep',
      'explainSqlLineDeep', 'explainCLineDeep', 'explainCppLineDeep', 'explainCSharpLineDeep',
      'explainRustLineDeep', 'explainGoLine', 'explainPythonLineDeep', 'explainCodeLineSmart'
    ];
    for (var i = 0; i < fnNames.length; i++) {
      var fn = window[fnNames[i]];
      if (typeof fn === 'function') {
        try {
          html = fn(rawCode, lineNum) || '';
          if (html) break;
        } catch (_) {}
      }
    }
    return String(html || '').trim();
  }

  function positionBubble(lineRect, clientX, html, key) {
    if (!html) { hideBubble(); return; }
    var b = ensureBubble();
    if (b.dataset.curKey !== key) {
      b.innerHTML = html;
      b.dataset.curKey = key;
    }
    b.style.left = '0px';
    b.style.top = '-9999px';
    b.classList.remove('place-above');
    b.classList.add('visible');

    var bw = b.offsetWidth || 320;
    var bh = b.offsetHeight || 56;
    var vw = window.innerWidth;
    var vh = window.innerHeight;

    var anchorX = Math.max(lineRect.left + 16, Math.min(vw - 16, clientX || (lineRect.left + lineRect.width * 0.4)));
    var left = Math.round(Math.max(12, Math.min(vw - bw - 12, anchorX - bw * 0.5)));
    var arrowX = Math.max(18, Math.min(bw - 18, Math.round(anchorX - left)));

    var top = Math.round(lineRect.bottom + 8);
    var placeAbove = false;
    if (top + bh > vh - 12 && lineRect.top - bh - 10 > 8) {
      top = Math.round(lineRect.top - bh - 8);
      placeAbove = true;
    }

    b.classList.toggle('place-above', placeAbove);
    b.style.left = left + 'px';
    b.style.top = top + 'px';
    b.style.setProperty('--cp-arrow-x', arrowX + 'px');
  }

  function resolveRowTarget(el) {
    if (!el || el.nodeType !== 1) return null;
    var row = el.closest('.raw-code-line');
    if (row) {
      return {
        el: row,
        raw: row.dataset.raw != null ? row.dataset.raw : (row.querySelector('.raw-code-txt')?.textContent || ''),
        ln: parseInt(row.dataset.ln || '1', 10) || 1
      };
    }
    var gbtn = el.closest('.v12-gutter-btn');
    if (gbtn) {
      var wrap = gbtn.closest('.code-hl-wrap, .v12-has-live-gutter');
      var ta = wrap ? wrap.querySelector('textarea.runner-editor') : null;
      var ln = parseInt((gbtn.textContent || '').replace(/[^\d]/g, ''), 10) || 1;
      var lines = ta ? ta.value.replace(/\r\n/g, '\n').split('\n') : [];
      return {
        el: gbtn,
        raw: lines[ln - 1] || '',
        ln: ln
      };
    }
    var crow = el.closest('.code-gutter-row');
    if (crow) {
      var wrap2 = crow.closest('.code-hl-wrap');
      var ta2 = wrap2 ? wrap2.querySelector('textarea.runner-editor') : null;
      var ln2 = parseInt((crow.textContent || '').replace(/[^\d]/g, ''), 10) || 1;
      var lines2 = ta2 ? ta2.value.replace(/\r\n/g, '\n').split('\n') : [];
      return {
        el: crow,
        raw: lines2[ln2 - 1] || '',
        ln: ln2
      };
    }
    return null;
  }

  // Force legacy code-explain mode to 'off' so legacy giant tooltip never pops alongside #cp-hover-bubble
  try { localStorage.setItem('v12_code_explain_mode', 'off'); } catch (_) {}
  if (typeof window.v12HideCodeTooltip === 'function') {
    try { window.v12HideCodeTooltip(); } catch (_) {}
  }

  document.addEventListener('mousemove', function (ev) {
    var hit = resolveRowTarget(ev.target);
    if (!hit) {
      if (activeRow) hideBubble();
      return;
    }
    if (activeRow && activeRow !== hit.el) {
      activeRow.classList.remove('cp-row-active');
    }
    activeRow = hit.el;
    activeRow.classList.add('cp-row-active');

    var exp = getLineExplanation(hit.el, hit.raw, hit.ln);
    if (!exp) {
      if (bubbleEl) bubbleEl.classList.remove('visible');
      return;
    }
    var rect = hit.el.getBoundingClientRect();
    positionBubble(rect, ev.clientX, exp, hit.ln + '|' + hit.raw);
  }, { passive: true });

  document.addEventListener('mouseleave', hideBubble);
  window.addEventListener('scroll', hideBubble, { passive: true, capture: true });
})();
