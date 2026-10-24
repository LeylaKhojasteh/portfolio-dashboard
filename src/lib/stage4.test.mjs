import test from "node:test";
import assert from "node:assert/strict";

import { parseNewAssetInput, parseNewValuationInput } from "./asset-valuation-contract.ts";
import { resolveInstrument } from "./quotes/instruments.ts";
import { fetchQuotes } from "./quotes/coingecko.ts";
import { getQuotes, resetQuoteCache } from "./quotes/service.ts";
import { computeDailyFlows } from "./performance-core.ts";

function statusOf(fn) {
  try {
    fn();
  } catch (error) {
    return error.status ?? 0;
  }
  return undefined;
}

// ---------------------------------------------------------------------------
// Asset valuation contract
// ---------------------------------------------------------------------------

test("asset: a valid manual valuation parses; an explicit zero is allowed", () => {
  const zero = parseNewAssetInput({
    name: "Test",
    type: "crypto",
    location: "Wallet",
    value: "0",
    currency: "USD",
    valuationDate: "2026-10-05",
  });
  assert.equal(zero.value, "0");
  assert.equal(zero.currency, "USD");
  assert.equal(zero.valuationDate.toISOString().slice(0, 10), "2026-10-05");
});

test("asset: a missing value is rejected (not replaced by zero)", () => {
  assert.equal(statusOf(() => parseNewAssetInput({ name: "x", type: "t", location: "l", currency: "USD", valuationDate: "2026-10-05" })), 400);
});

test("asset: IRR is not accepted as a valuation currency", () => {
  assert.equal(statusOf(() => parseNewAssetInput({ name: "x", type: "t", location: "l", value: "1", currency: "IRR", valuationDate: "2026-10-05" })), 400);
});

test("asset: bad dates and excess precision are rejected", () => {
  assert.equal(statusOf(() => parseNewValuationInput({ value: "1", valuationDate: "2026-13-40" })), 400);
  assert.equal(statusOf(() => parseNewValuationInput({ value: "1.123456789", valuationDate: "2026-10-05" })), 400);
});

// ---------------------------------------------------------------------------
// Quote mapping + provider parsing
// ---------------------------------------------------------------------------

test("quotes: instruments resolve by stable slug; unknown stays unsupported", () => {
  assert.equal(resolveInstrument("bitcoin")?.providerId, "bitcoin");
  assert.equal(resolveInstrument("BITCOIN")?.symbol, "BTC");
  assert.equal(resolveInstrument("not-a-real-asset"), null);
});

test("quotes: provider parsing keeps valid prices and rejects invalid ones", async () => {
  const mock = async () => ({
    ok: true,
    status: 200,
    json: async () => ({
      bitcoin: { usd: 85520, last_updated_at: 1791321660, usd_24h_change: -1.25 },
      ethereum: { usd: 0 },
    }),
  });

  const { quotes, failures } = await fetchQuotes(
    [resolveInstrument("bitcoin"), resolveInstrument("ethereum")],
    mock,
  );
  assert.equal(quotes.length, 1);
  assert.equal(quotes[0].price, 85520);
  assert.equal(quotes[0].change24h, -1.25);
  assert.equal(quotes[0].currency, "USD");
  assert.equal(quotes[0].unit, "1 BTC");
  assert.ok(quotes[0].observedAt && quotes[0].fetchedAt && quotes[0].observedAt !== quotes[0].fetchedAt);
  assert.equal(failures.length, 1);
  assert.equal(failures[0].instrumentId, "ethereum");
});

test("quotes: an invalid 24h change is null, never zero", async () => {
  const mock = async () => ({
    ok: true,
    status: 200,
    json: async () => ({ bitcoin: { usd: 100, usd_24h_change: "n/a" } }),
  });
  const { quotes } = await fetchQuotes([resolveInstrument("bitcoin")], mock);
  assert.equal(quotes[0].change24h, null);
});

test("quotes: a provider error yields failures, never a zero price", async () => {
  const mock = async () => ({ ok: false, status: 429, json: async () => ({}) });
  const { quotes, failures } = await fetchQuotes([resolveInstrument("bitcoin")], mock);
  assert.equal(quotes.length, 0);
  assert.equal(failures[0].reason, "provider_http_429");
});

test("quotes: the shared cache avoids duplicate provider calls within the TTL", async () => {
  resetQuoteCache();
  let calls = 0;
  const mock = async () => {
    calls += 1;
    return { ok: true, status: 200, json: async () => ({ bitcoin: { usd: 1, last_updated_at: 1 } }) };
  };
  await getQuotes({ slugs: ["bitcoin"] }, mock);
  await getQuotes({ slugs: ["bitcoin"] }, mock);
  assert.equal(calls, 1, "second call served from cache");
});

