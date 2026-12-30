/*!
 * UnitPrice — popup.js (v1.0.0)
 * Settings (badge on/off, currency) + manual A/B unit price calculator.
 * Everything runs locally inside the browser; no network calls.
 */
(function () {
  'use strict';

  var UP = window.UnitParser;
  if (!UP) return;

  var DEFAULTS = { enabled: true, currency: 'auto', lang: 'auto' };

  var I18N = {
    ko: {
      tagline: '단위당 진짜 최저가',
      settingsHeading: '설정',
      badgeToggleTitle: '자동 단가 배지',
      badgeToggleDesc: '상품 가격 옆에 단위당 가격을 표시합니다',
      currencyTitle: '표시 통화',
      currencyDesc: '자동은 페이지의 가격 표시를 따라갑니다',
      currencyAuto: '자동',
      compareTitle: '단가 비교 계산기',
      exampleBtn: '예시 채우기',
      bestLabel: '최저가',
      priceLabel: '가격',
      specLabel: '용량 · 수량',
      footerNote: '모든 계산은 이 브라우저 안에서만 처리됩니다.',
      resultHint: '가격과 용량·수량을 입력하세요',
      specError: '수량을 인식할 수 없어요 — 예: 500ml x 3개',
      priceError: '가격을 확인하세요',
      tie: '두 상품의 단가가 같아요',
      unitMismatch: '단위가 달라 직접 비교할 수 없어요',
      currencyMismatch: '통화가 달라 비교할 수 없어요',
      cheaper: '{side}가 {label} {diff} 더 저렴해요 · 약 {pct}% 절약',
      specPlaceholder: '500ml x 3개 · 1.5kg · 100매 4팩'
    },
    en: {
      tagline: 'True unit price, at a glance',
      settingsHeading: 'Settings',
      badgeToggleTitle: 'Auto unit-price badge',
      badgeToggleDesc: 'Show the unit price next to product prices',
      currencyTitle: 'Display currency',
      currencyDesc: 'Auto follows the price format on the page',
      currencyAuto: 'Auto',
      compareTitle: 'Unit price comparison',
      exampleBtn: 'Fill example',
      bestLabel: 'Best',
      priceLabel: 'Price',
      specLabel: 'Size · qty',
      footerNote: 'Everything is calculated inside this browser.',
      resultHint: 'Enter a price and a size or quantity',
      specError: "Couldn't read the quantity — e.g. 500ml x 3",
      priceError: 'Check the price',
      tie: 'Both have the same unit price',
      unitMismatch: "Can't compare directly — different unit types",
      currencyMismatch: "Can't compare — different currencies",
      cheaper: '{side} is cheaper by {diff} {label} · save about {pct}%',
      specPlaceholder: '500ml x 3 · 1.5kg · 100 sheets 4 packs'
    }
  };

  var settings = { enabled: DEFAULTS.enabled, currency: DEFAULTS.currency, lang: DEFAULTS.lang };
  var lang = 'ko';

  function $(sel) { return document.querySelector(sel); }
  function $all(sel) { return Array.prototype.slice.call(document.querySelectorAll(sel)); }

  function hasStorage() {
    return typeof chrome !== 'undefined' && !!chrome.storage && !!chrome.storage.sync;
  }

  function saveSettings(patch) {
    Object.assign(settings, patch);
    if (hasStorage()) {
      try { chrome.storage.sync.set(patch); } catch (e) { /* ignore */ }
    }
  }

  function resolveLang() {
    if (settings.lang === 'ko' || settings.lang === 'en') return settings.lang;
    var nav = (navigator.language || 'ko').toLowerCase();
    return nav.indexOf('ko') === 0 ? 'ko' : 'en';
  }

  function applyI18n() {
    document.documentElement.lang = lang;
    document.title = 'UnitPrice';
    $all('[data-i18n]').forEach(function (el) {
      var key = el.dataset.i18n;
      if (key && I18N[lang][key] !== undefined) el.textContent = I18N[lang][key];
    });
    $all('.lang-btn').forEach(function (btn) {
      var active = btn.dataset.lang === lang;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-pressed', String(active));
    });
  }

  function updatePlaceholders() {
    var cur = settings.currency;
    var pricePh;
    if (cur === 'USD') pricePh = '12.99';
    else if (cur === 'KRW') pricePh = '12,900';
    else pricePh = lang === 'ko' ? '12,900 · $12.99' : '12.99 · ₩12,900';
    $('#priceA').placeholder = pricePh;
    $('#priceB').placeholder = pricePh;
    $('#specA').placeholder = I18N[lang].specPlaceholder;
    $('#specB').placeholder = I18N[lang].specPlaceholder;
  }

  function syncControls() {
    $('#badgeToggle').checked = !!settings.enabled;
    $('#currencySelect').value = settings.currency || 'auto';
  }

  function metricLabel(type) {
    if (lang === 'en') return type === 'per1' ? 'each' : UP.METRIC_DEFS[type].en;
    return UP.METRIC_DEFS[type].ko;
  }

  // -------------------------------------------------------------------------
  // Calculator
  // -------------------------------------------------------------------------
  function evaluateCard(side, defaultCurrency) {
    var priceRaw = $('#price' + side).value.trim();
    var specRaw = $('#spec' + side).value.trim();
    if (!priceRaw || !specRaw) return { kind: 'hint', key: 'resultHint' };

    var result = UP.parseProduct(specRaw, priceRaw, {
      currency: settings.currency || 'auto',
      defaultCurrency: defaultCurrency || 'KRW'
    });
    if (!result.parsed) return { kind: 'error', key: 'specError' };
    if (!result.priceValid) return { kind: 'error', key: 'priceError' };
    if (!result.primary) return { kind: 'error', key: 'specError' };
    return { kind: 'ok', result: result };
  }

  function renderCardResult(side, state) {
    var el = $('#result' + side);
    el.textContent = '';
    el.classList.remove('is-ok', 'is-error');

    if (state.kind === 'ok') {
      el.classList.add('is-ok');
      var main = document.createElement('span');
      main.className = 'result-main';
      main.textContent = UP.formatMetric(state.result.primary, state.result.currency, lang);
      el.appendChild(main);
      if (state.result.metrics[1]) {
        var sub = document.createElement('span');
        sub.className = 'result-sub';
        sub.textContent = ' · ' + UP.formatMetric(state.result.metrics[1], state.result.currency, lang);
        el.appendChild(sub);
      }
    } else if (state.kind === 'error') {
      el.classList.add('is-error');
      el.textContent = I18N[lang][state.key];
    } else {
      el.textContent = I18N[lang][state.key];
    }
  }

  function renderAll() {
    $('#cardA').classList.remove('is-best');
    $('#cardB').classList.remove('is-best');
    $('#bestA').hidden = true;
    $('#bestB').hidden = true;

    var verdict = $('#verdict');
    verdict.hidden = true;
    verdict.className = 'verdict';
    verdict.textContent = '';

    var a = evaluateCard('A', 'KRW');
    var defaultB = 'KRW';
    if (settings.currency === 'auto' && a.kind === 'ok' && a.result.priceCurrency) {
      defaultB = a.result.priceCurrency;
    }
    var b = evaluateCard('B', defaultB);

    renderCardResult('A', a);
    renderCardResult('B', b);

    if (a.kind !== 'ok' || b.kind !== 'ok') return;

    var cmp = UP.compareResults(a.result, b.result);
    verdict.hidden = false;

    if (!cmp.comparable) {
      verdict.classList.add('verdict--warn');
      if (cmp.reason === 'unit-mismatch') {
        verdict.textContent = I18N[lang].unitMismatch +
          ' (A: ' + UP.formatMetric(a.result.primary, a.result.currency, lang) +
          ' · B: ' + UP.formatMetric(b.result.primary, b.result.currency, lang) + ')';
      } else if (cmp.reason === 'currency-mismatch') {
        verdict.textContent = I18N[lang].currencyMismatch;
      } else {
        verdict.textContent = I18N[lang].resultHint;
      }
      return;
    }

    if (cmp.cheaper === 'tie') {
      verdict.classList.add('verdict--tie');
      verdict.textContent = I18N[lang].tie;
      return;
    }

    verdict.classList.add('verdict--win');
    var side = cmp.cheaper;
    if (side === 'A') {
      $('#cardA').classList.add('is-best');
      $('#bestA').hidden = false;
    } else {
      $('#cardB').classList.add('is-best');
      $('#bestB').hidden = false;
    }

    var cur = a.result.currency;
    var diffText = UP.formatMoney(cmp.diff, cur, lang);
    var pct;
    if (cmp.percent > 0 && cmp.percent < 0.1) pct = '<0.1';
    else if (cmp.percent >= 10) pct = String(Math.round(cmp.percent));
    else pct = String(Math.round(cmp.percent * 10) / 10);

    verdict.textContent = I18N[lang].cheaper
      .replace('{side}', side)
      .replace('{label}', metricLabel(cmp.type))
      .replace('{diff}', diffText)
      .replace('{pct}', pct);
  }

  function fillExample() {
    var useUSD = settings.currency === 'USD' || (settings.currency === 'auto' && lang === 'en');
    if (useUSD) {
      $('#priceA').value = '$5.99';
      $('#specA').value = '12 fl oz pack of 6';
      $('#priceB').value = '$3.99';
      $('#specB').value = '1 L';
    } else {
      $('#priceA').value = '3,000';
      $('#specA').value = '500ml x 3개';
      $('#priceB').value = '4,500';
      $('#specB').value = '1.5L';
    }
    renderAll();
  }

  // -------------------------------------------------------------------------
  // Events & init
  // -------------------------------------------------------------------------
  function bindEvents() {
    $('#badgeToggle').addEventListener('change', function (e) {
      saveSettings({ enabled: !!e.target.checked });
    });

    $('#currencySelect').addEventListener('change', function (e) {
      saveSettings({ currency: e.target.value });
      updatePlaceholders();
      renderAll();
    });

    $all('.lang-btn').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var next = btn.dataset.lang === 'en' ? 'en' : 'ko';
        saveSettings({ lang: next });
        lang = next;
        applyI18n();
        updatePlaceholders();
        renderAll();
      });
    });

    $('#fillExample').addEventListener('click', fillExample);

    ['priceA', 'specA', 'priceB', 'specB'].forEach(function (id) {
      $('#' + id).addEventListener('input', renderAll);
    });

    if (hasStorage() && chrome.storage.onChanged) {
      chrome.storage.onChanged.addListener(function (changes, area) {
        if (area !== 'sync') return;
        var changed = false;
        for (var k in DEFAULTS) {
          if (Object.prototype.hasOwnProperty.call(changes, k)) {
            settings[k] = changes[k].newValue;
            changed = true;
          }
        }
        if (!changed) return;
        lang = resolveLang();
        applyI18n();
        updatePlaceholders();
        syncControls();
        renderAll();
      });
    }
  }

  function init() {
    bindEvents();
    function ready() {
      lang = resolveLang();
      applyI18n();
      updatePlaceholders();
      syncControls();
      renderAll();
    }
    if (hasStorage()) {
      chrome.storage.sync.get(DEFAULTS, function (stored) {
        if (stored) {
          for (var k in DEFAULTS) {
            if (stored[k] !== undefined) settings[k] = stored[k];
          }
        }
        if (chrome.runtime && chrome.runtime.lastError) { /* ignore */ }
        ready();
      });
    } else {
      ready();
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
