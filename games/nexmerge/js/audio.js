/* ============================================================================
 * NexMerge — Audio (100% procedural Web Audio API, zero audio files)
 * ----------------------------------------------------------------------------
 * Every sound is synthesized at runtime (oscillators + gain envelopes), so the
 * package ships with no audio assets, no licenses and no network requests.
 *
 *   slide()        soft whoosh when tiles move without a merge
 *   merge(tier)    rising two-note chime — pitch climbs with the merged tier
 *   combo(mult)    bright sparkle on top when a combo multiplier is active
 *   milestone()    short fanfare for reaching the 2048 core
 *   fanfare()      Daily complete arpeggio + chord
 *   over()         descending "out of moves" tone
 *   deny()         invalid move thud
 *   click()        generic UI tap
 *   undo()         rewind sweep
 *   shuffle()      card-riffle sparkle
 *   start()        new run cue
 *
 * Mute toggle is persisted by the app (localStorage 'nexmerge.v1.meta').
 * The AudioContext is created lazily on the first user gesture.
 * ========================================================================== */
(function (root) {
  'use strict';

  var ctx = null;
  var master = null;
  var muted = false;
  var adDucked = false;
  var stats = { created: false, plays: {} };

  function getAC() {
    return root.AudioContext || root.webkitAudioContext || null;
  }

  function ensure() {
    if (ctx) {
      if (ctx.state === 'suspended') {
        try { ctx.resume(); } catch (e) {}
      }
      return ctx;
    }
    var AC = getAC();
    if (!AC) return null;
    try {
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 0.5;
      master.connect(ctx.destination);
      stats.created = true;
    } catch (e) {
      ctx = null;
    }
    return ctx;
  }

  function audible() {
    return !!ctx && !muted && !adDucked;
  }

  function count(name) {
    stats.plays[name] = (stats.plays[name] || 0) + 1;
  }

  /** One synth voice. o = {freq, to, type, dur, vol, delay, attack} */
  function tone(o) {
    if (!ctx || !master) return;
    var t0 = ctx.currentTime + (o.delay || 0);
    var dur = o.dur || 0.12;
    var osc = ctx.createOscillator();
    var g = ctx.createGain();
    osc.type = o.type || 'sine';
    osc.frequency.setValueAtTime(Math.max(20, o.freq), t0);
    if (o.to) osc.frequency.exponentialRampToValueAtTime(Math.max(20, o.to), t0 + dur);
    var vol = Math.max(0.0001, o.vol === undefined ? 0.2 : o.vol);
    var attack = o.attack === undefined ? 0.006 : o.attack;
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(vol, t0 + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g);
    g.connect(master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.03);
  }

  /** Tiny filtered noise burst — gives clicks a tactile texture. */
  function noise(o) {
    if (!ctx || !master) return;
    var dur = o.dur || 0.03;
    var len = Math.max(1, Math.floor(ctx.sampleRate * dur));
    var buf = ctx.createBuffer(1, len, ctx.sampleRate);
    var data = buf.getChannelData(0);
    for (var i = 0; i < len; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2);
    }
    var src = ctx.createBufferSource();
    src.buffer = buf;
    var filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = o.freq || 1800;
    filter.Q.value = 1.1;
    var g = ctx.createGain();
    g.gain.value = o.vol === undefined ? 0.12 : o.vol;
    src.connect(filter);
    filter.connect(g);
    g.connect(master);
    var t0 = ctx.currentTime + (o.delay || 0);
    src.start(t0);
  }

  // pentatonic-ish ladder; each merged tier climbs one step
  var PITCH = [220, 246.94, 277.18, 311.13, 349.23, 392, 440, 493.88, 554.37, 622.25, 659.25, 739.99, 830.61, 880, 987.77];

  var sfx = {
    slide: function () {
      count('slide');
      if (!audible()) return;
      tone({ freq: 220, to: 300, type: 'sine', dur: 0.07, vol: 0.07 });
      noise({ freq: 900, dur: 0.03, vol: 0.045 });
    },
    merge: function (tier) {
      count('merge');
      if (!audible()) return;
      var t = Math.max(1, Math.min(PITCH.length, tier || 1));
      var f = PITCH[t - 1];
      tone({ freq: f, type: 'triangle', dur: 0.13, vol: 0.17 });
      tone({ freq: f * 1.5, type: 'sine', dur: 0.16, vol: 0.10, delay: 0.045 });
      tone({ freq: f * 2, type: 'sine', dur: 0.1, vol: 0.05, delay: 0.075 });
      noise({ freq: 2400 + t * 120, dur: 0.025, vol: 0.05 });
    },
    combo: function (mult) {
      count('combo');
      if (!audible()) return;
      var k = Math.max(2, Math.min(8, mult || 2));
      tone({ freq: 660 + k * 90, to: 990 + k * 110, type: 'triangle', dur: 0.15, vol: 0.10, delay: 0.05 });
      tone({ freq: 1320 + k * 90, type: 'sine', dur: 0.12, vol: 0.05, delay: 0.09 });
    },
    milestone: function () {
      count('milestone');
      if (!audible()) return;
      var seq = [523.25, 659.25, 783.99, 1046.5, 1318.51];
      for (var i = 0; i < seq.length; i++) {
        tone({ freq: seq[i], type: 'triangle', dur: 0.2, vol: 0.18, delay: i * 0.075 });
        tone({ freq: seq[i] * 2, type: 'sine', dur: 0.12, vol: 0.05, delay: i * 0.075 });
      }
      tone({ freq: 1046.5, type: 'triangle', dur: 0.7, vol: 0.11, delay: seq.length * 0.075, attack: 0.02 });
      tone({ freq: 1318.51, type: 'triangle', dur: 0.7, vol: 0.09, delay: seq.length * 0.075, attack: 0.02 });
    },
    fanfare: function () {
      count('fanfare');
      if (!audible()) return;
      var seq = [523.25, 659.25, 783.99, 1046.5];
      for (var i = 0; i < seq.length; i++) {
        tone({ freq: seq[i], type: 'triangle', dur: 0.2, vol: 0.2, delay: i * 0.085 });
        tone({ freq: seq[i] * 2, type: 'sine', dur: 0.12, vol: 0.06, delay: i * 0.085 });
      }
      var chordAt = seq.length * 0.085 + 0.03;
      var chord = [523.25, 659.25, 783.99, 1046.5];
      for (var c = 0; c < chord.length; c++) {
        tone({ freq: chord[c], type: 'triangle', dur: 0.65, vol: 0.12, delay: chordAt, attack: 0.02 });
      }
      tone({ freq: 1568, to: 2093, type: 'sine', dur: 0.28, vol: 0.07, delay: chordAt + 0.12 });
      tone({ freq: 2093, to: 2637, type: 'sine', dur: 0.3, vol: 0.05, delay: chordAt + 0.24 });
    },
    over: function () {
      count('over');
      if (!audible()) return;
      var seq = [392, 329.63, 261.63, 196];
      for (var i = 0; i < seq.length; i++) {
        tone({ freq: seq[i], type: 'triangle', dur: 0.26, vol: 0.15, delay: i * 0.12 });
      }
      tone({ freq: 98, type: 'sine', dur: 0.5, vol: 0.1, delay: 0.42 });
    },
    deny: function () {
      count('deny');
      if (!audible()) return;
      tone({ freq: 150, to: 92, type: 'triangle', dur: 0.11, vol: 0.16 });
      noise({ freq: 300, dur: 0.04, vol: 0.05 });
    },
    click: function () {
      count('click');
      if (!audible()) return;
      tone({ freq: 680, to: 760, type: 'sine', dur: 0.035, vol: 0.09 });
    },
    undo: function () {
      count('undo');
      if (!audible()) return;
      tone({ freq: 660, to: 330, type: 'triangle', dur: 0.18, vol: 0.13 });
      tone({ freq: 330, to: 440, type: 'sine', dur: 0.12, vol: 0.08, delay: 0.12 });
    },
    shuffle: function () {
      count('shuffle');
      if (!audible()) return;
      for (var i = 0; i < 4; i++) {
        noise({ freq: 1400 + i * 300, dur: 0.03, vol: 0.06, delay: i * 0.035 });
        tone({ freq: 520 + i * 110, type: 'sine', dur: 0.05, vol: 0.06, delay: i * 0.035 });
      }
    },
    start: function () {
      count('start');
      if (!audible()) return;
      tone({ freq: 392, to: 523.25, type: 'triangle', dur: 0.14, vol: 0.13 });
      tone({ freq: 523.25, type: 'sine', dur: 0.14, vol: 0.08, delay: 0.09 });
    }
  };

  root.NexMergeAudio = {
    /** Must be called from a user gesture the first time (browsers autoplay policy). */
    unlock: function () {
      ensure();
    },
    play: function (name, arg) {
      var fn = sfx[name];
      if (!fn) return false;
      ensure();
      fn(arg);
      return true;
    },
    setMuted: function (m) {
      muted = !!m;
      if (ctx && !adDucked) {
        try {
          master.gain.setTargetAtTime(muted ? 0 : 0.5, ctx.currentTime, 0.015);
        } catch (e) {
          master.gain.value = muted ? 0 : 0.5;
        }
      }
    },
    isMuted: function () { return muted; },
    /** Duck all game audio while an ad is playing (portal requirement). */
    setAdDucked: function (d) {
      adDucked = !!d;
      if (ctx) {
        try {
          master.gain.setTargetAtTime(adDucked || muted ? 0 : 0.5, ctx.currentTime, 0.01);
        } catch (e) {}
      }
    },
    getStats: function () {
      return {
        created: stats.created,
        state: ctx ? ctx.state : 'none',
        muted: muted,
        adDucked: adDucked,
        plays: Object.assign({}, stats.plays)
      };
    },
    resetStats: function () {
      stats.plays = {};
    }
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);
