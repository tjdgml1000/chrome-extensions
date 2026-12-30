/**
 * YT Note — core logic (pure functions, no DOM / chrome APIs)
 * Shared by: popup.js, content.js, background.js and Node tests (tests/core.test.js).
 */
(function (root, factory) {
  'use strict';
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.YTNoteCore = factory();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  var VERSION = '1.0.0';

  /* ------------------------------------------------------------------ */
  /* Numbers & timestamps                                                */
  /* ------------------------------------------------------------------ */

  function pad2(n) {
    n = String(n);
    return n.length >= 2 ? n : '0' + n;
  }

  function toFiniteNumber(value) {
    var n = typeof value === 'number' ? value : parseFloat(value);
    return isFinite(n) ? n : 0;
  }

  /** seconds -> "m:ss" or "h:mm:ss" (floors fractional seconds) */
  function formatTimestamp(seconds) {
    var s = Math.floor(toFiniteNumber(seconds));
    if (s < 0) s = 0;
    var h = Math.floor(s / 3600);
    var m = Math.floor((s % 3600) / 60);
    var sec = s % 60;
    if (h > 0) return h + ':' + pad2(m) + ':' + pad2(sec);
    return m + ':' + pad2(sec);
  }

  /** "m:ss" / "h:mm:ss" / "m:ss.ms" -> seconds (number) or null when invalid */
  function parseTimestamp(text) {
    if (typeof text !== 'string') return null;
    var cleaned = text.trim().replace(/,/g, '.');
    if (!cleaned) return null;
    var parts = cleaned.split(':');
    if (parts.length < 2 || parts.length > 3) return null;
    var nums = [];
    for (var i = 0; i < parts.length; i++) {
      var p = parts[i].trim();
      if (!/^\d+(\.\d+)?$/.test(p)) return null;
      nums.push(parseFloat(p));
    }
    var secs = nums.length === 3
      ? nums[0] * 3600 + nums[1] * 60 + nums[2]
      : nums[0] * 60 + nums[1];
    return Math.round(secs * 1000) / 1000;
  }

  /* ------------------------------------------------------------------ */
  /* Text normalisation                                                  */
  /* ------------------------------------------------------------------ */

  function normalizeText(text) {
    if (text == null) return '';
    return String(text)
      .replace(/[\u200B-\u200D\uFEFF]/g, '')
      .replace(/\u00A0/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function decodeHtmlEntities(str) {
    if (str == null) return '';
    return String(str)
      .replace(/&#x([0-9a-fA-F]+);/g, function (_, hex) {
        try { return String.fromCodePoint(parseInt(hex, 16)); } catch (e) { return ''; }
      })
      .replace(/&#(\d+);/g, function (_, dec) {
        try { return String.fromCodePoint(parseInt(dec, 10)); } catch (e) { return ''; }
      })
      .replace(/&quot;/g, '"')
      .replace(/&apos;/g, "'")
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&nbsp;/g, ' ')
      .replace(/&amp;/g, '&');
  }

  function stripTags(html) {
    return String(html == null ? '' : html).replace(/<[^>]*>/g, '');
  }

  /* ------------------------------------------------------------------ */
  /* Caption cues                                                        */
  /* ------------------------------------------------------------------ */

  /** Clean + sort cues: [{ t: seconds, text: string }] */
  function normalizeCues(cues) {
    if (!Array.isArray(cues)) return [];
    var out = [];
    for (var i = 0; i < cues.length; i++) {
      var c = cues[i] || {};
      var text = normalizeText(c.text);
      if (!text) continue;
      var t = toFiniteNumber(c.t);
      if (t < 0) t = 0;
      out.push({ t: t, text: text });
    }
    out.sort(function (a, b) { return a.t - b.t; });
    return out;
  }

  /**
   * Merge tiny caption fragments into readable lines.
   * A new line starts when: the gap to the previous cue exceeds maxGapSec,
   * or adding the next cue would exceed maxChars.
   * Consecutive identical captions (common in auto captions) are dropped.
   */
  function mergeCues(cues, options) {
    var opts = options || {};
    var maxChars = opts.maxChars > 0 ? opts.maxChars : 120;
    var maxGapSec = (typeof opts.maxGapSec === 'number' && opts.maxGapSec >= 0) ? opts.maxGapSec : 3;
    var list = normalizeCues(cues);
    var out = [];
    var cur = null;
    for (var i = 0; i < list.length; i++) {
      var c = list[i];
      if (!cur) {
        cur = { t: c.t, text: c.text, lastT: c.t, lastText: c.text };
        continue;
      }
      if (c.text === cur.lastText) continue; // skip consecutive duplicate
      var gap = c.t - cur.lastT;
      var mergedLen = cur.text.length + 1 + c.text.length;
      if (gap > maxGapSec || mergedLen > maxChars) {
        out.push({ t: cur.t, text: cur.text });
        cur = { t: c.t, text: c.text, lastT: c.t, lastText: c.text };
      } else {
        cur.text = cur.text + ' ' + c.text;
        cur.lastT = c.t;
        cur.lastText = c.text;
      }
    }
    if (cur) out.push({ t: cur.t, text: cur.text });
    return out;
  }

  /* ------------------------------------------------------------------ */
  /* Caption payload parsers (YouTube timedtext)                         */
  /* ------------------------------------------------------------------ */

  /** Parse YouTube timedtext JSON (`fmt=json3`). Returns cues or [] on any error. */
  function parseJson3(data) {
    var json = data;
    if (typeof data === 'string') {
      try { json = JSON.parse(data); } catch (e) { return []; }
    }
    if (!json || !Array.isArray(json.events)) return [];
    var out = [];
    for (var i = 0; i < json.events.length; i++) {
      var ev = json.events[i];
      if (!ev || !Array.isArray(ev.segs)) continue;
      if (typeof ev.tStartMs !== 'number' || !isFinite(ev.tStartMs)) continue;
      var parts = [];
      for (var j = 0; j < ev.segs.length; j++) {
        var seg = ev.segs[j];
        if (seg && typeof seg.utf8 === 'string') parts.push(seg.utf8);
      }
      var text = normalizeText(parts.join('').replace(/\n/g, ' '));
      if (!text) continue;
      out.push({ t: Math.max(0, ev.tStartMs / 1000), text: text });
    }
    return out;
  }

  /** Parse YouTube timedtext XML (`<text start=...>` legacy / `<p t=...><s>` srv3). */
  function parseTranscriptXml(xml) {
    if (typeof xml !== 'string' || !xml) return [];
    var out = [];
    var m;
    var reText = /<text\b[^>]*\bstart="([^"]+)"[^>]*>([\s\S]*?)<\/text>/g;
    while ((m = reText.exec(xml)) !== null) {
      var start = parseFloat(m[1]);
      if (!isFinite(start)) continue;
      var text = normalizeText(decodeHtmlEntities(stripTags(m[2])));
      if (!text) continue;
      out.push({ t: start, text: text });
    }
    if (out.length) return out;

    var reP = /<p\b[^>]*\bt="(\d+)"[^>]*>([\s\S]*?)<\/p>/g;
    while ((m = reP.exec(xml)) !== null) {
      var tMs = parseInt(m[1], 10);
      if (!isFinite(tMs)) continue;
      var body = m[2];
      var joined = '';
      var reS = /<s\b[^>]*>([\s\S]*?)<\/s>/g;
      var sm;
      var anyS = false;
      while ((sm = reS.exec(body)) !== null) { anyS = true; joined += sm[1] || ''; }
      if (!anyS) joined = body;
      var txt = normalizeText(decodeHtmlEntities(stripTags(joined)));
      if (!txt) continue;
      out.push({ t: tMs / 1000, text: txt });
    }
    return out;
  }

  /* ------------------------------------------------------------------ */
  /* ytInitialPlayerResponse helpers                                     */
  /* ------------------------------------------------------------------ */

  function pickLabel(name, fallback) {
    if (!name) return fallback || '';
    if (typeof name === 'string') return name;
    if (typeof name.simpleText === 'string' && name.simpleText) return name.simpleText;
    if (Array.isArray(name.runs)) {
      var s = name.runs.map(function (r) { return (r && r.text) || ''; }).join('');
      if (s) return s;
    }
    return fallback || '';
  }

  /** Normalise a raw captionTracks array (either full YouTube shape or a lite clone). */
  function normalizeCaptionTracks(list) {
    var out = [];
    if (!Array.isArray(list)) return out;
    for (var i = 0; i < list.length; i++) {
      var tr = list[i];
      if (!tr || typeof tr !== 'object') continue;
      var baseUrl = typeof tr.baseUrl === 'string' ? tr.baseUrl : '';
      if (!/^https?:\/\//i.test(baseUrl)) continue;
      var lang = typeof tr.languageCode === 'string' ? tr.languageCode : '';
      var kind = typeof tr.kind === 'string' ? tr.kind : '';
      var label = normalizeText(pickLabel(tr.name, lang || ('Track ' + (i + 1)))) || lang || ('Track ' + (i + 1));
      out.push({
        baseUrl: baseUrl,
        languageCode: lang,
        kind: kind,
        label: label,
        isAuto: kind.toLowerCase() === 'asr',
        vssId: typeof tr.vssId === 'string' ? tr.vssId : ''
      });
    }
    return out;
  }

  /** Safely pull captionTracks out of a playerResponse object. Never throws. */
  function extractCaptionTracks(playerResponse) {
    try {
      if (!playerResponse || typeof playerResponse !== 'object') return [];
      var renderer = playerResponse.captions &&
        playerResponse.captions.playerCaptionsTracklistRenderer;
      if (!renderer || !Array.isArray(renderer.captionTracks)) return [];
      return normalizeCaptionTracks(renderer.captionTracks);
    } catch (e) {
      return [];
    }
  }

  /** Safely pull video metadata out of a playerResponse object. Never throws. */
  function extractVideoDetails(playerResponse) {
    try {
      var vd = playerResponse && playerResponse.videoDetails;
      if (!vd || typeof vd !== 'object') return null;
      var duration = Math.max(0, Math.floor(toFiniteNumber(vd.lengthSeconds)));
      return {
        videoId: typeof vd.videoId === 'string' ? vd.videoId : '',
        title: normalizeText(vd.title || ''),
        channel: normalizeText(vd.author || ''),
        durationSec: isFinite(duration) ? duration : 0
      };
    } catch (e) {
      return null;
    }
  }

  /**
   * Pick the best caption track.
   * Priority: exact requested track > preferred language (manual over auto) > any manual > first track.
   */
  function pickTrack(tracks, options) {
    if (!Array.isArray(tracks) || !tracks.length) return null;
    var opts = options || {};
    if (opts.track) {
      for (var w = 0; w < tracks.length; w++) {
        if (tracks[w].languageCode === opts.track.languageCode &&
            (tracks[w].kind || '') === (opts.track.kind || '')) {
          return tracks[w];
        }
      }
    }
    var prefLang = String(opts.preferredLang || '').toLowerCase();
    var best = null;
    var bestScore = -Infinity;
    for (var i = 0; i < tracks.length; i++) {
      var tr = tracks[i];
      var score = 0;
      var lang = String(tr.languageCode || '').toLowerCase();
      if (tr.kind !== 'asr') score += 20; // manual captions over auto
      if (prefLang) {
        if (lang === prefLang) score += 40;
        else if (lang && lang.split('-')[0] === prefLang.split('-')[0]) score += 25;
      }
      if (i === 0) score += 1; // YouTube lists the default track first
      if (score > bestScore) { bestScore = score; best = tr; }
    }
    return best;
  }

  /**
   * Extract a JS object literal assigned to `varName = {...}` from an inline script text.
   * Brace matching respects JSON double-quoted strings. Returns parsed object or null.
   */
  function extractJsObject(source, varName) {
    if (typeof source !== 'string' || !source || !varName) return null;
    var idx = 0;
    while (idx < source.length) {
      var pos = source.indexOf(varName, idx);
      if (pos === -1) return null;
      var prev = pos > 0 ? source.charAt(pos - 1) : '';
      var next = source.charAt(pos + varName.length);
      var boundaryOk = !/[A-Za-z0-9_$]/.test(prev) && !/[A-Za-z0-9_$]/.test(next);
      if (boundaryOk) {
        var i = pos + varName.length;
        while (i < source.length && /\s/.test(source.charAt(i))) i++;
        if (source.charAt(i) === '=') {
          i++;
          while (i < source.length && /\s/.test(source.charAt(i))) i++;
          if (source.charAt(i) === '{') {
            var parsed = readBalancedJsonObject(source, i);
            if (parsed) return parsed;
          }
        }
      }
      idx = pos + varName.length;
    }
    return null;
  }

  function readBalancedJsonObject(source, start) {
    var depth = 0;
    var inString = false;
    var escaped = false;
    for (var i = start; i < source.length; i++) {
      var ch = source.charAt(i);
      if (inString) {
        if (escaped) { escaped = false; continue; }
        if (ch === '\\') { escaped = true; continue; }
        if (ch === '"') inString = false;
        continue;
      }
      if (ch === '"') { inString = true; continue; }
      if (ch === '{') depth++;
      else if (ch === '}') {
        depth--;
        if (depth === 0) {
          var jsonText = source.slice(start, i + 1);
          try { return JSON.parse(jsonText); } catch (e) { return null; }
        }
      }
    }
    return null;
  }

  /* ------------------------------------------------------------------ */
  /* Statistics & reading time                                           */
  /* ------------------------------------------------------------------ */

  var CJK_RE = /[\u1100-\u11FF\u2E80-\u2FFF\u3000-\u30FF\u3130-\u318F\u31F0-\u31FF\u3400-\u4DBF\u4E00-\u9FFF\uA960-\uA97F\uAC00-\uD7FF\uF900-\uFAFF]/;
  var LATIN_WORD_RE = /[A-Za-z0-9\u00C0-\u024F]+(?:['\u2019\-][A-Za-z0-9\u00C0-\u024F]+)*/g;

  var READING = {
    cjkCharsPerMin: 500,    // 성인 한국어 묵독 기준(자/분)
    latinWordsPerMin: 230,  // 성인 영어 묵독 기준(단어/분)
    minMinutes: 0.1
  };

  function countChars(text, options) {
    var opts = options || {};
    var chars = Array.from(String(text == null ? '' : text));
    var n = 0;
    for (var i = 0; i < chars.length; i++) {
      if (!opts.includeSpaces && /\s/.test(chars[i])) continue;
      n++;
    }
    return n;
  }

  function countWords(text) {
    var s = String(text == null ? '' : text).trim();
    if (!s) return 0;
    return s.split(/\s+/).length;
  }

  /**
   * Estimated silent reading time in minutes (one decimal).
   * Weighted model: CJK/Hangul characters at 500/min + Latin word tokens at 230/min.
   */
  function estimateReadingTime(text, options) {
    var opts = options || {};
    var cjkPerMin = opts.cjkCharsPerMin || READING.cjkCharsPerMin;
    var latinPerMin = opts.latinWordsPerMin || READING.latinWordsPerMin;
    var s = String(text == null ? '' : text);
    var cjk = 0;
    for (var i = 0; i < s.length; i++) {
      if (CJK_RE.test(s.charAt(i))) cjk++;
    }
    var latin = (s.match(LATIN_WORD_RE) || []).length;
    var minutes = cjk / cjkPerMin + latin / latinPerMin;
    if (minutes <= 0) return 0;
    return Math.max(READING.minMinutes, Math.round(minutes * 10) / 10);
  }

  function getStats(text) {
    var s = String(text == null ? '' : text);
    var lines = s ? s.split(/\r?\n/).filter(function (l) { return l.trim().length > 0; }).length : 0;
    return {
      chars: countChars(s, { includeSpaces: false }),
      charsWithSpaces: countChars(s, { includeSpaces: true }),
      words: countWords(s),
      lines: lines,
      readingMinutes: estimateReadingTime(s)
    };
  }

  /* ------------------------------------------------------------------ */
  /* Markdown export                                                     */
  /* ------------------------------------------------------------------ */

  var PROMPT_TEMPLATES = {
    ko: {
      promptHeading: 'AI 요약용 프롬프트',
      instruction: '아래 유튜브 영상의 자막 노트를 바탕으로 ① 핵심 요약(5줄 이내) ② 주요 논점과 근거 ③ 타임스탬프별 인사이트 ④ 바로 실행할 수 있는 항목을 한국어로 정리해 주세요.',
      title: '영상',
      channel: '채널',
      url: '링크',
      duration: '길이',
      watchLabel: '원본 영상',
      notesHeading: '자막 노트',
      emptyNotes: '_추출된 자막이 없습니다._'
    },
    en: {
      promptHeading: 'Prompt for AI Summary',
      instruction: 'Using the YouTube transcript notes below, please summarize in English: (1) key takeaways in five lines or fewer, (2) main arguments with supporting evidence, (3) timestamped insights, and (4) practical action items.',
      title: 'Title',
      channel: 'Channel',
      url: 'URL',
      duration: 'Length',
      watchLabel: 'Watch on YouTube',
      notesHeading: 'Transcript Notes',
      emptyNotes: '_No captions were extracted._'
    }
  };

  /**
   * Build the final Markdown note.
   * note: { title, channel, url, durationSec, cues, includeTimestamps, includePromptHeader, lang, trackLabel }
   */
  function formatMarkdown(note) {
    var n = note || {};
    var lang = n.lang === 'en' ? 'en' : 'ko';
    var T = PROMPT_TEMPLATES[lang];
    var title = normalizeText(n.title || '') || (lang === 'en' ? 'Untitled video' : '제목 없는 영상');
    var channel = normalizeText(n.channel || '');
    var url = typeof n.url === 'string' ? n.url.trim() : '';
    var duration = Math.max(0, Math.floor(toFiniteNumber(n.durationSec)));
    var trackLabel = normalizeText(n.trackLabel || '');
    var includeTimestamps = n.includeTimestamps !== false;
    var cues = mergeCues(n.cues, includeTimestamps
      ? { maxChars: 120, maxGapSec: 3 }
      : { maxChars: 400, maxGapSec: 4 });

    var out = [];

    if (n.includePromptHeader) {
      var prompt = [];
      prompt.push('## ' + T.promptHeading);
      prompt.push('');
      prompt.push('> ' + T.instruction);
      prompt.push('>');
      prompt.push('> - ' + T.title + ': ' + title);
      if (channel) prompt.push('> - ' + T.channel + ': ' + channel);
      if (url) prompt.push('> - ' + T.url + ': ' + url);
      if (duration > 0) prompt.push('> - ' + T.duration + ': ' + formatTimestamp(duration));
      out.push(prompt.join('\n'));
      out.push('---');
    }

    var head = [];
    head.push('# ' + title);
    var meta = [];
    if (channel) meta.push(channel);
    if (duration > 0) meta.push(formatTimestamp(duration));
    if (url) meta.push('[' + T.watchLabel + '](' + url + ')');
    if (trackLabel) meta.push(trackLabel);
    if (meta.length) head.push('> ' + meta.join(' · '));
    out.push(head.join('\n'));

    var body = [];
    body.push('## ' + T.notesHeading);
    body.push('');
    if (!cues.length) {
      body.push(T.emptyNotes);
    } else if (!includeTimestamps) {
      body.push(cues.map(function (c) { return c.text; }).join('\n\n'));
    } else {
      for (var i = 0; i < cues.length; i++) {
        body.push('- [' + formatTimestamp(cues[i].t) + '] ' + cues[i].text);
      }
    }
    out.push(body.join('\n'));

    return out.join('\n\n') + '\n';
  }

  /** Safe download filename: yt-note_<title>_<YYYY-MM-DD>.md */
  function slugifyFilename(title, date) {
    var d = date instanceof Date ? date : (date ? new Date(date) : new Date());
    if (isNaN(d.getTime())) d = new Date();
    var stamp = d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate());
    var base = normalizeText(title || '')
      .replace(/[\\/:*?"<>|#^\[\]\u0000-\u001F]/g, ' ')
      .replace(/\s+/g, ' ')
      .replace(/^[.\s]+|[.\s]+$/g, '');
    if (base.length > 60) base = base.slice(0, 60).replace(/[.\s]+$/g, '');
    if (!base) base = 'youtube-note';
    return 'yt-note_' + base + '_' + stamp + '.md';
  }

  return {
    VERSION: VERSION,
    pad2: pad2,
    formatTimestamp: formatTimestamp,
    parseTimestamp: parseTimestamp,
    normalizeText: normalizeText,
    decodeHtmlEntities: decodeHtmlEntities,
    stripTags: stripTags,
    normalizeCues: normalizeCues,
    mergeCues: mergeCues,
    parseJson3: parseJson3,
    parseTranscriptXml: parseTranscriptXml,
    normalizeCaptionTracks: normalizeCaptionTracks,
    extractCaptionTracks: extractCaptionTracks,
    extractVideoDetails: extractVideoDetails,
    pickTrack: pickTrack,
    extractJsObject: extractJsObject,
    countChars: countChars,
    countWords: countWords,
    estimateReadingTime: estimateReadingTime,
    getStats: getStats,
    PROMPT_TEMPLATES: PROMPT_TEMPLATES,
    formatMarkdown: formatMarkdown,
    slugifyFilename: slugifyFilename,
    READING: READING
  };
});
