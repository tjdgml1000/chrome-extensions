/* ============================================================================
 * NexMerge — App (DOM controller)
 * ----------------------------------------------------------------------------
 *   js/core.js      -> window.NexMergeCore   (pure game logic)
 *   js/audio.js     -> window.NexMergeAudio  (procedural Web Audio SFX)
 *   js/adAdapter.js -> window.NexMergeAds    (portal ads + local mock)
 *   js/app.js       -> this file             (rendering, input, modes, storage)
 *
 * Input: touch swipe · mouse drag · Arrow keys · WASD.
 * Storage: localStorage under "nexmerge.v1.*" (meta, daily run, endless run).
 * ========================================================================== */
(function () {
  'use strict';

  var C = window.NexMergeCore;
  var A = window.NexMergeAudio;
  var Ads = window.NexMergeAds;

  var PREFIX = 'nexmerge.v1.';
  var SWIPE_MIN = 22; // px of travel before a drag/swipe becomes a move

  /* One simple glyph per core tier (tier index = log2(value) - 1). */
  var GLYPHS = [
    '<circle cx="24" cy="24" r="10"/>',
    '<circle cx="15" cy="24" r="6.5"/><circle cx="33" cy="24" r="6.5"/>',
    '<path d="M24 5c6 8 11 13.4 11 19.4A11 11 0 0 1 13 24.4C13 18.4 18 13 24 5z"/>',
    '<path d="M24 3l5 16 16 5-16 5-5 16-5-16-16-5 16-5 5-16z"/>',
    '<path d="M24 6 44 40H4L24 6z"/>',
    '<path d="M24 4 42 14v20L24 44 6 34V14L24 4z"/>',
    '<path d="M24 3 45 24 24 45 3 24 24 3z"/>',
    '<path d="M25 3c2 8 12 12 12 24a13 13 0 0 1-26 0c0-5 2-8 5-11 0 5 2 7 4 8-1-8 2-15 5-21z"/>',
    '<path d="M27 3 9 27h10l-2 18 20-26H26l1-16z"/>',
    '<path d="M24 3l6 14 15 1.6-11.4 10 3.4 14.8L24 35.4 11 43.4l3.4-14.8L3 18.6 18 17 24 3z"/>',
    '<path d="M6 36 4 14l11 9 9-14 9 14 11-9-2 22H6z"/>',
    '<circle cx="24" cy="24" r="6"/><path d="M24 6c10 0 17 8 17 18s-7 18-17 18S7 34 7 24 14 6 24 6zm0 4c-8 0-13 6-13 14s5 14 13 14 13-6 13-14-5-14-13-14z" opacity=".5"/>',
    '<path d="M24 3 43 13.5v21L24 45 5 34.5v-21L24 3zm0 7L11 17.2v13.6L24 38l13-7.2V17.2L24 10z"/><circle cx="24" cy="24" r="4.5"/>',
    '<path d="M24 8a16 16 0 1 1 0 32 16 16 0 0 1 0-32zm0 5a11 11 0 1 0 0 22 11 11 0 0 0 0-22z"/><circle cx="24" cy="24" r="5"/>'
  ];
  var HUES = [200, 186, 168, 148, 126, 100, 70, 48, 28, 10, 335, 288, 265, 250, 235, 220, 205];

  var el = {};
  var S = {
    mode: 'daily',
    daily: null,
    game: null,
    meta: null,
    modal: null,
    adPlaying: false,
    muted: false,
    platformMuted: false,
    theme: 'dark',
    todayStr: '',
    toastTimer: null,
    countdownId: null,
    busy: false,
    pointer: null,
    lastResult: null,
    shareText: '',
    dailyDismissed: null,
    runStartBest: 0,
    lastNewBest: false,
    cells: []
  };

  /* ------------------------------------------------------------------ utils */
  function $(id) { return document.getElementById(id); }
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
  function defaultMeta() {
    return {
      v: 1, bestEndless: 0, bestTile: 0, bestCombo: 0,
      streak: 0, lastCompletedDate: null,
      muted: false, theme: 'dark', mode: 'daily', seenHelp: false
    };
  }
  function loadMeta() {
    var m = storeGet('meta', null);
    var d = defaultMeta();
    if (m && typeof m === 'object') {
      Object.keys(d).forEach(function (k) { if (m[k] !== undefined && m[k] !== null) d[k] = m[k]; });
    }
    if (typeof d.bestEndless !== 'number' || d.bestEndless < 0) d.bestEndless = 0;
    if (typeof d.bestTile !== 'number' || d.bestTile < 0) d.bestTile = 0;
    if (typeof d.streak !== 'number' || d.streak < 0) d.streak = 0;
    if (d.theme !== 'light') d.theme = 'dark';
    if (d.mode !== 'endless') d.mode = 'daily';
    S.meta = d;
  }
  function persistMeta() { storeSet('meta', S.meta); }
  function effectiveMuted() { return !!(S.muted || S.platformMuted); }

  function toast(msg, ms) {
    if (!el.toast) return;
    el.toast.textContent = msg;
    el.toast.classList.add('show');
    if (S.toastTimer) clearTimeout(S.toastTimer);
    S.toastTimer = setTimeout(function () { el.toast.classList.remove('show'); }, ms || 2200);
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
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      var ok = document.execCommand('copy');
      document.body.removeChild(ta);
      return !!ok;
    } catch (e) { return false; }
  }

  /* ------------------------------------------------------------- particles fx */
  var fx = { canvas: null, ctx: null, dpr: 1, parts: [], raf: 0, last: 0 };
  function fxInit() {
    fx.canvas = $('fx');
    fx.ctx = fx.canvas.getContext('2d');
    fxResize();
  }
  function fxResize() {
    if (!fx.canvas) return;
    fx.dpr = Math.min(2, window.devicePixelRatio || 1);
    fx.canvas.width = Math.max(1, Math.floor(window.innerWidth * fx.dpr));
    fx.canvas.height = Math.max(1, Math.floor(window.innerHeight * fx.dpr));
  }
  function fxKick() {
    if (!fx.raf) { fx.last = 0; fx.raf = window.requestAnimationFrame(fxLoop); }
  }
  function fxLoop(ts) {
    var dt = fx.last ? Math.min(50, ts - fx.last) : 16;
    fx.last = ts;
    var c = fx.ctx;
    if (!c) { fx.raf = 0; return; }
    c.setTransform(fx.dpr, 0, 0, fx.dpr, 0, 0);
    c.clearRect(0, 0, window.innerWidth, window.innerHeight);
    for (var i = fx.parts.length - 1; i >= 0; i--) {
      var p = fx.parts[i];
      var step = dt / 16;
      p.vy += p.g * step;
      p.x += p.vx * step;
      p.y += p.vy * step;
      p.vx *= 0.985;
      if (p.rot !== undefined) p.rot += (p.vr || 0) * step;
      p.life -= dt;
      if (p.life <= 0 || p.y > window.innerHeight + 40) { fx.parts.splice(i, 1); continue; }
      c.globalAlpha = Math.max(0, Math.min(1, p.life / p.fade));
      c.fillStyle = p.color;
      if (p.shape === 'sq') {
        c.save();
        c.translate(p.x, p.y);
        c.rotate(p.rot || 0);
        c.fillRect(-p.r, -p.r * 0.6, p.r * 2, p.r * 1.2);
        c.restore();
      } else {
        c.beginPath();
        c.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        c.fill();
      }
    }
    c.globalAlpha = 1;
    if (fx.parts.length) {
      fx.raf = window.requestAnimationFrame(fxLoop);
    } else {
      fx.raf = 0;
      c.clearRect(0, 0, window.innerWidth, window.innerHeight);
    }
  }
  function burstAt(x, y, hue, count) {
    for (var i = 0; i < count; i++) {
      var a = Math.random() * Math.PI * 2;
      var sp = 1 + Math.random() * 4.6;
      fx.parts.push({
        x: x, y: y,
        vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 1.3,
        g: 0.14, r: 1.6 + Math.random() * 2.6,
        color: 'hsl(' + (hue + (Math.random() * 30 - 15)).toFixed(0) + ' 95% ' + (58 + Math.random() * 18).toFixed(0) + '%)',
        life: 420 + Math.random() * 260, fade: 620, shape: 'dot'
      });
    }
    fxKick();
  }
  function confetti(n) {
    var cols = ['#ff5cc8', '#3fe6ff', '#ffd45c', '#b07cff', '#3df0b0', '#ff9a5c'];
    var w = window.innerWidth, h = window.innerHeight;
    for (var i = 0; i < (n || 70); i++) {
      fx.parts.push({
        x: Math.random() * w, y: -12 - Math.random() * h * 0.25,
        vx: (Math.random() - 0.5) * 3.2, vy: 1.6 + Math.random() * 3.2,
        g: 0.05, r: 2.4 + Math.random() * 3.2,
        color: cols[i % cols.length],
        life: 1500 + Math.random() * 700, fade: 2200, shape: 'sq',
        rot: Math.random() * 6, vr: (Math.random() - 0.5) * 0.3
      });
    }
    fxKick();
  }

  /* ------------------------------------------------------------------ board */
  function buildBoard() {
    el.board.innerHTML = '';
    S.cells = [];
    for (var i = 0; i < C.CELLS; i++) {
      var cell = document.createElement('div');
      cell.className = 'cell';
      cell.dataset.i = String(i);
      el.board.appendChild(cell);
      S.cells.push(cell);
    }
  }
  function fitBoard() {
    if (!el.board || !S.cells || !S.cells.length) return;
    var w = S.cells[0].getBoundingClientRect().width;
    if (w > 0) el.board.style.setProperty('--cell', w.toFixed(2) + 'px');
  }
  function hueForValue(v) {
    var idx = Math.min(HUES.length - 1, Math.max(0, C.tierOf(v) - 1));
    return HUES[idx];
  }
  function glyphFor(v) {
    var idx = Math.min(GLYPHS.length - 1, Math.max(0, C.tierOf(v) - 1));
    return GLYPHS[idx];
  }
  function createTile(v, extraClass) {
    var t = document.createElement('div');
    t.className = 'tile' + (extraClass ? ' ' + extraClass : '');
    t.dataset.v = String(v);
    t.dataset.len = String(String(v).length);
    t.innerHTML = '<span class="tile-icon" aria-hidden="true"><svg viewBox="0 0 48 48">' + glyphFor(v) + '</svg></span>' +
      '<span class="tile-num">' + v + '</span>';
    return t;
  }
  function renderBoard(opts) {
    opts = opts || {};
    var g = S.game;
    if (!g) return;
    var mergedAt = opts.mergedAt || {};
    for (var i = 0; i < C.CELLS; i++) {
      var cell = S.cells[i];
      cell.innerHTML = '';
      var v = g.board[i];
      if (!v) continue;
      var cls = '';
      if (!opts.noAnim) {
        if (opts.spawnAt === i) cls = 'is-new';
        else if (mergedAt[i]) cls = 'is-merged';
      }
      cell.appendChild(createTile(v, cls));
    }
    fitBoard();
  }

  /** Slide ghosts + merge particles + pop classes for a completed move. */
  function animateMove(res) {
    var boardRect = el.board.getBoundingClientRect();
    var rects = S.cells.map(function (c) {
      var r = c.getBoundingClientRect();
      return { x: r.left - boardRect.left, y: r.top - boardRect.top, w: r.width, h: r.height };
    });
    var merged = {};
    for (var m = 0; m < res.merges.length; m++) merged[res.merges[m].to] = true;
    renderBoard({ spawnAt: res.spawn ? res.spawn.i : -1, mergedAt: merged });

    if (rects[0] && rects[0].w > 0) {
      for (var s = 0; s < res.slides.length; s++) {
        var sl = res.slides[s];
        if (sl.from === sl.to) continue;
        var a = rects[sl.from], b = rects[sl.to];
        var ghost = createTile(sl.value, 'ghost');
        ghost.style.left = a.x + 'px';
        ghost.style.top = a.y + 'px';
        ghost.style.width = a.w + 'px';
        ghost.style.height = a.h + 'px';
        el.board.appendChild(ghost);
        (function (gh, dx, dy) {
          window.requestAnimationFrame(function () {
            window.requestAnimationFrame(function () {
              gh.style.transform = 'translate(' + dx + 'px,' + dy + 'px)';
            });
          });
          setTimeout(function () { if (gh.parentNode) gh.parentNode.removeChild(gh); }, 190);
        })(ghost, b.x - a.x, b.y - a.y);
      }
      for (var k = 0; k < res.merges.length; k++) {
        var mg = res.merges[k];
        var rc = rects[mg.to];
        burstAt(boardRect.left + rc.x + rc.w / 2, boardRect.top + rc.y + rc.h / 2, hueForValue(mg.value), 9 + Math.min(8, C.tierOf(mg.value)));
      }
    }
  }

  function showComboBurst(mult) {
    if (!el.comboBurst) return;
    el.comboBurst.textContent = '×' + mult + ' COMBO';
    el.comboBurst.classList.remove('show');
    void el.comboBurst.offsetWidth;
    el.comboBurst.classList.add('show');
  }
  function denyMove() {
    if (!el.board) return;
    el.board.classList.remove('denied');
    void el.board.offsetWidth;
    el.board.classList.add('denied');
    setTimeout(function () { el.board.classList.remove('denied'); }, 260);
  }

  /* ------------------------------------------------------------- HUD / chrome */
  function syncSoundButton() {
    if (!el.btnSound) return;
    var m = effectiveMuted();
    el.btnSound.setAttribute('aria-pressed', m ? 'false' : 'true');
    el.btnSound.setAttribute('aria-label', m ? 'Sound off' : 'Sound on');
  }
  function applyTheme() {
    document.documentElement.setAttribute('data-theme', S.theme);
    if (el.btnTheme) el.btnTheme.setAttribute('aria-pressed', S.theme === 'light' ? 'true' : 'false');
    var tc = document.querySelector('meta[name="theme-color"]');
    if (tc) tc.setAttribute('content', S.theme === 'light' ? '#e9ecf9' : '#070611');
  }
  function syncTabs() {
    var isDaily = S.mode === 'daily';
    el.tabDaily.classList.toggle('is-active', isDaily);
    el.tabDaily.setAttribute('aria-selected', isDaily ? 'true' : 'false');
    el.tabEndless.classList.toggle('is-active', !isDaily);
    el.tabEndless.setAttribute('aria-selected', isDaily ? 'false' : 'true');
  }

  function updateHud() {
    var g = S.game;
    if (!g) return;
    el.statScore.textContent = C.formatNum(g.score);
    el.statMoves.textContent = String(g.moves);

    if (S.mode === 'daily') {
      el.chipTitle.textContent = 'Daily #' + S.daily.dayNumber;
      el.chipStreak.classList.remove('hidden');
      el.chipGoal.classList.remove('hidden');
      el.chipBest.classList.add('hidden');
      el.streakNum.textContent = String(C.effectiveStreak(S.meta, S.todayStr));
      el.goalNum.textContent = C.formatNum(S.daily.target);
      el.chipGoal.classList.toggle('is-done', g.maxTile >= S.daily.target);
      el.statComboWrap.classList.add('hidden');

      el.btnUndo.classList.add('hidden');
      el.btnShuffle.classList.add('hidden');
      el.btnNew.classList.remove('hidden');
      el.newLabel.textContent = g.status === 'won' ? 'Result' : 'Restart';
    } else {
      el.chipTitle.textContent = 'Endless';
      el.chipStreak.classList.add('hidden');
      el.chipGoal.classList.add('hidden');
      el.chipBest.classList.remove('hidden');
      el.bestNum.textContent = C.formatNum(Math.max(S.meta.bestEndless || 0, g.score || 0));
      el.statComboWrap.classList.remove('hidden');
      var mult = C.comboMultiplier(g);
      el.statCombo.textContent = '×' + mult;
      el.statComboWrap.classList.toggle('is-hot', g.combo >= 2);

      el.btnUndo.classList.remove('hidden');
      el.btnShuffle.classList.remove('hidden');
      el.btnUndo.classList.toggle('is-spent', g.undoUsed >= 1);
      el.btnShuffle.classList.toggle('is-spent', g.shuffleUsed >= 1);
      el.undoLeft.textContent = g.undoUsed >= 1 ? '0' : '1';
      el.shuffleLeft.textContent = g.shuffleUsed >= 1 ? '0' : '1';
      el.btnNew.classList.remove('hidden');
      el.newLabel.textContent = 'New Game';
    }
  }

  function saveRun() {
    if (!S.game) return;
    if (S.mode === 'daily') {
      storeSet('daily', { date: S.todayStr, game: C.cloneGame(S.game) });
    } else {
      storeSet('endless', { game: C.cloneGame(S.game), startBest: S.runStartBest || 0 });
    }
  }

  /* ------------------------------------------------------------- game lifecycle */
  function newEndlessSeed() {
    return 'endless-' + Date.now().toString(36) + '-' + Math.floor(Math.random() * 0x7fffffff).toString(36);
  }
  function newEndlessGame() {
    return C.createGame({ mode: 'endless', seed: newEndlessSeed() });
  }

  /**
   * Load a mode from storage (resuming a saved run) or start a fresh one.
   * opts: { resume:boolean, autoModal:boolean }
   */
  function loadMode(mode, opts) {
    opts = opts || {};
    S.mode = mode === 'endless' ? 'endless' : 'daily';
    S.meta.mode = S.mode;
    persistMeta();
    S.lastNewBest = false;

    if (S.mode === 'daily') {
      S.daily = C.dailyConfig(S.todayStr);
      var saved = storeGet('daily', null);
      var storedResult = storeGet('dailyResult', null);
      S.lastResult = (storedResult && storedResult.date === S.todayStr) ? storedResult : null;
      if (opts.resume !== false && saved && saved.date === S.todayStr && C.isValidGame(saved.game, 'daily', S.daily)) {
        S.game = saved.game;
      } else {
        S.game = C.createGame({ mode: 'daily', seed: S.daily.seed, daily: S.daily });
        S.lastResult = null;
        storeSet('daily', { date: S.todayStr, game: C.cloneGame(S.game) });
      }
    } else {
      var savedE = storeGet('endless', null);
      if (opts.resume !== false && savedE && C.isValidGame(savedE.game, 'endless') && savedE.game.status === 'playing') {
        S.game = savedE.game;
        S.runStartBest = typeof savedE.startBest === 'number' ? savedE.startBest : (S.meta.bestEndless || 0);
      } else {
        S.game = newEndlessGame();
        S.runStartBest = S.meta.bestEndless || 0;
        storeSet('endless', { game: C.cloneGame(S.game), startBest: S.runStartBest });
      }
    }
    S.shareText = '';
    syncTabs();
    setModal(null);
    renderBoard({});
    updateHud();

    if (opts.autoModal !== false) {
      if (S.mode === 'daily' && S.game.status === 'won' && S.dailyDismissed !== S.todayStr) openDailyModal();
      else if (S.game.status === 'over') openOverModal();
    }
  }

  function switchMode(mode) {
    if (mode !== 'daily' && mode !== 'endless') return;
    if (mode === S.mode) return;
    setModal(null);
    loadMode(mode, { resume: true, autoModal: true });
    Ads.gameplayStart();
  }

  function startNewEndless() {
    setModal(null);
    S.game = newEndlessGame();
    S.runStartBest = S.meta.bestEndless || 0;
    S.lastNewBest = false;
    storeSet('endless', { game: C.cloneGame(S.game), startBest: S.runStartBest });
    renderBoard({});
    updateHud();
    A.play('start');
    toast('New Endless run — chain merges for combo!', 1800);
    Ads.gameplayStart();
  }

  function restartDaily() {
    setModal(null);
    S.daily = C.dailyConfig(S.todayStr);
    S.game = C.createGame({ mode: 'daily', seed: S.daily.seed, daily: S.daily });
    storeSet('daily', { date: S.todayStr, game: C.cloneGame(S.game) });
    renderBoard({});
    updateHud();
    A.play('start');
    toast('Daily restarted', 1400);
    Ads.gameplayStart();
  }

  /* ------------------------------------------------------------------ moves */
  function applyMoveDir(dir) {
    if (!S.game || S.adPlaying || S.modal) return false;
    if (S.game.status !== 'playing') return false;
    var res = C.applyMove(S.game, dir);
    if (!res.moved) {
      A.play('deny');
      denyMove();
      return false;
    }

    if (res.merges.length) {
      var top = 0;
      for (var i = 0; i < res.merges.length; i++) if (res.merges[i].value > top) top = res.merges[i].value;
      A.play('merge', C.tierOf(top));
      if (res.multiplier >= 2 && S.mode === 'endless') A.play('combo', res.multiplier);
    } else {
      A.play('slide');
    }
    animateMove(res);
    if (S.mode === 'endless' && res.multiplier >= 2) showComboBurst(res.multiplier);

    if (S.mode === 'endless') {
      if (S.game.score > (S.meta.bestEndless || 0)) S.meta.bestEndless = S.game.score;
      if (S.game.maxTile > (S.meta.bestTile || 0)) S.meta.bestTile = S.game.maxTile;
      if (S.game.bestCombo > (S.meta.bestCombo || 0)) S.meta.bestCombo = S.game.bestCombo;
      persistMeta();
    }
    updateHud();
    saveRun();

    if (res.milestone && S.mode === 'endless') {
      A.play('milestone');
      confetti(80);
      toast('2048 CORE! Keep the combo alive', 2500);
    }
    if (res.status === 'won') onDailyWon();
    else if (res.status === 'over') onGameOver();
    return true;
  }

  function onDailyWon() {
    var streak = C.nextStreak(S.meta, S.todayStr);
    S.meta.streak = streak;
    S.meta.lastCompletedDate = S.todayStr;
    persistMeta();
    var r = {
      dayNumber: S.daily.dayNumber, date: S.todayStr, won: true,
      score: S.game.score, moves: S.game.moves, maxTile: S.game.maxTile,
      target: S.daily.target, streak: streak
    };
    S.lastResult = r;
    S.shareText = C.shareText(r);
    storeSet('dailyResult', r);
    Ads.notifyRunFinished();
    Ads.happytime();
    saveRun();
    updateHud();
    A.play('fanfare');
    confetti(90);
    setTimeout(function () {
      if (S.mode === 'daily' && S.game && S.game.status === 'won' && !S.modal) openDailyModal();
    }, 420);
  }

  function onGameOver() {
    var g = S.game;
    if (!g) return;
    Ads.notifyRunFinished();
    if (g.mode === 'endless') {
      S.lastNewBest = g.score > (S.runStartBest || 0);
      if (g.score > (S.meta.bestEndless || 0)) S.meta.bestEndless = g.score;
      if (g.maxTile > (S.meta.bestTile || 0)) S.meta.bestTile = g.maxTile;
      if (g.bestCombo > (S.meta.bestCombo || 0)) S.meta.bestCombo = g.bestCombo;
      persistMeta();
    }
    saveRun();
    updateHud();
    A.play('over');
    var modeAtOver = S.mode;
    setTimeout(function () {
      if (S.mode === modeAtOver && S.game && S.game.status === 'over' && !S.modal) openOverModal();
    }, 380);
  }

  /* ------------------------------------------------------------------ modals */
  function setModal(name) {
    S.modal = name || null;
    var map = { help: el.modalHelp, daily: el.modalDaily, over: el.modalOver };
    Object.keys(map).forEach(function (k) {
      if (map[k]) map[k].classList.toggle('hidden', k !== S.modal);
    });
    if (el.overlay) el.overlay.classList.toggle('hidden', !S.modal);
    if (S.modal !== 'daily') stopCountdown();
  }
  function closeModal() {
    if (S.modal === 'daily') S.dailyDismissed = S.todayStr;
    setModal(null);
  }

  function currentDailyResult() {
    if (S.lastResult && S.lastResult.date === S.todayStr) return S.lastResult;
    var saved = storeGet('dailyResult', null);
    if (saved && saved.date === S.todayStr) {
      S.lastResult = saved;
      return saved;
    }
    var g = S.game || { status: 'playing', score: 0, moves: 0, maxTile: 0 };
    var r = {
      dayNumber: S.daily ? S.daily.dayNumber : 1, date: S.todayStr, won: g.status === 'won',
      score: g.score, moves: g.moves, maxTile: g.maxTile,
      target: S.daily ? S.daily.target : 256,
      streak: C.effectiveStreak(S.meta, S.todayStr)
    };
    S.lastResult = r;
    return r;
  }

  function renderShareRow(maxTileValue) {
    el.shareRow.innerHTML = '';
    for (var i = 0; i < C.SHARE_MILESTONES.length; i++) {
      var m = C.SHARE_MILESTONES[i];
      var sq = document.createElement('span');
      sq.className = 'sq ' + ((maxTileValue || 0) >= m ? ('sq-' + m) : 'sq-off');
      sq.dataset.m = String(m);
      el.shareRow.appendChild(sq);
    }
  }

  function openDailyModal() {
    var r = currentDailyResult();
    el.dailySub.textContent = 'Daily #' + S.daily.dayNumber + ' · ' + S.daily.date;
    el.dailyScore.textContent = C.formatNum(r.score);
    el.dailyMoves.textContent = String(r.moves);
    el.dailyStreak.textContent = String(r.streak || 1);
    renderShareRow(r.maxTile);
    updateCountdown();
    setModal('daily');
    startCountdown();
  }

  function openOverModal() {
    var g = S.game;
    if (!g) return;
    var isDaily = g.mode === 'daily';
    el.overTitle.textContent = 'Out of Moves!';
    el.overSub.textContent = isDaily
      ? ('Daily #' + S.daily.dayNumber + ' · Reach ' + S.daily.target + ' to complete')
      : 'Endless Combo · 5×5';
    el.overScore.textContent = C.formatNum(g.score);
    el.overTile.textContent = C.formatNum(g.maxTile);
    el.overMoves.textContent = String(g.moves);

    if (isDaily) {
      el.overBestWrap.classList.add('hidden');
      el.newBest.classList.add('hidden');
      el.rescueBox.classList.add('hidden');
      el.btnPlayAgain.textContent = 'Restart Daily';
      el.btnOverToDaily.textContent = 'Play Endless';
      el.btnOverToDaily.classList.remove('hidden');
    } else {
      el.overBestWrap.classList.remove('hidden');
      el.overBest.textContent = C.formatNum(S.meta.bestEndless || 0);
      el.newBest.classList.toggle('hidden', !S.lastNewBest);
      el.rescueBox.classList.remove('hidden');
      el.btnPlayAgain.textContent = 'Play Again';
      el.btnOverToDaily.textContent = 'Daily';
      var canUndo = g.undoUsed < 1 && !!g.prev;
      var canShuffle = g.shuffleUsed < 1;
      el.btnAdUndo.disabled = !canUndo;
      el.btnAdShuffle.disabled = !canShuffle;
      el.adUndoNote.textContent = g.undoUsed >= 1 ? 'Used this run' : (g.prev ? '1 per run' : 'No move yet');
      el.adShuffleNote.textContent = g.shuffleUsed >= 1 ? 'Used this run' : '1 per run';
      if (!canUndo && !canShuffle) el.rescueBox.classList.add('hidden');
    }
    setModal('over');
  }

  function openHelp() {
    setModal('help');
  }

  /* ------------------------------------------------------------- daily countdown */
  function updateCountdown() {
    if (!el.dailyNext) return;
    var ms = Math.max(0, C.msUntilNextDaily());
    var total = Math.floor(ms / 1000);
    var h = Math.floor(total / 3600);
    var m = Math.floor((total % 3600) / 60);
    var s = total % 60;
    function p2(n) { return n < 10 ? '0' + n : '' + n; }
    el.dailyNext.textContent = 'Next Daily in ' + p2(h) + ':' + p2(m) + ':' + p2(s);
  }
  function startCountdown() {
    stopCountdown();
    S.countdownId = setInterval(updateCountdown, 1000);
  }
  function stopCountdown() {
    if (S.countdownId) { clearInterval(S.countdownId); S.countdownId = null; }
  }

  /* ------------------------------------------------------- rewarded rescue flow */
  function requestUndo(placement) {
    if (S.adPlaying || S.busy) return;
    var g = S.game;
    if (!g || g.mode !== 'endless') return;
    if (g.undoUsed >= 1) { A.play('deny'); toast('Undo already used this run', 1600); return; }
    if (!g.prev) { A.play('deny'); toast('No move to undo yet', 1600); return; }
    S.busy = true;
    Ads.showRewarded(placement || 'undo').then(function (r) {
      S.busy = false;
      if (!r.granted) {
        A.play('deny');
        toast(r.result === 'busy' ? 'Ad is already playing' : 'Finish the ad to get the reward', 1800);
        return;
      }
      if (C.undo(g)) {
        A.play('undo');
        setModal(null);
        renderBoard({ noAnim: true });
        updateHud();
        saveRun();
        toast('Move undone — back in the run!', 1800);
        Ads.gameplayStart();
      }
    });
  }

  function requestShuffle(placement) {
    if (S.adPlaying || S.busy) return;
    var g = S.game;
    if (!g || g.mode !== 'endless') return;
    if (g.shuffleUsed >= 1) { A.play('deny'); toast('Shuffle already used this run', 1600); return; }
    S.busy = true;
    Ads.showRewarded(placement || 'shuffle').then(function (r) {
      S.busy = false;
      if (!r.granted) {
        A.play('deny');
        toast(r.result === 'busy' ? 'Ad is already playing' : 'Finish the ad to get the reward', 1800);
        return;
      }
      if (C.shuffle(g)) {
        A.play('shuffle');
        setModal(null);
        renderBoard({ noAnim: true });
        updateHud();
        saveRun();
        toast('Board shuffled — new moves open!', 1800);
        Ads.gameplayStart();
      } else {
        A.play('deny');
        toast('No shuffle possible on this board', 1800);
      }
    });
  }

  /* ------------------------------------------------------------------- actions */
  function onShareClick() {
    var r = currentDailyResult();
    var text = C.shareText(r);
    S.shareText = text;
    copyToClipboard(text).then(function (ok) {
      A.play('click');
      toast(ok ? 'Result copied to clipboard!' : 'Copy failed — select the text manually');
    });
  }

  function toggleSound() {
    S.muted = !S.muted;
    S.meta.muted = S.muted;
    persistMeta();
    A.setMuted(effectiveMuted());
    if (!effectiveMuted()) {
      A.unlock();
      A.play('click');
    }
    syncSoundButton();
    toast(effectiveMuted() ? 'Sound off' : 'Sound on', 1200);
  }

  function toggleTheme() {
    S.theme = S.theme === 'dark' ? 'light' : 'dark';
    S.meta.theme = S.theme;
    persistMeta();
    applyTheme();
    A.play('click');
    toast(S.theme === 'dark' ? 'Dark theme' : 'Light theme', 1200);
  }

  function onNewClick() {
    if (S.busy) return;
    if (S.mode === 'daily') {
      if (S.game && S.game.status === 'won') { A.play('click'); openDailyModal(); return; }
      A.play('click');
      restartDaily();
      return;
    }
    A.play('click');
    if (S.game && S.game.status === 'over') {
      // natural break: interstitial gate (every 2nd finished run) then new run
      S.busy = true;
      Ads.showInterstitial('game_over').then(function () {
        S.busy = false;
        startNewEndless();
      });
    } else {
      startNewEndless();
    }
  }

  function onPlayAgain() {
    if (S.busy) return;
    A.play('click');
    if (S.mode === 'daily') {
      restartDaily();
    } else {
      if (S.game && S.game.status === 'over') {
        S.busy = true;
        Ads.showInterstitial('game_over').then(function () {
          S.busy = false;
          startNewEndless();
        });
      } else {
        startNewEndless();
      }
    }
  }

  /* ----------------------------------------------------------------- ad hooks */
  function onAdStart(type, placement) {
    S.adPlaying = true;
    A.setAdDucked(true);
    el.curtainTitle.textContent = type === 'rewarded' ? 'REWARDED AD' : 'AD BREAK';
    el.curtainSub.textContent = type === 'rewarded'
      ? (placement === 'undo' ? 'Finish the ad to undo your last move' : placement === 'shuffle' ? 'Finish the ad to shuffle the board' : 'Finish the ad to claim your reward')
      : 'Game paused — back in a moment';
    el.adCurtain.classList.remove('hidden');
    Ads.gameplayStop();
  }
  function onAdEnd(type, placement, result) {
    S.adPlaying = false;
    A.setAdDucked(false);
    el.adCurtain.classList.add('hidden');
    if (!S.modal) Ads.gameplayStart();
  }

  /* -------------------------------------------------------------------- input */
  function onPointerDown(ev) {
    if (S.modal || S.adPlaying) return;
    if (ev.pointerType === 'mouse' && ev.button !== undefined && ev.button !== 0) return;
    A.unlock();
    S.pointer = { id: ev.pointerId, x: ev.clientX, y: ev.clientY };
  }
  function finishPointer(ev) {
    if (!S.pointer) return;
    if (ev.pointerId !== undefined && ev.pointerId !== S.pointer.id) return;
    var p = S.pointer;
    S.pointer = null;
    var dx = ev.clientX - p.x, dy = ev.clientY - p.y;
    var adx = Math.abs(dx), ady = Math.abs(dy);
    if (Math.max(adx, ady) < SWIPE_MIN) return;
    var dir = adx >= ady ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up');
    applyMoveDir(dir);
  }
  function onPointerMove(ev) {
    if (!S.pointer) return;
    if (ev.pointerId !== undefined && ev.pointerId !== S.pointer.id) return;
    var dx = ev.clientX - S.pointer.x, dy = ev.clientY - S.pointer.y;
    var adx = Math.abs(dx), ady = Math.abs(dy);
    if (Math.max(adx, ady) < SWIPE_MIN) return;
    // threshold crossed mid-drag: fire immediately (snappy on touch)
    var dir = adx >= ady ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up');
    S.pointer = null;
    applyMoveDir(dir);
  }
  function onPointerUp(ev) { finishPointer(ev); }
  function onPointerCancel() { S.pointer = null; }

  function onKeyDown(ev) {
    if (ev.defaultPrevented || ev.altKey || ev.ctrlKey || ev.metaKey) return;
    var k = ev.key;
    if (k === 'Escape') {
      if (S.modal) { A.play('click'); closeModal(); }
      return;
    }
    if (S.modal) return;
    var dir = null;
    if (k === 'ArrowUp' || k === 'w' || k === 'W') dir = 'up';
    else if (k === 'ArrowDown' || k === 's' || k === 'S') dir = 'down';
    else if (k === 'ArrowLeft' || k === 'a' || k === 'A') dir = 'left';
    else if (k === 'ArrowRight' || k === 'd' || k === 'D') dir = 'right';
    if (!dir) return;
    ev.preventDefault();
    A.unlock();
    applyMoveDir(dir);
  }

  /* ----------------------------------------------------------------- DOM wiring */
  function cacheDom() {
    ['topbar', 'tabDaily', 'tabEndless', 'btnTheme', 'btnSound', 'btnHelp',
      'hud', 'chipTitle', 'chipStreak', 'streakNum', 'chipGoal', 'goalNum', 'chipBest', 'bestNum',
      'statScore', 'statComboWrap', 'statCombo', 'statMoves',
      'stage', 'boardArea', 'boardWrap', 'board', 'comboBurst', 'helper',
      'actions', 'btnUndo', 'btnShuffle', 'btnNew', 'newLabel', 'undoLeft', 'shuffleLeft',
      'fx', 'toast', 'adCurtain', 'curtainTitle', 'curtainSub', 'overlay',
      'modalHelp', 'btnHelpClose', 'btnHelpClose2',
      'modalDaily', 'btnDailyClose', 'dailyTitle', 'dailySub', 'dailyScore', 'dailyMoves', 'dailyStreak',
      'shareRow', 'dailyNext', 'btnShare', 'btnDailyToEndless',
      'modalOver', 'btnOverClose', 'overTitle', 'overSub', 'newBest', 'overScore', 'overBestWrap', 'overBest',
      'overTile', 'overMoves', 'rescueBox', 'btnAdUndo', 'btnAdShuffle', 'adUndoNote', 'adShuffleNote',
      'btnPlayAgain', 'btnOverToDaily'
    ].forEach(function (id) { el[id] = $(id); });
  }

  function bindEvents() {
    el.tabDaily.addEventListener('click', function () { A.play('click'); switchMode('daily'); });
    el.tabEndless.addEventListener('click', function () { A.play('click'); switchMode('endless'); });
    el.btnTheme.addEventListener('click', toggleTheme);
    el.btnSound.addEventListener('click', toggleSound);
    el.btnHelp.addEventListener('click', function () { A.play('click'); openHelp(); });
    el.btnHelpClose.addEventListener('click', function () { A.play('click'); closeModal(); });
    el.btnHelpClose2.addEventListener('click', function () { A.play('click'); closeModal(); });

    el.btnDailyClose.addEventListener('click', function () { A.play('click'); closeModal(); });
    el.btnShare.addEventListener('click', onShareClick);
    el.btnDailyToEndless.addEventListener('click', function () { A.play('click'); switchMode('endless'); });

    el.btnOverClose.addEventListener('click', function () { A.play('click'); closeModal(); });
    el.btnPlayAgain.addEventListener('click', onPlayAgain);
    el.btnOverToDaily.addEventListener('click', function () {
      A.play('click');
      switchMode(S.mode === 'daily' ? 'endless' : 'daily');
    });

    el.btnUndo.addEventListener('click', function () { A.play('click'); requestUndo('undo'); });
    el.btnShuffle.addEventListener('click', function () { A.play('click'); requestShuffle('shuffle'); });
    el.btnAdUndo.addEventListener('click', function () { A.play('click'); requestUndo('undo'); });
    el.btnAdShuffle.addEventListener('click', function () { A.play('click'); requestShuffle('shuffle'); });
    el.btnNew.addEventListener('click', onNewClick);

    el.overlay.addEventListener('click', function (ev) {
      if (ev.target === el.overlay) closeModal();
    });

    // pointer / touch / drag input on the board
    el.boardWrap.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', onPointerCancel);
    el.boardWrap.addEventListener('contextmenu', function (ev) { ev.preventDefault(); });

    document.addEventListener('keydown', onKeyDown);

    window.addEventListener('resize', function () { fitBoard(); fxResize(); });
    window.addEventListener('orientationchange', function () { setTimeout(function () { fitBoard(); fxResize(); }, 120); });
    if (window.ResizeObserver) {
      try { new ResizeObserver(function () { fitBoard(); }).observe(el.board); } catch (e) {}
    }
    document.addEventListener('visibilitychange', function () {
      if (document.hidden) saveRun();
      else Ads.gameplayStart();
    });
    window.addEventListener('pagehide', saveRun);

    setInterval(function () {
      var nowStr = C.todayUTCString();
      if (nowStr !== S.todayStr) {
        S.todayStr = nowStr;
        S.lastResult = null;
        S.shareText = '';
        S.dailyDismissed = null;
        if (S.mode === 'daily') {
          loadMode('daily', { resume: false, autoModal: true });
          toast('A new Daily Challenge is live!', 2400);
        } else {
          updateHud();
        }
      }
      if (S.modal === 'daily') updateCountdown();
    }, 1000);
  }

  /* --------------------------------------------------------------------- init */
  function init() {
    cacheDom();
    S.todayStr = C.todayUTCString();
    loadMeta();
    S.muted = !!S.meta.muted;
    S.theme = S.meta.theme === 'light' ? 'light' : 'dark';
    applyTheme();
    syncSoundButton();
    A.setMuted(effectiveMuted());
    fxInit();
    buildBoard();
    bindEvents();

    Ads.init({
      onAdStart: onAdStart,
      onAdEnd: onAdEnd,
      onPlatformMuteChange: function (m) {
        S.platformMuted = !!m;
        A.setMuted(effectiveMuted());
        syncSoundButton();
      }
    }).then(function () {
      // Adopt the portal's initial mute setting (e.g. CrazyGames muteAudio).
      S.platformMuted = !!(Ads.getState && Ads.getState().platformMuteAudio);
      A.setMuted(effectiveMuted());
      syncSoundButton();
      var startMode = S.meta.mode === 'endless' ? 'endless' : 'daily';
      loadMode(startMode, { resume: true, autoModal: true });
      Ads.notifyGameReady();
      Ads.gameplayStart();
      document.documentElement.classList.add('ready');
      if (!S.meta.seenHelp) {
        S.meta.seenHelp = true;
        persistMeta();
        setTimeout(function () {
          if (!S.modal) toast('Swipe or press arrow keys to merge equal cores', 3200);
        }, 300);
      }
    }).catch(function () {
      // Even if a portal SDK misbehaves, keep the game playable.
      try {
        loadMode(S.meta.mode === 'endless' ? 'endless' : 'daily', { resume: true, autoModal: true });
        document.documentElement.classList.add('ready');
      } catch (e) {}
    });
  }

  /* ------------------------------------------------------------- QA / test API */
  window.NexMerge = {
    getState: function () {
      var g = S.game || {};
      return {
        mode: S.mode,
        board: (g.board || []).slice(),
        score: g.score || 0,
        combo: g.combo || 0,
        bestCombo: g.bestCombo || 0,
        comboMult: C.comboMultiplier(g),
        moves: g.moves || 0,
        merges: g.merges || 0,
        maxTile: g.maxTile || 0,
        status: g.status || null,
        spawnIndex: g.spawnIndex || 0,
        undoUsed: g.undoUsed || 0,
        shuffleUsed: g.shuffleUsed || 0,
        hasUndo: !!g.prev,
        seed: g.seed || null,
        provider: Ads.getProvider(),
        muted: effectiveMuted(),
        theme: S.theme,
        modal: S.modal,
        today: S.todayStr,
        streak: C.effectiveStreak(S.meta || {}, S.todayStr),
        bestEndless: (S.meta || {}).bestEndless || 0,
        bestTile: (S.meta || {}).bestTile || 0,
        daily: S.daily ? { date: S.daily.date, dayNumber: S.daily.dayNumber, target: S.daily.target, seed: S.daily.seed } : null,
        shareText: S.shareText || ''
      };
    },
    getGame: function () { return C.cloneGame(S.game); },
    getDaily: function () { return S.daily ? Object.assign({}, S.daily) : null; },
    getResult: function () { return S.lastResult ? Object.assign({}, S.lastResult) : null; },
    getShareText: function () { return C.shareText(currentDailyResult()); },
    getAdsState: function () { return Ads.getState(); },
    audio: A
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
