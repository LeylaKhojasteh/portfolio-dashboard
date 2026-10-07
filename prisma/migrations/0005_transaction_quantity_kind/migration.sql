-- Stage 4 / 0005 — Explicit cash vs in-kind for NEW external movements.
--
-- Additive, nullable. Legacy rows keep NULL (unknown) and are never rewritten.
--   quantity_kind = "cash"    : quantity is a money amount in price_currency
--   quantity_kind = "in-kind" : quantity is asset units (monetary flow unknown
--                               without dated valuation evidence)

ALTER TABLE "transactions" ADD COLUMN IF NOT EXISTS "quantity_kind" VARCHAR(10);
