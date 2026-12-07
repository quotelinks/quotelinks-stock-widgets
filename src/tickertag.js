/*! Quotelinks Ticker Tag widget v1 | https://www.quotelinks.com/widgets/tickertag.html
 *
 * Inline stock quotes inside running text.
 *
 * Embed (a normal link per ticker; the script is needed once per page):
 *   Shares of <a class="ql-tickertag" href="https://www.quotelinks.com/stocks/aapl.html">AAPL</a> rose after ...
 *   <script src="https://www.quotelinks.com/widgets/tickertag.js" async></script>
 * The script adds the day's change after the link text ("AAPL +1.20%") and a hover card with the price and a
 * one-year line. The link itself stays in the host page as written (light DOM); it is never removed, hidden or
 * changed, and without JavaScript it is a plain link.
 *
 * Cashtags (opt-in): inside any element that has the attribute data-ql-cashtags, "$AAPL" in the text becomes a
 * Ticker Tag automatically: a link to the symbol's overview page (/stocks/{sym}.html, for an ETF /etfs/{sym}.html)
 * around the cashtag, plus the chip. Only symbols quotelinks has are linked; other text is left alone:
 *   <div data-ql-cashtags> I bought more $MSFT and $SPY this week. </div>
 * Links, code, pre, form fields and editable areas are skipped.
 *
 * Attributes on the link, or on the data-ql-cashtags element (frozen contract: never renamed or removed, only
 * optional ones may be added):
 *   data-symbol  ticker (BRK.B or BRK-B); if missing, taken from the link (/stocks/{sym}.html or /etfs/{sym}.html)
 *   data-show    "change" (default: +1.20%) | "price" ($345.87) | "both" ($345.87 +1.20%)
 *   data-theme   "light" (default: colours for a light page) | "dark" | "auto" (follows the system setting)
 *   data-card    "off" = no hover card
 *
 * Data: one request per 20 symbols, once per page load: /widgets/api/tickertape.php (delayed prices during US
 * market hours, the latest close otherwise). The hover card loads /widgets/api/stockcard.php for its symbol the
 * first time it opens. Up to 60 different symbols per page. No cookies, no polling.
 * Tags added later (page builders, infinite scroll) are picked up automatically; window.qlTickertag.scan() also works.
 * ASCII only.
 */
