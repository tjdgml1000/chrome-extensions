/*!
 * ChatPack — lib/converter.js
 * HTML → clean Markdown + sanitized print-HTML for AI chat exports.
 * Zero dependencies. Works in the extension popup (browser) and in Node tests
 * (pass a DOMParser via setEnvironment, or hand in DOM nodes directly).
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.ChatPackConverter = factory();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  /* ------------------------------------------------------------------ *
   *  Environment (DOMParser)
   * ------------------------------------------------------------------ */

  var injectedDOMParser = null;

  function setEnvironment(env) {
    if (env && typeof env.DOMParser === 'function') injectedDOMParser = env.DOMParser;
  }

  function getDOMParser() {
    if (injectedDOMParser) return injectedDOMParser;
    if (typeof DOMParser !== 'undefined') return DOMParser;
    return null;
  }

  function parseFragment(html) {
    var P = getDOMParser();
    if (!P) throw new Error('ChatPackConverter: DOMParser is not available');
    var doc = new P().parseFromString(String(html == null ? '' : html), 'text/html');
    return doc.body;
  }

  /* ------------------------------------------------------------------ *
   *  Localised labels
   * ------------------------------------------------------------------ */

  var STR = {
    ko: {
      you: '나',
      conversation: '대화',
      source: '출처',
      platform: '플랫폼',
      exportedAt: '내보낸 시각',
      roleFilter: '역할 필터',
      filterAll: '전체',
      filterAssistant: 'AI 답변만',
      filterUser: '질문만',
      messages: '메시지',
      image: '이미지',
      exportedWith: 'ChatPack으로 내보냄 · 100% 브라우저 로컬 처리 (외부 전송 없음)'
    },
    en: {
      you: 'You',
      conversation: 'Conversation',
      source: 'Source',
      platform: 'Platform',
      exportedAt: 'Exported at',
      roleFilter: 'Role filter',
      filterAll: 'All',
      filterAssistant: 'AI answers only',
      filterUser: 'Questions only',
      messages: 'messages',
      image: 'Image',
      exportedWith: 'Exported with ChatPack · 100% local in your browser (nothing sent anywhere)'
    }
  };

  function t(lang, key) {
    var table = STR[lang === 'en' ? 'en' : 'ko'];
    return table && table[key] != null ? table[key] : key;
  }

  /* ------------------------------------------------------------------ *
   *  Small helpers
   * ------------------------------------------------------------------ */

  var HTML_ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

  function escapeHtml(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (ch) {
      return HTML_ESC[ch];
    });
  }

  function escapeAttr(s) {
    return escapeHtml(s).replace(/\n/g, '&#10;');
  }

  function escapeMarkdownText(text) {
    return String(text == null ? '' : text)
      .replace(/\\/g, '\\\\')
      .replace(/([*_`\[\]])/g, '\\$1')
      .replace(/<(?=[A-Za-z\/!?])/g, '\\<');
  }

  function pad2(n) {
    return n < 10 ? '0' + n : String(n);
  }

  function formatDateTime(d) {
    var date = d instanceof Date ? d : new Date(d);
    if (isNaN(date.getTime())) date = new Date();
    return (
      date.getFullYear() + '-' + pad2(date.getMonth() + 1) + '-' + pad2(date.getDate()) +
      ' ' + pad2(date.getHours()) + ':' + pad2(date.getMinutes())
    );
  }

  function fileStamp(d) {
    var date = d instanceof Date ? d : new Date(d);
    if (isNaN(date.getTime())) date = new Date();
    return (
      '' + date.getFullYear() + pad2(date.getMonth() + 1) + pad2(date.getDate()) +
      '-' + pad2(date.getHours()) + pad2(date.getMinutes())
    );
  }

  function sanitizeFilename(name, maxLen) {
    var limit = maxLen || 60;
    var s = String(name == null ? '' : name)
      .replace(/[\u0000-\u001f\u007f]/g, ' ')
      .replace(/[\\\/:*?"<>|]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    if (s.length > limit) s = s.slice(0, limit).trim();
    s = s.replace(/^[.\s]+|[.\s]+$/g, '');
    return s || 'chat';
  }

  function buildFilename(title, platformName, date) {
    var safe = sanitizeFilename(title || 'chat', 50);
    var platform = sanitizeFilename(platformName || 'AI', 20).replace(/\s+/g, '');
    return 'ChatPack_' + safe + '_' + platform + '_' + fileStamp(date) + '.md';
  }

  function singleLine(s) {
    return String(s == null ? '' : s).replace(/\s+/g, ' ').trim();
  }

  function tagOf(node) {
    return node && node.tagName ? String(node.tagName).toLowerCase() : '';
  }

  function hasClass(el, name) {
    if (!el || !el.getAttribute) return false;
    var cls = el.getAttribute('class');
    if (!cls) return false;
    return (' ' + cls + ' ').indexOf(' ' + name + ' ') !== -1;
  }

  /* ------------------------------------------------------------------ *
   *  Code language detection (shared by Markdown & print HTML)
   * ------------------------------------------------------------------ */

  var NOT_A_LANGUAGE = /^(copy|copied|copy code|copy to clipboard|복사|복사됨|복사하기|plaintext|text|txt)$/i;

  function normalizeLang(raw) {
    if (!raw) return '';
    var lang = String(raw).trim().replace(/^\./, '');
    if (!lang || lang.length > 20) return '';
    if (!/^[A-Za-z0-9_+#.-]+$/.test(lang)) return '';
    if (NOT_A_LANGUAGE.test(lang)) return '';
    return lang.toLowerCase();
  }

  function detectCodeLanguage(pre, codeEl) {
    var candidates = [];
    function scan(el) {
      if (!el || !el.getAttribute) return;
      var cls = el.getAttribute('class') || '';
      var m = cls.match(/(?:^|\s)(?:language|lang)-([A-Za-z0-9_+#.-]+)/);
      if (m) candidates.push(m[1]);
      var dl = el.getAttribute('data-language') || el.getAttribute('data-lang') || el.getAttribute('data-code-language');
      if (dl) candidates.push(dl);
    }
    scan(codeEl);
    if (codeEl && codeEl.parentElement && codeEl.parentElement !== pre) scan(codeEl.parentElement);
    scan(pre);
    var i;
    for (i = 0; i < candidates.length; i++) {
      var norm = normalizeLang(candidates[i]);
      if (norm) return norm;
    }
    // ChatGPT-style header: <pre><div><div>python</div><div>Copy code</div></div><div><code>…</code></div></pre>
    if (pre && pre.children) {
      for (i = 0; i < pre.children.length; i++) {
        var child = pre.children[i];
        if (child.querySelector && child.querySelector('code')) continue;
        var text = singleLine(child.textContent);
        if (text && text.length <= 20 && /^[A-Za-z0-9_+#.-]+$/.test(text) && !NOT_A_LANGUAGE.test(text)) {
          return text.toLowerCase();
        }
        // header may wrap several spans: look at the first leaf-ish text
        var leaves = child.querySelectorAll ? child.querySelectorAll('span, div, button') : [];
        for (var j = 0; j < leaves.length; j++) {
          var lt = singleLine(leaves[j].textContent);
          if (lt && lt.length <= 20 && /^[A-Za-z0-9_+#.-]+$/.test(lt) && !NOT_A_LANGUAGE.test(lt)) {
            return lt.toLowerCase();
          }
        }
      }
    }
    return '';
  }

  function extractKatex(node) {
    var ann = null;
    if (node.querySelector) {
      ann = node.querySelector('annotation[encoding="application/x-tex"]') || node.querySelector('annotation');
    }
    if (!ann) return '';
    return (ann.textContent || '').trim();
  }

  /* ------------------------------------------------------------------ *
   *  Markdown conversion
   * ------------------------------------------------------------------ */

  var SKIP_TAGS = {
    script: 1, style: 1, noscript: 1, template: 1, svg: 1, canvas: 1, iframe: 1,
    object: 1, embed: 1, video: 1, audio: 1, source: 1, track: 1, button: 1,
    select: 1, option: 1, textarea: 1, input: 1, nav: 1, form: 1, dialog: 1,
    link: 1, meta: 1, title: 1, head: 1, map: 1, area: 1, rp: 1, rt: 1, picture: 1, base: 1
  };

  var BLOCK_CONTAINERS = {
    div: 1, section: 1, article: 1, main: 1, header: 1, footer: 1, aside: 1, figure: 1,
    figcaption: 1, fieldset: 1, center: 1, address: 1, hgroup: 1, search: 1
  };

  function shouldSkipElement(el) {
    var tag = tagOf(el);
    if (SKIP_TAGS[tag]) return true;
    if (el.getAttribute('aria-hidden') === 'true') return true;
    if (el.hasAttribute('hidden')) return true;
    var cls = el.getAttribute('class') || '';
    if (/(^|\s)sr-only(\s|$)/.test(cls)) return true;
    var tid = el.getAttribute('data-testid') || '';
    if (/thinking/i.test(tid)) return true;
    return false;
  }

  function block(text) {
    return '\n\n' + text + '\n\n';
  }

  // Protected code blocks travel through the tree as \u0001P<n>\u0001 tokens;
  // resolve them early where lines get prefixed/indented (quotes, lists, cells).
  function resolveTokens(text, ctx) {
    return String(text == null ? '' : text).replace(/\u0001P(\d+)\u0001/g, function (_, i) {
      return ctx.protectedBlocks[+i] || '';
    });
  }

  function wrapInline(marker, inner) {
    if (!inner) return '';
    var m = /^(\s*)([\s\S]*?)(\s*)$/.exec(inner);
    if (!m[2]) return m[1] + m[3];
    return m[1] + marker + m[2] + marker + m[3];
  }

  function codeSpan(text) {
    var content = String(text == null ? '' : text).replace(/\r\n?/g, '\n').replace(/\n/g, ' ').replace(/\s+/g, ' ').trim();
    if (!content) return '';
    var runs = content.match(/`+/g) || [];
    var len = 1;
    for (var i = 0; i < runs.length; i++) len = Math.max(len, runs[i].length + 1);
    var fence = new Array(len + 1).join('`');
    var pad = '';
    if (/^`/.test(content) || /`$/.test(content) || (/^ /.test(content) && / $/.test(content))) pad = ' ';
    return fence + pad + content + pad + fence;
  }

  function fencedCode(content, lang) {
    var code = String(content == null ? '' : content).replace(/\r\n?/g, '\n');
    code = code.replace(/^\n+/, '').replace(/\s+$/, '');
    if (!code) return '';
    var runs = code.match(/`+/g) || [];
    var len = 3;
    for (var i = 0; i < runs.length; i++) len = Math.max(len, runs[i].length + 1);
    var fence = new Array(len + 1).join('`');
    if (/`$/.test(code)) code += '\n'; // avoid the closing fence merging with trailing backticks
    if (code.slice(-1) === '\n') code = code.slice(0, -1);
    return fence + (lang || '') + '\n' + code + '\n' + fence;
  }

  function renderChildren(node, ctx) {
    var out = '';
    var kids = node.childNodes || [];
    for (var i = 0; i < kids.length; i++) out += renderNode(kids[i], ctx);
    return out;
  }

  function renderText(text, ctx) {
    var s = String(text == null ? '' : text).replace(/\u00a0/g, ' ').replace(/\s+/g, ' ');
    if (!s || s === ' ') return s;
    if (ctx && ctx.rawText) return escapeMarkdownText(s);
    return escapeMarkdownText(s);
  }

  function renderNode(node, ctx) {
    if (!node) return '';
    var type = node.nodeType;
    if (type === 3) return renderText(node.nodeValue, ctx);
    if (type !== 1) return '';
    if (shouldSkipElement(node)) return '';
    var tag = tagOf(node);

    // --- math (KaTeX) ---------------------------------------------------
    if (hasClass(node, 'katex-display')) {
      var texD = extractKatex(node);
      if (texD) return block('$$\n' + texD + '\n$$');
    }
    if (hasClass(node, 'katex')) {
      var texI = extractKatex(node);
      if (texI) return '$' + texI + '$';
    }
    if (tag === 'math') {
      var mt = singleLine(node.textContent);
      return mt ? '$' + mt + '$' : '';
    }

    // --- headings ---------------------------------------------------------
    if (/^h[1-6]$/.test(tag)) {
      var level = parseInt(tag.charAt(1), 10);
      var htext = singleLine(renderChildren(node, ctx));
      if (!htext) return '';
      return block(new Array(level + 1).join('#') + ' ' + htext);
    }

    // --- paragraphs ---------------------------------------------------------
    if (tag === 'p') {
      var ptext = renderChildren(node, ctx).trim();
      if (!ptext) return '';
      return block(ptext);
    }

    // --- line breaks / rules -----------------------------------------------
    if (tag === 'br') return (ctx && ctx.inCell) ? '<br>' : '\\\n';
    if (tag === 'hr') return block('---');

    // --- inline formatting ---------------------------------------------------
    if (tag === 'strong' || tag === 'b') return wrapInline('**', renderChildren(node, ctx));
    if (tag === 'em' || tag === 'i') return wrapInline('*', renderChildren(node, ctx));
    if (tag === 'del' || tag === 's' || tag === 'strike') return wrapInline('~~', renderChildren(node, ctx));
    if (tag === 'ins' || tag === 'u') return renderChildren(node, ctx);
    if (tag === 'mark') return wrapInline('==', renderChildren(node, ctx));
    if (tag === 'kbd') return codeSpan(node.textContent);
    if (tag === 'sup' || tag === 'sub' || tag === 'small' || tag === 'q' || tag === 'cite' || tag === 'abbr' || tag === 'time') {
      return renderChildren(node, ctx);
    }

    // --- inline code ------------------------------------------------------------
    if (tag === 'code') {
      if (ctx && ctx.inPre) return (node.textContent || '');
      return codeSpan(node.textContent);
    }

    // --- code blocks -------------------------------------------------------------
    if (tag === 'pre') {
      var codeEl = node.querySelector ? node.querySelector('code') : null;
      var raw = (codeEl || node).textContent || '';
      var lang = detectCodeLanguage(node, codeEl || node);
      if (ctx && ctx.inCell) {
        return ' ' + codeSpan(raw) + ' ';
      }
      var fenced = fencedCode(raw, lang);
      if (!fenced) return '';
      var token = '\u0001P' + ctx.protectedBlocks.length + '\u0001';
      ctx.protectedBlocks.push(fenced);
      return block(token);
    }

    // --- links & images -------------------------------------------------------------
    if (tag === 'a') {
      var href = (node.getAttribute('href') || '').trim();
      var label = renderChildren(node, ctx).trim();
      var safe = /^(https?:|mailto:)/i.test(href);
      if (!safe || !href) return label;
      if (!label) return '<' + href + '>';
      if (label === href) return '<' + href + '>';
      var url = href.replace(/ /g, '%20').replace(/\)/g, '%29').replace(/\(/g, '%28');
      return '[' + label + '](' + url + ')';
    }
    if (tag === 'img') {
      var alt = singleLine(node.getAttribute('alt') || '');
      var imgLabel = t(ctx.lang, 'image');
      return '[' + imgLabel + (alt ? ': ' + escapeMarkdownText(alt) : '') + ']';
    }

    // --- lists ---------------------------------------------------------------------------
    if (tag === 'ul' || tag === 'ol') return renderList(node, ctx);
    if (tag === 'li') {
      // stray li outside a list — render as a plain bullet
      return renderListItem(node, null, ctx);
    }

    // --- blockquote -------------------------------------------------------------------------
    if (tag === 'blockquote') {
      var qinner = resolveTokens(renderChildren(node, ctx), ctx).replace(/\n{3,}/g, '\n\n').trim();
      if (!qinner) return '';
      var qlines = qinner.split('\n').map(function (line) {
        return line.trim() === '' ? '>' : '> ' + line;
      });
      return block(qlines.join('\n'));
    }

    // --- tables -------------------------------------------------------------------------------
    if (tag === 'table') return renderTable(node, ctx);

    // --- definition lists / details -------------------------------------------------------------
    if (tag === 'dt') {
      var dt = singleLine(renderChildren(node, ctx));
      return dt ? block('**' + dt + '**') : '';
    }
    if (tag === 'dd') {
      var dd = renderChildren(node, ctx).trim();
      return dd ? block(dd) : '';
    }
    if (tag === 'summary') {
      var st = singleLine(renderChildren(node, ctx));
      return st ? block('**' + st + '**') : '';
    }

    // --- pre-wrap text blocks (ChatGPT user bubbles use whitespace-pre-wrap) ---------------------
    if (BLOCK_CONTAINERS[tag]) {
      if (tag === 'div' && hasClass(node, 'whitespace-pre-wrap')) {
        var pre = String(node.textContent || '').replace(/\u00a0/g, ' ').replace(/\r\n?/g, '\n').trim();
        if (!pre) return '';
        var preLines = pre.split('\n').map(function (l) {
          return escapeMarkdownText(l.replace(/\s+$/, ''));
        });
        return block(preLines.join('\\\n'));
      }
      var inner = renderChildren(node, ctx);
      if (!inner.trim()) return inner;
      return block(inner.trim());
    }

    // --- everything else (span, font, small wrappers, custom elements) ---------------------------
    return renderChildren(node, ctx);
  }

  /* ---------------------------- lists ---------------------------- */

  function renderList(node, ctx) {
    var ordered = tagOf(node) === 'ol';
    var startAttr = parseInt(node.getAttribute('start'), 10);
    var index = isNaN(startAttr) ? 1 : startAttr;
    var items = [];
    var kids = node.children || [];
    for (var i = 0; i < kids.length; i++) {
      var child = kids[i];
      var ctag = tagOf(child);
      if (ctag === 'li') {
        items.push(renderListItem(child, ordered ? index++ : null, ctx));
      } else if (ctag === 'ul' || ctag === 'ol') {
        // invalid but seen: list directly inside list
        items.push(renderList(child, ctx));
      } else if (child.querySelectorAll) {
        var nested = [];
        try { nested = child.querySelectorAll(':scope > li'); } catch (e) { nested = []; }
        for (var j = 0; j < nested.length; j++) {
          items.push(renderListItem(nested[j], ordered ? index++ : null, ctx));
        }
      }
    }
    items = items.filter(function (x) { return x && x.trim(); });
    if (!items.length) return '';
    return block(items.join('\n'));
  }

  function renderListItem(li, number, ctx) {
    var prefix = number != null ? number + '. ' : '- ';
    var indent = new Array(prefix.length + 1).join(' ');
    var checkbox = null;
    if (li.querySelector) checkbox = li.querySelector('input[type="checkbox"]');
    var checkPrefix = '';
    if (checkbox) {
      var checked = checkbox.hasAttribute('checked') || checkbox.checked === true;
      checkPrefix = checked ? '[x] ' : '[ ] ';
    }
    var childCtx = {
      lang: ctx.lang,
      protectedBlocks: ctx.protectedBlocks,
      inCell: false,
      inList: true,
      depth: (ctx.depth || 0) + 1
    };
    var inner = resolveTokens(renderChildren(li, childCtx), childCtx).trim();
    var lines = inner ? inner.split('\n') : [''];
    var out = [];
    for (var i = 0; i < lines.length; i++) {
      var line = lines[i];
      if (i === 0) {
        out.push((prefix + checkPrefix + line.trim()).replace(/\s+$/, ''));
      } else if (line.trim() === '') {
        out.push('');
      } else {
        out.push(indent + line);
      }
    }
    // collapse consecutive blank lines inside the item
    return out.join('\n').replace(/\n{3,}/g, '\n\n');
  }

  /* ---------------------------- tables ---------------------------- */

  function collectTableRows(table) {
    var rows = [];
    var kids = table.children || [];
    for (var i = 0; i < kids.length; i++) {
      var child = kids[i];
      var ctag = tagOf(child);
      if (ctag === 'tr') {
        rows.push({ tr: child, head: false });
      } else if (ctag === 'thead' || ctag === 'tbody' || ctag === 'tfoot') {
        var trs = child.children || [];
        for (var j = 0; j < trs.length; j++) {
          if (tagOf(trs[j]) === 'tr') rows.push({ tr: trs[j], head: ctag === 'thead' });
        }
      }
    }
    return rows;
  }

  function rowCells(tr) {
    var cells = [];
    var kids = tr.children || [];
    for (var i = 0; i < kids.length; i++) {
      var k = tagOf(kids[i]);
      if (k === 'td' || k === 'th') cells.push(kids[i]);
    }
    return cells;
  }

  function cellAlignment(cell) {
    var a = (cell.getAttribute('align') || '').toLowerCase();
    if (!a) {
      var style = (cell.getAttribute('style') || '').toLowerCase();
      var m = style.match(/text-align\s*:\s*(left|center|right)/);
      if (m) a = m[1];
    }
    if (a === 'center') return ':---:';
    if (a === 'right') return '---:';
    if (a === 'left') return ':---';
    return '---';
  }

  function renderTableCell(cell, ctx) {
    var cellCtx = {
      lang: ctx.lang,
      protectedBlocks: ctx.protectedBlocks,
      inCell: true,
      depth: ctx.depth || 0
    };
    var md = renderChildren(cell, cellCtx);
    md = md.replace(/\u0001P(\d+)\u0001/g, function (_, i) {
      var blk = ctx.protectedBlocks[+i] || '';
      return ' ' + blk.replace(/^```[^\n]*\n/, '').replace(/\n?```$/, '') + ' ';
    });
    md = md.replace(/\n{2,}/g, '\n').trim();
    md = md.replace(/\n/g, '<br>');
    md = md.replace(/\|/g, '\\|');
    return md;
  }

  function renderTable(table, ctx) {
    var rows = collectTableRows(table);
    if (!rows.length) return '';
    var matrix = rows.map(function (r) {
      return rowCells(r.tr).map(function (cell) {
        var cs = parseInt(cell.getAttribute('colspan') || '1', 10);
        if (isNaN(cs) || cs < 1) cs = 1;
        if (cs > 20) cs = 20;
        var md = renderTableCell(cell, ctx);
        var arr = [md];
        for (var c = 1; c < cs; c++) arr.push('');
        return arr;
      }).reduce(function (acc, cur) { return acc.concat(cur); }, []);
    });

    var aligns = rows.map(function (r) {
      return rowCells(r.tr).map(function (cell) { return cellAlignment(cell); }).reduce(function (a, b) { return a.concat(b); }, []);
    });

    var firstIsHead = rows[0].head || rowCells(rows[0].tr).every(function (c) { return tagOf(c) === 'th'; });
    var header;
    var headerAligns;
    var body;
    var bodyAligns;
    if (firstIsHead) {
      header = matrix[0];
      headerAligns = aligns[0];
      body = matrix.slice(1);
      bodyAligns = aligns.slice(1);
    } else {
      header = matrix[0].map(function () { return ''; });
      headerAligns = [];
      body = matrix;
      bodyAligns = aligns;
    }
    var cols = header.length;
    for (var i = 0; i < body.length; i++) cols = Math.max(cols, body[i].length);
    if (cols === 0) return '';
    if (header.length < cols) {
      header = header.concat(new Array(cols - header.length).fill(''));
    }
    var sepCells = [];
    for (var c = 0; c < cols; c++) {
      var al = headerAligns && headerAligns[c] ? headerAligns[c] : (bodyAligns[0] && bodyAligns[0][c] ? bodyAligns[0][c] : '---');
      sepCells.push(al);
    }
    function fmtRow(cells) {
      var padded = cells.slice();
      while (padded.length < cols) padded.push('');
      return '| ' + padded.join(' | ') + ' |';
    }
    var lines = [fmtRow(header), '| ' + sepCells.join(' | ') + ' |'];
    for (var r = 0; r < body.length; r++) {
      // skip rows that are completely empty
      var rowHasContent = body[r].some(function (x) { return x.trim() !== ''; });
      if (!rowHasContent && body.length > 1) continue;
      lines.push(fmtRow(body[r]));
    }
    return block(lines.join('\n'));
  }

  /* ---------------------------- cleanup ---------------------------- */

  function cleanupMarkdown(raw, protectedBlocks) {
    var md = String(raw || '').replace(/\r\n?/g, '\n');
    md = md.replace(/\u00a0/g, ' ');
    md = md.replace(/[ \t]+\n/g, '\n');      // trailing spaces only — leading indent is kept (nested lists)
    md = md.replace(/^ (?=\S)/gm, '');          // a single stray space is never list indentation (2+ spaces are)
    md = md.replace(/\n{3,}/g, '\n\n');
    md = md.replace(/^[\s]+/, '').replace(/[\s]+$/, '');   // \u0001 tokens are not whitespace and survive here
    md = md.replace(/\u0001P(\d+)\u0001/g, function (_, i) {
      return '\n\n' + (protectedBlocks[+i] || '') + '\n\n';
    });
    md = md.replace(/^\n+/, '').replace(/\n{3,}/g, '\n\n').replace(/\n+$/, '');
    if (!md) return '';
    return md + '\n';
  }

  function htmlToMarkdown(input, options) {
    options = options || {};
    var root = typeof input === 'string' ? parseFragment(input) : input;
    if (!root) return '';
    var ctx = {
      lang: options.lang === 'en' ? 'en' : 'ko',
      protectedBlocks: [],
      inCell: false,
      depth: 0
    };
    var raw = root.nodeType === 1 ? renderNode(root, ctx) : renderChildren(root, ctx);
    return cleanupMarkdown(raw, ctx.protectedBlocks);
  }

  /* ------------------------------------------------------------------ *
   *  Print HTML (sanitised, clean, no external requests)
   * ------------------------------------------------------------------ */

  var PRINT_SKIP_TAGS = {
    script: 1, style: 1, noscript: 1, template: 1, svg: 1, canvas: 1, iframe: 1,
    object: 1, embed: 1, video: 1, audio: 1, source: 1, track: 1, button: 1,
    select: 1, option: 1, textarea: 1, input: 1, nav: 1, form: 1, dialog: 1,
    link: 1, meta: 1, title: 1, head: 1, map: 1, area: 1, rp: 1, rt: 1, picture: 1, base: 1
  };

  var PRINT_INLINE_TAGS = {
    strong: 1, b: 1, em: 1, i: 1, u: 1, s: 1, strike: 1, del: 1, ins: 1, mark: 1,
    sup: 1, sub: 1, kbd: 1, small: 1, q: 1, cite: 1, samp: 1, var: 1, dfn: 1, bdi: 1, bdo: 1
  };

  function printSkip(el) {
    var tag = tagOf(el);
    if (PRINT_SKIP_TAGS[tag]) return true;
    if (el.getAttribute('aria-hidden') === 'true') return true;
    if (el.hasAttribute('hidden')) return true;
    var cls = el.getAttribute('class') || '';
    if (/(^|\s)sr-only(\s|$)/.test(cls)) return true;
    var tid = el.getAttribute('data-testid') || '';
    if (/thinking/i.test(tid) || /copy/i.test(tid)) return true;
    return false;
  }

  function sanitizeChildren(node) {
    var out = '';
    var kids = node.childNodes || [];
    for (var i = 0; i < kids.length; i++) out += sanitizePrintNode(kids[i]);
    return out;
  }

  function safeHref(href) {
    var h = String(href || '').trim();
    if (/^(https?:|mailto:)/i.test(h)) return h;
    return '';
  }

  function sanitizePrintNode(node) {
    if (!node) return '';
    var type = node.nodeType;
    if (type === 3) return escapeHtml(String(node.nodeValue || '').replace(/\u00a0/g, ' ').replace(/\s+/g, ' '));
    if (type !== 1) return '';
    if (printSkip(node)) return '';
    var tag = tagOf(node);

    if (hasClass(node, 'katex-display')) {
      var texD = extractKatex(node);
      if (texD) return '<div class="cp-math cp-math-display">$$' + escapeHtml(texD) + '$$</div>';
    }
    if (hasClass(node, 'katex')) {
      var texI = extractKatex(node);
      if (texI) return '<span class="cp-math">$' + escapeHtml(texI) + '$</span>';
    }
    if (tag === 'math') {
      var mt = singleLine(node.textContent);
      return mt ? '<span class="cp-math">$' + escapeHtml(mt) + '$</span>' : '';
    }

    if (/^h[1-6]$/.test(tag)) {
      return '<' + tag + '>' + sanitizeChildren(node) + '</' + tag + '>';
    }
    if (tag === 'p') return '<p>' + sanitizeChildren(node) + '</p>';
    if (tag === 'br') return '<br>';
    if (tag === 'hr') return '<hr>';
    if (tag === 'strong' || tag === 'b') return '<strong>' + sanitizeChildren(node) + '</strong>';
    if (tag === 'em' || tag === 'i') return '<em>' + sanitizeChildren(node) + '</em>';
    if (PRINT_INLINE_TAGS[tag]) {
      var outTag = tag === 'strike' ? 'del' : tag;
      return '<' + outTag + '>' + sanitizeChildren(node) + '</' + outTag + '>';
    }
    if (tag === 'code') {
      var ct = String(node.textContent || '').replace(/\s+/g, ' ').trim();
      return ct ? '<code>' + escapeHtml(ct) + '</code>' : '';
    }
    if (tag === 'pre') {
      var codeEl = node.querySelector ? node.querySelector('code') : null;
      var raw = String((codeEl || node).textContent || '').replace(/^\n+/, '').replace(/\s+$/, '');
      if (!raw) return '';
      var lang = detectCodeLanguage(node, codeEl || node);
      return '<pre class="cp-code"' + (lang ? ' data-lang="' + escapeAttr(lang) + '"' : '') +
        '><code>' + escapeHtml(raw) + '</code></pre>';
    }
    if (tag === 'a') {
      var href = safeHref(node.getAttribute('href'));
      var inner = sanitizeChildren(node);
      if (!href) return inner;
      return '<a href="' + escapeAttr(href) + '" rel="noopener noreferrer">' + inner + '</a>';
    }
    if (tag === 'img') {
      var alt = singleLine(node.getAttribute('alt') || '');
      return '<span class="cp-img-ph">[' + escapeHtml(t(ctxLangFromDoc(node), 'image')) + (alt ? ': ' + escapeHtml(alt) : '') + ']</span>';
    }
    if (tag === 'blockquote') return '<blockquote>' + sanitizeChildren(node) + '</blockquote>';
    if (tag === 'ul' || tag === 'ol') {
      var attrs = '';
      if (tag === 'ol') {
        var start = parseInt(node.getAttribute('start'), 10);
        if (!isNaN(start) && start !== 1) attrs = ' start="' + start + '"';
      }
      return '<' + tag + attrs + '>' + sanitizeChildren(node) + '</' + tag + '>';
    }
    if (tag === 'li') {
      var check = '';
      if (node.querySelector) {
        var cb = node.querySelector('input[type="checkbox"]');
        if (cb) check = (cb.hasAttribute('checked') || cb.checked === true)
          ? '<span class="cp-check">☑</span> '
          : '<span class="cp-check">☐</span> ';
      }
      return '<li>' + check + sanitizeChildren(node) + '</li>';
    }
    if (tag === 'table') return '<table>' + sanitizeChildren(node) + '</table>';
    if (tag === 'caption') return '<caption>' + sanitizeChildren(node) + '</caption>';
    if (tag === 'thead' || tag === 'tbody' || tag === 'tfoot' || tag === 'tr') {
      return '<' + tag + '>' + sanitizeChildren(node) + '</' + tag + '>';
    }
    if (tag === 'th' || tag === 'td') {
      var attrs2 = '';
      var cs = parseInt(node.getAttribute('colspan') || '', 10);
      var rs = parseInt(node.getAttribute('rowspan') || '', 10);
      if (!isNaN(cs) && cs > 1 && cs <= 50) attrs2 += ' colspan="' + cs + '"';
      if (!isNaN(rs) && rs > 1 && rs <= 50) attrs2 += ' rowspan="' + rs + '"';
      var align = cellAlignment(node);
      if (align === ':---:') attrs2 += ' class="cp-align-center"';
      else if (align === '---:') attrs2 += ' class="cp-align-right"';
      return '<' + tag + attrs2 + '>' + sanitizeChildren(node) + '</' + tag + '>';
    }
    if (tag === 'details') {
      var open = node.hasAttribute('open') ? ' open' : '';
      return '<details' + open + '>' + sanitizeChildren(node) + '</details>';
    }
    if (tag === 'summary') return '<summary>' + sanitizeChildren(node) + '</summary>';
    if (tag === 'dl' || tag === 'dt' || tag === 'dd') {
      return '<' + tag + '>' + sanitizeChildren(node) + '</' + tag + '>';
    }
    if (tag === 'div' && hasClass(node, 'whitespace-pre-wrap')) {
      var preText = String(node.textContent || '').replace(/\u00a0/g, ' ').replace(/\r\n?/g, '\n').trim();
      return preText ? '<div class="cp-prewrap">' + escapeHtml(preText) + '</div>' : '';
    }
    // generic containers: flatten
    return sanitizeChildren(node);
  }

  // tiny helper: the print sanitizer is called from buildPrintArticle which knows the language;
  // for standalone htmlToPrintHtml we look at <html lang="…"> when available.
  var printLangOverride = null;

  function ctxLangFromDoc(node) {
    if (printLangOverride) return printLangOverride;
    var doc = node.ownerDocument;
    var lang = doc && doc.documentElement ? doc.documentElement.getAttribute('lang') : '';
    return lang && /^en/i.test(lang) ? 'en' : 'ko';
  }

  function htmlToPrintHtml(input, options) {
    var root = typeof input === 'string' ? parseFragment(input) : input;
    if (!root) return '';
    var lang = options && options.lang;
    printLangOverride = (lang === 'en' || lang === 'ko') ? lang : null;
    var out = sanitizeChildren(root).replace(/^\s+|\s+$/g, '');
    printLangOverride = null;
    return out;
  }

  /* ------------------------------------------------------------------ *
   *  Assemble exports
   * ------------------------------------------------------------------ */

  function filterMessages(messages, roleFilter) {
    var list = Array.isArray(messages) ? messages : [];
    if (roleFilter === 'assistant') return list.filter(function (m) { return m && m.role === 'assistant'; });
    if (roleFilter === 'user') return list.filter(function (m) { return m && m.role === 'user'; });
    return list.slice();
  }

  function messageBodyMarkdown(m, lang) {
    var body = m && m.html ? htmlToMarkdown(m.html, { lang: lang }) : '';
    if (!body && m && m.text) {
      body = escapeMarkdownText(singleLine(m.text)) + '\n';
    }
    return body.replace(/^\n+/, '').replace(/\n+$/, '');
  }

  function buildMarkdown(payload, opts) {
    opts = opts || {};
    var lang = opts.lang === 'en' ? 'en' : 'ko';
    var platformName = payload.platformName || 'AI';
    var filter = opts.roleFilter || 'all';
    var msgs = filterMessages(payload.messages, filter);
    var exportedAt = opts.exportedAt instanceof Date ? opts.exportedAt : new Date();
    var filterLabel = filter === 'assistant' ? t(lang, 'filterAssistant')
      : filter === 'user' ? t(lang, 'filterUser') : t(lang, 'filterAll');
    var title = singleLine(payload.title || (platformName + ' ' + t(lang, 'conversation')));

    var out = [];
    out.push('# ' + escapeMarkdownText(title));
    out.push('');
    out.push('- **' + t(lang, 'source') + '**: ' + (payload.url || ''));
    out.push('- **' + t(lang, 'platform') + '**: ' + platformName);
    out.push('- **' + t(lang, 'exportedAt') + '**: ' + formatDateTime(exportedAt));
    out.push('- **' + t(lang, 'roleFilter') + '**: ' + filterLabel + ' (' + msgs.length + ' ' + t(lang, 'messages') + ')');
    out.push('');
    out.push('---');
    for (var i = 0; i < msgs.length; i++) {
      var m = msgs[i];
      var heading = m.role === 'user' ? '👤 ' + t(lang, 'you') : '🤖 ' + platformName;
      out.push('');
      out.push('## ' + heading);
      out.push('');
      out.push(messageBodyMarkdown(m, lang));
    }
    out.push('');
    out.push('---');
    out.push('');
    out.push('*' + t(lang, 'exportedWith') + '*');
    out.push('');

    var md = out.join('\n').replace(/\n{3,}/g, '\n\n');
    return md.replace(/\n+$/, '\n');
  }

  function buildPrintArticle(payload, opts) {
    opts = opts || {};
    var lang = opts.lang === 'en' ? 'en' : 'ko';
    var platformName = payload.platformName || 'AI';
    var filter = opts.roleFilter || 'all';
    var msgs = filterMessages(payload.messages, filter);
    var exportedAt = opts.exportedAt instanceof Date ? opts.exportedAt : new Date();
    var filterLabel = filter === 'assistant' ? t(lang, 'filterAssistant')
      : filter === 'user' ? t(lang, 'filterUser') : t(lang, 'filterAll');
    var title = singleLine(payload.title || (platformName + ' ' + t(lang, 'conversation')));

    var meta = [
      [t(lang, 'source'), payload.url || '—'],
      [t(lang, 'platform'), platformName],
      [t(lang, 'exportedAt'), formatDateTime(exportedAt)],
      [t(lang, 'roleFilter'), filterLabel + ' · ' + msgs.length + ' ' + t(lang, 'messages')]
    ];

    var html = '';
    html += '<header class="cp-doc-head">';
    html += '<div class="cp-brand">ChatPack</div>';
    html += '<h1 class="cp-doc-title">' + escapeHtml(title) + '</h1>';
    html += '<dl class="cp-meta">';
    for (var k = 0; k < meta.length; k++) {
      html += '<div class="cp-meta-row"><dt>' + escapeHtml(meta[k][0]) + '</dt><dd>' + escapeHtml(meta[k][1]) + '</dd></div>';
    }
    html += '</dl>';
    html += '</header>';

    for (var i = 0; i < msgs.length; i++) {
      var m = msgs[i];
      var isUser = m.role === 'user';
      var roleLabel = isUser ? t(lang, 'you') : platformName;
      var body = m.html ? htmlToPrintHtml(m.html, { lang: lang }) : '';
      if (!body && m.text) body = '<p>' + escapeHtml(singleLine(m.text)) + '</p>';
      html += '<section class="cp-msg ' + (isUser ? 'cp-msg-user' : 'cp-msg-assistant') + '">';
      html += '<div class="cp-msg-head"><span class="cp-badge">' + (isUser ? 'Q' : 'A') + '</span>' +
        '<span class="cp-role">' + escapeHtml(roleLabel) + '</span></div>';
      html += '<div class="cp-body">' + body + '</div>';
      html += '</section>';
    }

    html += '<footer class="cp-doc-foot">' + escapeHtml(t(lang, 'exportedWith')) + '</footer>';

    return { title: title, html: html };
  }

  return {
    // env
    setEnvironment: setEnvironment,
    // core conversion
    htmlToMarkdown: htmlToMarkdown,
    htmlToPrintHtml: htmlToPrintHtml,
    // assembly
    buildMarkdown: buildMarkdown,
    buildPrintArticle: buildPrintArticle,
    filterMessages: filterMessages,
    // utilities
    escapeHtml: escapeHtml,
    escapeAttr: escapeAttr,
    escapeMarkdownText: escapeMarkdownText,
    formatDateTime: formatDateTime,
    fileStamp: fileStamp,
    sanitizeFilename: sanitizeFilename,
    buildFilename: buildFilename,
    detectCodeLanguage: detectCodeLanguage,
    STR: STR
  };
});
