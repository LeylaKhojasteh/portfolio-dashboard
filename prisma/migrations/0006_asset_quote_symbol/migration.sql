-- Stage 5 / 0006 — Optional explicit Binance instrument per asset.
--
-- Additive, nullable. Existing assets keep NULL (no Binance mapping) and their
-- recorded monetary valuations are untouched. No data rewrite.

ALTER TABLE "assets" ADD COLUMN IF NOT EXISTS "quote_symbol" VARCHAR(20);
