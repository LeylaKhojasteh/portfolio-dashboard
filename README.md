<div align="center">

<img src="public/logo/logo.png" alt="Worthline logo" width="88" height="88" />

# Worthline

### Portfolio intelligence for crypto, equities and gold — priced in USD and Iranian Toman.

<p>
  <a href="https://portfolio-dashboard-ven17.vercel.app"><strong>Live demo</strong></a>
  &nbsp;·&nbsp;
  <a href="#features">Features</a>
  &nbsp;·&nbsp;
  <a href="#getting-started">Getting started</a>
  &nbsp;·&nbsp;
  <a href="#documentation">Documentation</a>
</p>

[![CI](https://github.com/LeylaKhojasteh/portfolio-dashboard/actions/workflows/ci.yml/badge.svg)](https://github.com/LeylaKhojasteh/portfolio-dashboard/actions/workflows/ci.yml)
[![Live demo](https://img.shields.io/badge/live-demo-2f523d?style=flat-square)](https://portfolio-dashboard-ven17.vercel.app)
[![License: MIT](https://img.shields.io/badge/license-MIT-c9a227?style=flat-square)](LICENSE)
[![Next.js 16](https://img.shields.io/badge/Next.js-16-000000?style=flat-square)](https://nextjs.org)
[![Prisma 7](https://img.shields.io/badge/Prisma-7-2D3748?style=flat-square)](https://www.prisma.io)
[![TypeScript 5](https://img.shields.io/badge/TypeScript-5-3178C6?style=flat-square)](https://www.typescriptlang.org)

</div>

<a href="https://portfolio-dashboard-ven17.vercel.app">
  <img src="docs/screenshots/dashboard-light-1920x1080.png" alt="Worthline dashboard showing portfolio value, allocation and performance" width="100%" />
</a>

<p align="center">
  <sub>Demo workspace with sample data. Sign in or create an account to use the app.</sub>
</p>

## Why Worthline

Most portfolio trackers quietly guess. Worthline does not.

- **Every valuation has a date and a rate.** USD and Toman values are converted
  with an explicit FX snapshot, never a hard-coded or assumed exchange rate.
- **Unknown stays unknown.** Missing rates, stale quotes and ambiguous amounts
  are surfaced as unknown — never coerced to zero or silently treated as USD.
- **The ledger describes reality.** Deposits, withdrawals, transfers, buys,
  sells, fees and quantity kinds are modelled explicitly, so external cash flow
  is never mistaken for investment performance.
- **Ownership is enforced per request.** Every private route resolves the signed-in
  user and scopes data through `portfolio → owner`, not just by portfolio id.

## Features

- **Unified dashboard** — total value, profit and loss, allocation, recent
  activity and portfolio growth in one view.
- **Multi-portfolio workspaces** — switch between portfolios without mixing
  data or ownership.
- **Assets and holdings** — manual valuations with explicit dates and
  currencies, per-asset history and freshness tracking.
- **Transaction ledger** — `BUY`, `SELL`, `DEPOSIT`, `WITHDRAW` and `TRANSFER`
  with quantity kinds, fees, external-flow flags and derived unit/amount
  values.
- **Analytics** — allocation donut and stacked bars, growth series, investment
  performance and daily external flows.
- **Live market data** — cached USD→Toman FX and asset quotes with explicit
  stale/failure states rather than fabricated prices.
- **Authentication** — Supabase Auth for identity and sessions, Prisma for
  application data, with idempotent provisioning and tenant-scoped repositories.
- **Bilingual interface** — English and Persian dictionaries, RTL layout, Jalali
  dates, and locale-aware number and currency formatting.
- **Responsive shell** — desktop sidebar, mobile tab bar and compact controls
  designed for narrow screens.

## Screenshots

| English | فارسی |
| :---: | :---: |
| <img src="docs/screenshots/dashboard-light-1440x900.png" alt="English dashboard" width="480" /> | <img src="docs/screenshots/dashboard-fa-1440x900.png" alt="داشبورد فارسی" width="480" /> |

Full-resolution captures: [English](docs/screenshots/dashboard-light-1920x1080.png) ·
[فارسی](docs/screenshots/dashboard-fa-1920x1080.png)

## Tech stack

| Layer | Choice |
| --- | --- |
| Framework | Next.js 16 (App Router, Route Handlers, `proxy.ts` middleware) |
| UI | React 19, Tailwind CSS 4, Recharts, Lucide |
| Language | TypeScript 5 |
| Data | PostgreSQL (Supabase), Prisma 7 with the `pg` driver adapter |
| Auth | Supabase Auth + `@supabase/ssr` |
| Tests | Node's built-in test runner with type stripping |

## Architecture

```mermaid
flowchart LR
    B["Browser"] --> N["Next.js App Router"]
    B --> A["Supabase Auth"]
    A --> N
    N --> R["Route handlers"]
    R --> D["Services and repositories"]
    D --> P["Prisma 7"]
    P --> DB[("PostgreSQL / Supabase")]
    R --> M["FX and quote providers"]
```

Domain logic lives in `src/lib` and stays independent of transport and UI. Route
handlers validate input, resolve the caller's portfolio context, call a service
or repository, and return DTOs. Client components consume the typed API layer in
`src/lib/api-client`.

## Getting started

### Prerequisites

- Node.js **22.6+** (the test suite uses `--experimental-transform-types`)
- A PostgreSQL database — a Supabase project is the intended setup
- npm

### Install

```bash
git clone https://github.com/LeylaKhojasteh/portfolio-dashboard.git
cd portfolio-dashboard
npm install
cp .env.example .env
```

Fill in `.env` (see below), then prepare the database:

```bash
psql "$DATABASE_URL" -f prisma/sql/00_financial_tables.sql
npx prisma migrate resolve --applied 0000_baseline
npx prisma migrate deploy
```

Start the development server:

```bash
npm run dev
```

Open <http://localhost:3000>.

> The full database sequence, migration history and legacy-data notes are in
> [`docs/database-setup.md`](docs/database-setup.md).

## Environment variables

| Variable | Required | Purpose |
| --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Yes | Supabase project URL (must host the same Postgres database). |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Yes | Supabase anon key used by the browser client. |
| `DATABASE_URL` | Yes | Server-only Postgres connection string (Supabase pooler). |
| `BACKFILL_OWNER_AUTH_USER_ID` | No | Explicit Supabase user UUID for legacy-data backfill scripts. |

Never commit real values. `.env.example` documents the full contract.

## Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Start the Next.js development server. |
| `npm run build` | Generate the Prisma client and build for production. |
| `npm start` | Serve the production build. |
| `npm run lint` | Run ESLint. |
| `npm run typecheck` | Generate Next.js route types and run TypeScript. |
| `npm test` | Run the unit and contract test suite. |
| `npm run contract:emit` | Emit the Prisma data contract. |

`npm test` runs **102** contract and unit tests covering FX conversion, unknown
and stale data, date boundaries, transaction interpretation, quote parsing,
allocation, performance and tenant security.

## Deployment

The app deploys to Vercel. Configure the variables from the environment table in
the hosting project, then apply migrations against the production database as
part of the release:

```bash
npx prisma migrate deploy
```

## Project structure

```text
src/
  app/            App Router pages, layouts and API route handlers
  components/     UI primitives, dashboard, charts, layout and auth components
  lib/            Domain logic, repositories, services, auth, FX, i18n, API clients
  locales/        English and Persian dictionaries
  types/          Shared TypeScript types
prisma/
  schema.prisma   Database schema
  migrations/     Applied migrations
  sql/            Pre-migration bootstrap SQL
scripts/          Operational, verification and backfill scripts
docs/             Architecture, auth/tenancy and data-contract documentation
```

## Documentation

- [Data contract](docs/data-contract.md) — holdings, transactions, dates and
  performance semantics.
- [Auth and tenancy](docs/auth-tenancy.md) — identity mapping, ownership scoping
  and request flow.
- [Database setup](docs/database-setup.md) — migration history and fresh-database
  bootstrap.
- [Quotes](docs/quotes.md) — market-data providers, caching and failure states.
- [Quantity baseline](docs/quantity-baseline.md) — units, monetary amounts and
  derived values.

## Contributing

Issues and pull requests are welcome. Before opening a PR, run:

```bash
npm run lint
npm run typecheck
npm test
```

## Privacy

This public repository contains code and generic architecture documentation
only. All screenshots use sample data; owner-specific captures, transaction
mappings and portfolio data are kept out of version control.

## License

Released under the [MIT License](LICENSE).
