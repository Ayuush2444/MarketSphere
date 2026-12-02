# Assessment 12 — Commerce test suite

## Objective

Verify behavior, permissions, failure paths, concurrency and browser journeys.

## Implementation and acceptance

- Review [implementation](../../../apps/api/tests/commerce.test.ts) against the handbook requirement.
- Verify the main success path and evaluate applicable validation, ownership, and foreseeable failure behavior.
- Re-run the local test sequence from the project README and compare the outputs in the assessment evidence folder.
- Demonstrate the relevant UI, endpoint, inputs and database behavior where applicable.

## Traceability

| Requirement | Implementation source | Verification |
| --- | --- | --- |
| Verify behavior, permissions, failure paths, concurrency and browser journeys. | `apps/api/tests/commerce.test.ts` | Supertest, Vitest, pytest, React tests and Playwright |

## Evidence and completion decision

See [assessment evidence](../../../evidence/assessment-12/README.md). Captured paths are relative to the evidence directory.

Main paths are exercised. A full requirements-level test matrix and frontend/Python coverage remain open.

Status: Partial. The listed follow-up requirements remain open.

## Detailed request checklist

Objective:

Test overselling, abandoned carts, discount abuse, duplicate webhooks, refunds, partial fulfillment, seller isolation and concurrent checkout.

Required implementation:

- Unit tests.
- API tests.
- Integration tests.
- End-to-end tests.
- Database tests.
- Security tests.
- Concurrency tests.
- Failure-path tests.
- Regression tests.

Mandatory scenarios:

1. Two customers attempt to buy the last item.
2. Abandoned cart does not permanently reserve stock.
3. Expired reservation releases inventory.
4. Discount usage limit is enforced.
5. Invalid discount is rejected.
6. Duplicate payment webhook does not create duplicate orders.
7. Duplicate refund event does not create duplicate refunds.
8. Partial fulfillment updates the order correctly.
9. Seller cannot access another seller's data.
10. Concurrent checkout cannot oversell stock.
11. Failed payment does not leave an invalid completed order.
12. Failed shipping callback can recover safely.

Required evidence:

- Test case inventory.
- Automated test reports.
- Coverage report.
- Playwright reports.
- Concurrency test logs.
- Failure-path reports.
- Regression test evidence.
- Test execution summary.
