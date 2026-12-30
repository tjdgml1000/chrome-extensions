/**
 * YT Note — background service worker (MV3)
 *
 * The only job: fetch YouTube's own timedtext caption payload on behalf of the
 * content script when the page-context fetch is blocked (CORS). No external
 * servers, no analytics, no remote code — only youtube.com timedtext endpoints.
 */
'use strict';

function isAllowedTimedtextUrl(raw) {
  var url;
  try { url = new URL(raw); } catch (e) { return false; }
  if (url.protocol !== 'https:') return false;
  if (!/(^|\.)youtube\.com$/i.test(url.hostname)) return false;
  return url.pathname === '/api/timedtext';
}

chrome.runtime.onMessage.addListener(function (msg, sender, sendResponse) {
  if (!msg || msg.type !== 'YTNOTE_FETCH') return;
  if (sender && sender.id && sender.id !== chrome.runtime.id) return;

  if (!isAllowedTimedtextUrl(msg.url)) {
    sendResponse({ ok: false, error: 'URL_NOT_ALLOWED' });
    return;
  }

  fetch(msg.url, { credentials: 'include', headers: { 'Accept': '*/*' } })
    .then(function (res) {
      if (!res || !res.ok) throw new Error('HTTP ' + (res ? res.status : '0'));
      return res.text();
    })
    .then(function (text) {
      sendResponse({ ok: true, text: text });
    })
    .catch(function (err) {
      sendResponse({ ok: false, error: String((err && err.message) || err) });
    });

  return true; // keep the message channel open for the async response
});
