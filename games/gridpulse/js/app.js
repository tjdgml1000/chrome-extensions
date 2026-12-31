/* ============================================================================
 * GridPulse — App controller (DOM, SVG board rendering, input, modes, storage)
 * ----------------------------------------------------------------------------
 * Depends on (loaded before this file):
 *   js/core.js      → window.GridPulseCore
 *   js/audio.js     → window.GridPulseAudio
 *   js/adAdapter.js → window.GridPulseAds
 *
 * Modes
 *   daily : one shared puzzle per UTC date (createDaily) + streak + share
 *   stage : endless stages (createStage) with saved progress
 *
 * localStorage keys (prefix gridpulse.v1.)
 *   muted (bool) · hintCredits (int) · stage (int) · bestStage (int)
 *   daily {lastDate, streak, best} · dailyRun {...} · stageRun {...} · stats {...}
 * ========================================================================== */
(function () {
  'use strict';

  var C = window.GridPulseCore;
  var A = window.GridPulseAudio;
  var Ads = window.GridPulseAds;
  var SVG_NS = 'http://www.w3.org/2000/svg';
  var PREFIX = 'gridpulse.v1.';
  var MAX_CREDITS = 5;
  var AUTO_MODAL_DELAY = 800;

  var el = {};
  var S = {
    mode: 'daily',
    puzzle: null,
    rots: null,
    moves: 0,
    hintsUsed: 0,
    elapsedMs: 0,
    runningSince: 0,
    timerStarted: false,
    completed: false,
    result: null,
    modal: null,
    adPlaying: false,
    todayStr: '',
    hintCredits: 1,
    dailySave: { lastDate: '', streak: 0, best: 0 },
    stage: 1,
    muted: false,
    platformMuted: false,
    boardEls: null,
    countdownId: 0,
    toastTimer: 0
  };

  var fx = { canvas: null, ctx: null, parts: [], raf: 0, dpr: 1 };
  var PALETTE = ['#2ee6ff', '#ffd84d', '#39f0a4', '#8b5cf6', '#ff9d3c', '#ffffff'];

  /* ------------------------------------------------------------- utilities */
  function $(id) { return document.getElementById(id); }
  function clampInt(v, lo, hi) {
    v = parseInt(v, 10);
    if (isNaN(v)) v = lo;
    return Math.max(lo, Math.min(hi, v));
  }
  function storeGet(key, fallback) {
    try {
      var raw = window.localStorage.getItem(PREFIX + key);
      if (raw === null || raw === undefined) return fallback;
      return JSON.parse(raw);
    } catch (e) { return fallback; }
  }
  function storeSet(key, value) {
    try { window.localStorage.setItem(PREFIX + key, JSON.stringify(value)); } catch (e) {}
  }
  function isValidRots(arr, len) {
    if (!Array.isArray(arr) || arr.length !== len) return false;
    for (var i = 0; i < arr.length; i++) {
      var v = arr[i];
      if (typeof v !== 'number' || v < 0 || v > 3 || Math.floor(v) !== v) return false;
    }
    return true;
  }
  function svgEl(tag, attrs) {
    var node = document.createElementNS(SVG_NS, tag);
    if (attrs) {
      for (var k in attrs) {
        if (Object.prototype.hasOwnProperty.call(attrs, k)) node.setAttribute(k, attrs[k]);
      }
    }
    return node;
  }

  /* ------------------------------------------------------------------ timer */
  function currentElapsed() {
    return S.elapsedMs + (S.runningSince ? Math.max(0, Date.now() - S.runningSince) : 0);
  }
  function startTimer() {
    if (S.completed || S.adPlaying || S.modal) return;
    S.timerStarted = true;
    if (!S.runningSince) S.runningSince = Date.now();
  }
  function pauseTimer() {
    if (S.runningSince) {
      S.elapsedMs += Math.max(0, Date.now() - S.runningSince);
      S.runningSince = 0;
    }
  }
  function resumeTimer() {
    if (S.timerStarted && !S.completed && !S.adPlaying && !S.modal && !document.hidden && !S.runningSince) {
      S.runningSince = Date.now();
    }
  }

  /* ------------------------------------------------------------------- toast */
  function toast(msg, ms) {
    if (!el.toast) return;
    el.toast.textContent = msg;
    el.toast.classList.add('show');
    clearTimeout(S.toastTimer);
    S.toastTimer = setTimeout(function () { el.toast.classList.remove('show'); }, ms || 2200);
  }

  /* ------------------------------------------------------------- particles */
  function fxResize() {
    if (!fx.canvas || !fx.ctx) return;
    fx.dpr = Math.min(2, window.devicePixelRatio || 1);
    fx.canvas.width = Math.max(1, Math.floor(window.innerWidth * fx.dpr));
    fx.canvas.height = Math.max(1, Math.floor(window.innerHeight * fx.dpr));
    fx.ctx.setTransform(fx.dpr, 0, 0, fx.dpr, 0, 0);
  }
  function fxKick() {
    if (!fx.raf) fx.raf = window.requestAnimationFrame(fxLoop);
  }
  function fxLoop() {
    var ctx = fx.ctx;
    if (!ctx) { fx.raf = 0; return; }
    var w = window.innerWidth, h = window.innerHeight;
    ctx.clearRect(0, 0, w, h);
    var alive = [];
    for (var i = 0; i < fx.parts.length; i++) {
      var p = fx.parts[i];
      p.vy += p.g;
      p.x += p.vx;
      p.y += p.vy;
      p.vx *= 0.992;
      p.rot += p.vr;
      p.life -= 1;
      if (p.life > 0 && p.y < h + 40) {
        alive.push(p);
        var a = Math.max(0, Math.min(1, p.life / p.maxLife));
        ctx.globalAlpha = a;
        ctx.fillStyle = p.color;
        if (p.shape === 'rect') {
          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.rotate(p.rot);
          ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.62);
          ctx.restore();
        } else {
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size * (0.35 + 0.55 * a), 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
    ctx.globalAlpha = 1;
    fx.parts = alive;
    if (alive.length) {
      fx.raf = window.requestAnimationFrame(fxLoop);
    } else {
      fx.raf = 0;
      ctx.clearRect(0, 0, w, h);
    }
  }
  function spawnBurst(x, y, count, speed, colors) {
    var cols = colors || PALETTE;
    for (var i = 0; i < count; i++) {
      var ang = Math.random() * Math.PI * 2;
      var spd = (0.3 + Math.random() * 0.7) * speed;
      var life = 26 + Math.floor(Math.random() * 24);
      fx.parts.push({
        x: x, y: y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - speed * 0.22,
        g: 0.07 + Math.random() * 0.06,
        life: life, maxLife: life,
        size: 3 + Math.random() * 4.5,
        color: cols[(Math.random() * cols.length) | 0],
        shape: Math.random() < 0.38 ? 'rect' : 'circle',
        rot: Math.random() * 6.28, vr: (Math.random() - 0.5) * 0.35
      });
    }
    fxKick();
  }
  function confetti() {
    var w = window.innerWidth, h = window.innerHeight;
    for (var i = 0; i < 150; i++) {
      var ang = -Math.PI / 2 + (Math.random() - 0.5) * 2.3;
      var spd = 5 + Math.random() * 10;
      var life = 55 + Math.floor(Math.random() * 45);
      fx.parts.push({
        x: w / 2 + (Math.random() - 0.5) * w * 0.55,
        y: h * 0.46 + (Math.random() - 0.5) * 40,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        g: 0.24,
        life: life, maxLife: life,
        size: 4 + Math.random() * 6,
        color: PALETTE[(Math.random() * PALETTE.length) | 0],
        shape: 'rect',
        rot: Math.random() * 6.28, vr: (Math.random() - 0.5) * 0.4
      });
    }
    fxKick();
  }

  /* ------------------------------------------------------------ board build */
  function buildDefs() {
    var defs = svgEl('defs');
    function grad(id, attrs, stops) {
      var g = svgEl('linearGradient', Object.assign({ id: id }, attrs));
      for (var i = 0; i < stops.length; i++) {
        g.appendChild(svgEl('stop', { offset: stops[i][0], 'stop-color': stops[i][1] }));
      }
      return g;
    }
    var radial = svgEl('radialGradient', { id: 'gpBulb', cx: '38%', cy: '32%', r: '75%' });
    radial.appendChild(svgEl('stop', { offset: '0%', 'stop-color': '#fffbe0' }));
    radial.appendChild(svgEl('stop', { offset: '45%', 'stop-color': '#ffe066' }));
    radial.appendChild(svgEl('stop', { offset: '100%', 'stop-color': '#ff9d3c' }));
    defs.appendChild(radial);
    defs.appendChild(grad('gpSource', { x1: '0', y1: '0', x2: '1', y2: '1' }, [
      ['0%', '#ffe680'], ['55%', '#ffc23d'], ['100%', '#ff8a2b']
    ]));
    return defs;
  }

  /** Pipe path(s) in the solved orientation (no rotation). viewBox unit = 100 per tile. */
  function buildPipeD(mask) {
    var edge = [[50, 0], [100, 50], [50, 100], [0, 50]]; // N E S W edge midpoints
    var dirs = [];
    for (var d = 0; d < 4; d++) if (mask & (1 << d)) dirs.push(d);
    var segs = [];
    var used = {};
    var rest = [];
    for (var i = 0; i < dirs.length; i++) {
      var d1 = dirs[i];
      if (used[d1]) continue;
      var opp = (d1 + 2) % 4;
      if ((mask & (1 << opp)) && !used[opp]) {
        // straight run through the centre
        segs.push('M' + edge[d1][0] + ' ' + edge[d1][1] + ' L' + edge[opp][0] + ' ' + edge[opp][1]);
        used[d1] = true;
        used[opp] = true;
      } else {
        rest.push(d1);
      }
    }
    if (rest.length === 2) {
      // adjacent pair -> one polyline with a rounded corner at the centre
      segs.push('M' + edge[rest[0]][0] + ' ' + edge[rest[0]][1] + ' L50 50 L' + edge[rest[1]][0] + ' ' + edge[rest[1]][1]);
    } else {
      for (var r = 0; r < rest.length; r++) {
        segs.push('M50 50 L' + edge[rest[r]][0] + ' ' + edge[rest[r]][1]);
      }
    }
    return segs.join(' ');
  }

  function buildBulbGlyph() {
    var g = svgEl('g', { 'class': 'bulb' });
    g.appendChild(svgEl('circle', { 'class': 'bulb-halo', cx: 50, cy: 50, r: 21 }));
    var rays = svgEl('g', { 'class': 'bulb-rays' });
    for (var k = 0; k < 8; k++) {
      var a = (k * Math.PI) / 4 + Math.PI / 8;
      var c = Math.cos(a), s = Math.sin(a);
      rays.appendChild(svgEl('line', {
        x1: (50 + c * 20).toFixed(1), y1: (50 + s * 20).toFixed(1),
        x2: (50 + c * 26).toFixed(1), y2: (50 + s * 26).toFixed(1)
      }));
    }
    g.appendChild(rays);
    g.appendChild(svgEl('circle', { 'class': 'bulb-ring', cx: 50, cy: 50, r: 16 }));
    g.appendChild(svgEl('circle', { 'class': 'bulb-orb', cx: 50, cy: 50, r: 12.5 }));
    g.appendChild(svgEl('circle', { 'class': 'bulb-shine', cx: 45.8, cy: 45.4, r: 3.6 }));
    return g;
  }

  function buildSourceGlyph() {
    var g = svgEl('g', { 'class': 'source-glyph' });
    g.appendChild(svgEl('circle', { 'class': 'src-ring', cx: 50, cy: 50, r: 22 }));
    g.appendChild(svgEl('circle', { 'class': 'src-core', cx: 50, cy: 50, r: 17, fill: 'url(#gpSource)' }));
    g.appendChild(svgEl('path', { 'class': 'src-bolt', d: 'M54 37.5 43 53h5.8L47 64l11-15.6h-5.9L54 37.5z' }));
    return g;
  }

  function buildRivets() {
    var g = svgEl('g', { 'class': 'rivets' });
    var pts = [[15, 15], [85, 15], [15, 85], [85, 85]];
    for (var i = 0; i < pts.length; i++) {
      g.appendChild(svgEl('circle', { 'class': 'rivet', cx: pts[i][0], cy: pts[i][1], r: 3.2 }));
    }
    return g;
  }

  function buildBoard() {
    var p = S.puzzle;
    var svg = el.board;
    while (svg.firstChild) svg.removeChild(svg.firstChild);
    var N = p.size;
    svg.setAttribute('viewBox', '0 0 ' + N * 100 + ' ' + N * 100);
    svg.appendChild(buildDefs());
    var tileEls = [];
    var rotGroups = [];
    for (var i = 0; i < p.tiles.length; i++) {
      var t = p.tiles[i];
      var r = Math.floor(i / N), c = i % N;
      var g = svgEl('g', {
        'class': 'tile' + (t.locked ? ' locked' : '') + (t.isSource ? ' source' : ''),
        'data-i': String(i),
        'data-r': String(r),
        'data-c': String(c),
        transform: 'translate(' + c * 100 + ',' + r * 100 + ')',
        tabindex: '0',
        role: 'button'
      });
      g.setAttribute('aria-label', 'Tile ' + (r + 1) + '-' + (c + 1) +
        (t.isSource ? ' power source' : t.isBulb ? ' bulb' : '') + (t.locked ? ' bolted' : ''));
      var body = svgEl('g', { 'class': 'tile-body' });
      body.appendChild(svgEl('rect', { 'class': 'tile-bg', x: 5, y: 5, width: 90, height: 90, rx: 18 }));
      var rot = svgEl('g', { 'class': 'tile-rot', transform: 'rotate(' + S.rots[i] * 90 + ' 50 50)' });
      var d = buildPipeD(t.shape);
      rot.appendChild(svgEl('path', { 'class': 'pipe', d: d }));
      rot.appendChild(svgEl('path', { 'class': 'pipe-hi', d: d }));
      rot.appendChild(svgEl('path', { 'class': 'pipe-flow', d: d }));
      body.appendChild(rot);
      if (t.isSource) body.appendChild(buildSourceGlyph());
      else if (t.isBulb) body.appendChild(buildBulbGlyph());
      else body.appendChild(svgEl('circle', { 'class': 'hub', cx: 50, cy: 50, r: 8 }));
      if (t.locked) body.appendChild(buildRivets());
      g.appendChild(body);
      svg.appendChild(g);
      tileEls.push(g);
      rotGroups.push(rot);
    }
    S.boardEls = { tileEls: tileEls, rotGroups: rotGroups, lit: new Uint8Array(p.tiles.length), powered: new Uint8Array(p.tiles.length) };
    updatePower();
  }

  function updatePower() {
    var p = S.puzzle, els = S.boardEls;
    var powered = C.energize(p, S.rots);
    var newlyLit = [];
    for (var i = 0; i < p.tiles.length; i++) {
      var on = !!powered[i];
      els.tileEls[i].classList.toggle('powered', on);
      if (p.tiles[i].isBulb) {
        els.tileEls[i].classList.toggle('lit', on);
        if (on && !els.lit[i]) newlyLit.push(i);
        els.lit[i] = on ? 1 : 0;
      }
    }
    els.powered = powered;
    return { powered: powered, newlyLit: newlyLit, lit: C.litBulbs(p, S.rots) };
  }

  function burstBulbs(indices) {
    for (var k = 0; k < indices.length && k < 4; k++) {
      var node = S.boardEls.tileEls[indices[k]];
      var rect = node.getBoundingClientRect();
      if (!rect.width) continue;
      spawnBurst(rect.left + rect.width / 2, rect.top + rect.height / 2, 12, 3.2, ['#ffd84d', '#ffe680', '#ff9d3c', '#ffffff']);
    }
  }

  /* -------------------------------------------------------------- layout fit */
  function fitBoard() {
    if (!el.boardArea) return;
    var rect = el.boardArea.getBoundingClientRect();
    var w = Math.max(120, rect.width - 4);
    var h = Math.max(120, rect.height - 2);
    var size = Math.floor(Math.min(w, h));
    el.boardWrap.style.width = size + 'px';
    el.boardWrap.style.height = size + 'px';
  }

  /* --------------------------------------------------------------- HUD / UI */
  function effectiveMuted() { return !!(S.muted || S.platformMuted); }

  function syncSoundButton() {
    var m = effectiveMuted();
    el.btnSound.classList.toggle('is-muted', m);
    el.btnSound.setAttribute('aria-pressed', String(!m));
    el.btnSound.setAttribute('aria-label', m ? 'Sound off' : 'Sound on');
    el.btnSound.title = m ? 'Sound off' : 'Sound on';
  }

  function displayedStreak() {
    if (!S.dailySave || !S.dailySave.lastDate) return 0;
    if (S.dailySave.lastDate === S.todayStr) return S.dailySave.streak;
    return C.effectiveStreak(S.dailySave, S.todayStr);
  }

  function updateHud() {
    var p = S.puzzle;
    if (!p) return;
    if (S.mode === 'daily') {
      el.chipTitle.textContent = 'Daily #' + p.dayNumber;
      el.chipTitle.title = 'Daily Pulse · ' + p.date + ' (UTC)';
      el.chipStreak.classList.remove('hidden');
      el.streakNum.textContent = String(displayedStreak());
      el.chipSize.textContent = p.size + '×' + p.size;
    } else {
      el.chipTitle.textContent = 'Stage ' + S.stage;
      el.chipTitle.title = 'Endless Stages';
      el.chipStreak.classList.add('hidden');
      el.chipSize.textContent = p.size + '×' + p.size;
    }
    el.statMoves.textContent = String(S.moves);
    el.statTime.textContent = C.formatTime(currentElapsed());
    if (S.hintCredits > 0) {
      el.hintCredits.textContent = String(S.hintCredits);
      el.hintCredits.classList.remove('hidden');
      el.hintAdTag.classList.add('hidden');
    } else {
      el.hintCredits.classList.add('hidden');
      el.hintAdTag.classList.remove('hidden');
    }
    el.btnSkip.classList.toggle('hidden', S.mode !== 'stage');
    if (S.mode === 'daily') {
      el.helper.textContent = 'Tap tiles to rotate · Connect the source to every bulb';
    } else if (S.stage <= 2) {
      el.helper.textContent = 'Tap a tile to rotate it 90° · Light every bulb';
    } else {
      el.helper.textContent = 'Bolted tiles can\'t rotate · Light every bulb';
    }
  }

  function updateAll() {
    updateHud();
    fitBoard();
  }

  /* --------------------------------------------------------------- run state */
  function resetRunState() {
    pauseTimer();
    S.moves = 0;
    S.hintsUsed = 0;
    S.elapsedMs = 0;
    S.runningSince = 0;
    S.timerStarted = false;
    S.completed = false;
    S.result = null;
  }

  function persistRun() {
    if (!S.puzzle) return;
    var data = {
      rots: Array.prototype.slice.call(S.rots),
      moves: S.moves,
      elapsedMs: Math.round(currentElapsed()),
      hintsUsed: S.hintsUsed,
      completed: S.completed
    };
    if (S.mode === 'daily') {
      data.date = S.todayStr;
      data.size = S.puzzle.size;
      storeSet('dailyRun', data);
    } else {
      data.stage = S.stage;
      data.size = S.puzzle.size;
      storeSet('stageRun', data);
    }
  }

  function loadDaily() {
    S.todayStr = C.todayUTCString();
    S.puzzle = C.createDaily(S.todayStr);
    resetRunState();
    var doneToday = !!(S.dailySave && S.dailySave.lastDate === S.todayStr && S.dailySave.streak > 0);
    var saved = storeGet('dailyRun', null);
    if (doneToday) {
      S.rots = C.solutionRots(S.puzzle);
      S.completed = true;
      if (saved && saved.date === S.todayStr && saved.completed) {
        S.moves = saved.moves | 0;
        S.elapsedMs = saved.elapsedMs || 0;
        S.hintsUsed = saved.hintsUsed | 0;
        S.result = { moves: S.moves, timeMs: Math.round(S.elapsedMs), hintsUsed: S.hintsUsed };
      } else {
        S.result = { moves: 0, timeMs: 0, hintsUsed: 0 };
      }
    } else if (saved && saved.date === S.todayStr && !saved.completed && isValidRots(saved.rots, S.puzzle.tiles.length)) {
      S.rots = saved.rots.slice();
      S.moves = saved.moves | 0;
      S.hintsUsed = saved.hintsUsed | 0;
      S.elapsedMs = saved.elapsedMs || 0;
      S.timerStarted = S.moves > 0 || S.hintsUsed > 0;
    } else {
      S.rots = C.initialRots(S.puzzle);
    }
    buildBoard();
    updateAll();
    if (doneToday) openDailyModal();
  }

  function loadStage(stage) {
    stage = Math.max(1, stage | 0);
    S.stage = stage;
    storeSet('stage', stage);
    S.puzzle = C.createStage(stage);
    resetRunState();
    var saved = storeGet('stageRun', null);
    if (saved && saved.stage === stage && !saved.completed && isValidRots(saved.rots, S.puzzle.tiles.length)) {
      S.rots = saved.rots.slice();
      S.moves = saved.moves | 0;
      S.hintsUsed = saved.hintsUsed | 0;
      S.elapsedMs = saved.elapsedMs || 0;
      S.timerStarted = S.moves > 0 || S.hintsUsed > 0;
    } else {
      S.rots = C.initialRots(S.puzzle);
    }
    buildBoard();
    updateAll();
    persistRun();
  }

  function switchMode(mode) {
    if (S.adPlaying) return;
    setModal(null);
    S.mode = mode === 'stage' ? 'stage' : 'daily';
    el.tabDaily.classList.toggle('is-active', S.mode === 'daily');
    el.tabStage.classList.toggle('is-active', S.mode === 'stage');
    el.tabDaily.setAttribute('aria-selected', String(S.mode === 'daily'));
    el.tabStage.setAttribute('aria-selected', String(S.mode === 'stage'));
    if (S.mode === 'daily') loadDaily(); else loadStage(S.stage);
    Ads.gameplayStart();
  }

  /* ------------------------------------------------------------- tile events */
  function denyTile(i) {
    var node = S.boardEls.tileEls[i];
    if (!node) return;
    A.unlock();
    A.play('deny');
    node.classList.remove('denied');
    void node.getBoundingClientRect();
    node.classList.add('denied');
    setTimeout(function () { node.classList.remove('denied'); }, 330);
  }

  function rotateTile(i, steps, fromHint) {
    if (!S.puzzle || S.completed) return false;
    var t = S.puzzle.tiles[i];
    if (!t) return false;
    if (t.locked || t.isSource) { denyTile(i); return false; }
    if (S.adPlaying || S.modal) return false;
    if (!fromHint) S.moves++;
    startTimer();
    S.rots[i] = (S.rots[i] + steps) % 4;
    S.boardEls.rotGroups[i].setAttribute('transform', 'rotate(' + S.rots[i] * 90 + ' 50 50)');
    A.unlock();
    A.play(fromHint ? 'hint' : 'tick', S.rots[i]);
    var res = updatePower();
    if (res.newlyLit.length) {
      A.play('light', res.newlyLit.length);
      burstBulbs(res.newlyLit);
    }
    updateHud();
    persistRun();
    if (C.isSolved(S.puzzle, S.rots)) completePuzzle();
    return true;
  }

  function pulseTile(i) {
    var node = S.boardEls.tileEls[i];
    if (!node) return;
    node.classList.add('hinted');
    setTimeout(function () { node.classList.remove('hinted'); }, 1100);
  }

  function onBoardActivate(i) {
    if (!S.puzzle || S.completed || S.adPlaying || S.modal) return;
    if (i < 0 || i >= S.puzzle.tiles.length) return;
    rotateTile(i, 1, false);
  }

  function tileIndexFromEvent(ev) {
    var node = ev.target;
    while (node && node !== el.board) {
      if (node.getAttribute && node.getAttribute('data-i') !== null && node.classList && node.classList.contains('tile')) {
        return parseInt(node.getAttribute('data-i'), 10);
      }
      node = node.parentNode;
    }
    return -1;
  }

  /* --------------------------------------------------------------- completion */
  function bumpStat(key) {
    var s = storeGet('stats', {});
    if (!s || typeof s !== 'object') s = {};
    s[key] = (s[key] | 0) + 1;
    storeSet('stats', s);
    return s;
  }

  function completePuzzle() {
    if (S.completed) return;
    S.completed = true;
    pauseTimer();
    S.result = { moves: S.moves, timeMs: Math.round(S.elapsedMs), hintsUsed: S.hintsUsed };
    if (S.boardEls) {
      for (var i = 0; i < S.boardEls.tileEls.length; i++) S.boardEls.tileEls[i].classList.add('win');
    }
    A.play('fanfare');
    confetti();
    Ads.happytime();
    S.hintCredits = Math.min(MAX_CREDITS, S.hintCredits + 1);
    storeSet('hintCredits', S.hintCredits);

    if (S.mode === 'daily') {
      var prev = S.dailySave || { lastDate: '', streak: 0, best: 0 };
      var streak = C.nextStreak(prev, S.todayStr);
      S.dailySave = { lastDate: S.todayStr, streak: streak, best: Math.max(prev.best || 0, streak) };
      storeSet('daily', S.dailySave);
      bumpStat('dailySolved');
      persistRun();
      updateHud();
      var myPuzzle = S.puzzle;
      setTimeout(function () {
        if (S.mode === 'daily' && S.completed && S.puzzle === myPuzzle && !S.adPlaying) openDailyModal();
      }, AUTO_MODAL_DELAY);
    } else {
      Ads.notifyStageCleared();
      storeSet('bestStage', Math.max(storeGet('bestStage', 1) | 0, S.stage));
      bumpStat('stagesCleared');
      persistRun();
      updateHud();
      var st = S.stage;
      var pz = S.puzzle;
      setTimeout(function () {
        if (S.mode === 'stage' && S.completed && S.stage === st && S.puzzle === pz && !S.adPlaying) openStageModal();
      }, AUTO_MODAL_DELAY);
    }
  }

  /* ------------------------------------------------------------------ modals */
  function setModal(name) {
    S.modal = name || null;
    var show = !!S.modal;
    el.overlay.classList.toggle('hidden', !show);
    el.modalHelp.classList.toggle('hidden', S.modal !== 'help');
    el.modalDaily.classList.toggle('hidden', S.modal !== 'daily');
    el.modalStage.classList.toggle('hidden', S.modal !== 'stage');
    if (show) {
      pauseTimer();
      Ads.gameplayStop();
    } else {
      resumeTimer();
    }
    if (S.modal === 'daily') startCountdown(); else stopCountdown();
  }

  function renderShareGrid() {
    var p = S.puzzle;
    el.shareGrid.innerHTML = '';
    el.shareGrid.style.gridTemplateColumns = 'repeat(' + p.size + ', 13px)';
    for (var i = 0; i < p.tiles.length; i++) {
      var t = p.tiles[i];
      var cell = document.createElement('span');
      cell.className = 'sg ' + (t.locked ? 'sg-lock' : t.isSource ? 'sg-src' : t.isBulb ? 'sg-bulb' : 'sg-free');
      el.shareGrid.appendChild(cell);
    }
  }

  function openDailyModal() {
    var p = S.puzzle;
    var res = S.result || { moves: S.moves, timeMs: Math.round(currentElapsed()), hintsUsed: S.hintsUsed };
    el.dailySub.textContent = 'Daily #' + p.dayNumber + ' · ' + p.date;
    el.dailyMoves.textContent = String(res.moves);
    el.dailyTime.textContent = C.formatTime(res.timeMs);
    el.dailyStreak.textContent = String(S.dailySave.streak || 1);
    renderShareGrid();
    updateCountdown();
    setModal('daily');
  }

  function openStageModal() {
    var p = S.puzzle;
    var res = S.result || { moves: S.moves, timeMs: Math.round(currentElapsed()), hintsUsed: S.hintsUsed };
    el.stageSub.textContent = 'Stage ' + p.stage + ' · ' + p.size + '×' + p.size;
    el.stageMoves.textContent = String(res.moves);
    el.stageTime.textContent = C.formatTime(res.timeMs);
    el.stageHints.textContent = String(res.hintsUsed);
    setModal('stage');
  }

  function startCountdown() {
    stopCountdown();
    S.countdownId = setInterval(updateCountdown, 1000);
  }
  function stopCountdown() {
    if (S.countdownId) { clearInterval(S.countdownId); S.countdownId = 0; }
  }
  function updateCountdown() {
    var ms = C.msUntilNextDaily();
    var total = Math.max(0, Math.floor(ms / 1000));
    var hh = Math.floor(total / 3600);
    var mm = Math.floor((total % 3600) / 60);
    var ss = total % 60;
    function p2(n) { return n < 10 ? '0' + n : '' + n; }
    el.dailyNext.textContent = 'Next Daily in ' + p2(hh) + ':' + p2(mm) + ':' + p2(ss);
  }

  /* ----------------------------------------------------------------- actions */
  function onHint() {
    if (!S.puzzle || S.completed || S.adPlaying || S.modal) return;
    if (C.isSolved(S.puzzle, S.rots)) return;
    if (S.hintCredits > 0) {
      S.hintCredits--;
      storeSet('hintCredits', S.hintCredits);
      A.play('click');
      if (applyHint()) toast('Free hint used · ' + S.hintCredits + ' credit' + (S.hintCredits === 1 ? '' : 's') + ' left');
      updateHud();
    } else {
      A.play('click');
      Ads.showRewarded('hint').then(function (r) {
        if (r.granted) {
          if (applyHint()) toast('Hint unlocked — keep it going!');
          updateHud();
        } else {
          toast('No ad available right now — try again later, or clear a puzzle to earn a free hint');
        }
      });
    }
  }

  function applyHint() {
    if (!S.puzzle || S.completed) return false;
    var h = C.hint(S.puzzle, S.rots);
    if (!h) return false;
    S.hintsUsed++;
    startTimer();
    A.unlock();
    rotateTile(h.index, h.steps, true);
    pulseTile(h.index);
    persistRun();
    updateHud();
    return true;
  }

  function onSkip() {
    if (S.mode !== 'stage' || S.completed || S.adPlaying || S.modal) return;
    A.play('click');
    Ads.showRewarded('stage_skip').then(function (r) {
      if (r.granted) {
        toast('Stage skipped');
        loadStage(S.stage + 1);
        Ads.gameplayStart();
      } else {
        toast('No ad available right now — keep puzzling!');
      }
    });
  }

  function onReset() {
    if (!S.puzzle || S.adPlaying || S.modal || S.completed) return;
    S.rots = C.initialRots(S.puzzle);
    S.moves = 0;
    S.hintsUsed = 0;
    S.elapsedMs = 0;
    S.runningSince = 0;
    S.timerStarted = false;
    buildBoard();
    A.unlock();
    A.play('reset');
    updateHud();
    persistRun();
    toast('Board reset');
  }

  function onNextStage() {
    if (S.mode !== 'stage' || !S.completed) return;
    var next = S.stage + 1;
    A.play('click');
    setModal(null);
    Ads.gameplayStop();
    Ads.showInterstitial('stage_clear').then(function () {
      loadStage(next);
      Ads.gameplayStart();
    });
  }

  function onReplayStage() {
    if (S.mode !== 'stage') return;
    A.play('click');
    setModal(null);
    loadStage(S.stage);
    Ads.gameplayStart();
  }

  function copyToClipboard(text) {
    return new Promise(function (resolve) {
      var settled = false;
      function finish(ok) { if (!settled) { settled = true; resolve(ok); } }
      try {
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(text).then(function () { finish(true); }, function () { finish(legacyCopy(text)); });
          return;
        }
      } catch (e) {}
      finish(legacyCopy(text));
    });
  }
  function legacyCopy(text) {
    try {
      var ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.top = '-1000px';
      ta.style.left = '0';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.focus();
      ta.select();
      ta.setSelectionRange(0, text.length);
      var ok = document.execCommand('copy');
      document.body.removeChild(ta);
      return !!ok;
    } catch (e) { return false; }
  }

  function onShareClick() {
    if (!S.puzzle) return;
    var res = S.result || { moves: S.moves, timeMs: Math.round(currentElapsed()), hintsUsed: S.hintsUsed };
    var streak = (S.dailySave && S.dailySave.lastDate === S.todayStr) ? S.dailySave.streak : 0;
    var text = C.shareText(S.puzzle, { moves: res.moves, timeMs: res.timeMs, hintsUsed: res.hintsUsed, streak: streak });
    copyToClipboard(text).then(function (ok) {
      A.play('click');
      toast(ok ? 'Result copied to clipboard!' : 'Copy failed — please select the text manually');
    });
  }

  function toggleSound() {
    S.muted = !S.muted;
    storeSet('muted', S.muted);
    A.setMuted(effectiveMuted());
    if (!effectiveMuted()) {
      A.unlock();
      A.play('click');
    }
    syncSoundButton();
    toast(effectiveMuted() ? 'Sound off' : 'Sound on', 1200);
  }

  /* ------------------------------------------------------------- ad lifecycle */
  function onAdStart(type, placement) {
    S.adPlaying = true;
    pauseTimer();
    A.setAdDucked(true);
    el.curtainTitle.textContent = type === 'rewarded' ? 'REWARDED AD' : 'AD BREAK';
    el.adCurtain.classList.remove('hidden');
    Ads.gameplayStop();
  }
  function onAdEnd(type, placement, result) {
    S.adPlaying = false;
    A.setAdDucked(false);
    el.adCurtain.classList.add('hidden');
    if (!S.completed && !S.modal) {
      resumeTimer();
      Ads.gameplayStart();
    }
  }

  /* --------------------------------------------------------------- DOM wiring */
  function cacheDom() {
    el.stage = $('stage');
    el.boardArea = $('boardArea');
    el.boardWrap = $('boardWrap');
    el.board = $('board');
    el.helper = $('helper');
    el.tabDaily = $('tabDaily');
    el.tabStage = $('tabStage');
    el.btnSound = $('btnSound');
    el.btnHelp = $('btnHelp');
    el.chipTitle = $('chipTitle');
    el.chipStreak = $('chipStreak');
    el.streakNum = $('streakNum');
    el.chipSize = $('chipSize');
    el.statMoves = $('statMoves');
    el.statTime = $('statTime');
    el.btnHint = $('btnHint');
    el.hintCredits = $('hintCredits');
    el.hintAdTag = $('hintAdTag');
    el.btnSkip = $('btnSkip');
    el.btnReset = $('btnReset');
    el.fx = $('fx');
    el.toast = $('toast');
    el.adCurtain = $('adCurtain');
    el.curtainTitle = $('curtainTitle');
    el.overlay = $('overlay');
    el.modalHelp = $('modalHelp');
    el.modalDaily = $('modalDaily');
    el.modalStage = $('modalStage');
    el.btnHelpClose = $('btnHelpClose');
    el.btnHelpClose2 = $('btnHelpClose2');
    el.dailySub = $('dailySub');
    el.dailyMoves = $('dailyMoves');
    el.dailyTime = $('dailyTime');
    el.dailyStreak = $('dailyStreak');
    el.dailyNext = $('dailyNext');
    el.shareGrid = $('shareGrid');
    el.btnShare = $('btnShare');
    el.btnDailyToStage = $('btnDailyToStage');
    el.stageSub = $('stageSub');
    el.stageMoves = $('stageMoves');
    el.stageTime = $('stageTime');
    el.stageHints = $('stageHints');
    el.btnNextStage = $('btnNextStage');
    el.btnReplay = $('btnReplay');
  }

  function openHelp() {
    if (S.adPlaying) return;
    A.unlock();
    A.play('click');
    setModal('help');
  }
  function closeHelp() {
    if (S.modal !== 'help') return;
    setModal(null);
  }

  function bindEvents() {
    el.tabDaily.addEventListener('click', function () {
      if (S.adPlaying || S.modal) return;
      if (S.mode === 'daily') return;
      A.unlock();
      A.play('click');
      switchMode('daily');
    });
    el.tabStage.addEventListener('click', function () {
      if (S.adPlaying || S.modal) return;
      if (S.mode === 'stage') return;
      A.unlock();
      A.play('click');
      switchMode('stage');
    });
    el.btnSound.addEventListener('click', toggleSound);
    el.btnHelp.addEventListener('click', openHelp);
    el.btnHelpClose.addEventListener('click', closeHelp);
    el.btnHelpClose2.addEventListener('click', closeHelp);
    el.overlay.addEventListener('click', function (ev) {
      if (ev.target === el.overlay && S.modal === 'help') closeHelp();
    });

    el.board.addEventListener('click', function (ev) {
      var i = tileIndexFromEvent(ev);
      if (i >= 0) onBoardActivate(i);
    });
    el.board.addEventListener('keydown', function (ev) {
      if (ev.key !== 'Enter' && ev.key !== ' ') return;
      var i = tileIndexFromEvent(ev);
      if (i >= 0) {
        ev.preventDefault();
        onBoardActivate(i);
      }
    });

    el.btnHint.addEventListener('click', onHint);
    el.btnSkip.addEventListener('click', onSkip);
    el.btnReset.addEventListener('click', onReset);
    el.btnShare.addEventListener('click', onShareClick);
    el.btnDailyToStage.addEventListener('click', function () {
      A.play('click');
      switchMode('stage');
    });
    el.btnNextStage.addEventListener('click', onNextStage);
    el.btnReplay.addEventListener('click', onReplayStage);

    window.addEventListener('resize', function () { fitBoard(); fxResize(); });
    window.addEventListener('orientationchange', function () { setTimeout(function () { fitBoard(); fxResize(); }, 120); });
    document.addEventListener('visibilitychange', function () {
      if (document.hidden) pauseTimer(); else resumeTimer();
    });
    document.addEventListener('keydown', function (ev) {
      if (ev.key === 'Escape' && S.modal === 'help') closeHelp();
    });

    if (typeof ResizeObserver !== 'undefined') {
      try {
        var ro = new ResizeObserver(function () { fitBoard(); });
        ro.observe(el.boardArea);
      } catch (e) {}
    }

    setInterval(function () {
      if (S.runningSince) el.statTime.textContent = C.formatTime(currentElapsed());
    }, 250);
  }

  /* -------------------------------------------------------------------- init */
  function init() {
    cacheDom();
    fx.canvas = el.fx;
    fx.ctx = fx.canvas ? fx.canvas.getContext('2d') : null;
    fxResize();

    S.todayStr = C.todayUTCString();
    S.muted = !!storeGet('muted', false);
    A.setMuted(effectiveMuted());
    syncSoundButton();

    var ds = storeGet('daily', null);
    if (ds && typeof ds === 'object' && typeof ds.lastDate === 'string' && typeof ds.streak === 'number') {
      S.dailySave = { lastDate: ds.lastDate, streak: ds.streak | 0, best: ds.best | 0 };
    }
    S.hintCredits = clampInt(storeGet('hintCredits', 1), 0, MAX_CREDITS);
    S.stage = Math.max(1, parseInt(storeGet('stage', 1), 10) || 1);

    bindEvents();
    fitBoard();

    Ads.init({
      onAdStart: onAdStart,
      onAdEnd: onAdEnd,
      onPlatformMuteChange: function (m) {
        S.platformMuted = !!m;
        A.setMuted(effectiveMuted());
        syncSoundButton();
      }
    }).then(function () {
      var dailyDone = !!(S.dailySave.lastDate === S.todayStr && S.dailySave.streak > 0);
      var initialMode = dailyDone ? 'stage' : 'daily';
      switchMode(initialMode);
      Ads.notifyGameReady();
      document.documentElement.classList.add('ready');
    }).catch(function () {
      // Even if a portal SDK misbehaves, the game must stay playable.
      switchMode(S.dailySave.lastDate === S.todayStr ? 'stage' : 'daily');
      Ads.notifyGameReady();
      document.documentElement.classList.add('ready');
    });
  }

  /* -------------------------------------------------- QA / E2E debug surface */
  window.GridPulse = {
    version: '1.0.0',
    getState: function () {
      return {
        mode: S.mode,
        modal: S.modal,
        completed: S.completed,
        adPlaying: S.adPlaying,
        size: S.puzzle ? S.puzzle.size : 0,
        stage: S.stage,
        rots: S.rots ? Array.prototype.slice.call(S.rots) : [],
        moves: S.moves,
        hintsUsed: S.hintsUsed,
        elapsedMs: Math.round(currentElapsed()),
        running: !!S.runningSince,
        hintCredits: S.hintCredits,
        muted: S.muted,
        platformMuted: !!S.platformMuted,
        dailySave: Object.assign({}, S.dailySave),
        today: S.todayStr,
        provider: Ads.getProvider(),
        locked: S.puzzle ? S.puzzle.tiles.map(function (t) { return !!t.locked; }) : [],
        bulbs: S.puzzle ? S.puzzle.bulbs.slice() : []
      };
    },
    getPuzzle: function () { return S.puzzle; },
    getResult: function () { return S.result; },
    audio: A,
    ads: Ads,
    core: C
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
