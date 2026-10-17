# Database setup

## Current (existing) database

Already migrated and in use. `prisma migrate status` reports **up to date**:

| migration | content |
|---|---|
| `0000_baseline` | records the four pre-existing financial tables (no DDL) |
| `0001_auth_portfolios` | users, portfolios, sessions, accounts, password_reset_tokens, `assets.portfolio_id` |
| `0002_supabase_identity` | `users.auth_user_id UUID UNIQUE`, `password_hash` nullable |
| `0003_private_table_hardening` | RLS on the private tables + revoke anon/authenticated |
| `0004_transaction_semantics` | `transactions.price_currency`, `fee_currency`, `is_external` |
| `0005_transaction_quantity_kind` | `transactions.quantity_kind` |
| `0006_asset_quote_symbol` | `assets.quote_symbol` |
| `0007_transaction_monetary_amount` | `transactions.monetary_amount` |

Do not run `migrate reset`, `db push`, or edit applied migrations. The baseline
row is already recorded; its checksum must not be changed.

## Building a fresh development database

The four financial tables predate Prisma migrations, so a fresh database is
built in three steps (the same order the current database followed):

```bash
# 1. Create the four pre-migration financial tables
psql "$DATABASE_URL" -f prisma/sql/00_financial_tables.sql

# 2. Record the baseline (the tables now exist; do not execute 0000's body)
npx prisma migrate resolve --applied 0000_baseline

# 3. Apply the incremental schema migrations
npx prisma migrate deploy
```

`prisma/sql/00_financial_tables.sql` intentionally creates `assets` WITHOUT
`portfolio_id`; that column is added by `0001`. This path has not been executed
against a throwaway database in this environment (no separate database was
available); it is provided as the documented, reviewed sequence.

## Seed / legacy data

- No seed data is created by migrations.
- Legacy assets are attached to an explicit owner's `Default` portfolio by the
  dry-run script `scripts/backfill-default-portfolio.mjs`
  (`BACKFILL_OWNER_AUTH_USER_ID` must be a Supabase UUID already linked to an
  application `users` row).
