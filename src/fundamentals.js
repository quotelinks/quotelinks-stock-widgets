/*! Quotelinks Fundamentals widget v1 | https://www.quotelinks.com/widgets/fundamentals.html
 *
 * Runs inside https://www.quotelinks.com/widgets/embed/fundamentals.html (iframe embed). Not for use on other sites
 * directly: the embed page is the public contract.
 *
 * Embed page URL parameters (frozen contract: never renamed or removed, only optional ones may be added):
 *   symbol   ticker or CIK the SEC Fundamentals API knows (MSFT, BRK.B, BRK-B, 789019)   required
 *   size     full (default) | compact
 *   theme    light (default) | dark | auto (follows the visitor's system setting)
 *   period   annual (default) | quarterly - first view; visitors can switch
 *   page     1 = the stock has Quotelinks pages: adds a "Full financials" link to /income/{sym}.html
 *   name     company name to show (letters, digits and . , & ' ( ) / - only; max 80); default: the SEC name, title-cased
 *
 * Data: https://api.quotelinks.com/v1/financials/{symbol}?period=annual|quarterly (SEC filings, static JSON,
 * CORS *, cached 1 h). One request per view; the other period is fetched only when the visitor switches.
 * Height: posts {type:"ql-widget-height", h} to the parent; /widgets/resize.js on the host page sizes the iframe.
 * A {type:"ql-widget-ping"} from the parent (resize.js loaded after the widget) makes it post its height again.
 * ASCII only.
 */
