/* Quotelinks widgets: optional auto-height for embedded widget iframes (Fundamentals ...).
   Include once on the host page. It listens for {type:"ql-widget-height", h} messages sent by
   https://www.quotelinks.com/widgets/embed/* and sets the height of the iframe that sent them.
   Without this script the iframe keeps the fixed height from the embed code. If this script loads after a widget
   has already reported its height, it pings the widget iframes so they report again. ASCII only. */
(function () {
  'use strict';
  if (window.__qlWidgetResize) return;
  window.__qlWidgetResize = 1;
  var ORIGINS = { 'https://www.quotelinks.com': 1, 'https://quotelinks.com': 1 };
  window.addEventListener('message', function (e) {
    if (!ORIGINS[e.origin]) return;
    var d = e.data;
    if (!d || d.type !== 'ql-widget-height') return;
    var h = Math.round(+d.h);
    if (!(h > 50 && h < 5000)) return;
    var fr = document.getElementsByTagName('iframe');
    for (var i = 0; i < fr.length; i++) {
      if (fr[i].contentWindow === e.source) { fr[i].style.height = h + 'px'; break; }
    }
  });
  var fr0 = document.getElementsByTagName('iframe');
  for (var j = 0; j < fr0.length; j++) {
    var src = fr0[j].getAttribute('src') || '';
    if (/^(https:\/\/(www\.)?quotelinks\.com)?\/widgets\/embed\//.test(src) && fr0[j].contentWindow) {
      try { fr0[j].contentWindow.postMessage({ type: 'ql-widget-ping' }, '*'); } catch (e) {}
    }
  }
})();
