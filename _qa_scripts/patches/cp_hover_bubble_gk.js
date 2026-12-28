/* v17-cp-hover-bubble-gk-v1 — Exact OS/PL Zero-Point Compact Hover Bubble for GK v17.0 (49 stages + 32 standalone)
 * - Uses every stage's authored specific per-line explanation (data-exp / data-explain)
 * - Pure mouseover hover right BELOW the hovered line (flips ABOVE if near bottom)
 * - Hides bulky #globalCodeExplainBar & legacy tooltip; zero clicks required
 */
(function initGkHoverBubble() {
  'use strict';
  if (window.__v17CpHoverBubbleInit) return;
  window.__v17CpHoverBubbleInit = true;

  var bubbleEl = null;
  var activeLine = null;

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
    if (activeLine) {
      activeLine.classList.remove('cp-row-active');
      activeLine = null;
    }
    if (bubbleEl) bubbleEl.classList.remove('visible');
  }

  function positionBubble(lineRect, clientX, text, key) {
    if (!text) { hideBubble(); return; }
    var b = ensureBubble();
    if (b.dataset.curKey !== key) {
      b.textContent = text;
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

  // Silence legacy click/hover tooltip handlers so only #cp-hover-bubble renders
  window.showTooltip = function () {};
  window.hideTooltip = function () {};

  document.addEventListener('mousemove', function (ev) {
    var el = ev.target && ev.target.nodeType === 1 ? ev.target.closest('.code-line') : null;
    if (!el) {
      if (activeLine) hideBubble();
      return;
    }
    var exp = (el.getAttribute('data-exp') || el.getAttribute('data-explain') || '').trim();
    if (!exp) {
      if (activeLine) hideBubble();
      return;
    }
    if (activeLine && activeLine !== el) activeLine.classList.remove('cp-row-active');
    activeLine = el;
    activeLine.classList.add('cp-row-active');
    positionBubble(el.getBoundingClientRect(), ev.clientX, exp, exp.slice(0, 48));
  }, { passive: true });

  document.addEventListener('mouseleave', hideBubble);
  window.addEventListener('scroll', hideBubble, { passive: true, capture: true });
})();