(function () {
  'use strict';
  if (window.qlTickertag) { window.qlTickertag.scan(); return; }

  var script = document.currentScript;
  var BASE = 'https://www.quotelinks.com';
  // The API lives on quotelinks.com; the script's own origin is used only for quotelinks hosts and local development
  // names, so a copy a site serves or bundles itself still calls quotelinks.com (same rule as the other widgets).
  try {
    if (script && script.src) {
      var su = new URL(script.src);
      if (/^https?:$/.test(su.protocol) && /(^|\.)quotelinks\.com$|^localhost$|^127\.0\.0\.1$|\.localhost$|\.test$/i.test(su.hostname)) BASE = su.origin;
    }
  } catch (e) {}
  var TAPE = BASE + '/widgets/api/tickertape.php?symbols=';
  var CARD = BASE + '/widgets/api/stockcard.php?symbol=';
  var SEL = 'a.ql-tickertag', CASH = '[data-ql-cashtags]';
  var ATTRS = ['data-symbol', 'data-show', 'data-theme', 'data-card'];
  var MAX_SYMS = 60, CHUNK = 20;
  var SKIP = { A: 1, SCRIPT: 1, STYLE: 1, CODE: 1, PRE: 1, KBD: 1, SAMP: 1, TEXTAREA: 1, INPUT: 1, SELECT: 1, BUTTON: 1, OPTION: 1, NOSCRIPT: 1, IFRAME: 1, SVG: 1, TITLE: 1 };
  // "$AAPL", "$BRK.B": 1-5 capitals, optional class letter; not part of a longer word, a price ($5) or "$$"
  var CASH_RE = /(^|[^A-Za-z0-9$_&\/.])\$([A-Z]{1,5}(?:[.\-][A-Z])?)(?![A-Za-z0-9$_]|[.\-][A-Za-z0-9])/g;

  var quotes = {};        // symbol -> quote row {s,u,p,ch,cp} | null (not on quotelinks)
  var asked = {};         // symbol -> 1 (requested or queued)
  var meta = {};          // t (unix time of delayed prices) / d (close date) of the newest reply
  var cards = {};         // symbol -> Promise<card data|null>
  var nSyms = 0;

  var MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }); }
  function num(v, d) { return v.toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d }); }
  function price(v) { return num(v, Math.abs(v) >= 1 ? 2 : 4); }
  function show(sym) { return sym.replace(/-/g, '.'); }
  function norm(s) { s = String(s || '').trim().toUpperCase().replace(/\./g, '-'); return /^[A-Z][A-Z0-9\-]{0,9}$/.test(s) ? s : ''; }
  function pct(v) { return (v > 0 ? '+' : v < 0 ? '\u2212' : '') + num(Math.abs(v), 2) + '%'; }
  function dirOf(v) { return v > 0 ? 'u' : v < 0 ? 'd' : 'f'; }
  function day(d) { var m = /^(\d{4})-(\d\d)-(\d\d)$/.exec(d || ''); return m ? MON[+m[2] - 1] + ' ' + (+m[3]) + ', ' + m[1] : ''; }
  function stamp(q) {
    if (q.t) {
      try { return 'Delayed \u00b7 as of ' + new Date(q.t * 1000).toLocaleTimeString('en-US', { timeZone: 'America/New_York', hour: 'numeric', minute: '2-digit' }) + ' ET'; } catch (e) { return ''; }
    }
    return q.d ? 'Close \u00b7 ' + day(q.d) : '';
  }

  // GET JSON. null = a definite "no" (4xx or a reply that fails ok()); network error / 429 / 5xx: one retry after 3 s.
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

  /* ---------- inline chip ---------- */
  var CHIP_CSS = [
    ':host{display:inline!important;margin:0 0 0 .3em!important;padding:0!important;border:0!important;background:none!important;float:none!important;position:static!important;visibility:visible!important;opacity:1!important}',
    '.q{display:inline-block;font:inherit;font-size:.86em;font-weight:600;line-height:1.25;font-variant-numeric:tabular-nums;white-space:nowrap;padding:0 .4em;border-radius:.4em;text-decoration:none;letter-spacing:0;text-transform:none;font-style:normal;vertical-align:baseline}',
    '.q.u{color:#047857;background:rgba(16,185,129,.13)}.q.d{color:#c2410c;background:rgba(249,115,22,.13)}.q.f{color:#4b5563;background:rgba(107,114,128,.13)}',
    '.q.dk.u{color:#34d399;background:rgba(52,211,153,.14)}.q.dk.d{color:#fb923c;background:rgba(251,146,60,.14)}.q.dk.f{color:#d1d5db;background:rgba(156,163,175,.16)}',
    '.p{font-weight:600}.p+.c{margin-left:.35em}'
  ].join('');

  function optOf(el, name, def, allowed) {
    var v = (el.getAttribute(name) || '').toLowerCase();
    if (!v && el.__qlttFrom) v = (el.__qlttFrom.getAttribute(name) || '').toLowerCase();   // cashtag: the container's options
    return allowed.indexOf(v) >= 0 ? v : def;
  }
  var mqDark = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;
  function isDark(el) { var t = optOf(el, 'data-theme', 'light', ['light', 'dark', 'auto']); return t === 'dark' || (t === 'auto' && !!(mqDark && mqDark.matches)); }

  function symbolOf(a) {
    var s = norm(a.getAttribute('data-symbol'));
    if (!s) { var m = /\/(?:stocks|etfs)\/([^\/?#]+)\.html(?:[?#]|$)/i.exec(a.getAttribute('href') || ''); if (m) s = norm(m[1]); }
    return s;
  }
  function sig(a) { return ATTRS.map(function (n) { return a.getAttribute(n) || ''; }).join('\u0001') + '\u0001' + (a.getAttribute('href') || '') + '\u0001' + (isDark(a) ? 1 : 0); }

  function chipHost(a) {
    var h = a.__qlttChip;
    if (h && h.parentNode === a) return h;
    h = document.createElement('span');
    h.setAttribute('data-ql-chip', '');
    if (!h.attachShadow) return null;
    h.attachShadow({ mode: 'open' });
    a.appendChild(h);
    a.__qlttChip = h;
    return h;
  }
  function paintTag(a) {
    var sym = a.__qlttSym, q = quotes[sym];
    if (!q || q.p == null) { if (a.__qlttChip && a.__qlttChip.parentNode === a) a.removeChild(a.__qlttChip); a.__qlttChip = null; return; }
    var h = chipHost(a);
    if (!h) return;
    var mode = optOf(a, 'data-show', 'change', ['change', 'price', 'both']);
    if (q.cp == null && mode === 'change') mode = 'price';          // no change known: show the price instead
    var dir = q.cp == null ? 'f' : dirOf(q.cp);
    var inner = '';
    if (mode !== 'change') inner += '<span class="p">$' + price(q.p) + '</span>';
    if (mode !== 'price' && q.cp != null) inner += '<span class="c">' + pct(q.cp) + '</span>';
    var label = show(sym) + ' $' + price(q.p) + (q.cp != null ? ', ' + (q.cp > 0 ? 'up ' : q.cp < 0 ? 'down ' : '') + num(Math.abs(q.cp), 2) + '% today' : '');
    h.shadowRoot.innerHTML = '<style>' + CHIP_CSS + '</style><span class="q ' + dir + (isDark(a) ? ' dk' : '') + '" role="img" aria-label="' + esc(label) + '">' + inner + '</span>';
  }

  /* ---------- quotes: one request per CHUNK symbols ---------- */
  var queue = [], qt = 0;
  function want(sym) {
    if (asked[sym]) return true;
    if (nSyms >= MAX_SYMS) return false;
    asked[sym] = 1; nSyms++;
    queue.push(sym);
    clearTimeout(qt); qt = setTimeout(flush, 30);
    return true;
  }
  function flush() {
    var all = queue.sort(); queue = [];
    for (var i = 0; i < all.length; i += CHUNK) fetchChunk(all.slice(i, i + CHUNK));
  }
  function fetchChunk(syms) {
    getJson(TAPE + encodeURIComponent(syms.join(',')), function (j) { return j.v === 1 && !j.error && Array.isArray(j.q); }, 1).then(function (j) {
      if (j) {
        if (j.t) meta.t = j.t; else if (j.d) { meta.d = j.d; }
        j.q.forEach(function (r) { if (r && r.s) quotes[r.s] = r; });
      }
      syms.forEach(function (s) { if (!(s in quotes)) quotes[s] = null; });   // not on quotelinks (or bad reply)
      settle();
    }).catch(function () {                                           // network failure: forget, a later scan may retry
      syms.forEach(function (s) { delete asked[s]; nSyms--; });
    });
  }

  /* ---------- cashtags ---------- */
  var pending = [];       // {node, from} text nodes waiting for their symbols' quotes
  function scanCash(root) {
    if (!document.createTreeWalker) return;
    var tw = document.createTreeWalker(root, 4 /* SHOW_TEXT */, null, false), n, list = [];
    while ((n = tw.nextNode())) {
      if (n.__qlttSeen === n.nodeValue || n.nodeValue.indexOf('$') < 0) continue;
      var p = n.parentNode, skip = false;
      for (; p && p !== root.parentNode; p = p.parentNode) {
        if (p.nodeType !== 1) continue;
        if (SKIP[p.nodeName.toUpperCase()] || p.isContentEditable || p.hasAttribute('data-ql-chip') || p.getAttribute('data-ql-cashtags') === 'off') { skip = true; break; }
      }
      if (!skip) list.push(n);
    }
    list.forEach(function (node) {
      node.__qlttSeen = node.nodeValue;
      var m, any = false;
      CASH_RE.lastIndex = 0;
      while ((m = CASH_RE.exec(node.nodeValue))) { var s = norm(m[2]); if (s && want(s)) any = true; }
      if (any) pending.push({ node: node, from: root });
    });
  }
  // replace "$SYM" in a text node by tags, for symbols quotelinks has
  function convert(item) {
    var node = item.node, text = node.nodeValue, par = node.parentNode;
    if (!par || !node.isConnected) return true;
    var m, last = 0, out = [], wait = false;
    CASH_RE.lastIndex = 0;
    while ((m = CASH_RE.exec(text))) {
      var s = norm(m[2]);
      if (!s || !asked[s]) continue;
      if (!(s in quotes)) { wait = true; continue; }
      var q = quotes[s];
      if (!q) continue;
      var at = m.index + m[1].length;
      if (at > last) out.push(document.createTextNode(text.slice(last, at)));
      var a = document.createElement('a');
      a.className = 'ql-tickertag';
      a.href = BASE + q.u;
      a.textContent = '$' + m[2];                                 // the author's own text; only the link is added
      a.__qlttFrom = item.from;
      out.push(a);
      last = at + 1 + m[2].length;
    }
    if (wait) return false;                                         // some symbols still loading: try again later
    if (!out.length) return true;
    if (last < text.length) out.push(document.createTextNode(text.slice(last)));
    var frag = document.createDocumentFragment();
    out.forEach(function (x) { if (x.nodeType === 3) x.__qlttSeen = x.nodeValue; frag.appendChild(x); });
    par.replaceChild(frag, node);
    return true;
  }

  /* ---------- tags ---------- */
  function scanTags() {
    var els = document.querySelectorAll(SEL);
    for (var i = 0; i < els.length; i++) {
      var a = els[i], sg = sig(a);
      if (a.__qlttSig === sg) continue;
      a.__qlttSig = sg;
      var sym = symbolOf(a);
      a.__qlttSym = sym;
      if (!sym || !want(sym)) { paintTag(a); continue; }           // no usable symbol (or over the page limit): no chip
      if (sym in quotes) paintTag(a);
      if (!a.__qlttOn) { a.__qlttOn = 1; bindCard(a); }
    }
  }
  function settle() {
    pending = pending.filter(function (it) { return !convert(it); });
    var els = document.querySelectorAll(SEL);
    for (var i = 0; i < els.length; i++) {
      var a = els[i];
      if (a.__qlttSig === undefined) continue;                      // new (e.g. a converted cashtag): scan() takes it
      if (a.__qlttSym && a.__qlttSym in quotes) paintTag(a);
    }
    scanTags();
  }
  var busy = false;
  function scan() {
    if (busy) return;
    busy = true;
    try {
      var cs = document.querySelectorAll(CASH);
      for (var i = 0; i < cs.length; i++) if (cs[i].getAttribute('data-ql-cashtags') !== 'off') scanCash(cs[i]);
      scanTags();
      if (pending.length) pending = pending.filter(function (it) { return !convert(it); });
      scanTags();
    } finally { busy = false; }
  }

  /* ---------- hover card ---------- */
  var CARD_CSS = [
    ':host{all:initial;position:absolute;z-index:2147483000;top:0;left:0;display:none}',
    '.c{--bg:#fff;--tx:#111827;--mu:#6b7280;--ln:#e5e7eb;--ac:#1d4ed8;--up:#047857;--ups:#ecfdf5;--dn:#c2410c;--dns:#fff4ed;--fl:#f3f4f6;--chip:#eff4ff;--chipb:#c7d7fe;',
    'box-sizing:border-box;width:280px;max-width:calc(100vw - 16px);background:var(--bg);color:var(--tx);border:1px solid var(--ln);border-radius:12px;',
    'font:14px/1.4 -apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,"Helvetica Neue",Arial,sans-serif;box-shadow:0 8px 24px rgba(16,24,40,.16),0 2px 6px rgba(16,24,40,.08);overflow:hidden;text-align:left;-webkit-font-smoothing:antialiased}',
    '.c.dk{--bg:#111827;--tx:#f3f4f6;--mu:#9ca3af;--ln:#1f2937;--ac:#60a5fa;--up:#34d399;--ups:rgba(52,211,153,.12);--dn:#fb923c;--dns:rgba(251,146,60,.12);--fl:rgba(156,163,175,.12);--chip:rgba(96,165,250,.12);--chipb:rgba(96,165,250,.35)}',
    '*{box-sizing:border-box}',
    '.hd{display:flex;gap:10px;align-items:center;padding:12px 14px 0}',
    '.lg{width:32px;height:32px;flex:none;border-radius:8px;background:var(--chip);border:1px solid var(--chipb);color:var(--ac);display:grid;place-items:center;font-weight:700;font-size:11px}',
    '.lg.im{background:#fff;border-color:var(--ln);padding:3px}.lg img{display:block;width:100%;height:100%;object-fit:contain}',
    '.id{min-width:0;flex:1}.sy{font-weight:700;font-size:14px}.ex{font-size:11px;color:var(--mu);font-weight:500;margin-left:5px}',
    '.nm{font-size:12px;color:var(--mu);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
    '.px{display:flex;align-items:baseline;gap:8px;flex-wrap:wrap;padding:8px 14px 0}',
    '.pr{font-size:22px;font-weight:700;letter-spacing:-.02em;font-variant-numeric:tabular-nums}',
    '.ch{font-size:12px;font-weight:600;padding:2px 7px;border-radius:999px;font-variant-numeric:tabular-nums;white-space:nowrap}',
    '.ch.u{color:var(--up);background:var(--ups)}.ch.d{color:var(--dn);background:var(--dns)}.ch.f{color:var(--mu);background:var(--fl)}',
    '.as{font-size:11px;color:var(--mu);padding:2px 14px 0}',
    '.rb{display:flex;justify-content:space-between;font-size:11px;color:var(--mu);padding:8px 14px 0}',
    '.rb b{font-weight:600;font-variant-numeric:tabular-nums}.rb b.u{color:var(--up)}.rb b.d{color:var(--dn)}',
    '.sk{display:block;width:100%;height:52px;margin-top:2px}',
    '.ph{height:10px;border-radius:5px;background:var(--ln);margin:10px 14px 0;width:55%}.ph.w{width:75%;height:22px}',
    '.ft{display:flex;justify-content:space-between;align-items:center;gap:8px;padding:8px 14px;margin-top:8px;border-top:1px solid var(--ln);font-size:12px;color:var(--mu)}',
    '.ft a{color:var(--ac);text-decoration:none;font-weight:600}.ft a:hover{text-decoration:underline}'
  ].join('');

  var pop = null, popFor = null, tShow = 0, tHide = 0;
  function popHost() {
    if (pop && pop.isConnected) return pop;
    pop = document.createElement('div');
    pop.setAttribute('data-ql-chip', '');
    pop.setAttribute('aria-hidden', 'true');                       // the link and the chip label carry the same information
    pop.attachShadow({ mode: 'open' });
    pop.addEventListener('mouseenter', function () { clearTimeout(tHide); });
    pop.addEventListener('mouseleave', hideSoon);
    document.body.appendChild(pop);
    return pop;
  }
  function spark(a, dir) {
    var w = 280, h = 52, p = 3, mn = Math.min.apply(null, a), mx = Math.max.apply(null, a), rg = (mx - mn) || 1;
    var line = a.map(function (v, i) { return (i ? 'L' : 'M') + (i / (a.length - 1) * w).toFixed(1) + ' ' + (p + (1 - (v - mn) / rg) * (h - 2 * p)).toFixed(1); }).join(' ');
    var c = dir === 'u' ? 'var(--up)' : dir === 'd' ? 'var(--dn)' : 'var(--mu)';
    return '<svg class="sk" viewBox="0 0 ' + w + ' ' + h + '" preserveAspectRatio="none" focusable="false">' +
      '<defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="' + c + '" stop-opacity=".18"/><stop offset="1" stop-color="' + c + '" stop-opacity="0"/></linearGradient></defs>' +
      '<path d="' + line + ' L' + w + ' ' + h + ' L0 ' + h + 'Z" fill="url(#g)"/><path d="' + line + '" fill="none" stroke="' + c + '" stroke-width="1.6" vector-effect="non-scaling-stroke" stroke-linejoin="round"/></svg>';
  }
  function numsOk(a, min) { return Array.isArray(a) && a.length >= min && a.every(function (v) { return typeof v === 'number' && isFinite(v); }); }
  function cardHtml(sym, q, c, dark) {
    var d = c || {}, p = d.p != null ? d.p : q.p, cp = d.cp != null ? d.cp : q.cp, ch = d.ch != null ? d.ch : q.ch;
    var dir = cp == null ? 'f' : dirOf(cp), etf = (d.u || q.u || '').indexOf('/etfs/') === 0;
    var logo = d.lg ? '<div class="lg im"><img src="' + esc(BASE + d.lg) + '" alt="" width="26" height="26" decoding="async"></div>'
                    : '<div class="lg">' + esc(sym.replace(/[^A-Z0-9]/g, '').slice(0, 2)) + '</div>';
    var h = '<div class="hd">' + logo + '<div class="id"><div class="sy">' + esc(show(sym)) + (d.ex ? '<span class="ex">' + esc(d.ex) + '</span>' : '') + '</div>' +
      (d.n ? '<div class="nm">' + esc(d.n) + '</div>' : '') + '</div></div>';
    h += '<div class="px"><span class="pr">$' + price(p) + '</span>' + (cp != null ? '<span class="ch ' + dir + '">' +
      (ch != null ? (ch > 0 ? '+' : ch < 0 ? '\u2212' : '') + num(Math.abs(ch), Math.abs(p) >= 1 ? 2 : 4) + ' (' + pct(cp) + ')' : pct(cp)) + '</span>' : '') + '</div>';
    var st = c ? stamp(c) : stamp(meta);
    if (st) h += '<div class="as">' + esc(st) + '</div>';
    if (c === undefined) h += '<div class="ph w"></div><div class="ph"></div>';     // card data still loading
    else if (c) {
      var sr = c.sr || {}, s = numsOk(sr.d, 150) ? sr.d : null, lab = '1 year';
      if (!s && numsOk(sr.d, 40)) { s = sr.d.slice(-63); lab = '3 months'; }
      if (!s && numsOk(c.sp, 5)) { s = c.sp; lab = '1 month'; }
      if (s) {
        var rc = s[0] > 0 ? (s[s.length - 1] / s[0] - 1) * 100 : null, rd = rc == null || Math.abs(rc) < 0.005 ? 'f' : dirOf(rc);
        h += '<div class="rb"><span>' + lab + '</span>' + (rc != null ? '<b class="' + rd + '">' + pct(rc) + '</b>' : '') + '</div>' + spark(s, rd);
      }
    }
    var u = BASE + (d.u || q.u);
    h += '<div class="ft"><a href="' + esc(u) + '" target="_blank" rel="noopener" tabindex="-1">' + esc(show(sym)) + (etf ? ' ETF quote' : ' stock quote') + ' \u2192</a><span>by <a href="' + BASE + '/" target="_blank" rel="noopener" tabindex="-1">Quotelinks</a></span></div>';
    return '<style>' + CARD_CSS + '</style><div class="c' + (dark ? ' dk' : '') + '">' + h + '</div>';
  }
  function place(a) {
    var r = a.getBoundingClientRect(), b = pop.getBoundingClientRect();
    var vw = document.documentElement.clientWidth, vh = window.innerHeight;
    var x = Math.max(8, Math.min(r.left, vw - b.width - 8));
    var below = r.bottom + 6 + b.height <= vh || r.top - 6 - b.height < 0;
    var y = below ? r.bottom + 6 : r.top - 6 - b.height;
    pop.style.left = Math.round(x + window.pageXOffset) + 'px';
    pop.style.top = Math.round(y + window.pageYOffset) + 'px';
  }
  function openCard(a) {
    var sym = a.__qlttSym, q = quotes[sym];
    if (!q || q.p == null || optOf(a, 'data-card', 'on', ['on', 'off']) === 'off') return;
    var h = popHost(), dark = isDark(a);
    popFor = a;
    var draw = function (c) {
      if (popFor !== a) return;
      h.shadowRoot.innerHTML = cardHtml(sym, q, c, dark);
      h.style.display = 'block';
      var img = h.shadowRoot.querySelector('.lg img');
      if (img) img.addEventListener('error', function () { var t = img.parentNode; t.className = 'lg'; t.textContent = sym.replace(/[^A-Z0-9]/g, '').slice(0, 2); });
      place(a);
    };
    draw(undefined);
    if (!cards[sym]) {
      cards[sym] = getJson(CARD + encodeURIComponent(sym), function (j) { return j.v === 1 && !j.error; }, 1)
        .catch(function () { delete cards[sym]; return null; });
    }
    cards[sym].then(function (c) { draw(c || null); });
  }
  function hideNow() { clearTimeout(tShow); clearTimeout(tHide); popFor = null; if (pop) pop.style.display = 'none'; }
  function hideSoon() { clearTimeout(tShow); clearTimeout(tHide); tHide = setTimeout(hideNow, 220); }
  function bindCard(a) {
    a.addEventListener('pointerenter', function (e) {
      if (e.pointerType && e.pointerType !== 'mouse') return;      // touch: the tap follows the link
      clearTimeout(tHide); clearTimeout(tShow);
      tShow = setTimeout(function () { openCard(a); }, popFor ? 60 : 180);
    });
    a.addEventListener('pointerleave', hideSoon);
    a.addEventListener('focus', function () { try { if (!a.matches(':focus-visible')) return; } catch (e) {} clearTimeout(tHide); openCard(a); });
    a.addEventListener('blur', hideSoon);
  }
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && popFor) hideNow(); });
  window.addEventListener('scroll', function () { if (popFor) hideNow(); }, { passive: true, capture: true });
  window.addEventListener('resize', function () { if (popFor) hideNow(); });
  if (mqDark) {
    var onScheme = function () { var els = document.querySelectorAll(SEL); for (var i = 0; i < els.length; i++) els[i].__qlttSig = undefined; hideNow(); scanTags(); };
    if (mqDark.addEventListener) mqDark.addEventListener('change', onScheme); else if (mqDark.addListener) mqDark.addListener(onScheme);
  }

  window.qlTickertag = { scan: scan, version: 1 };
  scan();
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', scan);
  if (window.MutationObserver) {
    var mt = 0;
    new MutationObserver(function (list) {
      for (var i = 0; i < list.length; i++) {                        // our own chip / card changes don't count
        var t = list[i].target;
        if (t && t.nodeType === 1 && t.hasAttribute && t.hasAttribute('data-ql-chip')) continue;
        clearTimeout(mt); mt = setTimeout(scan, 80);
        return;
      }
    }).observe(document.documentElement, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATTRS.concat(['href', 'data-ql-cashtags']) });
  }
})();
