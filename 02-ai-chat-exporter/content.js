/*!
 * ChatPack — content.js
 * Thin bridge between the popup and the page:
 *   CHATPACK_PING          → extract the current conversation (read-only)
 *   CHATPACK_INSERT_PROMPT → place a prompt into the chat input box
 * Loaded after lib/extract.js (see manifest.json). No network access.
 */
(function () {
  'use strict';

  if (window.__chatpackContentLoaded) return;
  window.__chatpackContentLoaded = true;

  var Extract = window.ChatPackExtract;
  if (!Extract) return;

  /* ------------------------- extraction ------------------------- */

  function handleExtract() {
    try {
      return Extract.extractConversation(document, location.href);
    } catch (e) {
      return {
        ok: false, reason: 'error', platform: null, platformName: '',
        title: '', url: location.href.split('#')[0], messages: [],
        error: String(e && e.message ? e.message : e)
      };
    }
  }

  /* ------------------------- prompt insertion ------------------------- */

  function placeCaretAtEnd(el) {
    try {
      var sel = window.getSelection();
      var range = document.createRange();
      range.selectNodeContents(el);
      range.collapse(false);
      sel.removeAllRanges();
      sel.addRange(range);
    } catch (e) { /* ignore */ }
  }

  function firstSnippet(text) {
    var flat = String(text || '').replace(/\s+/g, ' ').trim();
    return flat.slice(0, Math.min(14, flat.length));
  }

  function insertPrompt(rawText) {
    var text = String(rawText == null ? '' : rawText);
    if (!text) return { ok: false, reason: 'empty' };

    var platform = Extract.detectPlatform(location.href);
    var platformId = platform ? platform.id : null;
    var el = Extract.findPromptInput(document, platformId);
    if (!el) return { ok: false, reason: 'no_input', platform: platformId };

    try { if (el.scrollIntoView) el.scrollIntoView({ block: 'center' }); } catch (e) { /* ignore */ }
    try { el.focus(); } catch (e) { /* ignore */ }

    var tag = String(el.tagName || '').toLowerCase();
    var isField = tag === 'textarea' || tag === 'input';

    if (isField) {
      var current = el.value || '';
      var next = current.trim().length ? current.replace(/\s+$/, '') + '\n' + text : text;
      try {
        var proto = tag === 'textarea' ? window.HTMLTextAreaElement.prototype : window.HTMLInputElement.prototype;
        var desc = Object.getOwnPropertyDescriptor(proto, 'value');
        if (desc && desc.set) desc.set.call(el, next); else el.value = next;
      } catch (e) {
        el.value = next;
      }
      try {
        el.dispatchEvent(new Event('input', { bubbles: true }));
        el.dispatchEvent(new Event('change', { bubbles: true }));
      } catch (e) { /* ignore */ }
      try { el.setSelectionRange(next.length, next.length); } catch (e) { /* ignore */ }
      return { ok: true, method: 'value', platform: platformId };
    }

    // contenteditable editors: ProseMirror (ChatGPT / Claude) and Quill (Gemini)
    var existing = String(el.innerText != null ? el.innerText : el.textContent || '');
    var payload = existing.trim().length ? '\n' + text : text;

    placeCaretAtEnd(el);

    var ok = false;
    try { ok = document.execCommand('insertText', false, payload); } catch (e) { ok = false; }

    var snippet = firstSnippet(text);
    var nowText = String(el.innerText != null ? el.innerText : el.textContent || '');
    var applied = ok && nowText.indexOf(snippet) !== -1;

    if (!applied) {
      // fallback: insert a text node at the end of the editor and notify the editor
      try {
        var sel = window.getSelection();
        var range = document.createRange();
        if (nowText.trim().length) {
          range.selectNodeContents(el);
          range.collapse(false);
        } else {
          range.selectNodeContents(el);
        }
        var node = document.createTextNode(payload);
        range.deleteContents ? range.insertNode(node) : el.appendChild(node);
        range.setStartAfter(node);
        range.collapse(true);
        sel.removeAllRanges();
        sel.addRange(range);
        var ev;
        try {
          ev = new InputEvent('input', { bubbles: true, cancelable: false, inputType: 'insertText', data: payload });
        } catch (e2) {
          ev = new Event('input', { bubbles: true });
        }
        el.dispatchEvent(ev);
        nowText = String(el.innerText != null ? el.innerText : el.textContent || '');
        applied = nowText.indexOf(snippet) !== -1;
      } catch (e3) { applied = false; }
      if (applied) return { ok: true, method: 'dom', platform: platformId };
      return { ok: false, reason: 'insert_failed', platform: platformId };
    }
    return { ok: true, method: 'execCommand', platform: platformId };
  }

  /* ------------------------- message router ------------------------- */

  try {
    chrome.runtime.onMessage.addListener(function (msg, sender, sendResponse) {
      if (!msg || typeof msg.type !== 'string') return;
      if (msg.type === 'CHATPACK_PING') {
        sendResponse(handleExtract());
        return;
      }
      if (msg.type === 'CHATPACK_INSERT_PROMPT') {
        sendResponse(insertPrompt(msg.text));
        return;
      }
    });
  } catch (e) { /* extension context invalidated after reload */ }
})();
