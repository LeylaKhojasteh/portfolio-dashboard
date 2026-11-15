/**
 * Import the legacy local `portfolio_db` dump into a new Supabase/Neon DB.
 *
 * The dump only has financial tables (assets, valuations, transactions,
 * market indicators); it has no users or portfolios. This script attaches the
 * imported data to an existing app user + portfolio, so sign up in the app and
 * log in once before applying.
 *
 * Usage:
 *   node scripts/import-legacy-dump.mjs --dump "C:\path\portfolio.dump" --email you@example.com
 *   node scripts/import-legacy-dump.mjs --dump "C:\path\portfolio.dump" --email you@example.com --apply
 *
 * Dry-run is the default; pass --apply to write. Existing assets in the target
 * portfolio abort the import rather than mixing or duplicating data.
 */
import "dotenv/config";
import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";
import path from "node:path";
import pg from "pg";

const args = process.argv.slice(2);
const flag = (name) => args.includes(name);
const value = (name, fallback = null) => {
  const index = args.indexOf(name);
  return index >= 0 && args[index + 1] ? args[index + 1] : fallback;
};

const dumpPath = value("--dump");
const email = value("--email");
const portfolioName = value("--portfolio", "Main");
const apply = flag("--apply");

if (!dumpPath) {
  console.error("Missing --dump <path to portfolio.dump>");
  process.exit(1);
}
// In apply mode the email is optional when the new database has exactly one
// app user (the usual case right after the first sign-up).
if (!existsSync(dumpPath)) {
  console.error(`Dump not found: ${dumpPath}`);
  process.exit(1);
}

function findPgRestore() {
  if (process.env.PG_RESTORE) return process.env.PG_RESTORE;
  const candidates = [
    "C:\\Program Files\\PostgreSQL\\18\\bin\\pg_restore.exe",
    "C:\\Program Files\\PostgreSQL\\17\\bin\\pg_restore.exe",
    "C:\\Program Files\\PostgreSQL\\16\\bin\\pg_restore.exe",
  ];
  for (const candidate of candidates) if (existsSync(candidate)) return candidate;
  return "pg_restore";
}

function unescapeCopy(raw) {
  if (raw === "\\N") return null;
  return raw.replace(/\\(.)/g, (_, ch) => {
    switch (ch) {
      case "t": return "\t";
      case "n": return "\n";
      case "r": return "\r";
      case "b": return "\b";
      case "f": return "\f";
      case "v": return "\v";
      case "\\": return "\\";
      default: return ch;
    }
  });
}

function parseDump(file) {
  const sql = execFileSync(findPgRestore(), ["-a", "-f", "-", file], {
    encoding: "utf8",
    maxBuffer: 64 * 1024 * 1024,
  });

  const tables = new Map();
  const copy = /^COPY public\.(\w+) \(([^)]+)\) FROM stdin;\r?\n([\s\S]*?)^\\\.\s*$/gm;
  let match;
  while ((match = copy.exec(sql))) {
    const columns = match[2].split(",").map((column) => column.trim());
    const rows = match[3]
      .split(/\r?\n/)
      .filter((line) => line.length > 0)
      .map((line) => {
        const values = line.split("\t").map(unescapeCopy);
        return Object.fromEntries(columns.map((column, index) => [column, values[index] ?? null]));
      });
    tables.set(match[1], rows);
  }

  for (const name of ["assets", "asset_holdings", "transactions", "market_indicators"]) {
    if (!tables.has(name)) throw new Error(`Dump is missing table data: ${name}`);
  }
  return tables;
}

const tables = parseDump(dumpPath);
const assets = tables.get("assets");
const holdings = tables.get("asset_holdings");
const transactions = tables.get("transactions");
const markets = tables.get("market_indicators");

console.log("Parsed dump:", path.basename(dumpPath));
console.log(`  assets: ${assets.length}`);
console.log(`  valuations: ${holdings.length}`);
console.log(`  transactions: ${transactions.length}`);
console.log(`  market indicators: ${markets.length}`);
console.log(`  asset names: ${assets.map((asset) => asset.name).join(", ")}`);

if (!apply) {
  console.log("\nDry-run only. Re-run with --apply after the new database is migrated and you have signed up.");
  process.exit(0);
}

const connectionString = process.env.DATABASE_URL;
if (!connectionString) {
  console.error("DATABASE_URL is not set in .env");
  process.exit(1);
}

