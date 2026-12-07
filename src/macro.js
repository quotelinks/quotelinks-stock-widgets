/*! Quotelinks Economic Chart widget v1.1 | https://www.quotelinks.com/widgets/macro.html
 *
 * Embed:
 *   <div class="ql-macro" data-series="inflation-rate" data-range="10y" data-theme="light">
 *     <a href="https://www.quotelinks.com/economy/inflation-rate.html">US inflation rate chart</a> by
 *     <a href="https://www.quotelinks.com/">Quotelinks</a>
 *   </div>
 *   <script src="https://www.quotelinks.com/widgets/macro.js" async></script>
 *
 * Attributes (frozen contract: never renamed or removed, only optional ones may be added):
 *   data-series      chart id (inflation-rate, fed-funds-rate, unemployment-rate, ... see /economy/);
 *                    if missing, taken from the first link (/economy/{id}.html)
 *   data-range       1y | 5y | 10y | 20y | max  - first range shown (default 10y, compact 5y); visitors can switch
 *   data-size        full (default) | compact
 *   data-theme       light (default) | dark | auto (follows the visitor's system setting)
 *   data-recessions  on (default) | off
 *
 * The host's credit text and links stay in the host page (light DOM) and render in the footer through the
 * default slot; they are never removed, hidden or changed. Rendering is in a Shadow DOM. One request per chart:
 * /data/macro/w/{id}.json (public-domain US government data via FRED, refreshed daily). Charts added later
 * (page builders) are picked up automatically; window.qlMacro.scan() also works.
 *
 * Estimated months (data file "est": ["YYYY-MM", ...], note "estn"; e.g. Oct 2025 CPI, never published) are
 * drawn as hollow dots, marked "(est.)" in the tooltip / latest line, and explained in the legend row.
 *
 * 2026-12-06: the data is always read from quotelinks.com (also for self-hosted / bundled copies of this file); a
 * failed request is tried once more and is not remembered; data-size / data-theme / data-recessions are read
 * case-insensitively like the other widgets; changing a data-* attribute re-renders the chart; the page observer is
 * debounced. No attribute or markup change.
 */
