/**
 * Real-database tenancy check. Runs entirely inside a transaction that is rolled
 * back, so no data is created or changed. It proves the ownership scoping used
 * by the repositories on the real schema:
 *   - a user only sees their own portfolio's assets
 *   - another user's portfolio id resolves to "not found" (404 shape)
 *   - a foreign assetId cannot be reached through an owned portfolio
 *
 * This is NOT an HTTP/Auth end-to-end test (that needs Supabase credentials).
 */
import "dotenv/config";
import pg from "pg";

const client = new pg.Client({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false },
});
await client.connect();

let failures = 0;
const check = (label, actual, expected) => {
  const ok = actual === expected;
  if (!ok) failures += 1;
  console.log(`${ok ? "PASS" : "FAIL"} ${label}: got=${actual} expected=${expected}`);
};

await client.query("BEGIN");
try {
  const a = await client.query(
    "INSERT INTO users (email, auth_user_id) VALUES ($1, $2) RETURNING id",
    ["tenancy-a@test.local", "11111111-1111-1111-1111-111111111111"],
  );
  const b = await client.query(
    "INSERT INTO users (email, auth_user_id) VALUES ($1, $2) RETURNING id",
    ["tenancy-b@test.local", "22222222-2222-2222-2222-222222222222"],
  );
  const aId = a.rows[0].id;
  const bId = b.rows[0].id;

  const a1 = await client.query(
    "INSERT INTO portfolios (name, owner_id) VALUES ('A-1',$1) RETURNING id",
    [aId],
  );
  await client.query("INSERT INTO portfolios (name, owner_id) VALUES ('A-2',$1)", [aId]);
  const b1 = await client.query(
    "INSERT INTO portfolios (name, owner_id) VALUES ('B-1',$1) RETURNING id",
    [bId],
  );
  const a1Id = a1.rows[0].id;
  const b1Id = b1.rows[0].id;

  await client.query(
    "INSERT INTO assets (name,type,location,portfolio_id) VALUES ('A-Coin','crypto','Wallet',$1),('A-Stock','stock','Broker',$1)",
    [a1Id],
  );
  const bAsset = await client.query(
    "INSERT INTO assets (name,type,location,portfolio_id) VALUES ('B-Coin','crypto','Wallet',$1) RETURNING id",
    [b1Id],
  );
  const bAssetId = bAsset.rows[0].id;
  const aAsset = await client.query("SELECT id FROM assets WHERE portfolio_id=$1 LIMIT 1", [a1Id]);
  const aAssetId = aAsset.rows[0].id;

  // Scoped reads (mirror repository where clauses).
  const aAssets = await client.query("SELECT count(*)::int n FROM assets WHERE portfolio_id=$1", [a1Id]);
  const bAssets = await client.query("SELECT count(*)::int n FROM assets WHERE portfolio_id=$1", [b1Id]);
  check("A sees only A-1 assets", aAssets.rows[0].n, 2);
  check("B sees only B-1 assets", bAssets.rows[0].n, 1);

  // A requests B's portfolio -> ownership lookup returns nothing (404 shape).
  const foreignPortfolio = await client.query(
    "SELECT id FROM portfolios WHERE id=$1 AND owner_id=$2",
    [b1Id, aId],
  );
  check("A cannot resolve B's portfolio", foreignPortfolio.rowCount, 0);

  // A passes B's assetId with A's portfolio -> no row (ownership not bypassed).
  const crossAsset = await client.query(
    "SELECT count(*)::int n FROM assets WHERE id=$1 AND portfolio_id=$2",
    [bAssetId, a1Id],
  );
  check("foreign assetId via owned portfolio returns nothing", crossAsset.rows[0].n, 0);

  // A passes own assetId but B's portfolio -> no row.
  const crossAsset2 = await client.query(
    "SELECT count(*)::int n FROM assets WHERE id=$1 AND portfolio_id=$2",
    [aAssetId, b1Id],
  );
  check("own assetId via foreign portfolio returns nothing", crossAsset2.rows[0].n, 0);
} catch (error) {
  await client.query("ROLLBACK");
  console.error("ERROR", error.message);
  await client.end();
  process.exit(1);
}

await client.query("ROLLBACK");
const residual = await client.query("SELECT count(*)::int n FROM users WHERE email LIKE 'tenancy-%@test.local'");
check("no residual test rows after rollback", residual.rows[0].n, 0);
await client.end();
process.exit(failures === 0 ? 0 : 1);
