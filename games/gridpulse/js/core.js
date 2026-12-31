/* ============================================================================
 * GridPulse — Core (pure logic, no DOM)
 * ----------------------------------------------------------------------------
 * - Deterministic seeded puzzle generator (spanning-tree circuit + scramble)
 * - Power flow simulation (BFS from the power source through matching pipes)
 * - Hint calculation, daily puzzle config, streak + share-text helpers
 *
 * Tile model
 *   bits: N=1, E=2, S=4, W=8  (bit index 0..3 = N,E,S,W ; clockwise order)
 *   tile.shape  : connection mask in the SOLVED orientation (rot = 0)
 *   rotateMask(mask, r) : rotate clockwise r * 90deg
 *   The puzzle is solved when every bulb tile is energized from the source.
 *
 * The generator guarantees solvability by construction:
 *   1. Build a random spanning tree over the whole N x N grid (max degree 3)
 *      starting from a border cell (the power source).
 *   2. Each cell's pipe shape = the tree edges touching it.
 *      Leaves (degree 1) become bulbs -> every cell lies on a path to a bulb.
 *   3. Lock a few junction tiles in their solved orientation.
 *   4. Scramble the rest by a random 90deg offset; solvability & non-solved
 *      initial state are verified by simulation before returning.
 * ========================================================================== */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.GridPulseCore = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  var VERSION = '1.0.0';
  var DAY_MS = 86400000;
  var DX = [0, 1, 0, -1];
  var DY = [-1, 0, 1, 0];
  var OPP = [2, 3, 0, 1];
  var EPOCH_UTC = Date.UTC(2026, 0, 1); // Daily #1 = 2026-01-01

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

  /* --------------------------------------------------------------- bit ops */
  function rotateMask(mask, steps) {
    steps = ((steps % 4) + 4) % 4;
    mask &= 15;
    if (!steps) return mask;
    return ((mask << steps) | (mask >> (4 - steps))) & 15;
  }
  function maskAt(tile, rot) {
    return rotateMask(tile.shape, rot);
  }
  function stepIndex(i, d, size) {
    var r = (i / size) | 0;
    var c = i % size;
    var nr = r + DY[d];
    var nc = c + DX[d];
    if (nr < 0 || nr >= size || nc < 0 || nc >= size) return -1;
    return nr * size + nc;
  }

  /* ------------------------------------------------- spanning-tree builder */
  function tryBuildTree(rng, size, sourceIdx, maxDeg) {
    var total = size * size;
    var deg = new Array(total).fill(0);
    var shape = new Array(total).fill(0);
    var inTree = new Array(total).fill(false);
    var frontier = [];

    function addEdges(u) {
      for (var d = 0; d < 4; d++) {
        var v = stepIndex(u, d, size);
        if (v < 0 || inTree[v]) continue;
        frontier.push([u, v, d]);
      }
    }
    inTree[sourceIdx] = true;
    addEdges(sourceIdx);

    var count = 1;
    while (count < total) {
      var eligible = [];
      for (var k = 0; k < frontier.length; k++) {
        var e = frontier[k];
        if (deg[e[0]] < maxDeg && !inTree[e[1]]) eligible.push(k);
      }
      if (!eligible.length) return null; // dead end -> caller retries with a new seed
      var pick = eligible[(rng() * eligible.length) | 0];
      var ed = frontier[pick];
      frontier.splice(pick, 1);
      var u = ed[0], v = ed[1], d = ed[2];
      if (inTree[v]) continue;
      inTree[v] = true;
      count++;
      deg[u]++;
      deg[v]++;
      shape[u] |= 1 << d;
      shape[v] |= 1 << OPP[d];
      addEdges(v);
    }
    return { shape: shape, deg: deg };
  }

  /* ------------------------------------------------------- power simulation */
  /**
   * Energize every cell reachable from the power source through matching pipes.
   * @returns {Uint8Array} powered[i] = 1 if cell i is energized
   */
  function energize(puzzle, rots) {
    var size = puzzle.size;
    var tiles = puzzle.tiles;
    var total = size * size;
    var powered = new Uint8Array(total);
    var queue = new Int16Array(total);
    var head = 0, tail = 0;
    var src = puzzle.sourceIndex;
    powered[src] = 1;
    queue[tail++] = src;
    while (head < tail) {
      var u = queue[head++];
      var um = rotateMask(tiles[u].shape, rots[u]);
      for (var d = 0; d < 4; d++) {
        if (!(um & (1 << d))) continue;
        var v = stepIndex(u, d, size);
        if (v < 0 || powered[v]) continue;
        var vm = rotateMask(tiles[v].shape, rots[v]);
        if (vm & (1 << OPP[d])) {
          powered[v] = 1;
          queue[tail++] = v;
        }
      }
    }
    return powered;
  }

  function litBulbs(puzzle, rots) {
    var powered = energize(puzzle, rots);
    var n = 0;
    for (var i = 0; i < puzzle.bulbs.length; i++) if (powered[puzzle.bulbs[i]]) n++;
    return n;
  }

  function isSolved(puzzle, rots) {
    var powered = energize(puzzle, rots);
    for (var i = 0; i < puzzle.bulbs.length; i++) {
      if (!powered[puzzle.bulbs[i]]) return false;
    }
    return true;
  }

  /** Cells whose current connection mask differs from the solved shape. */
  function incorrectTiles(puzzle, rots) {
    var out = [];
    for (var i = 0; i < puzzle.tiles.length; i++) {
      if (rotateMask(puzzle.tiles[i].shape, rots[i]) !== puzzle.tiles[i].shape) out.push(i);
    }
    return out;
  }

  /** Minimal clockwise 90deg clicks needed to bring rot to a solved orientation. */
  function clicksToSolve(shape, rot) {
    for (var k = 0; k <= 4; k++) {
      if (rotateMask(shape, (rot + k) % 4) === shape) return k;
    }
    return 0;
  }

  function treePath(puzzle, target) {
    var size = puzzle.size;
    var total = size * size;
    var prev = new Int16Array(total).fill(-1);
    var seen = new Uint8Array(total);
    var queue = new Int16Array(total);
    var head = 0, tail = 0;
    var src = puzzle.sourceIndex;
    seen[src] = 1;
    queue[tail++] = src;
    while (head < tail) {
      var u = queue[head++];
      if (u === target) break;
      var m = puzzle.tiles[u].shape;
      for (var d = 0; d < 4; d++) {
        if (!(m & (1 << d))) continue;
        var v = stepIndex(u, d, size);
        if (v < 0 || seen[v]) continue;
        if (!(puzzle.tiles[v].shape & (1 << OPP[d]))) continue;
        seen[v] = 1;
        prev[v] = u;
        queue[tail++] = v;
      }
    }
    if (!seen[target]) return [];
    var path = [];
    var cur = target;
    while (cur !== -1) {
      path.push(cur);
      if (cur === src) break;
      cur = prev[cur];
    }
    path.reverse();
    return path;
  }

  /**
   * Hint: take the unpowered bulb closest (in the solution tree) to the source
   * and rotate the first wrong tile on its path to its solved orientation.
   * @returns {{index:number, rot:number, steps:number}|null}
   */
  function hint(puzzle, rots) {
    if (isSolved(puzzle, rots)) return null;
    var powered = energize(puzzle, rots);
    var bestPath = null;
    for (var b = 0; b < puzzle.bulbs.length; b++) {
      var idx = puzzle.bulbs[b];
      if (powered[idx]) continue;
      var p = treePath(puzzle, idx);
      if (!p.length) continue;
      if (!bestPath || p.length < bestPath.length) bestPath = p;
    }
    if (!bestPath) return null;
    for (var k = 0; k < bestPath.length; k++) {
      var cell = bestPath[k];
      var tile = puzzle.tiles[cell];
      if (rotateMask(tile.shape, rots[cell]) === tile.shape) continue;
      var bestRot = rots[cell], bestSteps = 5;
      for (var s = 0; s < 4; s++) {
        if (rotateMask(tile.shape, s) !== tile.shape) continue;
        var steps = (s - rots[cell] + 4) % 4;
        if (steps > 0 && steps < bestSteps) {
          bestSteps = steps;
          bestRot = s;
        }
      }
      return { index: cell, rot: bestRot, steps: bestSteps };
    }
    return null;
  }

  /* ---------------------------------------------------------- generator */
  /**
   * Generate a solvable puzzle whose initial state is NOT already solved.
   * @param {string} seedStr deterministic seed
   * @param {number} size    grid size (3..6)
   * @param {number} locks   number of locked (bolted) junction tiles
   * @param {number} hardness 0..1 -> how far tiles are scrambled from solved
   */
  function generate(seedStr, size, locks, hardness) {
    size = size | 0;
    if (size < 2 || size > 8) throw new Error('GridPulse: unsupported size ' + size);
    var total = size * size;
    var maxLocks = Math.max(0, Math.min(total - 2, locks | 0));
    var h = Math.max(0, Math.min(1, +hardness || 0));

    var border = [];
    for (var i = 0; i < total; i++) {
      var r = (i / size) | 0, c = i % size;
      if (r === 0 || c === 0 || r === size - 1 || c === size - 1) border.push(i);
    }

    var lastFail = 'none';
    for (var attempt = 0; attempt < 200; attempt++) {
      var rng = mulberry32(hashStr(seedStr + '|a' + attempt));
      var srcIdx = border[(rng() * border.length) | 0];
      var tree = tryBuildTree(rng, size, srcIdx, 3);
      if (!tree) { lastFail = 'tree-dead-end'; continue; }

      var bulbs = [];
      for (var b = 0; b < total; b++) {
        if (b !== srcIdx && tree.deg[b] === 1) bulbs.push(b);
      }
      if (bulbs.length < 2) { lastFail = 'too-few-bulbs(' + bulbs.length + ')'; continue; }

      var isBulb = new Array(total).fill(false);
      for (var q = 0; q < bulbs.length; q++) isBulb[bulbs[q]] = true;

      /* Locked tiles: prefer junction cells (not source / not bulbs). */
      var junctions = [];
      var any = [];
      for (var j = 0; j < total; j++) {
        if (j === srcIdx) continue;
        any.push(j);
        if (tree.deg[j] >= 2) junctions.push(j);
      }
      var lockPool = junctions.length >= maxLocks ? junctions.slice() : any.slice();
      var locked = new Array(total).fill(false);
      for (var l = 0; l < maxLocks && l < lockPool.length; l++) {
        var sw = l + ((rng() * (lockPool.length - l)) | 0);
        var tmp = lockPool[l]; lockPool[l] = lockPool[sw]; lockPool[sw] = tmp;
        locked[lockPool[l]] = true;
      }

      /* Scramble every free tile by a random 90deg offset. */
      var rots = new Array(total).fill(0);
      for (var t = 0; t < total; t++) {
        var shape = tree.shape[t];
        if (locked[t] || t === srcIdx) { rots[t] = 0; continue; }
        var opts = [];
        for (var d = 1; d <= 3; d++) {
          if (rotateMask(shape, d) !== shape) opts.push(d);
        }
        if (!opts.length) { rots[t] = 0; continue; } // cross tile: rotation invariant
        var weights = [];
        var wsum = 0;
        for (var o = 0; o < opts.length; o++) {
          var clicks = clicksToSolve(shape, opts[o]);
          var w = clicks === 1 ? 1 - 0.7 * h : clicks === 2 ? 0.35 + 0.3 * h : 0.1 + 0.8 * h;
          weights.push(w);
          wsum += w;
        }
        var roll = rng() * wsum;
        var chosen = opts[opts.length - 1];
        for (var wI = 0; wI < opts.length; wI++) {
          roll -= weights[wI];
          if (roll <= 0) { chosen = opts[wI]; break; }
        }
        rots[t] = chosen % 4;
      }

      /* Build puzzle object and verify by simulation. */
      var tiles = [];
      for (var x = 0; x < total; x++) {
        tiles.push({
          shape: tree.shape[x],
          rot: rots[x],            // initial rotation
          locked: !!locked[x],
          isSource: x === srcIdx,
          isBulb: !!isBulb[x]
        });
      }
      var puzzle = {
        version: VERSION,
        seedStr: String(seedStr),
        seed: hashStr(seedStr),
        size: size,
        sourceIndex: srcIdx,
        bulbs: bulbs,
        tiles: tiles,
        initial: rots.slice(),
        solution: new Array(total).fill(0),
        attempts: attempt + 1,
        hardness: h
      };

      if (isSolved(puzzle, puzzle.solution) !== true) { lastFail = 'solution-not-solved'; continue; }
      if (isSolved(puzzle, puzzle.initial) === true) { lastFail = 'initial-already-solved'; continue; }

      return puzzle;
    }
    throw new Error('GridPulse generator failed for "' + seedStr + '" (' + lastFail + ')');
  }

  function initialRots(puzzle) {
    var out = new Array(puzzle.tiles.length);
    for (var i = 0; i < puzzle.tiles.length; i++) out[i] = puzzle.tiles[i].rot;
    return out;
  }
  function solutionRots(puzzle) {
    return new Array(puzzle.tiles.length).fill(0);
  }

  /* ------------------------------------------------------ daily & stages */
  function parseUTCDate(dateStr) {
    var p = String(dateStr).split('-');
    return Date.UTC(+p[0], +p[1] - 1, +p[2]);
  }
  function dateToUTCString(ms) {
    return new Date(ms).toISOString().slice(0, 10);
  }
  function todayUTCString(now) {
    return dateToUTCString(now === undefined ? Date.now() : now);
  }
  /** ms until the next UTC midnight (when the next Daily Pulse unlocks). */
  function msUntilNextDaily(now) {
    var t = now === undefined ? Date.now() : now;
    return DAY_MS - (t % DAY_MS);
  }
  /** Daily #1 = 2026-01-01. */
  function dayNumber(dateStr) {
    return Math.round((parseUTCDate(dateStr) - EPOCH_UTC) / DAY_MS) + 1;
  }
  function addDays(dateStr, delta) {
    return dateToUTCString(parseUTCDate(dateStr) + delta * DAY_MS);
  }
  function dayDiff(fromDateStr, toDateStr) {
    return Math.round((parseUTCDate(toDateStr) - parseUTCDate(fromDateStr)) / DAY_MS);
  }

  /**
   * Daily Pulse board by UTC weekday:
   *   Monday        -> 4x4 warm-up
   *   Tuesday–Fri   -> 5x5
   *   Saturday/Sun  -> 6x6 weekend special
   */
  function dailyConfig(dateStr) {
    var dow = new Date(parseUTCDate(dateStr)).getUTCDay(); // 0 = Sunday
    if (dow === 1) return { size: 4, locks: 1, hardness: 0.35, tier: 'warmup' };
    if (dow === 0 || dow === 6) return { size: 6, locks: 4, hardness: 0.62, tier: 'weekend' };
    return { size: 5, locks: dow % 2 === 0 ? 2 : 3, hardness: 0.5, tier: 'classic' };
  }

  function createDaily(dateStr, salt) {
    var cfg = dailyConfig(dateStr);
    var p = generate('gridpulse:daily:' + (salt || 'v1') + '|' + dateStr, cfg.size, cfg.locks, cfg.hardness);
    p.mode = 'daily';
    p.id = 'daily:' + dateStr;
    p.date = dateStr;
    p.dayNumber = dayNumber(dateStr);
    p.tier = cfg.tier;
    p.locks = cfg.locks;
    return p;
  }

  /**
   * Endless stage curve:
   *   stages 1–2   : 3x3 tutorial (no locks)
   *   stages 3–4   : 4x4 (stage 4 adds 2 locks)
   *   stages 5–7   : 5x5 (1–3 locks)
   *   stages 8–11  : 6x6 (2–5 locks)
   *   stages 12+   : alternating 6x6 / 5x5 blocks, locks & scramble rise
   *                  to a ceiling (9 locks on 6x6 = 25%, 6 on 5x5 = 24%)
   */
  function stageConfig(stage) {
    stage = Math.max(1, stage | 0);
    if (stage <= 2) return { size: 3, locks: 0, hardness: 0.15, band: 'tutorial' };
    if (stage <= 4) return { size: 4, locks: stage === 4 ? 2 : 0, hardness: 0.35, band: 'easy' };
    if (stage <= 7) return { size: 5, locks: stage - 4, hardness: 0.5, band: 'medium' };
    if (stage <= 11) return { size: 6, locks: stage - 6, hardness: 0.6, band: 'hard' };
    var k = stage - 12;
    var block = Math.floor(k / 4) % 2;
    if (block === 0) {
      return {
        size: 6,
        locks: Math.min(9, 6 + Math.floor(k / 8)),
        hardness: Math.min(0.95, 0.7 + k * 0.015),
        band: 'expert'
      };
    }
    return {
      size: 5,
      locks: Math.min(6, 6 + Math.floor(k / 8)),
      hardness: Math.min(0.95, 0.7 + k * 0.015),
      band: 'expert'
    };
  }

  function createStage(stage, salt) {
    stage = Math.max(1, stage | 0);
    var cfg = stageConfig(stage);
    var p = generate('gridpulse:stage:' + (salt || 'v1') + '|' + stage, cfg.size, cfg.locks, cfg.hardness);
    p.mode = 'stage';
    p.id = 'stage:' + stage;
    p.stage = stage;
    p.band = cfg.band;
    p.locks = cfg.locks;
    return p;
  }

  /* ----------------------------------------------------- streak & sharing */
  function nextStreak(save, todayStr) {
    if (!save || !save.lastDate || !save.streak) return 1;
    if (save.lastDate === todayStr) return save.streak;
    var diff = dayDiff(save.lastDate, todayStr);
    if (diff === 1) return save.streak + 1;
    if (diff > 1) return 1;
    return save.streak; // future date (clock skew): keep the streak
  }

  /** Streak shown in the HUD: alive if last solve was today or yesterday. */
  function effectiveStreak(save, todayStr) {
    if (!save || !save.lastDate || !save.streak) return 0;
    var diff = dayDiff(save.lastDate, todayStr);
    if (diff === 0 || diff === 1) return save.streak;
    return 0;
  }

  function formatTime(ms) {
    var total = Math.max(0, Math.floor((ms || 0) / 1000));
    var m = Math.floor(total / 60);
    var s = total % 60;
    return m + ':' + (s < 10 ? '0' : '') + s;
  }

  /**
   * Wordle-style share text.
   * Emoji map: 🟩 free tile · 🟨 bolted tile · 🟧 power source · 🟦 bulb
   */
  function shareText(puzzle, result) {
    result = result || {};
    var lines = [];
    if (puzzle.mode === 'daily') {
      lines.push('⚡ GridPulse Daily #' + puzzle.dayNumber + ' · ' + puzzle.date);
    } else {
      lines.push('⚡ GridPulse Stage ' + puzzle.stage);
    }
    var stat = puzzle.size + '×' + puzzle.size + ' · ' + (result.moves | 0) + ' moves';
    if (result.timeMs !== undefined) stat += ' · ' + formatTime(result.timeMs);
    if (result.hintsUsed) stat += ' · ' + result.hintsUsed + ' hint' + (result.hintsUsed > 1 ? 's' : '');
    lines.push(stat);
    if (puzzle.mode === 'daily' && result.streak) {
      lines.push('🔥 ' + result.streak + '-day streak');
    }
    for (var r = 0; r < puzzle.size; r++) {
      var row = '';
      for (var c = 0; c < puzzle.size; c++) {
        var t = puzzle.tiles[r * puzzle.size + c];
        row += t.locked ? '🟨' : t.isSource ? '🟧' : t.isBulb ? '🟦' : '🟩';
      }
      lines.push(row);
    }
    if (puzzle.mode === 'daily') lines.push('#GridPulse');
    return lines.join('\n');
  }

  /** Compact fingerprint to compare two puzzles (tests / duplicate detection). */
  function fingerprint(puzzle) {
    var parts = [puzzle.size, puzzle.sourceIndex];
    for (var i = 0; i < puzzle.tiles.length; i++) {
      var t = puzzle.tiles[i];
      parts.push(t.shape + '.' + t.rot + (t.locked ? 'L' : '') + (t.isBulb ? 'B' : ''));
    }
    return parts.join('|');
  }

  return {
    VERSION: VERSION,
    DAY_MS: DAY_MS,
    rotateMask: rotateMask,
    maskAt: maskAt,
    stepIndex: stepIndex,
    hashStr: hashStr,
    mulberry32: mulberry32,
    generate: generate,
    createDaily: createDaily,
    createStage: createStage,
    dailyConfig: dailyConfig,
    stageConfig: stageConfig,
    initialRots: initialRots,
    solutionRots: solutionRots,
    energize: energize,
    litBulbs: litBulbs,
    isSolved: isSolved,
    incorrectTiles: incorrectTiles,
    clicksToSolve: clicksToSolve,
    treePath: treePath,
    hint: hint,
    parseUTCDate: parseUTCDate,
    dateToUTCString: dateToUTCString,
    todayUTCString: todayUTCString,
    msUntilNextDaily: msUntilNextDaily,
    dayNumber: dayNumber,
    addDays: addDays,
    dayDiff: dayDiff,
    nextStreak: nextStreak,
    effectiveStreak: effectiveStreak,
    formatTime: formatTime,
    shareText: shareText,
    fingerprint: fingerprint
  };
});
