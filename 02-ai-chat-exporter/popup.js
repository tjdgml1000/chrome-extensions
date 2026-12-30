/*!
 * ChatPack — popup.js
 * Export the open AI conversation as clean Markdown / print-PDF,
 * plus a local prompt drawer (chrome.storage.local).
 * Nothing leaves the browser: no network calls anywhere in this file.
 */
(function () {
  'use strict';

  var C = window.ChatPackConverter;
  var X = window.ChatPackExtract;
  if (!C || !X) return;

  /* ------------------------------------------------------------------ *
   *  Storage keys
   * ------------------------------------------------------------------ */

  var KEYS = {
    prompts: 'chatpack.prompts',
    lang: 'chatpack.lang',
    theme: 'chatpack.theme',
    roleFilter: 'chatpack.roleFilter'
  };
  var PRINT_KEY = 'chatpack.printPayload';

  /* ------------------------------------------------------------------ *
   *  i18n
   * ------------------------------------------------------------------ */

  var I18N = {
    ko: {
      tagline: 'AI 대화 → Markdown · PDF',
      exportTitle: '현재 대화 내보내기',
      stateChecking: '확인 중…',
      stateReady: '{name} 감지',
      stateNoChat: '대화 없음',
      stateUnsupported: '지원 페이지 아님',
      stateError: '연결 실패',
      detectIdle: '대화 페이지를 확인하고 있어요',
      detectHint: 'ChatGPT · Claude · Gemini 대화 페이지에서 열어주세요.',
      detectReadyTitle: '{name} 대화 · 메시지 {n}개',
      detectReadySub: '질문 {q}개 · AI 답변 {a}개 · 100% 로컬 처리',
      detectNoMessagesTitle: '{name} 페이지인데 대화를 찾지 못했어요',
      detectNoMessagesSub: '대화를 연 뒤 오른쪽 ↻ 버튼으로 다시 읽어보세요.',
      detectUnsupportedTitle: '지원되는 AI 대화 페이지가 아니에요',
      detectUnsupportedSub: 'chatgpt.com · claude.ai · gemini.google.com 에서 열어주세요.',
      detectErrorTitle: '페이지와 연결하지 못했어요',
      detectErrorSub: '페이지를 새로고침한 뒤 ↻ 버튼을 눌러주세요.',
      refresh: '다시 읽기',
      roleFilterLabel: '역할 필터',
      filterAll: '전체',
      filterAssistant: 'AI 답변만',
      filterUser: '질문만',
      copyMd: 'Markdown 복사',
      downloadMd: '.md 저장',
      printPdf: 'PDF / 인쇄',
      statsMessages: '메시지 {n}개',
      statsMessagesFiltered: '메시지 {n}개 / 전체 {total}개',
      statsChars: '{n}자',
      drawerTitle: '프롬프트 서랍',
      addPrompt: '추가',
      titlePlaceholder: '제목 (선택, 비우면 자동)',
      textPlaceholder: '자주 쓰는 프롬프트를 입력하세요',
      save: '저장',
      cancel: '취소',
      restorePresets: '기본 프롬프트 복원',
      presetTag: '기본',
      actCopy: '복사',
      actInsert: '입력',
      actDelete: '삭제',
      promptEmpty: '저장된 프롬프트가 없어요. [+ 추가]로 만들어 보세요.',
      privacy: '100% 브라우저 로컬 처리 · 대화 내용은 외부로 전송되지 않아요',
      toastCopied: 'Markdown 복사 완료 ✓',
      toastCopyFail: '복사하지 못했어요',
      toastDownloaded: '.md 파일을 저장했어요 ✓',
      toastPrintOpened: '인쇄 창을 열었어요',
      toastNoChat: '내보낼 대화가 없어요',
      toastPromptCopied: '프롬프트 복사 완료 ✓',
      toastPromptInserted: '입력창에 넣었어요 ✓',
      toastInsertFail: '입력창을 찾지 못했어요',
      toastInsertUnsupported: 'AI 대화 페이지에서만 입력창에 넣을 수 있어요',
      toastPromptSaved: '프롬프트를 저장했어요 ✓',
      toastPromptDeleted: '프롬프트를 삭제했어요',
      toastPresetsRestored: '기본 프롬프트를 복원했어요 ✓',
      toastPresetsAllPresent: '기본 프롬프트가 이미 모두 있어요'
    },
    en: {
      tagline: 'AI chats → Markdown · PDF',
      exportTitle: 'Export this conversation',
      stateChecking: 'Checking…',
      stateReady: '{name} detected',
      stateNoChat: 'No chat found',
      stateUnsupported: 'Unsupported page',
      stateError: 'Not connected',
      detectIdle: 'Checking this page…',
      detectHint: 'Open a ChatGPT, Claude or Gemini conversation.',
      detectReadyTitle: '{name} conversation · {n} messages',
      detectReadySub: '{q} questions · {a} AI answers · 100% local',
      detectNoMessagesTitle: 'On {name}, but no conversation found',
      detectNoMessagesSub: 'Open a chat, then press ↻ to scan again.',
      detectUnsupportedTitle: 'This is not a supported AI chat page',
      detectUnsupportedSub: 'Open a chat on chatgpt.com, claude.ai or gemini.google.com.',
      detectErrorTitle: 'Could not reach this page',
      detectErrorSub: 'Reload the page, then press ↻.',
      refresh: 'Scan again',
      roleFilterLabel: 'Role filter',
      filterAll: 'All',
      filterAssistant: 'AI answers',
      filterUser: 'Questions',
      copyMd: 'Copy Markdown',
      downloadMd: 'Save .md',
      printPdf: 'PDF / Print',
      statsMessages: '{n} messages',
      statsMessagesFiltered: '{n} messages / {total} total',
      statsChars: '{n} chars',
      drawerTitle: 'Prompt drawer',
      addPrompt: 'Add',
      titlePlaceholder: 'Title (optional, auto if empty)',
      textPlaceholder: 'Type a prompt you use often',
      save: 'Save',
      cancel: 'Cancel',
      restorePresets: 'Restore default prompts',
      presetTag: 'Default',
      actCopy: 'Copy',
      actInsert: 'Insert',
      actDelete: 'Delete',
      promptEmpty: 'No prompts saved yet. Tap [+ Add] to create one.',
      privacy: '100% local in your browser · conversation text is never sent anywhere',
      toastCopied: 'Markdown copied ✓',
      toastCopyFail: 'Copy failed',
      toastDownloaded: 'Saved .md file ✓',
      toastPrintOpened: 'Opened print view',
      toastNoChat: 'Nothing to export',
      toastPromptCopied: 'Prompt copied ✓',
      toastPromptInserted: 'Inserted into the chat input ✓',
      toastInsertFail: 'Could not find the chat input',
      toastInsertUnsupported: 'Insert works only on AI chat pages',
      toastPromptSaved: 'Prompt saved ✓',
      toastPromptDeleted: 'Prompt deleted',
      toastPresetsRestored: 'Default prompts restored ✓',
      toastPresetsAllPresent: 'All default prompts are already there'
    }
  };

  /* Built-in practical prompts (5) — localized via preset key so they follow the UI language. */
  var DEFAULT_PROMPTS = [
    {
      key: 'summary',
      title: { ko: '핵심 요약', en: 'Key summary' },
      text: {
        ko: '아래 내용을 핵심만 살려 5줄 이내로 요약해줘. 중요한 숫자와 고유명사는 그대로 유지해줘.',
        en: 'Summarize the text below in no more than 5 lines, keeping all key numbers and names intact.'
      }
    },
    {
      key: 'table',
      title: { ko: '표로 정리', en: 'Turn into a table' },
      text: {
        ko: '이 내용을 비교하기 좋은 마크다운 표로 정리해줘. 항목은 행, 비교 기준은 열로 구성해줘.',
        en: 'Turn this into a clean markdown comparison table: items as rows, criteria as columns.'
      }
    },
    {
      key: 'simple',
      title: { ko: '쉬운 설명', en: 'Explain simply' },
      text: {
        ko: '중학생도 이해할 수 있게 쉬운 말로 다시 설명해줘. 어려운 용어는 괄호 안에 쉽게 풀어 써줘.',
        en: 'Re-explain this so a middle-school student can follow. Put any jargon in parentheses in plain words.'
      }
    },
    {
      key: 'checklist',
      title: { ko: '실행 체크리스트', en: 'Action checklist' },
      text: {
        ko: '이 작업을 바로 실행할 수 있는 단계별 체크리스트로 만들어줘. 각 단계에 예상 소요 시간과 주의할 점을 붙여줘.',
        en: 'Make a step-by-step checklist I can execute right now, with a time estimate and a caution for each step.'
      }
    },
    {
      key: 'review',
      title: { ko: '비판적 검토', en: 'Critical review' },
      text: {
        ko: '위 답변에서 사실과 다른 점, 빠진 점, 추가로 확인해야 할 점을 비판적으로 짚어줘.',
        en: 'Critically review the answer above: what is wrong, what is missing, and what still needs checking.'
      }
    }
  ];

  var PRESET_MAP = {};
  DEFAULT_PROMPTS.forEach(function (p) { PRESET_MAP[p.key] = p; });

  function t(key, vars) {
    var table = I18N[state.lang] || I18N.ko;
    var s = table[key] != null ? table[key] : key;
    if (vars) {
      Object.keys(vars).forEach(function (k) {
        s = s.replace(new RegExp('\\{' + k + '\\}', 'g'), String(vars[k]));
      });
    }
    return s;
  }

  /* ------------------------------------------------------------------ *
   *  State
   * ------------------------------------------------------------------ */

  var state = {
    lang: 'ko',
    theme: 'auto',
    roleFilter: 'all',
    prompts: [],
    tab: null,
    conv: null,
    error: null,
    loading: true
  };

  /* ------------------------------------------------------------------ *
   *  Chrome API wrappers (callback → Promise)
   * ------------------------------------------------------------------ */

  function getLocal(keys) {
    return new Promise(function (resolve) {
      try {
        chrome.storage.local.get(keys, function (res) { resolve(res || {}); });
      } catch (e) { resolve({}); }
    });
  }

  function setLocal(obj) {
    return new Promise(function (resolve) {
      try { chrome.storage.local.set(obj, function () { resolve(); }); }
      catch (e) { resolve(); }
    });
  }

  function printStore() {
    return (chrome.storage && chrome.storage.session) ? chrome.storage.session : chrome.storage.local;
  }

  function getActiveTab() {
    return new Promise(function (resolve) {
      try {
        chrome.tabs.query({ active: true, currentWindow: true }, function (tabs) {
          resolve((tabs && tabs[0]) || null);
        });
      } catch (e) { resolve(null); }
    });
  }

  function sendRaw(tabId, message) {
    return new Promise(function (resolve, reject) {
      try {
        chrome.tabs.sendMessage(tabId, message, function (response) {
          var err = chrome.runtime.lastError;
          if (err) { reject(new Error(err.message || 'no receiver')); return; }
          resolve(response);
        });
      } catch (e) { reject(e); }
    });
  }

  function injectContentScripts(tabId) {
    return new Promise(function (resolve) {
      if (!chrome.scripting || !chrome.scripting.executeScript) { resolve(false); return; }
      try {
        chrome.scripting.executeScript(
          { target: { tabId: tabId }, files: ['lib/extract.js', 'content.js'] },
          function () {
            var err = chrome.runtime.lastError;
            resolve(!err);
          }
        );
      } catch (e) { resolve(false); }
    });
  }

  // Message the content script; if it is not there yet (page opened before install/reload), inject and retry once.
  function sendToTab(tabId, message) {
    return sendRaw(tabId, message).catch(function (firstError) {
      return injectContentScripts(tabId).then(function (ok) {
        if (!ok) throw firstError;
        return new Promise(function (resolve, reject) {
          setTimeout(function () {
            sendRaw(tabId, message).then(resolve, reject);
          }, 60);
        });
      });
    });
  }

  /* ------------------------------------------------------------------ *
   *  Prompt helpers
   * ------------------------------------------------------------------ */

  function seedPresetItems(lang) {
    return DEFAULT_PROMPTS.map(function (p) {
      return { id: 'preset:' + p.key, preset: p.key, title: p.title[lang], text: p.text[lang], createdAt: 0 };
    });
  }

  function resolvePrompt(item) {
    if (item && item.preset && PRESET_MAP[item.preset]) {
      var p = PRESET_MAP[item.preset];
      return { title: p.title[state.lang], text: p.text[state.lang] };
    }
    return { title: (item && item.title) || '', text: (item && item.text) || '' };
  }

  function autoTitle(text) {
    var flat = String(text || '').replace(/\s+/g, ' ').trim();
    if (flat.length <= 18) return flat;
    return flat.slice(0, 17).trim() + '…';
  }

  function sanitizeStoredPrompts(list) {
    if (!Array.isArray(list)) return [];
    return list.filter(function (p) {
      return p && typeof p === 'object' && typeof p.id === 'string' &&
        (typeof p.text === 'string' || (p.preset && PRESET_MAP[p.preset]));
    }).map(function (p) {
      return {
        id: p.id,
        preset: p.preset && PRESET_MAP[p.preset] ? p.preset : undefined,
        title: typeof p.title === 'string' ? p.title : '',
        text: typeof p.text === 'string' ? p.text : '',
        createdAt: typeof p.createdAt === 'number' ? p.createdAt : 0
      };
    });
  }

  function persistPrompts() {
    var plain = state.prompts.map(function (p) {
      return { id: p.id, preset: p.preset, title: p.title || '', text: p.text || '', createdAt: p.createdAt || 0 };
    });
    return setLocal({ [KEYS.prompts]: plain });
  }

  /* ------------------------------------------------------------------ *
   *  Theme & language
   * ------------------------------------------------------------------ */

  function detectDefaultLang() {
    try {
      var nav = (navigator.languages && navigator.languages[0]) || navigator.language || 'ko';
      return /^ko/i.test(nav) ? 'ko' : 'en';
    } catch (e) { return 'ko'; }
  }

  function resolvedTheme() {
    if (state.theme === 'dark' || state.theme === 'light') return state.theme;
    try {
      return window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
    } catch (e) { return 'light'; }
  }

  function applyTheme() {
    document.documentElement.setAttribute('data-theme', resolvedTheme());
  }

  function applyLang() {
    document.documentElement.lang = state.lang;
    document.title = 'ChatPack';
    var nodes = document.querySelectorAll('[data-i18n]');
    for (var i = 0; i < nodes.length; i++) nodes[i].textContent = t(nodes[i].getAttribute('data-i18n'));
    var ph = document.querySelectorAll('[data-i18n-placeholder]');
    for (var j = 0; j < ph.length; j++) ph[j].setAttribute('placeholder', t(ph[j].getAttribute('data-i18n-placeholder')));
    var tt = document.querySelectorAll('[data-i18n-title]');
    for (var k = 0; k < tt.length; k++) tt[k].setAttribute('title', t(tt[k].getAttribute('data-i18n-title')));
    var langBtn = document.getElementById('lang-toggle');
    if (langBtn) langBtn.textContent = state.lang === 'ko' ? 'EN' : '한';
  }

  /* ------------------------------------------------------------------ *
   *  Toast
   * ------------------------------------------------------------------ */

  var toastTimer = null;

  function toast(message, kind) {
    var el = document.getElementById('toast');
    if (!el) return;
    el.textContent = message;
    el.setAttribute('data-kind', kind || 'ok');
    el.classList.add('is-show');
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.classList.remove('is-show'); }, 2200);
  }

  /* ------------------------------------------------------------------ *
   *  Export pipeline
   * ------------------------------------------------------------------ */

  function countRoles(messages) {
    var q = 0, a = 0;
    (messages || []).forEach(function (m) {
      if (m.role === 'user') q++;
      else if (m.role === 'assistant') a++;
    });
    return { q: q, a: a };
  }

  function buildCurrent() {
    if (!state.conv || !state.conv.ok) return null;
    var msgs = C.filterMessages(state.conv.messages, state.roleFilter);
    if (!msgs.length) return null;
    var exportedAt = new Date();
    var opts = { lang: state.lang, roleFilter: state.roleFilter, exportedAt: exportedAt };
    var md = C.buildMarkdown(state.conv, opts);
    return { md: md, exportedAt: exportedAt, opts: opts, msgs: msgs };
  }

  function renderStatus() {
    var badge = document.getElementById('page-state');
    var badgeText = document.getElementById('page-state-text');
    var box = document.getElementById('detect-box');
    var titleEl = document.getElementById('detect-title');
    var subEl = document.getElementById('detect-sub');
    var pillMsg = document.getElementById('stats-messages');
    var pillChars = document.getElementById('stats-chars');
    var conv = state.conv;

    badge.className = 'state-badge';
    box.className = 'detect-box';
    pillMsg.classList.add('is-empty');
    pillChars.classList.add('is-empty');
    pillMsg.textContent = '—';
    pillChars.textContent = '—';

    if (state.loading) {
      badge.classList.add('state-loading');
      badgeText.textContent = t('stateChecking');
      titleEl.textContent = t('detectIdle');
      subEl.textContent = t('detectHint');
      return;
    }

    if (state.error === 'unsupported') {
      badge.classList.add('state-warn');
      box.classList.add('is-warn');
      badgeText.textContent = t('stateUnsupported');
      titleEl.textContent = t('detectUnsupportedTitle');
      subEl.textContent = t('detectUnsupportedSub');
      return;
    }

    if (state.error === 'connection' || state.error === 'no_response' || !conv) {
      badge.classList.add('state-warn');
      box.classList.add('is-warn');
      badgeText.textContent = t('stateError');
      titleEl.textContent = t('detectErrorTitle');
      subEl.textContent = t('detectErrorSub');
      return;
    }

    var name = conv.platformName || 'AI';

    if (!conv.ok) {
      badge.classList.add('state-warn');
      box.classList.add('is-warn');
      badgeText.textContent = t('stateNoChat');
      titleEl.textContent = t('detectNoMessagesTitle', { name: name });
      subEl.textContent = t('detectNoMessagesSub');
      return;
    }

    badge.classList.add('state-ok');
    box.classList.add('is-ok');
    badgeText.textContent = t('stateReady', { name: name });
    var counts = countRoles(conv.messages);
    titleEl.textContent = t('detectReadyTitle', { name: name, n: conv.messages.length });
    subEl.textContent = t('detectReadySub', { q: counts.q, a: counts.a });

    var cur = buildCurrent();
    if (cur) {
      pillMsg.classList.remove('is-empty');
      pillChars.classList.remove('is-empty');
      pillMsg.textContent = state.roleFilter === 'all'
        ? t('statsMessages', { n: cur.msgs.length })
        : t('statsMessagesFiltered', { n: cur.msgs.length, total: conv.messages.length });
      pillChars.textContent = t('statsChars', { n: cur.md.length.toLocaleString(state.lang === 'ko' ? 'ko-KR' : 'en-US') });
    } else {
      pillMsg.textContent = t('statsMessages', { n: 0 });
    }
  }

  function updateExportButtons() {
    var cur = buildCurrent();
    var disabled = !cur;
    ['btn-copy', 'btn-download', 'btn-print'].forEach(function (id) {
      var b = document.getElementById(id);
      if (b) b.disabled = disabled;
    });
  }

  function updateSegmented() {
    var btns = document.querySelectorAll('#role-filter .seg-btn');
    for (var i = 0; i < btns.length; i++) {
      var active = btns[i].getAttribute('data-filter') === state.roleFilter;
      btns[i].classList.toggle('is-active', active);
      btns[i].setAttribute('aria-checked', active ? 'true' : 'false');
    }
  }

  function refreshConversation() {
    state.loading = true;
    state.conv = null;
    state.error = null;
    renderStatus();
    updateExportButtons();
    return getActiveTab().then(function (tab) {
      state.tab = tab;
      if (!tab || typeof tab.id !== 'number') {
        state.error = 'unsupported';
        return null;
      }
      var url = tab.url || '';
      var platform = url ? X.detectPlatform(url) : null;
      if (url && !platform) {
        state.error = 'unsupported';
        return null;
      }
      return sendToTab(tab.id, { type: 'CHATPACK_PING' }).then(function (res) {
        if (!res) { state.error = 'no_response'; return; }
        state.conv = res;
        state.error = res.ok ? null : (res.reason || 'no_messages');
      }).catch(function () {
        state.conv = null;
        state.error = 'connection';
      });
    }).then(function () {
      state.loading = false;
      renderStatus();
      updateExportButtons();
    });
  }

  function copyText(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(text).catch(function () { return legacyCopy(text); });
    }
    return legacyCopy(text);
  }

  function legacyCopy(text) {
    return new Promise(function (resolve, reject) {
      try {
        var ta = document.createElement('textarea');
        ta.value = text;
        ta.setAttribute('readonly', '');
        ta.style.position = 'fixed';
        ta.style.top = '-1000px';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.focus();
        ta.select();
        var ok = document.execCommand('copy');
        document.body.removeChild(ta);
        if (ok) resolve(); else reject(new Error('copy failed'));
      } catch (e) { reject(e); }
    });
  }

  function handleCopyMarkdown() {
    var cur = buildCurrent();
    if (!cur) { toast(t('toastNoChat'), 'warn'); return; }
    copyText(cur.md).then(function () {
      toast(t('toastCopied'), 'ok');
    }).catch(function () {
      toast(t('toastCopyFail'), 'warn');
    });
  }

  function handleDownloadMarkdown() {
    var cur = buildCurrent();
    if (!cur) { toast(t('toastNoChat'), 'warn'); return; }
    try {
      var blob = new Blob([cur.md], { type: 'text/markdown;charset=utf-8' });
      var url = URL.createObjectURL(blob);
      var a = document.createElement('a');
      a.href = url;
      a.download = C.buildFilename(state.conv.title, state.conv.platformName, cur.exportedAt);
      a.style.display = 'none';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(function () { URL.revokeObjectURL(url); }, 15000);
      toast(t('toastDownloaded'), 'ok');
    } catch (e) {
      toast(t('toastCopyFail'), 'warn');
    }
  }

  function handleOpenPrint() {
    var cur = buildCurrent();
    if (!cur) { toast(t('toastNoChat'), 'warn'); return; }
    var article = C.buildPrintArticle(state.conv, cur.opts);
    var payload = {
      title: article.title,
      html: article.html,
      lang: state.lang,
      createdAt: Date.now()
    };
    var store = printStore();
    var data = {};
    data[PRINT_KEY] = payload;
    try {
      store.set(data, function () {
        chrome.tabs.create({ url: chrome.runtime.getURL('print.html') });
        toast(t('toastPrintOpened'), 'ok');
      });
    } catch (e) {
      toast(t('toastNoChat'), 'warn');
    }
  }

  /* ------------------------------------------------------------------ *
   *  Prompt drawer rendering & actions
   * ------------------------------------------------------------------ */

  var ICON_COPY = '<svg viewBox="0 0 24 24" width="12" height="12" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="2.1" stroke-linejoin="round" d="M9 9h10v11H9zM5 15V4h10"/></svg>';
  var ICON_INSERT = '<svg viewBox="0 0 24 24" width="12" height="12" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" d="M12 19V5m0 14-4.5-4.5M12 19l4.5-4.5"/></svg>';
  var ICON_DELETE = '<svg viewBox="0 0 24 24" width="12" height="12" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" d="M6 6l12 12M18 6 6 18"/></svg>';

  function makeMiniBtn(act, label, iconSvg, titleText, extraClass) {
    var b = document.createElement('button');
    b.type = 'button';
    b.className = 'mini-btn' + (extraClass ? ' ' + extraClass : '');
    b.setAttribute('data-act', act);
    b.setAttribute('title', titleText);
    b.setAttribute('aria-label', titleText);
    b.innerHTML = iconSvg + (label ? '<span></span>' : '');
    if (label) b.querySelector('span').textContent = label;
    return b;
  }

  function renderPrompts() {
    var list = document.getElementById('prompt-list');
    var count = document.getElementById('prompt-count');
    if (!list) return;
    list.textContent = '';
    if (count) count.textContent = String(state.prompts.length);

    if (!state.prompts.length) {
      var empty = document.createElement('li');
      empty.className = 'prompt-empty';
      empty.textContent = t('promptEmpty');
      list.appendChild(empty);
      return;
    }

    state.prompts.forEach(function (item) {
      var view = resolvePrompt(item);
      var li = document.createElement('li');
      li.className = 'prompt-item';
      li.setAttribute('data-id', item.id);

      var main = document.createElement('div');
      main.className = 'prompt-main';

      var titleRow = document.createElement('div');
      titleRow.className = 'prompt-title';
      var titleSpan = document.createElement('span');
      titleSpan.textContent = view.title || autoTitle(view.text);
      titleRow.appendChild(titleSpan);
      if (item.preset) {
        var tag = document.createElement('span');
        tag.className = 'preset-tag';
        tag.textContent = t('presetTag');
        titleRow.appendChild(tag);
      }

      var textDiv = document.createElement('div');
      textDiv.className = 'prompt-text';
      textDiv.textContent = view.text;
      textDiv.title = view.text;

      main.appendChild(titleRow);
      main.appendChild(textDiv);

      var actions = document.createElement('div');
      actions.className = 'prompt-actions';
      actions.appendChild(makeMiniBtn('copy', t('actCopy'), ICON_COPY, t('actCopy') + ' — ' + (view.title || autoTitle(view.text))));
      actions.appendChild(makeMiniBtn('insert', t('actInsert'), ICON_INSERT, t('actInsert') + ' — ' + (view.title || autoTitle(view.text))));
      actions.appendChild(makeMiniBtn('delete', '', ICON_DELETE, t('actDelete'), 'danger'));

      li.appendChild(main);
      li.appendChild(actions);
      list.appendChild(li);
    });
  }

  function findPrompt(id) {
    for (var i = 0; i < state.prompts.length; i++) if (state.prompts[i].id === id) return state.prompts[i];
    return null;
  }

  function handlePromptAction(act, id) {
    var item = findPrompt(id);
    if (!item) return;
    var view = resolvePrompt(item);

    if (act === 'copy') {
      copyText(view.text).then(function () { toast(t('toastPromptCopied'), 'ok'); })
        .catch(function () { toast(t('toastCopyFail'), 'warn'); });
      return;
    }

    if (act === 'insert') {
      var platform = state.tab && state.tab.url ? X.detectPlatform(state.tab.url) : null;
      if (!platform || !state.tab) {
        toast(t('toastInsertUnsupported'), 'warn');
        return;
      }
      sendToTab(state.tab.id, { type: 'CHATPACK_INSERT_PROMPT', text: view.text }).then(function (res) {
        if (res && res.ok) toast(t('toastPromptInserted'), 'ok');
        else toast(t('toastInsertFail'), 'warn');
      }).catch(function () {
        toast(t('toastInsertUnsupported'), 'warn');
      });
      return;
    }

    if (act === 'delete') {
      state.prompts = state.prompts.filter(function (p) { return p.id !== id; });
      persistPrompts().then(renderPrompts);
      toast(t('toastPromptDeleted'), 'ok');
    }
  }

  function restorePresets() {
    var have = {};
    state.prompts.forEach(function (p) { if (p.preset) have[p.preset] = true; });
    var missing = DEFAULT_PROMPTS.filter(function (p) { return !have[p.key]; });
    if (!missing.length) {
      toast(t('toastPresetsAllPresent'), 'ok');
      return;
    }
    missing.forEach(function (p) {
      state.prompts.push({ id: 'preset:' + p.key, preset: p.key, title: p.title[state.lang], text: p.text[state.lang], createdAt: 0 });
    });
    persistPrompts().then(function () {
      renderPrompts();
      toast(t('toastPresetsRestored'), 'ok');
    });
  }

  /* ------------------------------------------------------------------ *
   *  Form & event binding
   * ------------------------------------------------------------------ */

  var formOpen = false;

  function setFormOpen(open) {
    formOpen = open;
    var form = document.getElementById('prompt-form');
    if (!form) return;
    form.classList.toggle('is-hidden', !open);
    if (open) {
      var ta = document.getElementById('prompt-text-input');
      if (ta) setTimeout(function () { ta.focus(); }, 30);
    } else {
      form.reset();
    }
  }

  function bindEvents() {
    var langBtn = document.getElementById('lang-toggle');
    if (langBtn) langBtn.addEventListener('click', function () {
      state.lang = state.lang === 'ko' ? 'en' : 'ko';
      setLocal({ [KEYS.lang]: state.lang });
      applyLang();
      renderPrompts();
      renderStatus();
      updateExportButtons();
    });

    var themeBtn = document.getElementById('theme-toggle');
    if (themeBtn) themeBtn.addEventListener('click', function () {
      state.theme = resolvedTheme() === 'dark' ? 'light' : 'dark';
      setLocal({ [KEYS.theme]: state.theme });
      applyTheme();
    });

    var refreshBtn = document.getElementById('btn-refresh');
    if (refreshBtn) refreshBtn.addEventListener('click', function () { refreshConversation(); });

    var seg = document.getElementById('role-filter');
    if (seg) seg.addEventListener('click', function (ev) {
      var btn = ev.target && ev.target.closest ? ev.target.closest('.seg-btn') : null;
      if (!btn) return;
      state.roleFilter = btn.getAttribute('data-filter') || 'all';
      setLocal({ [KEYS.roleFilter]: state.roleFilter });
      updateSegmented();
      renderStatus();
      updateExportButtons();
    });

    var copyBtn = document.getElementById('btn-copy');
    if (copyBtn) copyBtn.addEventListener('click', handleCopyMarkdown);
    var dlBtn = document.getElementById('btn-download');
    if (dlBtn) dlBtn.addEventListener('click', handleDownloadMarkdown);
    var printBtn = document.getElementById('btn-print');
    if (printBtn) printBtn.addEventListener('click', handleOpenPrint);

    var addBtn = document.getElementById('btn-add-prompt');
    if (addBtn) addBtn.addEventListener('click', function () { setFormOpen(!formOpen); });

    var cancelBtn = document.getElementById('btn-cancel-prompt');
    if (cancelBtn) cancelBtn.addEventListener('click', function () { setFormOpen(false); });

    var form = document.getElementById('prompt-form');
    if (form) form.addEventListener('submit', function (ev) {
      ev.preventDefault();
      var textEl = document.getElementById('prompt-text-input');
      var titleEl = document.getElementById('prompt-title-input');
      var text = (textEl.value || '').trim();
      if (!text) { textEl.focus(); return; }
      var title = (titleEl.value || '').trim() || autoTitle(text);
      var item = {
        id: 'p-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 6),
        title: title,
        text: text,
        createdAt: Date.now()
      };
      state.prompts.unshift(item);
      persistPrompts().then(function () {
        renderPrompts();
        setFormOpen(false);
        toast(t('toastPromptSaved'), 'ok');
      });
    });

    var list = document.getElementById('prompt-list');
    if (list) list.addEventListener('click', function (ev) {
      var btn = ev.target && ev.target.closest ? ev.target.closest('button[data-act]') : null;
      if (!btn) return;
      var li = btn.closest('li[data-id]');
      if (!li) return;
      handlePromptAction(btn.getAttribute('data-act'), li.getAttribute('data-id'));
    });

    var restoreBtn = document.getElementById('btn-restore-presets');
    if (restoreBtn) restoreBtn.addEventListener('click', restorePresets);

    try {
      var mq = window.matchMedia('(prefers-color-scheme: dark)');
      if (mq && mq.addEventListener) mq.addEventListener('change', function () { if (state.theme === 'auto') applyTheme(); });
    } catch (e) { /* ignore */ }
  }

  /* ------------------------------------------------------------------ *
   *  Init
   * ------------------------------------------------------------------ */

  function init() {
    getLocal([KEYS.lang, KEYS.theme, KEYS.roleFilter, KEYS.prompts]).then(function (stored) {
      state.lang = (stored[KEYS.lang] === 'en' || stored[KEYS.lang] === 'ko') ? stored[KEYS.lang] : detectDefaultLang();
      state.theme = (stored[KEYS.theme] === 'dark' || stored[KEYS.theme] === 'light' || stored[KEYS.theme] === 'auto') ? stored[KEYS.theme] : 'auto';
      state.roleFilter = ['all', 'assistant', 'user'].indexOf(stored[KEYS.roleFilter]) !== -1 ? stored[KEYS.roleFilter] : 'all';
      if (Array.isArray(stored[KEYS.prompts])) {
        state.prompts = sanitizeStoredPrompts(stored[KEYS.prompts]);
      } else {
        state.prompts = seedPresetItems(state.lang);
        setLocal({ [KEYS.prompts]: state.prompts });
      }
      applyTheme();
      applyLang();
      updateSegmented();
      renderPrompts();
      bindEvents();
      return refreshConversation();
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
