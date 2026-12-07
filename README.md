# Quotelinks Stock Widgets

Free, embeddable stock market widgets for any website or blog: a **Stock Card**, a scrolling **Ticker Tape**, a **Market Movers** table, an interactive **Stock Chart** (candlestick or line), inline **Ticker Tags** for quotes inside your text, and a **Fundamentals** widget with company financials from SEC filings. They cover US stocks and ETFs, with delayed prices during US market hours.

No API key, no sign-up, no build step. Paste two lines of HTML and you're done.

- **Live demos and code generators:** https://www.quotelinks.com/widgets/
- **Data:** [Quotelinks](https://www.quotelinks.com/), with quotes for US-listed stocks and ETFs (delayed 15–20 minutes during market hours; see [Data and terms](#data-and-terms))

<p>
  <img src="docs/stockcard.png" alt="Quotelinks Stock Card widget showing AAPL" width="340">
  <img src="docs/movers.png" alt="Quotelinks Market Movers widget showing top gainers" width="360">
</p>
<p><img src="docs/tickertape.png" alt="Quotelinks Ticker Tape widget" width="720"></p>
<p><img src="docs/stockchart.png" alt="Quotelinks Stock Chart widget showing NVDA candlesticks" width="720"></p>
<p><img src="docs/fundamentals.png" alt="Quotelinks Fundamentals widget showing MSFT revenue, net income, EPS and margins" width="720"></p>

| Widget | What it shows | Generator |
|---|---|---|
| Stock Card | Price, change, day range, 52-week range, market cap, P/E (or net assets and expense ratio for ETFs), and a price chart with 1M / 3M / 1Y / 5Y buttons | [stockcard.html](https://www.quotelinks.com/widgets/stockcard.html) |
| Ticker Tape | A scrolling strip of up to 20 symbols with price and % change | [tickertape.html](https://www.quotelinks.com/widgets/tickertape.html) |
| Market Movers | Top gainers, losers and most active, for stocks or ETFs | [movers.html](https://www.quotelinks.com/widgets/movers.html) |
| Stock Chart | Interactive candlestick or line chart with volume, 1M to 5Y and Max, the change over the range, and a tooltip for any day | [stockchart.html](https://www.quotelinks.com/widgets/stockchart.html) |
| Ticker Tag | The day's change right after a ticker inside your text (`AAPL +1.20%`), with a quote card on hover; links or `$TICKER` cashtags | [tickertag.html](https://www.quotelinks.com/widgets/tickertag.html) |
| Fundamentals | Revenue and net income bars, revenue growth, diluted EPS and gross, operating and net margins for 5 fiscal years or 8 quarters | [fundamentals.html](https://www.quotelinks.com/widgets/fundamentals.html) |

---

## Quick start

### Stock Card

```html
<div class="ql-stockcard" data-symbol="AAPL" data-size="full" data-theme="light">
  <a href="https://www.quotelinks.com/stocks/aapl.html">AAPL stock quote</a> by
  <a href="https://www.quotelinks.com/">Quotelinks</a>
</div>
<script src="https://www.quotelinks.com/widgets/stockcard.js" async></script>
```

| Attribute | Values |
|---|---|
| `data-symbol` | Ticker, e.g. `AAPL`, `SPY`, `BRK.B` (or `BRK-B`). If omitted, it's taken from the first link. |
| `data-size` | `full` (default) or `compact` |
| `data-theme` | `light` (default), `dark` or `auto` (follows the visitor's system setting) |
| `data-range` | `1m`, `3m`, `1y` (default) or `5y`: the chart range the full card opens with. Visitors can switch. |

For an ETF, link to `/etfs/<symbol>.html` instead of `/stocks/<symbol>.html`.

### Ticker Tape

```html
<div class="ql-tickertape" data-symbols="AAPL,MSFT,NVDA,AMZN,SPY,QQQ" data-theme="light">
  Stock quotes by <a href="https://www.quotelinks.com/">Quotelinks</a>
</div>
<script src="https://www.quotelinks.com/widgets/tickertape.js" async></script>
```

| Attribute | Values |
|---|---|
| `data-symbols` | Comma-separated tickers, up to 20. If omitted, it shows the largest US stocks plus SPY and QQQ. |
| `data-size` | `regular` (default: symbol, price, change) or `compact` (symbol, change) |
| `data-theme` | `light` (default), `dark` or `auto` |
| `data-style` | `boxed` (rounded border, for use inside a page). If omitted, it's a full-width strip. |
| `data-speed` | `slow`, `normal` (default), `fast` or `still` (no scrolling; swipe to see more) |

### Market Movers

```html
<div class="ql-movers" data-market="stocks" data-rows="5" data-theme="light">
  <a href="https://www.quotelinks.com/stocks.html">US stock movers</a> by
  <a href="https://www.quotelinks.com/">Quotelinks</a>
</div>
<script src="https://www.quotelinks.com/widgets/movers.js" async></script>
```

| Attribute | Values |
|---|---|
| `data-market` | `stocks` (default) or `etfs`. For ETFs, link to `https://www.quotelinks.com/etfs.html` ("US ETF movers"). |
| `data-rows` | `5` (default) or `10` |
| `data-tab` | `gainers` (default), `losers` or `active`: the list shown first |
| `data-size` | `compact` (no company names), or omit |
| `data-theme` | `light` (default), `dark` or `auto` |

The lists cover US stocks with a price of at least $1 and a market cap of at least $300M, and ETFs with net assets of at least $100M. Leveraged and inverse ETFs are left out of gainers and losers.

### Stock Chart

```html
<div class="ql-stockchart" data-symbol="NVDA" data-type="candles" data-range="1y" data-size="full" data-theme="light">
  <a href="https://www.quotelinks.com/stocks/nvda.html">NVDA stock chart</a> by
  <a href="https://www.quotelinks.com/">Quotelinks</a>
</div>
<script src="https://www.quotelinks.com/widgets/stockchart.js" async></script>
```

| Attribute | Values |
|---|---|
| `data-symbol` | Ticker, e.g. `NVDA`, `SPY`, `BRK.B` (or `BRK-B`). If omitted, it's taken from the first link. |
| `data-type` | `candles` (default) or `line`: the chart type shown first. Visitors can switch with the Line / Candles buttons. |
| `data-range` | `1m`, `3m`, `6m`, `ytd`, `1y` (default), `5y` or `max`: the range shown first. Visitors can switch. |
| `data-size` | `full` (default, up to 720 px wide) or `compact` (up to 320 px; no YTD button) |
| `data-theme` | `light` (default), `dark` or `auto` |

Candles are daily while they fit, then weekly or monthly, with volume bars underneath. History covers about five years for stocks and about ten years for ETFs. For an ETF, link to `/etfs/<symbol>.html` ("SPY ETF chart").

### Ticker Tag

Write each ticker as a normal link with the class `ql-tickertag`; the script adds the quote after the link text:

```html
Shares of <a class="ql-tickertag" href="https://www.quotelinks.com/stocks/aapl.html">AAPL</a> and
<a class="ql-tickertag" href="https://www.quotelinks.com/stocks/msft.html">Microsoft</a> moved today.

<script src="https://www.quotelinks.com/widgets/tickertag.js" async></script>
```

Or mark a block with `data-ql-cashtags` and every `$TICKER` cashtag in it becomes a tag, linked to that symbol's page:

```html
<div data-ql-cashtags>
  <p>I added to $MSFT and $SPY this week and sold half of my $NVDA.</p>
</div>
```

| Attribute | Values |
|---|---|
| `data-show` | `change` (default: `+1.20%`), `price` (`$345.87`) or `both` |
| `data-theme` | `light` (default), `dark` or `auto`: colours for a light or dark page background |
| `data-card` | `off` turns the hover card off |
| `data-symbol` | Ticker, only needed when the link doesn't point to the symbol's Quotelinks page |
| `data-ql-cashtags` | On a container: tag every cashtag inside it. `data-ql-cashtags="off"` on a part leaves it out. |

Put the options on a link, or on the `data-ql-cashtags` element for all cashtags in it. For an ETF, link to `/etfs/<symbol>.html`. Only symbols Quotelinks covers are tagged, so prices like `$5` and unknown tickers stay plain text; links, code blocks and form fields are skipped. Up to 60 different symbols per page.

### Fundamentals

This one is an `<iframe>` embed, with the credit line under the frame:

```html
<iframe src="https://www.quotelinks.com/widgets/embed/fundamentals.html?symbol=MSFT&amp;page=1" title="MSFT financials" loading="lazy"
  style="display:block;width:100%;max-width:760px;height:560px;border:0"></iframe>
<p style="max-width:760px;margin:6px 0 0;font-size:13px"><a href="https://www.quotelinks.com/stocks/msft.html">MSFT stock financials</a> by
  <a href="https://www.quotelinks.com/">Quotelinks</a></p>
<script src="https://www.quotelinks.com/widgets/resize.js" async></script>
```

| URL parameter | Values |
|---|---|
| `symbol` | Ticker of a company that files financial statements with the SEC, e.g. `MSFT`, `JPM`, `BRK.B` (or `BRK-B`) |
| `size` | `full` (default: 5 fiscal years or 8 quarters, up to 760 px wide) or `compact` (the latest 4 periods, up to 400 px; use `max-width:400px;height:510px`) |
| `period` | `annual` (default) or `quarterly`: the view shown first. Visitors can switch. |
| `theme` | `light` (default), `dark` or `auto` |
| `page` | `1` adds a "Full financials" link inside the widget. Use it only for stocks that have a page on quotelinks.com; the [generator](https://www.quotelinks.com/widgets/fundamentals.html) sets it for you. |
| `name` | Optional company name to show instead of the SEC registrant name |

The figures come from 10-K and 10-Q filings. Banks and insurers that report no revenue line show net income and EPS only; ETFs and funds are not covered. `resize.js` is optional: it fits the frame's height to the widget, and without it the frame keeps the height in the `style`. For a stock without a Quotelinks page, link the credit line to `https://www.quotelinks.com/widgets/fundamentals.html` ("Financials widget").

---

## Features

- **Lightweight:** each script is about 5 KB gzipped (the Stock Chart about 11 KB), has no dependencies, and makes one JSON request per widget, once per page load.
- **Isolated styling:** rendering happens inside a Shadow DOM (an iframe for Fundamentals), so your CSS and the widget's CSS never clash.
- **Light, dark and auto themes**, and responsive layouts that work from about 240–300 px wide.
- **Accessible:** keyboard-navigable tabs, the ticker pauses on hover or keyboard focus, it respects "reduce motion", and the chart can be read with the arrow keys.
- **Several widgets per page:** load each script once and add as many `<div>`s as you like. Widgets added later by page builders are picked up automatically, or you can call `qlStockcard.scan()`, `qlTickertape.scan()`, `qlMovers.scan()`, `qlStockchart.scan()` or `qlTickertag.scan()`.
- **Stable embed contract:** script URLs and attributes are never renamed or removed, so an embed keeps working indefinitely.

## Platforms

These work anywhere you can paste HTML:

- **WordPress:** use a *Custom HTML* block.
- **Blogger:** use an *HTML/JavaScript* gadget.
- **Wix / Squarespace / Webflow:** use an *Embed code* element.
- **Ghost:** use an *HTML* card.
- Plain HTML, React (via `dangerouslySetInnerHTML` or an effect that appends the script), Vue, Hugo, Jekyll and similar.

## Examples

The [`examples/`](examples/) folder has ready-to-open HTML pages:

- [`examples/index.html`](examples/index.html): all five widgets on one page
- [`examples/tickertag.html`](examples/tickertag.html): Ticker Tags as links and as cashtags, light and dark
- [`examples/fundamentals.html`](examples/fundamentals.html): the Fundamentals widget in full, compact and dark variants
- [`examples/dark-theme.html`](examples/dark-theme.html): dark theme on a dark page
- [`examples/blog-sidebar.html`](examples/blog-sidebar.html): a typical blog layout with a sidebar card and a movers table

Open any of them straight from disk; no server is needed.

## Source

[`src/`](src/) contains readable copies of the widget scripts, for review and transparency. Always embed the hosted versions from `https://www.quotelinks.com/widgets/`, because those receive fixes and keep working with the data API.

## Data and terms

- Quotes are **delayed**, not real-time. During US market hours the Stock Card, Ticker Tape and Stock Chart show prices delayed 15 to 20 minutes, refreshed on the server every 5 minutes; the widgets load them once when the page opens and do not update while it stays open. Outside market hours they show the last close.
- Market Movers uses end-of-day data (the last close), refreshed after each US trading session.
- Fundamentals shows figures from companies' SEC filings (10-K and 10-Q), not market prices.
- They are provided for information only and are **not investment advice**.
- Please keep the credit links inside each `<div>` (for Fundamentals, the credit line under the frame). They are shown in the widget footer, and if a symbol is missing, the widget uses them to work out which one to show.

## License

The code in this repository is released under the [MIT License](LICENSE). Market data served by quotelinks.com is not covered by this license.

---

Made by [Quotelinks](https://www.quotelinks.com/), which offers free stock quotes, a [stock screener](https://www.quotelinks.com/stockmarketscreener.html) and charts for US stocks and ETFs.
