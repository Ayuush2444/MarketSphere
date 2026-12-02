# Capstone evidence

The two-client concurrency test uses independent accounts and a one-unit stock fixture. One checkout wins and one receives a conflict. Replaying the winning key returns the same order. Signed payment deliveries are deduplicated, and reissuing the refund writes a single refund record.

- [API test output](../../test-reports/api.txt)
- [Transaction lifecycle test](../../../apps/api/tests/commerce.test.ts)
- [Architecture](../../../ARCHITECTURE.md)
- [Database relationships](../../../DATABASE_DESIGN.md)
- [Browser order screenshot](../../screenshots/customer-order.png)
- [Incident reports](../../../docs/assessments/assessment-15/incidents)

The browser screenshot shows the normal order flow. The contested-stock incident itself is evidenced by the integration test.