(function () {
  'use strict';
  var API = 'https://api.quotelinks.com/v1/financials/';
  var SITE = 'https://www.quotelinks.com';
  var MINUS = '\u2212', DASH = '\u2013';

  var q = {};
  location.search.replace(/^\?/, '').split('&').forEach(function (kv) {
    if (!kv) return;
    var i = kv.indexOf('='), k = i < 0 ? kv : kv.slice(0, i), v = i < 0 ? '' : kv.slice(i + 1);
    try { q[decodeURIComponent(k)] = decodeURIComponent(v.replace(/\+/g, ' ')); } catch (e) {}
  });
  var sym = String(q.symbol || '').trim().toUpperCase();
  if (!/^[A-Z0-9][A-Z0-9.\-]{0,11}$/.test(sym)) sym = '';
  var size = q.size === 'compact' ? 'compact' : 'full';
  var theme = q.theme === 'dark' || q.theme === 'auto' ? q.theme : 'light';
  var period = q.period === 'quarterly' ? 'quarterly' : 'annual';
  var hasPage = q.page === '1';
  var BAD;
  try { BAD = new RegExp("[^\\p{L}\\p{N} .,&'()/\\-]", 'gu'); } catch (e) { BAD = /[^A-Za-z0-9 .,&'()\/\-]/g; }   // old browsers: ASCII only
  var qName = String(q.name || '').replace(BAD, '').replace(/\s+/g, ' ').trim().slice(0, 80);
  var cmp = size === 'compact';
  var NCOL = { annual: cmp ? 4 : 5, quarterly: cmp ? 4 : 8 };

  var CSS = [
    '*{box-sizing:border-box}',
    'html,body{margin:0;padding:0;background:transparent}',
    'body{padding:1px}',
    '.c{--bg:#fff;--tx:#111827;--mu:#6b7280;--ln:#e5e7eb;--gr:#f3f4f6;--ac:#1d4ed8;--up:#047857;--dn:#c2410c;--fl:#f3f4f6;--b1:#2563eb;--b2:#10b981;--b2n:#f97316;',
    'width:100%;min-width:240px;background:var(--bg);color:var(--tx);border:1px solid var(--ln);border-radius:12px;',
    'font:14px/1.4 -apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,"Helvetica Neue",Arial,sans-serif;box-shadow:0 1px 2px rgba(16,24,40,.05),0 1px 3px rgba(16,24,40,.06);overflow:hidden;-webkit-font-smoothing:antialiased}',
    '.c.dk{--bg:#111827;--tx:#f3f4f6;--mu:#9ca3af;--ln:#1f2937;--gr:#1f2937;--ac:#60a5fa;--up:#34d399;--dn:#fb923c;--fl:rgba(156,163,175,.12);--b1:#60a5fa;--b2:#34d399;--b2n:#fb923c}',
    '.hd{display:flex;justify-content:space-between;align-items:flex-start;gap:8px 12px;padding:14px 16px 0;flex-wrap:wrap}',
    '.tt{font-weight:700;font-size:15px;line-height:1.3}',
    '.sb{font-size:12px;color:var(--mu);margin-top:1px}',
    '.rg{display:flex;gap:2px;background:var(--fl);border-radius:8px;padding:2px}',
    '.rg button{font:600 12px/1 inherit;font-family:inherit;border:0;background:none;color:var(--mu);padding:6px 10px;border-radius:6px;cursor:pointer}',
    '.rg button[aria-pressed="true"]{background:var(--bg);color:var(--ac);box-shadow:0 1px 2px rgba(16,24,40,.08)}',
    '.rg button:hover{color:var(--tx)}',
    '.rg button:focus-visible{outline:2px solid var(--ac);outline-offset:1px}',
    '.lg{display:flex;gap:14px;font-size:12px;color:var(--mu);padding:10px 16px 0}',
    '.lg i{display:inline-block;width:10px;height:10px;border-radius:2px;margin-right:5px;vertical-align:-1px}',
    '.ch{padding:4px 8px 0 4px}',
    '.ch svg{display:block;width:100%;overflow:visible}',
    '.ch text{font-size:11px;fill:var(--mu);font-family:inherit}',
    '.tw{overflow-x:auto;padding:4px 0 2px;-webkit-overflow-scrolling:touch}',
    'table{border-collapse:collapse;width:100%;font-variant-numeric:tabular-nums;font-size:13px}',
    'th,td{padding:6px 10px;text-align:right;white-space:nowrap;border-top:1px solid var(--ln)}',
    'thead th{border-top:0;color:var(--mu);font-weight:600;font-size:12px}',
    'th[scope="row"]{text-align:left;font-weight:500;color:var(--tx);position:sticky;left:0;background:var(--bg)}',
    'thead th:first-child{position:sticky;left:0;background:var(--bg)}',
    'td.u{color:var(--up)}td.d{color:var(--dn)}td.na{color:var(--mu)}',
    'tr.hl td,tr.hl th{font-weight:600}',
    '.c.cmp table{font-size:12.5px}.c.cmp th,.c.cmp td{padding:5px 8px}',
    '.ft{display:flex;justify-content:flex-end;padding:6px 16px 12px;font-size:12px}',
    '.ft a{color:var(--ac);text-decoration:none;font-weight:600}.ft a:hover{text-decoration:underline}',
    '.ms{padding:26px 16px 30px;text-align:center;color:var(--mu);font-size:13.5px}',
    '.sk{margin:14px 16px 16px;border-radius:8px;background:var(--gr);height:var(--h)}'
  ].join('');

  var st = document.createElement('style');
  st.textContent = CSS;
  document.head.appendChild(st);

  var root = document.getElementById('qf') || document.body.appendChild(document.createElement('div'));
  var card = document.createElement('div');
  card.className = 'c' + (cmp ? ' cmp' : '');
  root.innerHTML = '';
  root.appendChild(card);

  var mq = window.matchMedia ? matchMedia('(prefers-color-scheme: dark)') : null;
  function applyTheme() {
    var dk = theme === 'dark' || (theme === 'auto' && mq && mq.matches);
    card.classList.toggle('dk', !!dk);
  }
  applyTheme();
  if (theme === 'auto' && mq) {
    if (mq.addEventListener) mq.addEventListener('change', applyTheme); else if (mq.addListener) mq.addListener(applyTheme);
  }

  /* ---------- height to the parent page ---------- */
  var lastH = 0;
  function postHeight() {
    var h = Math.ceil(card.getBoundingClientRect().height) + 2;
    if (h === lastH || h < 50) return;
    lastH = h;
    try { if (window.parent !== window) window.parent.postMessage({ type: 'ql-widget-height', w: 'fundamentals', h: h }, '*'); } catch (e) {}
  }
  if (window.ResizeObserver) new ResizeObserver(postHeight).observe(card);
  window.addEventListener('load', postHeight);
  window.addEventListener('message', function (e) {
    if (e.source === window.parent && e.data && e.data.type === 'ql-widget-ping') { lastH = 0; postHeight(); }
  });

  /* ---------- formatting ---------- */
  function esc(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function ok(v) { return typeof v === 'number' && isFinite(v); }
  var cur = '$', curCode = 'USD';
  function money(v) {
    if (!ok(v)) return DASH;
    var a = Math.abs(v), s, u;
    if (a >= 1e12) { s = a / 1e12; u = 'T'; }
    else if (a >= 1e9) { s = a / 1e9; u = 'B'; }
    else if (a >= 1e6) { s = a / 1e6; u = 'M'; }
    else if (a >= 1e3) { s = a / 1e3; u = 'K'; }
    else { s = a; u = ''; }
    var d = u === '' ? 0 : s >= 10 ? 1 : 2, t = s.toFixed(d);
    if (+t >= 1000 && u !== 'T' && u !== '') { var nx = { K: 'M', M: 'B', B: 'T' }[u]; t = (+t / 1000).toFixed(2); u = nx; }   // 999.96M -> 1.00B
    return (v < 0 ? MINUS : '') + cur + t + u;
  }
  function axisMoney(v) {
    if (v === 0) return '0';
    var a = Math.abs(v), s, u;
    if (a >= 1e12) { s = a / 1e12; u = 'T'; } else if (a >= 1e9) { s = a / 1e9; u = 'B'; }
    else if (a >= 1e6) { s = a / 1e6; u = 'M'; } else if (a >= 1e3) { s = a / 1e3; u = 'K'; } else { s = a; u = ''; }
    var t = (Math.round(s * 10) / 10).toString();
    return (v < 0 ? MINUS : '') + cur + t + u;
  }
  function eps(v) {
    if (!ok(v)) return DASH;
    return (v < 0 ? MINUS : '') + cur + Math.abs(v).toFixed(2);
  }
  function pct(v, sign) {
    if (!ok(v)) return DASH;
    if (!sign && Math.abs(v) >= 10) return 'n/m';             // margins beyond +-1000% (tiny revenue) mean nothing
    var t = Math.abs(v * 100).toFixed(1) + '%';
    if (v < 0) return MINUS + t;
    return (sign && v > 0 ? '+' : '') + t;
  }
  var KEEP = { 'LLC': 1, 'LP': 1, 'PLC': 1, 'NV': 1, 'SA': 1, 'AG': 1, 'SE': 1, 'II': 1, 'III': 1, 'IV': 1, 'REIT': 1, 'ETF': 1, 'USA': 1, 'US': 1, 'AT&T': 1 };
  var FIX = { 'JPMORGAN': 'JPMorgan', 'NVIDIA': 'NVIDIA', 'PAYPAL': 'PayPal', 'EBAY': 'eBay', 'FEDEX': 'FedEx', 'MCDONALDS': "McDonald's",
    "MCDONALD'S": "McDonald's", 'BLACKROCK': 'BlackRock', 'SALESFORCE,': 'Salesforce,', 'IBM': 'IBM', 'AMD': 'AMD' };
  function niceName(n) {
    n = String(n || '').trim().replace(/\s*\/[A-Z]{2,3}\/?\s*$/, '').replace(/\s+\/\s*[A-Z]{2,3}\s*$/, '');   // SEC state suffix: "INC /DE/", "INC. / DE"
    if (!n || /[a-z]/.test(n)) return n;                       // already mixed case
    return n.split(/(\s+|\/|-)/).map(function (w) {
      if (!/[A-Z]/.test(w)) return w;
      if (FIX[w]) return FIX[w];
      if (/^([A-Z]\.)+[A-Z]?,?$/.test(w)) return w;             // U.S., N.V., S.A.
      if (/^[A-Z]'[A-Z]{2,}/.test(w)) return w.slice(0, 3) + w.slice(3).toLowerCase();   // O'Reilly
      if (KEEP[w.replace(/[.,]/g, '')] || /\d|&/.test(w) || !/[AEIOUY]/.test(w)) return w;
      return w.charAt(0) + w.slice(1).toLowerCase();
    }).join('');
  }

  /* ---------- data ---------- */
  var cache = {}, DATA = {};
  function load(p) {
    if (cache[p]) return cache[p];
    cache[p] = fetch(API + encodeURIComponent(sym) + '?period=' + p, { credentials: 'omit' }).then(function (r) {
      if (r.status === 404 || r.status === 422) { var e = new Error('nf'); e.nf = 1; throw e; }
      if (!r.ok) throw new Error('http ' + r.status);
      return r.json();
    }).catch(function (e) { delete cache[p]; throw e; });
    return cache[p];
  }

  function rows(j, p) {
    var re = p === 'annual' ? /^FY$/ : /^Q[1-4]$/;
    var all = (j.periods || []).filter(function (x) { return re.test(x.fiscal_period || ''); });
    all.sort(function (a, b) { return a.end < b.end ? 1 : a.end > b.end ? -1 : 0; });   // newest first
    var seen = {}, byKey = {};
    all = all.filter(function (x) {                              // one row per fiscal period (newest end wins)
      var k = x.fiscal_year ? x.fiscal_year + x.fiscal_period : 'e' + x.end;
      if (seen[k]) return false;
      seen[k] = 1; byKey[k] = x; return true;
    });
    var n = NCOL[p];
    var out = [];
    for (var i = Math.min(n, all.length) - 1; i >= 0; i--) {
      var x = all[i], prev = byKey[(x.fiscal_year - 1) + x.fiscal_period];   // same period one fiscal year earlier
      var rev = ok(x.revenue) ? x.revenue : null;
      var gp = ok(x.gross_profit) ? x.gross_profit : (rev !== null && ok(x.cost_of_revenue) ? rev - x.cost_of_revenue : null);
      var div = function (a, b) { return ok(a) && ok(b) && b > 0 ? a / b : null; };
      var pr = prev && ok(prev.revenue) ? prev.revenue : null;
      out.push({
        lab: label(x, p, cmp),
        sh: label(x, p, true),
        full: p === 'annual' ? 'Fiscal year ' + x.fiscal_year : x.fiscal_period + ' of fiscal year ' + x.fiscal_year,
        rev: rev,
        gr: rev !== null && pr !== null && pr > 0 ? rev / pr - 1 : null,
        ni: ok(x.net_income) ? x.net_income : null,
        eps: ok(x.eps_diluted) ? x.eps_diluted : (ok(x.eps_basic) ? x.eps_basic : null),
        gm: div(gp, rev),
        om: div(x.operating_income, rev),
        nm: div(x.net_income, rev)
      });
    }
    return out;
  }
  function label(x, p, short) {
    var y = String(x.fiscal_year || '');
    if (p === 'annual') return !y ? String(x.end || '').slice(0, 4) : short ? 'FY' + y.slice(2) : 'FY' + y;
    if (!y) return String(x.end || '').slice(0, 7);
    return short ? x.fiscal_period + "'" + y.slice(2) : x.fiscal_period + ' FY' + y.slice(2);
  }

  /* ---------- chart ---------- */
  function chart(R, w) {
    var H = cmp ? 130 : 180, padL = 44, padR = 6, padT = 8, padB = 20;
    var hasRev = R.some(function (r) { return r.rev !== null; });
    var vals = [];
    R.forEach(function (r) { if (hasRev && r.rev !== null) vals.push(r.rev); if (r.ni !== null) vals.push(r.ni); });
    if (!vals.length) return '';
    var max = Math.max(0, Math.max.apply(null, vals)), min = Math.min(0, Math.min.apply(null, vals));
    if (max === min) max = min + 1;
    var span = max - min, raw = span / 3, mag = Math.pow(10, Math.floor(Math.log10(raw))), f = raw / mag;
    var step = (f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10) * mag;
    var top = Math.ceil(max / step) * step, bot = Math.floor(min / step) * step;
    if (top === bot) top = bot + step;
    var ih = H - padT - padB, iw = w - padL - padR;
    var y = function (v) { return padT + (top - v) / (top - bot) * ih; };
    var s = '<svg role="img" aria-label="' + (hasRev ? 'Revenue and net income' : 'Net income') + ' by period" width="' + w + '" height="' + H + '" viewBox="0 0 ' + w + ' ' + H + '">';
    var nt = Math.round((top - bot) / step);
    for (var ti = 0; ti <= nt; ti++) {
      var t = bot + ti * step, yy = y(t).toFixed(1);
      s += '<line x1="' + padL + '" x2="' + (w - padR) + '" y1="' + yy + '" y2="' + yy + '" stroke="var(--ln)" stroke-width="1"' + (Math.abs(t) < step / 1e6 ? '' : ' stroke-dasharray="2 3"') + '/>';
      s += '<text x="' + (padL - 6) + '" y="' + (+yy + 4) + '" text-anchor="end">' + esc(axisMoney(Math.abs(t) < step / 1e6 ? 0 : t)) + '</text>';
    }
    var n = R.length, slot = iw / n, nb = hasRev ? 2 : 1;
    var lw = 0; R.forEach(function (r) { lw = Math.max(lw, r[LK].length * 6.4 + 8); });
    var every = Math.max(1, Math.ceil(lw / slot));
    var bw = Math.max(4, Math.min(cmp ? 18 : 26, (slot * 0.72) / nb)), gap = nb > 1 ? Math.min(4, bw * 0.2) : 0;
    var z = y(0);
    R.forEach(function (r, i) {
      var cx = padL + slot * i + slot / 2, x0 = cx - (bw * nb + gap * (nb - 1)) / 2;
      var bars = hasRev ? [[r.rev, 'var(--b1)', 'Revenue'], [r.ni, r.ni !== null && r.ni < 0 ? 'var(--b2n)' : 'var(--b2)', 'Net income']] : [[r.ni, r.ni !== null && r.ni < 0 ? 'var(--b2n)' : 'var(--b2)', 'Net income']];
      bars.forEach(function (b, k) {
        if (b[0] === null) return;
        var yv = y(b[0]), yt = Math.min(yv, z), hh = Math.max(1, Math.abs(z - yv));
        s += '<rect x="' + (x0 + k * (bw + gap)).toFixed(1) + '" y="' + yt.toFixed(1) + '" width="' + bw.toFixed(1) + '" height="' + hh.toFixed(1) + '" rx="2" fill="' + b[1] + '"><title>' + esc(r.full + ' ' + b[2].toLowerCase() + ': ' + money(b[0])) + '</title></rect>';
      });
      if ((n - 1 - i) % every === 0) s += '<text x="' + cx.toFixed(1) + '" y="' + (H - 5) + '" text-anchor="middle">' + esc(r[LK]) + '</text>';
    });
    return s + '</svg>';
  }

  /* ---------- render ---------- */
  var view = period, R = null, name = '', LK = 'lab';
  function skeleton() {
    card.innerHTML = '<div class="hd"><div><div class="tt">' + esc(sym || 'Financials') + '</div><div class="sb">Loading financials\u2026</div></div></div>' +
      '<div class="sk" style="--h:' + (cmp ? 330 : 430) + 'px"></div>';
    postHeight();
  }
  function toggle() {
    return '<div class="rg" role="group" aria-label="Period"><button type="button" data-p="annual" aria-pressed="' + (view === 'annual') + '">Annual</button><button type="button" data-p="quarterly" aria-pressed="' + (view === 'quarterly') + '">Quarterly</button></div>';
  }
  function message(t, tg) {
    card.innerHTML = '<div class="hd"><div><div class="tt">' + esc(name || sym || 'Financials') + '</div><div class="sb">' + esc(sym ? sym + ' \u00b7 Financials' : 'Financials') + '</div></div>' + (tg ? toggle() : '') + '</div><div class="ms">' + esc(t) + '</div>';
    postHeight();
  }

  function draw() {
    var w = Math.max(220, card.clientWidth - 12);
    LK = card.clientWidth < (view === 'quarterly' ? 600 : 460) ? 'sh' : 'lab';
    var hasRev = R.some(function (r) { return r.rev !== null; });
    var tdc = function (v, f, cls) {
      var t = f(v), c = v === null || !ok(v) ? 'na' : (cls ? (v > 0 ? 'u' : v < 0 ? 'd' : '') : (v < 0 ? 'd' : ''));
      return '<td' + (c ? ' class="' + c + '"' : '') + '>' + esc(t) + '</td>';
    };
    var line = function (lab, key, f, cls, hl) {
      if (!R.some(function (r) { return r[key] !== null; })) return '';
      return '<tr' + (hl ? ' class="hl"' : '') + '><th scope="row">' + lab + '</th>' + R.map(function (r) { return tdc(r[key], f, cls); }).join('') + '</tr>';
    };
    var growLab = cmp ? (view === 'annual' ? 'Growth' : 'Growth (YoY)') : (view === 'annual' ? 'Revenue growth' : 'Revenue growth (YoY)');
    var tb = '<table><thead><tr><th scope="col"><span style="position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)">Metric</span></th>' +
      R.map(function (r) { return '<th scope="col" title="' + esc(r.full) + '">' + esc(r[LK]) + '</th>'; }).join('') + '</tr></thead><tbody>' +
      line('Revenue', 'rev', money, false, true) +
      line(growLab, 'gr', function (v) { return pct(v, true); }, true) +
      line('Net income', 'ni', money, false, true) +
      line('EPS (diluted)', 'eps', eps) +
      line('Gross margin', 'gm', pct) +
      line('Operating margin', 'om', pct) +
      line('Net margin', 'nm', pct) +
      '</tbody></table>';
    var sub = esc(sym) + ' \u00b7 ' + (view === 'annual' ? 'Annual' : 'Quarterly') + ' financials' + (curCode !== 'USD' ? ' \u00b7 ' + esc(curCode) : '');
    card.innerHTML =
      '<div class="hd"><div><div class="tt">' + esc(name) + '</div><div class="sb">' + sub + '</div></div>' +
      toggle() + '</div>' +
      '<div class="lg">' + (hasRev ? '<span><i style="background:var(--b1)"></i>Revenue</span>' : '') + '<span><i style="background:var(--b2)"></i>Net income</span></div>' +
      '<div class="ch">' + chart(R, w) + '</div>' +
      '<div class="tw">' + tb + '</div>' +
      (hasPage ? '<div class="ft"><a href="' + SITE + '/income/' + esc(sym.toLowerCase().replace(/\./g, '-')) + '.html" target="_blank" rel="noopener">Full financials \u2192</a></div>' : '<div style="height:10px"></div>');
    var tw = card.querySelector('.tw');
    if (cmp && tw && tw.scrollWidth > tw.clientWidth + 1 && R.length > 3) { R = R.slice(1); draw(); return; }   // compact: drop the oldest column instead of scrolling
    if (tw) tw.scrollLeft = tw.scrollWidth;                     // newest period visible on narrow screens
    postHeight();
  }

  function show(p) {
    view = p;
    var my = p;
    var bs = card.querySelectorAll('button[data-p]');
    for (var i = 0; i < bs.length; i++) bs[i].setAttribute('aria-pressed', bs[i].getAttribute('data-p') === p ? 'true' : 'false');
    load(p).then(function (j) {
      if (my !== view) return;
      if (!name) name = qName || niceName(j.name) || sym;
      if (j.symbol && /^[A-Z0-9.\-]{1,12}$/.test(j.symbol)) sym = j.symbol;
      if (j.currency && j.currency !== 'USD') { curCode = String(j.currency).slice(0, 3); cur = ''; }
      DATA[p] = j;
      R = rows(j, p);
      if (!R.length) {
        message('No ' + p + ' figures in SEC filings for ' + sym + '.', true);
        return;
      }
      draw();
    }).catch(function (e) {
      if (my !== view) return;
      message(e && e.nf ? 'No SEC financials found for ' + (sym || 'this symbol') + '.' : 'Financials are unavailable right now. Please try again later.',
        !!(DATA.annual || DATA.quarterly));
    });
  }

  card.addEventListener('click', function (e) {
    var b = e.target.closest ? e.target.closest('button[data-p]') : null;
    if (!b || b.getAttribute('data-p') === view) return;
    show(b.getAttribute('data-p'));
  });
  var rt = 0, lw = 0;
  window.addEventListener('resize', function () {
    clearTimeout(rt);
    rt = setTimeout(function () {
      if (!DATA[view] || card.clientWidth === lw) return;      // nothing drawn yet, or a period switch is still loading
      lw = card.clientWidth;
      R = rows(DATA[view], view);
      if (R.length) draw();
    }, 120);
  });

  if (!sym) { message('Set a stock symbol in the embed code, e.g. symbol=MSFT.'); return; }
  skeleton();
  show(period);
})();
