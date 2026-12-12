/*! Quotelinks Ticker Tape widget v1 | https://www.quotelinks.com/widgets/tickertape.html
 *
 * Embed:
 *   <div class="ql-tickertape" data-symbols="AAPL,MSFT,NVDA,AMZN,SPY,QQQ" data-theme="light">
 *     Stock quotes by <a href="https://www.quotelinks.com/">Quotelinks</a>
 *   </div>
 *   <script src="https://www.quotelinks.com/widgets/tickertape.js" async></script>
 *
 * Attributes (frozen contract: never renamed or removed, only optional ones may be added):
 *   data-symbols  comma-separated tickers, up to 20 (BRK.B or BRK-B); missing = the largest US stocks + SPY, QQQ
 *   data-size     "regular" (default: symbol, price, change) | "compact" (symbol, change)
 *   data-theme    "light" (default) | "dark" | "auto" (follows the visitor's system setting)
 *   data-style    "boxed" (rounded border, for use inside a page) | omitted (full-width strip)
 *   data-speed    "slow" | "normal" (default) | "fast" | "still" (no scrolling; swipe to see more)
 *
 * The Quotelinks link inside the div stays in the host page (light DOM) and is shown at the right end of the strip
 * through a named slot; it is never removed, hidden or changed. Each symbol opens its quotelinks.com page in a new tab.
 * Rendering is in a Shadow DOM. One request per tape, once per page load (no polling): /widgets/api/tickertape.php.
 * 2026-11-17: no price-time label in the strip (the API's t / d fields are ignored).
 * Scrolling pauses on hover / keyboard focus and when the strip is off screen; "reduce motion" visitors get a still strip.
 * 2026-11-10: pause on :focus-visible only (a clicked symbol no longer keeps the strip paused after returning to the tab).
 * 2026-12-06: the API is always quotelinks.com (also for self-hosted / bundled copies of this file); a failed request
 * is tried once more and is not remembered; changing a data-* attribute on the div re-renders the strip;
 * data-theme="auto" follows the system setting while the page is open. No attribute or markup change.
 * 2026-12-12: US indices, opt-in. data-symbols also takes ^GSPC (or ^SPX), ^DJI, ^IXIC, ^NDX, ^VIX; they are
 * shown by name ("S&P 500", "Dow 30", "Nasdaq", "Nasdaq 100", "VIX"). Plain tickers, the default list
 * and every attribute are unchanged. Other "^" codes are ignored, as invalid symbols always were.
 * 2026-12-12: the credit at the right end shows only the Quotelinks link (no "Quotes by" label).
 * 2026-12-12: crypto, opt-in: BTC-USD (Bitcoin) and ETH-USD (Ethereum), shown by name. Plain BTC / ETH stay the ETFs.
 */