const client = new pg.Client({
  connectionString,
  ssl: { rejectUnauthorized: false },
});

await client.connect();
try {
  let user;
  if (email) {
    user = await client.query(
      "select id, email from users where lower(email) = lower($1) order by id limit 1",
      [email],
    );
    if (user.rowCount === 0) {
      throw new Error(
        `No app user found for ${email}. Sign up, log in once so /api/portfolios creates the row, then retry.`,
      );
    }
  } else {
    user = await client.query("select id, email from users order by id");
    if (user.rowCount === 0) {
      throw new Error(
        "No app user exists yet. Sign up, log in once so /api/portfolios creates the row, then retry.",
      );
    }
    if (user.rowCount > 1) {
      throw new Error("More than one app user exists; pass --email to choose the owner.");
    }
  }
  const userId = user.rows[0].id;
  console.log(`Owner: ${user.rows[0].email} (user id ${userId})`);

  const existing = await client.query(
    `select p.id, p.name, (select count(*)::int from assets a where a.portfolio_id = p.id) as asset_count
       from portfolios p where p.owner_id = $1 order by p.id`,
    [userId],
  );

  let target = existing.rows.find((row) => row.name === portfolioName && row.asset_count === 0);
  if (!target) target = existing.rows.find((row) => row.asset_count === 0);
  if (!target) {
    const nameTaken = existing.rows.some((row) => row.name === portfolioName);
    const finalName = nameTaken ? `${portfolioName} (imported)` : portfolioName;
    const created = await client.query(
      "insert into portfolios (name, owner_id) values ($1, $2) returning id, name",
      [finalName, userId],
    );
    target = { ...created.rows[0], asset_count: 0 };
  }

  await client.query("begin");
  try {
    const idMap = new Map();
    for (const asset of assets) {
      const inserted = await client.query(
        `insert into assets (name, type, location, description, native_currency, portfolio_id)
         values ($1, $2, $3, $4, $5, $6) returning id`,
        [
          asset.name,
          asset.type,
          asset.location,
          asset.description,
          asset.native_currency,
          target.id,
        ],
      );
      idMap.set(String(asset.id), inserted.rows[0].id);
    }

    for (const holding of holdings) {
      const assetId = idMap.get(String(holding.asset_id));
      if (!assetId) throw new Error(`Valuation references unknown asset ${holding.asset_id}`);
      await client.query(
        `insert into asset_holdings (asset_id, record_date, amount, notes)
         values ($1, $2, $3, $4)`,
        [assetId, holding.record_date, holding.amount, holding.notes],
      );
    }

    for (const market of markets) {
      await client.query(
        `insert into market_indicators (indicator_date, usd_to_toman, btc_to_usd, gold18_to_toman, notes)
         values ($1, $2, $3, $4, $5)
         on conflict (indicator_date) do nothing`,
        [
          market.indicator_date,
          market.usd_to_toman,
          market.btc_to_usd,
          market.gold18_to_toman,
          market.notes,
        ],
      );
    }

    for (const tx of transactions) {
      const assetId = idMap.get(String(tx.asset_id));
      if (!assetId) throw new Error(`Transaction references unknown asset ${tx.asset_id}`);
      const toAssetId = tx.to_asset_id === null ? null : idMap.get(String(tx.to_asset_id)) ?? null;
      await client.query(
        `insert into transactions
           (asset_id, transaction_type, quantity, price_per_unit, fee, transaction_date,
            group_id, notes, from_location, to_location, to_asset_id)
         values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)`,
        [
          assetId,
          tx.transaction_type,
          tx.quantity,
          tx.price_per_unit,
          tx.fee,
          tx.transaction_date,
          tx.group_id,
          tx.notes,
          tx.from_location,
          tx.to_location,
          toAssetId,
        ],
      );
    }

    await client.query("commit");
    console.log(`\nImported into portfolio "${target.name}" (id=${target.id}).`);
    console.log(`  assets: ${assets.length}`);
    console.log(`  valuations: ${holdings.length}`);
    console.log(`  transactions: ${transactions.length}`);
    console.log(`  market indicators: ${markets.length}`);
    console.log("Refresh the app and select this portfolio.");
  } catch (error) {
    await client.query("rollback");
    throw error;
  }
} finally {
  await client.end();
}
