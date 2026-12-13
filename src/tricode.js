/* Tricode: a daily airport-code guessing puzzle. Guess the hidden 3-letter code in 6 tries. */
(function () {
  'use strict';
  var root = document.querySelector('[data-tricode]');
  if (!root) return;
  var cfg = JSON.parse(root.querySelector('script[type="application/json"]').textContent);
  var EPOCH = Date.UTC(2026, 11, 13); // puzzle #1
  var MAX = 6;
  function utcDay() { return new Date().toISOString().slice(0, 10); }
  var today = utcDay();
  var num = Math.floor((Date.parse(today + 'T00:00:00Z') - EPOCH) / 864e5) + 1;
  var answers = atob(cfg.a).match(/.{3}/g);
  var target = answers[(num - 1) % answers.length];
  var store = {
    get: function (k, d) { try { var v = localStorage.getItem('acq:' + k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } },
    set: function (k, v) { try { localStorage.setItem('acq:' + k, JSON.stringify(v)); } catch (e) {} }
  };
  var DB = null;
  function h(tag, cls, text) { var n = document.createElement(tag); if (cls) n.className = cls; if (text !== undefined) n.textContent = text; return n; }
  function dist(a, b) {
    var R = 6371, r = Math.PI / 180, dLat = (b[0] - a[0]) * r, dLon = (b[1] - a[1]) * r;
    var x = Math.sin(dLat / 2) * Math.sin(dLat / 2) + Math.cos(a[0] * r) * Math.cos(b[0] * r) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
    return 2 * R * Math.asin(Math.sqrt(x));
  }
  function bearing(a, b) {
    var r = Math.PI / 180, y = Math.sin((b[1] - a[1]) * r) * Math.cos(b[0] * r);
    var x = Math.cos(a[0] * r) * Math.sin(b[0] * r) - Math.sin(a[0] * r) * Math.cos(b[0] * r) * Math.cos((b[1] - a[1]) * r);
    return ['⬆️', '↗️', '➡️', '↘️', '⬇️', '↙️', '⬅️', '↖️'][Math.round(((Math.atan2(y, x) / r + 360) % 360) / 45) % 8];
  }
  function score(guess) {
    var res = ['b', 'b', 'b'], left = {};
    for (var i = 0; i < 3; i++) { if (guess[i] === target[i]) res[i] = 'g'; else left[target[i]] = (left[target[i]] || 0) + 1; }
    for (i = 0; i < 3; i++) if (res[i] !== 'g' && left[guess[i]]) { res[i] = 'y'; left[guess[i]]--; }
    return res;
  }
  var state = store.get('tricode:' + today, { guesses: [], done: false, won: false });
  var current = '';
  var board = h('div', 'tc-board');
  var msg = h('p', 'tc-msg', '');
  var hints = h('div', 'tc-hints');
  var kb = h('div', 'tc-kb');
  var endBox = h('div', 'tc-end');
  var head = h('p', 'tc-num', 'Tricode #' + num + ' · ' + today);
  root.appendChild(head); root.appendChild(board); root.appendChild(hints); root.appendChild(msg); root.appendChild(kb); root.appendChild(endBox);

  function info(code) { var r = DB && DB[code]; return r && { lat: r[0], lon: r[1], name: r[2], city: r[3], country: r[4], cont: r[5] }; }
  var CONT = { NA: 'North America', EU: 'Europe', AS: 'Asia', AF: 'Africa', SA: 'South America', OC: 'Oceania' };

  function render() {
    board.innerHTML = '';
    var T = info(target);
    for (var row = 0; row < MAX; row++) {
      var g = state.guesses[row], r = h('div', 'tc-row');
      var letters = g ? g : (row === state.guesses.length && !state.done ? current : '');
      var sc = g ? score(g) : null;
      for (var i = 0; i < 3; i++) {
        var c = h('span', 'tc-cell' + (sc ? ' ' + sc[i] : '') + (letters[i] ? ' filled' : ''), letters[i] || '');
        if (sc) c.style.animationDelay = i * 120 + 'ms';
        r.appendChild(c);
      }
      var side = h('span', 'tc-side');
      if (g && T) {
        var G = info(g);
        if (g === target) side.textContent = '🎯 ' + G.city;
        else { var d = Math.round(dist([G.lat, G.lon], [T.lat, T.lon])); side.appendChild(h('b', '', d.toLocaleString() + ' km ' + bearing([G.lat, G.lon], [T.lat, T.lon]))); side.appendChild(h('small', '', g + ': ' + G.city + ', ' + G.country)); }
      }
      r.appendChild(side);
      board.appendChild(r);
    }
    hints.innerHTML = '';
    var n = state.guesses.length;
    if (T && (n >= 3 || state.done)) hints.appendChild(h('span', 'tc-hint', '💡 Continent: ' + CONT[T.cont]));
    if (T && (n >= 5 || state.done)) hints.appendChild(h('span', 'tc-hint', '💡 Country: ' + T.country));
    renderKb();
    if (state.done && T) renderEnd();
  }
  var ROWS = ['QWERTYUIOP', 'ASDFGHJKL', '↵ZXCVBNM⌫'];
  function renderKb() {
    var known = {};
    state.guesses.forEach(function (g) { var s = score(g); for (var i = 0; i < 3; i++) { var k = g[i], v = s[i]; if (known[k] !== 'g') known[k] = v === 'g' ? 'g' : (known[k] === 'y' || v === 'y') ? 'y' : 'b'; } });
    kb.innerHTML = '';
    ROWS.forEach(function (rw) {
      var r = h('div', 'tc-kb-row');
      rw.split('').forEach(function (k) {
        var b = h('button', 'tc-key' + (known[k] ? ' ' + known[k] : '') + (k === '↵' || k === '⌫' ? ' wide' : ''), k === '↵' ? 'Enter' : k === '⌫' ? 'Del' : k);
        b.type = 'button';
        b.addEventListener('click', function () { press(k === '↵' ? 'Enter' : k === '⌫' ? 'Backspace' : k); });
        r.appendChild(b);
      });
      kb.appendChild(r);
    });
    kb.style.display = state.done ? 'none' : '';
  }
  function flash(t) { msg.textContent = t; msg.classList.remove('show'); void msg.offsetWidth; msg.classList.add('show'); }
  function press(k) {
    if (state.done || !DB) return;
    if (k === 'Backspace') { current = current.slice(0, -1); render(); return; }
    if (k === 'Enter') {
      if (current.length < 3) return flash('Enter a 3-letter airport code');
      if (!DB[current]) { var row = board.children[state.guesses.length]; if (row) { row.classList.remove('nope'); void row.offsetWidth; row.classList.add('nope'); } return flash(current + ' is not an airport code in our list'); }
      if (state.guesses.indexOf(current) >= 0) return flash('Already guessed ' + current);
      state.guesses.push(current);
      if (current === target) { state.done = true; state.won = true; }
      else if (state.guesses.length >= MAX) state.done = true;
      current = '';
      msg.textContent = '';
      if (state.done) finish();
      store.set('tricode:' + today, state);
      render();
      return;
    }
    if (/^[A-Z]$/.test(k) && current.length < 3) { current += k; render(); }
  }
  function finish() {
    var st = store.get('tricodeStats', { played: 0, wins: 0, streak: 0, max: 0, last: null, dist: [0, 0, 0, 0, 0, 0] });
    st.played++;
    var y = new Date(Date.now() - 864e5).toISOString().slice(0, 10);
    if (state.won) { st.wins++; st.dist[state.guesses.length - 1]++; st.streak = st.last === y ? st.streak + 1 : 1; st.last = today; st.max = Math.max(st.max, st.streak); }
    else { st.streak = 0; st.last = today; }
    store.set('tricodeStats', st);
    if (state.won && window.ACQ && window.ACQ.award) { window.ACQ.award('tricode'); if (state.guesses.length <= 3) window.ACQ.award('tricode3'); }
  }
  function shareText() {
    var rows = state.guesses.map(function (g) {
      var s = score(g).map(function (x) { return x === 'g' ? '🟩' : x === 'y' ? '🟨' : '⬜'; }).join('');
      if (g === target) return s + ' 🎯';
      var G = info(g), T = info(target);
      return s + ' ' + bearing([G.lat, G.lon], [T.lat, T.lon]);
    });
    return 'Tricode #' + num + ' ' + (state.won ? state.guesses.length : 'X') + '/6 ✈\n' + rows.join('\n') + '\n' + location.origin + '/daily/tricode/';
  }
  function renderEnd() {
    var T = info(target);
    endBox.innerHTML = '';
    var st = store.get('tricodeStats', { played: 0, wins: 0, streak: 0, max: 0, dist: [0, 0, 0, 0, 0, 0] });
    endBox.appendChild(h('h3', '', state.won ? ['Genius!', 'Magnificent!', 'Impressive!', 'Splendid!', 'Great!', 'Phew!'][state.guesses.length - 1] : 'Out of guesses'));
    var ans = h('p', 'tc-answer');
    ans.appendChild(document.createTextNode('Today\'s code was '));
    var a = h('a', '', target); a.href = '/airports/' + target.toLowerCase() + '/';
    ans.appendChild(a);
    ans.appendChild(document.createTextNode(': ' + T.name + ', ' + T.city + ', ' + T.country + '.'));
    endBox.appendChild(ans);
    var stats = h('div', 'tc-stats');
    [[st.played, 'Played'], [st.played ? Math.round(st.wins / st.played * 100) : 0, 'Win %'], [st.streak, 'Streak'], [st.max, 'Best']].forEach(function (p) { var s = h('div'); s.appendChild(h('strong', '', String(p[0]))); s.appendChild(h('small', '', p[1])); stats.appendChild(s); });
    endBox.appendChild(stats);
    var dmax = Math.max.apply(null, st.dist.concat([1]));
    var distEl = h('div', 'tc-dist');
    st.dist.forEach(function (c, i) { var r = h('div', 'tc-dist-row'); r.appendChild(h('span', '', String(i + 1))); var bar = h('b', state.won && state.guesses.length === i + 1 ? 'me' : '', String(c)); bar.style.width = Math.max(8, c / dmax * 100) + '%'; r.appendChild(bar); distEl.appendChild(r); });
    endBox.appendChild(distEl);
    var share = h('button', 'btn btn-primary', 'Share result');
    share.type = 'button';
    share.addEventListener('click', function () { var t = shareText(); if (navigator.share) navigator.share({ text: t }).catch(function () {}); else if (navigator.clipboard) navigator.clipboard.writeText(t).then(function () { share.textContent = 'Copied ✓'; }); });
    var row = h('div', 'actions'); row.appendChild(share);
    var more = h('a', 'btn btn-ghost', 'Play the Daily Challenge'); more.href = '/daily/'; row.appendChild(more);
    endBox.appendChild(row);
    var now = new Date(), mid = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1), mins = Math.round((mid - now) / 60000);
    endBox.appendChild(h('p', 'muted', 'Next Tricode in ' + Math.floor(mins / 60) + 'h ' + (mins % 60) + 'm.'));
  }
  document.addEventListener('keydown', function (e) {
    if (e.ctrlKey || e.metaKey || e.altKey || /input|textarea/i.test(e.target.tagName)) return;
    var k = e.key.length === 1 ? e.key.toUpperCase() : e.key;
    if (k === 'Enter' || k === 'Backspace' || /^[A-Z]$/.test(k)) { e.preventDefault(); press(k); }
  });
  render();
  fetch(cfg.db).then(function (r) { return r.json(); }).then(function (d) { DB = d; render(); }).catch(function () { flash('Could not load airport data. Please refresh.'); });
})();
