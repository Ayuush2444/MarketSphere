# Testing strategy

- Vitest and Supertest exercise authentication, authorization, catalog queries and PostgreSQL transactions. The two-client checkout test intentionally contends for one unit. Its assertions cover checkout replay, payment replay, fulfillment transitions, return ownership and refund deduplication.
- pytest and the FastAPI HTTPX client exercise health, pricing, catalog normalization and recommendations.
- Playwright exercises the storefront on desktop and mobile and checks the administrator dashboard against the real API.
- Run `scripts/test.ps1` with the local environment running. API tests currently use the configured database and create synthetic fixtures. Use the local assessment instance. Review [real results](evidence/test-reports) before claiming coverage.
- Coverage measures execution and omits browser behavior. Checkout concurrency tests validate the one-unit race and do not establish throughput across production workloads.
