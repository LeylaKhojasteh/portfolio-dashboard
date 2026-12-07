# Quantity baseline

Worthline records monetary valuations for holdings, not unit counts. This
distinction matters when a later feature wants to value an asset with a live
price.

## Why monetary holdings do not prove quantity

If `asset_holdings.amount` is money, dividing it by a current price produces a
number that looks like units but is not verified inventory. The application does
not do that.

## What a quantity-based valuation needs

One of:

1. an explicit opening quantity per asset at a known date, or
2. a complete ledger with a verified starting quantity.

Until then:

- live `units × price` valuation is available only for assets with recorded
  units from a known starting point;
- a SELL is still recorded even when the running balance cannot be verified;
- "insufficient balance" is never inferred from an unknown starting point.

## Unknown is not zero

A missing ledger row is unknown, not zero. Cost basis is a separate requirement
and is not needed merely to compute a current market value.
