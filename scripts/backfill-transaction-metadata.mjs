/**
 * Owner-scoped, metadata-only correction of transaction columns for a selected portfolio
 * (the verified Default portfolio). NO financial values change.
 *
 * Fills (only where currently NULL, never overwriting explicit metadata):
 *   price_currency : the asset's valid native_currency, for priced BUY/SELL and
 *                    for DEPOSIT/WITHDRAW amounts (owner-confirmed convention)
 *   fee_currency   : "USD" where fee IS NOT NULL (owner: fees are USD)
 *   is_external    : true for DEPOSIT/WITHDRAW, false for BUY/SELL/TRANSFER
 * Leaves quantity_kind NULL, and never touches quantity/price/fee/date/group/
 * location/notes/relationships.
 */
import "dotenv/config";
import pg from "pg";

const PORTFOLIO_ID = 7;
const SUPPORTED = new Set(["USD", "TOMAN"]);

const client = new pg.Client({ connectionString: process.env.DATABASE_URL, ssl: { rejectUnauthorized: false } });
await client.connect();

const q = async (sql, params = []) => (await client.query(sql, params)).rows;

const portfolio = await q("SELECT id, owner_id FROM portfolios WHERE id = $1", [PORTFOLIO_ID]);
if (portfolio.rowCount === 0) {
  console.error(`ABORT: portfolio ${PORTFOLIO_ID} not found`);
  process.exit(1);
}
console.log(`portfolio ${PORTFOLIO_ID} owner_id=${portfolio[0].owner_id}`);

const unsupported = await q(
  `SELECT t.id, a.native_currency FROM transactions t JOIN assets a ON a.id=t.asset_id
   WHERE a.portfolio_id=$1 AND (a.native_currency IS NULL OR NOT (a.native_currency = ANY($2)))`,
  [PORTFOLIO_ID, [...SUPPORTED]],
);
const conflicts = await q(
  `SELECT t.id, t.price_currency, a.native_currency FROM transactions t JOIN assets a ON a.id=t.asset_id
   WHERE a.portfolio_id=$1 AND t.price_currency IS NOT NULL AND t.price_currency <> a.native_currency
     AND t.transaction_type IN ('BUY','SELL','DEPOSIT','WITHDRAW')`,
  [PORTFOLIO_ID],
);
if (conflicts.length) console.log("CONFLICTS (left untouched):", JSON.stringify(conflicts));
if (unsupported.length) console.log("UNSUPPORTED native_currency (left untouched):", JSON.stringify(unsupported));

const before = (await q(
  `SELECT count(*)::int total,
          count(*) FILTER (WHERE t.price_currency IS NULL)::int pc_null,
          count(*) FILTER (WHERE t.fee_currency IS NULL AND t.fee IS NOT NULL)::int fc_null,
          count(*) FILTER (WHERE t.is_external IS NULL)::int ext_null
   FROM transactions t JOIN assets a ON a.id=t.asset_id WHERE a.portfolio_id=$1`,
  [PORTFOLIO_ID],
))[0];
console.log("before:", JSON.stringify(before));

await client.query("BEGIN");
try {
  const pc = await client.query(
    `UPDATE transactions t SET price_currency = a.native_currency
     FROM assets a
     WHERE a.id = t.asset_id AND a.portfolio_id = $1
       AND t.price_currency IS NULL
       AND t.transaction_type IN ('BUY','SELL','DEPOSIT','WITHDRAW')
       AND a.native_currency = ANY($2)`,
    [PORTFOLIO_ID, [...SUPPORTED]],
  );
  const fc = await client.query(
    `UPDATE transactions t SET fee_currency = 'USD'
     FROM assets a
     WHERE a.id = t.asset_id AND a.portfolio_id = $1
       AND t.fee_currency IS NULL AND t.fee IS NOT NULL`,
    [PORTFOLIO_ID],
  );
  const ext = await client.query(
    `UPDATE transactions t SET is_external = (t.transaction_type IN ('DEPOSIT','WITHDRAW'))
     FROM assets a
     WHERE a.id = t.asset_id AND a.portfolio_id = $1 AND t.is_external IS NULL`,
    [PORTFOLIO_ID],
  );
  await client.query("COMMIT");
  console.log(`applied: price_currency=${pc.rowCount}, fee_currency=${fc.rowCount}, is_external=${ext.rowCount}`);
} catch (error) {
  await client.query("ROLLBACK");
  console.error("ABORT/ROLLBACK:", error.message);
  await client.end();
  process.exit(1);
}

const after = (await q(
  `SELECT count(*)::int total,
          count(*) FILTER (WHERE t.price_currency IS NULL)::int pc_null,
          count(*) FILTER (WHERE t.fee_currency IS NULL AND t.fee IS NOT NULL)::int fc_null,
          count(*) FILTER (WHERE t.is_external IS NULL)::int ext_null,
          count(*) FILTER (WHERE t.quantity_kind IS NOT NULL)::int qk_set
   FROM transactions t JOIN assets a ON a.id=t.asset_id WHERE a.portfolio_id=$1`,
  [PORTFOLIO_ID],
))[0];
console.log("after:", JSON.stringify(after));
await client.end();