(function () {
  'use strict';
  if (window.qlTickertape) { window.qlTickertape.scan(); return; }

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
  var API = BASE + '/widgets/api/tickertape.php';
  var SEL = '.ql-tickertape';
  var ATTRS = ['data-symbols', 'data-size', 'data-theme', 'data-style', 'data-speed'];
  var SPEED = { slow: 30, normal: 50, fast: 80 };     // pixels per second
  // index symbols (2026-12-12): canonical code => label; the API sends the same label as "n"
  var IDX = { GSPC: 'S&P 500', DJI: 'Dow 30', IXIC: 'Nasdaq', NDX: 'Nasdaq 100', VIX: 'VIX' };
  var IDX_ALIAS = { SPX: 'GSPC' };
  var COIN = { 'BTC-USD': 'Bitcoin', 'ETH-USD': 'Ethereum' };   // label before the reply arrives
  var cache = {};

  var CSS = [
    ':host{all:initial;display:block;margin:0}',
    ':host{padding:0!important;border:0!important;background:none!important;box-shadow:none!important;float:none!important}',
    ':host([hidden]){display:none}',
    '.w{container-type:inline-size}',
    '.t{--bg:#fff;--tx:#000;--mu:#6b7280;--ln:#e5e7eb;--ac:#1d4ed8;--up:#047857;--dn:#c2410c;',
    'position:relative;display:flex;align-items:stretch;height:40px;background:var(--bg);color:var(--tx);border-bottom:1px solid var(--ln);box-sizing:border-box;',
    'font:16px/1 -apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,"Helvetica Neue",Arial,sans-serif;overflow:hidden;-webkit-font-smoothing:antialiased;text-align:left}',
    '.t.bx{border:1px solid var(--ln);border-radius:10px}',
    '.t.dk{--bg:#111827;--tx:#f3f4f6;--mu:#9ca3af;--ln:#1f2937;--ac:#60a5fa;--up:#34d399;--dn:#fb923c}',
    '.t.cmp{height:32px;font-size:14px}',
    '*{box-sizing:border-box}',
    '.vp{flex:1;min-width:0;overflow:hidden;position:relative}',
    '.t.run .vp{-webkit-mask-image:linear-gradient(90deg,transparent 0,#000 24px,#000 calc(100% - 24px),transparent 100%);mask-image:linear-gradient(90deg,transparent 0,#000 24px,#000 calc(100% - 24px),transparent 100%)}',
    '.t.still .vp{overflow-x:auto;scrollbar-width:none}.t.still .vp::-webkit-scrollbar{display:none}',
    '.tr{display:flex;width:max-content;height:100%}',
    '.t.run .tr{animation:qltt var(--dur,60s) linear infinite}',
    '.t.run:hover .tr,.t.off .tr{animation-play-state:paused}',
    // Keyboard focus only: a mouse click also focuses the link, and since it opens in a new tab the focus
    // stays after the visitor comes back, which kept the strip paused. Separate rule so browsers without
    // :has() drop only this one and keep hover-pause.
    '.t.run:has(.it:focus-visible) .tr{animation-play-state:paused}',
    '@keyframes qltt{from{transform:translateX(0)}to{transform:translateX(-50%)}}',
    '.it{display:flex;align-items:center;gap:7px;padding:0 16px;height:100%;white-space:nowrap;color:inherit;text-decoration:none;border-right:1px solid var(--ln)}',
    '.t.cmp .it{padding:0 12px;gap:6px}',
    'a.it:hover{background:rgba(127,127,127,.08)}',
    'a.it:focus-visible{outline:2px solid var(--ac);outline-offset:-2px}',
    '.s{font-weight:700}',
    '.p{font-weight:500;font-variant-numeric:tabular-nums}.t.cmp .p{display:none}',
    '.c{font-weight:600;font-variant-numeric:tabular-nums}',
    '.c.u{color:var(--up)}.c.d{color:var(--dn)}.c.f{color:var(--mu)}',
    '.c.u::before{content:"\\25B2\\00A0";font-size:10px}.c.d::before{content:"\\25BC\\00A0";font-size:10px}',
    '.ph{color:var(--mu)}',
    '.na{display:flex;align-items:center;padding:0 16px;color:var(--mu);height:100%}',
    '.by{flex:none;display:flex;align-items:center;gap:4px;padding:0 14px;font-size:11.5px;color:var(--mu);border-left:1px solid var(--ln);background:var(--bg);white-space:nowrap}',
    '@container (max-width:420px){.by{padding:0 10px}}',
    '::slotted(a){color:var(--ac)!important;font-weight:700!important;text-decoration:none!important;font-size:inherit!important;font-family:inherit!important;background:none!important;border:0!important;padding:0!important;margin:0!important;box-shadow:none!important}',
    '::slotted(a:hover){text-decoration:underline!important}',
    '.ow{color:var(--ac);font-weight:700;text-decoration:none}.ow:hover{text-decoration:underline}'
  ].join('');

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }); }
  function num(v, d) { return v.toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d }); }
  function show(s) { return s.replace(/-/g, '.'); }
  function label(e) {                                   // index name, else the ticker as written (BRK.B)
    return e.n || (e.s.charAt(0) === '^' && IDX[e.s.slice(1)]) || COIN[e.s] || show(e.s);
  }
  function norm(list) {
    var out = [];
    (list || '').split(/[\s,;]+/).forEach(function (s) {
      s = s.toUpperCase();
      if (s.charAt(0) === '^') {                          // index: only the known ones
        var c = IDX_ALIAS[s.slice(1)] || s.slice(1);
        s = IDX[c] ? '^' + c : '';
      } else {
        s = s.replace(/\./g, '-');
        if (!/^[A-Z][A-Z0-9\-]{0,9}$/.test(s)) s = '';
      }
      if (s && out.indexOf(s) < 0 && out.length < 20) out.push(s);
    });
    return out;
  }

  function item(e, clone) {
    var h = '<span class="s">' + esc(label(e)) + '</span>';
    if (e.p == null) h += '<span class="p ph">\u2014</span>';
    else {
      var d = e.cp > 0 ? 'u' : e.cp < 0 ? 'd' : 'f', sg = e.cp > 0 ? '+' : '';
      h += '<span class="p">' + num(e.p, Math.abs(e.p) >= 1 ? 2 : 4) + '</span>' +
        (e.cp != null ? '<span class="c ' + d + '">' + sg + num(e.cp, 2) + '%</span>' : '');
    }
    if (!e.u) return '<span class="it">' + h + '</span>';
    return '<a class="it" href="' + esc(BASE + e.u) + '" target="_blank" rel="noopener" title="' + esc(label(e)) + ' quote"' +
      (clone ? ' tabindex="-1" aria-hidden="true"' : '') + '>' + h + '</a>';
  }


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

  function load(syms) {
    var key = syms.join(',');
    if (!cache[key]) {
      cache[key] = getJson(API + (key ? '?symbols=' + encodeURIComponent(key) : ''), function (j) { return j.v === 1 && j.q; }, 1)
        .catch(function () { delete cache[key]; return null; });
    }
    return cache[key];
  }
  function sig(el) { return ATTRS.map(function (a) { return el.getAttribute(a) || ''; }).join('\u0001'); }

  function brandLink(el) {
    for (var i = 0; i < el.children.length; i++) {
      var a = el.children[i], u;
      if (a.tagName !== 'A' || !a.getAttribute('href')) continue;
      try { u = new URL(a.getAttribute('href'), location.href); } catch (e) { continue; }
      if ((/(^|\.)quotelinks\.com$/i.test(u.hostname) || u.origin === BASE)) return a;
    }
    return null;
  }

  function render(el) {
    if (!el.attachShadow) return;
    var sg = sig(el);
    if (el.__qltt) {                                               // rendered: again only when an attribute changed
      if (el.__qlttSig === undefined || el.__qlttSig === sg) return;
      if (el.__qlttOff) { try { el.__qlttOff(); } catch (e) {} }
    }
    el.__qltt = 1; el.__qlttSig = sg;
    var offs = [], dead = false;
    el.__qlttOff = function () { dead = true; offs.forEach(function (f) { try { f(); } catch (e) {} }); };
    var brand = brandLink(el);
    if (brand) brand.setAttribute('slot', 'brand');
    var root = el.shadowRoot || el.attachShadow({ mode: 'open' });
    var syms = norm(el.getAttribute('data-symbols'));
    // nothing usable in data-symbols: the default list is shown, as it always was (kept for existing embeds)
    if (!syms.length && (el.getAttribute('data-symbols') || '').trim() && window.console && console.warn)
      console.warn('Quotelinks ticker tape: no valid US stock / ETF / index / crypto symbol in data-symbols="' + el.getAttribute('data-symbols') + '"; showing the default list.');
    var size = (el.getAttribute('data-size') || '').toLowerCase() === 'compact' ? ' cmp' : '';
    var th = (el.getAttribute('data-theme') || 'light').toLowerCase();
    var mq = th === 'auto' && window.matchMedia ? matchMedia('(prefers-color-scheme: dark)') : null;
    var dark = th === 'dark' || !!(mq && mq.matches);
    var boxed = (el.getAttribute('data-style') || '').toLowerCase() === 'boxed';
    var sp = (el.getAttribute('data-speed') || 'normal').toLowerCase();
    var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
    var pxps = sp === 'still' || reduce ? 0 : (SPEED[sp] || SPEED.normal);
    var cls = function () { return 't still' + size + (dark ? ' dk' : '') + (boxed ? ' bx' : ''); };
    if (mq) {                                                      // data-theme="auto": follow the system setting live
      var onScheme = function () { dark = mq.matches; var tt = root.querySelector('.t'); if (tt) tt.classList.toggle('dk', dark); };
      if (mq.addEventListener) { mq.addEventListener('change', onScheme); offs.push(function () { mq.removeEventListener('change', onScheme); }); }
      else if (mq.addListener) { mq.addListener(onScheme); offs.push(function () { mq.removeListener(onScheme); }); }
    }
    var by = brand ? '<slot name="brand"></slot>' : '<a class="ow" href="' + BASE + '/" target="_blank" rel="noopener">Quotelinks</a>';

    var paint = function (inner) {
      root.innerHTML = '<style>' + CSS + '</style><div class="w"><div class="' + cls() + '" role="region" aria-label="Stock quotes">' +
        '<div class="vp"><div class="tr">' + inner + '</div></div>' +
        '<div class="by">' + by + '</div></div></div>';
    };
    paint(syms.length ? syms.map(function (s) { return item({ s: s }); }).join('') : '<span class="na">Loading quotes\u2026</span>');

    load(syms).then(function (j) {
      if (dead) return;
      if (!j || !j.q.length) { paint('<span class="na">Quotes unavailable</span>'); return; }
      var html = j.q.map(function (e) { return item(e, false); }).join('');
      paint(html);
      var t = root.querySelector('.t'), tr = root.querySelector('.tr'), vp = root.querySelector('.vp');
      var running = false;
      var fit = function () {
        var need = pxps > 0 && tr.scrollWidth / (running ? 2 : 1) > vp.clientWidth + 1;
        if (need === running) return;
        running = need;
        if (need) {
          var w = tr.scrollWidth;
          tr.innerHTML = html + j.q.map(function (e) { return item(e, true); }).join('');
          tr.style.setProperty('--dur', Math.max(8, w / pxps).toFixed(1) + 's');
          t.className = t.className.replace(' still', '') + ' run';
        } else {
          tr.innerHTML = html;
          t.className = t.className.replace(' run', '') + ' still';
        }
      };
      fit();
      if (window.ResizeObserver) {
        var rt = 0, ro = new ResizeObserver(function () { clearTimeout(rt); rt = setTimeout(function () { if (!dead) fit(); }, 150); });
        ro.observe(el); offs.push(function () { clearTimeout(rt); ro.disconnect(); });
      }
      if (window.IntersectionObserver) {
        var io = new IntersectionObserver(function (es) { es.forEach(function (x) { t.classList.toggle('off', !x.isIntersecting); }); });
        io.observe(el); offs.push(function () { io.disconnect(); });
      }
    });
  }

  function scan() {
    var els = document.querySelectorAll(SEL);
    for (var i = 0; i < els.length; i++) render(els[i]);
  }

  window.qlTickertape = { scan: scan, version: 1 };
  scan();
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', scan);
  if (window.MutationObserver) {
    var mt = 0;
    new MutationObserver(function () { clearTimeout(mt); mt = setTimeout(scan, 50); })
      .observe(document.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ATTRS });
  }
})();
