/* Airport word searches and crosswords. Needs puzzle-core.js (bundled in front of this file at build). */
(function () {
  'use strict';
  var PZ = window.PZ;
  if (!PZ) return;
  var store = {
    get: function (k, d) { try { var v = localStorage.getItem('acq:' + k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } },
    set: function (k, v) { try { localStorage.setItem('acq:' + k, JSON.stringify(v)); } catch (e) {} }
  };
  function h(tag, cls, text) { var n = document.createElement(tag); if (cls) n.className = cls; if (text !== undefined) n.textContent = text; return n; }
  function btn(label, cls, fn) { var b = h('button', 'btn ' + (cls || 'btn-ghost'), label); b.type = 'button'; b.addEventListener('click', fn); return b; }
  function utcDay() { return new Date().toISOString().slice(0, 10); }
  function fmt(s) { return Math.floor(s / 60) + ':' + ('0' + (s % 60)).slice(-2); }
  function celebrate(host, badge) {
    if (window.ACQ && window.ACQ.confetti) window.ACQ.confetti(host, 80);
    if (window.ACQ && window.ACQ.award) window.ACQ.award(badge);
  }
  function cfgOf(root) {
    var cfg = JSON.parse(root.querySelector('script[type="application/json"]').textContent);
    if (cfg.daily) {
      var day = utcDay(), seed = PZ.daySeed(day), theme = cfg.themes[(seed + (cfg.offset || 0)) % cfg.themes.length];
      cfg.id = cfg.id + ':' + day; cfg.items = theme.items; cfg.seed = seed; cfg.themeTitle = theme.title; cfg.codes = theme.codes;
      cfg.day = day;
    }
    return cfg;
  }
  // Remember which grid each player is on, so a returning player gets a new grid after solving one.
  function seedStore(kind, cfg) {
    var key = 'pz:' + kind + ':' + cfg.id;
    return {
      start: function () { return cfg.daily ? cfg.seed : Math.max(1, +store.get(key, cfg.seed || 1) || 1); },
      save: function (seed) { if (!cfg.daily) store.set(key, seed); }
    };
  }
  function playAnother(box, label, fn) {
    box.innerHTML = '';
    var b = btn(label, 'btn-primary btn-lg', fn);
    box.appendChild(b);
    setTimeout(function () { try { b.focus({ preventScroll: true }); } catch (e) {} }, 50);
  }
  function timer(el) {
    var start = Date.now(), stopped = false, id = setInterval(function () { if (!stopped) el.textContent = '⏱ ' + fmt(secs()); }, 1000);
    function secs() { return Math.floor((Date.now() - start) / 1000); }
    el.textContent = '⏱ 0:00';
    return { secs: secs, stop: function () { stopped = true; clearInterval(id); } };
  }

  // ---------------- Word search ----------------
  function WordSearch(root) {
    var cfg = cfgOf(root);
    var items = cfg.items.map(function (x) { return { answer: x[0], display: x[1], code: x[2] || '', href: x[3] || '' }; });
    var hasCodes = items.some(function (x) { return x.code; });
    var seeds = seedStore('ws', cfg), seed = seeds.start(), hard = !!cfg.hard, showCodes = false;
    var data, found, clock, selStart = null, anchored = false, cellsEl = [];
    root.innerHTML = '';
    if (cfg.daily) root.appendChild(h('p', 'pz-daily', '📅 ' + cfg.day + ' · Today\'s theme: ' + cfg.themeTitle));
    var bar = h('div', 'pz-bar no-print');
    var tm = h('span', 'pz-timer'), cnt = h('span', 'pz-count');
    var modeBtns = h('div', 'pz-seg');
    function seg(group, opts, cur, fn) {
      group.innerHTML = '';
      opts.forEach(function (o) {
        var b = h('button', o[0] === cur ? 'on' : '', o[1]); b.type = 'button';
        b.setAttribute('aria-pressed', o[0] === cur ? 'true' : 'false');
        b.addEventListener('click', function () { fn(o[0]); });
        group.appendChild(b);
      });
    }
    var dirBtns = h('div', 'pz-seg');
    bar.appendChild(tm); bar.appendChild(cnt);
    if (hasCodes) bar.appendChild(modeBtns);
    if (!cfg.daily) bar.appendChild(dirBtns);
    var gridEl = h('div', 'ws-grid'); gridEl.setAttribute('role', 'grid'); gridEl.setAttribute('aria-label', 'Word search grid');
    var listEl = h('ul', 'ws-list');
    var msg = h('p', 'pz-msg'); msg.setAttribute('aria-live', 'polite');
    var nextBox = h('div', 'pz-next no-print');
    var actions = h('div', 'btn-row no-print');
    if (!cfg.daily) actions.appendChild(btn('🔀 New grid', 'btn-primary', function () { seed++; build(); }));
    actions.appendChild(btn('💡 Hint', 'btn-ghost', hint));
    actions.appendChild(btn('🖨️ Print', 'btn-ghost', function () { window.print(); }));
    var wrap = h('div', 'ws-wrap');
    var side = h('div', 'ws-side');
    side.appendChild(h('h2', 'ws-list-h', 'Find these'));
    side.appendChild(listEl);
    wrap.appendChild(gridEl); wrap.appendChild(side);
    root.appendChild(bar); root.appendChild(wrap); root.appendChild(msg); root.appendChild(nextBox); root.appendChild(actions);

    function drawModes() {
      seg(modeBtns, [['words', 'Show words'], ['codes', 'Show codes']], showCodes ? 'codes' : 'words', function (v) { showCodes = v === 'codes'; drawModes(); drawList(); });
      seg(dirBtns, [['easy', 'Easy'], ['hard', 'Hard']], hard ? 'hard' : 'easy', function (v) { if ((v === 'hard') !== hard) { hard = v === 'hard'; build(); } });
    }
    function build() {
      data = PZ.wordSearch(items, { seed: seed, count: cfg.count || 12, size: cfg.size || 12, hard: hard });
      found = {}; seeds.save(seed); nextBox.innerHTML = '';
      gridEl.innerHTML = ''; cellsEl = [];
      gridEl.style.setProperty('--n', data.size);
      for (var k = 0; k < data.grid.length; k++) {
        var c = h('span', 'ws-cell', data.grid[k]);
        c.dataset.k = k; c.setAttribute('role', 'gridcell');
        gridEl.appendChild(c); cellsEl.push(c);
      }
      msg.textContent = '';
      if (clock) clock.stop();
      clock = timer(tm);
      drawModes(); drawList();
    }
    function drawList() {
      listEl.innerHTML = '';
      data.placed.forEach(function (p, n) {
        var it = items[p.i], li = h('li', found[n] ? 'found' : '');
        if (showCodes && it.code) {
          li.appendChild(h('span', 'code-chip', it.code));
          li.appendChild(h('span', 'ws-w', found[n] ? it.display : '?'.repeat(p.len)));
        } else {
          if (it.code) li.appendChild(h('span', 'code-chip', it.code));
          li.appendChild(h('span', 'ws-w', it.display));
        }
        if (found[n]) li.style.setProperty('--hue', hue(n));
        listEl.appendChild(li);
      });
      cnt.textContent = Object.keys(found).length + ' / ' + data.placed.length + ' found';
    }
    function hue(n) { return (n * 47) % 360; }
    function cellAt(e) {
      var t = document.elementFromPoint(e.clientX, e.clientY);
      return t && t.classList && t.classList.contains('ws-cell') && gridEl.contains(t) ? +t.dataset.k : null;
    }
    function line(a, b) {
      var n = data.size, ar = Math.floor(a / n), ac = a % n, br = Math.floor(b / n), bc = b % n;
      var dr = br - ar, dc = bc - ac;
      if (!(dr === 0 || dc === 0 || Math.abs(dr) === Math.abs(dc))) return null;
      var len = Math.max(Math.abs(dr), Math.abs(dc)) + 1, sr = Math.sign(dr), sc = Math.sign(dc), out = [];
      for (var i = 0; i < len; i++) out.push((ar + sr * i) * n + ac + sc * i);
      return out;
    }
    function paintSel(ks) {
      cellsEl.forEach(function (c) { c.classList.remove('sel'); });
      (ks || []).forEach(function (k) { cellsEl[k].classList.add('sel'); });
    }
    function tryWord(ks) {
      if (!ks || ks.length < 2) return false;
      var n = data.size;
      for (var i = 0; i < data.placed.length; i++) {
        if (found[i]) continue;
        var p = data.placed[i];
        if (p.len !== ks.length) continue;
        var s = p.r * n + p.c, e = (p.r + p.dr * (p.len - 1)) * n + p.c + p.dc * (p.len - 1);
        if ((ks[0] === s && ks[ks.length - 1] === e) || (ks[0] === e && ks[ks.length - 1] === s)) {
          found[i] = true;
          ks.forEach(function (k) { var c = cellsEl[k]; c.classList.add('f'); c.style.setProperty('--hue', hue(i)); c.classList.remove('hint'); });
          drawList();
          msg.textContent = '✅ ' + items[p.i].display + (items[p.i].code ? ' (' + items[p.i].code + ')' : '');
          if (Object.keys(found).length === data.placed.length) done();
          return true;
        }
      }
      return false;
    }
    function done() {
      clock.stop();
      var t = clock.secs(), key = 'ws-best:' + (cfg.daily ? 'daily' : cfg.id) + (hard ? ':hard' : '');
      var best = store.get(key, 0), isBest = !best || t < best;
      if (isBest) store.set(key, t);
      msg.textContent = '🎉 All ' + data.placed.length + ' found in ' + fmt(t) + '!' + (isBest ? ' New personal best.' : ' Your best: ' + fmt(best) + '.');
      celebrate(root, 'wordsearch');
      if (cfg.daily) playAnother(nextBox, '🔎 Play a themed word search', function () { location.href = '/puzzles/word-search/'; });
      else {
        seeds.save(seed + 1);
        playAnother(nextBox, '▶️ Play another grid', function () { seed++; build(); root.scrollIntoView({ behavior: 'smooth', block: 'start' }); });
      }
      store.set('ws-done', store.get('ws-done', 0) + 1);
    }
    function hint() {
      for (var i = 0; i < data.placed.length; i++) {
        if (found[i]) continue;
        var p = data.placed[i];
        var c = cellsEl[p.r * data.size + p.c];
        c.classList.add('hint');
        msg.textContent = '💡 One word starts at the flashing letter.';
        return;
      }
    }
    gridEl.addEventListener('pointerdown', function (e) {
      var k = cellAt(e); if (k === null) return;
      e.preventDefault();
      if (anchored && selStart !== null) { var ks = line(selStart, k); tryWord(ks); anchored = false; selStart = null; paintSel(); return; }
      selStart = k; paintSel([k]);
      try { gridEl.setPointerCapture(e.pointerId); } catch (err) {}
    });
    gridEl.addEventListener('pointermove', function (e) {
      if (selStart === null) return;
      var k = cellAt(e); if (k === null) return;
      if (anchored) { paintSel(line(selStart, k) || [selStart]); return; }
      if (e.buttons || e.pointerType === 'touch') paintSel(line(selStart, k) || [selStart]);
    });
    gridEl.addEventListener('pointerup', function (e) {
      if (selStart === null || anchored) return;
      var k = cellAt(e);
      if (k === null || k === selStart) { anchored = true; return; } // tap-tap mode: tap first letter, then last
      tryWord(line(selStart, k)); selStart = null; paintSel();
    });
    build();
  }

  // ---------------- Crossword ----------------
  function Crossword(root) {
    var cfg = cfgOf(root);
    var items = cfg.items.map(function (x) { return { answer: x[0], clue: x[1], display: x[2] || x[0], href: x[3] || '' }; });
    var seeds = seedStore('cw', cfg), seed = seeds.start(), data, cells, inputs, active = null, dir = 'a', clock, solved = false;
    root.innerHTML = '';
    if (cfg.daily) root.appendChild(h('p', 'pz-daily', '📅 ' + cfg.day + ' · Today\'s theme: ' + cfg.themeTitle));
    var bar = h('div', 'pz-bar no-print'), tm = h('span', 'pz-timer'), cnt = h('span', 'pz-count');
    bar.appendChild(tm); bar.appendChild(cnt);
    var cur = h('div', 'cw-current no-print');
    var gridEl = h('div', 'cw-grid');
    var cluesEl = h('div', 'cw-clues');
    var msg = h('p', 'pz-msg'); msg.setAttribute('aria-live', 'polite');
    var nextBox = h('div', 'pz-next no-print');
    var actions = h('div', 'btn-row no-print');
    actions.appendChild(btn('✔️ Check', 'btn-primary', check));
    actions.appendChild(btn('💡 Reveal letter', 'btn-ghost', function () { reveal(false); }));
    actions.appendChild(btn('👀 Reveal word', 'btn-ghost', function () { reveal(true); }));
    if (!cfg.daily) actions.appendChild(btn('🔀 New crossword', 'btn-ghost', function () { seed++; build(); }));
    actions.appendChild(btn('🖨️ Print', 'btn-ghost', function () { window.print(); }));
    var wrap = h('div', 'cw-wrap'), left = h('div', 'cw-left');
    left.appendChild(cur); left.appendChild(gridEl);
    wrap.appendChild(left); wrap.appendChild(cluesEl);
    root.appendChild(bar); root.appendChild(wrap); root.appendChild(msg); root.appendChild(nextBox); root.appendChild(actions);

    function entryCells(e) { var out = []; for (var n = 0; n < e.len; n++) out.push((e.r + (e.dir === 'd' ? n : 0)) * data.w + e.c + (e.dir === 'a' ? n : 0)); return out; }
    function entriesAt(k) { return data.entries.filter(function (e) { return entryCells(e).indexOf(k) >= 0; }); }
    function build() {
      data = PZ.crossword(items, { seed: seed, count: cfg.count || 12, maxSize: cfg.maxSize || 13 });
      solved = false; active = null; msg.textContent = ''; seeds.save(seed); nextBox.innerHTML = '';
      gridEl.innerHTML = ''; cells = []; inputs = {};
      gridEl.style.setProperty('--w', data.w);
      var nums = {};
      data.entries.forEach(function (e) { nums[e.r * data.w + e.c] = e.num; });
      for (var k = 0; k < data.grid.length; k++) {
        var c = h('div', data.grid[k] === '#' ? 'cw-cell blk' : 'cw-cell');
        if (data.grid[k] !== '#') {
          if (nums[k]) c.appendChild(h('span', 'cw-num', String(nums[k])));
          var inp = document.createElement('input');
          inp.maxLength = 1; inp.autocomplete = 'off'; inp.setAttribute('autocapitalize', 'characters'); inp.spellcheck = false;
          inp.setAttribute('aria-label', 'Cell ' + (Math.floor(k / data.w) + 1) + ',' + (k % data.w + 1));
          inp.dataset.k = k;
          bindInput(inp, k);
          c.appendChild(inp); inputs[k] = inp;
        }
        gridEl.appendChild(c); cells.push(c);
      }
      cluesEl.innerHTML = '';
      [['a', 'Across'], ['d', 'Down']].forEach(function (d) {
        var box = h('div', 'cw-clue-box'); box.appendChild(h('h2', '', d[1]));
        var ol = h('ol', 'cw-clue-list');
        data.entries.filter(function (e) { return e.dir === d[0]; }).forEach(function (e) {
          var it = items[e.i], li = h('li');
          li.appendChild(h('b', '', e.num + ' '));
          li.appendChild(document.createTextNode(it.clue + ' (' + PZ.enumeration(it.display) + ')'));
          li.addEventListener('click', function () { dir = e.dir; focusCell(entryCells(e)[firstEmpty(e)]); });
          e.li = li; ol.appendChild(li);
        });
        box.appendChild(ol); cluesEl.appendChild(box);
      });
      if (clock) clock.stop();
      clock = timer(tm);
      progress();
    }
    function firstEmpty(e) { var ks = entryCells(e); for (var n = 0; n < ks.length; n++) if (!inputs[ks[n]].value) return n; return 0; }
    function currentEntry(k) {
      var es = entriesAt(k);
      return es.filter(function (e) { return e.dir === dir; })[0] || es[0];
    }
    function highlight() {
      cells.forEach(function (c) { c.classList.remove('in', 'here'); });
      data.entries.forEach(function (e) { e.li.classList.remove('on'); });
      if (active === null) return;
      var e = currentEntry(active); if (!e) return;
      dir = e.dir;
      entryCells(e).forEach(function (k) { cells[k].classList.add('in'); });
      cells[active].classList.add('here');
      e.li.classList.add('on');
      cur.textContent = e.num + (e.dir === 'a' ? ' Across: ' : ' Down: ') + items[e.i].clue + ' (' + PZ.enumeration(items[e.i].display) + ')';
    }
    function focusCell(k) { if (inputs[k]) { inputs[k].focus(); inputs[k].select(); } }
    function step(k, delta) {
      var e = currentEntry(k); if (!e) return;
      var ks = entryCells(e), n = ks.indexOf(k) + delta;
      if (n >= 0 && n < ks.length) focusCell(ks[n]);
    }
    function move(k, dr, dc) {
      var r = Math.floor(k / data.w) + dr, c = k % data.w + dc;
      while (r >= 0 && r < data.h && c >= 0 && c < data.w) { var t = r * data.w + c; if (inputs[t]) { dir = dr ? 'd' : 'a'; focusCell(t); return; } r += dr; c += dc; }
    }
    function bindInput(inp, k) {
      inp.addEventListener('focus', function () { active = k; highlight(); });
      inp.addEventListener('mousedown', function () {
        if (document.activeElement === inp && entriesAt(k).length > 1) { dir = dir === 'a' ? 'd' : 'a'; setTimeout(highlight, 0); }
      });
      inp.addEventListener('input', function () {
        var v = PZ.clean(inp.value).slice(-1);
        inp.value = v; cells[k].classList.remove('bad');
        if (v) step(k, 1);
        progress();
      });
      inp.addEventListener('keydown', function (ev) {
        if (ev.key === 'Backspace' && !inp.value) { ev.preventDefault(); step(k, -1); var a = document.activeElement; if (a && a !== inp && a.dataset.k) { a.value = ''; progress(); } }
        else if (ev.key === 'ArrowRight') { ev.preventDefault(); move(k, 0, 1); }
        else if (ev.key === 'ArrowLeft') { ev.preventDefault(); move(k, 0, -1); }
        else if (ev.key === 'ArrowDown') { ev.preventDefault(); move(k, 1, 0); }
        else if (ev.key === 'ArrowUp') { ev.preventDefault(); move(k, -1, 0); }
        else if (ev.key === 'Enter' || ev.key === 'Tab') {
          ev.preventDefault();
          var e = currentEntry(k), i = data.entries.indexOf(e), nx = data.entries[(i + (ev.shiftKey ? data.entries.length - 1 : 1)) % data.entries.length];
          dir = nx.dir; focusCell(entryCells(nx)[firstEmpty(nx)]);
        } else if (ev.key === ' ') { ev.preventDefault(); if (entriesAt(k).length > 1) { dir = dir === 'a' ? 'd' : 'a'; highlight(); } }
      });
    }
    function progress() {
      var keys = Object.keys(inputs), filled = keys.filter(function (k) { return inputs[k].value; }).length;
      cnt.textContent = filled + ' / ' + keys.length + ' letters';
      if (!solved && filled === keys.length && keys.every(function (k) { return inputs[k].value === data.grid[k]; })) win();
      else if (filled === keys.length && !solved) msg.textContent = 'Grid full, but something is not right yet. Press Check to see which letters are wrong.';
    }
    function check() {
      var wrong = 0;
      Object.keys(inputs).forEach(function (k) { var v = inputs[k].value; if (v && v !== data.grid[k]) { cells[k].classList.add('bad'); wrong++; } });
      msg.textContent = wrong ? '❌ ' + wrong + ' letter' + (wrong > 1 ? 's are' : ' is') + ' wrong (in red).' : '👍 Everything so far is right.';
    }
    function reveal(word) {
      var k = active !== null ? active : +Object.keys(inputs)[0];
      var ks = word ? entryCells(currentEntry(k) || data.entries[0]) : [k];
      ks.forEach(function (x) { inputs[x].value = data.grid[x]; cells[x].classList.add('rev'); cells[x].classList.remove('bad'); });
      progress();
    }
    function win() {
      solved = true; clock.stop();
      var used = cells.some(function (c) { return c.classList.contains('rev'); });
      msg.textContent = '🎉 Solved in ' + fmt(clock.secs()) + '!' + (used ? ' (with some reveals)' : '');
      if (!used) celebrate(root, 'crossword'); else if (window.ACQ && window.ACQ.confetti) window.ACQ.confetti(root, 40);
      if (cfg.daily) playAnother(nextBox, '✏️ Play a themed crossword', function () { location.href = '/puzzles/crossword/'; });
      else {
        seeds.save(seed + 1);
        playAnother(nextBox, '▶️ Play another crossword', function () { seed++; build(); root.scrollIntoView({ behavior: 'smooth', block: 'start' }); });
      }
    }
    build();
  }

  document.querySelectorAll('[data-wordsearch]').forEach(function (r) { WordSearch(r); });
  document.querySelectorAll('[data-crossword]').forEach(function (r) { Crossword(r); });
})();
