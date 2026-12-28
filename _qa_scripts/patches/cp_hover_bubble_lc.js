/* v21-cp-hover-bubble-lc-v2 — Deep Algorithmic Hover Explainer + Full-Line Hover (Solutions + Practice Editor Textarea + Gutter)
 * - Exact OS/PL Zero-Point compact bubble (#cp-hover-bubble) flush right BELOW the hovered line (flips ABOVE near bottom)
 * - Works on EVERY code line: Solutions tab (.code-line), Logic/Systems tab (.code-line), AND Practice Editor (#practiceEditor textarea + #editorGutter)
 * - Deep semantic analyzer: reads active problem metadata, scans classes/helper methods/data-structures across the full snippet,
 *   and explains WHAT each line does logically/in-memory and WHY — ZERO generic "מבצע את הפעולה" filler anywhere!
 */
(function initLcHoverBubble(global) {
  'use strict';
  if (global.__v21LcCpHoverBubbleInit) return;
  global.__v21LcCpHoverBubbleInit = true;

  var bubbleEl = null;
  var activeEl = null;
  var edHighlightEl = null;
  var typingMuted = false;

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;')
      .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }
  function C(s) {
    return '<code dir="ltr">' + esc(s) + '</code>';
  }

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

  function ensureEdHighlight(shell) {
    if (!shell) return null;
    if (!edHighlightEl || !shell.contains(edHighlightEl)) {
      edHighlightEl = shell.querySelector('#cp-ed-line-hl');
      if (!edHighlightEl) {
        edHighlightEl = document.createElement('div');
        edHighlightEl.id = 'cp-ed-line-hl';
        edHighlightEl.style.cssText = 'position:absolute;left:0;right:0;pointer-events:none;background:rgba(56,189,248,0.13);border-left:3px solid #38bdf8;z-index:2;display:none;transition:top 0.05s ease;';
        if (getComputedStyle(shell).position === 'static') shell.style.position = 'relative';
        shell.appendChild(edHighlightEl);
      }
    }
    return edHighlightEl;
  }

  function hideBubble() {
    if (activeEl) {
      activeEl.classList.remove('cp-row-active');
      activeEl = null;
    }
    if (edHighlightEl) edHighlightEl.style.display = 'none';
    if (bubbleEl) bubbleEl.classList.remove('visible');
    var oldPop = document.getElementById('codeHoverPopover');
    if (oldPop) oldPop.classList.add('hidden');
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

    var bw = b.offsetWidth || 340;
    var bh = b.offsetHeight || 60;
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

  // ==================== PROBLEM & CODE CONTEXT ANALYZER ====================
  function getActiveProblemContext() {
    var ctx = { id: 0, title: '', pat: '', isEn: false };
    try {
      ctx.isEn = !!document.getElementById('btnLangEn')?.classList.contains('active');
      var numEl = document.querySelector('#pvTitleBar .p-num');
      var pid = numEl ? parseInt((numEl.textContent || '').replace(/[^\d]/g, ''), 10) : 0;
      if (pid && typeof global.__V18_GET_PROBS__ === 'function') {
        var probs = global.__V18_GET_PROBS__() || [];
        for (var i = 0; i < probs.length; i++) {
          if (probs[i].id === pid) {
            ctx.id = pid;
            ctx.title = ctx.isEn ? (probs[i].title_en || probs[i].title || '') : (probs[i].title_he || probs[i].title || '');
            ctx.pat = ctx.isEn ? (probs[i].pat_en || '') : (probs[i].pat_he || '');
            break;
          }
        }
      }
      if (!ctx.title) {
        var tEl = document.querySelector('#pvTitleBar, .detail-title, h1, h2');
        ctx.title = tEl ? tEl.textContent.trim().replace(/^#\d+\s*/, '').slice(0, 70) : '';
      }
    } catch (_) {}
    return ctx;
  }

  function analyzeSnippet(lines) {
    var syms = {};
    var helpers = {};
    var fnByLine = [];
    var curFn = '';
    var curClass = '';

    for (var i = 0; i < lines.length; i++) {
      var raw = String(lines[i] || '');
      var ln = raw.trim();
      var m;
      if ((m = ln.match(/^(?:public\s+)?(?:class|struct)\s+([A-Za-z_]\w*)/))) curClass = m[1];
      if ((m = ln.match(/^def\s+([A-Za-z_]\w*)\s*\(([^)]*)\)/)) ||
          (m = ln.match(/^(?:export\s+)?function\s+([A-Za-z_]\w*)\s*\(([^)]*)\)/)) ||
          (m = ln.match(/^(?:pub\s+)?(?:fn|fun|func)\s+([A-Za-z_]\w*)\s*\(([^)]*)\)/))) {
        curFn = m[1];
        helpers[curFn] = { params: m[2].trim(), startLine: i, body: '' };
      } else if ((m = ln.match(/^(?:public|private|protected|static|\s)*[\w<>\[\]*&:\s]+?\s+([A-Za-z_]\w*)\s*\(([^)]*)\)\s*(?:const\s*)?\{$/)) && !/^(if|for|while|switch|catch|return|new)$/.test(m[1])) {
        curFn = m[1];
        helpers[curFn] = { params: m[2].trim(), startLine: i, body: '' };
      }
      fnByLine.push({ fn: curFn, cls: curClass });
      if (curFn && helpers[curFn]) helpers[curFn].body += '\n' + ln;

      // Detect symbol roles (including self.xxx)
      if ((m = ln.match(/^(?:(?:const|let|var|val|int|long|auto|mut)\s+)?((?:self\.|this\.)?[A-Za-z_]\w*)\s*(?::[^=]+)?=\s*(.+?);?\s*(?:\/\/.*|#.*)?$/))) {
        var name = m[1], rhs = m[2].trim();
        var base = name.replace(/^(?:self|this)\./, '');
        if (/^(?:\{\}|dict\(|defaultdict|Counter|new\s+(?:Hash|Tree|LinkedHash)?Map|new\s+Dictionary|make\(map|HashMap::new|unordered_map)/.test(rhs) || /^\{[^:]+:/.test(rhs)) {
          syms[name] = syms[base] = /bracket|pair|match/i.test(base) ? 'bracketmap' : (/cache/i.test(base) ? 'cache' : 'map');
        } else if (/^(?:set\(|new\s+(?:Hash|Tree)?Set|HashSet::new|unordered_set)/.test(rhs)) {
          syms[name] = syms[base] = 'set';
        } else if (/^(?:deque\(|new\s+LinkedList|new\s+Queue|VecDeque::new|queue<)/.test(rhs)) {
          syms[name] = syms[base] = 'queue';
        } else if (/^(?:new\s+PriorityQueue|priority_queue|BinaryHeap)/.test(rhs)) {
          syms[name] = syms[base] = 'heap';
        } else if (/^(?:\[\]|list\(|new\s+ArrayList|new\s+List|Vec::new|vec!|vector<)/.test(rhs)) {
          syms[name] = syms[base] = /stack|st\b/i.test(base) ? 'stack' : (/dp|memo/i.test(base) ? 'dp' : (/res|ans|out/i.test(base) ? 'result' : 'list'));
        } else if (/^(?:Node|ListNode|DNode)\(/.test(rhs) || /new\s+(?:Node|ListNode)\(/.test(rhs)) {
          syms[name] = syms[base] = 'node';
        } else if (/TreeNode/.test(rhs)) {
          syms[name] = syms[base] = 'treenode';
        }
      }
      if (/\b(?:self\.)?left\s*,\s*(?:self\.)?right\s*=\s*Node\(/.test(ln)) {
        syms['self.left'] = syms['left'] = syms['self.right'] = syms['right'] = 'sentinel';
      }
      if ((m = ln.match(/(?:HashMap|Map|Dictionary|unordered_map|BTreeMap)\s*<[^>]+>\s+([A-Za-z_]\w*)/))) syms[m[1]] = 'map';
      if ((m = ln.match(/(?:HashSet|Set|unordered_set)\s*<[^>]+>\s+([A-Za-z_]\w*)/))) syms[m[1]] = 'set';
      if ((m = ln.match(/(?:Queue|Deque|ArrayDeque)\s*<[^>]+>\s+([A-Za-z_]\w*)/))) syms[m[1]] = 'queue';
      if ((m = ln.match(/(?:Stack)\s*<[^>]+>\s+([A-Za-z_]\w*)/))) syms[m[1]] = 'stack';
      if ((m = ln.match(/(?:PriorityQueue|priority_queue)\s*<[^>]+>\s+([A-Za-z_]\w*)/))) syms[m[1]] = 'heap';
    }

    // Infer helper method roles from their bodies
    Object.keys(helpers).forEach(function (k) {
      var b = helpers[k].body;
      if (/\.prev\b/.test(b) && /\.next\b/.test(b)) {
        if (/remove|unlink|del|evict/i.test(k)) helpers[k].role = 'dll_remove';
        else if (/insert|add|append|push/i.test(k)) helpers[k].role = 'dll_insert';
      } else if (/^dfs$/i.test(k) || /dfs|explore/i.test(k)) {
        helpers[k].role = 'dfs';
      } else if (/^bfs$/i.test(k)) {
        helpers[k].role = 'bfs';
      } else if (/backtrack|bt/i.test(k)) {
        helpers[k].role = 'backtrack';
      } else if (/find|union/i.test(k)) {
        helpers[k].role = 'uf';
      }
    });

    return { syms: syms, helpers: helpers, fnByLine: fnByLine };
  }

  function describeSymHe(name, syms) {
    var role = syms[name] || syms[name.replace(/^(?:self|this)\./, '')];
    if (role === 'cache') return 'מילון המטמון ' + C(name);
    if (role === 'bracketmap') return 'מפת ההתאמה של הסוגריים ' + C(name);
    if (role === 'map') return 'טבלת הגיבוב ' + C(name);
    if (role === 'set') return 'קבוצת הייחודיים ' + C(name);
    if (role === 'queue') return 'התור ' + C(name);
    if (role === 'stack') return 'המחסנית ' + C(name);
    if (role === 'heap') return 'הערימה ' + C(name);
    if (role === 'dp') return 'טבלת ה-DP ' + C(name);
    if (role === 'result') return 'רשימת התוצאה ' + C(name);
    if (role === 'sentinel') return 'צומת הזקיף ' + C(name);
    if (role === 'node') return 'צומת הרשימה ' + C(name);
    if (role === 'treenode') return 'צומת העץ ' + C(name);
    if (role === 'list') return 'הרשימה ' + C(name);
    return C(name);
  }

  function splitInlineComment(rawLine, langId) {
    var s = String(rawLine || '').trim();
    var cmt = '';
    if (langId === 'python') {
      if (s.startsWith('#')) return { code: '', cmt: s.replace(/^#+\s*/, '').trim() };
      var inS = false, q = '';
      for (var i = 0; i < s.length; i++) {
        var ch = s[i];
        if (inS) { if (ch === '\\') i++; else if (ch === q) inS = false; }
        else if (ch === '"' || ch === "'") { inS = true; q = ch; }
        else if (ch === '#') { cmt = s.slice(i + 1).trim(); s = s.slice(0, i).trim(); break; }
      }
      return { code: s, cmt: cmt };
    }
    if (s.startsWith('//')) return { code: '', cmt: s.replace(/^\/\/+\s*/, '').trim() };
    if (s.startsWith('/*') || /^\*(?:\s|$)/.test(s)) return { code: '', cmt: s.replace(/^\/?\*+\s*/, '').replace(/\*+\/$/, '').trim() };
    var idx = s.indexOf('//');
    if (idx > 0 && s.slice(0, idx).split('"').length % 2 === 1) {
      cmt = s.slice(idx + 2).trim();
      s = s.slice(0, idx).trim();
    }
    return { code: s, cmt: cmt };
  }

  function explainExprMeaningHe(expr, syms) {
    var e = String(expr || '').trim();
    var m;
    if ((m = e.match(/^len\((.+)\)$/)) || (m = e.match(/^(.+)\.(?:length|size\(\)|Count|len\(\))$/))) {
      return 'האורך/כמות האיברים של ' + describeSymHe(m[1].trim(), syms);
    }
    if ((m = e.match(/^max\((.+),\s*(.+)\)$/)) || (m = e.match(/^(?:Math|std)::max\((.+),\s*(.+)\)$/)) || (m = e.match(/^Math\.max\((.+),\s*(.+)\)$/))) {
      return 'הערך הגדול מבין ' + C(m[1].trim()) + ' לבין ' + C(m[2].trim());
    }
    if ((m = e.match(/^min\((.+),\s*(.+)\)$/)) || (m = e.match(/^(?:Math|std)::min\((.+),\s*(.+)\)$/)) || (m = e.match(/^Math\.min\((.+),\s*(.+)\)$/))) {
      return 'הערך הקטן מבין ' + C(m[1].trim()) + ' לבין ' + C(m[2].trim());
    }
    if (/^r\s*-\s*l\s*\+\s*1$/.test(e) || /^right\s*-\s*left\s*\+\s*1$/.test(e)) {
      return 'גודל החלון הגולש הנוכחי (' + C(e) + ' — מספר האיברים בין המצביע השמאלי לימני כולל קצוות)';
    }
    if (/^target\s*-\s*\w+$/.test(e)) {
      var sub = e.split('-')[1].trim();
      return 'הערך המשלים הדרוש כדי להגיע ליעד ' + C('target') + ' יחד עם ' + C(sub) + ' (' + C(e) + ')';
    }
    if (/^price\s*-\s*lowest$|^prices\[\w+\]\s*-\s*min/i.test(e)) {
      return 'הרווח האפשרי ממכירה במחיר הנוכחי לאחר קנייה במחיר הנמוך ביותר שנצפה עד כה (' + C(e) + ')';
    }
    if ((m = e.match(/^([A-Za-z_][\w.]*)\[-1\]\[(\d+)\]$/))) {
      return (m[2] === '1' ? 'נקודת הסיום של המקטע האחרון שנשמר ב-' : 'רכיב ' + C(m[2]) + ' של האיבר האחרון ב-') + describeSymHe(m[1], syms);
    }
    if ((m = e.match(/^([A-Za-z_][\w.]*)\[-1\]$/))) {
      return 'האיבר האחרון/העליון בתוך ' + describeSymHe(m[1], syms);
    }
    if ((m = e.match(/^([A-Za-z_][\w.]*)\[0\]$/))) {
      return 'האיבר הראשון של ' + describeSymHe(m[1], syms);
    }
    if (/^(?:self\.)?left\.next$/.test(e)) {
      return 'הצומת הראשון האמיתי ברשימה הדו-כיוונית — הפריט הישן ביותר שלא היה בשימוש (LRU)';
    }
    if (/^(?:self\.)?right\.prev$/.test(e)) {
      return 'הצומת האחרון האמיתי ברשימה הדו-כיוונית — הפריט שהיה בשימוש לאחרונה (MRU)';
    }
    if (/^Node\((.+)\)$|^new\s+Node\((.+)\)$/.test(e)) {
      return 'צומת חדש ברשימה הדו-כיוונית עם הערכים ' + C(e);
    }
    return C(e);
  }

  function explainSpecificLine(lines, idx, langId, isEn, ctx, analysis) {
    var raw = String(lines[idx] || '');
    var parts = splitInlineComment(raw, langId);
    var s = parts.code;
    var cmt = parts.cmt;
    var ana = analysis || analyzeSnippet(lines);
    var syms = ana.syms;
    var helpers = ana.helpers;
    var loc = ana.fnByLine[idx] || { fn: '', cls: '' };
    var cmtNote = cmt ? (isEn ? ' (Note: ' + esc(cmt) + ')' : ' — הערת קוד: ' + esc(cmt)) : '';
    var probTag = ctx && ctx.title ? (isEn ? ' in "' + esc(ctx.title) + '"' : ' בפתרון "' + esc(ctx.title) + '"') : '';
    var patHint = ctx && ctx.pat ? (isEn ? ' [' + esc(ctx.pat) + ']' : ' (תבנית: ' + esc(ctx.pat) + ')') : '';

    if (!s && !cmt) return '';
    if (!s && cmt) {
      if (/remove node/i.test(cmt)) return isEn ? 'Section comment: helper that unlinks a node from the doubly linked list in O(1).' : 'כותרת פונקציית עזר: מנתקת צומת קיים מהרשימה הדו-כיוונית בזמן O(1) ללא סריקה.';
      if (/insert node/i.test(cmt)) return isEn ? 'Section comment: helper that inserts a node at the MRU (rightmost) end in O(1).' : 'כותרת פונקציית עזר: מכניסה צומת לקצה הימני של הרשימה (השימוש האחרון — MRU) בזמן O(1).';
      if (/merge/i.test(cmt)) return isEn ? 'Comment: overlapping intervals detected — extend the end boundary.' : 'הערה: זוהתה חפיפה בין המקטעים — מאחדים אותם על-ידי הרחבת נקודת הסיום.';
      if (/lru/i.test(cmt)) return isEn ? 'Comment: evict the Least Recently Used item from both the linked list and the hash map.' : 'הערה: מפנה את הפריט הישן ביותר (LRU) גם מהרשימה המקושרת וגם ממילון הגיבוב.';
      return isEn ? 'Code comment explaining the next step: ' + esc(cmt) : 'הסבר מתוך הקוד לשלב הבא: ' + esc(cmt);
    }

    // Bare closing delimiters or multi-line condition continuation
    if (/^[}\]);,]+$/.test(s)) {
      if (s === '):') return isEn ? 'Closes the multi-line condition header and begins the guarded block.' : 'סוגר את התנאי הרב-שורתי ומתחיל את הבלוק שיתבצע אם התנאי מתקיים.';
      return isEn ? 'Closes the current code block (' + C(s) + ').' : 'סוגר את טווח הבלוק הנוכחי (' + C(s) + ') וחוזר לרמת הקינון הקודמת.';
    }
    if (/^else\s*:?\{?$/.test(s) || /^\}\s*else\s*\{?$/.test(s)) {
      return isEn ? 'Alternative branch: runs only when the preceding if-condition evaluated to false.' : 'ענף חלופי: מתבצע רק כאשר התנאי ב-' + C('if') + ' שלפניו לא התקיים (למשל כשאין חפיפה או כשהמפתח לא נמצא).';
    }
    if (/^if\s*\($/.test(s)) {
      return isEn ? 'Starts a multi-line guard condition checking boundary/validity criteria before continuing.' : 'פותח תנאי רב-שורתי שבודק תנאי עצירה / גבולות לפני המשך עיבוד הצעד הנוכחי.';
    }

    var m;

    // Multi-line boolean continuation lines (e.g. inside `if (\n r not in range(rows)\n or c not in range(cols)...`)
    if ((m = s.match(/^(?:or|and|\|\||&&)?\s*([A-Za-z_]\w*)\s+not\s+in\s+range\(([^)]+)\)$/))) {
      return isEn
        ? 'Bounds check: verifies whether coordinate ' + C(m[1]) + ' stepped outside valid range ' + C('0..' + m[2] + '-1') + '.'
        : 'בדיקת גבולות מטריצה: מוודא אם האינדקס ' + C(m[1]) + ' חרג מחוץ לטווח התקין ' + C('0..' + m[2] + '-1') + ' (אם כן — עוצרים את הסריקה).';
    }
    if ((m = s.match(/^(?:or|and|\|\||&&)\s*([A-Za-z_]\w*\[[^\]]+\](?:\[[^\]]+\])?)\s*(==|!=)\s*(.+)$/))) {
      var valDesc = m[3] === '"0"' || m[3] === "'0'" ? 'מים (' + C(m[3]) + ')' : C(m[3]);
      return isEn
        ? 'Additional stop condition: checks if ' + C(m[1]) + ' ' + C(m[2]) + ' ' + C(m[3]) + '.'
        : 'תנאי עצירה נוסף: בודק האם התא ' + C(m[1]) + (m[2] === '==' ? ' שווה ל-' : ' שונה מ-') + valDesc + ' ולכן אין צורך להמשיך ממנו.';
    }
    if ((m = s.match(/^(?:or|and|\|\||&&)\s*\(([^)]+)\)\s+in\s+([A-Za-z_]\w*)$/))) {
      return isEn
        ? 'Visited check: stops immediately if coordinates ' + C('(' + m[1] + ')') + ' were already visited in ' + C(m[2]) + ' (prevents infinite loops).'
        : 'מניעת ביקור כפול ולולאות אינסופיות: בודק אם המיקום ' + C('(' + m[1] + ')') + ' כבר סומן בעבר בתוך ' + describeSymHe(m[2], syms) + '.';
    }

    // Imports / includes / package
    if ((m = s.match(/^(?:from\s+([\w.]+)\s+import\s+(.+)|import\s+(.+)|using\s+([^;]+);?|use\s+([^;]+);?|#include\s+([<"][^>"]+[>"])|package\s+(\w+))/))) {
      var target = m[2] ? (C(m[2]) + (isEn ? ' from ' : ' מתוך ') + C(m[1])) : C((m[3] || m[4] || m[5] || m[6] || m[7] || '').trim());
      return isEn ? 'Imports ' + target + ' to provide standard structures/algorithms used below.' : 'טוען את ' + target + ' כדי להשתמש במבני הנתונים והכלים הנדרשים לאלגוריתם.';
    }

    // Class / Struct / Impl
    if ((m = s.match(/^(?:public\s+)?(?:class|struct|impl)\s+([A-Za-z_]\w*)/))) {
      var clsName = m[1];
      if (clsName === 'Solution') {
        return isEn ? 'Declares the main ' + C('Solution') + ' wrapper class' + probTag + patHint + '.' : 'מגדיר את מחלקת הפתרון הראשית ' + C('Solution') + probTag + patHint + '.';
      }
      if (/^Node$|^DNode$|^ListNode$/i.test(clsName)) {
        return isEn ? 'Defines a doubly/singly linked list node class ' + C(clsName) + ' storing data plus prev/next links for O(1) pointer updates.' : 'מגדיר מחלקת צומת ' + C(clsName) + ' עבור רשימה מקושרת, המחזיקה את המפתח/ערך ומצביעים לצמתים סמוכים כדי לבצע שינויים ב-O(1).';
      }
      if (/LRU|Cache/i.test(clsName)) {
        return isEn ? 'Defines the ' + C(clsName) + ' data structure combining a Hash Map (O(1) lookup) with a Doubly Linked List (O(1) eviction).' : 'מגדיר את מחלקת המטמון ' + C(clsName) + ', המשלבת טבלת גיבוב (גישה ב-O(1)) עם רשימה דו-כיוונית (פינוי פריט ישן ב-O(1)).';
      }
      return isEn ? 'Defines data structure ' + C(clsName) + probTag + '.' : 'מגדיר את מחלקת מבנה הנתונים ' + C(clsName) + probTag + ', שמרכזת את המצב הפנימי והפעולות הנדרשות.';
    }
    if (/^(?:public|private|protected)\s*:\s*$/.test(s)) {
      return isEn ? 'Sets member visibility to ' + C(s.replace(':', '').trim()) + ' for subsequent methods.' : 'מגדיר את רמת הגישה ' + C(s.replace(':', '').trim()) + ' עבור המתודות והשדות שמתחת.';
    }

    // Function / Method signature
    if ((m = s.match(/^def\s+([A-Za-z_]\w*)\s*\(([^)]*)\)(?:\s*->\s*([^:]+))?\s*:/))) {
      var fnN = m[1], pClean = m[2].replace(/\bself\s*,?\s*/, '').trim(), rT = m[3] ? m[3].trim() : '';
      if (fnN === '__init__') {
        return isEn
          ? 'Constructor ' + C('__init__') + ': initializes a new ' + C(loc.cls || 'object') + ' instance' + (pClean ? ' with ' + C(pClean) : '') + '.'
          : 'בנאי המחלקה ' + C(loc.cls || '__init__') + ': מאתחל אובייקט חדש עם הפרמטרים ' + C(pClean || 'ללא') + ' ומכין את מבני הנתונים הפנימיים.';
      }
      if (helpers[fnN] && helpers[fnN].role === 'dll_remove') {
        return isEn
          ? 'Helper ' + C('remove(node)') + ': unlinks an existing node from the doubly linked list in O(1) without touching other nodes.'
          : 'פונקציית עזר ' + C('remove(node)') + ': מנתקת צומת נתון מהרשימה הדו-כיוונית בזמן O(1) על-ידי חיבור שכניו ישירות זה לזה.';
      }
      if (helpers[fnN] && helpers[fnN].role === 'dll_insert') {
        return isEn
          ? 'Helper ' + C('insert(node)') + ': places a node right before the right sentinel (Most Recently Used position) in O(1).'
          : 'פונקציית עזר ' + C('insert(node)') + ': משבצת צומת מיד לפני הזקיף הימני — כלומר הופכת אותו לפריט שהיה בשימוש האחרון ביותר (MRU) ב-O(1).';
      }
      if (/^get$/i.test(fnN)) {
        return isEn ? 'Lookup method ' + C('get(' + pClean + ')') + ': fetches the value for ' + C(pClean) + ' in O(1) and refreshes its recency.' : 'מתודת שליפה ' + C('get(' + pClean + ')') + ': מחפשת את הערך של ' + C(pClean) + ' ב-O(1), מעדכנת אותו כשימוש אחרון (MRU), או מחזירה -1 אם אינו קיים.';
      }
      if (/^put$/i.test(fnN)) {
        return isEn ? 'Insert/update method ' + C('put(' + pClean + ')') + ': writes the key-value pair in O(1) and evicts the LRU item if capacity is exceeded.' : 'מתודת הכנסה/עדכון ' + C('put(' + pClean + ')') + ': שומרת את הצמד ב-O(1) כשימוש אחרון, ואם חורגים מהקיבולת — מפנה את הפריט הישן ביותר (LRU).';
      }
      if (/^dfs$/i.test(fnN)) {
        return isEn ? 'Recursive DFS helper ' + C('dfs(' + pClean + ')') + ': floods/explores all connected components reachable from (' + C(pClean) + ').' : 'פונקציית עזר רקורסיבית ' + C('dfs(' + pClean + ')') + ': סורקת לעומק את כל התאים/הצמתים המחוברים החל מנקודה ' + C(pClean) + ' ומסמנת אותם כמבוקרים.';
      }
      return isEn
        ? 'Defines ' + C(fnN) + (pClean ? ' receiving ' + C(pClean) : '') + (rT ? ' returning ' + C(rT) : '') + probTag + '.'
        : 'מגדיר את הפונקציה ' + C(fnN) + (pClean ? ' שמקבלת ' + C(pClean) : '') + (rT ? ' ומחזירה ערך מסוג ' + C(rT) : '') + probTag + '.';
    }
    if ((m = s.match(/^(?:export\s+)?(?:function\s+([A-Za-z_]\w*)|(?:var|let|const)\s+([A-Za-z_]\w*)\s*=\s*(?:function)?)\s*\(([^)]*)\)/)) ||
        (m = s.match(/^(?:pub\s+)?(?:fn|fun|func)\s+([A-Za-z_]\w*)\s*\(([^)]*)\)(?:\s*(?:->|:)?\s*([^{\n]+))?/))) {
      var fn2 = m[1] || m[2];
      var params2 = m[3] !== undefined && s.startsWith('func') === false && !s.startsWith('pub') && !s.startsWith('fn') && !s.startsWith('fun') ? m[3] : m[2];
      return isEn
        ? 'Defines function ' + C(fn2) + ' taking ' + C((params2 || '').trim() || 'no params') + probTag + '.'
        : 'מגדיר את הפונקציה ' + C(fn2) + ' עם הקלטים ' + C((params2 || '').trim() || 'ללא') + probTag + '.';
    }
    if ((m = s.match(/^(?:public|private|protected|static|virtual|inline|\s)*([\w<>\[\]*&:\s]+?)\s+([A-Za-z_]\w*)\s*\(([^)]*)\)\s*(?:const\s*)?\{$/)) && !/^(if|for|while|switch|catch|return|new)$/.test(m[2])) {
      return isEn
        ? 'Declares method ' + C(m[2]) + ' taking ' + C(m[3].trim() || 'none') + ' and returning ' + C(m[1].trim()) + probTag + '.'
        : 'מגדיר את המתודה ' + C(m[2]) + ' שמקבלת ' + C(m[3].trim() || 'ללא') + ' ומחזירה ' + C(m[1].trim()) + probTag + '.';
    }

    // ==================== MULTI-TARGET / TUPLE UNPACKING & CHAINED POINTER REWIRING ====================
    // 1. Linked list pointer unlink: prev.next, nxt.prev = nxt, prev
    if (/^prev\.next\s*,\s*nxt\.prev\s*=\s*nxt\s*,\s*prev$/.test(s)) {
      return isEn
        ? 'Unlinks the node in O(1): connects its predecessor (' + C('prev') + ') directly to its successor (' + C('nxt') + ') in both directions, bypassing the removed node.'
        : 'מנתק את הצומת מהרשימה הדו-כיוונית ב-O(1): מחבר את הצומת שלפניו (' + C('prev') + ') ישירות לצומת שאחריו (' + C('nxt') + ') בשני הכיוונים, כך שהצומת האמצעי "מדולג" ונשלף החוצה.';
    }
    // 2. Doubly linked list insert: prev.next = nxt.prev = node  OR  node.next, node.prev = nxt, prev
    if (/^prev\.next\s*=\s*nxt\.prev\s*=\s*node$/.test(s)) {
      return isEn
        ? 'Points both neighbors (' + C('prev.next') + ' and ' + C('nxt.prev') + ') to the newly inserted ' + C('node') + ' so it is spliced cleanly between them.'
        : 'מחבר את שני השכנים אל הצומת החדש: המצביע קדימה של ' + C('prev') + ' והמצביע אחורה של ' + C('nxt') + ' מצביעים כעת אל ' + C('node') + ', כך שהוא משולב ביניהם.';
    }
    if (/^node\.next\s*,\s*node\.prev\s*=\s*nxt\s*,\s*prev$/.test(s)) {
      return isEn
        ? 'Completes the insertion by setting ' + C('node') + '\'s own forward (' + C('next') + ') and backward (' + C('prev') + ') links to its two neighbors.'
        : 'משלים את החיבור מתוך הצומת עצמו: מכוון את ' + C('node.next') + ' אל הזקיף הימני (' + C('nxt') + ') ואת ' + C('node.prev') + ' אל הצומת שלפניו (' + C('prev') + ').';
    }
    // 3. Sentinel initialization: self.left, self.right = Node(0, 0), Node(0, 0)
    if (/^(?:self\.)?left\s*,\s*(?:self\.)?right\s*=\s*Node\(/.test(s)) {
      return isEn
        ? 'Creates two dummy sentinel nodes (' + C('left') + ' for LRU end, ' + C('right') + ' for MRU end) so insert/remove never need null edge-case checks.'
        : 'יוצר שני צמתי זקיף דמי (' + C('left') + ' בצד ה-LRU הישן ו-' + C('right') + ' בצד ה-MRU החדש), כדי שנוכל להכניס ולמחוק צמתים בלי בדיקות ' + C('None') + ' מסורבלות בקצוות.';
    }
    if (/^(?:self\.)?left\.next\s*,\s*(?:self\.)?right\.prev\s*=\s*(?:self\.)?right\s*,\s*(?:self\.)?left$/.test(s)) {
      return isEn
        ? 'Links the empty sentinels directly to each other (' + C('left <-> right') + '), representing an empty doubly linked list.'
        : 'מחבר את שני צמתי הזקיף ישירות זה לזה (' + C('left ⇄ right') + ') — זהו המצב ההתחלתי של רשימה דו-כיוונית ריקה, לפני שהוכנסו פריטים.';
    }
    // 4. Chained assignment a = b = val (e.g. self.prev = self.next = None)
    if ((m = s.match(/^([A-Za-z_][\w.]*)\s*=\s*([A-Za-z_][\w.]*)\s*=\s*(.+?);?\s*$/))) {
      var v3 = m[3].trim();
      if (/^(?:None|null|nullptr)$/.test(v3) && /prev|next|left|right/.test(m[1] + m[2])) {
        return isEn
          ? 'Initializes both links ' + C(m[1]) + ' and ' + C(m[2]) + ' to ' + C(v3) + ' (the new node is detached until inserted into the list).'
          : 'מאתחל את שני המצביעים ' + C(m[1]) + ' ו-' + C(m[2]) + ' ל-' + C(v3) + ' — הצומת החדש מנותק עדיין עד שיוכנס לרשימה.';
      }
      return isEn
        ? 'Assigns ' + C(v3) + ' simultaneously to both ' + C(m[1]) + ' and ' + C(m[2]) + '.'
        : 'מציב בו-זמנית את ' + explainExprMeaningHe(v3, syms) + ' גם ב-' + C(m[1]) + ' וגם ב-' + C(m[2]) + cmtNote + '.';
    }
    // 5. Tuple unpacking: a, b = x, y (e.g. rows, cols = len(grid), len(grid[0]), self.key, self.val = key, val, prev, nxt = node.prev, node.next)
    if ((m = s.match(/^([A-Za-z_][\w.]*(?:\s*,\s*[A-Za-z_][\w.]*)+)\s*=\s*(.+?);?\s*$/))) {
      var lhsParts = m[1].split(',').map(function (x) { return x.trim(); });
      var rhsRaw = m[2].trim();
      if (lhsParts.length === 2 && /rows/i.test(lhsParts[0]) && /cols/i.test(lhsParts[1])) {
        return isEn
          ? 'Stores the grid dimensions: ' + C(lhsParts[0]) + ' (number of rows) and ' + C(lhsParts[1]) + ' (number of columns) for boundary checks.'
          : 'שומר את ממדי המטריצה במשתנים ' + C(lhsParts[0]) + ' (מספר השורות) ו-' + C(lhsParts[1]) + ' (מספר העמודות), כדי לבדוק גבולות בסריקה.';
      }
      if (lhsParts.length === 2 && /prev/i.test(lhsParts[0]) && /nxt|next/i.test(lhsParts[1])) {
        return isEn
          ? 'Captures the two adjacent neighbors around the target position (' + C(lhsParts[0]) + ' and ' + C(lhsParts[1]) + ') before rewiring pointers.'
          : 'שומר במשתנים זמניים את שני הצמתים השכנים (' + C(lhsParts[0]) + ' שלפניו ו-' + C(lhsParts[1]) + ' שאחריו) לפני שמשנים את המצביעים ביניהם, כדי לא לאבד קישורים.';
      }
      if (lhsParts.length === 2 && /key/i.test(lhsParts[0]) && /val/i.test(lhsParts[1])) {
        return isEn
          ? 'Saves the key (' + C(lhsParts[0]) + ') and value (' + C(lhsParts[1]) + ') inside this node so we can also locate and delete its map key during LRU eviction.'
          : 'שומר בתוך הצומת גם את המפתח (' + C(lhsParts[0]) + ') וגם את הערך (' + C(lhsParts[1]) + ') — שמירת המפתח הכרחית כדי שנוכל למחוק אותו גם מהמילון בעת פינוי LRU.';
      }
      return isEn
        ? 'Unpacks and updates ' + lhsParts.map(C).join(', ') + ' simultaneously from ' + C(rhsRaw) + cmtNote + '.'
        : 'מציב בו-זמנית במשתנים ' + lhsParts.map(C).join(' ו-') + ' את הערכים מתוך ' + C(rhsRaw) + ' (הצבה מקבילית המונעת דריסת ערכים לפני חישוב)' + cmtNote + '.';
    }

    // ==================== DELETE / REMOVE / POP / HEAP / CACHE OPS ====================
    if ((m = s.match(/^del\s+([A-Za-z_][\w.]*)\[([^\]]+)\]$/))) {
      return isEn
        ? 'Deletes key ' + C(m[2].trim()) + ' from ' + C(m[1]) + ' in O(1), freeing its slot in memory.'
        : 'מוחק את המפתח ' + C(m[2].trim()) + ' מתוך ' + describeSymHe(m[1], syms) + ' בזמן O(1) — משחרר את הרשומה הישנה כך שגודל המבנה לא יחרוג מהקיבולת.';
    }
    if ((m = s.match(/^([A-Za-z_][\w.]*)\.(pop|popleft|shift|poll|Dequeue|Pop)\(([^)]*)\);?$/))) {
      var isQ = /popleft|shift|poll|Dequeue/i.test(m[2]) || syms[m[1]] === 'queue';
      return isEn
        ? (isQ ? 'Dequeues the oldest front element from ' : 'Pops and removes the top/last element from ') + C(m[1]) + ' in O(1).'
        : (isQ ? 'שולף ומסיר את האיבר הוותיק ביותר מראש ' : 'שולף ומסיר את האיבר העליון/האחרון מתוך ') + describeSymHe(m[1], syms) + ' (ב-O(1)' + (m[3].trim() ? ', פרמטר ' + C(m[3].trim()) : '') + ').';
    }
    if ((m = s.match(/^([A-Za-z_][\w.]*)\.(remove|discard|delete|erase|Remove)\((.+)\);?$/))) {
      var objR = m[1], argR = m[3].trim();
      if (/^(?:self|this)$/.test(objR) && helpers.remove && helpers.remove.role === 'dll_remove') {
        var isEvict = /lru/i.test(argR);
        return isEn
          ? (isEvict ? 'Unlinks the oldest LRU node (' + C(argR) + ') from the doubly linked list to evict it.' : 'Unlinks node ' + C(argR) + ' from its current position in the doubly linked list so it can be moved to the MRU end.')
          : (isEvict ? 'קורא ל-' + C('remove') + ' כדי לנתק את הצומת הישן ביותר (' + C(argR) + ') מהרשימה הדו-כיוונית ולפנות מקום במטמון.' : 'קורא ל-' + C('remove') + ' כדי לנתק את הצומת ' + C(argR) + ' ממיקומו הנוכחי ברשימה הדו-כיוונית, כהכנה להעברתו לקצה ה-MRU.');
      }
      return isEn
        ? 'Removes ' + C(argR) + ' from ' + C(objR) + ' (e.g., shrinking the sliding window or clearing stale state).'
        : 'מסיר את ' + C(argR) + ' מתוך ' + describeSymHe(objR, syms) + ' (למשל כדי לצמצם את החלון הגולש ולהיפטר מכפילות, או למחוק פריט שכבר לא רלוונטי).';
    }
    if ((m = s.match(/^(?:self|this)\.insert\((.+)\);?$/)) && helpers.insert && helpers.insert.role === 'dll_insert') {
      return isEn
        ? 'Calls ' + C('insert') + ' to place ' + C(m[1].trim()) + ' at the rightmost MRU end, marking it as the most recently used item.'
        : 'קורא ל-' + C('insert') + ' כדי להכניס את הצומת ' + C(m[1].trim()) + ' לקצה הימני של הרשימה, וכך לסמן שהוא היה בשימוש האחרון ביותר (MRU).';
    }
    if ((m = s.match(/^([A-Za-z_][\w.]*)\.(put|Add|set|emplace)\(([^,]+),\s*([^)]+)\);?$/))) {
      return isEn
        ? 'Stores key ' + C(m[3].trim()) + ' mapped to value ' + C(m[4].trim()) + ' inside ' + C(m[1]) + ' in O(1).'
        : 'רושם בתוך ' + describeSymHe(m[1], syms) + ' את המפתח ' + C(m[3].trim()) + ' עם הערך ' + C(m[4].trim()) + ' לגישה מהירה ב-O(1) בהמשך.';
    }
    if ((m = s.match(/^([A-Za-z_][\w.]*)\.(append|push|push_back|add|offer|enqueue|Enqueue|Push|insert)\((.+)\);?$/))) {
      var colName = m[1], argA = m[3].trim();
      var roleA = syms[colName] || syms[colName.replace(/^(?:self|this)\./, '')];
      if (roleA === 'set' || /visit|seen|charSet/i.test(colName)) {
        return isEn
          ? 'Marks ' + C(argA) + ' as seen/present inside ' + C(colName) + ' in O(1) so future checks recognize it immediately.'
          : 'מוסיף את ' + C(argA) + ' לתוך ' + describeSymHe(colName, syms) + ' ב-O(1) כדי לזכור שכבר ביקרנו/ראינו אותו ולמנוע עיבוד כפול.';
      }
      if (roleA === 'stack' || /stack/i.test(colName)) {
        return isEn
          ? 'Pushes ' + C(argA) + ' onto the top of ' + C(colName) + ' so the most recent item can be matched/processed first (LIFO).'
          : 'דוחף את ' + C(argA) + ' לראש ' + describeSymHe(colName, syms) + ' (LIFO) כדי שנמתין להתאמה שלו בסדר הפוך בהמשך.';
      }
      return isEn
        ? 'Appends ' + C(argA) + ' to ' + C(colName) + ' as part of building the solution.'
        : 'מוסיף את ' + C(argA) + ' לסוף ' + describeSymHe(colName, syms) + ' כחלק מבניית הפתרון הסופי.';
    }
    if ((m = s.match(/^([A-Za-z_][\w.]*)\.(sort|Sort)\((.*)\);?$/)) || /^sort\(|Arrays\.sort\(|Collections\.sort\(|slices\.Sort\(/.test(s)) {
      var keyNote = /pair\[0\]|\[0\]/.test(s) ? ' לפי נקודת ההתחלה של כל מקטע' : '';
      return isEn
        ? 'Sorts the data in O(n log n) (' + C(s.replace(/;$/, '')) + ') so overlapping or ordered elements become adjacent for a single linear pass.'
        : 'ממיין את הנתונים בזמן O(n log n)' + keyNote + ' (' + C(s.replace(/;$/, '')) + '), כדי שאיברים קרובים או חופפים יהיו צמודים זה לזה ונוכל לעבד אותם במעבר אחד יעיל.';
    }

    // ==================== RECURSIVE / HELPER CALLS (e.g. dfs(r + dr, c + dc)) ====================
    if ((m = s.match(/^(?:(?:self|this)\.)?([A-Za-z_]\w*)\((.*)\);?$/)) && !/^(if|for|while|return|switch|elif|print)$/.test(m[1])) {
      var callFn = m[1], callArgs = m[2].trim();
      if (/^dfs$/i.test(callFn)) {
        if (/dr|dc/.test(callArgs)) {
          return isEn
            ? 'Recursively calls ' + C('dfs(' + callArgs + ')') + ' to step into the neighboring cell and continue flooding the same connected island/component.'
            : 'קורא רקורסיבית ל-' + C('dfs(' + callArgs + ')') + ' כדי להתקדם לתא השכן בכיוון הנוכחי ולהמשיך לסמן את כל התאים המחוברים של אותו האי.';
        }
        return isEn
          ? 'Launches ' + C('dfs(' + callArgs + ')') + ' from this starting point to visit and mark the entire connected region.'
          : 'מפעיל סריקת עומק ' + C('dfs(' + callArgs + ')') + ' מנקודת ההתחלה הזו כדי לבקר ולסמן את כל האזור המחובר אליה לפני שממשיכים בסריקה.';
      }
      if (/^backtrack$/i.test(callFn)) {
        return isEn
          ? 'Recursively explores the next decision branch via ' + C(callFn + '(' + callArgs + ')') + ' with the updated partial choice.'
          : 'קורא רקורסיבית ל-' + C(callFn + '(' + callArgs + ')') + ' כדי לחקור את הענף הבא בעץ האפשרויות עם הבחירה החלקית המעודכנת.';
      }
      if (/^heapq\.heappush$/i.test(s.split('(')[0])) {
        return isEn ? 'Inserts a new element into the binary heap in O(log n) while maintaining the heap property.' : 'מכניס איבר חדש לערימה הבינארית בזמן O(log n) תוך שמירה על כך שהאיבר הקטן/גדול ביותר יישאר בראש.';
      }
      if (/^heapq\.heappop$/i.test(s.split('(')[0])) {
        return isEn ? 'Extracts the smallest element from the heap in O(log n).' : 'שולף ומסיר את האיבר הקטן ביותר מראש הערימה בזמן O(log n).';
      }
      return isEn
        ? 'Invokes helper ' + C(callFn) + ' with ' + C(callArgs || 'no arguments') + ' to perform its encapsulated sub-step.'
        : 'מפעיל את פונקציית העזר ' + C(callFn) + (callArgs ? ' עם ' + C(callArgs) : '') + ' כדי לבצע את תת-השלב המוגדר בה' + cmtNote + '.';
    }

    // ==================== RETURN STATEMENTS ====================
    if ((m = s.match(/^return\b\s*(.*?);?\s*$/))) {
      var rv = m[1].trim();
      if (!rv) return isEn ? 'Early exit: stops the current recursive/void call immediately without further processing.' : 'יציאה מוקדמת: עוצר מיד את הקריאה הנוכחית (למשל כשהגענו למקרה בסיס או תא מחוץ לגבולות) בלי להמשיך לעבד.';
      if (/^not\s+([A-Za-z_]\w*)$/.test(rv)) {
        var stN = rv.replace(/^not\s+/, '').trim();
        return isEn
          ? 'Returns ' + C('True') + ' only if ' + C(stN) + ' is completely empty (every opening item was properly closed); otherwise ' + C('False') + '.'
          : 'מחזיר ' + C('True') + ' רק אם ' + describeSymHe(stN, syms) + ' ריקה לגמרי בסיום (כלומר לכל פותח נמצא סוגר תואם); אם נשארו איברים לא סגורים — מחזיר ' + C('False') + '.';
      }
      if (/^(?:True|true)$/.test(rv)) return isEn ? 'Returns ' + C(rv) + ' — the target condition is verified.' : 'מחזיר ' + C(rv) + ' — כל דרישות הבעיה או תנאי ההצלחה התקיימו.';
      if (/^(?:False|false)$/.test(rv)) return isEn ? 'Returns ' + C(rv) + ' immediately — an invalid state or mismatch was detected, so no need to check further.' : 'מחזיר ' + C(rv) + ' מיד עם גילוי סתירה או חוסר התאמה — אין טעם להמשיך לבדוק את שאר הקלט.';
      if (rv === '-1') return isEn ? 'Returns ' + C('-1') + ' to signal that the requested key/target was not found.' : 'מחזיר ' + C('-1') + ' כסימן מוסכם שהמפתח או הערך המבוקש לא נמצא.';
      if (/^(?:None|null|nullptr|nil|0|\[\]|""|''|\{\})$/.test(rv)) {
        return isEn ? 'Returns base/empty answer ' + C(rv) + ' (edge case such as empty input or no valid solution).' : 'מחזיר את ערך הבסיס ' + C(rv) + ' — מטפל במקרה הקצה שבו הקלט ריק או שלא קיימת תוצאה.';
      }
      if (/^\[prevMap\[diff\],\s*i\]$/i.test(rv)) {
        return isEn ? 'Found the matching pair! Returns both indices: the earlier index stored in ' + C('prevMap[diff]') + ' and the current index ' + C('i') + '.' : 'נמצא הזוג שסכומו שווה ליעד! מחזיר מיד את שני האינדקסים: האינדקס הקודם ששמור ב-' + C('prevMap[diff]') + ' ואת האינדקס הנוכחי ' + C('i') + '.';
      }
      if (/\.val$/.test(rv)) {
        return isEn ? 'Returns the actual stored value (' + C(rv) + ') from the node we just looked up and refreshed.' : 'מחזיר את הערך השמור (' + C(rv) + ') מתוך הצומת שמצאנו ב-O(1) ושכבר קידמנו לראש ה-MRU.';
      }
      return isEn
        ? 'Returns the final computed result ' + C(rv) + cmtNote + '.'
        : 'מחזיר את התוצאה הסופית שנבנתה: ' + explainExprMeaningHe(rv, syms) + cmtNote + '.';
    }

    // ==================== LOOPS ====================
    if ((m = s.match(/^for\s+([A-Za-z_]\w*)\s*,\s*([A-Za-z_]\w*)\s+in\s+enumerate\(([^)]+)\)\s*:/))) {
      return isEn
        ? 'Single pass over ' + C(m[3].trim()) + ': gives both the index ' + C(m[1]) + ' and the element value ' + C(m[2]) + ' at each step.'
        : 'עובר במעבר אחד על כל איבר ' + C(m[2]) + ' מתוך ' + C(m[3].trim()) + ' יחד עם האינדקס שלו ' + C(m[1]) + ', כדי שנוכל גם לחשב וגם לזכור מיקומים.';
    }
    if ((m = s.match(/^for\s+start\s*,\s*end\s+in\s+([A-Za-z_]\w*)\s*:/))) {
      return isEn
        ? 'Iterates through every sorted interval unpacking its ' + C('start') + ' and ' + C('end') + ' boundaries to merge overlaps.'
        : 'עובר לפי הסדר על כל מקטע מתוך ' + C(m[1]) + ' ומפרק אותו לנקודת ההתחלה ' + C('start') + ' ונקודת הסיום ' + C('end') + ' לבדיקת חפיפה.';
    }
    if ((m = s.match(/^for\s+dr\s*,\s*dc\s+in\s+([A-Za-z_]\w*)\s*:/))) {
      return isEn
        ? 'Loops over the 4 cardinal direction offsets (' + C('dr, dc') + ') to visit up, down, left, and right neighbors.'
        : 'עובר על ארבעת כיווני התנועה (' + C('dr, dc') + ' — ימינה, שמאלה, למטה, למעלה) כדי לבקר את כל התאים השכנים של התא הנוכחי.';
    }
    if ((m = s.match(/^for\s+([A-Za-z_]\w*)\s+in\s+range\(([^)]+)\)\s*:/))) {
      var rng = m[2].trim();
      var extraRng = /^r$/.test(m[1]) ? ' (סריקת כל שורות המטריצה)' : (/^c$/.test(m[1]) ? ' (סריקת כל העמודות בשורה)' : (/^len\(/.test(rng) && /^r$/.test(m[1]) ? ' (הרחבת קצה החלון הימני צעד אחר צעד)' : ''));
      return isEn
        ? 'Iterates index ' + C(m[1]) + ' across ' + C('range(' + rng + ')') + '.'
        : 'מקדם את המשתנה ' + C(m[1]) + ' על פני הטווח ' + C('range(' + rng + ')') + extraRng + '.';
    }
    if ((m = s.match(/^for\s+(.+?)\s+in\s+(.+?)\s*:\s*$/))) {
      return isEn
        ? 'Iterates over every item ' + C(m[1].trim()) + ' in ' + C(m[2].trim()) + ' sequentially.'
        : 'סורק אחד-אחד את כל האיברים ' + C(m[1].trim()) + ' מתוך ' + C(m[2].trim()) + ' כדי לעדכן את מצב הפתרון בכל צעד.';
    }
    if ((m = s.match(/^for\s*\(\s*([^;]+);([^;]+);([^)]+)\)/))) {
      return isEn
        ? 'Loop initializing ' + C(m[1].trim()) + ', running while ' + C(m[2].trim()) + ', and advancing via ' + C(m[3].trim()) + '.'
        : 'לולאה שמתחילה מ-' + C(m[1].trim()) + ', נמשכת כל עוד ' + C(m[2].trim()) + ', ומתקדמת בכל איטרציה באמצעות ' + C(m[3].trim()) + '.';
    }
    if ((m = s.match(/^for\s*\(([^:]+):([^)]+)\)/)) || (m = s.match(/^for\s+([A-Za-z0-9_,\s]+)\s*:=\s*range\s+([^{\n]+)/)) || (m = s.match(/^for\s+(.+?)\s+in\s+([^{\n]+)\{/))) {
      return isEn
        ? 'Iterates ' + C(m[1].trim()) + ' across every element of ' + C(m[2].trim()) + '.'
        : 'עובר ברצף על כל איבר ' + C(m[1].trim()) + ' בתוך ' + C(m[2].trim()) + '.';
    }
    if ((m = s.match(/^while\s*\(?(.+?)\)?\s*(?::|\{)?\s*$/))) {
      var condW = m[1].replace(/^\(|\)$/g, '').trim();
      var wm;
      if ((wm = condW.match(/^(.+?)\s+in\s+([A-Za-z_]\w*)$/)) && (syms[wm[2]] === 'set' || /set|window/i.test(wm[2]))) {
        return isEn
          ? 'Sliding-window shrink loop: while ' + C(wm[1].trim()) + ' is already inside ' + C(wm[2]) + ' (duplicate detected!), shrinks the window from the left until uniqueness is restored.'
          : 'כיווץ החלון הגולש: כל עוד האיבר החדש ' + C(wm[1].trim()) + ' כבר קיים ב-' + describeSymHe(wm[2], syms) + ' (כלומר נוצרה כפילות!), מצמצמים את החלון משמאל עד שהכפילות נעלמת.';
      }
      if (/\b(?:l|left)\s*<=?\s*(?:r|right)\b/.test(condW)) {
        return isEn
          ? 'Continues narrowing the two-pointer / binary-search range while the left and right boundaries have not crossed (' + C(condW) + ').'
          : 'ממשיך לצמצם את הטווח בין שני המצביעים (או בחיפוש הבינארי) כל עוד הגבולות לא חצו זה את זה (' + C(condW) + ').';
      }
      return isEn
        ? 'Repeats the inner update as long as ' + C(condW) + ' remains true.'
        : 'חוזר על צעד העדכון כל עוד מתקיים ' + C(condW) + '.';
    }

    // ==================== MULTI-LANGUAGE DEEP IDIOMS (Java, C++, C#, Go, Rust, C, Kotlin) ====================
    if ((m = s.match(/^if\s+([A-Za-z_]\w*)\s*,\s*ok\s*:=\s*([A-Za-z_]\w*)\[([^\]]+)\]\s*;\s*ok\s*\{?$/))) {
      return isEn
        ? 'Go comma-ok O(1) map lookup: checks if key ' + C(m[3].trim()) + ' exists in ' + C(m[2]) + ' and binds its value to ' + C(m[1]) + '.'
        : 'חיפוש מפה ב-Go ב-O(1) (דפוס comma-ok): בודק אם המפתח ' + C(m[3].trim()) + ' קיים ב-' + describeSymHe(m[2], syms) + ', ואם כן שולף את הערך שלו למשתנה ' + C(m[1]) + '.';
    }
    if ((m = s.match(/^if\s+let\s+Some\(([^)]+)\)\s*=\s*([A-Za-z_]\w*)\.get\(([^)]+)\)\s*\{?$/))) {
      return isEn
        ? 'Rust pattern-matched O(1) lookup: extracts ' + C(m[1].trim()) + ' if key ' + C(m[3].trim()) + ' exists in ' + C(m[2]) + '.'
        : 'חיפוש בטוח ב-Rust ב-O(1) עם ' + C('if let Some') + ': אם המפתח ' + C(m[3].trim()) + ' קיים ב-' + describeSymHe(m[2], syms) + ', שולף את הערך ל-' + C(m[1].trim()) + ' ללא סיכון ל-null.';
    }
    if ((m = s.match(/^if\s*\(\s*([A-Za-z_]\w*)\.TryGetValue\(([^,]+),\s*out\s+([^)]+)\)\s*\)/))) {
      return isEn
        ? 'C# O(1) safe dictionary lookup: checks if ' + C(m[2].trim()) + ' exists in ' + C(m[1]) + ' and outputs its value into ' + C(m[3].trim()) + ' in a single hash lookup.'
        : 'חיפוש יעיל במילון ב-C# ב-O(1) (' + C('TryGetValue') + '): בודק במעבר אחד אם ' + C(m[2].trim()) + ' קיים ב-' + describeSymHe(m[1], syms) + ' ומציב את הערך ב-' + C(m[3].trim()) + '.';
    }
    if ((m = s.match(/^if\s*\(\s*([A-Za-z_]\w*)\.(?:find\(([^)]+)\)\s*!=\s*\1\.end\(\)|count\(([^)]+)\)(?:\s*>\s*0)?)\s*\)/))) {
      var cppK = (m[2] || m[3] || '').trim();
      return isEn
        ? 'C++ O(1) hash-table lookup: checks whether ' + C(cppK) + ' is already stored in ' + C(m[1]) + '.'
        : 'חיפוש בטבלת גיבוב ב-C++ ב-O(1): בודק האם ' + C(cppK) + ' כבר שמור בתוך ' + describeSymHe(m[1], syms) + '.';
    }
    if ((m = s.match(/([A-Za-z_]\w*)\.getOrDefault\(([^,]+),\s*([^)]+)\)/))) {
      return isEn
        ? 'Java safe map read: fetches the current value for ' + C(m[2].trim()) + ' from ' + C(m[1]) + ', or defaults to ' + C(m[3].trim()) + ' if absent.'
        : 'שליפה בטוחה ממפה ב-Java: מביא את הערך של ' + C(m[2].trim()) + ' מתוך ' + describeSymHe(m[1], syms) + ', ואם המפתח עדיין לא קיים — מחזיר ברירת מחדל ' + C(m[3].trim()) + '.';
    }
    if ((m = s.match(/\*returnSize\s*=\s*(.+?);?$/))) {
      return isEn
        ? 'C output contract: writes the resulting array length (' + C(m[1].trim()) + ') into the caller\'s ' + C('*returnSize') + ' pointer.'
        : 'חוזה הפלט בשפת C: מעדכן דרך המצביע ' + C('*returnSize') + ' את אורך מערך התשובה (' + C(m[1].trim()) + ') כדי שהקורא ידע כמה איברים הוחזרו.';
    }
    if (/\b(?:malloc|calloc)\s*\(/.test(s)) {
      return isEn
        ? 'Allocates dynamic heap memory in C (' + C(s.replace(/;$/, '')) + ') so the returned array/buffer persists after the function returns.'
        : 'מקצה זיכרון דינמי ב-Heap בשפת C (' + C(s.replace(/;$/, '')) + ') כדי שהמערך/מבנה יישאר תקף גם לאחר סיום הפונקציה.';
    }
    if (/\bqsort\s*\(/.test(s)) {
      return isEn
        ? 'Sorts the C array in-place in O(n log n) using standard ' + C('qsort') + ' with a custom comparator.'
        : 'ממיין את המערך בשפת C במקום בזמן O(n log n) בעזרת ' + C('qsort') + ' ופונקציית השוואה מותאמת.';
    }
    if ((m = s.match(/([A-Za-z_]\w*)\.entry\(([^)]+)\)\.or_insert(?:_with)?\(([^)]+)\)/))) {
      return isEn
        ? 'Rust Entry API: looks up key ' + C(m[2].trim()) + ' in ' + C(m[1]) + ' in one hash pass, inserting default ' + C(m[3].trim()) + ' if missing.'
        : 'שימוש ב-Entry API של Rust: מחפש את המפתח ' + C(m[2].trim()) + ' ב-' + describeSymHe(m[1], syms) + ' בגישה אחת, ואם חסר — מאתחל אותו ב-' + C(m[3].trim()) + '.';
    }
    if ((m = s.match(/^([A-Za-z_]\w*)\s*=\s*\1(?:\.|->)(next|left|right|prev);?$/))) {
      var dirHe = m[2] === 'next' ? 'לצומת הבא ברשימה' : (m[2] === 'left' ? 'לילד השמאלי בעץ' : (m[2] === 'right' ? 'לילד הימני בעץ' : 'לצומת הקודם'));
      return isEn
        ? 'Advances pointer ' + C(m[1]) + ' to its ' + C(m[2]) + ' link.'
        : 'מקדם את המצביע ' + C(m[1]) + ' צעד אחד קדימה ' + dirHe + ' (' + C(m[2]) + ').';
    }

    // ==================== CONDITIONALS (DEEP SEMANTIC) ====================
    if ((m = s.match(/^(?:}\s*)?(?:else\s+if|elif|if)\s*\(?(.+?)\)?\s*(?::|\{)?\s*$/))) {
      var cond = m[1].replace(/^\(|\)$/g, '').trim();
      var hm;
      if ((hm = cond.match(/^len\(([^)]+)\)\s*>\s*(.+)$/)) || (hm = cond.match(/^([A-Za-z_][\w.]*)\.(?:size\(\)|length|Count)\s*>\s*(.+)$/))) {
        return isEn
          ? 'Capacity overflow check: if ' + C(hm[1]) + ' exceeded the limit ' + C(hm[2]) + ', we must evict the oldest (LRU) item.'
          : 'בדיקת חריגה מהקיבולת: אם מספר הפריטים ב-' + describeSymHe(hm[1], syms) + ' עבר את הגבול ' + C(hm[2]) + ', חייבים לפנות מיד את הפריט הישן ביותר (LRU).';
      }
      if ((hm = cond.match(/^(.+?)\s+not\s+in\s+([A-Za-z_][\w.]*)$/))) {
        if (syms[hm[2]] === 'bracketmap' || /bracket/i.test(hm[2])) {
          return isEn
            ? 'Checks if ' + C(hm[1]) + ' is an opening bracket (not a closing key in ' + C(hm[2]) + ') — if so, push it onto the stack.'
            : 'בודק אם התו ' + C(hm[1]) + ' הוא סוגר פותח (כי ב-' + describeSymHe(hm[2], syms) + ' המפתחות הם סוגרים סוגרים בלבד) — אם כן, נשמור אותו במחסנית.';
        }
        return isEn
          ? 'Checks in O(1) that ' + C(hm[1]) + ' has NOT been seen yet in ' + C(hm[2]) + '.'
          : 'בודק ב-O(1) ש-' + C(hm[1]) + ' עדיין לא קיים בתוך ' + describeSymHe(hm[2], syms) + '.';
      }
      if ((hm = cond.match(/^(.+?)\s+in\s+([A-Za-z_][\w.]*)$/))) {
        if (/diff|comp/i.test(hm[1])) {
          return isEn
            ? 'O(1) hash lookup: checks whether the needed complement ' + C(hm[1]) + ' was already seen earlier in ' + C(hm[2]) + ' — if yes, we have the exact pair!'
            : 'חיפוש ב-O(1): בודק האם הערך המשלים ' + C(hm[1]) + ' כבר הופיע קודם ונשמר בתוך ' + describeSymHe(hm[2], syms) + ' — אם כן, מצאנו את הפתרון מיד!';
        }
        if (/cache/i.test(hm[2])) {
          return isEn
            ? 'O(1) cache hit check: verifies whether ' + C(hm[1]) + ' already exists in ' + C(hm[2]) + ' so we can refresh/replace it without duplicates.'
            : 'בדיקת פגיעה במטמון (Cache Hit) ב-O(1): בודק האם המפתח ' + C(hm[1]) + ' כבר קיים ב-' + describeSymHe(hm[2], syms) + ', כדי לעדכן את מיקומו ל-MRU בלי ליצור כפילות.';
        }
        return isEn
          ? 'O(1) lookup checking whether ' + C(hm[1]) + ' already exists in ' + C(hm[2]) + '.'
          : 'בדיקה מהירה ב-O(1) האם ' + C(hm[1]) + ' כבר קיים בתוך ' + describeSymHe(hm[2], syms) + '.';
      }
      if (/not\s+stack\s+or\s+stack\[-1\]\s*!=/i.test(cond)) {
        return isEn
          ? 'Mismatch check: fails immediately if the stack is empty (no matching opener exists) OR if the top opener does not match this closing bracket.'
          : 'בדיקת אי-תאימות סוגריים: אם המחסנית ריקה (אין סוגר פותח שממתין) או שהסוגר הפותח האחרון בראש המחסנית (' + C('stack[-1]') + ') אינו תואם לסוגר הסוגר הנוכחי — המחרוזת לא תקינה!';
      }
      if (/^start\s*<=\s*lastEnd$/i.test(cond)) {
        return isEn
          ? 'Overlap check: if the current interval starts at or before the previous interval ends (' + C(cond) + '), the two intervals overlap and must be merged.'
          : 'בדיקת חפיפה בין מקטעים: אם המקטע הנוכחי מתחיל לפני או בדיוק כשהמקטע האחרון נגמר (' + C(cond) + '), הם חופפים ולכן מאחדים אותם למקטע אחד.';
      }
      if (/^total\s*<\s*0$|^cur(?:Sum)?\s*<\s*0$/i.test(cond)) {
        return isEn
          ? 'Kadane reset rule: if the running prefix sum became negative (' + C(cond) + '), keeping it would only hurt future subarrays — so we reset it to 0.'
          : 'עקרון אלגוריתם קדאנה (Kadane): אם הסכום המצטבר הפך לשלילי (' + C(cond) + '), הוא רק יקטין כל תת-מערך עתידי — לכן עדיף "לזרוק" אותו ולאפס ל-0.';
      }
      if (/^price\s*<\s*lowest$/i.test(cond)) {
        return isEn
          ? 'Found a cheaper buying day! If today\'s ' + C('price') + ' is lower than ' + C('lowest') + ', update our best buy price.'
          : 'נמצא יום קנייה זול יותר! אם המחיר היום (' + C('price') + ') נמוך מ-' + C('lowest') + ' שראינו עד כה, נעדכן אותו כמחיר הקנייה האופטימלי.';
      }
      if (/grid\[r\]\[c\]\s*==\s*["']1["']\s+and\s+\(r,\s*c\)\s+not\s+in\s+visit/i.test(cond)) {
        return isEn
          ? 'Discovered a new unvisited island! Cell (' + C('r, c') + ') is land ("1") and not yet in ' + C('visit') + ', so we increment the island count and flood-fill it with DFS.'
          : 'התגלה אי חדש שטרם נסרק! התא ' + C('(r, c)') + ' הוא יבשה (' + C('"1"') + ') ועדיין לא נמצא ב-' + C('visit') + ' — לכן נספור אי חדש ונשלח DFS לסמן את כולו.';
      }
      if ((hm = cond.match(/^([A-Za-z_][\w.]*)\.(?:containsKey|ContainsKey|contains|has|count|find)\(([^)]+)\)/))) {
        return isEn
          ? 'O(1) lookup checking whether ' + C(hm[2].trim()) + ' is already stored in ' + C(hm[1]) + '.'
          : 'בדיקה ב-O(1) האם המפתח/איבר ' + C(hm[2].trim()) + ' כבר קיים בתוך ' + describeSymHe(hm[1], syms) + '.';
      }
      if (/^(?:!|not\s+)/.test(cond) || /==\s*(?:None|null|nullptr|nil|0)\b/.test(cond)) {
        return isEn
          ? 'Edge-case / guard check: handles when ' + C(cond) + ' so we avoid null/empty errors and exit cleanly.'
          : 'בדיקת מקרה קצה והגנה: מטפל במצב שבו ' + C(cond) + ' (קלט ריק או מצביע ריק) כדי להחזיר תשובה מיד בלי שגיאת ריצה.';
      }
      return isEn
        ? 'Decision check on ' + C(cond) + ' — steers the algorithm into the matching branch' + cmtNote + '.'
        : 'תנאי החלטה: בודק אם ' + C(cond) + ' כדי לבחור את המשך הפעולה המתאים באלגוריתם' + cmtNote + '.';
    }

    // ==================== NESTED / 2D / 1D INDEX WRITES ====================
    // e.g. output[-1][1] = max(lastEnd, end)  OR  self.cache[key] = Node(key, value)  OR  prevMap[n] = i
    if ((m = s.match(/^([A-Za-z_][\w.]*)((?:\[[^\]]+\])+)\s*([+\-*\/]?=)\s*(.+?);?\s*$/))) {
      var arrN = m[1], idxChain = m[2], opA = m[3], rhsA = m[4].trim();
      if (idxChain === '[-1][1]' && /\bmax\b/.test(rhsA)) {
        return isEn
          ? 'Merges the overlapping interval in-place by extending the last saved interval\'s end boundary to ' + C(rhsA) + '.'
          : 'מבצע את מיזוג המקטע בפועל: מעדכן את נקודת הסיום של המקטע האחרון ב-' + describeSymHe(arrN, syms) + ' להיות הגדולה מבין הסיומות (' + C(rhsA) + ').';
      }
      if (/cache/i.test(arrN) && /Node\(/.test(rhsA)) {
        return isEn
          ? 'Creates a fresh linked-list node for (' + C(idxChain.slice(1, -1)) + ') and indexes it in ' + C(arrN) + ' for O(1) future access.'
          : 'יוצר צומת חדש עבור המפתח ' + C(idxChain.slice(1, -1)) + ' ושומר הפניה אליו בתוך ' + describeSymHe(arrN, syms) + ' כדי שגישה עתידית תתבצע ב-O(1).';
      }
      return isEn
        ? 'Updates ' + C(arrN + idxChain) + ' to ' + C(rhsA) + cmtNote + '.'
        : 'שומר בתוך ' + describeSymHe(arrN, syms) + ' במיקום/מפתח ' + C(idxChain) + ' את ' + explainExprMeaningHe(rhsA, syms) + cmtNote + '.';
    }

    // ==================== INCREMENT / DECREMENT / COMPOUND ASSIGNMENT ====================
    if ((m = s.match(/^([A-Za-z_][\w.]*)\s*(\+\+|--|\+=\s*1|-=\s*1);?$/))) {
      var varInc = m[1], isUp = m[2].includes('+');
      if (/^(?:l|left)$/i.test(varInc) && isUp) {
        return isEn ? 'Slides the left edge of the window (' + C(varInc) + ') one step right after removing the duplicate.' : 'מקדם את קצה החלון השמאלי (' + C(varInc) + ') צעד אחד ימינה כדי לצמצם את החלון.';
      }
      if (/islands|count|cnt|ans|res/i.test(varInc) && isUp) {
        return isEn ? 'Increments the counter ' + C(varInc) + ' by 1 after finding a valid match/component.' : 'מעלה את המונה ' + C(varInc) + ' ב-1 כיוון שמצאנו עוד מקרה/אי תקין לספור.';
      }
      return isEn
        ? (isUp ? 'Advances ' : 'Decrements ') + C(varInc) + ' by 1 to move to the next step.'
        : (isUp ? 'מקדם את ' : 'מקטין את ') + C(varInc) + ' ב-1 כדי להתקדם לאינדקס/שלב הבא' + cmtNote + '.';
    }
    if ((m = s.match(/^([A-Za-z_][\w.]*)\s*([+\-*\/&|^]=)\s*(.+?);?$/))) {
      var lhsC = m[1], opC = m[2], rhsC = m[3].trim();
      if (opC === '+=' && /total|sum|cur/i.test(lhsC)) {
        return isEn
          ? 'Adds ' + C(rhsC) + ' into the running subarray sum ' + C(lhsC) + ' to extend the current window.'
          : 'מוסיף את האיבר הנוכחי ' + C(rhsC) + ' אל הסכום המצטבר ' + C(lhsC) + ' כדי להרחיב את תת-המערך הרציף הנוכחי.';
      }
      return isEn
        ? 'Updates ' + C(lhsC) + ' in-place with ' + C(opC + ' ' + rhsC) + cmtNote + '.'
        : 'מעדכן את המשתנה ' + C(lhsC) + ' באמצעות ' + C(opC + ' ' + rhsC) + ' (מצטבר לאורך הריצה)' + cmtNote + '.';
    }

    // ==================== SINGLE VARIABLE / ATTRIBUTE ASSIGNMENT ====================
    if ((m = s.match(/^(?:(?:const|let|var|val|int|long|double|float|bool|boolean|char|auto|string|String|ListNode\*?|TreeNode\*?|HashMap<[^>]+>|Map<[^>]+>|Dictionary<[^>]+>|unordered_map<[^>]+>|vector<[^>]+>|List<[^>]+>|int\[\])\s+)?([A-Za-z_][\w.]*)\s*(?::=|=)\s*(.+?);?\s*$/))) {
      var lhs = m[1].trim(), rhs = m[2].trim();
      if (/^(?:\{\}|dict\(|defaultdict|Counter|new\s+(?:Hash|Tree|LinkedHash)?Map|new\s+Dictionary|make\(map|HashMap::new)/.test(rhs)) {
        return isEn
          ? 'Initializes empty hash map ' + C(lhs) + ' for O(1) key-to-value lookups' + cmtNote + '.'
          : 'מאתחל מילון/טבלת גיבוב ריקה בשם ' + C(lhs) + ' כדי לבצע חיפושים ושמירות בזמן O(1) במקום סריקה ליניארית' + cmtNote + '.';
      }
      if (/^\{[^:]+:/.test(rhs) && /bracket|pair|match/i.test(lhs)) {
        return isEn
          ? 'Defines lookup table ' + C(lhs) + ' mapping every closing bracket to its exact required opening bracket.'
          : 'מגדיר טבלת מיפוי ' + C(lhs) + ' שמקשרת כל סוגר סוגר (' + C('), ], }') + ') אל הסוגר הפותח התואם שלו לבדיקה מיידית ב-O(1).';
      }
      if (/^(?:set\(|new\s+HashSet|HashSet::new)/.test(rhs)) {
        return isEn
          ? 'Creates an empty hash set ' + C(lhs) + ' to track visited/active elements in O(1) without duplicates.'
          : 'יוצר קבוצה ריקה ' + C(lhs) + ' שמאפשרת לזכור באילו איברים/תאים כבר ביקרנו ולבדוק שייכות בזמן O(1).';
      }
      if (/^\[\s*\[0,\s*1\]/.test(rhs) || /directions/i.test(lhs)) {
        return isEn
          ? 'Defines the 4 grid movement vectors (' + C('right, left, down, up') + ') to traverse neighboring cells cleanly in a loop.'
          : 'מגדיר את 4 וקטורי התנועה במטריצה (ימינה, שמאלה, למטה, למעלה) כדי שנוכל לסרוק שכנים בלולאה אחת מסודרת.';
      }
      if (/^(?:\[\]|new\s+ArrayList|new\s+List|Vec::new|vec!\[\])/.test(rhs)) {
        var purposeL = /stack/i.test(lhs) ? ' שתשמש כמחסנית (LIFO) למעקב אחר אלמנטים פתוחים' : (/res|out|ans/i.test(lhs) ? ' שתאסוף את פריטי התשובה הסופית' : '');
        return isEn
          ? 'Initializes empty collection ' + C(lhs) + cmtNote + '.'
          : 'מאתחל רשימה ריקה ' + C(lhs) + purposeL + cmtNote + '.';
      }
      if (/^\[intervals\[0\]\]$/.test(rhs)) {
        return isEn
          ? 'Seeds the merged ' + C(lhs) + ' list with the first sorted interval so subsequent intervals can be compared against ' + C(lhs + '[-1]') + '.'
          : 'מתחיל את רשימת התוצאה ' + C(lhs) + ' עם המקטע הראשון (אחרי המיון), כדי שכל מקטע הבא יושווה מול המקטע האחרון שנשמר.';
      }
      if (/^self\.cap\s*=\s*capacity$/.test(s)) {
        return isEn
          ? 'Stores the maximum allowed number of cached items (' + C('capacity') + ') on the object so ' + C('put') + ' knows when to evict.'
          : 'שומר את הקיבולת המרבית המותרת (' + C('capacity') + ') כשדה במחלקה, כדי ש-' + C('put') + ' תדע מתי לפנות את הפריט הישן ביותר.';
      }
      if (/^(?:lru)\s*=\s*(?:self\.)?left\.next$/i.test(s)) {
        return isEn
          ? 'Grabs the Least Recently Used node (' + C('self.left.next') + ') — always sitting right after the left sentinel.'
          : 'שולף את הצומת הישן ביותר שלא היה בשימוש הכי הרבה זמן (LRU) — הוא תמיד נמצא מיד אחרי הזקיף השמאלי ' + C('self.left.next') + '.';
      }
      if (/\b(?:max|min|Math\.max|Math\.min|std::max|std::min)\s*\(/.test(rhs)) {
        return isEn
          ? 'Updates the best-so-far answer ' + C(lhs) + ' to ' + C(rhs) + ' so we never lose a better result.'
          : 'מעדכן את השיא הטוב ביותר ' + C(lhs) + ' להיות ' + explainExprMeaningHe(rhs, syms) + ', כך שהתוצאה האופטימלית תמיד נשמרת.';
      }
      if (/^0$/.test(rhs) && /^(?:total|curSum|cur)$/.test(lhs)) {
        return isEn
          ? 'Resets ' + C(lhs) + ' back to 0 to start counting a fresh contiguous subarray from the next element.'
          : 'מאפס את הצובר ' + C(lhs) + ' חזרה ל-0 כדי להתחיל לספור תת-מערך רציף חדש ונקי מהאיבר הבא.';
      }
      if (/^0$/.test(rhs) && /^(?:l|left|i|res|ans|islands|count)$/.test(lhs)) {
        var roleZ = /^(?:l|left)$/.test(lhs) ? 'מצביע ההתחלה של החלון/מערך' : (/^(?:res|ans)$/.test(lhs) ? 'משתנה התשובה המיטבית' : 'המונה');
        return isEn
          ? 'Initializes ' + C(lhs) + ' to ' + C('0') + ' before the main scan begins.'
          : 'מאתחל את ' + roleZ + ' ' + C(lhs) + ' לערך ההתחלתי ' + C('0') + ' לפני תחילת הסריקה.';
      }
      return isEn
        ? 'Sets ' + C(lhs) + ' to ' + C(rhs) + cmtNote + '.'
        : 'שומר במשתנה ' + C(lhs) + ' את ' + explainExprMeaningHe(rhs, syms) + cmtNote + '.';
    }

    // Break / continue
    if (/^break;?$/.test(s)) return isEn ? 'Exits the loop immediately because the needed result or stopping condition was reached.' : 'עוצר ויוצא מיד מהלולאה כי הגענו לתנאי העצירה או שכבר מצאנו את מה שחיפשנו.';
    if (/^continue;?$/.test(s)) return isEn ? 'Skips the remainder of this iteration and advances directly to the next element.' : 'מדלג על שאר הקוד באיטרציה הנוכחית ועובר מיד לבדוק את האיבר הבא בלולאה.';

    // Deep structured fallback (NEVER generic "מבצע את הפעולה"!)
    var cleanStmt = s.replace(/;$/, '');
    if ((m = cleanStmt.match(/^([A-Za-z_][\w.]*)\.([A-Za-z_]\w*)\((.*)\)$/))) {
      return isEn
        ? 'Calls method ' + C(m[2]) + ' on ' + C(m[1]) + (m[3].trim() ? ' with ' + C(m[3].trim()) : '') + ' to advance the algorithm state.'
        : 'מפעיל את המתודה ' + C(m[2]) + ' על ' + describeSymHe(m[1], syms) + (m[3].trim() ? ' עם ' + C(m[3].trim()) : '') + ' כדי לעדכן את מצב הנתונים בשלב זה' + cmtNote + '.';
    }
    return isEn
      ? 'Evaluates expression ' + C(cleanStmt) + ' as part of ' + (loc.fn ? C(loc.fn) : 'this step') + cmtNote + '.'
      : 'מחשב ומעבד את הביטוי ' + C(cleanStmt) + (loc.fn ? ' בתוך ' + C(loc.fn) : '') + cmtNote + '.';
  }

  // Upgrade LineExplainer.analyzeCode so ALL callers get deep specific explanations
  if (global.LineExplainer && typeof global.LineExplainer.analyzeCode === 'function') {
    var origAnalyze = global.LineExplainer.analyzeCode;
    global.LineExplainer.analyzeCode = function patchedAnalyzeCode(code, langId, uiLang) {
      var items = origAnalyze(code, langId, uiLang) || [];
      var lines = String(code || '').split('\n');
      var ctx = getActiveProblemContext();
      var ana = analyzeSnippet(lines);
      var isEn = uiLang === 'en';
      for (var i = 0; i < items.length; i++) {
        items[i].specificHtml = explainSpecificLine(lines, i, langId, isEn, ctx, ana);
      }
      return items;
    };
  }

  function getActiveLangId() {
    var dd = document.querySelector('#practiceLangDD .lang-dd-trigger, .lang-dd-trigger');
    var txt = dd ? dd.textContent : '';
    if (/Python/i.test(txt)) return 'python';
    if (/TypeScript/i.test(txt)) return 'typescript';
    if (/JavaScript/i.test(txt)) return 'javascript';
    if (/C\+\+/i.test(txt)) return 'cpp';
    if (/C#/i.test(txt)) return 'csharp';
    if (/Java/i.test(txt)) return 'java';
    if (/Rust/i.test(txt)) return 'rust';
    if (/Kotlin/i.test(txt)) return 'kotlin';
    if (/\bGo\b/i.test(txt)) return 'go';
    return 'python';
  }

  function handlePracticeEditorHover(ed, ev) {
    if (!ed || typingMuted) return false;
    var rect = ed.getBoundingClientRect();
    var cs = getComputedStyle(ed);
    var padTop = parseFloat(cs.paddingTop) || 14;
    var lh = parseFloat(cs.lineHeight) || (parseFloat(cs.fontSize) * 1.6) || 22.4;
    var yRel = (ev.clientY - rect.top) + ed.scrollTop - padTop;
    var lnIdx = Math.floor(yRel / lh);
    var edLines = ed.value.replace(/\r\n/g, '\n').split('\n');
    if (lnIdx < 0 || lnIdx >= edLines.length || !edLines[lnIdx].trim()) {
      hideBubble();
      return true;
    }
    var ctx = getActiveProblemContext();
    var ana = analyzeSnippet(edLines);
    var html = explainSpecificLine(edLines, lnIdx, getActiveLangId(), ctx.isEn, ctx, ana);
    if (!html) { hideBubble(); return true; }

    var lineTop = rect.top + padTop + lnIdx * lh - ed.scrollTop;
    if (lineTop < rect.top - 4 || lineTop > rect.bottom - 4) { hideBubble(); return true; }

    var shell = ed.closest('.editor-shell');
    var hl = ensureEdHighlight(shell);
    if (hl && shell) {
      var sRect = shell.getBoundingClientRect();
      hl.style.top = Math.round(lineTop - sRect.top) + 'px';
      hl.style.height = Math.round(lh) + 'px';
      hl.style.display = 'block';
    }

    var fakeRect = {
      left: rect.left,
      right: rect.right,
      top: lineTop,
      bottom: lineTop + lh,
      width: rect.width,
      height: lh
    };
    positionBubble(fakeRect, ev.clientX, html, 'ed:' + lnIdx + '|' + edLines[lnIdx]);
    return true;
  }

  // Mute hover bubble cleanly while actively typing/clicking inside editor; unmute on mouse movement
  document.addEventListener('keydown', function (ev) {
    if (ev.target && ev.target.id === 'practiceEditor') {
      typingMuted = true;
      hideBubble();
    }
  }, true);
  document.addEventListener('input', function (ev) {
    if (ev.target && ev.target.id === 'practiceEditor') {
      typingMuted = true;
      hideBubble();
    }
  }, true);

  document.addEventListener('mousemove', function (ev) {
    typingMuted = false;
    var target = ev.target && ev.target.nodeType === 1 ? ev.target : null;
    if (!target) { if (activeEl || (bubbleEl && bubbleEl.classList.contains('visible'))) hideBubble(); return; }

    // 1. Solution / Logic / Template code lines (.code-line)
    var codeLine = target.closest('.code-line');
    if (codeLine) {
      if (edHighlightEl) edHighlightEl.style.display = 'none';
      var container = codeLine.closest('.code-lines, .code-block, .code-viewer, .section-card') || codeLine.parentElement;
      var allLines = Array.from(container.querySelectorAll('.code-line'));
      var idx = allLines.indexOf(codeLine);
      if (idx < 0) return;

      if (activeEl && activeEl !== codeLine) activeEl.classList.remove('cp-row-active');
      activeEl = codeLine;
      activeEl.classList.add('cp-row-active');

      var rawLines = allLines.map(function (el) {
        var txtNode = el.querySelector('.code-txt, .cl-code, code');
        return txtNode ? txtNode.textContent : el.textContent.replace(/^\s*\d+\s*/, '');
      });
      var ctx = getActiveProblemContext();
      var langId = codeLine.dataset.lang || getActiveLangId();
      var ana = analyzeSnippet(rawLines);
      var html = explainSpecificLine(rawLines, idx, langId, ctx.isEn, ctx, ana);
      if (!html) { if (bubbleEl) bubbleEl.classList.remove('visible'); return; }
      positionBubble(codeLine.getBoundingClientRect(), ev.clientX, html, 'lc:' + idx + '|' + rawLines[idx]);
      return;
    }

    // 2. Practice Editor CODE AREA (#practiceEditor textarea) AND Gutter (#editorGutter) — full-line hover!
    if (target.id === 'practiceEditor' || target.closest('#editorGutter')) {
      var ed = document.getElementById('practiceEditor');
      if (ed && handlePracticeEditorHover(ed, ev)) return;
    }

    if (activeEl || (bubbleEl && bubbleEl.classList.contains('visible')) || (edHighlightEl && edHighlightEl.style.display !== 'none')) {
      hideBubble();
    }
  }, { passive: true });

  document.addEventListener('mouseleave', hideBubble);
  window.addEventListener('scroll', hideBubble, { passive: true, capture: true });
})(window);
