/*!
 * ChatPack — lib/extract.js
 * Platform-aware conversation extraction for ChatGPT / Claude / Gemini.
 * Pure DOM reading: no network, no mutation of the page.
 * Loaded as a content script (before content.js) and requirable from Node tests.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.ChatPackExtract = factory();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  /* ------------------------------------------------------------------ *
   *  Platforms
   * ------------------------------------------------------------------ */

  var PLATFORMS = [
    {
      id: 'chatgpt',
      name: 'ChatGPT',
      hosts: ['chatgpt.com', 'www.chatgpt.com', 'chat.openai.com'],
      titleSuffix: /\s*[-–—|·]\s*ChatGPT\s*$/i,
      genericTitles: ['chatgpt', 'new chat', '새 채팅', 'chatgpt를 사용해 보세요', 'chatgpt']
    },
    {
      id: 'claude',
      name: 'Claude',
      hosts: ['claude.ai', 'www.claude.ai'],
      titleSuffix: /\s*[-–—|·]\s*Claude\s*$/i,
      genericTitles: ['claude', 'new chat', '새 채팅', 'chat']
    },
    {
      id: 'gemini',
      name: 'Gemini',
      hosts: ['gemini.google.com'],
      titleSuffix: /\s*[-–—|·]\s*Gemini\s*$/i,
      genericTitles: ['gemini', 'google gemini', 'new chat', '새 채팅', 'gemini']
    }
  ];

  function detectPlatform(href) {
    var host = '';
    try {
      host = new URL(String(href || '')).hostname.toLowerCase();
    } catch (e) {
      host = String(href || '').toLowerCase();
    }
    for (var i = 0; i < PLATFORMS.length; i++) {
      if (PLATFORMS[i].hosts.indexOf(host) !== -1) return PLATFORMS[i];
    }
    return null;
  }

  function platformById(id) {
    for (var i = 0; i < PLATFORMS.length; i++) if (PLATFORMS[i].id === id) return PLATFORMS[i];
    return null;
  }

  /* ------------------------------------------------------------------ *
   *  DOM helpers
   * ------------------------------------------------------------------ */

  function toArray(list) {
    return Array.prototype.slice.call(list || []);
  }

  function singleLine(s) {
    return String(s == null ? '' : s).replace(/\s+/g, ' ').trim();
  }

  // jsdom (unit tests) has no layout engine — treat everything as visible there.
  function isLayoutless(doc) {
    try {
      var win = doc.defaultView;
      if (!win || !win.navigator) return true;
      return /jsdom/i.test(win.navigator.userAgent || '');
    } catch (e) {
      return true;
    }
  }

  function isVisible(el, doc) {
    if (!el || !el.getAttribute) return false;
    if (el.getAttribute('aria-hidden') === 'true') return false;
    if (el.hasAttribute && el.hasAttribute('hidden')) return false;
    var style = el.getAttribute('style') || '';
    if (/display\s*:\s*none|visibility\s*:\s*hidden/i.test(style)) return false;
    if (isLayoutless(doc)) return true;
    try {
      if (typeof el.getClientRects === 'function' && el.getClientRects().length === 0) return false;
      var cs = doc.defaultView && doc.defaultView.getComputedStyle ? doc.defaultView.getComputedStyle(el) : null;
      if (cs && (cs.display === 'none' || cs.visibility === 'hidden')) return false;
    } catch (e) { /* ignore */ }
    return true;
  }

  // keep only candidate elements that do not have another candidate as an ancestor
  function outermost(list) {
    var set = new Set(list);
    return list.filter(function (el) {
      var p = el.parentElement;
      while (p) {
        if (set.has(p)) return false;
        p = p.parentElement;
      }
      return true;
    });
  }

  var TEXT_STRIP_SELECTOR = 'button, svg, script, style, noscript, [aria-hidden="true"], .sr-only, [data-testid*="copy"]';

  function plainText(el, doc) {
    if (!el) return '';
    var clone = el.cloneNode(true);
    toArray(clone.querySelectorAll(TEXT_STRIP_SELECTOR)).forEach(function (x) { x.remove(); });
    return String(clone.textContent || '')
      .replace(/\u00a0/g, ' ')
      .replace(/[ \t]+/g, ' ')
      .replace(/ *\n */g, '\n')
      .replace(/\n{3,}/g, '\n\n')
      .trim();
  }

  function makeMessage(role, contentEl, doc, useOuterHtml) {
    var html = '';
    if (contentEl) {
      html = useOuterHtml && contentEl.outerHTML ? String(contentEl.outerHTML) : String(contentEl.innerHTML || '');
    }
    var text = plainText(contentEl, doc);
    return { role: role, html: html, text: text };
  }

  function hasContent(msg) {
    return !!(msg && ((msg.text && msg.text.length) || (msg.html && msg.html.length)));
  }

  function cleanDocTitle(doc, platform) {
    var raw = singleLine(doc && doc.title ? doc.title : '');
    if (!raw) return '';
    var stripped = raw.replace(platform.titleSuffix, '').trim();
    return stripped;
  }

  function isGenericTitle(title, platform) {
    var t = singleLine(title).toLowerCase();
    if (!t) return true;
    return platform.genericTitles.indexOf(t) !== -1;
  }

  function activeSidebarTitle(doc, selectors) {
    for (var i = 0; i < selectors.length; i++) {
      var el = null;
      try { el = doc.querySelector(selectors[i]); } catch (e) { el = null; }
      if (el) {
        var txt = singleLine(el.textContent || '');
        if (txt) return txt;
      }
    }
    return '';
  }

  /* ------------------------------------------------------------------ *
   *  ChatGPT  (chatgpt.com / chat.openai.com)
   * ------------------------------------------------------------------ */

  function extractChatGPT(doc) {
    var root = doc.querySelector('main') || doc.body;
    if (!root) return [];
    var nodes = outermost(toArray(root.querySelectorAll('[data-message-author-role]')));
    var messages = [];
    for (var i = 0; i < nodes.length; i++) {
      var n = nodes[i];
      if (!isVisible(n, doc)) continue;
      var roleAttr = String(n.getAttribute('data-message-author-role') || '').toLowerCase();
      if (roleAttr !== 'user' && roleAttr !== 'assistant') continue; // tool / system turns are skipped
      var contentEl;
      if (roleAttr === 'assistant') {
        contentEl = n.querySelector('.markdown') ||
          n.querySelector('[class*="markdown"]') ||
          n.querySelector('.prose') ||
          n;
      } else {
        contentEl = n.querySelector('.whitespace-pre-wrap') || n;
      }
      var msg = makeMessage(roleAttr, contentEl, doc, roleAttr === 'user');
      if (hasContent(msg)) messages.push(msg);
    }
    return messages;
  }

  function chatgptTitle(doc) {
    var p = platformById('chatgpt');
    var title = cleanDocTitle(doc, p);
    if (isGenericTitle(title, p)) {
      title = activeSidebarTitle(doc, [
        'nav a[aria-current="page"][href*="/c/"]',
        'nav a[data-active="true"][href*="/c/"]',
        'a[aria-current="page"][href*="/c/"]'
      ]) || title;
    }
    return title || 'ChatGPT';
  }

  /* ------------------------------------------------------------------ *
   *  Claude  (claude.ai)
   * ------------------------------------------------------------------ */

  var CLAUDE_TURN_SELECTOR = '[data-testid="user-message"], [data-testid="assistant-message"], .font-claude-response, .font-claude-message';

  function isClaudeUserNode(node) {
    return node.getAttribute && node.getAttribute('data-testid') === 'user-message';
  }

  function extractClaude(doc) {
    var root = doc.querySelector('main') || doc.body;
    if (!root) return [];
    var nodes = outermost(toArray(root.querySelectorAll(CLAUDE_TURN_SELECTOR)));
    var messages = [];
    for (var i = 0; i < nodes.length; i++) {
      var n = nodes[i];
      if (!isVisible(n, doc)) continue;
      var isUser = isClaudeUserNode(n);
      var contentEl = n;
      if (!isUser) {
        // prefer the markdown body when present so reasoning/status chrome is left out
        contentEl = n.querySelector('.standard-markdown, .markdown, [class*="markdown"]') || n;
      }
      var msg = makeMessage(isUser ? 'user' : 'assistant', contentEl, doc);
      if (hasContent(msg)) messages.push(msg);
    }
    return messages;
  }

  function claudeTitle(doc) {
    var p = platformById('claude');
    var title = cleanDocTitle(doc, p);
    if (isGenericTitle(title, p)) {
      title = activeSidebarTitle(doc, [
        'nav a[aria-current="page"][href^="/chat/"]',
        'a[aria-current="page"][href^="/chat/"]',
        'nav a[data-active="true"][href^="/chat/"]'
      ]) || title;
    }
    return title || 'Claude';
  }

  /* ------------------------------------------------------------------ *
   *  Gemini  (gemini.google.com)
   * ------------------------------------------------------------------ */

  function extractGemini(doc) {
    var root = doc.querySelector('chat-window') || doc.querySelector('main') || doc.body;
    if (!root) return [];
    var nodes = outermost(toArray(root.querySelectorAll('user-query, model-response')));
    var messages = [];
    for (var i = 0; i < nodes.length; i++) {
      var n = nodes[i];
      if (!isVisible(n, doc)) continue;
      var tag = String(n.tagName || '').toLowerCase();
      var isUser = tag === 'user-query';
      var contentEl;
      if (isUser) {
        contentEl = n.querySelector('.query-text') || n;
      } else {
        contentEl = n.querySelector('message-content .markdown') ||
          n.querySelector('.markdown') ||
          n.querySelector('message-content') ||
          n;
      }
      var msg = makeMessage(isUser ? 'user' : 'assistant', contentEl, doc);
      if (hasContent(msg)) messages.push(msg);
    }
    return messages;
  }

  function geminiTitle(doc) {
    var p = platformById('gemini');
    var title = cleanDocTitle(doc, p);
    if (isGenericTitle(title, p)) {
      title = activeSidebarTitle(doc, [
        '.conversation-title',
        '[data-test-id="conversation-title"]',
        'a[aria-current="page"] .conversation-title'
      ]) || title;
    }
    return title || 'Gemini';
  }

  /* ------------------------------------------------------------------ *
   *  Public: extractConversation
   * ------------------------------------------------------------------ */

  function extractConversation(doc, href) {
    var url = String(href || (doc && doc.location && doc.location.href) || '');
    var platform = detectPlatform(url);
    if (!platform) {
      return {
        ok: false, reason: 'unsupported', platform: null, platformName: '',
        title: '', url: url, messages: []
      };
    }
    var messages = [];
    var title = '';
    try {
      if (platform.id === 'chatgpt') { messages = extractChatGPT(doc); title = chatgptTitle(doc); }
      else if (platform.id === 'claude') { messages = extractClaude(doc); title = claudeTitle(doc); }
      else if (platform.id === 'gemini') { messages = extractGemini(doc); title = geminiTitle(doc); }
    } catch (e) {
      messages = [];
    }
    return {
      ok: messages.length > 0,
      reason: messages.length ? '' : 'no_messages',
      platform: platform.id,
      platformName: platform.name,
      title: title,
      url: url.split('#')[0],
      messages: messages
    };
  }

  /* ------------------------------------------------------------------ *
   *  Prompt input discovery (for "입력창에 넣기")
   * ------------------------------------------------------------------ */

  var INPUT_SELECTORS = {
    chatgpt: [
      '#prompt-textarea[contenteditable="true"]',
      'div#prompt-textarea',
      'form div.ProseMirror[contenteditable="true"]',
      'textarea#prompt-textarea'
    ],
    claude: [
      'div[contenteditable="true"][data-testid="chat-input"]',
      '[data-testid="chat-input"] div[contenteditable="true"]',
      'fieldset div[contenteditable="true"]',
      'div.ProseMirror[contenteditable="true"]',
      'div[contenteditable="true"][aria-label]'
    ],
    gemini: [
      'div.ql-editor[contenteditable="true"]',
      'rich-textarea div[contenteditable="true"]',
      'rich-textarea [contenteditable="true"]'
    ]
  };

  var GENERIC_INPUT_SELECTORS = ['textarea', '[contenteditable="true"]', 'input[type="text"]'];

  function isUsableInput(el, doc) {
    if (!el) return false;
    if (el.disabled || el.readOnly) return false;
    if ((el.getAttribute('aria-disabled') || '') === 'true') return false;
    return isVisible(el, doc);
  }

  function findPromptInput(doc, platformId) {
    var lists = [];
    if (platformId && INPUT_SELECTORS[platformId]) lists.push(INPUT_SELECTORS[platformId]);
    lists.push(GENERIC_INPUT_SELECTORS);
    for (var l = 0; l < lists.length; l++) {
      for (var i = 0; i < lists[l].length; i++) {
        var found = [];
        try { found = toArray(doc.querySelectorAll(lists[l][i])); } catch (e) { found = []; }
        for (var j = 0; j < found.length; j++) {
          if (isUsableInput(found[j], doc)) return found[j];
        }
      }
    }
    return null;
  }

  return {
    PLATFORMS: PLATFORMS,
    detectPlatform: detectPlatform,
    extractConversation: extractConversation,
    findPromptInput: findPromptInput,
    isVisible: isVisible,
    plainText: plainText
  };
});
