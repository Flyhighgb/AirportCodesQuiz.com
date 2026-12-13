/* Learn mode: spaced repetition (Leitner boxes) for airport codes, stored on this device. */
(function () {
  'use strict';
  var root = document.querySelector('[data-learn]');
  if (!root) return;
  var cfg = JSON.parse(root.querySelector('script[type="application/json"]').textContent);
  var deck = atob(cfg.d).match(/.{3}/g);
  var DAY = 864e5;
  var GAPS = [0, 0, 1, 3, 7, 16, 35]; // days until next review for boxes 1..6
  var MASTER = 5, SESSION = 10, NEW_MAX = 5;
  var store = {
    get: function (k, d) { try { var v = localStorage.getItem('acq:' + k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } },
    set: function (k, v) { try { localStorage.setItem('acq:' + k, JSON.stringify(v)); } catch (e) {} }
  };
  var DB = null;
  function h(tag, cls, text) { var n = document.createElement(tag); if (cls) n.className = cls; if (text !== undefined) n.textContent = text; return n; }
  function shuffle(a) { for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  function info(c) { var r = DB[c]; return r && { code: c, name: r[2], city: r[3], country: r[4], cont: r[5] }; }

  function stats() {
    var srs = store.get('srs', {}), now = Date.now(), s = { learning: 0, mastered: 0, due: 0 };
    for (var c in srs) { if (srs[c][0] >= MASTER) s.mastered++; else s.learning++; if (srs[c][1] <= now) s.due++; }
    return s;
  }
  function buildSession() {
    var srs = store.get('srs', {}), now = Date.now();
    var due = Object.keys(srs).filter(function (c) { return DB[c] && srs[c][1] <= now; })
      .sort(function (a, b) { return srs[a][0] - srs[b][0] || srs[a][1] - srs[b][1]; });
    var cards = due.slice(0, SESSION);
    var fresh = deck.filter(function (c) { return !srs[c] && DB[c]; });
    cards = cards.concat(fresh.slice(0, SESSION - cards.length));
    return shuffle(cards).map(function (c) { return { code: c, isNew: !srs[c] }; });
  }

  var bar = h('div', 'learn-stats');
  var stage = h('div', 'learn-stage');
  root.appendChild(bar); root.appendChild(stage);

  function renderStats() {
    var s = stats();
    bar.innerHTML = '';
    [['Due now', s.due], ['Learning', s.learning], ['Mastered', s.mastered]].forEach(function (x) {
      var d = h('div', 'learn-stat'); d.appendChild(h('strong', '', String(x[1]))); d.appendChild(h('span', '', x[0])); bar.appendChild(d);
    });
  }

  function intro() {
    renderStats();
    stage.innerHTML = '';
    var s = stats(), box = h('div', 'quiz-card learn-intro');
    box.appendChild(h('h2', '', s.due ? 'You have ' + s.due + ' code' + (s.due === 1 ? '' : 's') + ' to review' : (s.learning + s.mastered ? 'Nothing due right now' : 'Start learning airport codes')));
    box.appendChild(h('p', '', s.due
      ? 'Codes you missed come back first. Get one right and it comes back later; miss it and it comes back sooner.'
      : 'Each round mixes codes you are learning with a few new ones from the world\'s best-known airports. Codes you miss in any quiz on this site are added here automatically.'));
    var btn = h('button', 'btn btn-primary btn-lg', s.due ? 'Review now ✈' : 'Learn 10 codes ✈');
    btn.type = 'button';
    btn.onclick = function () { run(buildSession()); };
    box.appendChild(btn);
    stage.appendChild(box);
  }

  function run(cards) {
    var i = 0, right = 0, promoted = 0, srs;
    function show() {
      if (i >= cards.length) return done();
      var card = cards[i], T = info(card.code);
      stage.innerHTML = '';
      var box = h('div', 'quiz-card');
      var prog = h('p', 'quiz-meta', 'Card ' + (i + 1) + ' of ' + cards.length + (card.isNew ? ' · new' : ' · review'));
      box.appendChild(prog);
      box.appendChild(h('p', 'prompt', 'Which airport has this code?'));
      var tiles = h('div', 'tiles tiles-lg');
      card.code.split('').forEach(function (ch) { tiles.appendChild(h('span', 'tile', ch)); });
      box.appendChild(tiles);
      var pool = deck.filter(function (c) { return c !== card.code && DB[c] && DB[c][3] !== T.city; });
      var near = shuffle(pool.filter(function (c) { return DB[c][5] === T.cont; })).slice(0, 2);
      var opts = near.concat(shuffle(pool.filter(function (c) { return near.indexOf(c) < 0; })).slice(0, 3 - near.length));
      opts = shuffle(opts.concat([card.code]));
      var grid = h('div', 'options'), answered = false;
      opts.forEach(function (c, idx) {
        var o = info(c), b = h('button', 'option');
        b.type = 'button';
        b.appendChild(h('kbd', '', String(idx + 1)));
        var sp = h('span', ''); sp.appendChild(h('strong', '', o.city)); sp.appendChild(h('small', '', ' ' + o.name)); b.appendChild(sp);
        b.onclick = function () { pickAns(c, b); };
        grid.appendChild(b);
      });
      box.appendChild(grid);
      var fb = h('div', 'feedback');
      box.appendChild(fb);
      stage.appendChild(box);
      function pickAns(c, btn) {
        if (answered) return; answered = true;
        var ok = c === card.code;
        srs = store.get('srs', {});
        var cur = srs[card.code] || [0, 0];
        var nb = ok ? Math.min(Math.max(cur[0] + 1, 2), GAPS.length - 1) : 1;
        srs[card.code] = [nb, Date.now() + GAPS[nb] * DAY - (GAPS[nb] ? 36e5 : 0)];
        store.set('srs', srs);
        if (ok) { right++; if (nb > cur[0]) promoted++; }
        if (nb >= MASTER && cur[0] < MASTER && window.ACQ && window.ACQ.award) {
          var m = 0; for (var k in srs) if (srs[k][0] >= MASTER) m++;
          if (m >= 25) window.ACQ.award('scholar');
        }
        Array.prototype.forEach.call(grid.children, function (b) { b.disabled = true; });
        btn.classList.add(ok ? 'correct' : 'wrong');
        if (!ok) Array.prototype.forEach.call(grid.children, function (b, k) { if (opts[k] === card.code) b.classList.add('correct'); });
        fb.innerHTML = '';
        fb.className = 'feedback ' + (ok ? 'ok' : 'bad');
        var line = h('p', '');
        line.appendChild(h('strong', '', ok ? '✓ Correct. ' : '✗ Not quite. '));
        var a = h('a', '', card.code + ' is ' + T.name); a.href = '/airports/' + card.code.toLowerCase() + '/'; a.target = '_blank';
        line.appendChild(a);
        line.appendChild(document.createTextNode(' in ' + T.city + ', ' + T.country + '. ' + (ok ? (GAPS[nb] ? 'Next review in ' + GAPS[nb] + ' day' + (GAPS[nb] === 1 ? '' : 's') + '.' : 'You will see it again soon.') : 'It will come back next round.')));
        fb.appendChild(line);
        var nx = h('button', 'btn btn-primary next', i + 1 < cards.length ? 'Next →' : 'See results');
        nx.type = 'button'; nx.onclick = function () { i++; show(); };
        fb.appendChild(nx);
        nx.focus();
        renderStats();
      }
      document.onkeydown = function (e) {
        var n = parseInt(e.key, 10);
        if (!answered && n >= 1 && n <= opts.length) grid.children[n - 1].click();
      };
    }
    function done() {
      document.onkeydown = null;
      stage.innerHTML = '';
      var box = h('div', 'quiz-card learn-intro');
      box.appendChild(h('h2', '', right + ' / ' + cards.length + ' correct'));
      box.appendChild(h('p', '', promoted + ' code' + (promoted === 1 ? '' : 's') + ' moved up a level. ' + (right < cards.length ? 'The ones you missed will come back next round.' : 'Perfect round!')));
      var again = h('button', 'btn btn-primary btn-lg', 'Another 10 ✈'); again.type = 'button';
      again.onclick = function () { run(buildSession()); };
      box.appendChild(again);
      stage.appendChild(box);
      renderStats();
    }
    show();
  }

  fetch(cfg.db).then(function (r) { return r.json(); }).then(function (d) { DB = d; intro(); })
    .catch(function () { stage.textContent = 'Could not load the airport list. Please refresh the page.'; });
})();
