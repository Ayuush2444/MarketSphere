# Duplicate refund

## Reproduction

Return the delivered synthetic line, approve it, mark it received and submit the refund action twice.

## Symptoms and root cause

A retry after ambiguous network delivery can otherwise post multiple financial records.

## Recovery and prevention

The service locks the return row, checks the transition, and writes one refunds row keyed by return ID.

## Verification

The lifecycle test verifies the repeated action produces a single refund of 2,000 cents.

See [captured API tests](../../../../evidence/test-reports/api.txt), [service logs](../../../../evidence/logs), and [benchmarks](../../../../evidence/benchmarks).
