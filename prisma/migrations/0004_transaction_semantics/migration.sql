-- Stage 3 / 0004 — Explicit semantics for NEW transactions.
--
-- Additive only: three nullable columns. Legacy rows keep NULL, which means
-- "unknown" — they are neither reinterpreted nor rewritten.
--
--   price_currency : settlement currency of price_per_unit (USD|TOMAN)
--   fee_currency   : currency of the fee (USD|TOMAN)
--   is_external    : true when the transaction crosses the portfolio boundary
--
-- DO NOT APPLY without review. Existing columns and data are untouched.

ALTER TABLE "transactions" ADD COLUMN IF NOT EXISTS "price_currency" VARCHAR(10);
ALTER TABLE "transactions" ADD COLUMN IF NOT EXISTS "fee_currency" VARCHAR(10);
ALTER TABLE "transactions" ADD COLUMN IF NOT EXISTS "is_external" BOOLEAN;
