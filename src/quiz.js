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

  var REDUCED = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var ABC = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';

  function tiles(code, cls) {
    var wrap = el('div', { class: 'tiles ' + (cls || ''), 'aria-label': code.split('').join(' ') });
    code.split('').forEach(function (ch, i) {
      var t = el('span', { class: 'tile', text: REDUCED ? ch : ABC[Math.floor(Math.random() * 26)], 'aria-hidden': 'true' });
      t.style.animationDelay = (i * 90) + 'ms';
      wrap.appendChild(t);
      if (!REDUCED) {
        // Split-flap effect: letters clatter through the alphabet before settling.
        var flips = 4 + i * 2, n = 0;
        var iv = setInterval(function () {
          n++;
          if (n >= flips) { t.textContent = ch; t.classList.add('settled'); clearInterval(iv); return; }
          t.textContent = ABC[Math.floor(Math.random() * 26)];
        }, 45);
      }
    });
    return wrap;
  }

  // ---------- effects ----------
  var COLORS = ['#ffb703', '#fb8500', '#3ddc84', '#1f4fd8', '#ff5d5d', '#8ecae6'];
  function confetti(host, count) {
    if (REDUCED || !host) return;
    var layer = el('div', { class: 'confetti', 'aria-hidden': 'true' });
    for (var i = 0; i < count; i++) {
      var p = el('i');
      p.style.left = (35 + Math.random() * 30) + '%';
      p.style.background = COLORS[i % COLORS.length];
      p.style.setProperty('--dx', (Math.random() * 2 - 1) * 260 + 'px');
      p.style.setProperty('--dy', -(120 + Math.random() * 240) + 'px');
      p.style.setProperty('--r', (Math.random() * 720 - 360) + 'deg');
      p.style.animationDelay = Math.random() * 120 + 'ms';
      layer.appendChild(p);
    }
    host.appendChild(layer);
    setTimeout(function () { layer.remove(); }, 1600);
  }
  function popPoints(host, text) {
    if (!host) return;
    var p = el('span', { class: 'points-pop', text: text, 'aria-hidden': 'true' });
    host.appendChild(p);
    setTimeout(function () { p.remove(); }, 1100);
  }
  function countUp(node, to, suffix) {
    if (REDUCED) { node.textContent = to + suffix; return; }
    var t0 = performance.now(), dur = 900;
    (function step(t) {
      var k = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - k, 3);
      node.textContent = Math.round(to * e) + suffix;
      if (k < 1) requestAnimationFrame(step);
    })(t0);
  }
  var audio = null;
  function sound(kind) {
    if (!store.get('sound', false)) return;
    try {
      audio = audio || new (window.AudioContext || window.webkitAudioContext)();
      var notes = kind === 'ok' ? [660, 880] : kind === 'bad' ? [220, 160] : [523, 659, 784, 1047];
      notes.forEach(function (f, i) {
        var o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime + i * 0.09;
        o.type = kind === 'bad' ? 'sawtooth' : 'triangle'; o.frequency.value = f;
        g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.12, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.16);
        o.connect(g); g.connect(audio.destination); o.start(t); o.stop(t + 0.18);
      });
    } catch (e) {}
  }
  // Pilot level from lifetime points: level n needs 400 * n * (n - 1) points.
  function levelInfo(xp) {
    var n = 1; while (xp >= 400 * (n + 1) * n) n++;
    var lo = 400 * n * (n - 1), hi = 400 * (n + 1) * n;
    return { n: n, pct: Math.round((xp - lo) / (hi - lo) * 100), toNext: hi - xp };
  }
  function levelBadge(extraXp) {
    var xp = store.get('xp', 0), L = levelInfo(xp);
    var bar = el('span', { class: 'lvl-bar' }, [(function () { var b = el('span'); b.style.width = L.pct + '%'; return b; })()]);
    return el('div', { class: 'lvl', title: xp.toLocaleString() + ' lifetime points' }, [
      el('strong', { text: '✈ Pilot level ' + L.n }), bar, el('small', { text: L.toNext.toLocaleString() + ' pts to level ' + (L.n + 1) })
    ]);
  }
  function soundToggle() {
    var on = store.get('sound', false);
    var b = el('button', { type: 'button', class: 'sound-toggle', 'aria-pressed': on ? 'true' : 'false', title: on ? 'Sound on' : 'Sound off', text: on ? '🔊' : '🔈' });
    b.addEventListener('click', function () { on = !on; store.set('sound', on); b.textContent = on ? '🔊' : '🔈'; b.setAttribute('aria-pressed', on); b.title = on ? 'Sound on' : 'Sound off'; if (on) sound('ok'); });
    return b;
  }
  function appCard() {
    var A = window.ACQ_APP;
    if (!A || (!A.ios && !A.android)) return null;
    return el('div', { class: 'app-card app-card-sm' }, [
      el('span', { class: 'app-icon', 'aria-hidden': 'true' }, [el('b', { text: 'A' }), el('b', { text: 'C' }), el('b', { text: 'Q' })]),
      el('div', {}, [el('strong', { text: 'Play anywhere with the app' }), el('small', { text: 'Take the quiz with you on iPhone and Android.' })]),
      el('div', { class: 'store-btns' }, [
        A.ios ? el('a', { class: 'store-btn', href: A.ios, target: '_blank', rel: 'noopener', text: 'Download on the App Store' }) : null,
        A.android ? el('a', { class: 'store-btn', href: A.android, target: '_blank', rel: 'noopener', text: 'Get it on Google Play' }) : null
      ])
    ]);
  }

  var MODES = {
    c2a: { label: 'Code → Airport', hint: 'See the code, pick the airport' },
    a2c: { label: 'Airport → Code', hint: 'See the airport, pick the code' },
    type: { label: 'Type the code', hint: 'No options. Expert mode.' }
  };


  // ---------- Badges and passport (stored on this device) ----------
  var BADGES = [
    ['first-flight', '🛫', 'First flight', 'Finish any quiz'],
    ['perfect', '💯', 'Perfect ten', 'Score 10/10 on any quiz'],
    ['streak', '🔥', 'On a roll', 'Get 7 answers right in a row'],
    ['typist', '⌨️', 'Touch typist', 'Score 8/10 or more in Type the code mode'],
    ['daily', '☀️', 'Daily flyer', 'Finish a Daily Challenge'],
    ['daily7', '📆', 'Frequent flyer', 'Keep a 7-day Daily Challenge streak'],
    ['tricode', '🟩', 'Code breaker', 'Solve a Tricode puzzle'],
    ['tricode3', '🧠', 'Mind reader', 'Solve Tricode in 3 guesses or fewer'],
    ['cartographer', '🗺️', 'Navigator', 'Score 7,000+ on the map quiz'],
    ['icao', '📡', 'Radio check', 'Score 8/10 or more on the ICAO quiz'],
    ['airline', '🛩️', 'Gate agent', 'Score 8/10 or more on the airline codes quiz'],
    ['explorer', '🧳', 'Explorer', 'Score 8/10 or more on a themed pack'],
    ['challenger', '⚔️', 'Duellist', 'Win a head-to-head challenge'],
    ['wordsearch', '🔎', 'Eagle eye', 'Finish an airport word search'],
    ['crossword', '✏️', 'Crossworder', 'Solve an airport crossword without reveals'],
    ['scholar', '🎓', 'Scholar', 'Master 25 codes in Learn mode'],
    ['pilot', '👨‍✈️', 'Captain', 'Score 20+ in Pilot mode'],
    ['crew', '💺', 'Senior crew', 'Score 25+ in Cabin crew mode'],
    ['globetrotter', '🌍', 'Globetrotter', 'Collect all six continent stamps'],
    ['stamp10', '🛂', 'Well travelled', 'Collect 10 passport stamps']
  ];
  var CONT_STAMPS = { 'europe': ['Europe', '🌍'], 'asia': ['Asia', '🌏'], 'north-america': ['North America', '🌎'], 'south-america': ['South America', '🌎'], 'africa': ['Africa', '🌍'], 'oceania': ['Oceania', '🌏'] };
  var PACKS = ['holiday-airports', 'ski-airports', 'island-airports', 'airline-hubs', 'funny-airport-codes'];
  function badgeInfo(id) { for (var i = 0; i < BADGES.length; i++) if (BADGES[i][0] === id) return BADGES[i]; return null; }
  var toastQ = [], toastBusy = false;
  function toast(icon, title, sub) { toastQ.push([icon, title, sub]); if (!toastBusy) nextToast(); }
  function nextToast() {
    var d = toastQ.shift(); if (!d) { toastBusy = false; return; }
    toastBusy = true;
    var t = el('a', { class: 'acq-toast', href: '/passport/' }, [el('span', { class: 'acq-toast-icon', text: d[0] }), el('span', {}, [el('strong', { text: d[1] }), el('small', { text: d[2] })])]);
    var stack = document.querySelector('.acq-toasts') || document.body.appendChild(el('div', { class: 'acq-toasts', 'aria-live': 'polite' }));
    stack.appendChild(t);
    setTimeout(function () { t.classList.add('show'); }, 30);
    setTimeout(function () { t.classList.remove('show'); setTimeout(function () { t.remove(); nextToast(); }, 350); }, 2600);
  }
  function award(id) {
    var b = badgeInfo(id); if (!b) return false;
    var got = store.get('badges', {});
    if (got[id]) return false;
    got[id] = Date.now(); store.set('badges', got);
    toast(b[1], 'Badge unlocked: ' + b[2], b[3]);
    return true;
  }
  function stamp(id, name, icon, score) {
    var st = store.get('stamps', {});
    var isNew = !st[id];
    if (!isNew && st[id].score >= score) return;
    st[id] = { name: name, icon: icon, score: score, date: utcDay(), href: location.pathname };
    store.set('stamps', st);
    if (isNew) {
      toast(icon, 'Passport stamp: ' + name, 'Added to your passport');
      var keys = Object.keys(st);
      if (keys.length >= 10) award('stamp10');
      if (Object.keys(CONT_STAMPS).every(function (k) { return st[k]; })) award('globetrotter');
    }
  }
  window.ACQ = window.ACQ || {};
  window.ACQ.award = award;
  window.ACQ.stamp = stamp;
  window.ACQ.confetti = confetti;
  function checkQuizBadges(q) {
    if (q.data.id.indexOf('embed-') === 0) return;
    var id = q.data.id, good = q.count >= 10 && q.correct >= 8;
    award('first-flight');
    if (q.count >= 10 && q.correct === q.count) award('perfect');
    if (q.bestStreak >= 7) award('streak');
    if (q.mode === 'type' && good) award('typist');
    if (q.data.daily) { award('daily'); if (store.get('streak', { n: 0 }).n >= 7) award('daily7'); }
    if (id === 'icao' && good) award('icao');
    if (id === 'airline' && good) award('airline');
    if (PACKS.indexOf(id) >= 0 && good) award('explorer');
    if (!good) return;
    var name = q.data.title.replace(/ (Airport Codes Quiz|airports quiz)$/, '');
    if (CONT_STAMPS[id]) stamp(id, CONT_STAMPS[id][0], CONT_STAMPS[id][1], q.correct);
    else if (/^(country|state)-/.test(id)) stamp(id, name, id.indexOf('state-') === 0 ? '🇺🇸' : '🛂', q.correct);
  }

  // Head-to-head: ?c=seed.mode.score.correct.name replays the same questions.
  function readChallenge() {
    var m = /[?&]c=([^&#]+)/.exec(location.search);
    if (!m) return null;
    var p = decodeURIComponent(m[1]).split('.');
    var seed = parseInt(p[0], 36), score = parseInt(p[2], 10), correct = parseInt(p[3], 10);
    if (!seed || !MODES[p[1]] || isNaN(score)) return null;
    return { seed: seed, mode: p[1], score: score, correct: correct || 0, name: (p.slice(4).join('.') || 'A friend').replace(/[^A-Za-z0-9 _-]/g, '').slice(0, 16) || 'A friend' };
  }
  var CHALLENGE = readChallenge();
  var challengeUsed = false;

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
    if (!data.daily && CHALLENGE && !challengeUsed) { challengeUsed = true; this.challenge = CHALLENGE; this.mode = CHALLENGE.mode; }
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
    var ch = this.challenge;
    if (ch) modes = el('p', { class: 'challenge-banner' }, [el('strong', { text: '🏁 ' + ch.name + ' challenged you!' }), el('span', { text: ' They scored ' + ch.score + ' points (' + ch.correct + '/' + this.count + ') in ' + MODES[ch.mode].label + ' mode. Same questions, can you beat them?' })]);
    this.stage.appendChild(el('div', { class: 'quiz-intro' }, [
      tiles(this.pool[Math.floor(Math.random() * this.pool.length)].iata, 'tiles-lg'),
      el('p', { class: 'quiz-meta', text: this.count + ' questions · ' + this.pool.length.toLocaleString() + ' airports in this quiz' + (best !== null ? ' · Your best: ' + best + ' pts' : '') }),
      modes,
      el('button', { type: 'button', class: 'btn btn-primary btn-lg', text: 'Start quiz ✈', onclick: function () { self.start(); } }),
      store.get('xp', 0) > 0 ? levelBadge() : null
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
    } else {
      this.seed = this.challenge ? this.challenge.seed : (Math.floor(Math.random() * 2147483646) + 1);
      rnd = mulberry32(this.seed);
    }
    this.rnd = rnd;
    if (this.data.daily) {
      // Daily: start with well-known hubs, then get harder.
      var mixed = shuffle(this.pool, rnd);
      var easy = mixed.filter(function (p) { return p.easy; }).slice(0, 4);
      var rest = mixed.filter(function (p) { return !p.easy; }).slice(0, this.count - easy.length);
      this.questions = easy.concat(rest);
    } else this.questions = shuffle(this.pool, rnd).slice(0, this.count);
    clearTimeout(this.autoTimer);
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
    var self = this;
    var segs = el('div', { class: 'segments', role: 'progressbar', 'aria-valuemin': '0', 'aria-valuemax': String(this.count), 'aria-valuenow': String(this.i) });
    for (var k = 0; k < this.count; k++) {
      var r = this.results[k];
      segs.appendChild(el('span', { class: r ? (r.ok ? 'ok' : 'bad') : (k === this.i ? 'now' : '') }));
    }
    return el('div', { class: 'quiz-head' }, [
      el('span', { text: 'Question ' + (this.i + 1) + ' / ' + this.count }),
      el('span', { class: 'quiz-streak' + (this.streak >= 3 ? ' hot' : ''), text: this.streak > 1 ? '🔥 ' + this.streak + ' in a row' : '' }),
      el('span', { class: 'quiz-score', text: this.score + ' pts' }),
      soundToggle(),
      segs,
      el('div', { class: 'speed', title: 'Answer fast for up to 50 bonus points' }, [el('span', { class: 'speed-bar' }), el('small', { text: '⚡ Speed bonus' })])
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
    if (this.kind === 'airport' && /^[A-Z]{3}$/.test(q.iata)) {
      var srs = store.get('srs', {}), cur = srs[q.iata];
      if (!ok) { srs[q.iata] = [1, Date.now()]; store.set('srs', srs); }
      else if (cur && cur[1] <= Date.now()) { srs[q.iata] = [Math.min(cur[0] + 1, 6), Date.now() + [0, 0, 1, 3, 7, 16, 35][Math.min(cur[0] + 1, 6)] * 864e5]; store.set('srs', srs); }
    }
    var cardEl = this.stage.querySelector('.quiz-card');
    var sb = cardEl && cardEl.querySelector('.speed'); if (sb) sb.classList.add('stopped');
    var seg = cardEl && cardEl.querySelectorAll('.segments span')[this.i]; if (seg) seg.className = ok ? 'ok' : 'bad';
    var sc = cardEl && cardEl.querySelector('.quiz-score'); if (sc) { sc.textContent = this.score + ' pts'; sc.classList.add('bump'); }
    var st = cardEl && cardEl.querySelector('.quiz-streak'); if (st) { st.textContent = this.streak > 1 ? '🔥 ' + this.streak + ' in a row' : ''; st.classList.toggle('hot', this.streak >= 3); }
    if (ok) { sound('ok'); popPoints(cardEl, '+' + pts); confetti(cardEl, this.streak >= 3 ? 26 : 12); } else { sound('bad'); if (cardEl) cardEl.classList.add('miss'); }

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
    // Keep the pace up: after a correct answer, move on automatically.
    if (ok && this.i + 1 < this.count) { next.classList.add('auto'); this.autoTimer = setTimeout(function () { self.next(); }, 1500); }
  };

  Quiz.prototype.next = function () {
    clearTimeout(this.autoTimer);
    if (this.i >= this.count) return;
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

  Quiz.prototype.challengeLink = function (btn) {
    var name = store.get('lbName', '');
    if (!name) {
      name = (window.prompt('Your name for the challenge (optional):', '') || '').replace(/[^A-Za-z0-9 _-]/g, '').slice(0, 16);
      if (name) store.set('lbName', name);
    }
    var code = [this.seed.toString(36), this.mode, this.score, this.correct, name || 'A friend'].join('.');
    var url = location.origin + location.pathname + '?c=' + encodeURIComponent(code);
    var text = (name || 'I') + ' scored ' + this.score + ' points (' + this.correct + '/' + this.count + ') on ' + this.data.title + '. Same ' + this.count + ' questions. Can you beat it? ✈\n' + url;
    if (navigator.share) { navigator.share({ text: text }).catch(function () {}); return; }
    if (navigator.clipboard) navigator.clipboard.writeText(text).then(function () { btn.textContent = 'Link copied ✓'; });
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
    this.levelBefore = levelInfo(store.get('xp', 0)).n;
    store.set('xp', store.get('xp', 0) + this.score);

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
    checkQuizBadges(this);
  };

  Quiz.prototype.renderResults = function (newBest) {
    var self = this;
    var r = this.rating();
    this.clear();
    var missed = this.results.filter(function (x) { return !x.ok; });
    var pct = this.correct / this.count;
    var C = 2 * Math.PI * 52;
    var ring = el('div', { class: 'ring' });
    ring.innerHTML = '<svg viewBox="0 0 120 120" aria-hidden="true"><circle cx="60" cy="60" r="52" class="ring-bg"/><circle cx="60" cy="60" r="52" class="ring-fg" stroke-dasharray="' + C + '" stroke-dashoffset="' + C + '"/></svg>';
    var inner = el('div', { class: 'ring-text' }, [el('strong', { text: this.correct + '/' + this.count }), el('small', { text: Math.round(pct * 100) + '%' })]);
    ring.appendChild(inner);
    setTimeout(function () { var fg = ring.querySelector('.ring-fg'); if (fg) fg.style.strokeDashoffset = C * (1 - pct); }, 60);
    var scoreNode = el('p', { class: 'score-line' });
    var badge = { Captain: '👨‍✈️', 'First Officer': '🧑‍✈️', 'Frequent Flyer': '✈️', 'Seasoned Traveller': '🧳', Passenger: '🎫' }[r[0]] || '✈️';
    var thresholds = [[1, 'Captain'], [0.8, 'First Officer'], [0.6, 'Frequent Flyer'], [0.4, 'Seasoned Traveller']];
    var nextRank = null;
    for (var t = thresholds.length - 1; t >= 0; t--) if (pct < thresholds[t][0]) { nextRank = [Math.ceil(thresholds[t][0] * this.count) - this.correct, thresholds[t][1]]; break; }
    var lvlNow = levelInfo(store.get('xp', 0)).n;
    var box = el('div', { class: 'quiz-results' }, [
      el('p', { class: 'rank-label', text: 'Your rank' }),
      el('div', { class: 'rank-badge', 'aria-hidden': 'true', text: badge }),
      el('h3', { class: 'rank', text: r[0] }),
      ring,
      scoreNode,
      newBest ? el('p', { class: 'new-best', text: '🏆 New personal best!' }) : null,
      lvlNow > (this.levelBefore || lvlNow) ? el('p', { class: 'new-best', text: '⬆ Level up! You are now Pilot level ' + lvlNow }) : null,
      el('p', { class: 'muted', text: r[1] + (nextRank ? ' ' + nextRank[0] + ' more correct to reach ' + nextRank[1] + '.' : '') }),
      el('div', { class: 'grid-emoji', 'aria-hidden': 'true', text: this.results.map(function (x) { return x.ok ? '🟩' : '🟥'; }).join('') }),
      levelBadge()
    ]);
    countUp(scoreNode, this.score, ' points' + (this.bestStreak > 2 ? ' · best streak ' + this.bestStreak + ' 🔥' : ''));
    sound('done');
    if (pct === 1 || newBest) setTimeout(function () { confetti(box, 70); }, 300);
    if (this.challenge) {
      var diff = this.score - this.challenge.score;
      box.insertBefore(el('p', { class: 'challenge-result ' + (diff > 0 ? 'win' : diff < 0 ? 'lose' : 'tie'), text: diff > 0 ? '🏆 You beat ' + this.challenge.name + ' by ' + diff + ' points!' : diff < 0 ? this.challenge.name + ' wins by ' + (-diff) + ' points. Rematch?' : 'It\'s a tie with ' + this.challenge.name + '!' }), box.firstChild);
      if (diff > 0) { var won = store.get('challengeWins', 0) + 1; store.set('challengeWins', won); if (window.ACQ && window.ACQ.award) window.ACQ.award('challenger'); }
    }
    var actions = el('div', { class: 'actions' });
    var shareBtn = el('button', { type: 'button', class: 'btn btn-primary', text: 'Share score', onclick: function () { self.share(shareBtn); } });
    actions.appendChild(shareBtn);
    if (!this.data.daily && this.seed) {
      var chBtn = el('button', { type: 'button', class: 'btn btn-ghost', text: '⚔️ Challenge a friend', onclick: function () { self.challengeLink(chBtn); } });
      actions.appendChild(chBtn);
    }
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
      if (self.kind === 'airport') box.appendChild(el('p', { class: 'learn-nudge' }, [el('a', { href: '/practice/', text: '🧠 These codes are saved to Learn mode. Practise them until they stick →' })]));
    }
    this.stage.appendChild(box);
    if (this.data.daily && !this.archive) this.stage.appendChild(leaderboardBox(this.date, { score: this.score, correct: this.correct }));
    var ac = appCard(); if (ac) this.stage.appendChild(ac);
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

  // Passport page
  var pass = document.querySelector('[data-passport]');
  if (pass) {
    var got = store.get('badges', {}), st = store.get('stamps', {});
    var nb = BADGES.filter(function (b) { return got[b[0]]; }).length;
    var stats = store.get('stats', { played: 0, correct: 0, answered: 0 });
    var lv = levelInfo(store.get('xp', 0));
    pass.appendChild(el('div', { class: 'learn-stats' }, [
      el('div', { class: 'learn-stat' }, [el('strong', { text: String(nb) + '/' + BADGES.length }), el('span', { text: 'Badges' })]),
      el('div', { class: 'learn-stat' }, [el('strong', { text: String(Object.keys(st).length) }), el('span', { text: 'Stamps' })]),
      el('div', { class: 'learn-stat' }, [el('strong', { text: String(stats.played) }), el('span', { text: 'Quizzes played' })])
    ]));
    pass.appendChild(el('p', { class: 'muted', text: 'Level ' + lv.n + '. Your passport is saved in this browser only.' }));
    pass.appendChild(el('h2', { text: 'Continent stamps' }));
    var cont = el('div', { class: 'stamps' });
    Object.keys(CONT_STAMPS).forEach(function (k) {
      var s2 = st[k];
      cont.appendChild(el('a', { class: 'stamp' + (s2 ? ' got' : ''), href: '/quizzes/' + k + '/' }, [el('span', { class: 'stamp-icon', text: CONT_STAMPS[k][1] }), el('strong', { text: CONT_STAMPS[k][0] }), el('small', { text: s2 ? s2.score + '/10 · ' + s2.date : 'Score 8/10 to stamp' })]));
    });
    pass.appendChild(cont);
    var others = Object.keys(st).filter(function (k) { return !CONT_STAMPS[k]; });
    pass.appendChild(el('h2', { text: 'Country and state stamps' }));
    if (others.length) {
      var oc = el('div', { class: 'stamps' });
      others.sort(function (a, b) { return st[a].name.localeCompare(st[b].name); }).forEach(function (k) {
        oc.appendChild(el('a', { class: 'stamp got', href: st[k].href || '/countries/' }, [el('span', { class: 'stamp-icon', text: st[k].icon }), el('strong', { text: st[k].name }), el('small', { text: st[k].score + '/10 · ' + st[k].date })]));
      });
      pass.appendChild(oc);
    } else pass.appendChild(el('p', {}, [document.createTextNode('No country stamps yet. Score 8/10 or more on any '), el('a', { href: '/countries/', text: 'country quiz' }), document.createTextNode(' or US state quiz to collect one.')]));
    pass.appendChild(el('h2', { text: 'Badges' }));
    var bg = el('div', { class: 'badges' });
    BADGES.forEach(function (b) {
      bg.appendChild(el('div', { class: 'badge-tile' + (got[b[0]] ? ' got' : '') }, [el('span', { class: 'badge-icon', text: got[b[0]] ? b[1] : '🔒' }), el('strong', { text: b[2] }), el('small', { text: b[3] })]));
    });
    pass.appendChild(bg);
  }

  // Mobile nav toggle
  var t = document.querySelector('.nav-toggle');
  if (t) t.addEventListener('click', function () {
    var open = document.body.classList.toggle('nav-open');
    t.setAttribute('aria-expanded', open ? 'true' : 'false');
  });
})();