test("quotes: concurrent identical requests share one provider call", async () => {
  resetQuoteCache();
  let calls = 0;
  const mock = async () => {
    calls += 1;
    return { ok: true, status: 200, json: async () => ({ bitcoin: { usd: 101, last_updated_at: 1 } }) };
  };
  const [a, b] = await Promise.all([
    getQuotes({ slugs: ["bitcoin"] }, mock),
    getQuotes({ slugs: ["bitcoin"] }, mock),
  ]);
  assert.equal(calls, 1, "one instrument set must produce one provider call");
  assert.equal(a.quotes[0].price, 101);
  assert.equal(b.quotes[0].price, 101);
});

test("quotes: an unsupported slug is reported and never given another asset's price", async () => {
  resetQuoteCache();
  const { quotes, failures } = await getQuotes({ slugs: ["dogecoin"] }, async () => {
    throw new Error("should not be called");
  });
  assert.equal(quotes.length, 0);
  assert.equal(failures[0].reason, "unsupported_instrument");
});

test("binance: prices are denominated in USDT with observedAt=null (no invented timestamp)", async () => {
  resetQuoteCache();
  const calls = [];
  const mock = async (url) => {
    calls.push(url);
    return {
      ok: true,
      status: 200,
      json: async () => [
        { symbol: "BTCUSDT", lastPrice: "85000.10", priceChangePercent: "-1.20" },
        { symbol: "SUIUSDT", lastPrice: "2.3400", priceChangePercent: "3.50" },
      ],
    };
  };
  const { quotes, failures } = await getQuotes({ binanceSymbols: ["BTCUSDT", "SUIUSDT"] }, mock);
  assert.equal(failures.length, 0);
  const btc = quotes.find((q) => q.instrumentId === "BTCUSDT");
  assert.equal(btc.currency, "USDT");
  assert.equal(btc.unit, "1 BTC");
  assert.equal(btc.change24h, -1.2);
  assert.equal(btc.observedAt, null);
  assert.ok(btc.fetchedAt);
  assert.ok(calls[0].includes("ticker/24hr"));
});

test("binance: the batched request deduplicates symbols", async () => {
  resetQuoteCache();
  let calls = 0;
  const mock = async () => {
    calls += 1;
    return { ok: true, status: 200, json: async () => [{ symbol: "BTCUSDT", lastPrice: "1" }] };
  };
  await getQuotes({ binanceSymbols: ["BTCUSDT", "BTCUSDT", "btcusdt"] }, mock);
  assert.equal(calls, 1, "one batched call for duplicate symbols");
});

test("binance: 451/rate-limit yields failures with no fabricated price", async () => {
  resetQuoteCache();
  const restricted = async () => ({ ok: false, status: 451, headers: { get: () => null }, json: async () => ({}) });
  const r1 = await getQuotes({ binanceSymbols: ["BTCUSDT"] }, restricted);
  assert.equal(r1.quotes.length, 0);
  assert.equal(r1.failures[0].reason, "restricted_location_451");

  resetQuoteCache();
  const limited = async () => ({ ok: false, status: 429, headers: { get: () => "30" }, json: async () => ({}) });
  const r2 = await getQuotes({ binanceSymbols: ["ETHUSDT"] }, limited);
  assert.equal(r2.failures[0].reason, "rate_limited_30");
});

// ---------------------------------------------------------------------------
// Flow classification for NEW transactions
// ---------------------------------------------------------------------------

const at = (d) => new Date(`${d}T00:00:00Z`);

test("flows: a NEW internal BUY is not an external contribution", () => {
  const { flows, unknownFlowDates } = computeDailyFlows(
    [{ transactionType: "BUY", quantity: 1, pricePerUnit: 10, fee: 0, transactionDate: at("2026-10-05"), groupId: null, nativeCurrency: "USD", priceCurrency: "USD", isExternal: false, quantityKind: "in-kind" }],
    () => 219000,
  );
  assert.deepEqual(flows, []);
  assert.deepEqual(unknownFlowDates, []);
});

test("flows: a NEW in-kind DEPOSIT is a known inflow (quantity × price)", () => {
  const { flows, unknownFlowDates } = computeDailyFlows(
    [{ transactionType: "DEPOSIT", quantity: 5, pricePerUnit: 200, fee: 0, transactionDate: at("2026-10-06"), groupId: null, nativeCurrency: "USD", priceCurrency: "USD", isExternal: true, quantityKind: "in-kind" }],
    () => 219000,
  );
  assert.equal(flows.length, 1);
  assert.equal(flows[0].flowUsd, 1000);
  assert.deepEqual(unknownFlowDates, []);
});

