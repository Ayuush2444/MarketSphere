# Assessment 07 — Inventory reservation engine

## Objective

Guarantee stock integrity during concurrency, idempotent adjustment, consumption and expiry.

## Implementation and acceptance

- Review [implementation](../../../apps/api/src/commerce.ts) against the handbook requirement.
- Verify the main success path and evaluate applicable validation, ownership, and foreseeable failure behavior.
- Re-run the local test sequence from the project README and compare the outputs in the assessment evidence folder.
- Demonstrate the relevant UI, endpoint, inputs and database behavior where applicable.

## Traceability

| Requirement | Implementation source | Verification |
| --- | --- | --- |
| Guarantee stock integrity during concurrency, idempotent adjustment, consumption and expiry. | `apps/api/src/commerce.ts` | Two-client last-unit test, expiry, stock drift, payment reconciliation |

## Evidence and completion decision

See [assessment evidence](../../../evidence/assessment-07/README.md). Captured paths are relative to the evidence directory.

Database locking, expiry, ledger and reconciliation are present. High-load and long-running contention coverage is open.

Status: Partial. The listed follow-up requirements remain open.

## Detailed request checklist

Objective:

Implement stock reservation, expiry, release, concurrent checkout protection, order transitions and idempotent stock movements.

Required implementation:

- Stock reservation.
- Reservation expiry.
- Stock release.
- Reservation confirmation.
- Atomic stock updates.
- Database locking or an appropriate concurrency-control mechanism.
- Transactional checkout.
- Idempotency keys.
- Stock ledger.
- Duplicate movement protection.
- Order state transitions.
- Background expiry jobs.

Critical scenario:

Two customers attempt to purchase the last available unit simultaneously.

Only one customer must successfully reserve it.

Required evidence:

- Reservation lifecycle diagram.
- Stock movement logs.
- Concurrency test results.
- Overselling prevention test.
- Duplicate reservation test.
- Reservation expiration test.
- Stock release test.
- Database transaction evidence.
- Before/after stock screenshots.
- Regression test results.
