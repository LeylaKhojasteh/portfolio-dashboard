-- Fresh development database bootstrap: the four financial tables exactly as
-- they existed BEFORE Prisma migrations (no assets.portfolio_id yet).
--
-- Usage for a brand-new dev database:
--   1. psql/DB client: run this file
--   2. npx prisma migrate resolve --applied 0000_baseline
--   3. npx prisma migrate deploy
-- This mirrors how the current database was built: the financial tables first,
-- then migrations add auth/portfolio tables and assets.portfolio_id.
--
-- DO NOT run this against the existing project database (tables already exist).

CREATE SCHEMA IF NOT EXISTS "public";

CREATE TABLE "assets" (
    "id" SERIAL NOT NULL,
    "name" VARCHAR(50) NOT NULL,
    "type" VARCHAR(50) NOT NULL,
    "location" VARCHAR(50) NOT NULL,
    "description" TEXT,
    "native_currency" VARCHAR(10) NOT NULL DEFAULT 'USD',
    CONSTRAINT "assets_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "asset_holdings" (
    "id" SERIAL NOT NULL,
    "asset_id" INTEGER NOT NULL,
    "record_date" DATE NOT NULL,
    "amount" DECIMAL(20,8) NOT NULL DEFAULT 0,
    "notes" TEXT,
    CONSTRAINT "asset_prices_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "market_indicators" (
    "id" SERIAL NOT NULL,
    "indicator_date" DATE NOT NULL,
    "usd_to_toman" DECIMAL(20,3) NOT NULL,
    "btc_to_usd" DECIMAL(20,3) NOT NULL,
    "gold18_to_toman" DECIMAL(20,3) NOT NULL,
    "notes" TEXT,
    CONSTRAINT "market_indicators_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "transactions" (
    "id" SERIAL NOT NULL,
    "asset_id" INTEGER NOT NULL,
    "transaction_type" VARCHAR(20) NOT NULL,
    "quantity" DECIMAL(20,8),
    "price_per_unit" DECIMAL(20,4),
    "fee" DECIMAL(20,2) DEFAULT 0,
    "transaction_date" TIMESTAMP(6) DEFAULT CURRENT_TIMESTAMP,
    "group_id" INTEGER,
    "notes" TEXT,
    "from_location" VARCHAR(50),
    "to_location" VARCHAR(50),
    "to_asset_id" INTEGER,
    CONSTRAINT "transactions_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "asset_prices_asset_id_price_date_key" ON "asset_holdings"("asset_id", "record_date");
CREATE UNIQUE INDEX "market_indicators_indicator_date_key" ON "market_indicators"("indicator_date");

ALTER TABLE "asset_holdings" ADD CONSTRAINT "asset_prices_asset_id_fkey" FOREIGN KEY ("asset_id") REFERENCES "assets"("id") ON DELETE CASCADE ON UPDATE NO ACTION;
ALTER TABLE "transactions" ADD CONSTRAINT "transactions_asset_id_fkey" FOREIGN KEY ("asset_id") REFERENCES "assets"("id") ON DELETE CASCADE ON UPDATE NO ACTION;
ALTER TABLE "transactions" ADD CONSTRAINT "fk_transactions_to_asset" FOREIGN KEY ("to_asset_id") REFERENCES "assets"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;
