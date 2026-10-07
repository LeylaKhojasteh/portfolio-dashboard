-- Stage 2 / 0003 — Harden private tables against the Supabase Data API.
--
-- The application reaches these tables only through Prisma (role `postgres`,
-- the table owner) and the server-side Supabase client (auth schema). The
-- PostgREST-facing roles `anon` and `authenticated` must not read them directly.
--
-- NON-DESTRUCTIVE: enables Row Level Security (deny-by-default; no policies are
-- added) and revokes table privileges from `anon`/`authenticated`. The owner role
-- and `service_role` (BYPASSRLS) are unaffected, so Prisma keeps full access.
-- No DDL on columns, no data change.

ALTER TABLE "users"                 ENABLE ROW LEVEL SECURITY;
ALTER TABLE "portfolios"            ENABLE ROW LEVEL SECURITY;
ALTER TABLE "assets"                ENABLE ROW LEVEL SECURITY;
ALTER TABLE "asset_holdings"        ENABLE ROW LEVEL SECURITY;
ALTER TABLE "transactions"          ENABLE ROW LEVEL SECURITY;
ALTER TABLE "market_indicators"     ENABLE ROW LEVEL SECURITY;
ALTER TABLE "sessions"              ENABLE ROW LEVEL SECURITY;
ALTER TABLE "accounts"              ENABLE ROW LEVEL SECURITY;
ALTER TABLE "password_reset_tokens" ENABLE ROW LEVEL SECURITY;

REVOKE ALL PRIVILEGES ON TABLE "users"                 FROM anon, authenticated;
REVOKE ALL PRIVILEGES ON TABLE "portfolios"            FROM anon, authenticated;
REVOKE ALL PRIVILEGES ON TABLE "assets"                FROM anon, authenticated;
REVOKE ALL PRIVILEGES ON TABLE "asset_holdings"        FROM anon, authenticated;
REVOKE ALL PRIVILEGES ON TABLE "transactions"          FROM anon, authenticated;
REVOKE ALL PRIVILEGES ON TABLE "market_indicators"     FROM anon, authenticated;
REVOKE ALL PRIVILEGES ON TABLE "sessions"              FROM anon, authenticated;
REVOKE ALL PRIVILEGES ON TABLE "accounts"              FROM anon, authenticated;
REVOKE ALL PRIVILEGES ON TABLE "password_reset_tokens" FROM anon, authenticated;
