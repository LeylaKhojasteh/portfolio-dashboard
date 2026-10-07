-- Phase 6 / 0001 — Auth.js-compatible auth tables + Portfolio + asset scoping.
--
-- NON-DESTRUCTIVE: only CREATEs new tables/columns/indexes/FKs. No ALTER of
-- existing columns, no DROP, no DELETE. Existing rows are untouched.
-- Safe to review without applying. DO NOT APPLY without user approval.

-- 1) Credential-auth users (Auth.js User shape + password hash).
CREATE TABLE "users" (
  "id" SERIAL NOT NULL PRIMARY KEY,
  "name" VARCHAR(100),
  "email" VARCHAR(255) NOT NULL,
  "emailVerified" TIMESTAMPTZ(6),
  "password_hash" VARCHAR(255) NOT NULL,
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE UNIQUE INDEX "users_email_key" ON "users"("email");

-- 2) Portfolios. Owner FK uses ON DELETE CASCADE so deleting a user removes
--    their (empty-able) portfolio shells; assets block owner deletion via
--    RESTRICT on their own FK below, so populated portfolios survive.
CREATE TABLE "portfolios" (
  "id" SERIAL NOT NULL PRIMARY KEY,
  "name" VARCHAR(100) NOT NULL,
  "owner_id" INTEGER NOT NULL,
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "fk_portfolios_owner" FOREIGN KEY ("owner_id")
    REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION
);
CREATE INDEX "portfolios_owner_id_idx" ON "portfolios"("owner_id");

-- 3) Scope every asset to a portfolio. Nullable so existing rows stay valid
--    until the guarded 0002 backfill assigns them; no data is rewritten here.
ALTER TABLE "assets" ADD COLUMN "portfolio_id" INTEGER;
CREATE INDEX "assets_portfolio_id_idx" ON "assets"("portfolio_id");
-- RESTRICT (not CASCADE): a portfolio holding assets cannot be deleted.
ALTER TABLE "assets" ADD CONSTRAINT "fk_assets_portfolio" FOREIGN KEY ("portfolio_id")
  REFERENCES "portfolios"("id") ON DELETE RESTRICT ON UPDATE NO ACTION;

-- 4) Database sessions (Auth.js Session shape).
CREATE TABLE "sessions" (
  "id" SERIAL NOT NULL PRIMARY KEY,
  "session_token" VARCHAR(255) NOT NULL,
  "user_id" INTEGER NOT NULL,
  "expires" TIMESTAMPTZ(6) NOT NULL,
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "fk_sessions_user" FOREIGN KEY ("user_id")
    REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION
);
CREATE UNIQUE INDEX "sessions_session_token_key" ON "sessions"("session_token");
CREATE INDEX "sessions_user_id_idx" ON "sessions"("user_id");

-- 5) Linked OAuth accounts (Auth.js Account shape). Unused by email/password
--    auth; present so a future provider needs no schema change.
CREATE TABLE "accounts" (
  "id" SERIAL NOT NULL PRIMARY KEY,
  "user_id" INTEGER NOT NULL,
  "type" VARCHAR(50) NOT NULL,
  "provider" VARCHAR(100) NOT NULL,
  "providerAccountId" VARCHAR(255) NOT NULL,
  "refresh_token" TEXT,
  "access_token" TEXT,
  "expires_at" INTEGER,
  "token_type" VARCHAR(50),
  "scope" TEXT,
  "id_token" TEXT,
  "session_state" TEXT,
  CONSTRAINT "fk_accounts_user" FOREIGN KEY ("user_id")
    REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION
);
CREATE UNIQUE INDEX "accounts_provider_account_idx" ON "accounts"("provider", "providerAccountId");
CREATE INDEX "accounts_user_id_idx" ON "accounts"("user_id");

-- 6) Single-use password-reset tokens. Only the SHA-256 hash is stored;
--    expiry + one-time use are enforced by the service layer.
CREATE TABLE "password_reset_tokens" (
  "id" SERIAL NOT NULL PRIMARY KEY,
  "user_id" INTEGER NOT NULL,
  "token_hash" VARCHAR(128) NOT NULL,
  "expires_at" TIMESTAMPTZ(6) NOT NULL,
  "used_at" TIMESTAMPTZ(6),
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "fk_password_resets_user" FOREIGN KEY ("user_id")
    REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION
);
CREATE UNIQUE INDEX "password_reset_tokens_token_hash_key" ON "password_reset_tokens"("token_hash");
CREATE INDEX "password_resets_user_id_idx" ON "password_reset_tokens"("user_id");
