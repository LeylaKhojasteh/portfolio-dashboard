# Data contract

This document defines the invariants Worthline relies on when it reads
holdings, transactions, dates and market data. It intentionally contains no
owner data.

## 1. Money and units are different things

- `asset_holdings.amount` is a recorded **monetary valuation**, not a unit count.
- A transaction `quantity` is meaningful only together with its `quantity_kind`:
  - `in-kind` — the quantity is asset units.
  - `cash` — the quantity is a money amount.
  - `NULL` — the interpretation is unknown and must not be guessed.
- Dividing a monetary valuation by a price does not produce a trustworthy unit
  count.

## 2. Dates

- A **transaction date** is not a **portfolio valuation date**.
- Each holding has its own `record_date`; freshness is evaluated per date.
- Adding a new holding does not revalue unrelated holdings.
- Date-only columns are read as date-only values and are never shifted by a
  timezone conversion.

## 3. Currencies and FX

- Every monetary value carries an explicit currency.
- A USD→Toman conversion requires an explicit rate and a rate date.
- A later rate must never be used for an earlier valuation, and a rate is never
  assumed to be 1.
- `IRR` is not `TOMAN`; the 10× difference is never guessed.

## 4. Unknown versus zero

- Missing rates, stale quotes and ambiguous amounts are **unknown**.
- Unknown is rendered as an em dash, never as `0`, `1` or an assumed USD value.
- A genuinely zero value is different from an unknown value and stays zero.
- An absent ledger row does not prove zero ownership.

## 5. Completeness

- A valuation is complete only when every asset present on that date has a
  fresh value.
- An asset added later cannot make an earlier valuation complete.
- One unknown holding invalidates the total for that date; it does not silently
  drop out.

## 6. Transactions and performance

- `BUY` and `SELL` are internal trades, not external cash flow.
- `DEPOSIT` and `WITHDRAW` may represent external principal; `TRANSFER` is
  internal.
- Fees are part of the ledger and affect investment return.
- External flow is separated from investment performance:
  `PnL = end − start − net external inflow`.
- An uncertain row invalidates only the metrics it touches.

## 7. Display

- Amounts are converted exactly once, from the canonical USD value.
- Toman is written in full; compact notation is not used for money.
- Unknown values stay unknown in every display format.

## 8. Enforcement

The contract is exercised by the test suite in
`src/lib/data-contract.test.mjs`, `src/lib/transaction-contract.test.mjs`,
`src/lib/fx.test.mjs` and `src/lib/stage4.test.mjs`.
