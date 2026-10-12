import test from "node:test";
import assert from "node:assert/strict";

import { parseNewTransactionInput, divideDecimals } from "./transaction-contract.ts";
import { computeTransactionValue } from "./transaction-value.ts";

function statusOf(fn) {
  try {
    fn();
  } catch (error) {
    return error.status ?? 0;
  }
  return undefined;
}

test("contract: BUY derives units = monetaryAmount / unitPrice", () => {
  const n = parseNewTransactionInput({
    type: "BUY",
    assetId: 5,
    monetaryAmount: "100",
    unitPrice: "50",
    currency: "USD",
    date: "2026-10-01",
  });
  assert.equal(n.monetaryAmount, "100");
  assert.equal(n.unitPrice, "50");
  assert.equal(n.units, "2");
});

test("contract: Toman amount / unit price division is exact", () => {
  const n = parseNewTransactionInput({
    type: "SELL",
    assetId: 5,
    monetaryAmount: "26525000",
    unitPrice: "265250",
    currency: "TOMAN",
    date: "2026-10-01",
  });
  assert.equal(n.units, "100");
});

test("divideDecimals: exact, rounded half-up, and no silent zero", () => {
  assert.equal(divideDecimals("100", "50"), "2");
  assert.equal(divideDecimals("1", "3"), "0.33333333");
  assert.equal(divideDecimals("2", "3"), "0.66666667", "half-up rounding to 8 dp");
  // A positive amount that rounds to zero units at 8 dp is rejected.
  assert.equal(statusOf(() => divideDecimals("0.000000001", "1")), 400);
});

test("contract: DEPOSIT without a unit price is a cash amount (units null)", () => {
  const n = parseNewTransactionInput({ type: "DEPOSIT", assetId: 3, monetaryAmount: "1000000", currency: "TOMAN", date: "2026-10-02" });
  assert.equal(n.unitPrice, null);
  assert.equal(n.units, null);
});

test("contract: DEPOSIT with a unit price derives in-kind units", () => {
  const n = parseNewTransactionInput({ type: "DEPOSIT", assetId: 3, monetaryAmount: "1000", unitPrice: "200", currency: "TOMAN", date: "2026-10-02" });
  assert.equal(n.units, "5");
});

test("contract: TRANSFER uses units; cross-asset conversions are rejected", () => {
  const ok = parseNewTransactionInput({ type: "TRANSFER", assetId: 4, units: "1", fromLocation: "Wallet", toLocation: "Exchange", date: "2026-10-03" });
  assert.equal(ok.units, "1");
  assert.equal(ok.monetaryAmount, null);
  assert.equal(statusOf(() => parseNewTransactionInput({ type: "TRANSFER", assetId: 4, toAssetId: 9, units: "1", date: "2026-10-03" })), 400);
});

test("contract: validation failures return 400", () => {
  const bad = [
    { type: "BUY", assetId: 1, unitPrice: "50", date: "2026-10-03" }, // missing amount
    { type: "BUY", assetId: 1, monetaryAmount: "0", unitPrice: "50", date: "2026-10-03" }, // zero amount
    { type: "BUY", assetId: 1, monetaryAmount: "100", date: "2026-10-03" }, // missing unitPrice
    { type: "SELL", assetId: 0, monetaryAmount: "100", unitPrice: "50", date: "2026-10-03" }, // bad asset
    { type: "DEPOSIT", assetId: 1, monetaryAmount: "1", fee: "-1", date: "2026-10-03" }, // negative fee
    { type: "DEPOSIT", assetId: 1, monetaryAmount: "1", date: "2026-13-40" }, // bad date
    { type: "DEPOSIT", assetId: 1, monetaryAmount: "1e3", date: "2026-10-03" }, // exponent
    { type: "FEE", assetId: 1, monetaryAmount: "1", date: "2026-10-03" }, // unsupported type
  ];
  for (const body of bad) assert.equal(statusOf(() => parseNewTransactionInput(body)), 400, JSON.stringify(body));
});

test("value: a cash WITHDRAW — money quantity, derived grams", () => {
  const v = computeTransactionValue({
    transactionType: "WITHDRAW",
    quantity: 4_000_000,
    pricePerUnit: 20_000_000,
    fee: 0,
    nativeCurrency: "TOMAN",
    priceCurrency: "TOMAN",
    isExternal: true,
    quantityKind: "cash",
  });
  assert.equal(v.value, 4_000_000, "amount is the money, never quantity×price");
  assert.equal(v.valueCurrency, "TOMAN");
  assert.ok(v.units !== null && Math.abs(v.units - 4_000_000 / 20_000_000) < 1e-12, "units derived");
});

test("value: a units-quantity BUY — units quantity, amount = units × price", () => {
  const v = computeTransactionValue({
    transactionType: "BUY",
    quantity: 10,
    pricePerUnit: 200_000,
    fee: 0,
    nativeCurrency: "USD",
    priceCurrency: "TOMAN",
    isExternal: false,
    quantityKind: "in-kind",
  });
  assert.equal(v.value, 2_000_000);
  assert.equal(v.valueCurrency, "TOMAN");
  assert.equal(v.units, 10);
});

