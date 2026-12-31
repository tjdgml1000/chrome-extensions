/* ============================================================================
 * GridPulse — Ad Break Adapter (single integration surface for every portal)
 * ----------------------------------------------------------------------------
 * The game only ever talks to `GridPulseAds`. Which ad network is behind it is
 * decided at runtime by looking for the portal SDK that the host page loaded:
 *
 *   1. 'crazygames'  window.CrazyGames.SDK          (CrazyGames SDK v3)
 *   2. 'playgama'    window.bridge                  (Playgama Bridge SDK v2)
 *   3. 'google'      window.adBreak                 (Google H5 Games Ads)
 *   4. 'standalone'  none of the above -> safe local simulation (no network)
 *
 * HOW TO ENABLE A PORTAL (see PORTAL_SUBMIT_KIT.md for the full checklist)
 * ---------------------------------------------------------------------------
 *   CrazyGames (Full Launch build) — add to <head> BEFORE the game scripts:
 *     <script src="https://sdk.crazygames.com/crazygames-sdk-v3.js"></script>
 *   Playgama (Qualification +) — first script in <head>:
 *     <script src="https://bridge.playgama.com/v2/stable/playgama-bridge.js"></script>
 *     (and keep playgama-bridge-config.json next to index.html)
 *   In the standalone build shipped in dist/, none of these tags are present,
 *   so the adapter stays in 'standalone' mode and makes zero network requests.
 *
 * AD RULES ENFORCED HERE
 * ----------------------
 *   - Interstitial ONLY at a natural break: after a stage is cleared, when the
 *     player presses "Next Stage". Never mid-play. Gated to every 3rd stage
 *     clear (cfg.interstitialEveryStages) + a standalone 90s cooldown.
 *   - Rewarded ONLY from an explicit user tap (Hint / Skip). The reward is
 *     granted only when the ad finished ("rewarded"/"adFinished"), never on
 *     error / closed / unfilled.
 *   - While any ad is on screen, onAdStart -> the app mutes audio, pauses the
 *     timer, shows a blocking curtain and ignores input. onAdEnd restores.
 *   - Portal SDKs pace ads themselves (CrazyGames: max 1 midgame / 3 min;
 *     Playgama Bridge: minimumDelayBetweenInterstitial). We deliberately do
 *     NOT add a timer on top for those providers.
 * ========================================================================== */
