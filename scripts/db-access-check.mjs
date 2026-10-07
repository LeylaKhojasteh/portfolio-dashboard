/** Read-only inspection of RLS and privileges on the private tables. */
import "dotenv/config";
import pg from "pg";

const TABLES = [
  "assets",
  "asset_holdings",
  "transactions",
  "market_indicators",
  "users",
  "portfolios",
  "sessions",
  "accounts",
  "password_reset_tokens",
];

const client = new pg.Client({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false },
});
await client.connect();
const q = async (sql, params = []) => (await client.query(sql, params)).rows;

console.log("current_user", JSON.stringify(await q("SELECT current_user AS u, session_user AS s")));
console.log(
  "roles",
  JSON.stringify(await q("SELECT rolname FROM pg_roles WHERE rolname = ANY($1) ORDER BY 1", [["anon", "authenticated", "service_role", "postgres"]])),
);
console.log(
  "rls_enabled",
  JSON.stringify(await q(
    "SELECT c.relname, c.relrowsecurity FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='public' AND c.relname = ANY($1) ORDER BY 1",
    [TABLES],
  )),
);
console.log(
  "anon_authenticated_grants",
  JSON.stringify(await q(
    "SELECT grantee, table_name, privilege_type FROM information_schema.role_table_grants WHERE table_schema='public' AND grantee IN ('anon','authenticated') AND table_name = ANY($1) ORDER BY 1,2,3",
    [TABLES],
  )),
);
console.log("policies", JSON.stringify(await q("SELECT tablename, policyname, roles FROM pg_policies WHERE schemaname='public'")));
await client.end();