test("value: a units-quantity BUY — unchanged units × price", () => {
  const v = computeTransactionValue({
    transactionType: "BUY",
    quantity: 5,
    pricePerUnit: 200_000,
    fee: 0,
    nativeCurrency: "USD",
    priceCurrency: "TOMAN",
    isExternal: false,
    quantityKind: "in-kind",
  });
  assert.equal(v.value, 1_000_000);
  assert.equal(v.units, 5);
});

test("value: an ordinary USD-priced trade", () => {
  const v = computeTransactionValue({
    transactionType: "BUY",
    quantity: 2,
    pricePerUnit: 50,
    fee: 0,
    nativeCurrency: "USD",
    priceCurrency: "USD",
    isExternal: false,
    quantityKind: "in-kind",
  });
  assert.equal(v.value, 100);
  assert.equal(v.valueCurrency, "USD");
  assert.equal(v.units, 2);
});

test("value: a cash DEPOSIT without a price has a known amount and unknown units", () => {
  const v = computeTransactionValue({
    transactionType: "DEPOSIT",
    quantity: 1_000_000,
    pricePerUnit: null,
    fee: null,
    nativeCurrency: "TOMAN",
    priceCurrency: "TOMAN",
    isExternal: true,
    quantityKind: "cash",
  });
  assert.equal(v.value, 1_000_000);
  assert.equal(v.units, null, "units of a non-cash asset are unknown without a price");
});

test("value: unknown legacy interpretation produces no amount or units", () => {
  const v = computeTransactionValue({
    transactionType: "BUY",
    quantity: 100,
    pricePerUnit: null,
    fee: 0,
    nativeCurrency: "USD",
    priceCurrency: "USD",
    isExternal: false,
    quantityKind: null,
  });
  assert.equal(v.value, null);
  assert.equal(v.units, null);
});

test("value: TRANSFER carries no monetary value", () => {
  const v = computeTransactionValue({
    transactionType: "TRANSFER",
    quantity: 1,
    pricePerUnit: null,
    fee: 0,
    nativeCurrency: "USD",
    priceCurrency: null,
    isExternal: false,
    quantityKind: "in-kind",
  });
  assert.equal(v.value, null);
  assert.equal(v.units, null);
});

test("value: legacy rows keep their previous reading", () => {
  const v = computeTransactionValue({
    transactionType: "DEPOSIT",
    quantity: 30,
    pricePerUnit: null,
    fee: null,
    nativeCurrency: "USD",
    isExternal: null,
  });
  assert.equal(v.value, 30);
  assert.equal(v.valueCurrency, "USD");
});

test("value: internal 100 USDT sale is 100 USD under the explicit USDT policy", () => {
  const v = computeTransactionValue({
    transactionType: "SELL",
    quantity: 100,
    pricePerUnit: null,
    fee: 0,
    nativeCurrency: "USD",
    priceCurrency: "USD",
    isExternal: false,
    quantityKind: "in-kind",
    isUsdt: true,
  });
  assert.equal(v.value, 100);
  assert.equal(v.valueCurrency, "USD");
  assert.equal(v.units, 100);
});

test("value: an external USDT deposit is +units USD principal", () => {
  const v = computeTransactionValue({
    transactionType: "DEPOSIT",
    quantity: 30,
    pricePerUnit: null,
    fee: null,
    nativeCurrency: "USD",
    priceCurrency: "USD",
    isExternal: true,
    quantityKind: "in-kind",
    isUsdt: true,
  });
  assert.equal(v.value, 30);
  assert.equal(v.valueCurrency, "USD");
});

test("value: a cash monetary amount is never a unit count", () => {
  const v = computeTransactionValue({
    transactionType: "SELL",
    quantity: 8_000_000,
    pricePerUnit: null,
    fee: 0,
    nativeCurrency: "TOMAN",
    priceCurrency: "TOMAN",
    isExternal: false,
    quantityKind: "cash",
  });
  assert.equal(v.value, 8_000_000);
  assert.equal(v.valueCurrency, "TOMAN");
  assert.equal(v.units, null, "share units remain unknown");
});

test("value: a recorded principal is preserved over rounded stored units", () => {
  const v = computeTransactionValue({
    transactionType: "BUY",
    quantity: 0.001,
    pricePerUnit: 90_000,
    fee: 0,
    nativeCurrency: "USD",
    priceCurrency: "USD",
    isExternal: false,
    quantityKind: "in-kind",
    monetaryAmount: 100,
  });
  assert.equal(v.value, 100, "principal 100 USD, not 0.001×90,000 = 90");
  assert.equal(v.units, 0.001);
});

test("value: a non-USDT USD asset does NOT inherit USDT parity", () => {
  const v = computeTransactionValue({
    transactionType: "BUY",
    quantity: 100,
    pricePerUnit: null,
    fee: 0,
    nativeCurrency: "USD",
    priceCurrency: "USD",
    isExternal: false,
    quantityKind: "in-kind",
    isUsdt: false,
  });
  assert.equal(v.value, null, "no price and not USDT → monetary value unknown");
  assert.equal(v.units, 100, "units are still known");
});