test("flows: a NEW cash DEPOSIT is a known inflow without a unit price", () => {
  const { flows, unknownFlowDates } = computeDailyFlows(
    [{ transactionType: "DEPOSIT", quantity: 1500, pricePerUnit: null, fee: 0, transactionDate: at("2026-10-07"), groupId: null, nativeCurrency: "USD", priceCurrency: "TOMAN", isExternal: true, quantityKind: "cash" }],
    () => 219000,
  );
  assert.equal(flows.length, 1);
  assert.ok(Math.abs(flows[0].flowUsd - 1500 / 219000) < 1e-9);
  assert.deepEqual(unknownFlowDates, []);
});

test("flows: a NEW cash WITHDRAW is a known outflow", () => {
  const { flows } = computeDailyFlows(
    [{ transactionType: "WITHDRAW", quantity: 200, pricePerUnit: null, fee: 0, transactionDate: at("2026-10-08"), groupId: null, nativeCurrency: "USD", priceCurrency: "USD", isExternal: true, quantityKind: "cash" }],
    () => 219000,
  );
  assert.equal(flows.length, 1);
  assert.equal(flows[0].flowUsd, -200);
});

test("flows: a cash WITHDRAW — money quantity, negative external principal", () => {
  const { flows } = computeDailyFlows(
    [{ transactionType: "WITHDRAW", quantity: 4_000_000, pricePerUnit: 20_000_000, fee: 0, transactionDate: at("2026-08-20"), groupId: null, nativeCurrency: "TOMAN", priceCurrency: "TOMAN", isExternal: true, quantityKind: "cash" }],
    () => 190_000,
  );
  assert.equal(flows.length, 1);
  assert.ok(Math.abs(flows[0].flowUsd - -4_000_000 / 190_000) < 1e-9, "amount is money, not quantity×price");
});

test("flows: an external row with no amount currency stays unknown", () => {
  const { flows, unknownFlowDates } = computeDailyFlows(
    [{ transactionType: "DEPOSIT", quantity: 200, pricePerUnit: null, fee: 0, transactionDate: at("2026-10-09"), groupId: null, nativeCurrency: "USD", priceCurrency: null, isExternal: true, quantityKind: "cash" }],
    () => 219000,
  );
  assert.deepEqual(flows, []);
  assert.deepEqual(unknownFlowDates, ["2026-10-09"]);
});

test("flows: a LEGACY deposit keeps its previous reading", () => {
  const { flows } = computeDailyFlows(
    [{ transactionType: "DEPOSIT", quantity: 30, pricePerUnit: null, fee: 0, transactionDate: at("2026-08-30"), groupId: null, nativeCurrency: "USD", isExternal: null }],
    () => 219000,
  );
  assert.equal(flows.length, 1);
  assert.equal(flows[0].flowUsd, 30);
});

test("flows: an external USDT deposit is +units USD under USDT parity", () => {
  const { flows } = computeDailyFlows(
    [{ transactionType: "DEPOSIT", quantity: 30, pricePerUnit: null, fee: 0, transactionDate: at("2026-08-30"), groupId: null, nativeCurrency: "USD", priceCurrency: "USD", isExternal: true, quantityKind: "in-kind", isUsdt: true }],
    () => 190_000,
  );
  assert.equal(flows.length, 1);
  assert.equal(flows[0].flowUsd, 30);
});

test("flows: a cash withdrawal in TOMAN is negative external principal (historical FX)", () => {
  const { flows } = computeDailyFlows(
    [{ transactionType: "WITHDRAW", quantity: 2_500_000, pricePerUnit: null, fee: 0, transactionDate: at("2026-09-21"), groupId: null, nativeCurrency: "TOMAN", priceCurrency: "TOMAN", isExternal: true, quantityKind: "cash" }],
    () => 190_000,
  );
  assert.equal(flows.length, 1);
  assert.ok(Math.abs(flows[0].flowUsd - -2_500_000 / 190_000) < 1e-9);
});

test("flows: internal USDT sale is not an external contribution", () => {
  const { flows } = computeDailyFlows(
    [{ transactionType: "SELL", quantity: 100, pricePerUnit: null, fee: 0, transactionDate: at("2026-08-22"), groupId: 1, nativeCurrency: "USD", priceCurrency: "USD", isExternal: false, quantityKind: "in-kind", isUsdt: true }],
    () => 190_000,
  );
  assert.deepEqual(flows, []);
});

test("flows: a non-USDT USD asset with no price stays unknown, not parity", () => {
  const { flows, unknownFlowDates } = computeDailyFlows(
    [{ transactionType: "DEPOSIT", quantity: 100, pricePerUnit: null, fee: 0, transactionDate: at("2026-10-10"), groupId: null, nativeCurrency: "USD", priceCurrency: "USD", isExternal: true, quantityKind: "in-kind", isUsdt: false }],
    () => 190_000,
  );
  assert.deepEqual(flows, []);
  assert.deepEqual(unknownFlowDates, ["2026-10-10"]);
});
