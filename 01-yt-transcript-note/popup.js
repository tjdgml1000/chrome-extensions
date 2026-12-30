/**
 * YT Note — popup controller
 * Talks to content.js (extraction) + background.js (timedtext fetch fallback),
 * formats the note with lib/core.js, and handles copy / .md download / settings.
 *
 * Freemium / Pro: see config.js. No payment or gate is enforced — the Pro items
 * are placeholders in this free-trial build.
 */
(function () {
  'use strict';

  var Core = window.YTNoteCore;
  var I18n = window.YTNoteI18n;
  var CONFIG = window.YTNoteConfig || {};
  var DEMO_DATA = window.YTNOTE_DEMO || null;

  var STORAGE_KEY = 'ytnote.settings.v1';
  var params = new URLSearchParams(location.search);
  var DEMO = params.has('demo');

  function $(sel, root) { return (root || document).querySelector(sel); }
  function $$(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }

  var state = {
    lang: 'ko',
    theme: 'system',
    includeTimestamps: true,
    includePromptHeader: true,
    view: 'loading',      // loading | empty | ready
    emptyKind: null,      // notYoutube | noCaptions | error
    note: null,
    markdown: '',
    busy: false,
    toastTimer: null,
    copyTimer: null
  };

  /* ------------------------------------------------------------------ */
  /* Settings storage                                                    */
  /* ------------------------------------------------------------------ */

  function hasChromeStorage() {
    return typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local;
  }

  function preferredDefaultLang() {
    try {
      if (typeof chrome !== 'undefined' && chrome.i18n && chrome.i18n.getUILanguage) {
        return I18n.normalizeLang(chrome.i18n.getUILanguage());
      }
    } catch (e) {}
    return I18n.normalizeLang(navigator.language || 'ko');
  }

  function storageGet() {
    return new Promise(function (resolve) {
      try {
        if (hasChromeStorage()) {
          chrome.storage.local.get(STORAGE_KEY, function (obj) {
            resolve((obj && obj[STORAGE_KEY]) || {});
          });
          return;
        }
      } catch (e) {}
      resolve({});
    });
  }

  function storageSet(value) {
    return new Promise(function (resolve) {
      try {
        if (hasChromeStorage()) {
          var payload = {};
          payload[STORAGE_KEY] = value;
          chrome.storage.local.set(payload, function () { resolve(); });
          return;
        }
      } catch (e) {}
      resolve();
    });
  }

  function settingsObject() {
    return {
      lang: state.lang,
      theme: state.theme,
      includeTimestamps: state.includeTimestamps,
      includePromptHeader: state.includePromptHeader
    };
  }

  function persist() {
    storageSet(settingsObject());
  }

  /* ------------------------------------------------------------------ */
  /* Theme + i18n                                                        */
  /* ------------------------------------------------------------------ */

  function resolveTheme() {
    if (state.theme === 'light' || state.theme === 'dark') return state.theme;
    try {
      return window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
    } catch (e) {
      return 'light';
    }
  }

  function applyTheme() {
    document.documentElement.setAttribute('data-theme', resolveTheme());
    document.documentElement.setAttribute('data-theme-pref', state.theme);
    var btn = $('#themeToggle');
    if (btn) {
      btn.textContent = state.theme === 'system' ? '🖥' : (state.theme === 'light' ? '☀' : '☾');
      btn.title = I18n.t(state.lang, 'theme_' + state.theme);
      btn.setAttribute('aria-label', I18n.t(state.lang, 'themeToggleTitle'));
    }
  }

  function applyI18n() {
    document.documentElement.lang = state.lang;
    $$('[data-i18n]').forEach(function (el) {
      el.textContent = I18n.t(state.lang, el.getAttribute('data-i18n'));
    });
    $$('[data-i18n-title]').forEach(function (el) {
      el.title = I18n.t(state.lang, el.getAttribute('data-i18n-title'));
    });
    $$('[data-i18n-aria]').forEach(function (el) {
      el.setAttribute('aria-label', I18n.t(state.lang, el.getAttribute('data-i18n-aria')));
    });
    var langBtn = $('#langToggle');
    if (langBtn) {
      langBtn.textContent = state.lang === 'ko' ? 'EN' : '한';
      langBtn.title = I18n.t(state.lang, 'langToggleTitle');
    }
    applyTheme();
    if (state.view === 'empty') renderEmpty();
    if (state.view === 'ready') renderReady();
  }

  /* ------------------------------------------------------------------ */
  /* View rendering                                                      */
  /* ------------------------------------------------------------------ */

  function renderView() {
    $('#viewLoading').hidden = state.view !== 'loading';
    $('#viewEmpty').hidden = state.view !== 'empty';
    $('#viewReady').hidden = state.view !== 'ready';
    if (state.view === 'empty') renderEmpty();
    if (state.view === 'ready') renderReady();
  }

  function renderEmpty() {
    var kind = state.emptyKind || 'error';
    var map = {
      notYoutube: { icon: '🧭', title: 'notYoutube_title', desc: 'notYoutube_desc', retry: false },
      noCaptions: { icon: '💬', title: 'noCaptions_title', desc: 'noCaptions_desc', retry: true },
      error: { icon: '⚠️', title: 'error_title', desc: 'error_desc', retry: true }
    };
    var cfg = map[kind] || map.error;
    $('#emptyIcon').textContent = cfg.icon;
    $('#emptyTitle').textContent = I18n.t(state.lang, cfg.title);
    $('#emptyDesc').textContent = I18n.t(state.lang, cfg.desc);
    var detail = '';
    if (kind === 'noCaptions' && state.note && state.note.meta && state.note.meta.title) {
      detail = state.note.meta.title;
    }
    $('#emptyDetail').textContent = detail;
    $('#emptyDetail').hidden = !detail;
    $('#retryBtn').hidden = !cfg.retry;
  }

  function renderReady() {
    var n = state.note;
    if (!n) return;
    var meta = n.meta || {};

    $('#videoTitle').textContent = meta.title || '';
    $('#videoTitle').title = meta.title || '';
    $('#videoChannel').textContent = meta.channel || '—';
    var dur = $('#videoDuration');
    dur.textContent = meta.durationSec ? Core.formatTimestamp(meta.durationSec) : '';
    dur.hidden = !meta.durationSec;
    $('#metaDot').hidden = !meta.durationSec;

    var badge = $('#sourceBadge');
    var badgeKey = 'source_panel';
    var badgeAttr = 'panel';
    if (n.source === 'track') {
      badgeKey = n.sourceDetail === 'auto' ? 'source_auto' : 'source_manual';
      badgeAttr = n.sourceDetail === 'auto' ? 'auto' : 'manual';
    }
    badge.textContent = I18n.t(state.lang, badgeKey);
    badge.setAttribute('data-source', badgeAttr);

    var tracks = Array.isArray(n.tracks) ? n.tracks : [];
    var select = $('#trackSelect');
    var showTracks = tracks.length > 1;
    $('#trackRow').hidden = !showTracks;
    if (showTracks) {
      select.innerHTML = '';
      var active = n.activeTrack;
      if (!active) {
        // DOM-panel fallback: no active caption track, show a neutral placeholder
        var ph = document.createElement('option');
        ph.value = '';
        ph.textContent = I18n.t(state.lang, 'source_panel');
        select.appendChild(ph);
      }
      tracks.forEach(function (tr, i) {
        var opt = document.createElement('option');
        opt.value = String(i);
        opt.textContent = tr.label + (tr.isAuto ? ' · ' + I18n.t(state.lang, 'source_auto') : '');
        select.appendChild(opt);
      });
      if (active) {
        for (var i = 0; i < tracks.length; i++) {
          if (tracks[i].languageCode === active.languageCode && (tracks[i].kind || '') === (active.kind || '')) {
            select.value = String(i);
            break;
          }
        }
      } else {
        select.value = '';
      }
      select.disabled = n.source !== 'track';
    }

    updateOutput();
  }

  function formatReadTime(minutes) {
    if (!minutes || minutes < 1) {
      var sec = Math.max(10, Math.round((minutes || 0) * 60));
      return I18n.t(state.lang, 'readTimeSec', { n: sec });
    }
    return I18n.t(state.lang, 'readTimeMin', { n: Math.round(minutes) });
  }

  function updateOutput() {
    if (state.view !== 'ready' || !state.note) return;
    var n = state.note;
    var meta = n.meta || {};
    var markdown = Core.formatMarkdown({
      title: meta.title,
      channel: meta.channel,
      url: meta.url,
      durationSec: meta.durationSec,
      cues: n.cues || [],
      includeTimestamps: state.includeTimestamps,
      includePromptHeader: state.includePromptHeader,
      lang: state.lang,
      trackLabel: n.activeTrack ? n.activeTrack.label : ''
    });
    state.markdown = markdown;
    $('#preview').textContent = markdown;

    var stats = Core.getStats(markdown);
    var locale = state.lang === 'ko' ? 'ko-KR' : 'en-US';
    $('#statChars').textContent = stats.chars.toLocaleString(locale);
    $('#statWords').textContent = stats.words.toLocaleString(locale);
    $('#statLines').textContent = stats.lines.toLocaleString(locale);
    $('#statRead').textContent = formatReadTime(stats.readingMinutes);
  }

  function toast(message) {
    var el = $('#toast');
    if (!el) return;
    el.textContent = message;
    el.classList.add('show');
    clearTimeout(state.toastTimer);
    state.toastTimer = setTimeout(function () { el.classList.remove('show'); }, 2400);
  }

  /* ------------------------------------------------------------------ */
  /* Extension plumbing: read page player response, message content.js   */
  /* ------------------------------------------------------------------ */

  /**
   * Runs in the page's MAIN world via chrome.scripting.executeScript.
   * Must be fully self-contained (no closure references).
   */
  function pageReadPlayerResponse() {
    try {
      var pr = window.ytInitialPlayerResponse;
      if (!pr) return null;
      var vd = pr.videoDetails || {};
      var renderer = pr.captions && pr.captions.playerCaptionsTracklistRenderer;
      var list = (renderer && Array.isArray(renderer.captionTracks)) ? renderer.captionTracks : [];
      var tracks = [];
      for (var i = 0; i < list.length; i++) {
        var t = list[i] || {};
        if (typeof t.baseUrl !== 'string') continue;
        var name = null;
        if (t.name) {
          if (typeof t.name.simpleText === 'string') {
            name = { simpleText: t.name.simpleText };
          } else if (Array.isArray(t.name.runs)) {
            name = { runs: t.name.runs.map(function (r) { return { text: (r && r.text) || '' }; }) };
          }
        }
        tracks.push({
          baseUrl: t.baseUrl,
          languageCode: t.languageCode || '',
          kind: t.kind || '',
          name: name
        });
      }
      return {
        status: (pr.playabilityStatus && pr.playabilityStatus.status) || '',
        videoDetails: {
          videoId: vd.videoId || '',
          title: vd.title || '',
          author: vd.author || '',
          lengthSeconds: vd.lengthSeconds || '0'
        },
        captionTracks: tracks
      };
    } catch (e) {
      return null;
    }
  }

  function sendTabMessage(tabId, message) {
    return new Promise(function (resolve, reject) {
      try {
        chrome.tabs.sendMessage(tabId, message, function (resp) {
          var err = chrome.runtime.lastError;
          if (err) reject(new Error(err.message || 'sendMessage failed'));
          else resolve(resp);
        });
      } catch (e) {
        reject(e);
      }
    });
  }

  function isWatchUrl(url) {
    try {
      var u = new URL(url);
      if (!/(^|\.)youtube\.com$/i.test(u.hostname)) return false;
      if (u.pathname !== '/watch') return false;
      return !!u.searchParams.get('v');
    } catch (e) {
      return false;
    }
  }

  async function extractFromVideo(track) {
    var tabs = await chrome.tabs.query({ active: true, currentWindow: true });
    var tab = tabs && tabs[0];
    if (!tab || typeof tab.id !== 'number') return { error: 'NO_TAB' };
    if (!isWatchUrl(tab.url || '')) return { error: 'NOT_YOUTUBE' };

    var currentVid = null;
    try { currentVid = new URL(tab.url).searchParams.get('v'); } catch (e) {}

    // Preferred: live ytInitialPlayerResponse from the page's MAIN world (SPA-safe).
    var page = null;
    try {
      var results = await chrome.scripting.executeScript({
        target: { tabId: tab.id },
        world: 'MAIN',
        func: pageReadPlayerResponse
      });
      page = results && results[0] ? results[0].result : null;
    } catch (e) {
      page = null;
    }
    if (page && page.videoDetails && page.videoDetails.videoId && currentVid &&
        page.videoDetails.videoId !== currentVid) {
      page = null; // stale variable from a previous SPA navigation
    }

    var message = {
      type: 'YTNOTE_EXTRACT',
      options: { track: track || null, page: page, uiLang: state.lang }
    };

    try {
      return await sendTabMessage(tab.id, message);
    } catch (e) {
      // Content script not present yet (e.g. extension was reloaded) -> inject and retry once.
      try {
        await chrome.scripting.executeScript({
          target: { tabId: tab.id },
          files: ['lib/core.js', 'content.js']
        });
        return await sendTabMessage(tab.id, message);
      } catch (e2) {
        return { error: 'NO_CONTENT_SCRIPT' };
      }
    }
  }

  /* ------------------------------------------------------------------ */
  /* Main run flow                                                       */
  /* ------------------------------------------------------------------ */

  function buildDemoResult() {
    if (!DEMO_DATA) return { error: 'DEMO_MISSING' };
    var demo = DEMO_DATA[state.lang] || DEMO_DATA.ko;
    var tracks = DEMO_DATA.tracks || [];
    var active = null;
    for (var i = 0; i < tracks.length; i++) {
      if (tracks[i].languageCode === state.lang) { active = tracks[i]; break; }
    }
    if (!active) active = tracks[0] || null;
    return {
      ok: true,
      meta: demo.meta,
      tracks: tracks,
      activeTrack: active,
      cues: demo.cues,
      source: 'track',
      sourceDetail: 'manual'
    };
  }

  async function run(track) {
    if (state.busy) return;
    state.busy = true;
    state.view = 'loading';
    renderView();
    try {
      var res;
      if (DEMO) {
        res = buildDemoResult();
      } else if (typeof chrome === 'undefined' || !chrome.tabs || !chrome.scripting) {
        res = { error: 'NO_EXTENSION_APIS' };
      } else {
        res = await extractFromVideo(track || null);
      }

      if (!res || res.error) {
        state.emptyKind = (res && res.error === 'NOT_YOUTUBE') ? 'notYoutube' : 'error';
        state.note = null;
        state.view = 'empty';
      } else if (!res.cues || !res.cues.length) {
        state.emptyKind = 'noCaptions';
        state.note = res;
        state.view = 'empty';
      } else {
        state.note = res;
        state.view = 'ready';
      }
    } catch (e) {
      state.emptyKind = 'error';
      state.note = null;
      state.view = 'empty';
    } finally {
      state.busy = false;
      renderView();
    }
  }

  /* ------------------------------------------------------------------ */
  /* Copy / download                                                     */
  /* ------------------------------------------------------------------ */

  async function copyMarkdown() {
    if (!state.markdown) return;
    var ok = false;
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(state.markdown);
        ok = true;
      }
    } catch (e) {
      ok = false;
    }
    if (!ok) {
      try {
        var ta = document.createElement('textarea');
        ta.value = state.markdown;
        ta.setAttribute('readonly', '');
        ta.style.position = 'fixed';
        ta.style.top = '0';
        ta.style.left = '0';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        ok = document.execCommand('copy');
        document.body.removeChild(ta);
      } catch (e2) {
        ok = false;
      }
    }

    if (ok) {
      toast(I18n.t(state.lang, 'toastCopied'));
      var btn = $('#copyBtn');
      btn.textContent = I18n.t(state.lang, 'copyBtnDone');
      btn.classList.add('is-done');
      clearTimeout(state.copyTimer);
      state.copyTimer = setTimeout(function () {
        btn.textContent = I18n.t(state.lang, 'copyBtn');
        btn.classList.remove('is-done');
      }, 1600);
    } else {
      toast(I18n.t(state.lang, 'toastCopyFailed'));
    }
  }

  function downloadMarkdown() {
    if (!state.markdown) return;
    var meta = (state.note && state.note.meta) || {};
    var filename = Core.slugifyFilename(meta.title || 'youtube-note', new Date());
    var blob = new Blob([state.markdown], { type: 'text/markdown;charset=utf-8' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.rel = 'noopener';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
    toast(I18n.t(state.lang, 'toastDownloaded'));
  }

  /* ------------------------------------------------------------------ */
  /* Events & init                                                       */
  /* ------------------------------------------------------------------ */

  function bindEvents() {
    $('#optTimestamps').addEventListener('change', function (e) {
      state.includeTimestamps = !!e.target.checked;
      persist();
      updateOutput();
    });

    $('#optPrompt').addEventListener('change', function (e) {
      state.includePromptHeader = !!e.target.checked;
      persist();
      updateOutput();
    });

    $('#copyBtn').addEventListener('click', copyMarkdown);
    $('#downloadBtn').addEventListener('click', downloadMarkdown);

    $('#refreshBtn').addEventListener('click', function () { run(null); });
    $('#retryBtn').addEventListener('click', function () { run(null); });

    $('#langToggle').addEventListener('click', function () {
      state.lang = state.lang === 'ko' ? 'en' : 'ko';
      persist();
      applyI18n();
    });

    $('#themeToggle').addEventListener('click', function () {
      var order = ['system', 'light', 'dark'];
      var idx = order.indexOf(state.theme);
      state.theme = order[(idx + 1) % order.length];
      persist();
      applyTheme();
    });

    $('#trackSelect').addEventListener('change', function (e) {
      if (e.target.value === '') return; // placeholder option (DOM panel source)
      var idx = parseInt(e.target.value, 10);
      var tracks = (state.note && state.note.tracks) || [];
      var tr = tracks[idx];
      if (!tr) return;
      if (DEMO) {
        var demo = DEMO_DATA && (DEMO_DATA[tr.languageCode] || DEMO_DATA[state.lang] || DEMO_DATA.ko);
        if (demo) {
          state.note = Object.assign({}, state.note, {
            cues: demo.cues,
            meta: demo.meta,
            activeTrack: tr,
            sourceDetail: tr.isAuto ? 'auto' : 'manual'
          });
          renderReady();
        }
        return;
      }
      run({ languageCode: tr.languageCode, kind: tr.kind || '' });
    });

    // Pro placeholders: informational only, never blocking (free-trial build).
    $$('.pro-item').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var key = 'pro_' + btn.getAttribute('data-feature');
        toast(I18n.t(state.lang, 'proSoonToast', { name: I18n.t(state.lang, key) }));
      });
    });

    try {
      window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', function () {
        if (state.theme === 'system') applyTheme();
      });
    } catch (e) {}
  }

  async function init() {
    var saved = await storageGet();
    state.lang = I18n.normalizeLang(saved.lang || params.get('lang') || preferredDefaultLang());
    state.theme = saved.theme || params.get('theme') || 'system';
    state.includeTimestamps = typeof saved.includeTimestamps === 'boolean'
      ? saved.includeTimestamps
      : params.get('ts') !== '0';
    state.includePromptHeader = typeof saved.includePromptHeader === 'boolean'
      ? saved.includePromptHeader
      : params.get('prompt') !== '0';

    // URL params win (used by demo / store screenshots)
    if (params.get('lang')) state.lang = I18n.normalizeLang(params.get('lang'));
    if (params.get('theme')) {
      var t = params.get('theme');
      state.theme = (t === 'dark' || t === 'light') ? t : 'system';
    }
    if (params.get('ts') === '0') state.includeTimestamps = false;
    if (params.get('prompt') === '0') state.includePromptHeader = false;

    $('#optTimestamps').checked = state.includeTimestamps;
    $('#optPrompt').checked = state.includePromptHeader;
    if (DEMO) $('#demoBanner').hidden = false;

    applyI18n();
    bindEvents();
    await run(null);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
