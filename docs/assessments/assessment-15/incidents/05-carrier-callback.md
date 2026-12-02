# Failed shipping callback

## Reproduction

Submit a signed delivered event while a synthetic shipment is picking. Process callbacks, then record packed and dispatched and retry.

## Symptoms and root cause

The event is authentic but arrives before prerequisites, so applying it would skip fulfillment steps.

## Recovery and prevention

The worker stores retry attempts and schedules bounded retry. The API deduplicates by provider event ID and validates payload consistency.

## Verification

The test verifies one rejected attempt, a successful second attempt, a deduplicated replay and the final delivered order.

See [captured API tests](../../../../evidence/test-reports/api.txt), [service logs](../../../../evidence/logs), and [benchmarks](../../../../evidence/benchmarks).
