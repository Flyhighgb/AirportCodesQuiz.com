/* Sprint modes: 60 seconds, as many codes as you can. Wrong answers cost 3 seconds. */
(function () {
  'use strict';
  var root = document.querySelector('[data-sprint]');
  if (!root) return;
  var cfg = JSON.parse(root.querySelector('script[type="application/json"]').textContent);
  var rows = cfg.pool; // [code, name, city, country]
  var SECS = 60, PENALTY = 3;
  var store = {
    get: function (k, d) { try { var v = localStorage.getItem('acq:' + k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } },
    set: function (k, v) { try { localStorage.setItem('acq:' + k, JSON.stringify(v)); } catch (e) {} }
  };
  function h(tag, cls, text) { var n = document.createElement(tag); if (cls) n.className = cls; if (text !== undefined) n.textContent = text; return n; }
  function shuffle(a) { for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  var bestKey = 'best:sprint-' + cfg.id;
  var card = h('div', 'quiz-card sprint');
  root.appendChild(card);
  var timer = null, end = 0, score = 0, answered = 0, order = [], k = 0, locked = false, onKey = null;

  function intro() {
    card.innerHTML = '';
    card.appendChild(h('p', 'quiz-meta', cfg.label + ' · 60 seconds'));
    card.appendChild(h('h2', '', cfg.headline));
    card.appendChild(h('p', '', 'Name the airport behind each ' + cfg.codeName + '. A right answer scores a point; a wrong one costs ' + PENALTY + ' seconds.'));
    var best = store.get(bestKey, 0);
    if (best) card.appendChild(h('p', 'muted', 'Your best: ' + best));
    var b = h('button', 'btn btn-primary btn-lg', 'Start the clock ⏱'); b.type = 'button'; b.onclick = start;
    card.appendChild(b);
  }

  function start() {
    score = 0; answered = 0; k = 0; order = shuffle(rows.slice());
    end = Date.now() + SECS * 1000;
    card.innerHTML = '';
    var top = h('div', 'sprint-top');
    var clock = h('strong', 'sprint-clock', '60.0');
    var pts = h('strong', 'sprint-score', '0');
    top.appendChild(h('span', '', '⏱ ')); top.appendChild(clock); top.appendChild(h('span', 'sprint-gap', '')); top.appendChild(h('span', '', '✓ ')); top.appendChild(pts);
    var bar = h('div', 'sprint-bar'), fill = h('span', ''); bar.appendChild(fill);
    var stage = h('div', 'sprint-stage');
    card.appendChild(top); card.appendChild(bar); card.appendChild(stage);
    timer = setInterval(function () {
      var left = Math.max(0, end - Date.now());
      clock.textContent = (left / 1000).toFixed(1);
      fill.style.width = (left / (SECS * 10)) + '%';
      card.classList.toggle('sprint-low', left < 10000);
      if (left <= 0) finish();
    }, 100);
    function next() {
      if (Date.now() >= end) return;
      if (k >= order.length) { order = shuffle(rows.slice()); k = 0; }
      var q = order[k++];
      var others = shuffle(rows.filter(function (r) { return r[0] !== q[0] && r[2] !== q[2]; })).slice(0, 3);
      var opts = shuffle(others.concat([q]));
      stage.innerHTML = '';
      var tiles = h('div', 'tiles tiles-lg');
      q[0].split('').forEach(function (ch) { tiles.appendChild(h('span', 'tile', ch)); });
      stage.appendChild(tiles);
      var grid = h('div', 'options');
      locked = false;
      opts.forEach(function (o, idx) {
        var b = h('button', 'option'); b.type = 'button';
        b.appendChild(h('kbd', '', String(idx + 1)));
        var sp = h('span', 'sprint-opt'); sp.appendChild(h('strong', '', o[2])); sp.appendChild(h('small', '', o[1])); b.appendChild(sp);
        b.onclick = function () {
          if (locked) return; locked = true; answered++;
          var ok = o[0] === q[0];
          b.classList.add(ok ? 'correct' : 'wrong');
          if (ok) { score++; pts.textContent = String(score); setTimeout(next, 250); }
          else {
            end -= PENALTY * 1000;
            Array.prototype.forEach.call(grid.children, function (x, i) { if (opts[i][0] === q[0]) x.classList.add('correct'); });
            var pen = h('span', 'sprint-pen', '−' + PENALTY + 's'); top.appendChild(pen); setTimeout(function () { pen.remove(); }, 900);
            setTimeout(next, 900);
          }
        };
        grid.appendChild(b);
      });
      stage.appendChild(grid);
    }
    onKey = function (e) { var n = parseInt(e.key, 10); var g = stage.querySelector('.options'); if (g && n >= 1 && n <= g.children.length) g.children[n - 1].click(); };
    document.addEventListener('keydown', onKey);
    next();
  }

  function rank(s) {
    for (var i = cfg.ranks.length - 1; i >= 0; i--) if (s >= cfg.ranks[i][0]) return cfg.ranks[i][1];
    return cfg.ranks[0][1];
  }

  function finish() {
    clearInterval(timer); timer = null;
    document.removeEventListener('keydown', onKey);
    card.classList.remove('sprint-low');
    var best = store.get(bestKey, 0), isBest = score > best;
    if (isBest) store.set(bestKey, score);
    store.set('xp', store.get('xp', 0) + score * 40);
    card.innerHTML = '';
    card.appendChild(h('p', 'rank-label', 'Time! Your score'));
    card.appendChild(h('p', 'big-score', String(score)));
    card.appendChild(h('p', 'sprint-rank', rank(score)));
    card.appendChild(h('p', 'muted', score + ' right out of ' + answered + ' answered' + (isBest ? ' · New personal best! 🎉' : ' · Best: ' + best)));
    var actions = h('div', 'actions');
    var share = h('button', 'btn btn-primary', 'Share score'); share.type = 'button';
    share.onclick = function () {
      var text = cfg.label + ' ⏱ ' + score + ' codes in 60 seconds (' + rank(score) + ')\n' + location.origin + location.pathname;
      if (navigator.share) { navigator.share({ text: text }).catch(function () {}); return; }
      if (navigator.clipboard) navigator.clipboard.writeText(text).then(function () { share.textContent = 'Copied ✓'; });
    };
    var again = h('button', 'btn btn-ghost', 'Go again'); again.type = 'button'; again.onclick = start;
    actions.appendChild(share); actions.appendChild(again);
    card.appendChild(actions);
    if (window.ACQ && window.ACQ.award) {
      window.ACQ.award('first-flight');
      if (score >= cfg.badgeAt) window.ACQ.award(cfg.badge);
    }
  }

  intro();
})();