(function () {
  'use strict';
  if (window.qlMacro) { window.qlMacro.scan(); return; }

  var script = document.currentScript;
  var BASE = 'https://www.quotelinks.com';
  // The API lives on quotelinks.com. The script's own origin is used only when it is a quotelinks host or a local
  // development name: a copy that a site serves itself, or that an optimizer merged into the site's own bundle,
  // must still call quotelinks.com (2026-12-06; before, such copies called the host site and showed "unavailable").
  try {
    if (script && script.src) {
      var su = new URL(script.src);
      if (/^https?:$/.test(su.protocol) && /(^|\.)quotelinks\.com$|^localhost$|^127\.0\.0\.1$|\.localhost$|\.test$/i.test(su.hostname)) BASE = su.origin;
    }
  } catch (e) {}
  var SEL = '.ql-macro';
  var ATTRS = ['data-series', 'data-range', 'data-size', 'data-theme', 'data-recessions'];
  var cache = {};
  var MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  var RANGES = [['1y', 12, '1Y'], ['5y', 60, '5Y'], ['10y', 120, '10Y'], ['20y', 240, '20Y'], ['max', 0, 'Max']];
  var MINUS = '\u2212';

  var CSS = [
    ':host{all:initial;display:block;margin:0 0 16px}',
    /* host-page rules such as div{padding;border} must not frame the chart */
    ':host{padding:0!important;border:0!important;background:none!important;box-shadow:none!important;float:none!important}',
    ':host([hidden]){display:none}',
    '.c{--bg:#fff;--tx:#111827;--mu:#6b7280;--ln:#e5e7eb;--gr:#f3f4f6;--ac:#1d4ed8;--up:#047857;--ups:#ecfdf5;--dn:#c2410c;--dns:#fff4ed;--fl:#f3f4f6;--rec:rgba(107,114,128,.13);--area:rgba(29,78,216,.10);--bup:#2563eb;--bdn:#ea580c;',
    'box-sizing:border-box;width:100%;max-width:720px;min-width:240px;background:var(--bg);color:var(--tx);border:1px solid var(--ln);border-radius:12px;',
    'font:14px/1.4 -apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,"Helvetica Neue",Arial,sans-serif;box-shadow:0 1px 2px rgba(16,24,40,.05),0 1px 3px rgba(16,24,40,.06);overflow:hidden;text-align:left;-webkit-font-smoothing:antialiased}',
    '.c.cmp{max-width:320px}',
    '.c.dk{--bg:#111827;--tx:#f3f4f6;--mu:#9ca3af;--ln:#1f2937;--gr:#1f2937;--ac:#60a5fa;--up:#34d399;--ups:rgba(52,211,153,.12);--dn:#fb923c;--dns:rgba(251,146,60,.12);--fl:rgba(156,163,175,.12);--rec:rgba(156,163,175,.12);--area:rgba(96,165,250,.14);--bup:#60a5fa;--bdn:#fb923c}',
    '*{box-sizing:border-box}',
    '.hd{display:flex;justify-content:space-between;align-items:flex-start;gap:8px 12px;padding:14px 16px 0;flex-wrap:wrap}',
    '.tt{font-weight:700;font-size:15px}',
    '.sb{font-size:12px;color:var(--mu)}',
    '.vl{display:flex;align-items:baseline;gap:6px 8px;flex-wrap:wrap;padding:6px 16px 0}',
    '.big{font-size:28px;font-weight:700;letter-spacing:-.02em;font-variant-numeric:tabular-nums}',
    '.ch{font-size:12.5px;font-weight:600;padding:2px 8px;border-radius:999px;font-variant-numeric:tabular-nums;white-space:nowrap}',
    '.ch.u{color:var(--up);background:var(--ups)}.ch.d{color:var(--dn);background:var(--dns)}.ch.f{color:var(--mu);background:var(--fl)}',
    '.ch.inv.u{color:var(--dn);background:var(--dns)}.ch.inv.d{color:var(--up);background:var(--ups)}',
    '.as{font-size:11.5px;color:var(--mu);padding:2px 16px 0}',
    '.rg{display:flex;gap:2px;background:var(--fl);border-radius:8px;padding:2px}',
    '.rg button{font:600 12px/1 inherit;font-family:inherit;border:0;background:none;color:var(--mu);padding:6px 9px;border-radius:6px;cursor:pointer}',
    '.rg button[aria-pressed="true"]{background:var(--bg);color:var(--ac);box-shadow:0 1px 2px rgba(16,24,40,.08)}',
    '.rg button:hover{color:var(--tx)}',
    '.rg button:focus-visible,.cw:focus-visible{outline:2px solid var(--ac);outline-offset:1px}',
    '.cw{position:relative;margin:8px 0 0;outline:none;touch-action:pan-y}',
    'svg{display:block;width:100%;overflow:visible}',
    'svg text{fill:var(--mu);font-size:11px;font-variant-numeric:tabular-nums}',
    '.tip{position:absolute;top:2px;pointer-events:none;background:var(--bg);border:1px solid var(--ln);border-radius:8px;padding:5px 8px;font-size:12px;white-space:nowrap;box-shadow:0 4px 12px rgba(16,24,40,.10);display:none}',
    '.tip b{font-variant-numeric:tabular-nums}',
    '.lgd{display:flex;gap:12px;flex-wrap:wrap;padding:2px 16px 0;font-size:11px;color:var(--mu)}',
    '.lgd i{display:inline-block;width:10px;height:10px;border-radius:2px;background:var(--rec);vertical-align:-1px;margin-right:4px;border:1px solid var(--ln)}',
    '.lgd i.e{width:8px;height:8px;border-radius:50%;background:var(--bg);border:1.5px solid var(--ac)}',
    '.lgd:empty{display:none}',
    '.ft{display:flex;justify-content:space-between;align-items:center;gap:4px 8px;flex-wrap:wrap;padding:9px 16px;margin-top:8px;border-top:1px solid var(--ln);font-size:12px;color:var(--mu)}',
    '.ft .src{white-space:nowrap}',
    '::slotted(a){color:var(--ac)!important;font-weight:600;text-decoration:none!important}',
    '::slotted(a:hover){text-decoration:underline!important}',
    '.cmp .hd{padding:12px 14px 0}.cmp .vl,.cmp .as,.cmp .lgd{padding-left:14px;padding-right:14px}.cmp .big{font-size:24px}.cmp .ft{padding:8px 14px}',
    '.cmp .rg button{padding:5px 7px}',
    '.err{padding:24px 16px;color:var(--mu);font-size:13px}',
    '.sh{background:var(--fl);border-radius:6px}'
  ].join('');

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function ymAdd(ym, k) { var y = +ym.slice(0, 4), m = +ym.slice(5) - 1 + k; y += Math.floor(m / 12); m = ((m % 12) + 12) % 12; return y + '-' + (m < 9 ? '0' : '') + (m + 1); }
  function monthsBetween(a, b) { return (+b.slice(0, 4) - +a.slice(0, 4)) * 12 + (+b.slice(5) - +a.slice(5)); }
  function num(v, n) { return Math.abs(v).toLocaleString('en-US', { minimumFractionDigits: n, maximumFractionDigits: n }); }

  function load(id) {
    if (window.qlMacroData && window.qlMacroData[id]) return Promise.resolve(window.qlMacroData[id]);   // preview / preload hook
    if (!cache[id]) {
      cache[id] = getJson(BASE + '/data/macro/w/' + encodeURIComponent(id) + '.json', function () { return true; }, 1)
        .catch(function () { delete cache[id]; return null; });
    }
    return cache[id];
  }
  function sig(el) { return ATTRS.map(function (a) { return el.getAttribute(a) || ''; }).join('\u0001'); }

  // GET JSON. null = a definite "no" (404 / 400 or a reply that fails ok()); a network error, 429 or 5xx is tried
  // once more after 3 s and then rejects, so the caller can forget the request instead of keeping the failure.
  function getJson(url, ok, tries) {
    return fetch(url, { credentials: 'omit' }).then(function (r) {
      if (r.ok) return r.json();
      if (r.status >= 400 && r.status < 500 && r.status !== 408 && r.status !== 429) return null;
      throw new Error('http ' + r.status);
    }).then(function (j) { return j && ok(j) ? j : null; }, function (e) {
      if (tries > 0) return new Promise(function (res) { setTimeout(res, 3000); }).then(function () { return getJson(url, ok, tries - 1); });
      throw e;
    });
  }

  function step(span, n) {
    var raw = span / n, p = Math.pow(10, Math.floor(Math.log(raw) / Math.LN10)), f = raw / p;
    return (f < 1.5 ? 1 : f < 3 ? 2 : f < 7 ? 5 : 10) * p;
  }

  function mount(host) {
    var sg = sig(host);
    if (host.__qlm) {                                              // rendered: again only when an attribute changed
      if (host.__qlmSig === undefined || host.__qlmSig === sg) return;
      if (host.__qlmOff) { try { host.__qlmOff(); } catch (e) {} }
    }
    host.__qlm = 1; host.__qlmSig = sg;
    var offs = [], dead = false;
    host.__qlmOff = function () { dead = true; offs.forEach(function (f) { try { f(); } catch (e) {} }); };
    var id = (host.getAttribute('data-series') || '').toLowerCase().replace(/[^a-z0-9-]/g, '');
    if (!id) {
      var a0 = host.querySelector('a[href*="/economy/"]');
      var mm = a0 && /\/economy\/([a-z0-9-]+)\.html/.exec(a0.getAttribute('href'));
      if (mm) id = mm[1];
    }
    var size = (host.getAttribute('data-size') || '').toLowerCase() === 'compact' ? 'cmp' : '';
    var themeAttr = (host.getAttribute('data-theme') || 'light').toLowerCase();
    var showRec = (host.getAttribute('data-recessions') || '').toLowerCase() !== 'off';
    var range = (host.getAttribute('data-range') || '').toLowerCase();
    if (!RANGES.some(function (r) { return r[0] === range; }) || (size && range === '20y')) range = size ? '5y' : '10y';

    if (!host.attachShadow) return;   // very old browser: the plain links stay visible
    var root = host.shadowRoot || host.attachShadow({ mode: 'open' });
    var mq = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;
    function dark() { return themeAttr === 'dark' || (themeAttr === 'auto' && mq && mq.matches); }

    root.innerHTML = '<style>' + CSS + '</style><div class="c ' + size + (dark() ? ' dk' : '') + '" role="figure">' +
      '<div class="hd"><div class="sh" style="width:160px;height:18px"></div></div>' +
      '<div class="cw" style="height:' + (size ? 160 : 230) + 'px"></div>' +
      '<div class="ft"><span class="cr"><slot></slot></span></div></div>';
    var box = root.querySelector('.c');
    if (mq && themeAttr === 'auto') {
      var upd = function () { box.classList.toggle('dk', dark()); };
      if (mq.addEventListener) { mq.addEventListener('change', upd); offs.push(function () { mq.removeEventListener('change', upd); }); }
      else if (mq.addListener) { mq.addListener(upd); offs.push(function () { mq.removeListener(upd); }); }
    }

    load(id).then(function (d) {
      if (dead) return;
      if (!d || !d.m || !d.m.length) {
        box.querySelector('.hd').innerHTML = '<div class="err">Chart unavailable</div>';
        box.querySelector('.cw').style.height = '0';
        return;
      }
      render(d);
    });

    function render(d) {
      var Q = d.f === 'q', ST = Q ? 3 : 1;            // months per point
      var last = d.m.length - 1;
      while (last > 0 && d.m[last] == null) last--;
      function ymAt(i) { return ymAdd(d.s, i * ST); }
      var EST = {}; (d.est || []).forEach(function (m) { EST[m] = 1; });
      function isEst(i) { return !!EST[ymAt(i)]; }
      function lab(i) { var y = ymAt(i); return Q ? 'Q' + ((+y.slice(5) + 2) / 3) + ' ' + y.slice(0, 4) : MON[+y.slice(5) - 1] + ' ' + y.slice(0, 4); }
      function fmt(v, nd) {
        if (v == null) return 'n/a';
        var s = num(v, nd == null ? d.dp : nd);
        if (!+s.replace(/,/g, '')) v = 0;          // -0.02 shown with 1 decimal is 0.0, not -0.0
        return (v < 0 ? MINUS : (d.sign && v > 0 && nd == null ? '+' : '')) + (d.pre || '') + s + (d.u || '');
      }
      var lv = d.m[last];
      function back(k) { var i = last - k; while (i > 0 && d.m[i] == null) i--; return i >= 0 ? d.m[i] : null; }
      function pill(cur, prev, label) {
        if (cur == null || prev == null) return '';
        var diff = cur - prev, cls = (Math.abs(diff) < 1e-9 || d.neu) ? 'f' : diff > 0 ? 'u' : 'd', txt;
        if (d.chg === 'pct') { if (!prev) return ''; txt = num(diff / Math.abs(prev) * 100, 1) + '%'; }
        else txt = (d.pre || '') + num(diff, d.dp) + (d.u === '%' ? ' pts' : (d.u || ''));
        if (!+txt.replace(/[^0-9.]/g, '')) return '<span class="ch f">unchanged ' + label + '</span>';
        txt = (diff > 0 ? '+' : diff < 0 ? MINUS : '') + txt;
        return '<span class="ch ' + cls + (d.inv ? ' inv' : '') + '">' + (diff > 0 ? '\u25b2 ' : diff < 0 ? '\u25bc ' : '') + txt + ' ' + label + '</span>';
      }
      var rb = '<div class="rg" role="group" aria-label="Time range">' + RANGES.map(function (r) {
        return (size && r[0] === '20y') ? '' : '<button type="button" data-r="' + r[0] + '" aria-pressed="' + (r[0] === range) + '">' + r[2] + '</button>';
      }).join('') + '</div>';
      var ESTL = isEst(last) ? ' (est.)' : '';
      box.setAttribute('aria-label', d.t + ' chart. Latest: ' + fmt(lv) + ', ' + lab(last) + (ESTL ? ', estimated' : ''));
      box.querySelector('.hd').outerHTML = '<div class="hd"><div><div class="tt">' + esc(d.t) + '</div>' +
        (d.st ? '<div class="sb">' + esc(d.st) + '</div>' : '') + '</div>' + rb + '</div>' +
        '<div class="vl"><span class="big">' + fmt(lv) + '</span>' + pill(lv, back(1), Q ? 'q/q' : 'm/m') +
        (size ? '' : pill(lv, back(Q ? 4 : 12), 'y/y')) + '</div>' +
        '<div class="as">' + (d.vlab ? esc(d.vlab) + ' \u00b7 ' : '') + lab(last) + ESTL + (d.part ? ', month to date' : '') + '</div>';
      box.querySelector('.ft').insertAdjacentHTML('beforeend', '<span class="src">Source: ' + esc(d.src) + '</span>');
      var wrap = box.querySelector('.cw');
      wrap.style.height = '';
      wrap.tabIndex = 0;
      wrap.setAttribute('role', 'img');
      wrap.setAttribute('aria-label', 'Chart; use the left and right arrow keys to read values');
      var recs = (showRec && d.rec) ? d.rec : [];
      wrap.insertAdjacentHTML('afterend', '<div class="lgd"></div>');
      var lgd = box.querySelector('.lgd');
      var tip = document.createElement('div'); tip.className = 'tip';

      var W = 0, H = size ? 150 : 210, PL = 6, PR = 44, PT = 10, PB = 22, i0 = 0, xs, ys, cur = -1, svgEl;
      function draw() {
        W = Math.max(220, Math.round(wrap.clientWidth || 300));
        var n = RANGES.filter(function (r) { return r[0] === range; })[0][1];
        i0 = n ? Math.max(0, last - Math.round(n / ST) + 1) : 0;
        var lo = Infinity, hi = -Infinity, k;
        for (k = i0; k <= last; k++) { var v = d.m[k]; if (v != null) { if (v < lo) lo = v; if (v > hi) hi = v; } }
        if ((d.zero || d.bar) && lo > 0) lo = 0;
        if (d.bar && hi < 0) hi = 0;
        if (hi === lo) { hi += 1; lo -= 1; }
        var st = step(hi - lo, size ? 3 : 4), y0 = Math.floor(lo / st) * st, y1 = Math.ceil(hi / st) * st;
        var nd = st >= 1 ? 0 : st >= 0.1 ? 1 : 2, g, maxL = 0;
        for (g = y0; g <= y1 + st / 2; g += st) maxL = Math.max(maxL, fmtAxis(g).length);
        PR = Math.max(30, Math.round(maxL * 6.4 + 10));
        function fmtAxis(v) { var s = (v < -1e-9 ? MINUS : '') + (d.pre || '') + num(v, nd) + (d.u || ''); return s; }
        var estOn = false;
        for (k = i0; k <= last; k++) if (d.m[k] != null && isEst(k)) { estOn = true; break; }
        lgd.innerHTML = (recs.length ? '<span><i></i>US recessions (NBER)</span>' : '') +
          (estOn ? '<span><i class="e"></i>Estimate' + (d.estn ? ': ' + esc(d.estn) : '') + '</span>' : '');
        var cnt = last - i0, bw = d.bar ? (W - PL - PR) / (cnt + 1) : 0;
        xs = function (i) { return d.bar ? PL + (i - i0 + 0.5) * bw : PL + (cnt ? (i - i0) / cnt : 0.5) * (W - PL - PR); };
        ys = function (v) { return PT + (1 - (v - y0) / (y1 - y0)) * (H - PT - PB); };
        var s = '<svg viewBox="0 0 ' + W + ' ' + H + '" height="' + H + '" aria-hidden="true">';
        recs.forEach(function (r) {
          var a = monthsBetween(d.s, r[0]) / ST, b = monthsBetween(d.s, r[1]) / ST;
          if (b < i0 || a > last) return;
          a = Math.max(a, i0); b = Math.min(b, last);
          var xa = d.bar ? xs(a) - bw / 2 : xs(a), xb = d.bar ? xs(b) + bw / 2 : xs(b);
          s += '<rect x="' + xa.toFixed(1) + '" y="' + PT + '" width="' + Math.max(2, xb - xa).toFixed(1) + '" height="' + (H - PT - PB) + '" fill="var(--rec)"/>';
        });
        for (g = y0; g <= y1 + st / 2; g += st) {
          var yy = ys(g).toFixed(1), z = Math.abs(g) < 1e-9 && y0 < 0;
          s += '<line x1="' + PL + '" x2="' + (W - PR) + '" y1="' + yy + '" y2="' + yy + '" stroke="' + (z ? 'var(--mu)' : 'var(--gr)') + '"' + (z ? ' stroke-dasharray="3 3"' : '') + '/>';
          s += '<text x="' + (W - PR + 6) + '" y="' + (+yy + 4) + '">' + fmtAxis(g) + '</text>';
        }
        // x labels
        var yrs = cnt * ST / 12, every = yrs <= 1.5 ? 0 : yrs <= 6 ? 1 : yrs <= 12 ? 2 : yrs <= 25 ? 5 : yrs <= 60 ? 10 : 20, lastX = -99;
        for (k = i0; k <= last; k++) {
          var ym = ymAt(k), x = xs(k), t = null;
          if (!every) { if ((+ym.slice(5) - 1) % 3 === 0) t = Q ? 'Q' + ((+ym.slice(5) + 2) / 3) : MON[+ym.slice(5) - 1]; }
          else if (ym.slice(5) === '01' && +ym.slice(0, 4) % every === 0) t = ym.slice(0, 4);
          if (t && x - lastX > 34 && x > 12 && x < W - PR - 12) { s += '<text x="' + x.toFixed(1) + '" y="' + (H - 6) + '" text-anchor="middle">' + t + '</text>'; lastX = x; }
        }
        var base = ys(Math.max(y0, Math.min(0, y1)));
        if (d.bar) {
          var up = '', dn = '', w = Math.max(0.6, bw * 0.72);
          for (k = i0; k <= last; k++) {
            var bv = d.m[k]; if (bv == null) continue;
            var yv = ys(bv), r = 'M' + (xs(k) - w / 2).toFixed(1) + ' ' + Math.min(yv, base).toFixed(1) + 'h' + w.toFixed(2) + 'v' + Math.max(0.5, Math.abs(base - yv)).toFixed(1) + 'h' + (-w).toFixed(2) + 'Z';
            if (bv >= 0) up += r; else dn += r;
          }
          s += '<path d="' + up + '" fill="var(--bup)"/><path d="' + dn + '" fill="var(--bdn)"/>';
        } else {
          var path = '', area = '', open = false, seg = -1;
          for (k = i0; k <= last; k++) {
            var vv = d.m[k];
            if (vv == null) { if (open) area += 'L' + xs(k - 1).toFixed(1) + ' ' + base.toFixed(1) + 'L' + xs(seg).toFixed(1) + ' ' + base.toFixed(1) + 'Z'; open = false; continue; }
            var pt = xs(k).toFixed(1) + ' ' + ys(vv).toFixed(1);
            path += (open ? 'L' : 'M') + pt; area += (open ? 'L' : 'M') + pt;
            if (!open) seg = k;
            open = true;
          }
          if (open) area += 'L' + xs(last).toFixed(1) + ' ' + base.toFixed(1) + 'L' + xs(seg).toFixed(1) + ' ' + base.toFixed(1) + 'Z';
          s += '<path d="' + area + '" fill="var(--area)"/>';
          s += '<path d="' + path + '" fill="none" stroke="var(--ac)" stroke-width="1.75" stroke-linejoin="round" stroke-linecap="round"/>';
          for (k = i0; k < last; k++) if (d.m[k] != null && isEst(k))
            s += '<circle cx="' + xs(k).toFixed(1) + '" cy="' + ys(d.m[k]).toFixed(1) + '" r="3" fill="var(--bg)" stroke="var(--ac)" stroke-width="1.5"/>';
          s += '<circle cx="' + xs(last).toFixed(1) + '" cy="' + ys(lv).toFixed(1) + '" r="3.5" fill="' + (ESTL ? 'var(--bg)' : 'var(--ac)') + '" stroke="' + (ESTL ? 'var(--ac)' : 'var(--bg)') + '" stroke-width="1.5"/>';
        }
        s += '<g class="cur" style="display:none"><line y1="' + PT + '" y2="' + (H - PB) + '" stroke="var(--mu)" stroke-dasharray="2 3"/><circle r="4" fill="var(--bg)" stroke="var(--ac)" stroke-width="2"/></g>';
        s += '</svg>';
        wrap.innerHTML = s;
        wrap.appendChild(tip);
        svgEl = wrap.firstChild;
        if (cur >= 0) show(cur);
      }
      function show(i) {
        if (i < i0) i = i0; if (i > last) i = last;
        var j = i; while (j > i0 && d.m[j] == null) j--;
        var v = d.m[j];
        if (v == null) return;
        cur = j;
        var g = svgEl.querySelector('.cur'), x = xs(j);
        g.style.display = '';
        g.firstChild.setAttribute('x1', x); g.firstChild.setAttribute('x2', x);
        g.lastChild.setAttribute('cx', x); g.lastChild.setAttribute('cy', ys(v));
        tip.innerHTML = lab(j) + (isEst(j) ? ' (est.)' : '') + (d.part && j === last ? ' (to date)' : '') + ' \u00b7 <b>' + fmt(v) + '</b>';
        tip.style.display = 'block';
        var tw = tip.offsetWidth, px = x * wrap.clientWidth / W;
        tip.style.left = Math.max(0, Math.min(wrap.clientWidth - tw, px - tw / 2)) + 'px';
      }
      function hide() { cur = -1; tip.style.display = 'none'; var g = svgEl && svgEl.querySelector('.cur'); if (g) g.style.display = 'none'; }
      function idxAt(clientX) {
        var r = wrap.getBoundingClientRect(), x = (clientX - r.left) * W / r.width;
        if (d.bar) return Math.floor(i0 + (x - PL) / ((W - PL - PR) / (last - i0 + 1)));
        return Math.round(i0 + (x - PL) / (W - PL - PR) * (last - i0));
      }
      wrap.addEventListener('pointermove', function (e) { show(idxAt(e.clientX)); });
      wrap.addEventListener('pointerdown', function (e) { show(idxAt(e.clientX)); });
      wrap.addEventListener('pointerleave', hide);
      wrap.addEventListener('blur', hide);
      wrap.addEventListener('keydown', function (e) {
        var k = e.key, j = cur < 0 ? last : cur;
        if (k === 'ArrowLeft') { j--; while (j > i0 && d.m[j] == null) j--; }
        else if (k === 'ArrowRight') { j++; while (j < last && d.m[j] == null) j++; }
        else if (k === 'Home') j = i0; else if (k === 'End') j = last; else if (k === 'Escape') { hide(); return; } else return;
        e.preventDefault(); show(j);
      });
      box.querySelector('.rg').addEventListener('click', function (e) {
        var b = e.target.closest('button'); if (!b) return;
        range = b.getAttribute('data-r'); hide();
        Array.prototype.forEach.call(this.children, function (x) { x.setAttribute('aria-pressed', x === b ? 'true' : 'false'); });
        draw();
      });
      draw();
      // width-only re-render on the next frame (avoids "ResizeObserver loop" warnings)
      var lastW = W, raf = 0;
      if (window.ResizeObserver) {
        var ro = new ResizeObserver(function (en) {
          var w = Math.round(en[0].contentRect.width);
          if (dead || Math.abs(w - lastW) < 8) return;
          cancelAnimationFrame(raf);
          raf = requestAnimationFrame(function () { if (dead) return; lastW = w; draw(); });
        });
        ro.observe(wrap); offs.push(function () { cancelAnimationFrame(raf); ro.disconnect(); });
      }
    }
  }

  function scan() { Array.prototype.forEach.call(document.querySelectorAll(SEL), mount); }
  window.qlMacro = { scan: scan, version: 1.1 };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', scan); else scan();
  if (window.MutationObserver) {
    var mt = 0;
    new MutationObserver(function () { clearTimeout(mt); mt = setTimeout(scan, 50); })
      .observe(document.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ATTRS });
  }
})();
