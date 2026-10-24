import test from "node:test";
import assert from "node:assert/strict";

import { fetchTabdealUsdtIrt } from "./fx/tabdeal.ts";
import { getCurrentUsdTomanRate, resetFxCache } from "./fx/service.ts";
import { computeAllocation } from "./valuation.ts";

const okTrades = (rows) => async () => ({ ok: true, status: 200, json: async () => rows });

test("tabdeal: picks the trade with the greatest actual timestamp, not array order", async () => {
  const { rate } = await fetchTabdealUsdtIrt(
    okTrades([
      { price: "265200", time: 1000, quoteQty: "1" },
      { price: "265400", time: 3000, quoteQty: "999999999" },
      { price: "265300", time: 2000, quoteQty: "2" },
    ]),
  );
  assert.equal(rate.rate, 265400, "uses the newest trade by time");
  assert.equal(rate.observedAt, new Date(3000).toISOString());
});

test("tabdeal: the price field is used; quoteQty is ignored", async () => {
  // A row where quoteQty is nonsensical (≈ qty) must not affect the rate.
  const { rate } = await fetchTabdealUsdtIrt(
    okTrades([{ price: "265386", qty: "8.85", quoteQty: "8.819", time: 5000 }]),
  );
  assert.equal(rate.rate, 265386);
});

test("tabdeal: invalid/missing prices yield a failure, never a rate", async () => {
  const r = await fetchTabdealUsdtIrt(okTrades([{ price: "0", time: 1 }, { price: "abc", time: 2 }]));
  assert.equal(r.rate, null);
  assert.equal(r.failure, "invalid_or_missing_price");
});

test("tabdeal: rate-limit and restricted-location are explicit failures", async () => {
  const limited = await fetchTabdealUsdtIrt(async () => ({ ok: false, status: 429, headers: { get: () => "30" } }));
  assert.equal(limited.failure, "rate_limited_30");
  const restricted = await fetchTabdealUsdtIrt(async () => ({ ok: false, status: 451, headers: { get: () => null } }));
  assert.equal(restricted.failure, "restricted_location_451");
});

test("fx service: a fresh quote is available and not stale", async () => {
  resetFxCache();
  const now = Date.now();
  const result = await getCurrentUsdTomanRate(okTrades([{ price: "265300", time: now - 1000 }]));
  assert.equal(result.available, true);
  assert.equal(result.stale, false);
  assert.equal(result.rate, 265300);
  assert.equal(result.currency, "TOMAN");
});

test("fx service: the ~15s cache avoids duplicate provider calls", async () => {
  resetFxCache();
  let calls = 0;
  const mock = async () => {
    calls += 1;
    return { ok: true, status: 200, json: async () => [{ price: "265300", time: Date.now() - 500 }] };
  };
  await getCurrentUsdTomanRate(mock);
  await getCurrentUsdTomanRate(mock);
  assert.equal(calls, 1);
});

test("fx service: concurrent consumers share one provider call", async () => {
  resetFxCache();
  let calls = 0;
  const mock = async () => {
    calls += 1;
    return { ok: true, status: 200, json: async () => [{ price: "265300", time: Date.now() - 1000 }] };
  };
  const [a, b, c] = await Promise.all([
    getCurrentUsdTomanRate(mock),
    getCurrentUsdTomanRate(mock),
    getCurrentUsdTomanRate(mock),
  ]);
  assert.equal(calls, 1, "a cold burst must not fan out to the provider");
  assert.equal(a.rate, 265300);
  assert.equal(b.rate, 265300);
  assert.equal(c.rate, 265300);
});

test("fx service: an old trade is stale even on a fresh fetch (no fake freshness)", async () => {
  resetFxCache();
  const result = await getCurrentUsdTomanRate(okTrades([{ price: "265300", time: Date.now() - 120_000 }]));
  assert.equal(result.stale, true, "a two-minute-old trade is not Live");
  assert.ok(result.observedAt, "keeps the real observation time internally");
});

test("fx service: with no cache a provider failure is unavailable, never zero/one", async () => {
  resetFxCache();
  const result = await getCurrentUsdTomanRate(async () => {
    throw new Error("offline");
  });
  assert.equal(result.available, false);
  assert.equal(result.rate, null);
  assert.equal(result.failure, "provider_unreachable");
});

test("current valuation: mixed currencies convert once from one shared snapshot", () => {
  const rate = 265_250; // Toman per USD (Tabdeal USDTIRT), 1 USDT = 1 USD
  const result = computeAllocation(
    [
      { assetId: 1, nativeValue: 100, nativeCurrency: "USD" },
      { assetId: 2, nativeValue: 26_525_000, nativeCurrency: "TOMAN" },
    ],
    rate,
  );
  assert.equal(result.totalValueUsd, 200, "100 USD + 26,525,000/265,250 = 100 USD");
  assert.equal(result.totalValueToman, 53_050_000, "200 USD × 265,250");
  assert.equal(result.holdings[0].valueUsd, 100);
  assert.equal(result.holdings[1].valueUsd, 100);
  assert.equal(result.holdings[0].weight, 50);
  assert.equal(result.holdings[1].weight, 50);
});

