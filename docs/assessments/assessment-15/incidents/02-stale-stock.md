# Stale stock

## Reproduction

Create a synthetic variant with one opening ledger movement. In the test database, set its projected on-hand quantity to zero.

## Symptoms and root cause

Stock displays zero while the ledger records one unit. The projection diverged from its append-only history.

## Recovery and prevention

Admin reconciliation locks the stock row, rebuilds quantities from the ledger, and records previous and corrected values in stock_reconciliations.

## Verification

The recovery test observes 0 → 1, rejects the customer role and verifies an unchanged replay.

See [captured API tests](../../../../evidence/test-reports/api.txt), [service logs](../../../../evidence/logs), and [benchmarks](../../../../evidence/benchmarks).
