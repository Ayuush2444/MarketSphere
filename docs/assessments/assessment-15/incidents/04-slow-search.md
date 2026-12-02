# Slow search

## Reproduction

Run the search benchmark on its temporary 50,000-row synthetic table. Inspect the EXPLAIN ANALYZE output before and after the GIN index.

## Symptoms and root cause

The full-text predicate must process and scan unmatched rows without an index.

## Recovery and prevention

Create a GIN index over the search vector. The production catalog migration indexes the same expression the catalog route queries.

## Verification

Five samples per case are stored in search-plans.json. The test table is transaction-local. The sample measures query execution under a controlled selectivity.

See [captured API tests](../../../../evidence/test-reports/api.txt), [service logs](../../../../evidence/logs), and [benchmarks](../../../../evidence/benchmarks).
