/* ============================================================================
 * GridPulse — Audio (100% procedural Web Audio API, zero audio files)
 * ----------------------------------------------------------------------------
 * Every sound is synthesized at runtime (oscillators + gain envelopes), so the
 * package ships with no audio assets, no licenses and no network requests.
 *
 *   tick(rot)     soft mechanical click when a tile rotates
 *   light(n)      rising chime when n bulbs light up (pitch rises with n)
 *   fanfare()     stage / daily clear arpeggio + chord
 *   deny()        bolted / locked tile thud
 *   click()       generic UI tap
 *   hint()        sparkle sweep for a revealed hint
 *   start()/reset() short cues for puzzle start / reset
 *
 * Mute toggle is persisted by the app (localStorage 'gridpulse.v1.muted').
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

  /**
   * One synth voice.
   * @param {object} o {freq, to, type, dur, vol, delay, attack}
   */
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

  /** Tiny filtered noise burst — gives clicks a tactile "tick" texture. */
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

  var sfx = {
    tick: function (rot) {
      count('tick');
      if (!audible()) return;
      var k = (rot || 0) % 4;
      tone({ freq: 360 + k * 26, to: 520 + k * 30, type: 'triangle', dur: 0.055, vol: 0.16 });
      noise({ freq: 1400 + k * 120, dur: 0.025, vol: 0.07 });
    },
    light: function (n) {
      count('light');
      if (!audible()) return;
      var notes = [659.25, 783.99, 987.77, 1318.51];
      var countN = Math.max(1, Math.min(4, n || 1));
      for (var i = 0; i < countN; i++) {
        tone({ freq: notes[i], type: 'sine', dur: 0.16, vol: 0.16, delay: i * 0.065 });
        tone({ freq: notes[i] * 2, type: 'triangle', dur: 0.09, vol: 0.045, delay: i * 0.065 });
      }
    },
    fanfare: function () {
      count('fanfare');
      if (!audible()) return;
      var seq = [523.25, 659.25, 783.99, 1046.5];
      for (var i = 0; i < seq.length; i++) {
        tone({ freq: seq[i], type: 'triangle', dur: 0.2, vol: 0.2, delay: i * 0.085 });
        tone({ freq: seq[i] * 2, type: 'sine', dur: 0.12, vol: 0.06, delay: i * 0.085 });
      }
      // final chord
      var chordAt = seq.length * 0.085 + 0.03;
      var chord = [523.25, 659.25, 783.99, 1046.5];
      for (var c = 0; c < chord.length; c++) {
        tone({ freq: chord[c], type: 'triangle', dur: 0.65, vol: 0.12, delay: chordAt, attack: 0.02 });
      }
      // sparkle tail
      tone({ freq: 1568, to: 2093, type: 'sine', dur: 0.28, vol: 0.07, delay: chordAt + 0.12 });
      tone({ freq: 2093, to: 2637, type: 'sine', dur: 0.3, vol: 0.05, delay: chordAt + 0.24 });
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
    hint: function () {
      count('hint');
      if (!audible()) return;
      tone({ freq: 880, to: 1760, type: 'triangle', dur: 0.2, vol: 0.13 });
      tone({ freq: 1320, to: 2637, type: 'sine', dur: 0.22, vol: 0.07, delay: 0.05 });
    },
    start: function () {
      count('start');
      if (!audible()) return;
      tone({ freq: 392, to: 523.25, type: 'triangle', dur: 0.14, vol: 0.13 });
      tone({ freq: 523.25, type: 'sine', dur: 0.14, vol: 0.08, delay: 0.09 });
    },
    reset: function () {
      count('reset');
      if (!audible()) return;
      tone({ freq: 440, to: 260, type: 'triangle', dur: 0.16, vol: 0.11 });
    }
  };

  root.GridPulseAudio = {
    /** Must be called from a user gesture the first time (browsers autoplay policy). */
    unlock: function () {
      ensure();
    },
    play: function (name, arg) {
      var fn = sfx[name];
      if (!fn) return false;
      // Create the context lazily even if muted, so the first unmute works instantly.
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
