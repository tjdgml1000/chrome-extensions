/* ============================================================================
 * NexMerge — Core (pure logic, no DOM)
 * ----------------------------------------------------------------------------
 * A 5x5 "energy core" merge puzzle (2048-style) with two modes:
 *
 *   daily     One board + one spawn sequence for the whole world per UTC day
 *             (seed = "nexmerge-daily-YYYY-MM-DD"). Reach the day's target core
 *             (256 on Mon-Thu, 512 on Fri-Sun) to complete the Daily and grow
 *             the streak. Score multiplier is always x1 (fair comparison).
 *   endless   Fresh random seed every run. Consecutive MERGING moves build a
 *             combo multiplier up to x8. When stuck, one rewarded-ad Undo and
 *             one rewarded-ad Shuffle are available per run.
 *
 * Board model
 *   game.board : flat array of 25 numbers (row-major). 0 = empty, else a
 *                power of two (2, 4, 8, ... up to MAX_TILE).
 *   game.prev  : snapshot of the position BEFORE the last valid move (undo).
 *
 * Determinism
 *   Every random value is a pure function of (seed, spawnIndex / attempt):
 *     value of spawn n = 2 (90%) or 4 (10%) from hash(seed + "|v" + n)
 *     cell  of spawn n = floor(rand(seed + "|p" + n) * emptyCount)
 *   Nothing depends on Math.random() or the wall clock once a game exists,
 *   so a Daily game is identical for every player and every reload.
 * ========================================================================== */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.NexMergeCore = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  var VERSION = '1.0.0';
  var SIZE = 5;
  var CELLS = SIZE * SIZE;
  var DAY_MS = 86400000;
  var MAX_TILE = 131072;        // tiles at/above this never merge further
  var MAX_COMBO_MULT = 8;       // endless combo multiplier cap
  var MILESTONE = 2048;         // celebration milestone in Endless
  var EPOCH_UTC = Date.UTC(2026, 0, 1); // Daily #1 = 2026-01-01
  var DIRS = ['up', 'right', 'down', 'left'];
  var SHARE_MILESTONES = [64, 128, 256, 512, 1024, 2048];

  /* ------------------------------------------------------------------ RNG */
  function xmur3(str) {
    var h = 1779033703 ^ str.length;
    for (var i = 0; i < str.length; i++) {
      h = Math.imul(h ^ str.charCodeAt(i), 3432918353);
      h = (h << 13) | (h >>> 19);
    }
    return function () {
      h = Math.imul(h ^ (h >>> 16), 2246822507);
      h = Math.imul(h ^ (h >>> 13), 3266489909);
      h ^= h >>> 16;
      return h >>> 0;
    };
  }
  function hashStr(str) {
    return xmur3(String(str))() >>> 0;
  }
  function mulberry32(a) {
    a |= 0;
    return function () {
      a = (a + 0x6d2b79f5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  /** Deterministic uniform [0,1) from a seed string + tag. */
  function unitRand(seed, tag) {
    return mulberry32(hashStr(String(seed) + '|' + tag))();
  }

  /* ------------------------------------------------------------- date utils */
  function pad2(n) { return n < 10 ? '0' + n : '' + n; }
  function dateToUTCString(d) {
    return d.getUTCFullYear() + '-' + pad2(d.getUTCMonth() + 1) + '-' + pad2(d.getUTCDate());
  }
  function todayUTCString(nowMs) {
    return dateToUTCString(new Date(nowMs === undefined ? Date.now() : nowMs));
  }
  function parseUTCDate(s) {
    var p = String(s).split('-');
    return new Date(Date.UTC(+p[0], +p[1] - 1, +p[2]));
  }
  function addDaysUTC(dateStr, n) {
    var d = parseUTCDate(dateStr);
    d.setUTCDate(d.getUTCDate() + n);
    return dateToUTCString(d);
  }
  function dayDiff(fromStr, toStr) {
    return Math.round((parseUTCDate(toStr).getTime() - parseUTCDate(fromStr).getTime()) / DAY_MS);
  }
  function dayNumber(dateStr) {
    return Math.floor((parseUTCDate(dateStr).getTime() - EPOCH_UTC) / DAY_MS) + 1;
  }
  function msUntilNextDaily(nowMs) {
    nowMs = nowMs === undefined ? Date.now() : nowMs;
    var d = new Date(nowMs);
    var next = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() + 1);
    return next - nowMs;
  }
  /** Daily configuration: Mon-Thu target 256, Fri-Sun target 512 (UTC weekday). */
  function dailyConfig(dateStr) {
    dateStr = dateStr || todayUTCString();
    var dow = parseUTCDate(dateStr).getUTCDay(); // 0 Sun .. 6 Sat
    var target = (dow === 0 || dow === 5 || dow === 6) ? 512 : 256;
    return {
      mode: 'daily',
      date: dateStr,
      dayNumber: dayNumber(dateStr),
      seed: 'nexmerge-daily-' + dateStr,
      size: SIZE,
      target: target,
      startTiles: 2
    };
  }

  /* ------------------------------------------------------------ streak logic */
  function nextStreak(meta, todayStr) {
    meta = meta || {};
    var prev = meta.lastCompletedDate || null;
    var streak = meta.streak || 0;
    if (prev === todayStr) return streak > 0 ? streak : 1;
    if (prev && dayDiff(prev, todayStr) === 1) return streak + 1;
    return 1;
  }
  function effectiveStreak(meta, todayStr) {
    meta = meta || {};
    var prev = meta.lastCompletedDate || null;
    if (!prev || !meta.streak) return 0;
    var diff = dayDiff(prev, todayStr);
    return (diff === 0 || diff === 1) ? meta.streak : 0;
  }

  /* ----------------------------------------------------------- board helpers */
  function maxTile(game) {
    var m = 0, b = game.board;
    for (var i = 0; i < b.length; i++) if (b[i] > m) m = b[i];
    return m;
  }
  function emptyCount(game) {
    var n = 0, b = game.board;
    for (var i = 0; i < b.length; i++) if (!b[i]) n++;
    return n;
  }
  function hasMoves(game) {
    var b = game.board, n = game.size || SIZE, r, c, i;
    for (i = 0; i < b.length; i++) if (!b[i]) return true;
    for (r = 0; r < n; r++) {
      for (c = 0; c < n; c++) {
        var v = b[r * n + c];
        if (!v) continue;
        if (c + 1 < n && b[r * n + c + 1] === v) return true;
        if (r + 1 < n && b[(r + 1) * n + c] === v) return true;
      }
    }
    return false;
  }
  /** log2 of a tile value: 2 -> 1, 4 -> 2 ... 2048 -> 11. 0 for empty. */
  function tierOf(v) {
    if (!v || v < 2) return 0;
    return Math.round(Math.log(v) / Math.LN2);
  }
  function comboMultiplier(game) {
    if (!game || game.mode !== 'endless') return 1;
    return Math.min(Math.max(game.combo || 1, 1), MAX_COMBO_MULT);
  }
  function formatNum(n) {
    return String(Math.round(n || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  }
  function cloneGame(game) {
    return JSON.parse(JSON.stringify(game));
  }

  /* ----------------------------------------------------------- line sliding */
  /**
   * Slide one line toward its first index (idxs[0] is the destination edge).
   * Mutates `board` in place. Returns {slides, merges, gained, moved}.
   *   slides: [{from, to, value}]  every tile's travel (for animation)
   *   merges: [{to, value, from:[a,b]}]  merged result tiles
   */
  function slideLine(board, idxs) {
    var entries = [];
    for (var k = 0; k < idxs.length; k++) {
      var v = board[idxs[k]];
      if (v) entries.push({ v: v, from: idxs[k] });
    }
    var out = [], slides = [], merges = [], gained = 0, i = 0;
    while (i < entries.length) {
      var cur = entries[i];
      if (i + 1 < entries.length && entries[i + 1].v === cur.v && cur.v < MAX_TILE) {
        var dest = idxs[out.length];
        var merged = cur.v * 2;
        out.push(merged);
        merges.push({ to: dest, value: merged, from: [cur.from, entries[i + 1].from] });
        slides.push({ from: cur.from, to: dest, value: cur.v });
        slides.push({ from: entries[i + 1].from, to: dest, value: entries[i + 1].v });
        gained += merged;
        i += 2;
      } else {
        var d = idxs[out.length];
        out.push(cur.v);
        slides.push({ from: cur.from, to: d, value: cur.v });
        i += 1;
      }
    }
    for (var j = 0; j < idxs.length; j++) board[idxs[j]] = j < out.length ? out[j] : 0;
    var moved = merges.length > 0;
    if (!moved) {
      for (var s = 0; s < slides.length; s++) {
        if (slides[s].from !== slides[s].to) { moved = true; break; }
      }
    }
    return { slides: slides, merges: merges, gained: gained, moved: moved };
  }

  /** Lines of cell indices for a direction, ordered from the edge tiles move toward. */
  function linesFor(size, dir) {
    var lines = [], r, c, line;
    if (dir === 'left' || dir === 'right') {
      for (r = 0; r < size; r++) {
        line = [];
        for (c = 0; c < size; c++) line.push(r * size + (dir === 'left' ? c : size - 1 - c));
        lines.push(line);
      }
    } else {
      for (c = 0; c < size; c++) {
        line = [];
        for (r = 0; r < size; r++) line.push((dir === 'up' ? r : size - 1 - r) * size + c);
        lines.push(line);
      }
    }
    return lines;
  }

  /* ---------------------------------------------------------------- spawning */
  /** Value of the n-th spawn for a seed (2 with 90% chance, 4 with 10%). */
  function spawnValue(seed, n) {
    return unitRand(seed, 'v' + n) < 0.9 ? 2 : 4;
  }
  /** Place the next spawn on a random empty cell (deterministic for the seed). */
  function spawnTile(game) {
    var empties = [], b = game.board;
    for (var i = 0; i < b.length; i++) if (!b[i]) empties.push(i);
    if (!empties.length) return null;
    var n = game.spawnIndex;
    var v = spawnValue(game.seed, n);
    var pick = Math.floor(unitRand(game.seed, 'p' + n) * empties.length);
    if (pick >= empties.length) pick = empties.length - 1;
    if (pick < 0) pick = 0;
    var idx = empties[pick];
    b[idx] = v;
    game.spawnIndex = n + 1;
    return { i: idx, v: v };
  }

  /* -------------------------------------------------------------- game setup */
  function createGame(opts) {
    opts = opts || {};
    var mode = opts.mode === 'endless' ? 'endless' : 'daily';
    var daily = null;
    var seed = opts.seed;
    if (mode === 'daily') {
      var cfg;
      if (opts.daily && opts.daily.date) {
        cfg = {
          date: opts.daily.date,
          dayNumber: opts.daily.dayNumber || dayNumber(opts.daily.date),
          target: opts.daily.target || dailyConfig(opts.daily.date).target,
          seed: opts.daily.seed || ('nexmerge-daily-' + opts.daily.date)
        };
      } else {
        cfg = dailyConfig(opts.date || todayUTCString());
      }
      daily = { date: cfg.date, dayNumber: cfg.dayNumber, target: cfg.target, seed: cfg.seed };
      seed = cfg.seed;
    }
    if (!seed) seed = 'endless-' + Date.now().toString(36);
    var game = {
      mode: mode,
      seed: String(seed),
      size: SIZE,
      board: new Array(CELLS).fill(0),
      score: 0,
      combo: 0,
      bestCombo: 0,
      moves: 0,
      merges: 0,
      maxTile: 0,
      status: 'playing',
      spawnIndex: 0,
      undoUsed: 0,
      shuffleUsed: 0,
      daily: daily,
      prev: null
    };
    spawnTile(game);
    spawnTile(game);
    game.maxTile = maxTile(game);
    return game;
  }

  /* -------------------------------------------------------------- move logic */
  /**
   * Apply one slide/merge in `dir` ('up'|'right'|'down'|'left').
   * Mutates `game`. Returns:
   *   { moved:false, status }                         when nothing changes
   *   { moved:true, dir, gained, baseGain, multiplier, combo, merges, slides,
   *     spawn, status, score, milestone }             when the board changed
   */
  function applyMove(game, dir) {
    if (!game || game.status !== 'playing') {
      return { moved: false, status: game ? game.status : 'over' };
    }
    if (DIRS.indexOf(dir) < 0) return { moved: false, status: game.status };

    var prevMax = maxTile(game);
    var before = game.board.slice();
    var work = game.board.slice();
    var lines = linesFor(game.size || SIZE, dir);
    var allSlides = [], allMerges = [], baseGain = 0, moved = false;

    for (var l = 0; l < lines.length; l++) {
      var res = slideLine(work, lines[l]);
      if (res.moved) moved = true;
      for (var s = 0; s < res.slides.length; s++) allSlides.push(res.slides[s]);
      for (var m = 0; m < res.merges.length; m++) allMerges.push(res.merges[m]);
      baseGain += res.gained;
    }
    if (!moved) return { moved: false, status: game.status };

    // undo snapshot — the position BEFORE this move
    game.prev = {
      board: before,
      score: game.score,
      combo: game.combo,
      maxTile: prevMax,
      moves: game.moves,
      merges: game.merges,
      spawnIndex: game.spawnIndex
    };

    game.board = work;
    game.moves += 1;

    var mult = 1;
    if (allMerges.length > 0) {
      game.combo = (game.combo || 0) + 1;
      if (game.mode === 'endless') mult = Math.min(game.combo, MAX_COMBO_MULT);
    } else {
      game.combo = 0;
    }
    if (game.combo > game.bestCombo) game.bestCombo = game.combo;

    var gained = baseGain * mult;
    game.score += gained;
    game.merges += allMerges.length;

    var spawn = spawnTile(game);
    game.maxTile = maxTile(game);

    var status = game.status;
    if (game.mode === 'daily' && game.daily && game.maxTile >= game.daily.target) {
      status = 'won';
    } else if (!hasMoves(game)) {
      status = 'over';
    }
    game.status = status;

    return {
      moved: true,
      dir: dir,
      gained: gained,
      baseGain: baseGain,
      multiplier: mult,
      combo: game.combo,
      merges: allMerges,
      slides: allSlides,
      spawn: spawn,
      status: status,
      score: game.score,
      milestone: (prevMax < MILESTONE && game.maxTile >= MILESTONE) ? MILESTONE : 0
    };
  }

  /* ------------------------------------------------------------- undo / shuffle */
  /** Rewarded-ad rescue #1: revert the last valid move (once per run). */
  function undo(game) {
    if (!game || !game.prev || game.undoUsed >= 1) return false;
    var p = game.prev;
    game.board = p.board.slice();
    game.score = p.score;
    game.combo = p.combo;
    game.maxTile = p.maxTile;
    game.moves = p.moves;
    game.merges = p.merges;
    game.spawnIndex = p.spawnIndex;
    game.status = 'playing';
    game.prev = null;
    game.undoUsed = 1;
    return true;
  }

  /**
   * Rewarded-ad rescue #2: rearrange the existing tiles (same multiset) into a
   * seeded permutation that is different from the current board and has at
   * least one legal move (once per run). Deterministic from (seed, shuffleUsed).
   */
  function shuffle(game) {
    if (!game || game.shuffleUsed >= 1) return false;
    var b = game.board, i;
    var vals = [];
    for (i = 0; i < b.length; i++) if (b[i]) vals.push(b[i]);
    if (vals.length < 2) return false;
    var currentKey = b.join(',');
    var n = game.size || SIZE;

    for (var attempt = 0; attempt < 128; attempt++) {
      var perm = vals.slice();
      for (i = perm.length - 1; i > 0; i--) {
        var j = Math.floor(unitRand(game.seed, 's' + game.shuffleUsed + ':' + attempt + ':' + i) * (i + 1));
        if (j > i) j = i;
        var t = perm[i]; perm[i] = perm[j]; perm[j] = t;
      }
      var nb = new Array(b.length).fill(0);
      var k = 0;
      for (i = 0; i < b.length; i++) if (b[i]) nb[i] = perm[k++];
      if (nb.join(',') === currentKey) continue;
      if (!hasMoves({ board: nb, size: n })) continue;
      game.board = nb;
      game.combo = 0;
      game.maxTile = maxTile(game);
      game.status = 'playing';
      game.prev = null;
      game.shuffleUsed = 1;
      return true;
    }
    return false;
  }

  /* ------------------------------------------------------------ saved game check */
  function isValidGame(g, mode, daily) {
    if (!g || typeof g !== 'object') return false;
    if (g.mode !== mode || g.size !== SIZE) return false;
    if (!Array.isArray(g.board) || g.board.length !== CELLS) return false;
    if (['playing', 'won', 'over'].indexOf(g.status) < 0) return false;
    for (var i = 0; i < CELLS; i++) {
      var v = g.board[i];
      if (v === 0) continue;
      if (typeof v !== 'number' || v < 2 || v > 1000000000 || (v & (v - 1)) !== 0) return false;
    }
    var nums = ['score', 'combo', 'bestCombo', 'moves', 'merges', 'maxTile', 'spawnIndex', 'undoUsed', 'shuffleUsed'];
    for (var k = 0; k < nums.length; k++) {
      if (typeof g[nums[k]] !== 'number' || !isFinite(g[nums[k]]) || g[nums[k]] < 0) return false;
    }
    if (typeof g.seed !== 'string' || !g.seed) return false;
    if (daily) {
      if (g.seed !== daily.seed) return false;
      if (!g.daily || g.daily.date !== daily.date || g.daily.target !== daily.target) return false;
    }
    if (g.prev !== null && g.prev !== undefined) {
      if (typeof g.prev !== 'object' || !Array.isArray(g.prev.board) || g.prev.board.length !== CELLS) return false;
    }
    return true;
  }

  /* ---------------------------------------------------------------- share text */
  function emojiForValue(v) {
    if (v >= 2048) return '🟥';
    if (v >= 512) return '🟧';
    if (v >= 128) return '🟨';
    if (v >= 16) return '🟩';
    if (v >= 2) return '🟦';
    return '⬛';
  }
  /** Wordle-style milestone strip: one square per core tier reached. */
  function shareRow(maxTileValue) {
    var row = '';
    for (var i = 0; i < SHARE_MILESTONES.length; i++) {
      var m = SHARE_MILESTONES[i];
      row += (maxTileValue || 0) >= m ? emojiForValue(m) : '⬛';
    }
    return row;
  }
  function shareText(result) {
    result = result || {};
    var lines = [];
    lines.push('⬢ NexMerge Daily #' + (result.dayNumber || 1) + ' · ' + (result.date || ''));
    lines.push(shareRow(result.maxTile || 0) + (result.won ? ' ✓' : ' ✗ max ' + (result.maxTile || 0)));
    lines.push(formatNum(result.score || 0) + ' pts · ' + (result.moves || 0) + ' moves');
    if (result.streak) lines.push('🔥 ' + result.streak + '-day streak');
    lines.push('#NexMerge');
    return lines.join('\n');
  }

  return {
    VERSION: VERSION,
    SIZE: SIZE,
    CELLS: CELLS,
    DAY_MS: DAY_MS,
    MAX_TILE: MAX_TILE,
    MAX_COMBO_MULT: MAX_COMBO_MULT,
    MILESTONE: MILESTONE,
    DIRECTIONS: DIRS,
    SHARE_MILESTONES: SHARE_MILESTONES,
    hashStr: hashStr,
    mulberry32: mulberry32,
    unitRand: unitRand,
    dateToUTCString: dateToUTCString,
    todayUTCString: todayUTCString,
    parseUTCDate: parseUTCDate,
    addDaysUTC: addDaysUTC,
    dayDiff: dayDiff,
    dayNumber: dayNumber,
    msUntilNextDaily: msUntilNextDaily,
    dailyConfig: dailyConfig,
    nextStreak: nextStreak,
    effectiveStreak: effectiveStreak,
    maxTile: maxTile,
    emptyCount: emptyCount,
    hasMoves: hasMoves,
    tierOf: tierOf,
    comboMultiplier: comboMultiplier,
    formatNum: formatNum,
    cloneGame: cloneGame,
    slideLine: slideLine,
    linesFor: linesFor,
    spawnValue: spawnValue,
    spawnTile: spawnTile,
    createGame: createGame,
    applyMove: applyMove,
    undo: undo,
    shuffle: shuffle,
    isValidGame: isValidGame,
    emojiForValue: emojiForValue,
    shareRow: shareRow,
    shareText: shareText
  };
});
