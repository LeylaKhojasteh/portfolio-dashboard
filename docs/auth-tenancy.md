# Auth & tenancy (Supabase Auth + Prisma)

Supabase Auth owns identity, passwords and sessions. Prisma owns application and
financial data. The two are linked by `users.auth_user_id` (Supabase
`auth.users.id`).

## Identity mapping

- `users` is the application profile, **not** an auth source. It keeps its
  integer `id` and the `portfolios.owner_id` relation, plus a new nullable unique
  `auth_user_id` (UUID) and a now-nullable `password_hash`.
- Mapping uses **only** the verified Supabase id. `ensureAppUser` is idempotent
  and race-safe (unique `auth_user_id`, P2002 re-read).
- A pre-existing row with the same email but no/other link is an
  `EmailConflictError` (409) and is **never** claimed by email or first signup.
- No parallel User table and no fabricated password/hash is created.

## Request flow

1. `getAuthUser()` calls `supabase.auth.getUser()` (server-validated) and returns
   the verified id/email or null. Missing env throws `AuthConfigError` — there is
   no public fallback.
2. `requireUser()` resolves the app user; `requirePortfolioContext(rawId)` parses
   the id (400 if invalid), proves ownership (404 if not owned or missing) and
   returns `{ userId, portfolioId }`.
3. `withPortfolio` / `withUser` wrap every private route handler and map errors:
   400 invalid input, 401 unauthenticated, 404 not owned, 409 email conflict,
   500 configuration error.

`proxy.ts` (Next.js 16's renamed middleware) refreshes session cookies and
redirects unauthenticated users off dashboard pages, but it is **defence in
depth only** — every route re-verifies.

## Ownership scoping

- `assetRepository`, `holdingsRepository`, `transactionRepository` all take a
  `portfolioId` and filter through `asset → portfolio → owner`.
- `assetId` filters are combined with the portfolio scope, so they cannot bypass
  ownership. `getRecentTransactions`, `getAllTransactions`, `getAllHoldings` and
  both analytics/performance services are scoped.
- `market_indicators` is shared and not per-user.
- Responses carry `Cache-Control: private, no-store`.

## Portfolio management

- `GET/POST /api/portfolios`, `PATCH /api/portfolios/:id` (rename), all
  owner-scoped. No delete in this stage.
- The client keeps the selected portfolio in `PortfolioProvider`; the selection
  is a UI preference only. Requests include `portfolioId`; each consumer's
  `cancelled` flag plus `portfolioId` deps drops late responses from a previous
  portfolio. Sign-out clears Supabase cookies, local state and the stored id.

## Migration status

Applied to this project's development database (Supabase `postgres`, the only
destination configured, no production evidence):

| migration | content | status |
|---|---|---|
| `0000_baseline` | records the four pre-existing financial tables as the baseline (no DDL) | **applied (resolved)** |
| `0001_auth_portfolios` | users, portfolios, sessions, accounts, password_reset_tokens; `assets.portfolio_id` | **applied** |
| `0002_supabase_identity` | `users.auth_user_id UUID UNIQUE`; `password_hash` nullable | **applied** |
| `0003_private_table_hardening` | RLS on the private tables + revoke anon/authenticated | **applied** |
| `0004_transaction_semantics` | `transactions.price_currency`, `fee_currency`, `is_external` | **applied** |
| `0005_transaction_quantity_kind` | `transactions.quantity_kind` | **applied** |
| `0006_asset_quote_symbol` | `assets.quote_symbol` (optional Binance instrument) | **applied** |
| `0007_transaction_monetary_amount` | `transactions.monetary_amount` (owner-confirmed principal) | **applied** |

The owner-dependent backfill is **not** a migration; it is the standalone,
dry-run-by-default `scripts/backfill-default-portfolio.mjs`.

Data preservation verified: assets unchanged, asset_holdings unchanged (sum
[redacted]; dates [redacted dates]), transactions unchanged, market_indicators
2→2. a later holding keeps its recorded date and amount. Only `assets.portfolio_id`
(all NULL) and the new auth tables were added. `prisma migrate status`: up to
date.

## Email link responsibilities (exactly one per template)

- `/auth/callback` — the default. Handles the PKCE `?code=` link produced by
  Supabase's `{{ .ConfirmationURL }}` for signup confirmation, password
  recovery and magic links; exchanges the code, then redirects to the sanitized
  `next` path (default `/`). Invalid/expired links go to
  `/login?error=invalid_link`.
- `/auth/confirm` — only if a template links directly with
  `?token_hash=&type=`. It calls `verifyOtp` and redirects the same way.

Configure both in Supabase → Authentication → URL Configuration:
- **Site URL** = the app origin.
- **Redirect URLs** = `<origin>/auth/callback` (and `<origin>/auth/confirm` if a
  template uses token hashes). Add both the dev origin (e.g.
  `http://localhost:3000`) and the production origin.
Password reset returns to `/reset-password`, which checks for a valid recovery
session before showing the form.

## Legacy backfill

`scripts/backfill-default-portfolio.mjs` is dry-run by default. It requires an
explicit `BACKFILL_OWNER_AUTH_USER_ID` (UUID that is linked to an application
user), aborts unless the tables exist, refuses to overwrite an existing
`portfolio_id`, and never touches amounts, dates, holdings or transactions. Run
with `--apply` only after the owner is linked.

## External configuration

- `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `DATABASE_URL` —
  all set. Supabase Auth connectivity verified (GoTrue health 200; a bogus login
  returns `invalid_credentials`).
- Supabase URL Configuration as described above.
- Private-table hardening applied by `0003_private_table_hardening`: RLS enabled
  on the nine private tables and `anon`/`authenticated` privileges revoked. The
  owner role (Prisma) and `service_role` keep full access; the Data API cannot
  read the tables directly.

## Remaining limitations

- No owner account exists yet (`auth.users` is empty), so legacy data has not
  been backfilled. This needs the owner to sign up, confirm email and sign in,
  then run the backfill with their Supabase UUID.
- End-to-end Auth (register/confirm/login/recovery) has not been exercised with
  a real account; it requires the owner's action. Unauthenticated HTTP behaviour
  is verified (private APIs 401, protected pages redirect to `/login`).
- The tenancy scoping is verified on the real database by
  `scripts/tenancy-check.mjs` (rolled back). No browser binary is available, so
  no browser-based UI check was run.

