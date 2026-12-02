# Payment and order mismatch

## Reproduction

Reserve a synthetic order. In the test fixture, set its local payment record to succeeded while the order is pending.

## Symptoms and root cause

The payment and order would diverge if payment state were written outside the checkout/payment transaction.

## Recovery and prevention

The admin action locks the order, requires a recorded successful payment and intact reservation ledger, consumes inventory and creates shipments in one transaction.

## Verification

The test asserts a paid order, one shipment and one payment_reconciliations record after repeated reconciliation.

See [captured API tests](../../../../evidence/test-reports/api.txt), [service logs](../../../../evidence/logs), and [benchmarks](../../../../evidence/benchmarks).
