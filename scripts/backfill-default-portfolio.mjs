/**
 * Legacy-data backfill: attach unassigned assets to an explicit owner's Default
 * portfolio. DRY-RUN by default — pass --apply to write.
 *
 * Safety:
 *  - Requires BACKFILL_OWNER_AUTH_USER_ID (an explicit Supabase Auth UUID).
 *    It is never guessed from email, "first signup" or a default user.
 *  - Never overwrites an existing assets.portfolio_id.
 *  - Never touches amount, record_date, holdings or transactions.
 *  - Aborts unless migration 0001/0003 tables exist.
 */
import "dotenv/config";
import pg from "pg";

const APPLY = process.argv.includes("--apply");
const ownerAuthId = process.env.BACKFILL_OWNER_AUTH_USER_ID;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function abort(message) {
  console.error(`ABORT: ${message}`);
  process.exit(1);
}

if (!process.env.DATABASE_URL) abort("DATABASE_URL is not set");
if (!ownerAuthId) abort("BACKFILL_OWNER_AUTH_USER_ID is not set (explicit owner is required)");
if (!UUID_RE.test(ownerAuthId)) abort("BACKFILL_OWNER_AUTH_USER_ID is not a valid UUID");

const client = new pg.Client({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false },
});
await client.connect();

const reg = await client.query(
  "SELECT to_regclass('public.users')::text AS users, to_regclass('public.portfolios')::text AS portfolios, to_regclass('public.assets')::text AS assets",
);
if (!reg.rows[0].users || !reg.rows[0].portfolios || !reg.rows[0].assets) {
  abort("migrations 0001/0003 are not applied (public.users/portfolios/assets missing)");
}

const falseCols = await client.query(
  "SELECT column_name FROM information_schema.columns WHERE table_name='assets' AND column_name='portfolio_id'",
);
if (falseCols.rowCount === 0) abort("assets.portfolio_id is missing (apply migration 0001)");

const owner = await client.query(
  "SELECT id, email FROM users WHERE auth_user_id = $1",
  [ownerAuthId],
);
if (owner.rowCount === 0) {
  abort("no application user is linked to that Supabase Auth id (link the owner first; do not guess)");
}
const ownerRow = owner.rows[0];

const unassigned = await client.query(
  "SELECT count(*)::int AS n FROM assets WHERE portfolio_id IS NULL",
);
const existingDefault = await client.query(
  "SELECT id FROM portfolios WHERE owner_id = $1 AND name = 'Default' ORDER BY id LIMIT 1",
  [ownerRow.id],
);

console.log(`mode: ${APPLY ? "APPLY" : "DRY-RUN"}`);
console.log(`owner: app_user_id=${ownerRow.id}`);
console.log(`unassigned assets: ${unassigned.rows[0].n}`);
console.log(`owner Default portfolio: ${existingDefault.rows[0] ? `exists (id=${existingDefault.rows[0].id})` : "will be created"}`);

if (!APPLY) {
  console.log("No changes written. Re-run with --apply to perform the backfill.");
  await client.end();
  process.exit(0);
}

await client.query("BEGIN");
let portfolioId = existingDefault.rows[0]?.id;
if (!portfolioId) {
  const created = await client.query(
    "INSERT INTO portfolios (name, owner_id) VALUES ('Default', $1) RETURNING id",
    [ownerRow.id],
  );
  portfolioId = created.rows[0].id;
}
const updated = await client.query(
  "UPDATE assets SET portfolio_id = $1 WHERE portfolio_id IS NULL",
  [portfolioId],
);
const orphans = await client.query("SELECT count(*)::int AS n FROM assets WHERE portfolio_id IS NULL");
if (orphans.rows[0].n !== 0) {
  await client.query("ROLLBACK");
  abort(`backfill incomplete: ${orphans.rows[0].n} assets remain without a portfolio`);
}
await client.query("COMMIT");

console.log(`applied: portfolio_id=${portfolioId}, assets assigned=${updated.rowCount}, orphans=0`);
await client.end();
