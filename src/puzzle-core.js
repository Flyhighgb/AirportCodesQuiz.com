/* Puzzle generators for word searches and crosswords.
   Shared by the browser (src/puzzles.js) and the build (scripts/build.mjs), so a page's
   printed grid and the playable grid are the same for the same seed. No dependencies. */
var PZ = (function () {
  'use strict';

  function rng(seed) {
    return function () {
      seed |= 0; seed = seed + 0x6D2B79F5 | 0;
      var t = Math.imul(seed ^ seed >>> 15, 1 | seed);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }
  function shuffle(list, r) {
    var a = list.slice();
    for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(r() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; }
    return a;
  }
  function clean(s) { return String(s).toUpperCase().replace(/[^A-Z]/g, ''); }

  // ---------- word search ----------
  // items: [{ answer, ... }]. Returns { size, grid (string, row by row), placed: [{ i, r, c, dr, dc, len }] }
  // where i is the index into items. hard = all 8 directions (words can run backwards).
  var EASY_DIRS = [[0, 1], [1, 0], [1, 1]];
  var ALL_DIRS = [[0, 1], [1, 0], [1, 1], [-1, 1], [0, -1], [-1, 0], [-1, -1], [1, -1]];
  function wordSearch(items, opts) {
    opts = opts || {};
    var r = rng(opts.seed || 1);
    var count = opts.count || 12;
    var dirs = opts.hard ? ALL_DIRS : EASY_DIRS;
    var chosen = shuffle(items.map(function (it, i) { return i; }), r).slice(0, count);
    var longest = chosen.reduce(function (m, i) { return Math.max(m, clean(items[i].answer).length); }, 0);
    var size = Math.max(opts.size || 12, longest + 1);
    var grid = []; for (var k = 0; k < size * size; k++) grid.push('');
    var placed = [];
    chosen.sort(function (a, b) { return clean(items[b].answer).length - clean(items[a].answer).length; });
    chosen.forEach(function (i) {
      var w = clean(items[i].answer);
      for (var attempt = 0; attempt < 400; attempt++) {
        var d = dirs[Math.floor(r() * dirs.length)];
        var row = Math.floor(r() * size), col = Math.floor(r() * size);
        var er = row + d[0] * (w.length - 1), ec = col + d[1] * (w.length - 1);
        if (er < 0 || er >= size || ec < 0 || ec >= size) continue;
        var ok = true;
        for (var n = 0; n < w.length && ok; n++) {
          var g = grid[(row + d[0] * n) * size + col + d[1] * n];
          if (g && g !== w[n]) ok = false;
        }
        if (!ok) continue;
        for (n = 0; n < w.length; n++) grid[(row + d[0] * n) * size + col + d[1] * n] = w[n];
        placed.push({ i: i, r: row, c: col, dr: d[0], dc: d[1], len: w.length });
        break;
      }
    });
    // Fill the gaps with letters from the hidden words, so the filler looks like the answers.
    var letters = placed.map(function (p) { return clean(items[p.i].answer); }).join('') || 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
    for (k = 0; k < grid.length; k++) if (!grid[k]) grid[k] = r() < 0.7 ? letters[Math.floor(r() * letters.length)] : String.fromCharCode(65 + Math.floor(r() * 26));
    placed.sort(function (a, b) { return clean(items[a.i].answer) < clean(items[b.i].answer) ? -1 : 1; });
    return { size: size, grid: grid.join(''), placed: placed };
  }

  // ---------- crossword ----------
  // items: [{ answer, clue }]. Returns { w, h, grid (string, '#' = block), entries: [{ i, num, dir:'a'|'d', r, c, len }] }
  function placeAll(order, items, r, maxSize) {
    var cells = {}; // "r,c" -> letter
    var words = [];
    var minR = 0, maxR = 0, minC = 0, maxC = 0;
    function get(row, col) { return cells[row + ',' + col]; }
    function fits(w, row, col, dr, dc) {
      var crosses = 0;
      if (get(row - dr, col - dc) || get(row + dr * w.length, col + dc * w.length)) return -1;
      for (var n = 0; n < w.length; n++) {
        var rr = row + dr * n, cc = col + dc * n, g = get(rr, cc);
        if (g) { if (g !== w[n]) return -1; crosses++; continue; }
        // A new letter must not touch other letters side-on.
        if (get(rr + dc, cc + dr) || get(rr - dc, cc - dr)) return -1;
      }
      var nMinR = Math.min(minR, row), nMaxR = Math.max(maxR, row + dr * (w.length - 1));
      var nMinC = Math.min(minC, col), nMaxC = Math.max(maxC, col + dc * (w.length - 1));
      if (nMaxR - nMinR + 1 > maxSize || nMaxC - nMinC + 1 > maxSize) return -1;
      if (crosses === w.length) return -1;
      return crosses;
    }
    function put(i, w, row, col, dr, dc) {
      for (var n = 0; n < w.length; n++) cells[(row + dr * n) + ',' + (col + dc * n)] = w[n];
      words.push({ i: i, r: row, c: col, dir: dr ? 'd' : 'a', len: w.length });
      minR = Math.min(minR, row); maxR = Math.max(maxR, row + dr * (w.length - 1));
      minC = Math.min(minC, col); maxC = Math.max(maxC, col + dc * (w.length - 1));
    }
    var pending = order.slice();
    var first = pending.shift();
    put(first, clean(items[first].answer), 0, 0, 0, 1);
    for (var pass = 0; pass < 2; pass++) {
      var left = [];
      pending.forEach(function (i) {
        var w = clean(items[i].answer), best = null;
        for (var k = 0; k < words.length; k++) {
          var o = words[k], ow = clean(items[o.i].answer);
          for (var a = 0; a < ow.length; a++) for (var b = 0; b < w.length; b++) {
            if (ow[a] !== w[b]) continue;
            var dr = o.dir === 'a' ? 1 : 0, dc = 1 - dr;
            var row = o.dir === 'a' ? o.r - b : o.r + a, col = o.dir === 'a' ? o.c + a : o.c - b;
            var s = fits(w, row, col, dr, dc);
            if (s < 1) continue;
            var score = s * 10 + r();
            if (!best || score > best.score) best = { score: score, row: row, col: col, dr: dr, dc: dc };
          }
        }
        if (best) put(i, w, best.row, best.col, best.dr, best.dc); else left.push(i);
      });
      pending = left;
    }
    return { words: words, cells: cells, minR: minR, maxR: maxR, minC: minC, maxC: maxC };
  }
  function crossword(items, opts) {
    opts = opts || {};
    var r = rng(opts.seed || 1);
    var count = opts.count || 12, maxSize = opts.maxSize || 13;
    var best = null;
    for (var t = 0; t < 30; t++) {
      var pick = shuffle(items.map(function (it, i) { return i; }), r).slice(0, count + 4);
      // Long words first gives the grid a good spine; a little noise varies the shape.
      pick.sort(function (a, b) { return clean(items[b].answer).length + r() * 3 - clean(items[a].answer).length - r() * 3; });
      var res = placeAll(pick, items, r, maxSize);
      res.words = res.words.slice(0, count);
      var area = (res.maxR - res.minR + 1) * (res.maxC - res.minC + 1);
      var score = res.words.length * 1000 - area;
      if (!best || score > best.score) { best = res; best.score = score; }
    }
    // Rebuild from the kept words only (some may have been trimmed by the count).
    var cells = {}, minR = Infinity, minC = Infinity, maxR = -Infinity, maxC = -Infinity;
    best.words.forEach(function (o) {
      var w = clean(items[o.i].answer), dr = o.dir === 'd' ? 1 : 0, dc = 1 - dr;
      for (var n = 0; n < w.length; n++) cells[(o.r + dr * n) + ',' + (o.c + dc * n)] = w[n];
      minR = Math.min(minR, o.r); minC = Math.min(minC, o.c);
      maxR = Math.max(maxR, o.r + dr * (w.length - 1)); maxC = Math.max(maxC, o.c + dc * (w.length - 1));
    });
    var h = maxR - minR + 1, w = maxC - minC + 1, grid = '';
    for (var row = 0; row < h; row++) for (var col = 0; col < w; col++) grid += cells[(row + minR) + ',' + (col + minC)] || '#';
    var entries = best.words.map(function (o) { return { i: o.i, dir: o.dir, r: o.r - minR, c: o.c - minC, len: o.len }; });
    // Number the grid the standard way: left to right, top to bottom.
    entries.sort(function (a, b) { return a.r - b.r || a.c - b.c; });
    var num = 0, nums = {};
    entries.forEach(function (e) { var k = e.r + ',' + e.c; if (!nums[k]) nums[k] = ++num; e.num = nums[k]; });
    entries.sort(function (a, b) { return a.dir === b.dir ? a.num - b.num : (a.dir === 'a' ? -1 : 1); });
    return { w: w, h: h, grid: grid, entries: entries };
  }

  // "Las Vegas" -> "3,5"
  function enumeration(display) {
    return String(display).split(/[\s-]+/).map(function (p) { return clean(p).length; }).filter(Boolean).join(',');
  }
  function daySeed(dateStr) { return parseInt(String(dateStr).replace(/-/g, ''), 10); }

  return { rng: rng, shuffle: shuffle, clean: clean, wordSearch: wordSearch, crossword: crossword, enumeration: enumeration, daySeed: daySeed };
})();
if (typeof window !== 'undefined') window.PZ = PZ;
