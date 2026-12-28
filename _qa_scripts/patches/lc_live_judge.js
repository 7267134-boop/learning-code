/* v21-lc-live-judge-v1 — $0 Free Multi-Language Live Judge for LeetCode Master Studio v21
 * Architecture (Track C — 100% Free, Zero Paid Servers):
 *  - JavaScript / TypeScript: Native browser sandbox (existing TestEngine10Lang.runTests)
 *  - Python 3: Lazy-loaded Pyodide 0.27.5 WASM (100% in-browser, $0, self-healing)
 *  - Java / C# / C++ / Go / Rust / Kotlin / C: Free Codapi CORS sandbox (https://api.codapi.org/v1/exec)
 *    with automatic fallback to static syntax verification when offline or for exotic custom-class stubs.
 */
(function initLcLiveJudge(global) {
  'use strict';
  if (global.__LC_LIVE_JUDGE_V1__) return;
  global.__LC_LIVE_JUDGE_V1__ = true;

  global.LC_JUDGE_CONFIG = global.LC_JUDGE_CONFIG || {
    pyodideUrl: 'https://cdn.jsdelivr.net/pyodide/v0.27.5/full/pyodide.js',
    pyodideIndexUrl: 'https://cdn.jsdelivr.net/pyodide/v0.27.5/full/',
    codapiEndpoint: 'https://api.codapi.org/v1/exec',
    timeoutMs: 18000,
  };

  const MARKER = '___LC_JUDGE_JSON___';

  function safeStr(v) {
    try { return JSON.stringify(v); } catch (_) { return String(v); }
  }

  function normUnordered(v) {
    if (!Array.isArray(v)) return v;
    const inner = v.map(x => (Array.isArray(x) ? normUnordered(x) : x));
    return inner.slice().sort((a, b) => safeStr(a).localeCompare(safeStr(b)));
  }

  function compareResult(got, exp, allowAnyOrder) {
    if (got === undefined) return false;
    const gs = safeStr(got), es = safeStr(exp);
    if (gs === es) return true;
    if (typeof got === 'number' && typeof exp === 'number' && Math.abs(got - exp) < 1e-5) return true;
    if (allowAnyOrder && Array.isArray(got) && Array.isArray(exp)) {
      return safeStr(normUnordered(got)) === safeStr(normUnordered(exp));
    }
    return false;
  }

  // ==================== 1. PYTHON LIVE JUDGE (PYODIDE WASM — $0 IN-BROWSER) ====================
  let pyInstance = null;
  let pyLoading = null;

  function resetPy() { pyInstance = null; pyLoading = null; }

  async function ensureLcPyodide(onStatus, isEn) {
    if (pyInstance) return pyInstance;
    if (pyLoading) return pyLoading;
    if (onStatus) onStatus(isEn ? '⏳ Loading Python 3.12 engine (Pyodide — first run ~2s)...' : '⏳ טוען מנוע Python 3.12 חי בדפדפן (Pyodide — פעם ראשונה ~2 שנ\')...');
    pyLoading = (async () => {
      try {
        if (typeof global.loadPyodide !== 'function') {
          await new Promise((resolve, reject) => {
            const old = document.querySelector('script[data-lc-pyodide="1"]');
            if (old) old.remove();
            const s = document.createElement('script');
            s.src = global.LC_JUDGE_CONFIG.pyodideUrl;
            s.dataset.lcPyodide = '1';
            s.onload = resolve;
            s.onerror = () => reject(new Error('OFFLINE_OR_CDN_BLOCKED'));
            document.head.appendChild(s);
          });
        }
        const py = await global.loadPyodide({ indexURL: global.LC_JUDGE_CONFIG.pyodideIndexUrl });
        pyInstance = py;
        return py;
      } catch (err) {
        resetPy();
        throw err;
      }
    })();
    return pyLoading;
  }

  const PY_JUDGE_RUNNER = `
import sys, os, io, re, math, json, heapq, bisect, itertools, functools, collections, traceback, contextlib, copy, time
from typing import Any, Dict, List, Optional, Set, Tuple, Union, Callable, Iterable, Iterator, Deque, DefaultDict
from collections import Counter, defaultdict, deque, OrderedDict
from functools import lru_cache, reduce
try:
    from functools import cache
except Exception:
    cache = lru_cache(maxsize=None)

class ListNode:
    def __init__(self, val=0, next=None):
        self.val = val
        self.next = next

class TreeNode:
    def __init__(self, val=0, left=None, right=None):
        self.val = val
        self.left = left
        self.right = right

def _lc_to_list(arr, cycle_pos=-1):
    if not isinstance(arr, list) or not arr:
        return None
    dummy = ListNode(0)
    cur = dummy
    nodes = []
    for v in arr:
        cur.next = ListNode(v)
        cur = cur.next
        nodes.append(cur)
    if isinstance(cycle_pos, int) and 0 <= cycle_pos < len(nodes):
        cur.next = nodes[cycle_pos]
    return dummy.next

def _lc_from_list(head):
    out, seen = [], set()
    while head is not None and len(out) < 5000:
        if id(head) in seen:
            break
        seen.add(id(head))
        out.append(head.val)
        head = head.next
    return out

def _lc_to_tree(arr):
    if not isinstance(arr, list) or not arr or arr[0] is None:
        return None
    root = TreeNode(arr[0])
    q = deque([root])
    i = 1
    while q and i < len(arr):
        node = q.popleft()
        if i < len(arr) and arr[i] is not None:
            node.left = TreeNode(arr[i])
            q.append(node.left)
        i += 1
        if i < len(arr) and arr[i] is not None:
            node.right = TreeNode(arr[i])
            q.append(node.right)
        i += 1
    return root

def _lc_from_tree(root):
    if root is None:
        return []
    out, q = [], deque([root])
    while q and len(out) < 5000:
        n = q.popleft()
        if n is not None:
            out.append(n.val)
            q.append(n.left)
            q.append(n.right)
        else:
            out.append(None)
    while out and out[-1] is None:
        out.pop()
    return out

def _lc_norm(v):
    if isinstance(v, ListNode):
        return _lc_from_list(v)
    if isinstance(v, TreeNode):
        return _lc_from_tree(v)
    if isinstance(v, tuple):
        return [_lc_norm(x) for x in v]
    if isinstance(v, list):
        return [_lc_norm(x) for x in v]
    if isinstance(v, dict):
        return {str(k): _lc_norm(val) for k, val in v.items()}
    return v

_payload = json.loads(__lc_payload__)
_code = _payload["code"]
_fn_name = _payload["fn"]
_io = _payload.get("io") or {}
_p_types = _io.get("p") or []
_r_type = _io.get("r") or ""
_is_void = bool(_payload.get("isVoid"))
_cases = _payload["cases"]

_orig_os_exit = getattr(os, "_exit", None)
os._exit = lambda c=0: (_ for _ in ()).throw(SystemExit(c))

_ns = {
    "__name__": "__main__",
    "ListNode": ListNode, "TreeNode": TreeNode,
    "Any": Any, "Dict": Dict, "List": List, "Optional": Optional, "Set": Set, "Tuple": Tuple,
    "Union": Union, "Callable": Callable, "Iterable": Iterable, "Iterator": Iterator,
    "Deque": Deque, "DefaultDict": DefaultDict,
    "Counter": Counter, "defaultdict": defaultdict, "deque": deque, "OrderedDict": OrderedDict,
    "lru_cache": lru_cache, "cache": cache, "reduce": reduce,
    "math": math, "heapq": heapq, "bisect": bisect, "itertools": itertools,
    "functools": functools, "collections": collections, "re": re, "sys": sys, "json": json,
}

_compile_err = ""
_target_fn = None
try:
    _cbuf = io.StringIO()
    with contextlib.redirect_stdout(_cbuf), contextlib.redirect_stderr(_cbuf):
        exec(compile(_code, "<solution.py>", "exec"), _ns)
    if "Solution" in _ns and isinstance(_ns["Solution"], type):
        _sol = _ns["Solution"]()
        if hasattr(_sol, _fn_name) and callable(getattr(_sol, _fn_name)):
            _target_fn = getattr(_sol, _fn_name)
        else:
            for _k in dir(_sol):
                if not _k.startswith("_") and callable(getattr(_sol, _k)):
                    _target_fn = getattr(_sol, _k)
                    break
    if _target_fn is None:
        if _fn_name in _ns and callable(_ns[_fn_name]):
            _target_fn = _ns[_fn_name]
        else:
            for _k, _v in list(_ns.items()):
                if not _k.startswith("_") and callable(_v) and getattr(_v, "__module__", None) != "builtins" and not isinstance(_v, type):
                    if _k not in ("lru_cache", "cache", "reduce"):
                        _target_fn = _v
                        break
except BaseException:
    _compile_err = traceback.format_exc().strip().splitlines()[-1] if traceback.format_exc().strip() else "Compile/Syntax Error"

_out_rows = []
for _c in _cases:
    _mode = _c.get("mode") or "fn"
    if _compile_err or (_mode != "design" and _target_fn is None):
        _out_rows.append({
            "idx": _c["idx"],
            "ok_exec": False,
            "error": _compile_err or f"Function '{_fn_name}' not found in Solution",
            "actual": None,
            "stdout": "",
            "ms": 0
        })
        continue
    _buf = io.StringIO()
    _t0 = time.perf_counter()
    try:
        if _mode == "design":
            _ops = _c.get("ops") or []
            _op_args = copy.deepcopy(_c.get("opArgs") or [])
            _cls_name = _ops[0] if _ops else _fn_name
            _cls = _ns.get(_cls_name)
            if not isinstance(_cls, type):
                for _k, _v in _ns.items():
                    if isinstance(_v, type) and _k not in ("ListNode", "TreeNode", "Node", "Solution") and not _k.startswith("_"):
                        _cls = _v
                        break
            if not isinstance(_cls, type):
                raise NameError(f"Class '{_cls_name}' not found")
            with contextlib.redirect_stdout(_buf), contextlib.redirect_stderr(_buf):
                _obj = _cls(*(_op_args[0] if _op_args else []))
                _got = [None]
                for _oi in range(1, len(_ops)):
                    _mname = _ops[_oi]
                    _margs = _op_args[_oi] if _oi < len(_op_args) else []
                    _mfn = getattr(_obj, _mname)
                    _mres = _mfn(*_margs)
                    _got.append(_lc_norm(_mres))
        else:
            _args = []
            _cpos = _c.get("cyclePos")
            for _ai, _raw in enumerate(copy.deepcopy(_c["rawArgs"])):
                _pt = _p_types[_ai] if _ai < len(_p_types) else ""
                if _pt == "ListNode":
                    _args.append(_lc_to_list(_raw, _cpos if (_ai == 0 and _cpos is not None) else -1))
                elif _pt == "TreeNode":
                    _args.append(_lc_to_tree(_raw))
                else:
                    _args.append(_raw)
            with contextlib.redirect_stdout(_buf), contextlib.redirect_stderr(_buf):
                _got = _target_fn(*_args)
            if _c.get("inPlacePrefix") is not None and len(_args) > 0 and isinstance(_args[0], list) and isinstance(_got, int):
                _got = {"k": _got, "prefix": _lc_norm(_args[0][:_got])}
            else:
                if _got is None and _is_void and len(_args) > 0:
                    _got = _args[0]
                if _r_type == "ListNode":
                    _got = _lc_from_list(_got) if _got is not None else []
                elif _r_type == "TreeNode":
                    _got = _lc_from_tree(_got) if _got is not None else []
                else:
                    _got = _lc_norm(_got)
        _out_rows.append({
            "idx": _c["idx"],
            "ok_exec": True,
            "error": "",
            "actual": _got,
            "stdout": _buf.getvalue()[:400],
            "ms": max(1, int((time.perf_counter() - _t0) * 1000))
        })
    except BaseException as _e:
        _out_rows.append({
            "idx": _c["idx"],
            "ok_exec": False,
            "error": f"{type(_e).__name__}: {_e}",
            "actual": None,
            "stdout": _buf.getvalue()[:400],
            "ms": max(1, int((time.perf_counter() - _t0) * 1000))
        })

if _orig_os_exit is not None:
    os._exit = _orig_os_exit

json.dumps(_out_rows)
`;

  async function runPythonViaCodapi(payload, onStatus, isEn) {
    if (onStatus) onStatus(isEn ? '⏳ Running Python 3 tests (fast cloud sandbox — $0)...' : '⏳ מריץ טסטים בפייתון 3 (הרצה מהירה — $0)...');
    const b64 = btoa(unescape(encodeURIComponent(JSON.stringify(payload))));
    const script = `import base64 as _b64\n__lc_payload__ = _b64.b64decode("${b64}").decode("utf-8")\n` +
      PY_JUDGE_RUNNER.replace(/\njson\.dumps\(_out_rows\)\s*$/, `\nprint("${MARKER}" + json.dumps(_out_rows))\n`);
    const execRes = await execCodapi('python', script);
    const rows = extractJudgeRows(execRes.stdout || '');
    if (rows && Array.isArray(rows)) {
      return { ok: true, rows, engine: isEn ? 'Python 3 (Fast Cloud Sandbox — $0)' : 'Python 3 (הרצה מהירה — $0)' };
    }
    return { ok: false, error: execRes.stderr || execRes.err || 'Codapi Python fallback' };
  }

  async function runPythonJudge(payload, onStatus, isEn, _retry) {
    // Fast path: if Pyodide isn't warm yet, run immediately in ~1s via Codapi Python while warming Pyodide in background!
    if (!pyInstance && !_retry) {
      ensureLcPyodide(null, isEn).catch(() => {});
      const fast = await runPythonViaCodapi(payload, onStatus, isEn);
      if (fast.ok) return fast;
    }
    try {
      const py = await ensureLcPyodide(onStatus, isEn);
      if (onStatus) onStatus(isEn ? '⏳ Running Python test cases in browser...' : '⏳ מריץ טסטים בפייתון 3.12 בדפדפן...');
      py.globals.set('__lc_payload__', JSON.stringify(payload));
      const resJson = await py.runPythonAsync(PY_JUDGE_RUNNER);
      return { ok: true, rows: JSON.parse(resJson), engine: isEn ? 'Python 3.12 (Pyodide — In-Browser $0)' : 'Python 3.12 (Pyodide — חי בדפדפן)' };
    } catch (err) {
      const msg = String(err && err.message ? err.message : err);
      if (!_retry && /ExitStatus|Program terminated|unreachable|Aborted/i.test(msg)) {
        resetPy();
        return runPythonJudge(payload, onStatus, isEn, true);
      }
      return { ok: false, error: msg };
    }
  }

  // ==================== 2. COMPILED LANGUAGES DRIVERS (CODAPI — $0 FREE) ====================
  async function execCodapi(sandbox, code) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), global.LC_JUDGE_CONFIG.timeoutMs);
    try {
      const resp = await fetch(global.LC_JUDGE_CONFIG.codapiEndpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sandbox, command: 'run', files: { '': code } }),
        signal: ctrl.signal,
      });
      clearTimeout(timer);
      if (!resp.ok) return { ok: false, err: 'HTTP ' + resp.status };
      const data = await resp.json();
      return { ok: !!data.ok, stdout: data.stdout || '', stderr: data.stderr || '', duration: data.duration || 0 };
    } catch (e) {
      clearTimeout(timer);
      return { ok: false, err: String(e && e.message ? e.message : e) };
    }
  }

  function extractJudgeRows(stdout) {
    const idx = stdout.lastIndexOf(MARKER);
    if (idx === -1) return null;
    const raw = stdout.slice(idx + MARKER.length).trim();
    const line = raw.split('\n')[0].trim();
    try { return JSON.parse(line); } catch (_) { return null; }
  }

  function escapeJavaStr(s) {
    return s.replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/\n/g, '\\n').replace(/\r/g, '');
  }

  function stripCComments(s) {
    return String(s || '').replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/[^\n]*/g, '');
  }

  function firstSolutionClassOnly(code) {
    const idx1 = code.search(/\bclass\s+Solution\b/);
    if (idx1 === -1) return code;
    const rest = code.slice(idx1 + 14);
    const idx2 = rest.search(/\bclass\s+Solution\b/);
    if (idx2 === -1) return code;
    return code.slice(0, idx1 + 14 + idx2);
  }

  // ---- JAVA UNIVERSAL REFLECTION DRIVER ----
  function buildJavaDriver(userCode, fnName, ioMeta, isVoid, cases) {
    let cleaned = firstSolutionClassOnly(String(userCode || ''))
      .replace(/^\s*package\s+[^;]+;\s*/gm, '')
      .replace(/^\s*import\s+[^;]+;\s*/gm, '')
      .replace(/\bpublic\s+class\s+Solution\b/g, 'class Solution');
    const noCmt = stripCComments(cleaned);
    const hasListNode = /\bclass\s+ListNode\b/.test(noCmt);
    const hasTreeNode = /\bclass\s+TreeNode\b/.test(noCmt);
    const casesJson = escapeJavaStr(JSON.stringify(cases.map(c => ({ idx: c.idx, args: c.rawArgs }))));
    const rType = escapeJavaStr(ioMeta.r || '');

    return `import java.util.*;
import java.math.*;
import java.io.*;
import java.lang.reflect.*;

public class Main {
  static int pos; static String src;
  static void skip() { while (pos < src.length() && Character.isWhitespace(src.charAt(pos))) pos++; }
  static Object parseVal() {
    skip();
    if (pos >= src.length()) return null;
    char c = src.charAt(pos);
    if (c == '[') {
      pos++; List<Object> l = new ArrayList<>(); skip();
      if (pos < src.length() && src.charAt(pos) == ']') { pos++; return l; }
      while (pos < src.length()) { l.add(parseVal()); skip(); if (pos < src.length() && src.charAt(pos) == ',') { pos++; } else { pos++; break; } }
      return l;
    }
    if (c == '{') {
      pos++; Map<String, Object> m = new LinkedHashMap<>(); skip();
      if (pos < src.length() && src.charAt(pos) == '}') { pos++; return m; }
      while (pos < src.length()) { String k = (String) parseVal(); skip(); pos++; Object v = parseVal(); m.put(k, v); skip(); if (pos < src.length() && src.charAt(pos) == ',') { pos++; } else { pos++; break; } }
      return m;
    }
    if (c == '"') {
      pos++; StringBuilder sb = new StringBuilder();
      while (pos < src.length()) {
        char ch = src.charAt(pos++);
        if (ch == '"') break;
        if (ch == '\\\\' && pos < src.length()) {
          char nx = src.charAt(pos++);
          if (nx == 'n') sb.append('\\n'); else if (nx == 't') sb.append('\\t'); else if (nx == 'r') sb.append('\\r'); else sb.append(nx);
        } else sb.append(ch);
      }
      return sb.toString();
    }
    if (src.startsWith("true", pos)) { pos += 4; return Boolean.TRUE; }
    if (src.startsWith("false", pos)) { pos += 5; return Boolean.FALSE; }
    if (src.startsWith("null", pos)) { pos += 4; return null; }
    int st = pos;
    while (pos < src.length() && "-0123456789.eE+".indexOf(src.charAt(pos)) >= 0) pos++;
    String num = src.substring(st, pos);
    if (num.contains(".") || num.contains("e") || num.contains("E")) return Double.parseDouble(num);
    long lv = Long.parseLong(num);
    if (lv >= Integer.MIN_VALUE && lv <= Integer.MAX_VALUE) return (int) lv;
    return lv;
  }
  static Object parseJson(String s) { src = s; pos = 0; return parseVal(); }

  static ListNode toList(Object o) {
    if (!(o instanceof List)) return null;
    List<?> l = (List<?>) o;
    ListNode d = new ListNode(0), cur = d;
    for (Object x : l) { cur.next = new ListNode(((Number) x).intValue()); cur = cur.next; }
    return d.next;
  }
  static List<Object> fromList(ListNode h) {
    List<Object> r = new ArrayList<>(); Set<ListNode> seen = Collections.newSetFromMap(new IdentityHashMap<>());
    while (h != null && r.size() < 5000 && seen.add(h)) { r.add(h.val); h = h.next; }
    return r;
  }
  static TreeNode toTree(Object o) {
    if (!(o instanceof List)) return null;
    List<?> l = (List<?>) o;
    if (l.isEmpty() || l.get(0) == null) return null;
    TreeNode root = new TreeNode(((Number) l.get(0)).intValue());
    Queue<TreeNode> q = new LinkedList<>(); q.add(root); int i = 1;
    while (!q.isEmpty() && i < l.size()) {
      TreeNode n = q.poll();
      if (i < l.size() && l.get(i) != null) { n.left = new TreeNode(((Number) l.get(i)).intValue()); q.add(n.left); } i++;
      if (i < l.size() && l.get(i) != null) { n.right = new TreeNode(((Number) l.get(i)).intValue()); q.add(n.right); } i++;
    }
    return root;
  }
  static List<Object> fromTree(TreeNode r) {
    List<Object> out = new ArrayList<>();
    if (r == null) return out;
    Queue<TreeNode> q = new LinkedList<>(); q.add(r);
    while (!q.isEmpty() && out.size() < 5000) {
      TreeNode n = q.poll();
      if (n != null) { out.add(n.val); q.add(n.left); q.add(n.right); } else out.add(null);
    }
    while (!out.isEmpty() && out.get(out.size() - 1) == null) out.remove(out.size() - 1);
    return out;
  }

  @SuppressWarnings("unchecked")
  static Object convertArg(Object raw, Class<?> cls, Type gtype) {
    if (raw == null) return null;
    if (cls == int.class || cls == Integer.class) return ((Number) raw).intValue();
    if (cls == long.class || cls == Long.class) return ((Number) raw).longValue();
    if (cls == double.class || cls == Double.class) return ((Number) raw).doubleValue();
    if (cls == boolean.class || cls == Boolean.class) return (Boolean) raw;
    if (cls == char.class || cls == Character.class) return raw.toString().isEmpty() ? '\\0' : raw.toString().charAt(0);
    if (cls == String.class) return raw.toString();
    if (cls == ListNode.class) return toList(raw);
    if (cls == TreeNode.class) return toTree(raw);
    if (cls == int[].class) { List<?> l = (List<?>) raw; int[] a = new int[l.size()]; for (int i = 0; i < l.size(); i++) a[i] = ((Number) l.get(i)).intValue(); return a; }
    if (cls == long[].class) { List<?> l = (List<?>) raw; long[] a = new long[l.size()]; for (int i = 0; i < l.size(); i++) a[i] = ((Number) l.get(i)).longValue(); return a; }
    if (cls == double[].class) { List<?> l = (List<?>) raw; double[] a = new double[l.size()]; for (int i = 0; i < l.size(); i++) a[i] = ((Number) l.get(i)).doubleValue(); return a; }
    if (cls == boolean[].class) { List<?> l = (List<?>) raw; boolean[] a = new boolean[l.size()]; for (int i = 0; i < l.size(); i++) a[i] = (Boolean) l.get(i); return a; }
    if (cls == String[].class) { List<?> l = (List<?>) raw; String[] a = new String[l.size()]; for (int i = 0; i < l.size(); i++) a[i] = l.get(i).toString(); return a; }
    if (cls == char[].class) { List<?> l = (List<?>) raw; char[] a = new char[l.size()]; for (int i = 0; i < l.size(); i++) a[i] = l.get(i).toString().charAt(0); return a; }
    if (cls == int[][].class) { List<?> l = (List<?>) raw; int[][] a = new int[l.size()][]; for (int i = 0; i < l.size(); i++) a[i] = (int[]) convertArg(l.get(i), int[].class, null); return a; }
    if (cls == char[][].class) { List<?> l = (List<?>) raw; char[][] a = new char[l.size()][]; for (int i = 0; i < l.size(); i++) a[i] = (char[]) convertArg(l.get(i), char[].class, null); return a; }
    if (cls == String[][].class) { List<?> l = (List<?>) raw; String[][] a = new String[l.size()][]; for (int i = 0; i < l.size(); i++) a[i] = (String[]) convertArg(l.get(i), String[].class, null); return a; }
    if (cls == ListNode[].class) { List<?> l = (List<?>) raw; ListNode[] a = new ListNode[l.size()]; for (int i = 0; i < l.size(); i++) a[i] = toList(l.get(i)); return a; }
    if (List.class.isAssignableFrom(cls)) {
      List<?> l = (List<?>) raw; List<Object> out = new ArrayList<>();
      Type inner = (gtype instanceof ParameterizedType) ? ((ParameterizedType) gtype).getActualTypeArguments()[0] : Object.class;
      Class<?> ic = (inner instanceof Class) ? (Class<?>) inner : (inner instanceof ParameterizedType ? (Class<?>) ((ParameterizedType) inner).getRawType() : Object.class);
      for (Object x : l) out.add(convertArg(x, ic, inner));
      return out;
    }
    return raw;
  }

  static String toJson(Object o) {
    if (o == null) return "null";
    if (o instanceof Boolean || o instanceof Number) return o.toString();
    if (o instanceof Character) return "\\"" + escapeJson(o.toString()) + "\\"";
    if (o instanceof String) return "\\"" + escapeJson((String) o) + "\\"";
    if (o instanceof ListNode) return toJson(fromList((ListNode) o));
    if (o instanceof TreeNode) return toJson(fromTree((TreeNode) o));
    if (o.getClass().isArray()) {
      int n = Array.getLength(o); StringBuilder sb = new StringBuilder("[");
      for (int i = 0; i < n; i++) { if (i > 0) sb.append(","); sb.append(toJson(Array.get(o, i))); }
      return sb.append("]").toString();
    }
    if (o instanceof Collection) {
      StringBuilder sb = new StringBuilder("["); boolean f = true;
      for (Object x : (Collection<?>) o) { if (!f) sb.append(","); f = false; sb.append(toJson(x)); }
      return sb.append("]").toString();
    }
    return "\\"" + escapeJson(o.toString()) + "\\"";
  }
  static String escapeJson(String s) {
    StringBuilder sb = new StringBuilder();
    for (int i = 0; i < s.length(); i++) {
      char c = s.charAt(i);
      if (c == '"') sb.append("\\\\\\""); else if (c == '\\\\') sb.append("\\\\\\\\");
      else if (c == '\\n') sb.append("\\\\n"); else if (c == '\\r') sb.append("\\\\r");
      else if (c == '\\t') sb.append("\\\\t"); else sb.append(c);
    }
    return sb.toString();
  }

  @SuppressWarnings("unchecked")
  public static void main(String[] args) throws Exception {
    List<Object> cases = (List<Object>) parseJson("${casesJson}");
    String fn = "${escapeJavaStr(fnName)}";
    boolean isVoid = ${isVoid ? 'true' : 'false'};
    String rType = "${rType}";
    Method target = null;
    for (Method m : Solution.class.getDeclaredMethods()) {
      if (m.getName().equals(fn)) { target = m; break; }
    }
    if (target == null) {
      for (Method m : Solution.class.getDeclaredMethods()) {
        if (Modifier.isPublic(m.getModifiers())) { target = m; break; }
      }
    }
    if (target != null) target.setAccessible(true);
    PrintStream origOut = System.out;
    StringBuilder out = new StringBuilder("[");
    for (int ci = 0; ci < cases.size(); ci++) {
      if (ci > 0) out.append(",");
      Map<String, Object> c = (Map<String, Object>) cases.get(ci);
      int idx = ((Number) c.get("idx")).intValue();
      List<Object> rawArgs = (List<Object>) c.get("args");
      if (target == null) {
        out.append("{\\"idx\\":").append(idx).append(",\\"ok_exec\\":false,\\"error\\":\\"Method not found\\",\\"actual\\":null,\\"stdout\\":\\"\\",\\"ms\\":0}");
        continue;
      }
      ByteArrayOutputStream baos = new ByteArrayOutputStream();
      System.setOut(new PrintStream(baos));
      long t0 = System.nanoTime();
      try {
        Solution sol = new Solution();
        Class<?>[] pCls = target.getParameterTypes();
        Type[] gTypes = target.getGenericParameterTypes();
        Object[] callArgs = new Object[pCls.length];
        for (int i = 0; i < pCls.length; i++) callArgs[i] = convertArg(rawArgs.get(i), pCls[i], gTypes[i]);
        Object got = target.invoke(sol, callArgs);
        if (target.getReturnType() == void.class || (got == null && isVoid && callArgs.length > 0)) got = callArgs[0];
        if ("ListNode".equals(rType) && got == null) got = new ArrayList<>();
        if ("TreeNode".equals(rType) && got == null) got = new ArrayList<>();
        long ms = Math.max(1, (System.nanoTime() - t0) / 1000000);
        System.setOut(origOut);
        out.append("{\\"idx\\":").append(idx).append(",\\"ok_exec\\":true,\\"error\\":\\"\\",\\"actual\\":").append(toJson(got))
           .append(",\\"stdout\\":\\"").append(escapeJson(baos.toString())).append("\\",\\"ms\\":").append(ms).append("}");
      } catch (Throwable ex) {
        System.setOut(origOut);
        Throwable cause = (ex instanceof InvocationTargetException && ex.getCause() != null) ? ex.getCause() : ex;
        out.append("{\\"idx\\":").append(idx).append(",\\"ok_exec\\":false,\\"error\\":\\"")
           .append(escapeJson(cause.getClass().getSimpleName() + ": " + cause.getMessage()))
           .append("\\",\\"actual\\":null,\\"stdout\\":\\"").append(escapeJson(baos.toString())).append("\\",\\"ms\\":0}");
      }
    }
    out.append("]");
    origOut.println("${MARKER}" + out.toString());
  }
}

${hasListNode ? '' : 'class ListNode { int val; ListNode next; ListNode() {} ListNode(int v) { val = v; } ListNode(int v, ListNode n) { val = v; next = n; } }'}
${hasTreeNode ? '' : 'class TreeNode { int val; TreeNode left, right; TreeNode() {} TreeNode(int v) { val = v; } TreeNode(int v, TreeNode l, TreeNode r) { val = v; left = l; right = r; } }'}

${cleaned}
`;
  }

  // ---- C# UNIVERSAL REFLECTION DRIVER (Zero external deps — works on Mono & .NET) ----
  function buildCSharpDriver(userCode, fnName, ioMeta, isVoid, cases) {
    let cleaned = firstSolutionClassOnly(String(userCode || '')).replace(/^\s*using\s+[^;]+;\s*/gm, '');
    const noCmt = stripCComments(cleaned);
    const hasListNode = /\bclass\s+ListNode\b/.test(noCmt);
    const hasTreeNode = /\bclass\s+TreeNode\b/.test(noCmt);
    const casesB64 = btoa(unescape(encodeURIComponent(JSON.stringify(cases.map(c => ({ idx: c.idx, args: c.rawArgs }))))));
    const rType = escapeJavaStr(ioMeta.r || '');

    return `using System;
using System.Collections;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Reflection;
using System.Text;
using System.Diagnostics;

${hasListNode ? '' : 'public class ListNode { public int val; public ListNode next; public ListNode(int v=0, ListNode n=null) { val=v; next=n; } }'}
${hasTreeNode ? '' : 'public class TreeNode { public int val; public TreeNode left; public TreeNode right; public TreeNode(int v=0, TreeNode l=null, TreeNode r=null) { val=v; left=l; right=r; } }'}

${cleaned}

public class LcJudgeRunner {
  static int pos; static string src;
  static void Skip() { while (pos < src.Length && char.IsWhiteSpace(src[pos])) pos++; }
  static object ParseVal() {
    Skip();
    if (pos >= src.Length) return null;
    char c = src[pos];
    if (c == '[') {
      pos++; var l = new List<object>(); Skip();
      if (pos < src.Length && src[pos] == ']') { pos++; return l; }
      while (pos < src.Length) { l.Add(ParseVal()); Skip(); if (pos < src.Length && src[pos] == ',') pos++; else { pos++; break; } }
      return l;
    }
    if (c == '{') {
      pos++; var m = new Dictionary<string, object>(); Skip();
      if (pos < src.Length && src[pos] == '}') { pos++; return m; }
      while (pos < src.Length) { string k = (string)ParseVal(); Skip(); pos++; m[k] = ParseVal(); Skip(); if (pos < src.Length && src[pos] == ',') pos++; else { pos++; break; } }
      return m;
    }
    if (c == '"') {
      pos++; var sb = new StringBuilder();
      while (pos < src.Length) {
        char ch = src[pos++];
        if (ch == '"') break;
        if (ch == '\\\\' && pos < src.Length) {
          char nx = src[pos++];
          if (nx == 'n') sb.Append('\\n'); else if (nx == 't') sb.Append('\\t'); else if (nx == 'r') sb.Append('\\r'); else sb.Append(nx);
        } else sb.Append(ch);
      }
      return sb.ToString();
    }
    if (pos + 4 <= src.Length && src.Substring(pos, 4) == "true") { pos += 4; return true; }
    if (pos + 5 <= src.Length && src.Substring(pos, 5) == "false") { pos += 5; return false; }
    if (pos + 4 <= src.Length && src.Substring(pos, 4) == "null") { pos += 4; return null; }
    int st = pos;
    while (pos < src.Length && "-0123456789.eE+".IndexOf(src[pos]) >= 0) pos++;
    string num = src.Substring(st, pos - st);
    if (num.Contains(".") || num.Contains("e") || num.Contains("E")) return double.Parse(num, System.Globalization.CultureInfo.InvariantCulture);
    long lv = long.Parse(num);
    if (lv >= int.MinValue && lv <= int.MaxValue) return (int)lv;
    return lv;
  }
  static object ParseJson(string s) { src = s; pos = 0; return ParseVal(); }
  static string EscJson(string s) {
    if (s == null) return "";
    var sb = new StringBuilder();
    foreach (char c in s) {
      if (c == '"') sb.Append("\\\\\\""); else if (c == '\\\\') sb.Append("\\\\\\\\");
      else if (c == '\\n') sb.Append("\\\\n"); else if (c == '\\r') sb.Append("\\\\r");
      else if (c == '\\t') sb.Append("\\\\t"); else sb.Append(c);
    }
    return sb.ToString();
  }
  static ListNode ToList(object o) {
    var l = o as List<object>; if (l == null || l.Count == 0) return null;
    var d = new ListNode(0); var c = d;
    foreach (var x in l) { c.next = new ListNode(Convert.ToInt32(x)); c = c.next; }
    return d.next;
  }
  static List<int> FromList(ListNode h) {
    var r = new List<int>(); var seen = new HashSet<ListNode>();
    while (h != null && r.Count < 5000 && seen.Add(h)) { r.Add(h.val); h = h.next; }
    return r;
  }
  static TreeNode ToTree(object o) {
    var l = o as List<object>; if (l == null || l.Count == 0 || l[0] == null) return null;
    var root = new TreeNode(Convert.ToInt32(l[0]));
    var q = new Queue<TreeNode>(); q.Enqueue(root); int i = 1;
    while (q.Count > 0 && i < l.Count) {
      var n = q.Dequeue();
      if (i < l.Count && l[i] != null) { n.left = new TreeNode(Convert.ToInt32(l[i])); q.Enqueue(n.left); } i++;
      if (i < l.Count && l[i] != null) { n.right = new TreeNode(Convert.ToInt32(l[i])); q.Enqueue(n.right); } i++;
    }
    return root;
  }
  static List<object> FromTree(TreeNode r) {
    var outL = new List<object>(); if (r == null) return outL;
    var q = new Queue<TreeNode>(); q.Enqueue(r);
    while (q.Count > 0 && outL.Count < 5000) {
      var n = q.Dequeue();
      if (n != null) { outL.Add(n.val); q.Enqueue(n.left); q.Enqueue(n.right); } else outL.Add(null);
    }
    while (outL.Count > 0 && outL[outL.Count - 1] == null) outL.RemoveAt(outL.Count - 1);
    return outL;
  }
  static object ConvertArg(object raw, Type t) {
    if (raw == null) return null;
    if (t == typeof(int)) return Convert.ToInt32(raw);
    if (t == typeof(long)) return Convert.ToInt64(raw);
    if (t == typeof(double)) return Convert.ToDouble(raw);
    if (t == typeof(bool)) return Convert.ToBoolean(raw);
    if (t == typeof(char)) { var s = raw.ToString(); return string.IsNullOrEmpty(s) ? '\\0' : s[0]; }
    if (t == typeof(string)) return raw.ToString();
    if (t == typeof(ListNode)) return ToList(raw);
    if (t == typeof(TreeNode)) return ToTree(raw);
    if (t.IsArray) {
      var elT = t.GetElementType();
      var l = (List<object>)raw;
      var arr = Array.CreateInstance(elT, l.Count);
      for (int i = 0; i < l.Count; i++) arr.SetValue(ConvertArg(l[i], elT), i);
      return arr;
    }
    if (t.IsGenericType && (t.GetGenericTypeDefinition() == typeof(IList<>) || t.GetGenericTypeDefinition() == typeof(List<>))) {
      var inner = t.GetGenericArguments()[0];
      var listType = typeof(List<>).MakeGenericType(inner);
      var list = (IList)Activator.CreateInstance(listType);
      foreach (var item in (List<object>)raw) list.Add(ConvertArg(item, inner));
      return list;
    }
    return raw;
  }
  static string ToJson(object o, string rType) {
    if (o == null) return (rType == "ListNode" || rType == "TreeNode") ? "[]" : "null";
    if (o is bool) return ((bool)o) ? "true" : "false";
    if (o is int || o is long || o is double || o is float) return Convert.ToString(o, System.Globalization.CultureInfo.InvariantCulture);
    if (o is char || o is string) return "\\"" + EscJson(o.ToString()) + "\\"";
    if (o is ListNode) return ToJson(FromList((ListNode)o), "");
    if (o is TreeNode) return ToJson(FromTree((TreeNode)o), "");
    if (o is IEnumerable) {
      var sb = new StringBuilder("["); bool first = true;
      foreach (var x in (IEnumerable)o) { if (!first) sb.Append(","); first = false; sb.Append(ToJson(x, "")); }
      return sb.Append("]").ToString();
    }
    return "\\"" + EscJson(o.ToString()) + "\\"";
  }
  public static void Main() {
    var json = Encoding.UTF8.GetString(Convert.FromBase64String("${casesB64}"));
    var cases = (List<object>)ParseJson(json);
    var fn = "${escapeJavaStr(fnName)}";
    bool isVoid = ${isVoid ? 'true' : 'false'};
    var rType = "${rType}";
    var methods = typeof(Solution).GetMethods(BindingFlags.Public | BindingFlags.Instance | BindingFlags.DeclaredOnly);
    var target = methods.FirstOrDefault(m => string.Equals(m.Name, fn, StringComparison.OrdinalIgnoreCase)) ?? methods.FirstOrDefault();
    var origOut = Console.Out;
    var sbOut = new StringBuilder("[");
    for (int ci = 0; ci < cases.Count; ci++) {
      if (ci > 0) sbOut.Append(",");
      var c = (Dictionary<string, object>)cases[ci];
      int idx = Convert.ToInt32(c["idx"]);
      var rawArgs = (List<object>)c["args"];
      if (target == null) {
        sbOut.Append("{\\"idx\\":").Append(idx).Append(",\\"ok_exec\\":false,\\"error\\":\\"Method not found\\",\\"actual\\":null,\\"stdout\\":\\"\\",\\"ms\\":0}");
        continue;
      }
      var sw = new StringWriter(); Console.SetOut(sw);
      var timer = Stopwatch.StartNew();
      try {
        var sol = new Solution();
        var ps = target.GetParameters();
        var callArgs = new object[ps.Length];
        for (int i = 0; i < ps.Length; i++) callArgs[i] = ConvertArg(rawArgs[i], ps[i].ParameterType);
        var got = target.Invoke(sol, callArgs);
        if (target.ReturnType == typeof(void) || (got == null && isVoid && callArgs.Length > 0)) got = callArgs[0];
        timer.Stop(); Console.SetOut(origOut);
        sbOut.Append("{\\"idx\\":").Append(idx).Append(",\\"ok_exec\\":true,\\"error\\":\\"\\",\\"actual\\":").Append(ToJson(got, rType))
             .Append(",\\"stdout\\":\\"").Append(EscJson(sw.ToString())).Append("\\",\\"ms\\":").Append(Math.Max(1, (int)timer.ElapsedMilliseconds)).Append("}");
      } catch (Exception ex) {
        timer.Stop(); Console.SetOut(origOut);
        var inner = (ex is TargetInvocationException && ex.InnerException != null) ? ex.InnerException : ex;
        sbOut.Append("{\\"idx\\":").Append(idx).Append(",\\"ok_exec\\":false,\\"error\\":\\"").Append(EscJson(inner.GetType().Name + ": " + inner.Message))
             .Append("\\",\\"actual\\":null,\\"stdout\\":\\"").Append(EscJson(sw.ToString())).Append("\\",\\"ms\\":0}");
      }
    }
    sbOut.Append("]");
    origOut.WriteLine("${MARKER}" + sbOut.ToString());
  }
}
`;
  }

  // ---- C++ TYPED DRIVER ----
  function cppLiteral(val, typeStr) {
    const t = typeStr.replace(/\bconst\b/g, '').replace(/&/g, '').trim();
    if (t === 'ListNode*') return `_toList(${cppLiteral(val || [], 'vector<int>')})`;
    if (t === 'TreeNode*') {
      const arr = Array.isArray(val) ? val : [];
      const items = arr.map(x => (x === null ? 'optional<int>{}' : `optional<int>(${Number(x)})`)).join(',');
      return `_toTree(vector<optional<int>>{${items}})`;
    }
    if (t === 'int' || t === 'long long' || t === 'long' || t === 'double' || t === 'float') return String(val);
    if (t === 'bool') return val ? 'true' : 'false';
    if (t === 'char') return `'${String(val || '').replace(/\\/g, '\\\\').replace(/'/g, "\\'")}'`;
    if (t === 'string' || t === 'std::string') return `string("${escapeJavaStr(String(val ?? ''))}")`;
    const vm = t.match(/^(?:std::)?vector\s*<\s*(.+)\s*>$/);
    if (vm) {
      const inner = vm[1].trim();
      const arr = Array.isArray(val) ? val : [];
      return `vector<${inner}>{${arr.map(x => cppLiteral(x, inner)).join(', ')}}`;
    }
    return null;
  }

  function buildCppDriver(userCode, fnName, ioMeta, isVoid, cases) {
    const cleaned = firstSolutionClassOnly(String(userCode || ''));
    const noCmt = stripCComments(cleaned);
    // Match Solution method signature
    const sigRe = new RegExp(`([\\w:<>,\\s\\*]+?)\\s+(${fnName}|[A-Za-z_][A-Za-z0-9_]*)\\s*\\(([^)]*)\\)\\s*(?:const\\s*)?\\{`, 'g');
    let match = null, fallbackMatch = null;
    let m;
    while ((m = sigRe.exec(noCmt)) !== null) {
      const ret = m[1].trim();
      const name = m[2].trim();
      if (/^(if|for|while|switch|class|struct|return|else)$/.test(name) || !ret || /^(if|for|while|class|struct)$/.test(ret)) continue;
      if (name === fnName) { match = m; break; }
      if (!fallbackMatch) fallbackMatch = m;
    }
    match = match || fallbackMatch;
    if (!match) return null;

    const retType = match[1].replace(/\b(public|private|protected|virtual|inline|static)\b/g, '').trim();
    const realFn = match[2].trim();
    const paramsRaw = match[3].trim();
    const params = [];
    if (paramsRaw) {
      // Split params respecting template <...>
      let depth = 0, cur = '';
      for (const ch of paramsRaw) {
        if (ch === '<') depth++; else if (ch === '>') depth--;
        if (ch === ',' && depth === 0) { params.push(cur.trim()); cur = ''; } else cur += ch;
      }
      if (cur.trim()) params.push(cur.trim());
    }
    const pTypes = params.map(p => p.replace(/\s+[A-Za-z_][A-Za-z0-9_]*\s*$/, '').trim());

    const caseBlocks = [];
    for (const c of cases) {
      if (c.rawArgs.length < pTypes.length) return null;
      const decls = [];
      const argNames = [];
      for (let i = 0; i < pTypes.length; i++) {
        const baseT = pTypes[i].replace(/\bconst\b/g, '').replace(/&/g, '').trim();
        const lit = cppLiteral(c.rawArgs[i], baseT);
        if (lit === null) return null;
        decls.push(`${baseT} _a${i} = ${lit};`);
        argNames.push(`_a${i}`);
      }
      const invoke = (retType === 'void')
        ? `sol.${realFn}(${argNames.join(', ')}); string _js = _toJson(${argNames[0] || '0'});`
        : `auto _res = sol.${realFn}(${argNames.join(', ')}); string _js = _toJson(_res);`;
      caseBlocks.push(`{
        stringstream _cap; auto* _old = cout.rdbuf(_cap.rdbuf());
        auto _t0 = chrono::steady_clock::now();
        try {
          Solution sol;
          ${decls.join('\n          ')}
          ${invoke}
          auto _ms = max<long long>(1LL, (long long)chrono::duration_cast<chrono::milliseconds>(chrono::steady_clock::now() - _t0).count());
          cout.rdbuf(_old);
          _rows.push_back("{\\"idx\\":${c.idx},\\"ok_exec\\":true,\\"error\\":\\"\\",\\"actual\\":" + _js + ",\\"stdout\\":" + _toJson(_cap.str()) + ",\\"ms\\":" + to_string(_ms) + "}");
        } catch (const exception& _e) {
          cout.rdbuf(_old);
          _rows.push_back("{\\"idx\\":${c.idx},\\"ok_exec\\":false,\\"error\\":" + _toJson(string(_e.what())) + ",\\"actual\\":null,\\"stdout\\":" + _toJson(_cap.str()) + ",\\"ms\\":0}");
        }
      }`);
    }

    const hasListNode = /\bstruct\s+ListNode\b|\bclass\s+ListNode\b/.test(noCmt);
    const hasTreeNode = /\bstruct\s+TreeNode\b|\bclass\s+TreeNode\b/.test(noCmt);
    return `#include <bits/stdc++.h>
using namespace std;

${hasListNode ? '' : 'struct ListNode { int val; ListNode* next; ListNode(): val(0), next(nullptr) {} ListNode(int x): val(x), next(nullptr) {} ListNode(int x, ListNode* n): val(x), next(n) {} };'}
${hasTreeNode ? '' : 'struct TreeNode { int val; TreeNode* left; TreeNode* right; TreeNode(): val(0), left(nullptr), right(nullptr) {} TreeNode(int x): val(x), left(nullptr), right(nullptr) {} TreeNode(int x, TreeNode* l, TreeNode* r): val(x), left(l), right(r) {} };'}

${cleaned}

static ListNode* _toList(const vector<int>& a) {
  ListNode d(0); ListNode* c = &d;
  for (int v : a) { c->next = new ListNode(v); c = c->next; }
  return d.next;
}
static TreeNode* _toTree(const vector<optional<int>>& a) {
  if (a.empty() || !a[0].has_value()) return nullptr;
  TreeNode* root = new TreeNode(*a[0]);
  queue<TreeNode*> q; q.push(root); size_t i = 1;
  while (!q.empty() && i < a.size()) {
    TreeNode* n = q.front(); q.pop();
    if (i < a.size() && a[i].has_value()) { n->left = new TreeNode(*a[i]); q.push(n->left); } i++;
    if (i < a.size() && a[i].has_value()) { n->right = new TreeNode(*a[i]); q.push(n->right); } i++;
  }
  return root;
}
static string _esc(const string& s) {
  string r;
  for (char c : s) {
    if (c == '"') r += "\\\\\\""; else if (c == '\\\\') r += "\\\\\\\\";
    else if (c == '\\n') r += "\\\\n"; else if (c == '\\r') r += "\\\\r";
    else if (c == '\\t') r += "\\\\t"; else r += c;
  }
  return r;
}
static string _toJson(int v) { return to_string(v); }
static string _toJson(long long v) { return to_string(v); }
static string _toJson(long v) { return to_string(v); }
static string _toJson(double v) { ostringstream o; o << setprecision(12) << v; return o.str(); }
static string _toJson(bool v) { return v ? "true" : "false"; }
static string _toJson(char v) { return string("\\"") + _esc(string(1, v)) + "\\""; }
static string _toJson(const string& v) { return string("\\"") + _esc(v) + "\\""; }
template<typename T> static string _toJson(const vector<T>& v) {
  string s = "[";
  for (size_t i = 0; i < v.size(); i++) { if (i) s += ","; s += _toJson(v[i]); }
  return s + "]";
}
static string _toJson(ListNode* h) {
  vector<int> a; unordered_set<ListNode*> seen;
  while (h && a.size() < 5000 && !seen.count(h)) { seen.insert(h); a.push_back(h->val); h = h->next; }
  return _toJson(a);
}
static string _toJson(TreeNode* r) {
  if (!r) return "[]";
  vector<optional<int>> out; queue<TreeNode*> q; q.push(r);
  while (!q.empty() && out.size() < 5000) {
    TreeNode* n = q.front(); q.pop();
    if (n) { out.push_back(n->val); q.push(n->left); q.push(n->right); } else out.push_back(nullopt);
  }
  while (!out.empty() && !out.back().has_value()) out.pop_back();
  string s = "[";
  for (size_t i = 0; i < out.size(); i++) { if (i) s += ","; s += out[i].has_value() ? to_string(*out[i]) : "null"; }
  return s + "]";
}

int main() {
  vector<string> _rows;
  ${caseBlocks.join('\n  ')}
  cout << "${MARKER}[";
  for (size_t i = 0; i < _rows.size(); i++) { if (i) cout << ","; cout << _rows[i]; }
  cout << "]" << endl;
  return 0;
}
`;
  }

  // ---- GO TYPED DRIVER ----
  function goLiteral(val, typeStr) {
    const t = typeStr.trim();
    if (t === '*ListNode') return `_toList(${goLiteral(val || [], '[]int')})`;
    if (t === '*TreeNode') {
      const arr = Array.isArray(val) ? val : [];
      return `_toTree([]any{${arr.map(x => (x === null ? 'nil' : String(x))).join(', ')}})`;
    }
    if (t === 'int' || t === 'int64' || t === 'float64') return `${t}(${Number(val)})`;
    if (t === 'bool') return val ? 'true' : 'false';
    if (t === 'byte') return `byte('${String(val || '').replace(/\\/g, '\\\\').replace(/'/g, "\\'")}')`;
    if (t === 'string') return JSON.stringify(String(val ?? ''));
    if (t.startsWith('[]')) {
      const inner = t.slice(2);
      const arr = Array.isArray(val) ? val : [];
      return `${t}{${arr.map(x => goLiteral(x, inner)).join(', ')}}`;
    }
    return null;
  }

  function buildGoDriver(userCode, fnName, ioMeta, isVoid, cases) {
    let cleaned = String(userCode || '').replace(/^\s*package\s+\w+\s*/m, '');
    const sigRe = /func\s+([A-Za-z_][A-Za-z0-9_]*)\s*\(([^)]*)\)\s*([^{\n]*)\{/g;
    let match = null, fb = null, m;
    while ((m = sigRe.exec(cleaned)) !== null) {
      if (m[1] === 'main') continue;
      if (m[1] === fnName) { match = m; break; }
      if (!fb) fb = m;
    }
    match = match || fb;
    if (!match) return null;

    const realFn = match[1].trim();
    const rawParams = match[2].trim();
    const retType = match[3].trim();
    // Parse Go grouped params e.g. "a, b int, s string"
    const pTypes = [];
    if (rawParams) {
      const parts = rawParams.split(',').map(x => x.trim()).filter(Boolean);
      const pending = [];
      for (const pt of parts) {
        const sp = pt.split(/\s+/);
        if (sp.length >= 2) {
          const typ = sp.slice(1).join(' ');
          for (let k = 0; k <= pending.length; k++) pTypes.push(typ);
          pending.length = 0;
        } else {
          pending.push(pt);
        }
      }
    }

    const blocks = [];
    for (const c of cases) {
      if (c.rawArgs.length < pTypes.length) return null;
      const decls = [], names = [];
      for (let i = 0; i < pTypes.length; i++) {
        const lit = goLiteral(c.rawArgs[i], pTypes[i]);
        if (lit === null) return null;
        decls.push(`_a${i} := ${lit}`);
        names.push(`_a${i}`);
      }
      const invoke = (!retType)
        ? `${realFn}(${names.join(', ')}); _got := any(_normOut(${names[0] || 'nil'}))`
        : `_got := any(_normOut(${realFn}(${names.join(', ')})))`;
      blocks.push(`func() {
        _t0 := time.Now()
        defer func() {
          if r := recover(); r != nil {
            _rows = append(_rows, map[string]any{"idx": ${c.idx}, "ok_exec": false, "error": fmt.Sprint(r), "actual": nil, "stdout": "", "ms": 0})
          }
        }()
        ${decls.join('\n        ')}
        ${invoke}
        _ms := time.Since(_t0).Milliseconds(); if _ms < 1 { _ms = 1 }
        _rows = append(_rows, map[string]any{"idx": ${c.idx}, "ok_exec": true, "error": "", "actual": _got, "stdout": "", "ms": _ms})
      }()`);
    }

    // Collect user imports if any, strip them from cleaned body
    const imports = new Set(['"encoding/json"', '"fmt"', '"time"']);
    cleaned = cleaned.replace(/import\s*\(([\s\S]*?)\)/g, (_, inner) => {
      inner.split('\n').map(x => x.trim()).filter(Boolean).forEach(x => imports.add(x));
      return '';
    });
    cleaned = cleaned.replace(/import\s+("[^"]+")/g, (_, imp) => { imports.add(imp); return ''; });
    const hasListNode = /\btype\s+ListNode\b/.test(cleaned);
    const hasTreeNode = /\btype\s+TreeNode\b/.test(cleaned);

    return `package main
import (
  ${Array.from(imports).join('\n  ')}
)
${hasListNode ? '' : 'type ListNode struct { Val int; Next *ListNode }'}
${hasTreeNode ? '' : 'type TreeNode struct { Val int; Left *TreeNode; Right *TreeNode }'}
func _toList(a []int) *ListNode {
  d := &ListNode{}; c := d
  for _, v := range a { c.Next = &ListNode{Val: v}; c = c.Next }
  return d.Next
}
func _toTree(a []any) *TreeNode {
  if len(a) == 0 || a[0] == nil { return nil }
  root := &TreeNode{Val: a[0].(int)}; q := []*TreeNode{root}; i := 1
  for len(q) > 0 && i < len(a) {
    n := q[0]; q = q[1:]
    if i < len(a) && a[i] != nil { n.Left = &TreeNode{Val: a[i].(int)}; q = append(q, n.Left) }; i++
    if i < len(a) && a[i] != nil { n.Right = &TreeNode{Val: a[i].(int)}; q = append(q, n.Right) }; i++
  }
  return root
}
func _normOut(v any) any {
  switch x := v.(type) {
  case *ListNode:
    out := []int{}; seen := map[*ListNode]bool{}
    for x != nil && len(out) < 5000 && !seen[x] { seen[x] = true; out = append(out, x.Val); x = x.Next }
    return out
  case *TreeNode:
    if x == nil { return []any{} }
    out := []any{}; q := []*TreeNode{x}
    for len(q) > 0 && len(out) < 5000 {
      n := q[0]; q = q[1:]
      if n != nil { out = append(out, n.Val); q = append(q, n.Left, n.Right) } else { out = append(out, nil) }
    }
    for len(out) > 0 && out[len(out)-1] == nil { out = out[:len(out)-1] }
    return out
  case []byte:
    out := make([]string, len(x)); for i, b := range x { out[i] = string(b) }; return out
  }
  return v
}
${cleaned}
func main() {
  _ = _toList; _ = _toTree
  _rows := []map[string]any{}
  ${blocks.join('\n  ')}
  b, _ := json.Marshal(_rows)
  fmt.Println("${MARKER}" + string(b))
}
`;
  }

  // ---- RUST TYPED DRIVER ----
  function rustLiteral(val, typeStr) {
    const t = typeStr.replace(/^mut\s+/, '').trim();
    if (t === 'i32' || t === 'i64' || t === 'usize') return `${Math.trunc(Number(val))}_${t}`;
    if (t === 'f64' || t === 'f32') return `${Number(val)}_${t}`;
    if (t === 'bool') return val ? 'true' : 'false';
    if (t === 'char') return `'${String(val || '').replace(/\\/g, '\\\\').replace(/'/g, "\\'")}'`;
    if (t === 'String') return `String::from("${escapeJavaStr(String(val ?? ''))}")`;
    const vm = t.match(/^Vec\s*<\s*(.+)\s*>$/);
    if (vm) {
      const inner = vm[1].trim();
      const arr = Array.isArray(val) ? val : [];
      return `vec![${arr.map(x => rustLiteral(x, inner)).join(', ')}]`;
    }
    return null;
  }

  function buildRustDriver(userCode, fnName, ioMeta, isVoid, cases) {
    const cleaned = String(userCode || '');
    const sigRe = /pub\s+fn\s+([a-zA-Z_][a-zA-Z0-9_]*)\s*\(([^)]*)\)\s*(?:->\s*([^{\n]+))?\{/g;
    const snakeFn = fnName.replace(/([A-Z])/g, '_$1').toLowerCase();
    let match = null, fb = null, m;
    while ((m = sigRe.exec(cleaned)) !== null) {
      if (m[1] === snakeFn || m[1] === fnName) { match = m; break; }
      if (!fb) fb = m;
    }
    match = match || fb;
    if (!match) return null;

    const realFn = match[1].trim();
    const rawParams = match[2].trim();
    const retType = (match[3] || '').trim();
    const params = [];
    if (rawParams) {
      let depth = 0, cur = '';
      for (const ch of rawParams) {
        if (ch === '<') depth++; else if (ch === '>') depth--;
        if (ch === ',' && depth === 0) { params.push(cur.trim()); cur = ''; } else cur += ch;
      }
      if (cur.trim()) params.push(cur.trim());
    }
    const pSpecs = params.map(p => {
      const idx = p.indexOf(':');
      const typ = idx >= 0 ? p.slice(idx + 1).trim() : '';
      const isMutRef = typ.startsWith('&mut ');
      return { base: typ.replace(/^&mut\s+|^&\s*/, '').trim(), isMutRef };
    });

    const blocks = [];
    for (const c of cases) {
      if (c.rawArgs.length < pSpecs.length) return null;
      const decls = [], callArgs = [];
      for (let i = 0; i < pSpecs.length; i++) {
        const lit = rustLiteral(c.rawArgs[i], pSpecs[i].base);
        if (lit === null) return null;
        decls.push(`let mut _a${i} = ${lit};`);
        callArgs.push(pSpecs[i].isMutRef ? `&mut _a${i}` : `_a${i}`);
      }
      const invoke = (!retType || retType === '()')
        ? `Solution::${realFn}(${callArgs.join(', ')}); let _js = _a0.to_json();`
        : `let _res = Solution::${realFn}(${callArgs.join(', ')}); let _js = _res.to_json();`;
      blocks.push(`{
        let _t0 = std::time::Instant::now();
        ${decls.join('\n        ')}
        ${invoke}
        let _ms = std::cmp::max(1, _t0.elapsed().as_millis());
        _rows.push(format!("{{\\"idx\\":${c.idx},\\"ok_exec\\":true,\\"error\\":\\"\\",\\"actual\\":{},\\"stdout\\":\\"\\",\\"ms\\":{}}}", _js, _ms));
      }`);
    }

    const hasStructSol = /\bstruct\s+Solution\b/.test(cleaned);
    return `${hasStructSol ? '' : 'pub struct Solution;'}
${cleaned}

trait ToJson { fn to_json(&self) -> String; }
impl ToJson for i32 { fn to_json(&self) -> String { self.to_string() } }
impl ToJson for i64 { fn to_json(&self) -> String { self.to_string() } }
impl ToJson for usize { fn to_json(&self) -> String { self.to_string() } }
impl ToJson for f64 { fn to_json(&self) -> String { format!("{}", self) } }
impl ToJson for bool { fn to_json(&self) -> String { if *self { "true".into() } else { "false".into() } } }
impl ToJson for char { fn to_json(&self) -> String { format!("\\"{}\\"", self.escape_default()) } }
impl ToJson for String { fn to_json(&self) -> String { format!("\\"{}\\"", self.replace('\\\\', "\\\\\\\\").replace('"', "\\\\\\"").replace('\\n', "\\\\n")) } }
impl<T: ToJson> ToJson for Vec<T> {
  fn to_json(&self) -> String {
    let parts: Vec<String> = self.iter().map(|x| x.to_json()).collect();
    format!("[{}]", parts.join(","))
  }
}

fn main() {
  let mut _rows: Vec<String> = Vec::new();
  ${blocks.join('\n  ')}
  println!("${MARKER}[{}]", _rows.join(","));
}
`;
  }

  // ---- KOTLIN LIGHTWEIGHT TYPED DRIVER (fast compile under Codapi timeout) ----
  function ktLiteral(val, typeStr) {
    const t = typeStr.replace(/\?$/, '').trim();
    if (t === 'Int' || t === 'Long' || t === 'Double') return String(val);
    if (t === 'Boolean') return val ? 'true' : 'false';
    if (t === 'Char') return `'${String(val || '').replace(/\\/g, '\\\\').replace(/'/g, "\\'")}'`;
    if (t === 'String') return `"${escapeJavaStr(String(val ?? ''))}"`;
    if (t === 'IntArray') return `intArrayOf(${(val || []).join(', ')})`;
    if (t === 'CharArray') return `charArrayOf(${(val || []).map(x => ktLiteral(x, 'Char')).join(', ')})`;
    if (t === 'Array<String>') return `arrayOf(${(val || []).map(x => ktLiteral(x, 'String')).join(', ')})`;
    if (t === 'Array<IntArray>') return `arrayOf(${(val || []).map(x => ktLiteral(x, 'IntArray')).join(', ')})`;
    if (t === 'List<Int>') return `listOf(${(val || []).join(', ')})`;
    if (t === 'List<String>') return `listOf(${(val || []).map(x => ktLiteral(x, 'String')).join(', ')})`;
    return null;
  }

  function buildKotlinDriver(userCode, fnName, ioMeta, isVoid, cases) {
    const cleaned = firstSolutionClassOnly(String(userCode || ''))
      .replace(/^\s*package\s+[^\n]+\n?/gm, '')
      .replace(/\bfun\s+main\s*\([^)]*\)\s*\{[\s\S]*$/m, '');
    const noCmt = stripCComments(cleaned);
    const sigRe = /fun\s+([A-Za-z_][A-Za-z0-9_]*)\s*\(([^)]*)\)\s*(?::\s*([^{\n=]+))?[\{=]/g;
    let match = null, fb = null, m;
    while ((m = sigRe.exec(noCmt)) !== null) {
      if (m[1] === 'main') continue;
      if (m[1] === fnName) { match = m; break; }
      if (!fb) fb = m;
    }
    match = match || fb;
    if (!match) return null;
    const realFn = match[1].trim();
    const rawParams = match[2].trim();
    const retType = (match[3] || '').trim();
    const pTypes = [];
    if (rawParams) {
      let d = 0, cur = '';
      for (const ch of rawParams) {
        if (ch === '<') d++; else if (ch === '>') d--;
        if (ch === ',' && d === 0) { pTypes.push(cur.slice(cur.indexOf(':') + 1).trim()); cur = ''; } else cur += ch;
      }
      if (cur.trim()) pTypes.push(cur.slice(cur.indexOf(':') + 1).trim());
    }
    const blocks = [];
    for (const c of cases) {
      if (c.rawArgs.length < pTypes.length) return null;
      const decls = [], names = [];
      for (let i = 0; i < pTypes.length; i++) {
        const lit = ktLiteral(c.rawArgs[i], pTypes[i]);
        if (lit === null) return null;
        decls.push(`val _a${i} = ${lit}`);
        names.push(`_a${i}`);
      }
      const invoke = (!retType || retType === 'Unit')
        ? `sol.${realFn}(${names.join(', ')}); val _got: Any? = ${names[0] || 'null'}`
        : `val _got: Any? = sol.${realFn}(${names.join(', ')})`;
      blocks.push(`run {
        val _t0 = System.nanoTime()
        try {
          val sol = Solution()
          ${decls.join('\n          ')}
          ${invoke}
          val _ms = maxOf(1L, (System.nanoTime() - _t0) / 1000000L)
          _rows.add("{\\"idx\\":${c.idx},\\"ok_exec\\":true,\\"error\\":\\"\\",\\"actual\\":\${_tj(_got)},\\"stdout\\":\\"\\",\\"ms\\":$_ms}")
        } catch (e: Throwable) {
          _rows.add("{\\"idx\\":${c.idx},\\"ok_exec\\":false,\\"error\\":\${_tj(e.toString())},\\"actual\\":null,\\"stdout\\":\\"\\",\\"ms\\":0}")
        }
      }`);
    }
    return `${cleaned}

private fun _tj(o: Any?): String = when (o) {
  null -> "null"
  is Boolean, is Number -> o.toString()
  is Char, is String -> "\\"" + o.toString().replace("\\\\", "\\\\\\\\").replace("\\"", "\\\\\\"") + "\\""
  is IntArray -> "[" + o.joinToString(",") + "]"
  is CharArray -> "[" + o.joinToString(",") { _tj(it) } + "]"
  is Array<*> -> "[" + o.joinToString(",") { _tj(it) } + "]"
  is Collection<*> -> "[" + o.joinToString(",") { _tj(it) } + "]"
  else -> "\\"" + o.toString() + "\\""
}
fun main() {
  val _rows = ArrayList<String>()
  ${blocks.join('\n  ')}
  println("${MARKER}[" + _rows.joinToString(",") + "]")
}
`;
  }

  // ---- C TYPED DRIVER (GCC via Codapi — $0 FREE) ----
  function buildCDriver(userCode, fnName, ioMeta, isVoid, cases) {
    const cleaned = String(userCode || '').replace(/^\s*#include\s+[^\n]+\n?/gm, '');
    const noCmt = stripCComments(cleaned);
    // Match C function signature: retType fnName(params) {
    const sigRe = new RegExp(`([\\w\\s\\*]+?)\\b(${fnName}|[A-Za-z_][A-Za-z0-9_]*)\\s*\\(([^)]*)\\)\\s*\\{`, 'g');
    let match = null, fb = null, m;
    while ((m = sigRe.exec(noCmt)) !== null) {
      const name = m[2].trim();
      if (/^(if|for|while|switch|main|struct|return)$/.test(name)) continue;
      if (name === fnName) { match = m; break; }
      if (!fb) fb = m;
    }
    match = match || fb;
    if (!match) return null;
    const retType = match[1].replace(/\b(static|inline|extern)\b/g, '').trim();
    const realFn = match[2].trim();
    const rawParams = match[3].trim();
    const params = rawParams ? rawParams.split(',').map(x => x.trim()).filter(Boolean) : [];
    const blocks = [];
    for (const c of cases) {
      const decls = [], callArgs = [];
      let argIdx = 0;
      let hasRetSize = false;
      let okCase = true;
      for (let pi = 0; pi < params.length; pi++) {
        const pt = params[pi];
        if (/\breturnSize\b/.test(pt)) {
          decls.push('int _retSz = 0;');
          callArgs.push('&_retSz');
          hasRetSize = true;
        } else if (/Size\b/i.test(pt) && /\bint\b/.test(pt) && argIdx > 0 && Array.isArray(c.rawArgs[argIdx - 1])) {
          callArgs.push(String(c.rawArgs[argIdx - 1].length));
        } else if (argIdx < c.rawArgs.length) {
          const val = c.rawArgs[argIdx++];
          if (/\bint\s*\*/.test(pt) && Array.isArray(val)) {
            const arrVals = val.length ? val.join(',') : '0';
            decls.push(`int _a${pi}[] = {${arrVals}};`);
            callArgs.push(`_a${pi}`);
          } else if (/\bchar\s*\*/.test(pt) && typeof val === 'string') {
            decls.push(`char _a${pi}[] = "${escapeJavaStr(val)}";`);
            callArgs.push(`_a${pi}`);
          } else if (/\bbool\b/.test(pt)) {
            callArgs.push(val ? 'true' : 'false');
          } else if (/\b(?:int|long|double|float)\b/.test(pt) && typeof val === 'number') {
            callArgs.push(String(val));
          } else {
            okCase = false; break;
          }
        } else {
          okCase = false; break;
        }
      }
      if (!okCase) return null;
      let printGot = '';
      if (/\bint\s*\*/.test(retType) && hasRetSize) {
        printGot = `int* _r = ${realFn}(${callArgs.join(', ')}); printf("["); for(int _k=0;_k<_retSz;_k++){ if(_k) printf(","); printf("%d", _r[_k]); } printf("]");`;
      } else if (/\bbool\b/.test(retType)) {
        printGot = `bool _r = ${realFn}(${callArgs.join(', ')}); printf("%s", _r ? "true" : "false");`;
      } else if (/\b(?:long long|long)\b/.test(retType)) {
        printGot = `long long _r = ${realFn}(${callArgs.join(', ')}); printf("%lld", _r);`;
      } else if (/\b(?:double|float)\b/.test(retType)) {
        printGot = `double _r = ${realFn}(${callArgs.join(', ')}); printf("%.10g", _r);`;
      } else if (/\bint\b/.test(retType)) {
        printGot = `int _r = ${realFn}(${callArgs.join(', ')}); printf("%d", _r);`;
      } else if (/\bchar\s*\*/.test(retType)) {
        printGot = `char* _r = ${realFn}(${callArgs.join(', ')}); printf("\\"%s\\"", _r ? _r : "");`;
      } else {
        return null;
      }
      blocks.push(`{
        if (${c.idx} > 1) printf(",");
        ${decls.join('\n        ')}
        printf("{\\"idx\\":${c.idx},\\"ok_exec\\":true,\\"error\\":\\"\\",\\"actual\\":");
        ${printGot}
        printf(",\\"stdout\\":\\"\\",\\"ms\\":1}");
      }`);
    }
    return `#include <stdio.h>
#include <stdlib.h>
#include <stdbool.h>
#include <string.h>
#include <limits.h>
#include <math.h>

${cleaned}

int main(void) {
  printf("${MARKER}[");
  ${blocks.join('\n  ')}
  printf("]\\n");
  return 0;
}
`;
  }

  async function runCompiledJudge(langId, userCode, fnName, ioMeta, isVoid, cases, onStatus, isEn) {
    const sandboxMap = { java: 'java', csharp: 'dotnet', cpp: 'cpp', go: 'go', rust: 'rust', kotlin: 'kotlin', c: 'gcc' };
    const sb = sandboxMap[langId];
    if (!sb) return { ok: false, fallbackStatic: true };

    let driver = null;
    if (langId === 'java') driver = buildJavaDriver(userCode, fnName, ioMeta, isVoid, cases);
    else if (langId === 'csharp') driver = buildCSharpDriver(userCode, fnName, ioMeta, isVoid, cases);
    else if (langId === 'cpp') driver = buildCppDriver(userCode, fnName, ioMeta, isVoid, cases);
    else if (langId === 'go') driver = buildGoDriver(userCode, fnName, ioMeta, isVoid, cases);
    else if (langId === 'rust') driver = buildRustDriver(userCode, fnName, ioMeta, isVoid, cases);
    else if (langId === 'kotlin') driver = buildKotlinDriver(userCode, fnName, ioMeta, isVoid, cases);
    else if (langId === 'c') driver = buildCDriver(userCode, fnName, ioMeta, isVoid, cases);

    if (!driver) return { ok: false, fallbackStatic: true };

    if (onStatus) {
      onStatus(isEn
        ? `⏳ Compiling & running live ${langId.toUpperCase()} tests (Codapi free sandbox)...`
        : `⏳ מקמפל ומריץ טסטים חיים ב-${langId.toUpperCase()} (שרת Codapi חינמי)...`);
    }
    const execRes = await execCodapi(sb, driver);
    const rows = extractJudgeRows(execRes.stdout || '');
    if (rows && Array.isArray(rows)) {
      return { ok: true, rows, engine: `${langId.toUpperCase()} (Codapi חי — $0)` };
    }
    // Real compile/runtime error from compiler!
    if (execRes.stderr || execRes.stdout) {
      const errMsg = (execRes.stderr || execRes.stdout || '').trim().slice(0, 600);
      return {
        ok: true,
        rows: cases.map(c => ({ idx: c.idx, ok_exec: false, error: errMsg, actual: null, stdout: '', ms: 0 })),
        engine: `${langId.toUpperCase()} (Codapi חי — $0)`,
      };
    }
    // Network error / offline -> fallback cleanly to static check
    return { ok: false, fallbackStatic: true, error: execRes.err || 'Offline' };
  }

  // ==================== 2.5 SMART PARSER FOR DESIGN CLASSES & KEY=VAL EXAMPLES ====================
  function splitBalancedTop(str, sep) {
    const out = [];
    let cur = '', depth = 0, inStr = false, q = '';
    for (let i = 0; i < str.length; i++) {
      const ch = str[i];
      if (inStr) {
        cur += ch;
        if (ch === '\\' && i + 1 < str.length) { cur += str[++i]; }
        else if (ch === q) inStr = false;
      } else if (ch === '"' || ch === "'") {
        inStr = true; q = ch; cur += ch;
      } else if (ch === '[' || ch === '{' || ch === '(') {
        depth++; cur += ch;
      } else if (ch === ']' || ch === '}' || ch === ')') {
        depth = Math.max(0, depth - 1); cur += ch;
      } else if (ch === sep && depth === 0) {
        out.push(cur.trim()); cur = '';
      } else {
        cur += ch;
      }
    }
    if (cur.trim()) out.push(cur.trim());
    return out;
  }

  function tryParseJsonLoose(s) {
    const t = String(s || '').trim();
    if (!t) return { ok: false };
    try { return { ok: true, val: JSON.parse(t) }; } catch (_) {}
    // Handle single quotes or Python True/False/None
    try {
      const fixed = t.replace(/\bTrue\b/g, 'true').replace(/\bFalse\b/g, 'false').replace(/\bNone\b/g, 'null');
      return { ok: true, val: JSON.parse(fixed) };
    } catch (_) {}
    return { ok: false };
  }

  function extractExtraRunnableCases(p) {
    const examples = Array.isArray(p.examples) ? p.examples : [];
    const out = [];
    for (let i = 0; i < examples.length; i++) {
      const ex = examples[i] || {};
      const inp = String(ex.input || '').trim();
      const rawOutAll = String(ex.output || '').trim();
      const firstOutLine = rawOutAll.split(/\r?\n/)[0].trim();
      if (!inp || !firstOutLine) continue;

      // Case A: Design / Class-Sequence e.g. ["LRUCache","put",...]\n[[2],[1,1],...] OR separated by ", "
      if (inp.startsWith('["') && firstOutLine.startsWith('[')) {
        let opsStr = '', argsStr = '';
        const nlIdx = inp.indexOf('\n');
        if (nlIdx !== -1) {
          opsStr = inp.slice(0, nlIdx).trim().replace(/,\s*$/, '');
          argsStr = inp.slice(nlIdx + 1).trim();
        } else {
          const parts = splitBalancedTop(inp, ',');
          if (parts.length >= 2) { opsStr = parts[0]; argsStr = parts[1]; }
        }
        const pOps = tryParseJsonLoose(opsStr);
        const pArgs = tryParseJsonLoose(argsStr);
        const pExp = tryParseJsonLoose(firstOutLine);
        if (pOps.ok && pArgs.ok && pExp.ok && Array.isArray(pOps.val) && Array.isArray(pArgs.val) && Array.isArray(pExp.val)) {
          out.push({
            idx: i + 1,
            mode: 'design',
            ops: pOps.val,
            opArgs: pArgs.val,
            rawArgs: pArgs.val,
            rawExp: pExp.val,
            inputDisplay: inp.length > 120 ? inp.slice(0, 120) + '…' : inp,
            expectedDisplay: safeStr(pExp.val),
            runnable: true
          });
          continue;
        }
      }

      // Case B: key = val pairs e.g. "nums = [1,1,2]" or "head = [3,2,0,-4], pos = 1" or "root = [...], low = 7, high = 15"
      if (/^[a-zA-Z_]\w*\s*=/.test(inp)) {
        const kvs = splitBalancedTop(inp.replace(/\r?\n/g, ', '), ',');
        const names = [], vals = [];
        let okAll = true;
        for (const kv of kvs) {
          const m = kv.match(/^([a-zA-Z_]\w*)\s*=\s*([\s\S]+)$/);
          if (!m) { okAll = false; break; }
          const pv = tryParseJsonLoose(m[2]);
          if (!pv.ok) { okAll = false; break; }
          names.push(m[1]);
          vals.push(pv.val);
        }
        if (!okAll || !vals.length) continue;

        // Special B1: Linked List Cycle ("head = [...], pos = 1")
        if (names.length === 2 && names[0] === 'head' && names[1] === 'pos' && Array.isArray(vals[0]) && typeof vals[1] === 'number') {
          const pExp = tryParseJsonLoose(firstOutLine);
          if (pExp.ok) {
            out.push({
              idx: i + 1,
              mode: 'fn',
              rawArgs: [vals[0]],
              cyclePos: vals[1],
              rawExp: pExp.val,
              inputDisplay: inp,
              expectedDisplay: safeStr(pExp.val),
              runnable: true
            });
            continue;
          }
        }

        // Special B2: In-place prefix return e.g. "2, nums = [1,2,]" or "5, nums = [1,1,2,2,3,_]"
        const mInPlace = firstOutLine.match(/^(\d+)\s*,\s*[a-zA-Z_]\w*\s*=\s*(\[[\s\S]*\])$/);
        if (mInPlace) {
          const expK = parseInt(mInPlace[1], 10);
          const cleanedArrStr = mInPlace[2].replace(/,\s*(_\s*,?\s*)*\]$/, ']').replace(/,\s*,+/g, ',').replace(/,\s*\]$/, ']');
          const pPref = tryParseJsonLoose(cleanedArrStr);
          if (pPref.ok && Array.isArray(pPref.val)) {
            const expObj = { k: expK, prefix: pPref.val.slice(0, expK) };
            out.push({
              idx: i + 1,
              mode: 'fn',
              rawArgs: vals,
              inPlacePrefix: expK,
              rawExp: expObj,
              inputDisplay: inp,
              expectedDisplay: `${expK}, prefix=${safeStr(expObj.prefix)}`,
              runnable: true
            });
            continue;
          }
        }

        // Standard B3: direct JSON output on first line
        const pExp = tryParseJsonLoose(firstOutLine);
        if (pExp.ok) {
          out.push({
            idx: i + 1,
            mode: 'fn',
            rawArgs: vals,
            rawExp: pExp.val,
            inputDisplay: vals.map(x => safeStr(x)).join(', '),
            expectedDisplay: safeStr(pExp.val),
            runnable: true
          });
        }
      }
    }
    return out;
  }

  function runJsDesignCases(userCode, langId, cases, isEn) {
    const t0 = performance.now();
    let src = String(userCode || '').split(/\n\s*\/\/\s*another\b[^\n]*\n/i)[0].replace(/^\s*export\s+(?:default\s+)?/gm, '');
    if (langId === 'typescript' && global.TestEngine10Lang && typeof global.TestEngine10Lang.stripTypeScript === 'function') {
      src = global.TestEngine10Lang.stripTypeScript(src);
    }
    const results = cases.map(c => {
      const ct0 = performance.now();
      try {
        const clsName = c.ops[0];
        const runner = new Function(`${src}\nconst __C = (typeof ${clsName} !== 'undefined') ? ${clsName} : null;\nreturn __C;`);
        const Ctor = runner();
        if (typeof Ctor !== 'function') throw new Error(`Class/Function '${clsName}' not found`);
        const obj = new Ctor(...JSON.parse(JSON.stringify(c.opArgs[0] || [])));
        const got = [null];
        for (let k = 1; k < c.ops.length; k++) {
          const m = c.ops[k];
          const a = JSON.parse(JSON.stringify(c.opArgs[k] || []));
          const v = obj[m](...a);
          got.push(v === undefined ? null : v);
        }
        const ok = compareResult(got, c.rawExp, false);
        const ms = Math.max(1, Math.round(performance.now() - ct0));
        return {
          ...c,
          status: ok ? 'PASS' : 'FAIL',
          actualDisplay: safeStr(got),
          trace: ok
            ? (isEn ? `Live design-class execution passed (${ms}ms)!` : `הרצת מחלקה חיה עברה במדויק (${ms}ms)!`)
            : (isEn ? `Expected ${c.expectedDisplay}, got ${safeStr(got)}` : `צפוי ${c.expectedDisplay}, התקבל ${safeStr(got)}`)
        };
      } catch (e) {
        return {
          ...c,
          status: 'FAIL',
          actualDisplay: isEn ? 'Runtime Error' : 'שגיאת ריצה',
          trace: String(e && e.message ? e.message : e)
        };
      }
    });
    const passed = results.filter(r => r.status === 'PASS').length;
    return {
      results,
      passed,
      staticChecked: 0,
      total: results.length,
      elapsedMs: Math.max(1, Math.round(performance.now() - t0)),
      live: true,
      engine: langId === 'typescript' ? 'TypeScript (דפדפן חי — $0)' : 'JavaScript (דפדפן חי — $0)'
    };
  }

  // ==================== 3. UNIFIED ASYNC JUDGE ENTRYPOINT ====================
  function attachToTestEngine() {
    const TE = global.TestEngine10Lang;
    if (!TE || TE.runTestsAsync) return;

    TE.prewarmPython = function prewarmPython() {
      if (!pyInstance && !pyLoading) {
        ensureLcPyodide(null, false).catch(() => {});
      }
    };

    TE.runTestsAsync = async function runTestsAsync(p, userCode, langId, uiLang, customCase, onStatus) {
      const isEn = uiLang === 'en';
      // JS / TS: keep ultra-fast 1ms native browser engine, AND upgrade Design-class problems!
      if (langId === 'javascript' || langId === 'typescript') {
        const res = TE.runTests(p, userCode, langId, uiLang, customCase);
        if (!res.live) {
          const extra = extractExtraRunnableCases(p);
          const designOnly = extra.filter(c => c.mode === 'design');
          if (designOnly.length) return runJsDesignCases(userCode, langId, designOnly, isEn);
        }
        res.engine = langId === 'typescript' ? 'TypeScript (דפדפן חי — $0)' : 'JavaScript (דפדפן חי — $0)';
        return res;
      }

      const t0 = performance.now();
      // Reuse synchronous runTests to extract normalized cases & static fallback if needed
      const baseRes = TE.runTests(p, userCode, langId, uiLang, customCase);
      let runnableCases = (baseRes.results || []).filter(c => c.runnable && Array.isArray(c.rawArgs));
      if (!runnableCases.length) {
        runnableCases = extractExtraRunnableCases(p);
      }
      if (!runnableCases.length) return baseRes;

      const ioMeta = p.io || { p: [], r: '' };
      const isVoid = ioMeta.r === 'void' || /do not return anything|modify .* in-place/i.test(p.desc_en || '');
      const allowAnyOrder = /any order|any valid|בכל סדר/i.test(`${p.desc_en || ''} ${p.desc_he || ''}`);
      const fnName = p.fn || 'solve';
      const hasDesign = runnableCases.some(c => c.mode === 'design');

      let judgeOut = null;
      if (langId === 'python') {
        judgeOut = await runPythonJudge(
          { code: String(userCode || ''), fn: fnName, io: ioMeta, isVoid, cases: runnableCases },
          onStatus,
          isEn,
          false
        );
      } else if (!hasDesign) {
        judgeOut = await runCompiledJudge(langId, userCode, fnName, ioMeta, isVoid, runnableCases, onStatus, isEn);
      }

      if (!judgeOut || !judgeOut.ok || !Array.isArray(judgeOut.rows)) {
        // Offline or unsupported exotic signature -> preserve existing static check gracefully
        return baseRes;
      }

      const rowMap = new Map(judgeOut.rows.map(r => [r.idx, r]));
      const finalResults = runnableCases.map(c => {
        const r = rowMap.get(c.idx);
        if (!r || !r.ok_exec) {
          return {
            ...c,
            status: 'FAIL',
            actualDisplay: isEn ? 'Compile / Runtime Error' : 'שגיאת קומפילציה / ריצה',
            trace: (r && r.error) ? r.error : (isEn ? 'Execution error' : 'שגיאת הרצה'),
          };
        }
        const gotStr = r.actual === undefined ? 'undefined' : (c.inPlacePrefix !== undefined && r.actual && typeof r.actual === 'object' ? `${r.actual.k}, prefix=${safeStr(r.actual.prefix)}` : safeStr(r.actual));
        const stdoutNote = r.stdout && r.stdout.trim() ? ` | stdout: ${r.stdout.trim().slice(0, 120)}` : '';
        if (c.isCustom && !c.hasExpected) {
          return {
            ...c,
            status: 'PASS',
            actualDisplay: gotStr,
            trace: (isEn ? `Custom input executed live (${r.ms}ms)!` : `קלט מותאם הורץ חי (${r.ms}ms)!`) + stdoutNote,
          };
        }
        const ok = compareResult(r.actual, c.rawExp, allowAnyOrder);
        return {
          ...c,
          status: ok ? 'PASS' : 'FAIL',
          actualDisplay: gotStr,
          trace: (ok
            ? (isEn ? `Live execution passed (${r.ms}ms)!` : `הרצה חיה עברה במדויק (${r.ms}ms)!`)
            : (isEn ? `Expected ${c.expectedDisplay}, got ${gotStr}` : `צפוי ${c.expectedDisplay}, התקבל ${gotStr}`)) + stdoutNote,
        };
      });

      const elapsedMs = Math.max(1, Math.round(performance.now() - t0));
      const passed = finalResults.filter(x => x.status === 'PASS').length;
      return {
        results: finalResults,
        passed,
        staticChecked: 0,
        total: finalResults.length,
        elapsedMs,
        live: true,
        engine: judgeOut.engine || langId,
      };
    };
  }

  attachToTestEngine();
})(window);
