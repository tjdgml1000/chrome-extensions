/*!
 * ChatPack — print.js
 * Renders the sanitised article the popup prepared (chrome.storage.session)
 * and opens the browser's print dialog, where the user can "Save as PDF".
 * Pure local rendering — the article HTML has no external resources.
 */
(function () {
  'use strict';

  var PRINT_KEY = 'chatpack.printPayload';

  var TEXT = {
    ko: {
      hint: '인쇄 대화상자에서 ‘PDF로 저장’을 선택하세요.',
      button: '인쇄 / PDF로 저장',
      titleSuffix: ' · ChatPack',
      emptyTitle: '내보낼 내용이 없어요',
      emptyBody: '팝업에서 대화를 연 뒤 다시 시도해 주세요.',
      errorTitle: '인쇄할 대화를 불러오지 못했어요',
      errorBody: '팝업을 다시 열어 [PDF / 인쇄]를 눌러 주세요.'
    },
    en: {
      hint: 'Choose “Save as PDF” in the print dialog.',
      button: 'Print / Save as PDF',
      titleSuffix: ' · ChatPack',
      emptyTitle: 'Nothing to print',
      emptyBody: 'Open a conversation and try again from the popup.',
      errorTitle: 'Could not load the conversation',
      errorBody: 'Open the popup again and press [PDF / Print].'
    }
  };

  function lang() {
    try {
      var l = document.documentElement.lang || 'ko';
      return /^en/i.test(l) ? 'en' : 'ko';
    } catch (e) { return 'ko'; }
  }

  function storageGetArea(area, key, cb) {
    try {
      area.get(key, function (res) { cb(res ? res[key] : null); });
    } catch (e) { cb(null); }
  }

  function loadPayload(cb) {
    var session = chrome.storage && chrome.storage.session;
    var local = chrome.storage && chrome.storage.local;
    var finish = function (payload) {
      if (payload) { cb(payload); return; }
      if (session && local) storageGetArea(local, PRINT_KEY, cb);
      else cb(null);
    };
    if (session) storageGetArea(session, PRINT_KEY, finish);
    else if (local) storageGetArea(local, PRINT_KEY, cb);
    else cb(null);
  }

  function showEmpty(t, isError) {
    var root = document.getElementById('cp-root');
    if (!root) return;
    var wrap = document.createElement('div');
    wrap.className = 'cp-empty';
    var strong = document.createElement('strong');
    strong.textContent = isError ? t.errorTitle : t.emptyTitle;
    var p = document.createElement('span');
    p.textContent = isError ? t.errorBody : t.emptyBody;
    wrap.appendChild(strong);
    wrap.appendChild(p);
    root.textContent = '';
    root.appendChild(wrap);
  }

  function localize(t) {
    document.documentElement.lang = lang();
    var hint = document.getElementById('cp-hint');
    if (hint) hint.textContent = t.hint;
    var btn = document.getElementById('cp-print-btn');
    if (btn) btn.textContent = t.button;
  }

  var printedOnce = false;

  function openPrintDialog() {
    try {
      window.print();
    } catch (e) { /* ignore */ }
  }

  function boot() {
    var t = TEXT[lang()];
    localize(t);

    var btn = document.getElementById('cp-print-btn');
    if (btn) btn.addEventListener('click', openPrintDialog);
    // print button can be hidden/visible; the article prints from the whole page

    loadPayload(function (payload) {
      var root = document.getElementById('cp-root');
      if (!root) return;
      if (!payload || !payload.html) {
        showEmpty(t, false);
        return;
      }
      var docLang = payload.lang === 'en' ? 'en' : 'ko';
      document.documentElement.lang = docLang;
      t = TEXT[docLang];
      localize(t);

      document.title = (payload.title || 'ChatPack') + t.titleSuffix;
      root.innerHTML = payload.html;

      if (payload.autoPrint === false) return;
      var fire = function () {
        if (printedOnce) return;
        printedOnce = true;
        openPrintDialog();
      };
      // give the browser one frame + a beat to lay out fonts before opening the dialog
      var fontsReady = (document.fonts && document.fonts.ready) ? document.fonts.ready : Promise.resolve();
      fontsReady.then(function () {
        setTimeout(fire, 250);
      }).catch(function () {
        setTimeout(fire, 250);
      });
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
