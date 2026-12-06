<div align="center">

<img src="public/logo/logo.png" alt="Worthline" width="72" height="72" />

# Worthline

**Portfolio intelligence for crypto, equities and gold — priced in USD and Iranian Toman.**

[![CI](https://github.com/LeylaKhojasteh/portfolio-dashboard/actions/workflows/ci.yml/badge.svg)](https://github.com/LeylaKhojasteh/portfolio-dashboard/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)
[![Next.js](https://img.shields.io/badge/Next.js-16-black)](https://nextjs.org)
[![Prisma](https://img.shields.io/badge/Prisma-7-2D3748)](https://www.prisma.io)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6)](https://www.typescriptlang.org)

</div>

![Worthline dashboard](docs/screenshots/dashboard-light-1920x1080.png)

## Overview

Worthline is a full-stack portfolio dashboard for people who track mixed
holdings — crypto, equities, gold and cash — across two currencies. It keeps the
raw data honest: every valuation is anchored to an explicit FX rate and date,
missing or stale data is shown as unknown instead of being silently coerced to
zero, and every request is scoped to the signed-in owner.

The interface ships in English and Persian, with RTL layout, Jalali dates and
Toman-first formatting.

## Screenshots

| English | فارسی |
| --- | --- |
| ![English dashboard](docs/screenshots/dashboard-light-1440x900.png) | ![داشبورد فارسی](docs/screenshots/dashboard-fa-1440x900.png) |

Full-size captures: [English](docs/screenshots/dashboard-light-1920x1080.png) ·
[فارسی](docs/screenshots/dashboard-fa-1920x1080.png)

## Features

- **Unified dashboard** — total value, profit and loss, allocation, recent
  activity and portfolio growth in one view.
- **Multi-portfolio workspaces** — switch between portfolios without mixing
  data or ownership.
- **Assets and holdings** — manual valuations with explicit dates and
  currencies; per-asset history and freshness tracking.
- **Transaction ledger** — `BUY`, `SELL`, `DEPOSIT`, `WITHDRAW` and `TRANSFER`
  with quantity kinds, fees, external-flow flags and derived unit/amount
  values.
- **Analytics** — allocation donut and stacked bars, growth series, investment
  performance and daily external flows.
- **Live market data** — cached USD→Toman FX and asset quotes with explicit
  stale/failure states rather than fabricated prices.
- **Authentication** — Supabase Auth for identity and sessions, Prisma for
  application data, with idempotent user provisioning and tenant-scoped
  repositories.
- **Bilingual UI** — English and Persian dictionaries, RTL layout, Jalali dates,
  and locale-aware number and currency formatting.
- **Responsive shell** — desktop sidebar plus a mobile tab bar and compact
  controls.

## Tech stack

| Layer | Choice |
| --- | --- |
| Framework | Next.js 16 (App Router, Route Handlers) |
| UI | React 19, Tailwind CSS 4, Recharts, Lucide |
| Language | TypeScript 5 |
| Data | PostgreSQL (Supabase), Prisma 7 with the `pg` driver adapter |
| Auth | Supabase Auth + `@supabase/ssr` |
| Tests | Node's built-in test runner with type-stripping |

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

Finally, start the development server:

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
| `npm test` | Run the unit and contract test suite. |
| `npm run contract:emit` | Emit the Prisma data contract. |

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

## License

Released under the [MIT License](LICENSE).
