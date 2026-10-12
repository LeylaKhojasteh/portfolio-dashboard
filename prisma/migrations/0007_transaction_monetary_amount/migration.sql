-- Stage / 0007 — Store the owner-confirmed monetary principal separately.
--
-- Additive, nullable. Existing rows keep NULL. Needed because a rounded
-- quantity (e.g. 0.001256 BTC) may not exactly equal the entered principal
-- (100 USD at 79,600 USD/BTC); the principal is preserved here without
-- overwriting the stored quantity or inventing a synthetic price.

ALTER TABLE "transactions" ADD COLUMN IF NOT EXISTS "monetary_amount" DECIMAL(20, 8);
