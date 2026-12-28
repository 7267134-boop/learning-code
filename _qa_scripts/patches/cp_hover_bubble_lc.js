/* v21-cp-hover-bubble-lc-v1 — Exact OS/PL Zero-Point Compact Hover Bubble + Specific Non-Generic Line Explainer for LeetCode Master Studio v21
 * - Replaces the bulky multi-part #codeHoverPopover (header + code echo + Big-O pill + pin hint) with sleek #cp-hover-bubble flush BELOW hovered line
 * - Builds a per-solution Symbol & Role Table + integrates current problem metadata (title, fn, pattern) so EVERY line of EVERY ready-made solution
 *   (across all 1,932 problems x 10 languages x 4 tiers + 72 logic/systems problems + Practice Editor gutter) gets a SPECIFIC, unique, non-generic explanation!
 */
(function initLcHoverBubble(global) {
  'use strict';
  if (global.__v21LcCpHoverBubbleInit) return;
  global.__v21LcCpHoverBubbleInit = true;

  var bubbleEl = null;
  var activeEl = null;

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;')
      .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }
  function C(s) {
    return '<code dir="ltr" style="font-family:ui-monospace,Consolas,monospace;font-size:0.92em;background:rgba(56,189,248,0.14);padding:1px 5px;border-radius:5px;unicode-bidi:isolate;">' + esc(s) + '</code>';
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

  function hideBubble() {
    if (activeEl) {
      activeEl.classList.remove('cp-row-active');
      activeEl = null;
    }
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

  // ==================== SPECIFIC, CONTEXT-AWARE LINE EXPLAINER ====================
  function getActiveProblemContext() {
    try {
      var titleEl = document.querySelector('.detail-title, .p-detail-title, h1, h2');
      var probTitle = titleEl ? titleEl.textContent.trim().replace(/^#\d+\s*/, '').slice(0, 70) : '';
      var uiLang = document.getElementById('btnLangEn')?.classList.contains('active') ? 'en' : 'he';
      return { title: probTitle, isEn: uiLang === 'en' };
    } catch (_) {
      return { title: '', isEn: false };
    }
  }

  function buildSymbolTable(lines) {
    var syms = {};
    for (var i = 0; i < lines.length; i++) {
      var ln = String(lines[i] || '').trim();
      var m;
      if ((m = ln.match(/^(?:(?:const|let|var|val|int|long|auto|mut)\s+)?([A-Za-z_]\w*)\s*(?::[^=]+)?=\s*(.+?);?\s*(?:\/\/.*|#.*)?$/))) {
        var name = m[1], rhs = m[2].trim();
        if (/^(?:\{\}|dict\(|defaultdict|Counter|new\s+(?:Hash|Tree|LinkedHash)?Map|new\s+Dictionary|make\(map|HashMap::new|unordered_map)/.test(rhs)) {
          syms[name] = 'map';
        } else if (/^(?:set\(|new\s+(?:Hash|Tree)?Set|HashSet::new|unordered_set)/.test(rhs)) {
          syms[name] = 'set';
        } else if (/^(?:deque\(|new\s+LinkedList|new\s+Queue|VecDeque::new|queue<)/.test(rhs)) {
          syms[name] = 'queue';
        } else if (/^(?:new\s+PriorityQueue|priority_queue|BinaryHeap)/.test(rhs)) {
          syms[name] = 'heap';
        } else if (/^(?:\[\]|list\(|new\s+ArrayList|new\s+List|Vec::new|vec!|vector<)/.test(rhs)) {
          syms[name] = /stack|st\b/i.test(name) ? 'stack' : (/dp|memo/i.test(name) ? 'dp' : 'list');
        } else if (/ListNode/.test(rhs)) {
          syms[name] = 'listnode';
        } else if (/TreeNode/.test(rhs)) {
          syms[name] = 'treenode';
        }
      }
      // Typed declarations like HashMap<...> prevMap = ... / vector<int> dp(...)
      if ((m = ln.match(/(?:HashMap|Map|Dictionary|unordered_map|BTreeMap)\s*<[^>]+>\s+([A-Za-z_]\w*)/))) syms[m[1]] = 'map';
      if ((m = ln.match(/(?:HashSet|Set|unordered_set)\s*<[^>]+>\s+([A-Za-z_]\w*)/))) syms[m[1]] = 'set';
      if ((m = ln.match(/(?:Queue|Deque|ArrayDeque)\s*<[^>]+>\s+([A-Za-z_]\w*)/))) syms[m[1]] = 'queue';
      if ((m = ln.match(/(?:Stack)\s*<[^>]+>\s+([A-Za-z_]\w*)/))) syms[m[1]] = 'stack';
      if ((m = ln.match(/(?:PriorityQueue|priority_queue)\s*<[^>]+>\s+([A-Za-z_]\w*)/))) syms[m[1]] = 'heap';
    }
    return syms;
  }

  function describeSymHe(name, syms) {
    var role = syms[name];
    if (role === 'map') return 'טבלת הגיבוב ' + C(name);
    if (role === 'set') return 'הקבוצה ' + C(name);
    if (role === 'queue') return 'התור ' + C(name);
    if (role === 'stack') return 'המחסנית ' + C(name);
    if (role === 'heap') return 'הערימה ' + C(name);
    if (role === 'dp') return 'טבלת התכנות הדינמי ' + C(name);
    if (role === 'list') return 'המערך/רשימה ' + C(name);
    if (role === 'listnode') return 'המצביע לרשימה המקושרת ' + C(name);
    if (role === 'treenode') return 'הצומת בעץ ' + C(name);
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
    if (s.startsWith('/*') || s.startsWith('*')) return { code: '', cmt: s.replace(/^\/?\*+\s*/, '').replace(/\*+\/$/, '').trim() };
    var idx = s.indexOf('//');
    if (idx > 0 && s.slice(0, idx).split('"').length % 2 === 1) {
      cmt = s.slice(idx + 2).trim();
      s = s.slice(0, idx).trim();
    }
    return { code: s, cmt: cmt };
  }

  function explainSpecificLine(lines, idx, langId, isEn, ctx) {
    var raw = String(lines[idx] || '');
    var parts = splitInlineComment(raw, langId);
    var s = parts.code;
    var cmt = parts.cmt;
    var syms = buildSymbolTable(lines);
    var cmtSuffix = cmt ? (isEn ? ' (' + esc(cmt) + ')' : ' — ' + esc(cmt)) : '';
    var probTag = ctx && ctx.title ? (isEn ? ' for "' + esc(ctx.title) + '"' : ' עבור הבעיה "' + esc(ctx.title) + '"') : '';

    if (!s && !cmt) return '';
    if (!s && cmt) {
      return isEn ? 'Note: ' + esc(cmt) : 'הערה בקוד: ' + esc(cmt);
    }

    // Bare closing brace / bracket
    if (/^[}\]);,]+$/.test(s)) {
      return isEn ? 'Closes the current code block (' + C(s) + ').' : 'סוגר את הבלוק הנוכחי (' + C(s) + ').';
    }
    if (/^else\s*:?\{?$/.test(s) || /^\}\s*else\s*\{?$/.test(s)) {
      return isEn ? 'Fallback branch executed when the preceding if condition is false.' : 'ענף חלופי שמתבצע רק כאשר התנאי ב-' + C('if') + ' שלפניו לא התקיים.';
    }

    var m;

    // Imports / includes / package
    if ((m = s.match(/^(?:from\s+([\w.]+)\s+import\s+(.+)|import\s+(.+)|using\s+([^;]+);?|use\s+([^;]+);?|#include\s+([<"][^>"]+[>"])|package\s+(\w+))/))) {
      var target = m[2] ? (C(m[2]) + (isEn ? ' from ' : ' מתוך ') + C(m[1])) : C((m[3] || m[4] || m[5] || m[6] || m[7] || '').trim());
      return isEn ? 'Imports ' + target + ' required by this implementation.' : 'מייבא את ' + target + ' הנדרש למימוש האלגוריתם.';
    }

    // Class / Struct / Impl
    if ((m = s.match(/^(?:public\s+)?(?:class|struct|impl)\s+([A-Za-z_]\w*)/))) {
      var clsName = m[1];
      if (clsName === 'Solution') {
        return isEn
          ? 'Declares class ' + C('Solution') + probTag + '.'
          : 'מגדיר את מחלקת הפתרון ' + C('Solution') + probTag + '.';
      }
      return isEn
        ? 'Defines helper data structure ' + C(clsName) + probTag + '.'
        : 'מגדיר את מבנה הנתונים/מחלקת העזר ' + C(clsName) + probTag + '.';
    }
    if (/^(?:public|private|protected)\s*:\s*$/.test(s)) {
      return isEn ? 'Opens the ' + C(s.replace(':', '').trim()) + ' access section of the class.' : 'פותח את אזור ההרשאה ' + C(s.replace(':', '').trim()) + ' של המחלקה.';
    }

    // Function / Method signature (Python, JS/TS, Java/C#/C++, Go, Rust, Kotlin)
    if ((m = s.match(/^def\s+([A-Za-z_]\w*)\s*\(([^)]*)\)(?:\s*->\s*([^:]+))?\s*:/))) {
      var pClean = m[2].replace(/\bself\s*,?\s*/, '').trim();
      var retStr = m[3] ? (isEn ? ' and returns ' + C(m[3].trim()) : ' ומחזירה ' + C(m[3].trim())) : '';
      return isEn
        ? 'Defines method ' + C(m[1]) + (pClean ? ' taking ' + C(pClean) : '') + retStr + probTag + '.'
        : 'מגדיר את הפונקציה ' + C(m[1]) + (pClean ? ' המקבלת ' + C(pClean) : '') + retStr + probTag + '.';
    }
    if ((m = s.match(/^(?:export\s+)?(?:function\s+([A-Za-z_]\w*)|(?:var|let|const)\s+([A-Za-z_]\w*)\s*=\s*(?:function)?)\s*\(([^)]*)\)/))) {
      var fnN = m[1] || m[2];
      return isEn
        ? 'Defines function ' + C(fnN) + ' with parameters ' + C(m[3].trim() || 'none') + probTag + '.'
        : 'מגדיר את הפונקציה ' + C(fnN) + ' המקבלת את הפרמטרים ' + C(m[3].trim() || 'ללא') + probTag + '.';
    }
    if ((m = s.match(/^(?:pub\s+)?(?:fn|fun|func)\s+([A-Za-z_]\w*)\s*\(([^)]*)\)(?:\s*(?:->|:)?\s*([^{\n]+))?/))) {
      var rPart = m[3] && m[3].trim() ? (isEn ? ' returning ' + C(m[3].trim()) : ' ומחזירה ' + C(m[3].trim())) : '';
      return isEn
        ? 'Defines function ' + C(m[1]) + '(' + C(m[2].trim()) + ')' + rPart + probTag + '.'
        : 'מגדיר את הפונקציה ' + C(m[1]) + ' עם הפרמטרים ' + C(m[2].trim()) + rPart + probTag + '.';
    }
    if ((m = s.match(/^(?:public|private|protected|static|virtual|inline|\s)*([\w<>\[\]*&:\s]+?)\s+([A-Za-z_]\w*)\s*\(([^)]*)\)\s*(?:const\s*)?\{$/)) && !/^(if|for|while|switch|catch|return|new)$/.test(m[2])) {
      return isEn
        ? 'Declares method ' + C(m[2]) + ' taking ' + C(m[3].trim() || 'none') + ' and returning ' + C(m[1].trim()) + probTag + '.'
        : 'מגדיר את המתודה ' + C(m[2]) + ' המקבלת ' + C(m[3].trim() || 'ללא') + ' ומחזירה ' + C(m[1].trim()) + probTag + '.';
    }

    // Return statement (specific!)
    if ((m = s.match(/^return\b\s*(.*?);?\s*$/))) {
      var rv = m[1].trim();
      if (!rv) return isEn ? 'Exits the function immediately (in-place void result).' : 'מסיים את הפונקציה מיד (עדכון במקום ללא ערך מוחזר).';
      if (/^(?:True|true)$/.test(rv)) return isEn ? 'Returns ' + C(rv) + ' — all constraints succeeded.' : 'מחזיר ' + C(rv) + ' — התנאי/המטרה של הבעיה התקיימו בהצלחה.';
      if (/^(?:False|false)$/.test(rv)) return isEn ? 'Returns ' + C(rv) + ' immediately — violation or impossible case detected.' : 'מחזיר ' + C(rv) + ' מיד לאחר שזוהתה סתירה או מקרה בלתי אפשרי.';
      if (/^(?:None|null|nullptr|nil|0|-1|\[\]|""|''|\{\})$/.test(rv)) {
        return isEn ? 'Returns default/base value ' + C(rv) + ' when no match or base case is reached.' : 'מחזיר את ערך הבסיס/ברירת המחדל ' + C(rv) + ' (מקרה קצה או שלא נמצא פתרון).';
      }
      return isEn
        ? 'Returns the computed answer ' + C(rv) + cmtSuffix + '.'
        : 'מחזיר את התוצאה שחושבה: ' + C(rv) + cmtSuffix + '.';
    }

    // Loops (Python enumerate / range / items / generic, C-style for, for-each, while)
    if ((m = s.match(/^for\s+([A-Za-z_]\w*)\s*,\s*([A-Za-z_]\w*)\s+in\s+enumerate\(([^)]+)\)\s*:/))) {
      return isEn
        ? 'Iterates over every element ' + C(m[2]) + ' in ' + C(m[3].trim()) + ' together with its index ' + C(m[1]) + '.'
        : 'עובר בלולאה על כל איבר ' + C(m[2]) + ' מתוך ' + C(m[3].trim()) + ' יחד עם האינדקס שלו ' + C(m[1]) + '.';
    }
    if ((m = s.match(/^for\s+(.+?)\s+in\s+range\(([^)]+)\)\s*:/))) {
      return isEn
        ? 'Loops ' + C(m[1].trim()) + ' across index range ' + C('range(' + m[2].trim() + ')') + '.'
        : 'מריץ לולאה עם המשתנה ' + C(m[1].trim()) + ' על טווח האינדקסים ' + C('range(' + m[2].trim() + ')') + '.';
    }
    if ((m = s.match(/^for\s+(.+?)\s+in\s+(.+?)\s*:\s*$/))) {
      return isEn
        ? 'Iterates ' + C(m[1].trim()) + ' through each item in ' + C(m[2].trim()) + '.'
        : 'עובר בלולאה על כל איבר ' + C(m[1].trim()) + ' בתוך ' + C(m[2].trim()) + '.';
    }
    if ((m = s.match(/^for\s*\(\s*([^;]+);([^;]+);([^)]+)\)/))) {
      return isEn
        ? 'Loop starting at ' + C(m[1].trim()) + ', continuing while ' + C(m[2].trim()) + ', stepping with ' + C(m[3].trim()) + '.'
        : 'לולאה שמתחילה ב-' + C(m[1].trim()) + ', רצה כל עוד ' + C(m[2].trim()) + ', ומתקדמת ב-' + C(m[3].trim()) + '.';
    }
    if ((m = s.match(/^for\s*\(([^:]+):([^)]+)\)/)) || (m = s.match(/^for\s+([A-Za-z0-9_,\s]+)\s*:=\s*range\s+([^{\n]+)/)) || (m = s.match(/^for\s+(.+?)\s+in\s+([^{\n]+)\{/))) {
      return isEn
        ? 'Iterates ' + C(m[1].trim()) + ' over ' + C(m[2].trim()) + '.'
        : 'עובר על כל איבר ' + C(m[1].trim()) + ' מתוך ' + C(m[2].trim()) + '.';
    }
    if ((m = s.match(/^while\s*\(?(.+?)\)?\s*(?::|\{)?\s*$/))) {
      var condW = m[1].replace(/^\(|\)$/g, '').trim();
      if (/\b(?:l|left)\s*<=?\s*(?:r|right)\b/.test(condW)) {
        return isEn ? 'Two-pointer / binary-search loop continuing while pointers satisfy ' + C(condW) + '.' : 'לולאת שני מצביעים / חיפוש בינארי שממשיכה כל עוד ' + C(condW) + '.';
      }
      return isEn ? 'Repeats the loop body as long as ' + C(condW) + ' holds.' : 'ממשיך בלולאה כל עוד מתקיים התנאי ' + C(condW) + '.';
    }

    // Conditionals (if / elif / else if)
    if ((m = s.match(/^(?:}\s*)?(?:else\s+if|elif|if)\s*\(?(.+?)\)?\s*(?::|\{)?\s*$/))) {
      var cond = m[1].replace(/^\(|\)$/g, '').trim();
      var hm;
      if ((hm = cond.match(/^(.+?)\s+in\s+([A-Za-z_]\w*)$/)) && (syms[hm[2]] === 'map' || syms[hm[2]] === 'set')) {
        return isEn
          ? 'O(1) lookup checking whether ' + C(hm[1].trim()) + ' already exists in ' + C(hm[2]) + '.'
          : 'בדיקה ב-O(1) האם ' + C(hm[1].trim()) + ' כבר נמצא בתוך ' + describeSymHe(hm[2], syms) + '.';
      }
      if ((hm = cond.match(/^([A-Za-z_]\w*)\.(?:containsKey|ContainsKey|contains|has|count|find)\(([^)]+)\)/))) {
        return isEn
          ? 'Checks in O(1) whether ' + C(hm[2].trim()) + ' is already stored in ' + C(hm[1]) + '.'
          : 'בודק ב-O(1) האם ' + C(hm[2].trim()) + ' כבר קיים בתוך ' + describeSymHe(hm[1], syms) + '.';
      }
      if (/^(?:!|not\s+)/.test(cond) || /==\s*(?:None|null|nullptr|nil|0)\b/.test(cond)) {
        return isEn ? 'Guard / base-case check: handles when ' + C(cond) + '.' : 'בדיקת מקרה קצה / עצירה: מטפל במצב שבו ' + C(cond) + '.';
      }
      return isEn ? 'Checks condition ' + C(cond) + ' to branch execution' + cmtSuffix + '.' : 'בודק האם מתקיים התנאי ' + C(cond) + cmtSuffix + '.';
    }

    // Map / Array index write: prevMap[n] = i
    if ((m = s.match(/^([A-Za-z_]\w*)\[([^\]]+)\]\s*([+\-*\/]?=)\s*(.+?);?\s*$/))) {
      var opTxt = m[3] === '=' ? (isEn ? 'stores ' : 'שומר את ') : (isEn ? 'updates with ' + C(m[3]) + ' ' : 'מעדכן באמצעות ' + C(m[3]) + ' את ');
      return isEn
        ? 'In ' + C(m[1]) + ' at key/index ' + C(m[2].trim()) + ', ' + opTxt + C(m[4].trim()) + cmtSuffix + '.'
        : 'בתוך ' + describeSymHe(m[1], syms) + ' במפתח/מיקום ' + C(m[2].trim()) + ' — ' + opTxt + C(m[4].trim()) + cmtSuffix + '.';
    }

    // Collection mutation calls: put / insert / append / push / add / pop / remove / sort
    if ((m = s.match(/^([A-Za-z_]\w*)\.(put|Add|insert|set|emplace)\(([^,]+),\s*([^)]+)\)/))) {
      return isEn
        ? 'Records key ' + C(m[3].trim()) + ' → value ' + C(m[4].trim()) + ' in ' + C(m[1]) + '.'
        : 'שומר בתוך ' + describeSymHe(m[1], syms) + ' את המפתח ' + C(m[3].trim()) + ' עם הערך ' + C(m[4].trim()) + '.';
    }
    if ((m = s.match(/^([A-Za-z_]\w*)\.(append|push|push_back|add|offer|enqueue|Enqueue|Push)\((.+)\);?$/))) {
      return isEn
        ? 'Appends/pushes ' + C(m[3].trim()) + ' into ' + C(m[1]) + '.'
        : 'מוסיף את ' + C(m[3].trim()) + ' לתוך ' + describeSymHe(m[1], syms) + '.';
    }
    if ((m = s.match(/^([A-Za-z_]\w*)\.(sort|Sort)\(/)) || /^sort\(|Arrays\.sort\(|Collections\.sort\(|slices\.Sort\(/.test(s)) {
      return isEn ? 'Sorts the collection (' + C(s.replace(/;$/, '')) + ') in O(n log n) to enable ordering/two-pointers.' : 'ממיין ב-O(n log n) באמצעות ' + C(s.replace(/;$/, '')) + ' כדי לאפשר מעבר מסודר או שני מצביעים.';
    }

    // Pointer / counter increment or decrement
    if ((m = s.match(/^([A-Za-z_]\w*)\s*(\+\+|--|\+=\s*1|-=\s*1);?$/))) {
      var up = m[2].includes('+');
      return isEn
        ? (up ? 'Advances ' : 'Decrements ') + C(m[1]) + ' by 1.'
        : (up ? 'מקדם את ' : 'מקטין את ') + C(m[1]) + ' ב-1' + cmtSuffix + '.';
    }

    // Variable initialization / assignment (specific to RHS!)
    if ((m = s.match(/^(?:(?:const|let|var|val|int|long|double|float|bool|boolean|char|auto|string|String|ListNode\*?|TreeNode\*?|HashMap<[^>]+>|Map<[^>]+>|Dictionary<[^>]+>|unordered_map<[^>]+>|vector<[^>]+>|List<[^>]+>|int\[\])\s+)?([A-Za-z_]\w*(?:\s*,\s*[A-Za-z_]\w*)*)\s*(?::=|=)\s*(.+?);?\s*$/))) {
      var lhs = m[1].trim(), rhs = m[2].trim();
      if (/^(?:\{\}|dict\(|defaultdict|Counter|new\s+(?:Hash|Tree|LinkedHash)?Map|new\s+Dictionary|make\(map|HashMap::new)/.test(rhs)) {
        return isEn
          ? 'Initializes empty hash map ' + C(lhs) + ' for O(1) lookups' + cmtSuffix + '.'
          : 'יוצר טבלת גיבוב/מילון ' + C(lhs) + ' לחיפוש ושמירת ערכים ב-O(1)' + cmtSuffix + '.';
      }
      if (/^(?:set\(|new\s+HashSet|HashSet::new)/.test(rhs)) {
        return isEn
          ? 'Initializes empty set ' + C(lhs) + ' to track unique elements in O(1)' + cmtSuffix + '.'
          : 'יוצר קבוצה ' + C(lhs) + ' למעקב אחר איברים ייחודיים ב-O(1)' + cmtSuffix + '.';
      }
      if (/^(?:\[\]|new\s+ArrayList|new\s+List|Vec::new|vec!\[\])/.test(rhs)) {
        return isEn
          ? 'Initializes empty list/array ' + C(lhs) + cmtSuffix + '.'
          : 'מאתחל רשימה/מערך ריק בשם ' + C(lhs) + cmtSuffix + '.';
      }
      if (/\b(?:max|min|Math\.max|Math\.min|std::max|std::min)\s*\(/.test(rhs)) {
        return isEn
          ? 'Updates ' + C(lhs) + ' to the optimal value ' + C(rhs) + cmtSuffix + '.'
          : 'מעדכן את ' + C(lhs) + ' לערך המיטבי ' + C(rhs) + cmtSuffix + '.';
      }
      if (/^[A-Za-z_]\w*\s*[-+*\/]\s*[A-Za-z_0-9\[\].]+$/.test(rhs)) {
        return isEn
          ? 'Computes ' + C(lhs + ' = ' + rhs) + cmtSuffix + '.'
          : 'מחשב את ' + C(lhs) + ' כ-' + C(rhs) + cmtSuffix + '.';
      }
      return isEn
        ? 'Assigns ' + C(lhs) + ' = ' + C(rhs) + cmtSuffix + '.'
        : 'מגדיר/מעדכן את ' + C(lhs) + ' לערך ' + C(rhs) + cmtSuffix + '.';
    }

    // Compound assignment +=, -=, *=, /=
    if ((m = s.match(/^([A-Za-z_]\w*)\s*([+\-*\/&|^]=)\s*(.+?);?$/))) {
      return isEn
        ? 'Updates ' + C(m[1]) + ' using ' + C(m[2] + ' ' + m[3].trim()) + cmtSuffix + '.'
        : 'מעדכן את ' + C(m[1]) + ' באמצעות ' + C(m[2] + ' ' + m[3].trim()) + cmtSuffix + '.';
    }

    // Break / continue
    if (/^break;?$/.test(s)) return isEn ? 'Exits the enclosing loop immediately.' : 'עוצר ויוצא מיד מהלולאה הנוכחית.';
    if (/^continue;?$/.test(s)) return isEn ? 'Skips the rest of this iteration and moves to the next one.' : 'מדלג להמשך האיטרציה הבאה של הלולאה.';

    // Generic-free fallback referencing the exact statement itself
    return isEn
      ? 'Executes ' + C(s.replace(/;$/, '')) + cmtSuffix + '.'
      : 'מבצע את הפעולה ' + C(s.replace(/;$/, '')) + cmtSuffix + '.';
  }

  // Upgrade LineExplainer.analyzeCode so ALL callers get specific non-generic explanations
  if (global.LineExplainer && typeof global.LineExplainer.analyzeCode === 'function') {
    var origAnalyze = global.LineExplainer.analyzeCode;
    global.LineExplainer.analyzeCode = function patchedAnalyzeCode(code, langId, uiLang) {
      var items = origAnalyze(code, langId, uiLang) || [];
      var lines = String(code || '').split('\n');
      var ctx = getActiveProblemContext();
      var isEn = uiLang === 'en';
      for (var i = 0; i < items.length; i++) {
        var spec = explainSpecificLine(lines, i, langId, isEn, ctx);
        items[i].specificHtml = spec;
      }
      return items;
    };
  }

  // Disable old bulky popover by hooking mousemove on .code-line AND #editorGutter!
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

  document.addEventListener('mousemove', function (ev) {
    var target = ev.target && ev.target.nodeType === 1 ? ev.target : null;
    if (!target) { if (activeEl) hideBubble(); return; }

    // 1. Solution / Logic / Template code lines (.code-line)
    var codeLine = target.closest('.code-line');
    if (codeLine) {
      var container = codeLine.closest('.code-lines, .code-block, .code-viewer, .section-card') || codeLine.parentElement;
      var allLines = Array.from(container.querySelectorAll('.code-line'));
      var idx = allLines.indexOf(codeLine);
      if (idx < 0) return;

      if (activeEl && activeEl !== codeLine) activeEl.classList.remove('cp-row-active');
      activeEl = codeLine;
      activeEl.classList.add('cp-row-active');

      // Extract full block lines for symbol-table context
      var rawLines = allLines.map(function (el) {
        var txtNode = el.querySelector('.code-txt, .cl-code, code');
        return txtNode ? txtNode.textContent : el.textContent.replace(/^\s*\d+\s*/, '');
      });
      var ctx = getActiveProblemContext();
      var langId = codeLine.dataset.lang || getActiveLangId();
      var html = explainSpecificLine(rawLines, idx, langId, ctx.isEn, ctx);
      if (!html) { if (bubbleEl) bubbleEl.classList.remove('visible'); return; }
      positionBubble(codeLine.getBoundingClientRect(), ev.clientX, html, 'lc:' + idx + '|' + rawLines[idx]);
      return;
    }

    // 2. Practice Editor Gutter (#editorGutter) — hover over line numbers of loaded ready-made solution OR user code!
    var gutter = target.closest('#editorGutter');
    if (gutter) {
      var ed = document.getElementById('practiceEditor');
      if (ed) {
        var gr = gutter.getBoundingClientRect();
        var gcs = getComputedStyle(gutter);
        var padTop = parseFloat(gcs.paddingTop) || 14;
        var lh = parseFloat(gcs.lineHeight) || 22.4;
        var yRel = (ev.clientY - gr.top) + gutter.scrollTop - padTop;
        var lnIdx = Math.floor(yRel / lh);
        var edLines = ed.value.replace(/\r\n/g, '\n').split('\n');
        if (lnIdx >= 0 && lnIdx < edLines.length) {
          var ctx2 = getActiveProblemContext();
          var html2 = explainSpecificLine(edLines, lnIdx, getActiveLangId(), ctx2.isEn, ctx2);
          if (html2) {
            var fakeRect = {
              left: gr.left,
              right: gr.right,
              top: gr.top + padTop + lnIdx * lh - gutter.scrollTop,
              bottom: gr.top + padTop + (lnIdx + 1) * lh - gutter.scrollTop,
              width: gr.width,
              height: lh
            };
            positionBubble(fakeRect, ev.clientX, html2, 'ed:' + lnIdx + '|' + edLines[lnIdx]);
            return;
          }
        }
      }
    }

    if (activeEl || (bubbleEl && bubbleEl.classList.contains('visible'))) hideBubble();
  }, { passive: true });

  document.addEventListener('mouseleave', hideBubble);
  window.addEventListener('scroll', hideBubble, { passive: true, capture: true });
})(window);
