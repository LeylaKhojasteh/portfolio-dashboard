# Live market quotes (contract and reliability)

Server-side only. Public quote data may be shared; no API keys are used for the
implemented source and no secret ever reaches the browser.

## Implemented sources

- **CoinGecko** `/simple/price` (no key) for the curated slugs
  (BTC/ETH/USDT/SUI/TON/TAO), quoted in **USD**, with provider observation time
  and the provider's 24h change (`include_24hr_change=true` → `usd_24h_change`).
- **Binance** `data-api.binance.vision` `/api/v3/ticker/24hr` (no key) for
  assets with an explicit **Binance spot symbol** (`assets.quote_symbol`, e.g.
  `BTCUSDT`). Quotes are denominated in **USDT** (not USD) and carry
  `lastPrice` plus the provider's `priceChangePercent`; this endpoint supplies
  **no observation timestamp**, so `observedAt = null` and only retrieval time
  (`fetchedAt`) is shown. `exchangeInfo` (`symbolStatus=TRADING`, `SPOT`,
  quote `USDT`) backs the optional instrument search at `/api/instruments`.
  A BTCUSDT quote is quoted in USDT — USDT itself has no `USDTUSDT` market and
  keeps its CoinGecko USD quote (or "unavailable").

## Freshness and refresh

- A quote is **fresh for 15 seconds**; within that window it is served from the
  shared server cache. The Assets page **polls every ~15 seconds while visible**
  and refreshes when the tab becomes visible again; polling pauses while hidden,
  timers are cleared on unmount/portfolio change, and late responses are ignored.
- After a provider failure a cached quote is shown as `stale` with its original
  timestamps; without cache it is `unavailable`. Failures never become zero and
  providers/currencies are never silently swapped.

## Reachability (measured)

From the current environment `data-api.binance.vision` returns **HTTP 451
(restricted location)** and `api.binance.com`/`api1..4` are unreachable; the
route surfaces this as `restricted_location_451` per symbol. CoinGecko remains
reachable and is used for the curated assets. Binance is expected to work only
from networks where it is not geo-restricted; Vercel reachability was **not**
tested and is not claimed.


## Quote contract

Each quote carries: `instrumentId`, `symbol`, `provider`, `price`, `change24h`,
`currency`, `unit`, `source`, `observedAt` (provider observation time),
`fetchedAt`, `stale`. `change24h` is a **percentage** of the instrument's own
price over the provider's 24h window; it is `null` when the provider does not
supply a usable value. It is never inferred from recorded holdings, which are
monetary values rather than unit quantities. `observedAt` and `fetchedAt` are
distinct and are never conflated with recorded valuation dates or FX dates.

## Freshness policy (documented, not implicit)

- A quote is **fresh for 60 seconds** after fetch; within that window it is
  served from a shared in-memory cache to avoid duplicate provider calls.
- After a provider failure a previously cached quote may be shown as
  **`stale: true`** with its original timestamps. It is never relabelled fresh
  and never replaced with zero.
- Invalid/non-finite/non-positive prices are rejected and reported as
  `invalid_or_missing_price`.

## Failure handling (independent)

Unsupported instruments, provider HTTP errors, timeouts and invalid responses
are returned per-instrument in `failures`; one source failing does not block
others. Example: `GET /api/quotes?symbols=bitcoin,unknowncoin` returns real BTC
quotes and an `unsupported_instrument` failure for `unknowncoin`.

## Unavailable sources (exact blockers)

- **USD/Toman** live rate: no documented, accessible free provider wired;
  the recorded `market_indicators` row remains the only rate source.
- **Iranian gold / coins (طلا، نیمسکه، تمامسکه)**: no documented public API;
  a global gold quote would not represent the local retail price, so it is not
  substituted. Requires a licensed local data source.
- **Iranian stocks (بورس)**: no documented public API integrated.
- **Public crypto sources for more assets**: add explicit instrument mappings
  only when a stable provider id is confirmed.

## Where live quotes are displayed

**Assets page → "Live unit price" column** (`/assets`). For each asset whose name
is in the explicit curated map (BTC/بیت کوین → bitcoin, ETH → ethereum,
USDT/تتر → tether, SUI → sui, TON → toncoin, TAO → bittensor) it shows the unit
price in USD plus the provider observation date, with `stale` / `unavailable`
status. Unmatched assets show "—"; a failed quote shows "unavailable" (never
zero). Quoted prices are shown **next to** the recorded valuation, never
multiplied into it, and the recorded totals/allocation are unchanged.

**Dashboard → Assets card → "24H Price" column**. The same explicit mapping
drives it (an asset `quote_symbol` wins, otherwise the curated name map). It
shows the instrument's price change for the last 24h as a signed percentage,
using the shared quote poller (no extra provider call). Assets without a quote
mapping, and failed quotes, show "—". This is **market price change**, not the
24h change of the user's holding value; the recorded holdings remain monetary
values and are never re-priced by a quote.


## Not done on purpose (no fabrication)

Quotes are **not** multiplied into recorded monetary holdings, quantities are
**not** inferred from prices, and no dashboard KPI is relabelled as a live
portfolio value. Binding a quote to an asset requires an explicit per-asset
instrument mapping (an additive field) plus a trustworthy quantity — both are
future work, so recorded valuation totals stay exactly as recorded.
