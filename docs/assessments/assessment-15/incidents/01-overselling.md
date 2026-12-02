# Overselling

## Reproduction

Two independent carts each contain the last unit of a synthetic variant. Submit checkout concurrently as separate users.

## Symptoms and root cause

Both requests see pre-checkout catalog availability. Without the stock lock, each could reserve the same unit.

## Recovery and prevention

Checkout locks stock rows by variant and warehouse and applies a bounded reservation. The losing request receives 409.

## Verification

The Supertest assertion expects one 201 and one 409. A replay returns the original order and cannot create another reservation.

See [captured API tests](../../../../evidence/test-reports/api.txt), [service logs](../../../../evidence/logs), and [benchmarks](../../../../evidence/benchmarks).
