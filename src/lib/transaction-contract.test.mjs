import test from "node:test";
import assert from "node:assert/strict";

import { parseTransactionInput, isExternalType } from "./transaction-contract.ts";
import { computeTransactionValue } from "./transaction-value.ts";

function fails(fn) {
  try {
    fn();
  } catch (error) {
    return error.status ?? 0;
  }
  return undefined;
}

test("contract: BUY parses and preserves decimal precision", () => {
  const n = parseTransactionInput({
    type: "BUY",
    assetId: 7,
    quantity: "0.12345678",
    pricePerUnit: "79600.1234",
    priceCurrency: "USD",
    fee: "4.25",
    feeCurrency: "USD",
    date: "2026-10-01",
  });
  assert.equal(n.type, "BUY");
  assert.equal(n.quantity, "0.12345678");
  assert.equal(n.pricePerUnit, "79600.1234");
  assert.equal(n.priceCurrency, "USD");
  assert.equal(n.fee, "4.25");
  assert.equal(n.feeCurrency, "USD");
  assert.equal(n.isExternal, false);
  assert.equal(n.transactionDate.toISOString().slice(0, 10), "2026-10-01");
});

test("contract: SELL is external=false and requires a currency", () => {
  const ok = parseTransactionInput({ type: "SELL", assetId: 1, quantity: "2", pricePerUnit: "10", priceCurrency: "TOMAN", date: "2026-10-02" });
  assert.equal(ok.isExternal, false);
  assert.equal(fails(() => parseTransactionInput({ type: "SELL", assetId: 1, quantity: "2", pricePerUnit: "10", date: "2026-10-02" })), 400);
});

test("contract: DEPOSIT/WITHDRAW are external and carry no price", () => {
  const dep = parseTransactionInput({ type: "DEPOSIT", assetId: 3, quantity: "5", quantityKind: "in-kind", date: "2026-10-03" });
  assert.equal(dep.isExternal, true);
  assert.equal(dep.quantityKind, "in-kind");
  assert.equal(dep.pricePerUnit, null);
  assert.equal(dep.priceCurrency, null);
  assert.equal(isExternalType("WITHDRAW"), true);
  assert.equal(isExternalType("TRANSFER"), false);
});

test("contract: a cash DEPOSIT/WITHDRAW needs an explicit cash currency, not a unit price", () => {
  const cash = parseTransactionInput({ type: "DEPOSIT", assetId: 3, quantity: "1500", quantityKind: "cash", cashCurrency: "TOMAN", date: "2026-10-03" });
  assert.equal(cash.quantityKind, "cash");
  assert.equal(cash.priceCurrency, "TOMAN");
  assert.equal(cash.pricePerUnit, null);
  // Missing cash currency is rejected; the asset's native currency is not assumed.
  assert.equal(fails(() => parseTransactionInput({ type: "DEPOSIT", assetId: 3, quantity: "1", quantityKind: "cash", date: "2026-10-03" })), 400);
  // A missing/unsupported quantityKind is rejected.
  assert.equal(fails(() => parseTransactionInput({ type: "DEPOSIT", assetId: 3, quantity: "1", date: "2026-10-03" })), 400);
  assert.equal(fails(() => parseTransactionInput({ type: "WITHDRAW", assetId: 3, quantity: "1", quantityKind: "money", date: "2026-10-03" })), 400);
});

test("contract: fee defaults to a known zero; a positive fee needs a currency", () => {
  const zero = parseTransactionInput({ type: "DEPOSIT", assetId: 3, quantity: "5", quantityKind: "in-kind", date: "2026-10-03" });
  assert.equal(zero.fee, "0");
  assert.equal(zero.feeCurrency, null);
  assert.equal(fails(() => parseTransactionInput({ type: "BUY", assetId: 1, quantity: "1", pricePerUnit: "1", priceCurrency: "USD", fee: "2", date: "2026-10-03" })), 400);
});

test("contract: TRANSFER is same-asset; cross-asset conversion is rejected", () => {
  const same = parseTransactionInput({ type: "TRANSFER", assetId: 4, quantity: "1", fromLocation: "Wallet", toLocation: "Exchange", date: "2026-10-03" });
  assert.equal(same.toAssetId, null);
  assert.equal(same.isExternal, false);
  assert.equal(fails(() => parseTransactionInput({ type: "TRANSFER", assetId: 4, toAssetId: 9, quantity: "1", date: "2026-10-03" })), 400);
});

test("contract: validation failures return 400", () => {
  const bad = [
    { type: "FEE", assetId: 1, quantity: "1", date: "2026-10-03" },
    { type: "BUY", assetId: 0, quantity: "1", date: "2026-10-03" },
    { type: "BUY", assetId: 1, quantity: "0", pricePerUnit: "1", priceCurrency: "USD", date: "2026-10-03" },
    { type: "BUY", assetId: 1, quantity: "-2", pricePerUnit: "1", priceCurrency: "USD", date: "2026-10-03" },
    { type: "BUY", assetId: 1, quantity: "1e3", pricePerUnit: "1", priceCurrency: "USD", date: "2026-10-03" },
    { type: "BUY", assetId: 1, quantity: "1.123456789", pricePerUnit: "1", priceCurrency: "USD", date: "2026-10-03" },
    { type: "BUY", assetId: 1, quantity: "1", pricePerUnit: "1", priceCurrency: "EUR", date: "2026-10-03" },
    { type: "BUY", assetId: 1, quantity: "1", pricePerUnit: "1", priceCurrency: "USD", date: "2026-13-40" },
    { type: "DEPOSIT", assetId: 1, quantity: "1", fee: "-1", date: "2026-10-03" },
  ];
  for (const body of bad) assert.equal(fails(() => parseTransactionInput(body)), 400, JSON.stringify(body));
});

test("value: NEW BUY uses the explicit price currency", () => {
  const v = computeTransactionValue({
    transactionType: "BUY",
    quantity: 2,
    pricePerUnit: 10,
    fee: 0,
    nativeCurrency: "USD",
    priceCurrency: "TOMAN",
    feeCurrency: null,
    isExternal: false,
  });
  assert.equal(v.value, 20);
  assert.equal(v.valueCurrency, "TOMAN");
  assert.equal(v.isExternal, false);
});

test("value: NEW DEPOSIT (in-kind) has no fabricated monetary value", () => {
  const v = computeTransactionValue({
    transactionType: "DEPOSIT",
    quantity: 5,
    pricePerUnit: null,
    fee: 0,
    nativeCurrency: "USD",
    priceCurrency: null,
    feeCurrency: null,
    isExternal: true,
  });
  assert.equal(v.value, null);
  assert.equal(v.valueCurrency, null);
  assert.equal(v.isExternal, true);
});

test("value: LEGACY deposit keeps its historical native-currency reading", () => {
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
