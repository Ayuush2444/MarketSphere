# Assessment 15 — Marketplace incident simulation

## Objective

Demonstrate overselling, stale stock, payment discrepancy, slow search, callback failure and duplicate refunds.

## Implementation and acceptance

- Review [implementation](../../../docs/assessments/assessment-15/incidents) against the handbook requirement.
- Verify the main success path and evaluate applicable validation, ownership, and foreseeable failure behavior.
- Re-run the local test sequence from the project README and compare the outputs in the assessment evidence folder.
- Demonstrate the relevant UI, endpoint, inputs and database behavior where applicable.

## Traceability

| Requirement | Implementation source | Verification |
| --- | --- | --- |
| Demonstrate overselling, stale stock, payment discrepancy, slow search, callback failure and duplicate refunds. | `docs/assessments/assessment-15/incidents` | Five integrated incident tests and before/after search plans |

## Evidence and completion decision

See [assessment evidence](../../../evidence/assessment-15/README.md). Captured paths are relative to the evidence directory.

Targeted regressions and incident reports are present. Full incident recordings, operator metrics and a live evaluator exercise are open.

Status: Partial. The listed follow-up requirements remain open.

## Detailed request checklist

Objective:

Resolve overselling, stale stock, payment/order mismatch, slow search, failed shipping callback and duplicate refund.

Build a reproducible incident simulation environment.

Implement six incident scenarios:

### Incident 1: Overselling

Simulate simultaneous purchases of the last available unit.

Expected resolution: only one reservation succeeds.

### Incident 2: Stale stock

Simulate inconsistent stock data.

Expected resolution: identify the discrepancy, reconcile stock and record the correction.

### Incident 3: Payment/order mismatch

Simulate payment success without correct order completion.

Expected resolution: reconcile payment and order states without creating duplicate orders.

### Incident 4: Slow search

Simulate a poorly performing search query.

Expected resolution: inspect query performance, introduce appropriate indexes or optimization and benchmark before and after.

### Incident 5: Failed shipping callback

Simulate a failed shipping provider callback.

Expected resolution: retry safely, preserve event state and avoid duplicate fulfillment.

### Incident 6: Duplicate refund

Send the same refund event multiple times.

Expected resolution: only one refund is processed.

For every incident create:

- Incident description.
- Reproduction steps.
- Initial symptoms.
- Logs.
- Database inspection.
- Root cause analysis.
- Resolution.
- Code change.
- Regression test.
- Verification output.
- Prevention strategy.
- Before/after performance evidence where applicable.

Create individual RCA reports for all six incidents.
