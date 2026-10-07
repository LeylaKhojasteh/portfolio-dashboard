/**
 * Real-database scope check for transaction mutations. Runs in a transaction
 * that is rolled back, so no data is created. It mirrors the service SQL:
 * a transaction is only reachable through its asset's portfolio.
 */
import "dotenv/config";
import pg from "pg";

const c = new pg.Client({ connectionString: process.env.DATABASE_URL, ssl: { rejectUnauthorized: false } });
await c.connect();
let failures = 0;
const check = (label, actual, expected) => {
  const ok = actual === expected;
  if (!ok) failures += 1;
  console.log(`${ok ? "PASS" : "FAIL"} ${label}: got=${actual} expected=${expected}`);
};

await c.query("BEGIN");
try {
  const u = await c.query("INSERT INTO users (email, auth_user_id) VALUES ('tx-scope@test.local', '33333333-3333-3333-3333-333333333333') RETURNING id");
  const uid = u.rows[0].id;
  const pA = await c.query("INSERT INTO portfolios (name, owner_id) VALUES ('A', $1) RETURNING id", [uid]);
  const pB = await c.query("INSERT INTO portfolios (name, owner_id) VALUES ('B', $1) RETURNING id", [uid]);
  const aA = await c.query("INSERT INTO assets (name,type,location,portfolio_id) VALUES ('A-Asset','crypto','Wallet',$1) RETURNING id", [pA.rows[0].id]);
  const aB = await c.query("INSERT INTO assets (name,type,location,portfolio_id) VALUES ('B-Asset','crypto','Wallet',$1) RETURNING id", [pB.rows[0].id]);

  const tx = await c.query(
    "INSERT INTO transactions (asset_id, transaction_type, quantity, price_per_unit, price_currency, fee, fee_currency, is_external, transaction_date) VALUES ($1,'BUY','2','10.5','USD','0',NULL,false,'2026-10-03') RETURNING id",
    [aA.rows[0].id],
  );
  const txId = tx.rows[0].id;

  const scopedOwn = await c.query(
    "SELECT t.id FROM transactions t JOIN assets a ON a.id=t.asset_id WHERE t.id=$1 AND a.portfolio_id=$2",
    [txId, pA.rows[0].id],
  );
  check("transaction visible in its own portfolio", scopedOwn.rowCount, 1);

  const scopedForeign = await c.query(
    "SELECT t.id FROM transactions t JOIN assets a ON a.id=t.asset_id WHERE t.id=$1 AND a.portfolio_id=$2",
    [txId, pB.rows[0].id],
  );
  check("transaction hidden from another portfolio", scopedForeign.rowCount, 0);

  const updateForeign = await c.query(
    "UPDATE transactions SET quantity='9' WHERE id=$1 AND asset_id IN (SELECT id FROM assets WHERE portfolio_id=$2)",
    [txId, pB.rows[0].id],
  );
  check("cross-portfolio update affects no row", updateForeign.rowCount, 0);

  const foreignAssetInsert = await c.query(
    "SELECT id FROM assets WHERE id=$1 AND portfolio_id=$2",
    [aB.rows[0].id, pA.rows[0].id],
  );
  check("foreign assetId not resolvable in portfolio A", foreignAssetInsert.rowCount, 0);
} catch (error) {
  await c.query("ROLLBACK");
  console.error("ERROR", error.message);
  await c.end();
  process.exit(1);
}

await c.query("ROLLBACK");
const residual = await c.query("SELECT count(*)::int n FROM users WHERE email='tx-scope@test.local'");
check("no residual rows after rollback", residual.rows[0].n, 0);
await c.end();
process.exit(failures === 0 ? 0 : 1);
