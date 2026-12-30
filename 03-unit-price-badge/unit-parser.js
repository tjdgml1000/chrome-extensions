/*!
 * UnitPrice — unit-parser.js (v1.0.0)
 * Dependency-free parser that turns a shopping product title into normalized
 * quantity totals and unit prices (per 100 ml / per 100 g / per 10 sheets / each).
 *
 * Usable both as a Chrome MV3 content script global (globalThis.UnitParser)
 * and as a CommonJS module for Node.js unit tests.
 */
(function (root, factory) {
  'use strict';
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.UnitParser = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  var VERSION = '1.0.0';

  // ---------------------------------------------------------------------------
  // Units & conversion factors (to ml / g / sheets / pieces)
  // ---------------------------------------------------------------------------
  var UNIT_GROUPS = {
    volume: {
      ml: 1,
      cl: 10,
      l: 1000,
      'fl oz': 29.5735295625
    },
    weight: {
      mg: 0.001,
      g: 1,
      kg: 1000,
      oz: 28.349523125,
      lb: 453.59237,
      lbs: 453.59237,
      pound: 453.59237,
      pounds: 453.59237
    },
    sheet: {
      '\ub9e4': 1, // 매
      '\uc7a5': 1, // 장
      '\uc2dc\ud2b8': 1, // 시트
      sheet: 1,
      sheets: 1
    },
    count: {
      '\uac1c': 1, // 개
      '\uac1c\uc785': 1, // 개입
      '\uc785': 1, // 입
      '\ud329': 1, // 팩
      '\ud3ec': 1, // 포
      '\ubcd1': 1, // 병
      '\uce94': 1, // 캔
      '\ubd09': 1, // 봉
      '\ub864': 1, // 롤
      '\ubc15\uc2a4': 1, // 박스
      '\uc138\ud2b8': 1, // 세트
      '\ucf24\ub808': 1, // 켤레
      '\uc30d': 1, // 쌍
      '\uc815': 1, // 정
      '\ucea1\uc290': 1, // 캡슐
      '\uc54c': 1, // 알
      '\ud2f0\ubc31': 1, // 티백
      '\ubd09\uc9c0': 1, // 봉지
      '\ud30c\uc6b0\uce58': 1, // 파우치
      tablet: 1,
      tablets: 1,
      capsule: 1,
      capsules: 1,
      tab: 1,
      tabs: 1,
      ea: 1,
      pc: 1,
      pcs: 1,
      piece: 1,
      pieces: 1,
      ct: 1,
      count: 1,
      counts: 1,
      pack: 1,
      packs: 1,
      pk: 1,
      pair: 1,
      pairs: 1,
      bottle: 1,
      bottles: 1,
      can: 1,
      cans: 1,
      bag: 1,
      bags: 1,
      box: 1,
      boxes: 1,
      roll: 1,
      rolls: 1,
      set: 1,
      sets: 1
    }
  };

  var UNIT_LOOKUP = new Map();
  Object.keys(UNIT_GROUPS).forEach(function (group) {
    var units = UNIT_GROUPS[group];
    Object.keys(units).forEach(function (unit) {
      UNIT_LOOKUP.set(unit, { group: group, factor: units[unit] });
    });
  });

  function escapeRegExp(str) {
    return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }

  var UNIT_PATTERN = Array.from(UNIT_LOOKUP.keys())
    .sort(function (a, b) { return b.length - a.length; })
    .map(escapeRegExp)
    .join('|');

  var NUM = '\\d+(?:,\\d{3})*(?:\\.\\d+)?';
  // Physical dimension units that must NOT be treated as package multipliers
  // (e.g. "100 x 200 cm" is a size, not 100 packs).
  var DIM_UNIT = '(?:cm|mm|m|inch|inches|in|ft|feet|\uc778\uce58|\uc13c\uce58|\ud638|\ud3c9)(?![a-z])';

  var TOKEN_RE = new RegExp(
    [
      // bundle: 1+1, 2+1, 1+1+1  -> total pieces = sum
      '(?<![\\d.,])(?<bundle>\\d+(?:\\s*\\+\\s*\\d+)+)(?![\\d.,])',
      // "pack of 3"
      'pack\\s+of\\s+(?<packof>\\d+)',
      // prefix multiplier: "2x 500ml", "2 x 500 ml"
      '(?<![\\d.,])(?<prefixx>\\d+)\\s*[x\u00d7](?=\\s|$|[)\\]])(?![\\s\\d.,]*' + DIM_UNIT + ')',
      // suffix multiplier: "x 3", "x3", "\u00d72", "*3"
      '(?<![a-z0-9])[x\u00d7*]\\s*(?<suffixx>\\d+(?:\\.\\d+)?)(?!\\d)(?!\\s*' + DIM_UNIT + ')',
      // number + unit: "500ml", "1.5kg", "100\ub9e4", "32 ct"
      '(?<qty>' + NUM + ')\\s*(?<unit>' + UNIT_PATTERN + ')(?![a-z])'
    ].join('|'),
    'g'
  );

  // ---------------------------------------------------------------------------
  // Normalization
  // ---------------------------------------------------------------------------
  function normalizeText(input) {
    if (input == null) return '';
    var s = String(input).normalize('NFKC').toLowerCase();
    s = s.replace(/[\u2010-\u2015\u2212]/g, '-');

    // Korean words -> symbols
    s = s
      .replace(/\ubc00\ub9ac\ub9ac\ud130/g, 'ml') // 밀리리터
      .replace(/\uc13c\ud2f0\ub9ac\ud130/g, 'cl') // 센티리터
      .replace(/\ub9ac\ud130/g, 'l') // 리터
      .replace(/\ud0ac\ub85c\uadf8\ub7a8/g, 'kg') // 킬로그램
      .replace(/\ud0ac\ub85c/g, 'kg') // 킬로
      .replace(/\ubc00\ub9ac\uadf8\ub7a8/g, 'mg') // 밀리그램
      .replace(/\uadf8\ub7a8/g, 'g') // 그램
      .replace(/\ud30c\uc6b4\ub4dc/g, 'lb') // 파운드
      .replace(/\ud50c\s*\uc624\uc2a4|\ud50c\s*\uc628\uc2a4/g, 'fl oz') // 플 오즈 / 플 온스
      .replace(/\uc628\uc2a4/g, 'oz'); // 온스

    // fl. oz. / fl.oz / floz -> "fl oz"
    s = s.replace(/fl\.?\s*oz\.?/g, ' fl oz ');

    // "개들이" -> "개입", "개 입" -> "개입"
    s = s.replace(/\uac1c\ub4e4\uc774/g, '\uac1c\uc785');
    s = s.replace(/\uac1c\s+\uc785/g, '\uac1c\uc785');

    // Split glued multipliers: "500mlx3" -> "500ml x3", "3개×2" -> "3개 ×2"
    s = s.replace(
      new RegExp('(' + UNIT_PATTERN + ')(?=[x\u00d7*]\\s*\\d)', 'g'),
      '$1 '
    );

    // Collapse whitespace introduced by unit rewrites and trim ends
    s = s.replace(/[ \t\f\v]+/g, ' ').trim();

    return s;
  }

  // ---------------------------------------------------------------------------
  // Tokenizer
  // ---------------------------------------------------------------------------
  function tokenize(normalized) {
    var tokens = [];
    TOKEN_RE.lastIndex = 0;
    var m;
    while ((m = TOKEN_RE.exec(normalized)) !== null) {
      if (m[0].length === 0) {
        TOKEN_RE.lastIndex += 1;
        continue;
      }
      var g = m.groups || {};
      var start = m.index;
      var end = start + m[0].length;
      var raw = m[0].trim();

      if (g.bundle) {
        var sum = g.bundle.split('+').reduce(function (acc, part) {
          var n = parseInt(part.replace(/[^\d]/g, ''), 10);
          return acc + (isFinite(n) ? n : 0);
        }, 0);
        if (sum > 0) {
          tokens.push({ kind: 'bundle', group: 'count', amount: sum, unit: '+', raw: raw, start: start, end: end });
        }
      } else if (g.packof) {
        var packN = parseInt(g.packof, 10);
        if (packN > 0) {
          tokens.push({ kind: 'count', group: 'count', amount: packN, unit: 'pack of', raw: raw, start: start, end: end });
        }
      } else if (g.prefixx) {
        var px = parseFloat(g.prefixx);
        if (px > 0) {
          tokens.push({ kind: 'mult', group: 'mult', amount: px, unit: 'x', raw: raw, start: start, end: end });
        }
      } else if (g.suffixx) {
        var sx = parseFloat(g.suffixx);
        if (sx > 0) {
          tokens.push({ kind: 'mult', group: 'mult', amount: sx, unit: 'x', raw: raw, start: start, end: end });
        }
      } else if (g.qty) {
        var amount = parseFloat(g.qty.replace(/,/g, ''));
        var unit = g.unit.trim();
        // Guard: "12개월" (12 months) is a period, not 12 pieces.
        if (unit === '\uac1c' && normalized.charAt(end) === '\uc6d4') continue;
        var info = UNIT_LOOKUP.get(unit);
        if (!info || !(amount > 0)) continue;
        tokens.push({
          kind: info.group,
          group: info.group,
          amount: amount * info.factor,
          unit: unit,
          raw: raw,
          start: start,
          end: end
        });
      }
    }
    return tokens;
  }

  function publicTokens(tokens) {
    return tokens.map(function (t) {
      return { kind: t.kind, amount: t.amount, unit: t.unit, raw: t.raw };
    });
  }

  // ---------------------------------------------------------------------------
  // Quantity parsing
  // ---------------------------------------------------------------------------
  function parseQuantity(input) {
    var original = input == null ? '' : String(input);
    var normalized = normalizeText(original);
    var tokens = tokenize(normalized);

    function empty(reason) {
      return {
        parsed: false,
        reason: reason,
        input: original,
        normalizedText: normalized,
        base: null,
        multiplier: 1,
        totals: { volumeMl: null, weightG: null, sheets: null, count: null },
        hasExplicitCount: false,
        tokens: publicTokens(tokens)
      };
    }

    if (!tokens.length) return empty('no-quantity');

    var volumes = tokens.filter(function (t) { return t.kind === 'volume'; });
    var weights = tokens.filter(function (t) { return t.kind === 'weight'; });
    var sheets = tokens.filter(function (t) { return t.kind === 'sheet'; });
    var countTokens = tokens.filter(function (t) {
      return t.kind === 'count' || t.kind === 'bundle' || t.kind === 'mult';
    });

    var multiplier = countTokens.reduce(function (acc, t) { return acc * t.amount; }, 1);
    if (!(multiplier > 0) || !isFinite(multiplier)) return empty('invalid-multiplier');

    var baseVolume = volumes[0] || null;
    var baseWeight = weights[0] || null;
    var baseSheet = sheets[0] || null;
    var hasBase = !!(baseVolume || baseWeight || baseSheet);

    if (!hasBase && !countTokens.length) return empty('no-quantity');

    var volumeMl = baseVolume ? baseVolume.amount * multiplier : null;
    var weightG = baseWeight ? baseWeight.amount * multiplier : null;
    var sheetsTotal = baseSheet ? baseSheet.amount * multiplier : null;
    var count = hasBase ? (countTokens.length ? multiplier : null) : multiplier;

    if ((volumeMl || 0) <= 0 && (weightG || 0) <= 0 && (sheetsTotal || 0) <= 0 && (count || 0) <= 0) {
      return empty('zero-quantity');
    }

    var baseKind = null;
    var baseAmount = null;
    var baseUnit = null;
    if (baseVolume) {
      baseKind = 'volume'; baseAmount = baseVolume.amount; baseUnit = 'ml';
    } else if (baseWeight) {
      baseKind = 'weight'; baseAmount = baseWeight.amount; baseUnit = 'g';
    } else if (baseSheet) {
      baseKind = 'sheet'; baseAmount = baseSheet.amount; baseUnit = 'sheet';
    } else {
      baseKind = 'count'; baseAmount = count; baseUnit = 'ea';
    }

    return {
      parsed: true,
      reason: null,
      input: original,
      normalizedText: normalized,
      base: { kind: baseKind, amount: baseAmount, unit: baseUnit },
      multiplier: multiplier,
      totals: { volumeMl: volumeMl, weightG: weightG, sheets: sheetsTotal, count: count },
      hasExplicitCount: hasBase ? countTokens.length > 0 : true,
      tokens: publicTokens(tokens)
    };
  }

  // ---------------------------------------------------------------------------
  // Price parsing & currency
  // ---------------------------------------------------------------------------
  function detectCurrency(text) {
    if (text == null) return null;
    var s = String(text);
    var krwIdx = s.search(/[\u20a9\uffe6]|\uc6d0|krw/i);
    var usdIdx = s.search(/\$|usd/i);
    if (krwIdx >= 0 && (usdIdx < 0 || krwIdx < usdIdx)) return 'KRW';
    if (usdIdx >= 0) return 'USD';
    return null;
  }

  function parsePrice(input) {
    if (typeof input === 'number') {
      return { amount: isFinite(input) ? input : NaN, currency: null, raw: String(input) };
    }
    if (input == null) return { amount: NaN, currency: null, raw: '' };
    var raw = String(input).trim();
    var currency = detectCurrency(raw);
    var cleaned = raw.replace(/[^\d.,]/g, '').replace(/,/g, '');
    var parts = cleaned.split('.');
    if (parts.length > 2) cleaned = parts[0] + '.' + parts.slice(1).join('');
    var amount = cleaned ? parseFloat(cleaned) : NaN;
    return { amount: isFinite(amount) ? amount : NaN, currency: currency, raw: raw };
  }

  function resolveCurrency(detected, opts) {
    var o = opts || {};
    var optCur = typeof o.currency === 'string' ? o.currency.toUpperCase() : '';
    if (optCur === 'KRW' || optCur === 'USD') return optCur;
    if (detected === 'KRW' || detected === 'USD') return detected;
    var def = typeof o.defaultCurrency === 'string' ? o.defaultCurrency.toUpperCase() : '';
    if (def === 'KRW' || def === 'USD') return def;
    return 'KRW';
  }

  // ---------------------------------------------------------------------------
  // Unit price metrics
  // ---------------------------------------------------------------------------
  var METRIC_DEFS = {
    per100ml: { type: 'per100ml', ko: '100ml당', en: 'per 100ml' },
    per100g: { type: 'per100g', ko: '100g당', en: 'per 100g' },
    per10sheet: { type: 'per10sheet', ko: '10매당', en: 'per 10 sheets' },
    per1: { type: 'per1', ko: '1개당', en: 'each' }
  };

  function buildMetric(type, value, totalBase) {
    var def = METRIC_DEFS[type];
    return { type: type, value: value, totalBase: totalBase, ko: def.ko, en: def.en };
  }

  function computeMetrics(qty, priceInput) {
    var p = typeof priceInput === 'string' ? parsePrice(priceInput).amount : Number(priceInput);
    if (!qty || !qty.parsed || !isFinite(p) || p <= 0) return [];
    var t = qty.totals;
    var metrics = [];
    if (t.volumeMl > 0) metrics.push(buildMetric('per100ml', (p * 100) / t.volumeMl, t.volumeMl));
    if (t.weightG > 0) metrics.push(buildMetric('per100g', (p * 100) / t.weightG, t.weightG));
    if (t.sheets > 0) metrics.push(buildMetric('per10sheet', (p * 10) / t.sheets, t.sheets));
    var dimBase = t.volumeMl != null || t.weightG != null || t.sheets != null;
    if (t.count > 0 && (t.count > 1 || !dimBase)) {
      metrics.push(buildMetric('per1', p / t.count, t.count));
    }
    return metrics;
  }

  function parseProduct(text, priceInput, options) {
    var opts = options || {};
    var qty = parseQuantity(text);
    var price = parsePrice(priceInput);
    var currency = resolveCurrency(price.currency, opts);
    var priceValid = isFinite(price.amount) && price.amount > 0;
    var metrics = qty.parsed && priceValid ? computeMetrics(qty, price.amount) : [];
    return {
      parsed: qty.parsed,
      reason: qty.reason,
      input: qty.input,
      normalizedText: qty.normalizedText,
      base: qty.base,
      multiplier: qty.multiplier,
      totals: qty.totals,
      hasExplicitCount: qty.hasExplicitCount,
      tokens: qty.tokens,
      price: isFinite(price.amount) ? price.amount : null,
      priceCurrency: price.currency,
      currency: currency,
      priceValid: priceValid,
      metrics: metrics,
      primary: metrics[0] || null
    };
  }

  // ---------------------------------------------------------------------------
  // Comparison
  // ---------------------------------------------------------------------------
  function compareResults(a, b) {
    if (!a || !b || !a.primary || !b.primary) {
      return { comparable: false, reason: 'missing-data' };
    }
    if (a.primary.type !== b.primary.type) {
      return { comparable: false, reason: 'unit-mismatch', typeA: a.primary.type, typeB: b.primary.type };
    }
    var ca = a.currency || 'KRW';
    var cb = b.currency || 'KRW';
    if (ca !== cb) {
      return { comparable: false, reason: 'currency-mismatch', currencyA: ca, currencyB: cb };
    }
    var va = a.primary.value;
    var vb = b.primary.value;
    var diff = Math.abs(va - vb);
    if (diff < 1e-9) {
      return { comparable: true, cheaper: 'tie', type: a.primary.type, diff: 0, percent: 0, a: va, b: vb };
    }
    var cheaper = va < vb ? 'A' : 'B';
    var higher = Math.max(va, vb);
    var percent = higher > 0 ? (diff / higher) * 100 : 0;
    return { comparable: true, cheaper: cheaper, type: a.primary.type, diff: diff, percent: percent, a: va, b: vb };
  }

  // ---------------------------------------------------------------------------
  // Formatting
  // ---------------------------------------------------------------------------
  function thousands(str) {
    return str.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  }

  function formatAmount(amount, currency) {
    if (!isFinite(amount)) return '-';
    if (currency === 'USD') {
      var maxDigits = 2;
      if (amount < 0.01) maxDigits = 4;
      else if (amount < 0.1) maxDigits = 3;
      var fixed = Number(amount).toFixed(maxDigits);
      if (maxDigits > 2) fixed = fixed.replace(/(\.\d{2}\d*?)0+$/, '$1');
      return thousands(fixed);
    }
    if (amount >= 100) return thousands(String(Math.round(amount)));
    var r = Math.round(amount * 10) / 10;
    return Number.isInteger(r) ? thousands(String(r)) : thousands(r.toFixed(1));
  }

  function formatMoney(amount, currency, lang) {
    var cur = currency === 'USD' ? 'USD' : 'KRW';
    var num = formatAmount(amount, cur);
    if (lang === 'en') return cur === 'USD' ? '$' + num : '\u20a9' + num;
    return cur === 'USD' ? '$' + num : num + '\uc6d0';
  }

  function formatMetric(metric, currency, lang) {
    if (!metric) return '';
    var cur = currency === 'USD' ? 'USD' : 'KRW';
    var money = formatMoney(metric.value, cur, lang);
    if (lang === 'en') {
      var label = metric.type === 'per1' ? 'each' : METRIC_DEFS[metric.type].en;
      return money + ' ' + label;
    }
    return METRIC_DEFS[metric.type].ko + ' ' + money;
  }

  function describeQuantity(qty, lang) {
    if (!qty || !qty.parsed) return '';
    var t = qty.totals;
    var en = lang === 'en';
    var parts = [];
    if (t.volumeMl != null) parts.push(en ? formatAmount(t.volumeMl, 'KRW') + ' ml total' : '\ucd1d ' + formatAmount(t.volumeMl, 'KRW') + 'ml');
    if (t.weightG != null) parts.push(en ? formatAmount(t.weightG, 'KRW') + ' g total' : '\ucd1d ' + formatAmount(t.weightG, 'KRW') + 'g');
    if (t.sheets != null) parts.push(en ? formatAmount(t.sheets, 'KRW') + ' sheets total' : '\ucd1d ' + formatAmount(t.sheets, 'KRW') + '\ub9e4');
    if (t.count != null) parts.push(en ? formatAmount(t.count, 'KRW') + ' pcs' : formatAmount(t.count, 'KRW') + '\uac1c');
    return parts.join(' \u00b7 ');
  }

  return {
    VERSION: VERSION,
    UNIT_GROUPS: UNIT_GROUPS,
    METRIC_DEFS: METRIC_DEFS,
    normalizeText: normalizeText,
    tokenize: tokenize,
    parseQuantity: parseQuantity,
    detectCurrency: detectCurrency,
    parsePrice: parsePrice,
    computeMetrics: computeMetrics,
    parseProduct: parseProduct,
    compareResults: compareResults,
    formatAmount: formatAmount,
    formatMoney: formatMoney,
    formatMetric: formatMetric,
    describeQuantity: describeQuantity
  };
});