(function (root) {
  'use strict';

  var cfg = {
    interstitialEveryStages: 3, // interstitial after every 3rd cleared stage
    minIntervalMs: 90000,      // standalone simulation cooldown only
    simulatedAdMs: 420         // standalone "simulated ad" curtain duration
  };

  var provider = 'standalone';
  var ready = false;
  var initPromise = null;
  var hooks = {
    onAdStart: function () {},
    onAdEnd: function () {},
    onPlatformMuteChange: function () {}
  };

  var state = {
    stageClears: 0,          // stages cleared since load (never reset)
    stageClearsSinceAd: 0,   // used for the every-3 gate
    lastInterstitialAt: 0,
    adBusy: false,
    platformMuteAudio: false,
    cgLoading: false
  };
  var log = [];
  var cgSdk = null;
  var pgBridge = null;

  function now() { return Date.now(); }
  function logEvent(entry) {
    entry.ts = now();
    log.push(entry);
    if (log.length > 200) log.shift();
  }

  /* ------------------------------------------------------------ detection */
  function detect() {
    if (root.CrazyGames && root.CrazyGames.SDK && typeof root.CrazyGames.SDK.init === 'function') return 'crazygames';
    if (root.bridge && root.bridge.advertisement && typeof root.bridge.advertisement.showInterstitial === 'function') return 'playgama';
    if (typeof root.adBreak === 'function') return 'google';
    return 'standalone';
  }

  /* ------------------------------------------------------------ CrazyGames */
  function initCrazyGames(SDK) {
    cgSdk = SDK;
    return Promise.resolve()
      .then(function () { return SDK.init(); })
      .then(function () {
        // 'disabled' = hosted on a domain that is neither CrazyGames nor localhost.
        // Modules throw in that environment, so fall back to local standalone mode.
        var env = SDK.environment;
        if (env === 'disabled') {
          logEvent({ type: 'init', provider: 'crazygames', result: 'disabled-fallback-standalone' });
          return false;
        }
        try {
          // Full Implementation requirement: respect CrazyGames' mute setting.
          if (SDK.game && SDK.game.settings) {
            state.platformMuteAudio = !!SDK.game.settings.muteAudio;
          }
          if (SDK.game && typeof SDK.game.addSettingsChangeListener === 'function') {
            SDK.game.addSettingsChangeListener(function (s) {
              state.platformMuteAudio = !!(s && s.muteAudio);
              hooks.onPlatformMuteChange(state.platformMuteAudio);
            });
          }
          if (SDK.game && typeof SDK.game.loadingStart === 'function') {
            SDK.game.loadingStart();
            state.cgLoading = true;
          }
        } catch (e) { /* keep the game playable even if a module is missing */ }
        logEvent({ type: 'init', provider: 'crazygames', result: 'ok', env: env });
        return true;
      })
      .catch(function (err) {
        logEvent({ type: 'init', provider: 'crazygames', result: 'error', message: String(err && err.message || err) });
        return false;
      });
  }

  function cgRequestAd(type, placement) {
    return new Promise(function (resolve) {
      var settled = false;
      function finish(v) {
        if (settled) return;
        settled = true;
        state.adBusy = false;
        resolve(v);
      }
      state.adBusy = true;
      try {
        // CrazyGames SDK v3 — all three callbacks are mandatory.
        // `midgame`: natural breaks (level done). `rewarded`: player opted in.
        cgSdk.ad.requestAd(type === 'rewarded' ? 'rewarded' : 'midgame', {
          adStarted: function () {
            hooks.onAdStart(type, placement);
          },
          adFinished: function () {
            hooks.onAdEnd(type, placement, 'finished');
            finish(type === 'rewarded'
              ? { result: 'granted', granted: true, shown: true }
              : { result: 'shown', granted: false, shown: true });
          },
          adError: function (err) {
            hooks.onAdEnd(type, placement, 'error');
            finish({
              result: 'error',
              granted: false,
              shown: false,
              code: err && err.code,
              message: err && err.message
            });
          }
        });
      } catch (e) {
        finish({ result: 'error', granted: false, shown: false, message: String(e) });
      }
    });
  }

  /* -------------------------------------------------------------- Playgama */
  function initPlaygama(bridge) {
    pgBridge = bridge;
    var p;
    try {
      p = typeof bridge.initialize === 'function' ? bridge.initialize() : Promise.resolve();
    } catch (e) {
      p = Promise.resolve();
    }
    return Promise.resolve(p)
      .catch(function () { /* mock platform: safe defaults */ })
      .then(function () {
        logEvent({ type: 'init', provider: 'playgama', result: 'ok' });
        return true;
      });
  }

  function pgEventName(key, fallback) {
    try {
      if (pgBridge.EVENT_NAME && pgBridge.EVENT_NAME[key]) return pgBridge.EVENT_NAME[key];
    } catch (e) {}
    return fallback;
  }

  function pgOn(eventName, cb) {
    try { pgBridge.advertisement.on(eventName, cb); } catch (e) {}
  }
  function pgOff(eventName, cb) {
    try {
      if (typeof pgBridge.advertisement.off === 'function') pgBridge.advertisement.off(eventName, cb);
      else if (typeof pgBridge.advertisement.removeEventListener === 'function') pgBridge.advertisement.removeEventListener(eventName, cb);
    } catch (e) {}
  }

  function pgShowInterstitial(placement) {
    return new Promise(function (resolve) {
      var adv = pgBridge.advertisement;
      var settled = false;
      if (adv.isInterstitialSupported === false) {
        resolve({ result: 'unsupported', shown: false, granted: false });
        return;
      }
      var evt = pgEventName('INTERSTITIAL_STATE_CHANGED', 'interstitial_state_changed');
      function finish(result, shown) {
        if (settled) return;
        settled = true;
        state.adBusy = false;
        pgOff(evt, onState);
        hooks.onAdEnd('interstitial', placement, result);
        resolve({ result: result, shown: shown, granted: false });
      }
      function onState(s) {
        if (s === 'opened') {
          if (!state.adBusy) {
            state.adBusy = true;
            hooks.onAdStart('interstitial', placement);
          }
        } else if (s === 'closed') {
          finish('shown', true);
        } else if (s === 'failed') {
          finish('skipped', false);
        }
      }
      pgOn(evt, onState);
      try {
        // Bridge paces interstitials itself (minimumDelayBetweenInterstitial).
        adv.showInterstitial(placement);
      } catch (e) {
        finish('error', false);
      }
    });
  }

  function pgShowRewarded(placement) {
    return new Promise(function (resolve) {
      var adv = pgBridge.advertisement;
      var settled = false;
      if (adv.isRewardedSupported === false) {
        resolve({ result: 'unsupported', granted: false, shown: false });
        return;
      }
      var evt = pgEventName('REWARDED_STATE_CHANGED', 'rewarded_state_changed');
      function finish(result) {
        if (settled) return;
        settled = true;
        state.adBusy = false;
        pgOff(evt, onState);
        hooks.onAdEnd('rewarded', placement, result);
        resolve({ result: result, granted: result === 'rewarded', shown: result === 'rewarded' || result === 'closed' });
      }
      function onState(s) {
        if (s === 'opened') {
          if (!state.adBusy) {
            state.adBusy = true;
            hooks.onAdStart('rewarded', placement);
          }
        } else if (s === 'rewarded') {
          // Reward ONLY in the 'rewarded' state (never on plain 'closed').
          finish('rewarded');
        } else if (s === 'closed') {
          finish('closed');
        } else if (s === 'failed') {
          finish('failed');
        }
      }
      pgOn(evt, onState);
      try {
        adv.showRewarded(placement);
      } catch (e) {
        finish('failed');
      }
    });
  }

  /* ------------------------------------------------------- Google H5 Ads */
  function googleShowAd(type, placement) {
    return new Promise(function (resolve) {
      if (typeof root.adBreak !== 'function') {
        resolve({ result: 'error', granted: false, shown: false });
        return;
      }
      var settled = false;
      var rewardViewed = false;
      var started = false;
      function finish(result) {
        if (settled) return;
        settled = true;
        state.adBusy = false;
        hooks.onAdEnd(type, placement, result);
        resolve({
          result: result,
          granted: type === 'rewarded' ? result === 'rewarded' : false,
          shown: result === 'shown' || result === 'rewarded'
        });
      }
      var params = {
        type: type === 'rewarded' ? 'reward' : 'next',
        name: placement,
        beforeAd: function () {
          started = true;
          state.adBusy = true;
          hooks.onAdStart(type, placement);
        },
        afterAd: function () {},
        adBreakDone: function (info) {
          var bs = info && info.breakStatus;
          if (type === 'rewarded') {
            finish(rewardViewed ? 'rewarded' : (bs === 'viewed' ? 'rewarded' : (started ? 'closed' : 'skipped')));
          } else {
            finish(started ? 'shown' : 'skipped');
          }
        }
      };
      if (type === 'rewarded') {
        params.beforeReward = function (showAdFn) { if (typeof showAdFn === 'function') showAdFn(); };
        params.adViewed = function () { rewardViewed = true; };
        params.adDismissed = function () {};
      }
      state.adBusy = true;
      try {
        root.adBreak(params);
      } catch (e) {
        state.adBusy = false;
        finish('error');
      }
    });
  }

  /* ----------------------------------------------------------- simulation */
  function simulateAd(type, placement) {
    return new Promise(function (resolve) {
      state.adBusy = true;
      hooks.onAdStart(type, placement);
      var ms = Math.max(0, cfg.simulatedAdMs);
      setTimeout(function () {
        state.adBusy = false;
        hooks.onAdEnd(type, placement, 'finished');
        var granted = type === 'rewarded';
        resolve({
          result: granted ? 'granted' : 'shown',
          granted: granted,
          shown: true,
          simulated: true
        });
      }, ms);
    });
  }

  /* ------------------------------------------------------------- public API */
  function init(opts) {
    opts = opts || {};
    if (typeof opts.onAdStart === 'function') hooks.onAdStart = opts.onAdStart;
    if (typeof opts.onAdEnd === 'function') hooks.onAdEnd = opts.onAdEnd;
    if (typeof opts.onPlatformMuteChange === 'function') hooks.onPlatformMuteChange = opts.onPlatformMuteChange;
    if (opts.simulatedAdMs !== undefined) cfg.simulatedAdMs = opts.simulatedAdMs;
    if (opts.interstitialEveryStages !== undefined) cfg.interstitialEveryStages = opts.interstitialEveryStages;
    if (initPromise) return initPromise;

    provider = detect();
    if (provider === 'crazygames') {
      initPromise = initCrazyGames(root.CrazyGames.SDK).then(function (ok) {
        if (!ok) provider = 'standalone';
        ready = true;
        return provider;
      });
    } else if (provider === 'playgama') {
      initPromise = initPlaygama(root.bridge).then(function () {
        ready = true;
        return provider;
      });
    } else {
      ready = true;
      logEvent({ type: 'init', provider: provider, result: 'ok' });
      initPromise = Promise.resolve(provider);
    }
    return initPromise;
  }

  /** Called by the app once the first playable frame is on screen. */
  function notifyGameReady() {
    if (provider === 'playgama' && pgBridge) {
      try {
        if (typeof pgBridge.setGameLoadingProgress === 'function') pgBridge.setGameLoadingProgress(100);
        if (pgBridge.platform && typeof pgBridge.platform.sendMessage === 'function') {
          pgBridge.platform.sendMessage('game_ready');
        }
      } catch (e) {}
    }
    if (provider === 'crazygames' && cgSdk) {
      try {
        if (state.cgLoading && cgSdk.game && typeof cgSdk.game.loadingStop === 'function') {
          cgSdk.game.loadingStop();
          state.cgLoading = false;
        }
      } catch (e) {}
    }
    logEvent({ type: 'game_ready', provider: provider });
  }

  /** Forward gameplay start/stop to the portal (CrazyGames requirement). */
  function gameplayStart() {
    if (provider === 'crazygames' && cgSdk && cgSdk.game && typeof cgSdk.game.gameplayStart === 'function') {
      try { cgSdk.game.gameplayStart(); } catch (e) {}
    }
  }
  function gameplayStop() {
    if (provider === 'crazygames' && cgSdk && cgSdk.game && typeof cgSdk.game.gameplayStop === 'function') {
      try { cgSdk.game.gameplayStop(); } catch (e) {}
    }
  }
  function happytime() {
    if (provider === 'crazygames' && cgSdk && cgSdk.game && typeof cgSdk.game.happytime === 'function') {
      try { cgSdk.game.happytime(); } catch (e) {}
    }
  }

  /** App calls this when a stage is completed (not on daily solves). */
  function notifyStageCleared() {
    state.stageClears++;
    logEvent({ type: 'stage_cleared', count: state.stageClears });
    return state.stageClears;
  }

  function isRewardedSupported() {
    if (!ready || state.adBusy) return false;
    if (provider === 'playgama' && pgBridge) {
      try { return pgBridge.advertisement.isRewardedSupported !== false; } catch (e) { return false; }
    }
    return provider === 'standalone' || provider === 'crazygames' || provider === 'google';
  }

  /**
   * Show an interstitial at a natural break (stage transition only).
   * Gate: only on every Nth cleared stage (default 3) — and 'skipped' otherwise.
   * @returns {Promise<{result:string, shown:boolean, granted:boolean}>}
   */
  function showInterstitial(placement) {
    placement = placement || 'stage_clear';
    if (!ready || state.adBusy) {
      return Promise.resolve({ result: 'busy', shown: false, granted: false });
    }
    if (state.stageClears === 0 || state.stageClears % cfg.interstitialEveryStages !== 0) {
      logEvent({ type: 'interstitial', placement: placement, result: 'gate_skip', stageClears: state.stageClears });
      return Promise.resolve({ result: 'gate_skip', shown: false, granted: false });
    }
    if (provider === 'standalone') {
      if (state.lastInterstitialAt && now() - state.lastInterstitialAt < cfg.minIntervalMs) {
        logEvent({ type: 'interstitial', placement: placement, result: 'cooldown_skip' });
        return Promise.resolve({ result: 'cooldown_skip', shown: false, granted: false });
      }
      state.lastInterstitialAt = now();
      state.stageClearsSinceAd = 0;
      return simulateAd('interstitial', placement).then(function (r) {
        logEvent({ type: 'interstitial', placement: placement, result: r.result, simulated: true });
        return r;
      });
    }
    var req = provider === 'crazygames' ? cgRequestAd('interstitial', placement)
      : provider === 'playgama' ? pgShowInterstitial(placement)
        : googleShowAd('interstitial', placement);
    return req.then(function (r) {
      logEvent({ type: 'interstitial', placement: placement, result: r.result, shown: !!r.shown });
      return r;
    });
  }

  /**
   * Show a rewarded ad (only from an explicit user tap).
   * @returns {Promise<{granted:boolean, result:string, shown:boolean}>}
   */
  function showRewarded(placement) {
    placement = placement || 'reward';
    if (!ready || state.adBusy) {
      return Promise.resolve({ granted: false, result: 'busy', shown: false });
    }
    var req;
    if (provider === 'standalone') {
      req = simulateAd('rewarded', placement);
    } else if (provider === 'crazygames') {
      req = cgRequestAd('rewarded', placement);
    } else if (provider === 'playgama') {
      req = pgShowRewarded(placement);
    } else {
      req = googleShowAd('rewarded', placement);
    }
    return req.then(function (r) {
      logEvent({ type: 'rewarded', placement: placement, result: r.result, granted: !!r.granted, simulated: !!r.simulated });
      return r;
    });
  }

  /** QA / E2E introspection */
  function getState() {
    return {
      provider: provider,
      ready: ready,
      adBusy: state.adBusy,
      stageClears: state.stageClears,
      stageClearsSinceAd: state.stageClearsSinceAd,
      platformMuteAudio: state.platformMuteAudio,
      log: log.slice(),
      config: {
        interstitialEveryStages: cfg.interstitialEveryStages,
        minIntervalMs: cfg.minIntervalMs,
        simulatedAdMs: cfg.simulatedAdMs
      }
    };
  }
  function resetForTests() {
    state.stageClears = 0;
    state.lastInterstitialAt = 0;
    state.adBusy = false;
    log.length = 0;
  }

  root.GridPulseAds = {
    init: init,
    notifyGameReady: notifyGameReady,
    notifyStageCleared: notifyStageCleared,
    gameplayStart: gameplayStart,
    gameplayStop: gameplayStop,
    happytime: happytime,
    isRewardedSupported: isRewardedSupported,
    showInterstitial: showInterstitial,
    showRewarded: showRewarded,
    getState: getState,
    getProvider: function () { return provider; },
    resetForTests: resetForTests,
    config: cfg
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);
