/* Airport Codes Quiz engine. No dependencies. */
(function () {
  'use strict';

  var store = {
    get: function (k, d) { try { var v = localStorage.getItem('acq:' + k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } },
    set: function (k, v) { try { localStorage.setItem('acq:' + k, JSON.stringify(v)); } catch (e) {} }
  };

  function el(tag, attrs, children) {
    var n = document.createElement(tag);
    if (attrs) for (var k in attrs) {
      if (k === 'class') n.className = attrs[k];
      else if (k === 'text') n.textContent = attrs[k];
      else if (k.slice(0, 2) === 'on') n.addEventListener(k.slice(2), attrs[k]);
      else n.setAttribute(k, attrs[k]);
    }
    (children || []).forEach(function (c) { if (c) n.appendChild(typeof c === 'string' ? document.createTextNode(c) : c); });
    return n;
  }

  function mulberry32(a) {
    return function () {
      a |= 0; a = a + 0x6D2B79F5 | 0;
      var t = Math.imul(a ^ a >>> 15, 1 | a);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }

  function shuffle(arr, rnd) {
    var a = arr.slice();
    for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(rnd() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; }
    return a;
  }

  function utcDay() { return new Date().toISOString().slice(0, 10); }
  var LAUNCH = '2026-12-12';
  function dailyDate() {
    var m = /[?&]date=(\d{4}-\d{2}-\d{2})/.exec(location.search);
    var d = m && m[1];
    return d && d >= LAUNCH && d <= utcDay() ? d : utcDay();
  }

  function tiles(code, cls) {
    var wrap = el('div', { class: 'tiles ' + (cls || ''), 'aria-label': code.split('').join(' ') });
    code.split('').forEach(function (ch, i) {
      var t = el('span', { class: 'tile', text: ch, 'aria-hidden': 'true' });
      t.style.animationDelay = (i * 90) + 'ms';
      wrap.appendChild(t);
    });
    return wrap;
  }

  var MODES = {
    c2a: { label: 'Code → Airport', hint: 'See the code, pick the airport' },
    a2c: { label: 'Airport → Code', hint: 'See the airport, pick the code' },
    type: { label: 'Type the code', hint: 'No options. Expert mode.' }
  };

  function Quiz(root) {
    var data = JSON.parse(root.querySelector('script[type="application/json"]').textContent);
    this.root = root;
    this.data = data;
    this.kind = data.kind || 'airport';
    this.pool = data.pool.map(function (r) { return { iata: r[0], name: r[1], city: r[2], country: r[3], easy: !!r[4], href: r[5] === undefined ? '/airports/' + r[0].toLowerCase() + '/' : r[5] }; });
    this.date = data.daily ? dailyDate() : null;
    this.archive = data.daily && this.date !== utcDay();
    this.count = Math.min(data.count || 10, this.pool.length);
    this.mode = data.daily ? 'c2a' : store.get('mode', 'c2a');
    this.stage = el('div', { class: 'quiz-stage', 'aria-live': 'polite' });
    root.appendChild(this.stage);
    if (data.daily) this.dailyIntro(); else this.intro();
  }

  Quiz.prototype.clear = function () { this.stage.innerHTML = ''; };

  Quiz.prototype.intro = function () {
    var self = this;
    this.clear();
    var best = store.get('best:' + this.data.id, null);
    var modes = el('div', { class: 'mode-picker', role: 'radiogroup', 'aria-label': 'Quiz mode' });
    Object.keys(MODES).forEach(function (m) {
      var b = el('button', {
        type: 'button', class: 'mode' + (self.mode === m ? ' active' : ''), role: 'radio',
        'aria-checked': self.mode === m ? 'true' : 'false',
        onclick: function () { self.mode = m; store.set('mode', m); self.intro(); }
      }, [el('strong', { text: MODES[m].label }), el('small', { text: MODES[m].hint })]);
      modes.appendChild(b);
    });
    this.stage.appendChild(el('div', { class: 'quiz-intro' }, [
      tiles(this.pool[Math.floor(Math.random() * this.pool.length)].iata, 'tiles-lg'),
      el('p', { class: 'quiz-meta', text: this.count + ' questions · ' + this.pool.length.toLocaleString() + ' airports in this quiz' + (best !== null ? ' · Your best: ' + best + ' pts' : '') }),
      modes,
      el('button', { type: 'button', class: 'btn btn-primary btn-lg', text: 'Start quiz ✈', onclick: function () { self.start(); } })
    ]));
  };

  Quiz.prototype.dailyIntro = function () {
    var self = this;
    this.clear();
    var today = this.date;
    var done = store.get((this.archive ? 'dailyArchive:' : 'daily:') + today, null);
    if (done) return this.dailyDone(done);
    var streak = store.get('streak', { n: 0, last: null });
    this.stage.appendChild(el('div', { class: 'quiz-intro' }, [
      tiles('DLY', 'tiles-lg'),
      el('p', { class: 'quiz-meta', text: (this.archive ? 'Archive challenge for ' : 'Daily Challenge for ') + today + ' · ' + this.count + ' codes · same for everyone' + (streak.n && !this.archive ? ' · Streak: ' + streak.n + ' 🔥' : '') }),
      el('p', { text: this.archive ? 'Playing a past challenge. It will not affect your streak.' : 'One attempt per day. Name the airport behind each code, then share your score.' }),
      el('button', { type: 'button', class: 'btn btn-primary btn-lg', text: 'Start today\'s challenge ✈', onclick: function () { self.start(); } })
    ]));
  };

  Quiz.prototype.start = function () {
    var rnd;
    if (this.data.daily) {
      var seed = parseInt(this.date.replace(/-/g, ''), 10);
      rnd = mulberry32(seed * 2654435761 % 4294967296);
    } else rnd = Math.random;
    this.rnd = rnd;
    if (this.data.daily) {
      // Daily: start with well-known hubs, then get harder.
      var mixed = shuffle(this.pool, rnd);
      var easy = mixed.filter(function (p) { return p.easy; }).slice(0, 4);
      var rest = mixed.filter(function (p) { return !p.easy; }).slice(0, this.count - easy.length);
      this.questions = easy.concat(rest);
    } else this.questions = shuffle(this.pool, rnd).slice(0, this.count);
    this.i = 0; this.score = 0; this.correct = 0; this.streak = 0; this.bestStreak = 0; this.results = [];
    this.ask();
  };

  Quiz.prototype.options = function (q) {
    var self = this;
    var others = shuffle(this.pool.filter(function (p) { return p.iata !== q.iata && p.city !== q.city; }), this.rnd);
    // Prefer distractors from the same country to make it a real test.
    var same = others.filter(function (p) { return p.country === q.country; });
    var picks = same.slice(0, 2);
    others.forEach(function (p) { if (picks.length < 3 && picks.indexOf(p) < 0) picks.push(p); });
    return shuffle([q].concat(picks), self.rnd);
  };

  Quiz.prototype.header = function () {
    var pct = (this.i / this.count) * 100;
    return el('div', { class: 'quiz-head' }, [
      el('span', { text: 'Question ' + (this.i + 1) + ' / ' + this.count }),
      el('span', { class: 'quiz-streak', text: this.streak > 1 ? this.streak + ' in a row 🔥' : '' }),
      el('span', { class: 'quiz-score', text: this.score + ' pts' }),
      el('div', { class: 'progress', role: 'progressbar', 'aria-valuemin': '0', 'aria-valuemax': String(this.count), 'aria-valuenow': String(this.i) }, [
        (function () { var b = el('span'); b.style.width = pct + '%'; return b; })()
      ])
    ]);
  };

  Quiz.prototype.ask = function () {
    var self = this;
    var q = this.questions[this.i];
    var mode = this.mode;
    this.clear();
    this.t0 = Date.now();
    this.answered = false;
    var card = el('div', { class: 'quiz-card' });
    card.appendChild(this.header());

    if (mode === 'c2a') {
      card.appendChild(el('p', { class: 'prompt', text: this.kind === 'airline' ? 'Which airline has this code?' : 'Which airport has this code?' }));
      card.appendChild(tiles(q.iata, 'tiles-lg'));
    } else {
      card.appendChild(el('p', { class: 'prompt', text: 'What is the code for…' }));
      card.appendChild(el('p', { class: 'airport-q' }, this.kind === 'airline' ? [el('strong', { text: q.city }), el('span', { text: q.country })] : [el('strong', { text: q.name }), el('span', { text: q.city + ', ' + q.country })]));
    }

    if (mode === 'type') {
      var input = el('input', { type: 'text', maxlength: String(q.iata.length), autocomplete: 'off', autocapitalize: 'characters', spellcheck: 'false', class: 'code-input', 'aria-label': 'Code', placeholder: q.iata.replace(/./g, '?') });
      var form = el('form', { class: 'type-form', onsubmit: function (e) { e.preventDefault(); if (input.value.trim().length === q.iata.length) self.answer(input.value.trim().toUpperCase() === q.iata, q, input.value.trim().toUpperCase(), form); } }, [
        input,
        el('button', { type: 'submit', class: 'btn btn-primary', text: 'Check' }),
        el('button', { type: 'button', class: 'btn btn-ghost', text: 'Skip', onclick: function () { self.answer(false, q, '—', form); } })
      ]);
      card.appendChild(form);
      setTimeout(function () { input.focus(); }, 50);
    } else {
      var grid = el('div', { class: 'options' });
      this.options(q).forEach(function (o, idx) {
        var label = mode === 'c2a'
          ? [el('kbd', { text: String(idx + 1) }), el('span', {}, [el('strong', { text: o.city }), el('small', { text: o.name })])]
          : [el('kbd', { text: String(idx + 1) }), el('span', { class: 'opt-code', text: o.iata })];
        var b = el('button', { type: 'button', class: 'option', 'data-iata': o.iata, onclick: function () { self.answer(o.iata === q.iata, q, o.iata, grid); } }, label);
        grid.appendChild(b);
      });
      card.appendChild(grid);
    }
    this.stage.appendChild(card);
  };

  Quiz.prototype.answer = function (ok, q, given, container) {
    if (this.answered) return;
    this.answered = true;
    var self = this;
    var secs = (Date.now() - this.t0) / 1000;
    var pts = 0;
    if (ok) {
      this.correct++; this.streak++; this.bestStreak = Math.max(this.bestStreak, this.streak);
      pts = 100 + Math.max(0, Math.round(50 - secs * 5)) + Math.min(this.streak - 1, 5) * 10;
      if (this.mode === 'type') pts += 50;
      this.score += pts;
    } else this.streak = 0;
    this.results.push({ q: q, ok: ok, given: given });

    container.querySelectorAll('button, input').forEach(function (b) {
      b.disabled = true;
      var code = b.getAttribute('data-iata');
      if (code === q.iata) b.classList.add('correct');
      else if (code === given) b.classList.add('wrong');
    });
    var fb = el('div', { class: 'feedback ' + (ok ? 'ok' : 'bad') }, [
      el('strong', { text: ok ? '✓ Correct! +' + pts : '✗ Not quite' }),
      el('span', { text: ' ' + q.iata + ' is ' + (self.kind === 'airline' ? q.city + ' (' + q.country + ').' : q.name + ', ' + q.city + '.') }),
      q.href ? el('a', { href: q.href, target: '_blank', rel: 'noopener', text: 'Why ' + q.iata + '?' }) : null
    ]);
    var next = el('button', { type: 'button', class: 'btn btn-primary next', text: this.i + 1 < this.count ? 'Next →' : 'See results', onclick: function () { self.next(); } });
    var card = this.stage.querySelector('.quiz-card');
    card.appendChild(fb);
    card.appendChild(next);
    next.focus({ preventScroll: true });
  };

  Quiz.prototype.next = function () {
    this.i++;
    if (this.i < this.count) this.ask(); else this.finish();
  };

  Quiz.prototype.rating = function () {
    var p = this.correct / this.count;
    if (p === 1) return ['Captain', 'Perfect score. You could run the departures board.'];
    if (p >= 0.8) return ['First Officer', 'Excellent. Only a few codes got away.'];
    if (p >= 0.6) return ['Frequent Flyer', 'Solid. Review the misses below and go again.'];
    if (p >= 0.4) return ['Seasoned Traveller', 'Not bad. A couple more rounds and you will level up.'];
    return ['Passenger', 'Everyone starts somewhere. Try the Easy quiz to warm up.'];
  };

  Quiz.prototype.shareText = function () {
    var grid = this.results.map(function (r) { return r.ok ? '🟩' : '🟥'; }).join('');
    var title = this.data.daily ? 'Airport Codes Quiz Daily ' + this.date : this.data.title;
    return title + '\n' + grid + ' ' + this.correct + '/' + this.count + ' · ' + this.score + ' pts\n' + location.origin + location.pathname + (this.archive ? '?date=' + this.date : '');
  };

  Quiz.prototype.share = function (btn) {
    var text = this.shareText();
    if (navigator.share) { navigator.share({ text: text }).catch(function () {}); return; }
    if (navigator.clipboard) navigator.clipboard.writeText(text).then(function () { btn.textContent = 'Copied ✓'; });
  };

  Quiz.prototype.finish = function () {
    var self = this;
    var key = 'best:' + this.data.id;
    var best = store.get(key, 0);
    var newBest = this.score > best;
    if (newBest) store.set(key, this.score);
    var stats = store.get('stats', { played: 0, correct: 0, answered: 0 });
    stats.played++; stats.correct += this.correct; stats.answered += this.count;
    store.set('stats', stats);

    if (this.data.daily && this.archive) {
      store.set('dailyArchive:' + this.date, { correct: this.correct, count: this.count, score: this.score, grid: this.results.map(function (r) { return r.ok ? 1 : 0; }) });
    } else if (this.data.daily) {
      var today = utcDay();
      var result = { correct: this.correct, count: this.count, score: this.score, grid: this.results.map(function (r) { return r.ok ? 1 : 0; }) };
      store.set('daily:' + today, result);
      var s = store.get('streak', { n: 0, last: null });
      var y = new Date(Date.now() - 864e5).toISOString().slice(0, 10);
      s.n = s.last === y ? s.n + 1 : (s.last === today ? s.n : 1);
      s.last = today;
      store.set('streak', s);
    }
    this.renderResults(newBest);
  };

  Quiz.prototype.renderResults = function (newBest) {
    var self = this;
    var r = this.rating();
    this.clear();
    var missed = this.results.filter(function (x) { return !x.ok; });
    var box = el('div', { class: 'quiz-results' }, [
      el('p', { class: 'rank-label', text: 'Your rank' }),
      el('h3', { class: 'rank', text: r[0] }),
      el('p', { class: 'big-score', text: this.correct + ' / ' + this.count }),
      el('p', { text: this.score + ' points' + (this.bestStreak > 2 ? ' · best streak ' + this.bestStreak : '') + (newBest ? ' · New personal best! 🎉' : '') }),
      el('p', { class: 'muted', text: r[1] }),
      el('div', { class: 'grid-emoji', 'aria-hidden': 'true', text: this.results.map(function (x) { return x.ok ? '🟩' : '🟥'; }).join('') })
    ]);
    var actions = el('div', { class: 'actions' });
    var shareBtn = el('button', { type: 'button', class: 'btn btn-primary', text: 'Share score', onclick: function () { self.share(shareBtn); } });
    actions.appendChild(shareBtn);
    if (!this.data.daily) actions.appendChild(el('button', { type: 'button', class: 'btn btn-ghost', text: 'Play again', onclick: function () { self.start(); } }));
    box.appendChild(actions);
    if (missed.length) {
      var list = el('ul', { class: 'missed' });
      missed.forEach(function (m) {
        var label = [el('span', { class: 'code-chip', text: m.q.iata }), ' ' + (self.kind === 'airline' ? m.q.city + ' (' + m.q.country + ')' : m.q.name + ', ' + m.q.city)];
        list.appendChild(el('li', {}, [m.q.href ? el('a', { href: m.q.href }, label) : el('span', {}, label)]));
      });
      box.appendChild(el('h4', { text: 'Codes to review' }));
      box.appendChild(list);
    }
    this.stage.appendChild(box);
    if (this.data.daily && !this.archive) this.stage.appendChild(leaderboardBox(this.date, { score: this.score, correct: this.correct }));
  };

  Quiz.prototype.dailyDone = function (d) {
    this.correct = d.correct; this.count = d.count; this.score = d.score;
    this.results = d.grid.map(function (g) { return { ok: !!g }; });
    var self = this;
    var s = store.get('streak', { n: 0 });
    var now = new Date();
    var midnight = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1);
    var mins = Math.round((midnight - now) / 60000);
    var shareBtn = el('button', { type: 'button', class: 'btn btn-primary', text: 'Share score', onclick: function () { self.share(shareBtn); } });
    this.stage.appendChild(el('div', { class: 'quiz-results' }, [
      el('p', { class: 'rank-label', text: 'Today\'s result' }),
      el('p', { class: 'big-score', text: d.correct + ' / ' + d.count }),
      el('p', { text: d.score + ' points · streak ' + s.n + ' 🔥' }),
      el('div', { class: 'grid-emoji', text: this.results.map(function (x) { return x.ok ? '🟩' : '🟥'; }).join('') }),
      el('p', { class: 'muted', text: this.archive ? 'You have played this past challenge.' : 'Next challenge in ' + Math.floor(mins / 60) + 'h ' + (mins % 60) + 'm. Keep practising with the quizzes below.' }),
      el('div', { class: 'actions' }, [shareBtn, el('a', { class: 'btn btn-ghost', href: '/daily/archive/', text: 'Past challenges' })])
    ]));
    if (!this.archive) this.stage.appendChild(leaderboardBox(this.date, { score: d.score, correct: d.correct }));
  };


  // ---------- Daily leaderboard (Cloudflare Pages Function at /api/leaderboard) ----------
  function renderBoard(box, date) {
    box.innerHTML = '';
    box.appendChild(el('h4', { text: 'Today\'s leaderboard' }));
    var list = el('ol', { class: 'board-list' }, [el('li', { class: 'muted', text: 'Loading…' })]);
    box.appendChild(list);
    fetch('/api/leaderboard?date=' + date).then(function (r) { return r.ok ? r.json() : { top: [] }; }).then(function (d) {
      list.innerHTML = '';
      if (!d.top || !d.top.length) { list.appendChild(el('li', { class: 'muted', text: 'No scores yet. Be the first!' })); return; }
      d.top.forEach(function (e) {
        list.appendChild(el('li', {}, [el('strong', { text: e.name }), el('span', { text: e.correct + '/10 · ' + e.score + ' pts' })]));
      });
    }).catch(function () { list.innerHTML = ''; list.appendChild(el('li', { class: 'muted', text: 'Leaderboard unavailable right now.' })); });
  }

  function leaderboardBox(date, mine) {
    var box = el('div', { class: 'leaderboard' });
    var wrap = el('div');
    if (mine && !store.get('lbSent:' + date, false)) {
      var input = el('input', { type: 'text', maxlength: '16', placeholder: 'Your name', 'aria-label': 'Name for the leaderboard', class: 'name-input', value: store.get('lbName', '') });
      var msg = el('p', { class: 'muted' });
      var form = el('form', { class: 'lb-form', onsubmit: function (e) {
        e.preventDefault();
        var name = input.value.trim();
        if (!/^[A-Za-z0-9 _.-]{2,16}$/.test(name)) { msg.textContent = 'Use 2–16 letters, numbers, spaces, dots or dashes.'; return; }
        store.set('lbName', name);
        fetch('/api/leaderboard', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ date: date, name: name, score: mine.score, correct: mine.correct }) })
          .then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { return { ok: r.ok, j: j }; }); })
          .then(function (res) {
            if (res.ok) { store.set('lbSent:' + date, true); form.remove(); renderBoard(wrap, date); }
            else msg.textContent = (res.j && res.j.error) || 'Could not save your score.';
          }).catch(function () { msg.textContent = 'Could not save your score.'; });
      } }, [input, el('button', { type: 'submit', class: 'btn btn-primary', text: 'Add my score' })]);
      box.appendChild(el('p', { text: 'Add your score to today\'s leaderboard:' }));
      box.appendChild(form);
      box.appendChild(msg);
    }
    box.appendChild(wrap);
    renderBoard(wrap, date);
    return box;
  }

  document.addEventListener('keydown', function (e) {
    if (e.target && /input|textarea/i.test(e.target.tagName)) return;
    var n = parseInt(e.key, 10);
    if (n >= 1 && n <= 4) {
      var opts = document.querySelectorAll('.quiz-stage .option:not([disabled])');
      if (opts[n - 1]) opts[n - 1].click();
    }
  });

  document.querySelectorAll('[data-quiz]').forEach(function (n) { new Quiz(n); });

  // Daily archive list
  var arch = document.querySelector('[data-archive]');
  if (arch) {
    var d = new Date(utcDay() + 'T00:00:00Z');
    for (var k = 0; k < 60; k++) {
      var iso = d.toISOString().slice(0, 10);
      if (iso < LAUNCH) break;
      var res = store.get((k === 0 ? 'daily:' : 'dailyArchive:') + iso, null);
      arch.appendChild(el('li', {}, [
        el('a', { href: k === 0 ? '/daily/' : '/daily/?date=' + iso, text: (k === 0 ? 'Today · ' : '') + iso }),
        el('span', { class: 'muted', text: res ? ' · ' + res.correct + '/10, ' + res.score + ' pts' : ' · not played' })
      ]));
      d = new Date(d.getTime() - 864e5);
    }
  }

  // Mobile nav toggle
  var t = document.querySelector('.nav-toggle');
  if (t) t.addEventListener('click', function () {
    var open = document.body.classList.toggle('nav-open');
    t.setAttribute('aria-expanded', open ? 'true' : 'false');
  });
})();
