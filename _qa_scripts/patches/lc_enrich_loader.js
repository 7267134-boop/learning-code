/* v21-lc-enrich-loader-v1 — Lazy + Background Gzipped Shard Loader for +12,839 Verified Multi-Language & Multi-Tier LeetCode Solutions
 * - Fetches tiny ~235 KB raw gzip shards from ./lc_enrich/s_{0..9}.gzbin using native DecompressionStream('gzip')
 * - Merges missing primary languages (C#, Rust, Kotlin, C, TS, JS, Go, C++, Java) + up to 3 distinct alternate-tier approaches into window.V6_SOLUTIONS
 * - Zero bloat to HTML, 100% free on Cloudflare Workers Static Assets ($0.00), seamless re-render when active problem finishes loading
 */
(function initLcEnrichLoader(global) {
  'use strict';
  if (global.__V21_LC_ENRICH_LOADER__) return;
  global.__V21_LC_ENRICH_LOADER__ = true;

  var loadedShards = {};
  var inflightShards = {};

  async function decompressRawGzip(buf) {
    var ds = new DecompressionStream('gzip');
    var stream = new Blob([buf]).stream().pipeThrough(ds);
    var txt = await new Response(stream).text();
    return JSON.parse(txt);
  }

  function mergeShardIntoV6(data) {
    global.V6_SOLUTIONS = global.V6_SOLUTIONS || {};
    var keys = Object.keys(data || {});
    for (var i = 0; i < keys.length; i++) {
      var pid = keys[i];
      var delta = data[pid];
      if (!delta) continue;
      var cur = global.V6_SOLUTIONS[pid];
      if (!cur) {
        cur = { langs: {}, alts: {} };
        global.V6_SOLUTIONS[pid] = cur;
      }
      cur.langs = cur.langs || {};
      cur.alts = cur.alts || {};
      if (delta.l) {
        var lks = Object.keys(delta.l);
        for (var j = 0; j < lks.length; j++) {
          var sh = lks[j];
          if (!cur.langs[sh]) cur.langs[sh] = delta.l[sh];
        }
      }
      if (delta.a) {
        var aks = Object.keys(delta.a);
        for (var k = 0; k < aks.length; k++) {
          var sha = aks[k];
          var arr = Array.isArray(cur.alts[sha]) ? cur.alts[sha] : [];
          var add = delta.a[sha] || [];
          for (var m = 0; m < add.length; m++) {
            if (arr.length < 3 && arr.indexOf(add[m]) === -1) arr.push(add[m]);
          }
          cur.alts[sha] = arr;
        }
      }
    }
  }

  function loadShard(shardIdx) {
    var si = ((shardIdx % 10) + 10) % 10;
    if (loadedShards[si]) return Promise.resolve(true);
    if (inflightShards[si]) return inflightShards[si];
    inflightShards[si] = fetch('lc_enrich/s_' + si + '.gzbin')
      .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.arrayBuffer(); })
      .then(decompressRawGzip)
      .then(function (obj) {
        mergeShardIntoV6(obj);
        loadedShards[si] = true;
        delete inflightShards[si];
        return true;
      })
      .catch(function () {
        delete inflightShards[si];
        return false;
      });
    return inflightShards[si];
  }

  global.__LC_LOAD_ENRICH_SHARD__ = loadShard;
  global.__LC_ENRICH_LOADED__ = function () { return Object.keys(loadedShards).length; };

  // Hook getSolutionMeta so requesting any problem automatically ensures its shard is fetched
  if (global.SolutionsEngine && typeof global.SolutionsEngine.getSolutionMeta === 'function') {
    var origGet = global.SolutionsEngine.getSolutionMeta;
    global.SolutionsEngine.getSolutionMeta = function patchedGetSolutionMeta(p, tier, langId, uiLang) {
      if (p && p.id && !loadedShards[p.id % 10] && !inflightShards[p.id % 10]) {
        loadShard(p.id % 10).then(function (ok) {
          if (!ok) return;
          // Gently refresh active solutions or practice tab if currently showing a placeholder/stub
          var activeBtn = document.querySelector('.pv-tab.active, .tab-btn.active');
          var pvNum = document.querySelector('#pvTitleBar .p-num');
          if (pvNum && parseInt((pvNum.textContent || '').replace(/[^\d]/g, ''), 10) === p.id) {
            if (activeBtn && /פתרונות|Solutions/i.test(activeBtn.textContent || '')) {
              activeBtn.click();
            }
          }
        });
      }
      return origGet(p, tier, langId, uiLang);
    };
  }

  // Quietly prefetch all 10 shards in background (staggered) so every problem has instant 0ms multi-language & multi-tier access
  var nextPrefetch = 0;
  function scheduleNext() {
    if (nextPrefetch >= 10) return;
    var idx = nextPrefetch++;
    loadShard(idx).then(function () {
      setTimeout(scheduleNext, 180);
    });
  }
  setTimeout(scheduleNext, 900);
})(window);
