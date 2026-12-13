/* Airport Codes Quiz: map mode. Click where you think the airport is. */
(function () {
  'use strict';
  var root = document.querySelector('[data-mapquiz]');
  if (!root) return;
  var data = JSON.parse(root.querySelector('script[type="application/json"]').textContent);
  var svg = root.querySelector('svg');
  var NS = 'http://www.w3.org/2000/svg';
  var W = 1000, H = 500, ROUNDS = 10;
  var panel = root.querySelector('.map-panel');
  var layer = document.createElementNS(NS, 'g');
  svg.appendChild(layer);

  function proj(lat, lon) { return [(lon + 180) / 360 * W, (90 - lat) / 180 * H]; }
  function unproj(x, y) { return [90 - y / H * 180, x / W * 360 - 180]; }
  function dist(a, b) {
    var R = 6371, r = Math.PI / 180;
    var dLat = (b[0] - a[0]) * r, dLon = (b[1] - a[1]) * r;
    var h = Math.sin(dLat / 2) * Math.sin(dLat / 2) + Math.cos(a[0] * r) * Math.cos(b[0] * r) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
    return 2 * R * Math.asin(Math.sqrt(h));
  }
  function shuffle(a) { a = a.slice(); for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  function node(tag, attrs) { var n = document.createElementNS(NS, tag); for (var k in attrs) n.setAttribute(k, attrs[k]); return n; }
  function h(tag, cls, text) { var n = document.createElement(tag); if (cls) n.className = cls; if (text !== undefined) n.textContent = text; return n; }

  var qs, i, total, waiting, results;

  function start() {
    qs = shuffle(data.pool).slice(0, ROUNDS);
    i = 0; total = 0; results = [];
    ask();
  }

  function ask() {
    layer.innerHTML = '';
    waiting = true;
    var q = qs[i];
    panel.innerHTML = '';
    panel.appendChild(h('p', 'quiz-meta', 'Round ' + (i + 1) + ' / ' + ROUNDS + ' · ' + total.toLocaleString() + ' pts'));
    var t = h('div', 'tiles');
    q[0].split('').forEach(function (c) { t.appendChild(h('span', 'tile', c)); });
    panel.appendChild(t);
    panel.appendChild(h('p', 'prompt', 'Click on the map where you think ' + q[0] + ' is'));
  }

  function guess(evt) {
    if (!waiting) return;
    waiting = false;
    var pt = svg.createSVGPoint();
    pt.x = evt.clientX; pt.y = evt.clientY;
    var p = pt.matrixTransform(layer.getScreenCTM().inverse());
    var g = unproj(p.x, p.y);
    var q = qs[i];
    var real = [q[4], q[5]];
    var d = Math.round(dist(g, real));
    var pts = Math.max(0, Math.round(1000 * (1 - d / 3000)));
    total += pts;
    results.push(pts);
    var rp = proj(real[0], real[1]);
    layer.appendChild(node('line', { x1: p.x, y1: p.y, x2: rp[0], y2: rp[1], class: 'map-line' }));
    layer.appendChild(node('circle', { cx: p.x, cy: p.y, r: 5, class: 'map-guess' }));
    layer.appendChild(node('circle', { cx: rp[0], cy: rp[1], r: 6, class: 'map-real' }));
    var fb = h('div', 'feedback ' + (pts >= 500 ? 'ok' : 'bad'));
    fb.appendChild(h('strong', '', (pts >= 900 ? 'Bullseye! ' : pts >= 500 ? 'Close! ' : 'Not quite. ') + '+' + pts));
    fb.appendChild(h('span', '', ' ' + q[0] + ' is ' + q[1] + ', ' + q[2] + ', ' + q[3] + '. You were ' + d.toLocaleString() + ' km away.'));
    var a = h('a', '', 'Why ' + q[0] + '?'); a.href = '/airports/' + q[0].toLowerCase() + '/'; a.target = '_blank'; a.rel = 'noopener';
    fb.appendChild(a);
    panel.appendChild(fb);
    var next = h('button', 'btn btn-primary next', i + 1 < ROUNDS ? 'Next →' : 'See results');
    next.type = 'button';
    next.onclick = function () { i++; if (i < ROUNDS) ask(); else finish(); };
    panel.appendChild(next);
  }

  function finish() {
    layer.innerHTML = '';
    panel.innerHTML = '';
    var best = 0; try { best = +localStorage.getItem('acq:best:map') || 0; } catch (e) {}
    if (total > best) try { localStorage.setItem('acq:best:map', total); } catch (e) {}
    if (window.ACQ && window.ACQ.award) { window.ACQ.award('first-flight'); if (total >= 7000) window.ACQ.award('cartographer'); }
    panel.appendChild(h('p', 'rank-label', 'Your score'));
    panel.appendChild(h('p', 'big-score', total.toLocaleString() + ' / 10,000'));
    var rank = total >= 8500 ? 'Navigator' : total >= 6500 ? 'Captain' : total >= 4500 ? 'First Officer' : total >= 2500 ? 'Frequent Flyer' : 'Passenger';
    panel.appendChild(h('h3', 'rank', rank));
    if (total > best) panel.appendChild(h('p', '', 'New personal best! 🎉'));
    var grid = results.map(function (p) { return p >= 900 ? '🎯' : p >= 500 ? '🟩' : p >= 200 ? '🟨' : '🟥'; }).join('');
    panel.appendChild(h('div', 'grid-emoji', grid));
    var actions = h('div', 'actions');
    var share = h('button', 'btn btn-primary', 'Share score'); share.type = 'button';
    share.onclick = function () {
      var text = 'Airport Codes Map Quiz\n' + grid + ' ' + total.toLocaleString() + '/10,000\n' + location.origin + location.pathname;
      if (navigator.share) navigator.share({ text: text }).catch(function () {});
      else if (navigator.clipboard) navigator.clipboard.writeText(text).then(function () { share.textContent = 'Copied ✓'; });
    };
    var again = h('button', 'btn btn-ghost', 'Play again'); again.type = 'button'; again.onclick = start;
    actions.appendChild(share); actions.appendChild(again);
    panel.appendChild(actions);
  }

  svg.addEventListener('click', guess);
  var btn = root.querySelector('.map-start');
  btn.addEventListener('click', start);
})();
