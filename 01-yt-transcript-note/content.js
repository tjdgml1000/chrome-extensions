/**
 * YT Note — content script (runs on *.youtube.com/watch*)
 *
 * Extraction strategy (in order):
 *   1. captionTracks from ytInitialPlayerResponse (lightweight clone passed from popup's
 *      MAIN-world read, or parsed safely from inline <script> tags) -> fetch timedtext JSON3/XML.
 *   2. DOM transcript panel: open "Show transcript" (스크립트 표시), read
 *      ytd-transcript-segment-renderer / transcript-segment-view-model rows, then restore.
 *   3. Nothing found -> { source: 'none' } so the popup can show a clear message.
 */
(function () {
  'use strict';
  if (window.__YTNOTE_CONTENT_LOADED__) return;
  window.__YTNOTE_CONTENT_LOADED__ = true;

  var Core = window.YTNoteCore;
  if (!Core) return;

  var PANEL_WAIT_MS = 4500;
  var POLL_MS = 150;

  chrome.runtime.onMessage.addListener(function (msg, sender, sendResponse) {
    if (!msg || msg.type !== 'YTNOTE_EXTRACT') return;
    handleExtract(msg).then(function (res) {
      sendResponse(res);
    }).catch(function (err) {
      sendResponse({ ok: false, error: 'EXTRACT_FAILED', detail: String((err && err.message) || err) });
    });
    return true; // async response
  });

  /* ------------------------------------------------------------------ */
  /* Main handler                                                        */
  /* ------------------------------------------------------------------ */

  async function handleExtract(msg) {
    var options = msg.options || {};
    var page = options.page || null;
    var uiLang = options.uiLang === 'en' ? 'en' : 'ko';

    var scriptPlayer = null;
    function getScriptPlayer() {
      if (scriptPlayer === null) scriptPlayer = readPlayerFromScripts();
      return scriptPlayer;
    }

    var meta = buildMeta(page, getScriptPlayer);

    var tracks = [];
    if (page && Array.isArray(page.captionTracks) && page.captionTracks.length) {
      tracks = Core.normalizeCaptionTracks(page.captionTracks);
    }
    if (!tracks.length) {
      tracks = Core.extractCaptionTracks(getScriptPlayer());
    }

    var result = {
      ok: true,
      meta: meta,
      tracks: tracks.map(publicTrack),
      activeTrack: null,
      cues: [],
      source: 'none',
      sourceDetail: 'none'
    };

    /* 1) captionTracks -> timedtext fetch */
    if (tracks.length) {
      var chosen = Core.pickTrack(tracks, { preferredLang: uiLang, track: options.track || null });
      if (chosen) {
        var cues = await fetchTrackCues(chosen);
        if (cues && cues.length) {
          result.cues = cues;
          result.source = 'track';
          result.sourceDetail = chosen.isAuto ? 'auto' : 'manual';
          result.activeTrack = publicTrack(chosen);
          return result;
        }
      }
    }

    /* 2) DOM transcript panel */
    var domCues = await extractFromDomPanel();
    if (domCues && domCues.length) {
      result.cues = domCues;
      result.source = 'dom';
      result.sourceDetail = 'panel';
      return result;
    }

    /* 3) none */
    return result;
  }

  function publicTrack(t) {
    return {
      languageCode: t.languageCode || '',
      kind: t.kind || '',
      label: t.label || t.languageCode || '',
      isAuto: !!t.isAuto
    };
  }

  /* ------------------------------------------------------------------ */
  /* Metadata                                                            */
  /* ------------------------------------------------------------------ */

  function buildMeta(page, getScriptPlayer) {
    var dom = readDomMeta();
    var vdLite = page && page.videoDetails ? page.videoDetails : null;
    var meta = {
      title: Core.normalizeText((vdLite && vdLite.title) || dom.title || ''),
      channel: Core.normalizeText((vdLite && vdLite.author) || dom.channel || ''),
      videoId: (vdLite && vdLite.videoId) || dom.videoId || '',
      durationSec: Math.floor(Number(vdLite && vdLite.lengthSeconds) || dom.durationSec || 0) || 0,
      url: dom.url || ''
    };
    if (!meta.title || !meta.channel || !meta.durationSec || !meta.videoId) {
      var vd = Core.extractVideoDetails(getScriptPlayer());
      if (vd) {
        if (!meta.title) meta.title = vd.title;
        if (!meta.channel) meta.channel = vd.channel;
        if (!meta.durationSec) meta.durationSec = vd.durationSec;
        if (!meta.videoId) meta.videoId = vd.videoId;
      }
    }
    if (!meta.url && meta.videoId) {
      meta.url = 'https://www.youtube.com/watch?v=' + encodeURIComponent(meta.videoId);
    }
    return meta;
  }

  function readDomMeta() {
    var title = '';
    var channel = '';
    var durationSec = 0;
    var url = '';
    var videoId = '';
    try {
      var titleEl = document.querySelector('ytd-watch-metadata h1 yt-formatted-string, ytd-watch-metadata h1, h1.ytd-watch-metadata yt-formatted-string, #title h1');
      if (titleEl) title = Core.normalizeText(titleEl.textContent || '');
      if (!title) title = Core.normalizeText((document.title || '').replace(/\s*-\s*YouTube\s*$/, ''));
    } catch (e) {}
    try {
      var channelEl = document.querySelector('ytd-watch-metadata #owner #channel-name a, ytd-channel-name a, #owner ytd-channel-name a, #upload-info #channel-name a');
      if (channelEl) channel = Core.normalizeText(channelEl.textContent || '');
      if (!channel) {
        var metaAuthor = document.querySelector('meta[itemprop="author"]');
        if (metaAuthor && metaAuthor.content) channel = Core.normalizeText(metaAuthor.content);
      }
    } catch (e) {}
    try {
      var canonical = document.querySelector('link[rel="canonical"]');
      if (canonical && canonical.href) url = canonical.href;
    } catch (e) {}
    try {
      var u = new URL(location.href);
      videoId = u.searchParams.get('v') || '';
      if (!url && videoId) url = 'https://www.youtube.com/watch?v=' + encodeURIComponent(videoId);
    } catch (e) {}
    try {
      var video = document.querySelector('video');
      if (video && isFinite(video.duration) && video.duration > 0) durationSec = Math.floor(video.duration);
    } catch (e) {}
    return { title: title, channel: channel, durationSec: durationSec, url: url, videoId: videoId };
  }

  /** Safely parse `ytInitialPlayerResponse` from inline script tags in the page DOM. */
  function readPlayerFromScripts() {
    try {
      var scripts = document.querySelectorAll('script');
      for (var i = 0; i < scripts.length; i++) {
        var txt = scripts[i].textContent || '';
        if (txt.indexOf('ytInitialPlayerResponse') === -1) continue;
        var obj = Core.extractJsObject(txt, 'ytInitialPlayerResponse');
        if (obj) return obj;
      }
    } catch (e) {}
    return null;
  }

  /* ------------------------------------------------------------------ */
  /* Network: timedtext fetch (content-script fetch, background fallback) */
  /* ------------------------------------------------------------------ */

  function sendRuntimeMessage(message) {
    return new Promise(function (resolve) {
      try {
        chrome.runtime.sendMessage(message, function (resp) {
          resolve(resp || null);
        });
      } catch (e) {
        resolve(null);
      }
    });
  }

  async function fetchText(url) {
    try {
      var res = await fetch(url, { credentials: 'include' });
      if (res && res.ok) {
        var text = await res.text();
        if (text) return text;
      }
    } catch (e) { /* CORS or network error -> try background */ }
    try {
      var resp = await sendRuntimeMessage({ type: 'YTNOTE_FETCH', url: url });
      if (resp && resp.ok && typeof resp.text === 'string' && resp.text) return resp.text;
    } catch (e2) {}
    return '';
  }

  async function fetchTrackCues(track) {
    var base;
    try { base = new URL(track.baseUrl); } catch (e) { return []; }

    // Attempt 1: JSON3 (cleanest structure)
    var u1 = new URL(base.toString());
    u1.searchParams.set('fmt', 'json3');
    var text1 = await fetchText(u1.toString());
    if (text1) {
      var cues1 = Core.parseJson3(text1);
      if (!cues1.length) cues1 = Core.parseTranscriptXml(text1);
      if (cues1.length) return cues1;
    }

    // Attempt 2: original baseUrl, fmt untouched (XML / srv3)
    var u2 = new URL(base.toString());
    u2.searchParams.delete('fmt');
    var text2 = await fetchText(u2.toString());
    if (text2) {
      var cues2 = Core.parseJson3(text2);
      if (!cues2.length) cues2 = Core.parseTranscriptXml(text2);
      if (cues2.length) return cues2;
    }
    return [];
  }

  /* ------------------------------------------------------------------ */
  /* DOM transcript panel                                                */
  /* ------------------------------------------------------------------ */

  var TS_SELECTORS = [
    '.segment-timestamp',
    '[class*="segment-timestamp"]',
    '[class*="SegmentTimestamp"]',
    '[class*="ViewModelTimestamp"]',
    '[class*="Timestamp"]'
  ];
  var TXT_SELECTORS = [
    '.segment-text',
    '[class*="segment-text"]',
    '[class*="SegmentText"]',
    '[class*="ViewModelText"]'
  ];
  var PANEL_SEGMENT_SELECTOR = 'ytd-transcript-segment-renderer, transcript-segment-view-model';

  function sleep(ms) {
    return new Promise(function (resolve) { setTimeout(resolve, ms); });
  }

  function isVisible(el) {
    if (!el) return false;
    try {
      return el.getClientRects().length > 0;
    } catch (e) {
      return false;
    }
  }

  function querySegments() {
    var nodes = document.querySelectorAll(PANEL_SEGMENT_SELECTOR);
    var out = [];
    for (var i = 0; i < nodes.length; i++) {
      if (isVisible(nodes[i])) out.push(nodes[i]);
    }
    return out;
  }

  function pickChildText(el, selectors) {
    for (var i = 0; i < selectors.length; i++) {
      var c = el.querySelector(selectors[i]);
      if (c) {
        var t = Core.normalizeText(c.textContent || '');
        if (t) return t;
      }
    }
    return '';
  }

  function readSegmentsOnce() {
    var segs = querySegments();
    var cues = [];
    for (var i = 0; i < segs.length; i++) {
      var tsText = pickChildText(segs[i], TS_SELECTORS);
      var text = pickChildText(segs[i], TXT_SELECTORS);
      if (!text) {
        var full = Core.normalizeText(segs[i].textContent || '');
        if (tsText && full.indexOf(tsText) === 0) full = full.slice(tsText.length).trim();
        text = full;
      }
      if (!text) continue;
      var t = tsText ? Core.parseTimestamp(tsText) : null;
      if (t == null) t = cues.length ? cues[cues.length - 1].t : 0;
      cues.push({ t: t, text: text });
    }
    return cues;
  }

  function findTranscriptButton() {
    try {
      var direct = document.querySelector('ytd-video-description-transcript-section-renderer button');
      if (direct && isVisible(direct)) return direct;

      var scopes = document.querySelectorAll(
        'ytd-watch-metadata #description, ytd-watch-metadata #bottom-row, ' +
        'ytd-video-description-transcript-section-renderer, ytd-structured-description-content-renderer'
      );
      for (var s = 0; s < scopes.length; s++) {
        var btns = scopes[s].querySelectorAll('button, tp-yt-paper-button');
        for (var b = 0; b < btns.length; b++) {
          var bt = btns[b];
          if (!isVisible(bt)) continue;
          var label = ((bt.getAttribute('aria-label') || '') + ' ' + (bt.textContent || '')).trim();
          if (/transcript|스크립트/i.test(label)) return bt;
        }
      }

      var global = document.querySelectorAll('button[aria-label*="transcript" i], button[aria-label*="스크립트"]');
      for (var g = 0; g < global.length; g++) {
        if (isVisible(global[g])) return global[g];
      }
    } catch (e) {}
    return null;
  }

  function findScroller(el) {
    var node = el ? el.parentElement : null;
    while (node && node !== document.body && node !== document.documentElement) {
      try {
        var style = window.getComputedStyle(node);
        if (/(auto|scroll)/.test(style.overflowY) && node.scrollHeight > node.clientHeight + 4) return node;
      } catch (e) {}
      node = node.parentElement;
    }
    return null;
  }

  async function loadAllSegments() {
    var lastCount = -1;
    var stable = 0;
    for (var i = 0; i < 30; i++) {
      var segs = querySegments();
      var count = segs.length;
      if (count === lastCount) {
        stable++;
        if (stable >= 3) break;
      } else {
        stable = 0;
        lastCount = count;
      }
      var scroller = findScroller(segs[segs.length - 1]);
      if (!scroller) break;
      var atBottom = scroller.scrollTop + scroller.clientHeight >= scroller.scrollHeight - 4;
      if (atBottom && stable >= 1) break;
      scroller.scrollTop = scroller.scrollHeight;
      await sleep(220);
    }
  }

  async function waitFor(fn, timeoutMs, pollMs) {
    var start = Date.now();
    while (Date.now() - start < timeoutMs) {
      var value = fn();
      if (value) return value;
      await sleep(pollMs);
    }
    return null;
  }

  function closeTranscriptPanelIfOurs(panelBefore) {
    // Only close a panel we opened (a pre-existing open panel is left untouched).
    if (panelBefore) return;
    try {
      var panels = document.querySelectorAll('ytd-engagement-panel-section-list-renderer[visibility="ENGAGEMENT_PANEL_VISIBILITY_EXPANDED"]');
      for (var i = 0; i < panels.length; i++) {
        var panel = panels[i];
        if (!panel.querySelector('ytd-transcript-renderer, ytd-transcript-segment-renderer, transcript-segment-view-model')) continue;
        var btn = panel.querySelector('#visibility-button button, button[aria-label*="Close" i], button[aria-label*="닫기"]');
        if (btn) { btn.click(); return; }
      }
    } catch (e) {}
  }

  async function extractFromDomPanel() {
    var panelWasOpen = querySegments().length > 0;
    if (!panelWasOpen) {
      var btn = findTranscriptButton();
      if (!btn) return [];
      try { btn.click(); } catch (e) { return []; }
    }

    await waitFor(function () { return querySegments().length > 0; }, PANEL_WAIT_MS, POLL_MS);
    if (!querySegments().length) {
      closeTranscriptPanelIfOurs(panelWasOpen);
      return [];
    }

    await loadAllSegments();
    var cues = readSegmentsOnce();
    closeTranscriptPanelIfOurs(panelWasOpen);
    return Core.normalizeCues(cues);
  }
})();
