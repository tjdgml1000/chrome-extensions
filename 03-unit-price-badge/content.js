/*!
 * UnitPrice — content.js (v1.0.0)
 * Injects a compact unit-price badge next to product prices on supported
 * shopping sites. No external requests, no data leaves the page.
 */
(function () {
  'use strict';

  var UP = globalThis.UnitParser;
  if (!UP) return;

  var DEFAULTS = { enabled: true, currency: 'auto', lang: 'auto' };
  var settings = { enabled: DEFAULTS.enabled, currency: DEFAULTS.currency, lang: DEFAULTS.lang };

  var NOISE_SELECTOR = [
    'footer', 'nav', 'aside',
    '[class*="recommend" i]', '[id*="recommend" i]',
    '[class*="related" i]', '[id*="related" i]',
    '[class*="carousel" i]', '[class*="banner" i]',
    '[class*="similar" i]', '[id*="similar" i]',
    '[class*="Footer"]', '[id*="footer"]',
    '#sp_detail', '#similarities_feature_div'
  ].join(', ');

  var PRICE_NOISE_RE = /(적립|배송|쿠폰|할인|무이자|개월|월\s*\d|개당|100ml당|100g당|10매당|원\s*\/|installment|\/\s*mo\b|per month|coupon|shipping|delivery|points?\b|save\b|savings|%\s*off|정가|원가|list price|typical price)/i;

  var SITE_ADAPTERS = [
    {
      id: 'coupang',
      hosts: ['coupang.com'],
      defaultCurrency: 'KRW',
      titleSelectors: [
        '.prod-buy-header__title',
        'h2.prod-buy-header__title',
        '.prod-title',
        '[class*="ProductTitle"]'
      ],
      priceSelectors: [
        '.prod-sale-price .total-price',
        '.prod-sale-price',
        '.total-price strong',
        '.total-price',
        '.price-value',
        '.prod-price .total-price',
        '[class*="Price_price"]'
      ]
    },
    {
      id: 'naver',
      hosts: ['smartstore.naver.com'],
      defaultCurrency: 'KRW',
      titleSelectors: [
        'h3[class*="ProductTitle"]',
        '[class*="ProductTitle_title"]',
        'h2[class*="ProductTitle"]',
        '[class*="product-title"]',
        'h3[class*="title"]'
      ],
      priceSelectors: [
        '[class*="ProductPrice_price"]',
        '[class*="ProductPrice"] [class*="price"]',
        '[class*="price_num"]',
        'strong[class*="price"]',
        '.sale_price'
      ]
    },
    {
      id: 'amazon',
      hosts: ['amazon.com'],
      defaultCurrency: 'USD',
      titleSelectors: [
        '#productTitle',
        '#title span',
        '#title',
        'h1#title'
      ],
      priceSelectors: [
        '#corePriceDisplay_desktop_feature_div .a-price .a-offscreen',
        '#corePrice_feature_div .a-price .a-offscreen',
        '#corePriceDisplay_desktop_feature_div .a-offscreen',
        '#corePrice_feature_div .a-offscreen',
        '#priceblock_ourprice',
        '#priceblock_dealprice',
        '#price_inside_buybox',
        '.a-price .a-offscreen',
        '.a-price'
      ]
    },
    {
      id: 'aliexpress',
      hosts: ['aliexpress.com'],
      defaultCurrency: 'USD',
      titleSelectors: [
        'h1[data-pl="product-title"]',
        '[class*="title--wrap"] h1',
        '[class*="ProductTitle"] h1',
        'h1'
      ],
      priceSelectors: [
        '[class*="product-price-value"]',
        '[class*="price--current"] [class*="price--value"]',
        '[class*="Price--currentPriceText"]',
        '[class*="price--current"]',
        '[class*="ProductPrice"]'
      ]
    }
  ];

  var site = detectSite();
  if (!site) return;

  var scheduled = false;
  var lastUrl = location.href;
  var observer = null;
  var pollTimer = null;

  function detectSite() {
    var host = (location.hostname || '').toLowerCase();
    for (var i = 0; i < SITE_ADAPTERS.length; i++) {
      var adapter = SITE_ADAPTERS[i];
      for (var j = 0; j < adapter.hosts.length; j++) {
        var h = adapter.hosts[j];
        if (host === h || host.slice(-(h.length + 1)) === '.' + h) return adapter;
      }
    }
    return null;
  }

  // -------------------------------------------------------------------------
  // DOM helpers
  // -------------------------------------------------------------------------
  function cleanText(str) {
    return String(str == null ? '' : str).replace(/\s+/g, ' ').trim();
  }

  function isRendered(el) {
    if (!el || !el.isConnected) return false;
    var style = window.getComputedStyle(el);
    if (!style || style.display === 'none' || style.visibility === 'hidden' || parseFloat(style.opacity) === 0) return false;
    var rects = el.getClientRects();
    if (rects && rects.length === 0) return false;
    return true;
  }

  function resolveAnchor(el) {
    if (el.matches && el.matches('.a-offscreen')) {
      return el.closest('.a-price') || el.parentElement || el;
    }
    return el;
  }

  function isCleanPriceText(text) {
    if (!text || text.length > 24) return false;
    if (!/\d/.test(text)) return false;
    if (PRICE_NOISE_RE.test(text)) return false;
    var nums = text.match(/\d[\d,.]*/g) || [];
    if (nums.length !== 1) return false;
    var p = UP.parsePrice(text);
    return isFinite(p.amount) && p.amount > 0;
  }

  function getPriceText(el) {
    var text = '';
    if (el.matches && el.matches('.a-offscreen')) {
      text = el.textContent || '';
    } else if (el.querySelector) {
      var off = el.querySelector('.a-offscreen');
      if (off && off.textContent) text = off.textContent;
    }
    if (!text) text = el.textContent || '';
    text = cleanText(text);
    if (isCleanPriceText(text)) return text;

    // Container with lots of text: search short descendants for a clean price.
    if (el.querySelectorAll) {
      var kids = el.querySelectorAll('span, strong, em, b, div');
      var limit = Math.min(kids.length, 24);
      for (var i = 0; i < limit; i++) {
        var t = cleanText(kids[i].textContent);
        if (isCleanPriceText(t)) return t;
      }
    }
    return '';
  }

  function parseCandidate(el) {
    if (!el || el.nodeType !== 1) return null;
    if (el.closest && el.closest('.up-badge')) return null;
    if (el.closest && el.closest(NOISE_SELECTOR)) return null;
    if (el.closest && el.closest('del, s, [class*="strike" i], [class*="through" i]')) return null;
    var anchor = resolveAnchor(el);
    if (!anchor || !isRendered(anchor)) return null;
    var text = getPriceText(el);
    if (!text) return null;
    var parsed = UP.parsePrice(text);
    if (!(parsed.amount > 0)) return null;
    return { el: el, anchor: anchor, amount: parsed.amount, currency: parsed.currency, text: text };
  }

  function pickBestPrice(candidates, titleRect) {
    if (!candidates.length) return null;
    var list = candidates.slice();
    if (titleRect && (titleRect.width || titleRect.height)) {
      var near = list.filter(function (c) {
        var r = c.anchor.getBoundingClientRect();
        if (!r || (!r.width && !r.height)) return true;
        return Math.abs(r.top - titleRect.bottom) <= 900;
      });
      if (near.length) list = near;
    }
    list.sort(function (a, b) { return a.amount - b.amount; });
    return list[0];
  }

  function findTitle() {
    for (var i = 0; i < site.titleSelectors.length; i++) {
      var nodes;
      try { nodes = document.querySelectorAll(site.titleSelectors[i]); } catch (e) { continue; }
      for (var j = 0; j < nodes.length; j++) {
        var t = cleanText(nodes[j].textContent);
        if (t && t.length >= 2) return { text: t, el: nodes[j] };
      }
    }
    var og = document.querySelector('meta[property="og:title"]');
    if (og && og.content) {
      var ogText = cleanText(og.content);
      if (ogText.length >= 2) return { text: ogText, el: null };
    }
    var h1 = document.querySelector('h1');
    if (h1) {
      var h1Text = cleanText(h1.textContent);
      if (h1Text.length >= 2) return { text: h1Text, el: h1 };
    }
    var docTitle = cleanText(document.title);
    if (docTitle) return { text: docTitle, el: null };
    return null;
  }

  function findPrice(titleRect) {
    var seen = new Set();

    for (var i = 0; i < site.priceSelectors.length; i++) {
      var nodes;
      try { nodes = document.querySelectorAll(site.priceSelectors[i]); } catch (e) { continue; }
      var cands = [];
      for (var j = 0; j < nodes.length; j++) {
        var node = nodes[j];
        if (seen.has(node)) continue;
        seen.add(node);
        var c = parseCandidate(node);
        if (c) cands.push(c);
      }
      if (cands.length) {
        var best = pickBestPrice(cands, titleRect);
        if (best) return best;
      }
    }

    // Generic fallback for layout changes.
    var generic;
    try {
      generic = document.querySelectorAll('[class*="price" i], [id*="price" i], [data-testid*="price" i], [itemprop="price"]');
    } catch (e) {
      generic = [];
    }
    var gcands = [];
    var limit = Math.min(generic.length, 220);
    for (var k = 0; k < limit; k++) {
      var g = generic[k];
      if (seen.has(g)) continue;
      seen.add(g);
      var gc = parseCandidate(g);
      if (gc) gcands.push(gc);
    }
    if (gcands.length) return pickBestPrice(gcands, titleRect);

    return null;
  }

  function findProduct() {
    var titleInfo = findTitle();
    if (!titleInfo) return null;
    var titleRect = null;
    if (titleInfo.el && titleInfo.el.getBoundingClientRect) {
      titleRect = titleInfo.el.getBoundingClientRect();
    }
    var price = findPrice(titleRect);
    if (!price) return null;
    return {
      title: titleInfo.text,
      titleEl: titleInfo.el,
      amount: price.amount,
      currency: price.currency,
      anchor: price.anchor,
      priceEl: price.el,
      priceText: price.text
    };
  }

  // -------------------------------------------------------------------------
  // Badge rendering
  // -------------------------------------------------------------------------
  function effectiveLang() {
    if (settings.lang === 'ko' || settings.lang === 'en') return settings.lang;
    var docLang = (document.documentElement.getAttribute('lang') || '').toLowerCase();
    if (docLang.indexOf('ko') === 0) return 'ko';
    if (docLang.indexOf('en') === 0) return 'en';
    return site.id === 'coupang' || site.id === 'naver' ? 'ko' : 'en';
  }

  function buildTooltip(result, lang) {
    var parts = ['UnitPrice'];
    var primary = UP.formatMetric(result.primary, result.currency, lang);
    if (primary) parts.push(primary);
    if (result.metrics[1]) parts.push(UP.formatMetric(result.metrics[1], result.currency, lang));
    var qty = UP.describeQuantity(result, lang);
    if (qty) parts.push(qty);
    if (lang === 'en') parts.push('Price ' + UP.formatMoney(result.price, result.currency, 'en'));
    else parts.push('가격 ' + UP.formatMoney(result.price, result.currency, 'ko'));
    return parts.join(' · ');
  }

  function placeBadge(anchor, result, lang) {
    var primaryText = UP.formatMetric(result.primary, result.currency, lang);
    var tooltip = buildTooltip(result, lang);

    var badge = anchor.nextElementSibling;
    if (!badge || !badge.classList || !badge.classList.contains('up-badge')) {
      badge = document.createElement('span');
      badge.className = 'up-badge';
      badge.setAttribute('role', 'note');
      badge.dataset.upBadge = '1';
      var dot = document.createElement('span');
      dot.className = 'up-badge__dot';
      dot.setAttribute('aria-hidden', 'true');
      var textEl = document.createElement('span');
      textEl.className = 'up-badge__text';
      badge.appendChild(dot);
      badge.appendChild(textEl);
      anchor.insertAdjacentElement('afterend', badge);
    }

    var label = badge.querySelector('.up-badge__text');
    if (label && label.textContent !== primaryText) label.textContent = primaryText;
    if (badge.title !== tooltip) badge.title = tooltip;
    if (badge.dataset.unitType !== result.primary.type) badge.dataset.unitType = result.primary.type;
  }

  function removeBadgeAfter(anchor) {
    var next = anchor.nextElementSibling;
    if (next && next.classList && next.classList.contains('up-badge')) next.remove();
  }

  function clearBadges() {
    var badges = document.querySelectorAll('.up-badge');
    for (var i = 0; i < badges.length; i++) badges[i].remove();
  }

  // -------------------------------------------------------------------------
  // Main run loop
  // -------------------------------------------------------------------------
  function run() {
    if (!settings.enabled) {
      clearBadges();
      return;
    }
    var found = findProduct();
    if (!found) return;

    var lang = effectiveLang();
    var detectedOrSite = found.currency || site.defaultCurrency;
    var currency = settings.currency === 'auto' ? detectedOrSite : settings.currency;

    var result = UP.parseProduct(found.title, found.amount, {
      currency: currency,
      defaultCurrency: detectedOrSite
    });

    if (!result.parsed || !result.priceValid || !result.primary) {
      removeBadgeAfter(found.anchor);
      return;
    }
    placeBadge(found.anchor, result, lang);
  }

  function scheduleRun() {
    if (scheduled) return;
    scheduled = true;
    setTimeout(function () {
      scheduled = false;
      if (document.hidden) return;
      try { run(); } catch (e) { /* never break the host page */ }
    }, 350);
  }

  function startObserver() {
    if (observer) return;
    observer = new MutationObserver(function (mutations) {
      var relevant = false;
      for (var i = 0; i < mutations.length; i++) {
        var m = mutations[i];
        if (m.target && m.target.nodeType === 1 && m.target.closest && m.target.closest('.up-badge')) continue;
        if (m.type === 'childList') {
          var nodes = Array.prototype.slice.call(m.addedNodes).concat(Array.prototype.slice.call(m.removedNodes));
          if (nodes.length && nodes.every(function (n) {
            return n.nodeType === 1 && n.classList && n.classList.contains('up-badge');
          })) continue;
        }
        relevant = true;
        break;
      }
      if (relevant) scheduleRun();
    });
    observer.observe(document.documentElement || document.body, {
      childList: true,
      subtree: true,
      characterData: true
    });
  }

  function applyStorage(changes, areaName) {
    if (areaName !== 'sync') return;
    var changed = false;
    for (var key in DEFAULTS) {
      if (Object.prototype.hasOwnProperty.call(changes, key)) {
        settings[key] = changes[key].newValue;
        changed = true;
      }
    }
    if (!changed) return;
    if (!settings.enabled) {
      clearBadges();
      return;
    }
    scheduleRun();
  }

  function init() {
    startObserver();
    window.addEventListener('popstate', scheduleRun);
    window.addEventListener('pageshow', scheduleRun);
    document.addEventListener('visibilitychange', function () {
      if (!document.hidden) scheduleRun();
    });
    pollTimer = setInterval(function () {
      if (location.href !== lastUrl) {
        lastUrl = location.href;
        scheduleRun();
      }
    }, 1500);
  }

  if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.sync) {
    chrome.storage.sync.get(DEFAULTS, function (stored) {
      if (stored) {
        for (var key in DEFAULTS) {
          if (stored[key] !== undefined) settings[key] = stored[key];
        }
      }
      if (chrome.runtime && chrome.runtime.lastError) { /* ignore */ }
      init();
      run();
    });
    if (chrome.storage.onChanged) chrome.storage.onChanged.addListener(applyStorage);
  } else {
    init();
    run();
  }
})();
