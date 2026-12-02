# Assessment 02 — Commerce backend APIs

## Objective

Implement the domain REST APIs, validation, ownership, transactions and predictable errors.

## Implementation and acceptance

- Review [implementation](../../../apps/api/src) against the handbook requirement.
- Verify the main success path and evaluate applicable validation, ownership, and foreseeable failure behavior.
- Re-run the local test sequence from the project README and compare the outputs in the assessment evidence folder.
- Demonstrate the relevant UI, endpoint, inputs and database behavior where applicable.

## Traceability

| Requirement | Implementation source | Verification |
| --- | --- | --- |
| Implement the domain REST APIs, validation, ownership, transactions and predictable errors. | `apps/api/src` | Supertest lifecycle, authorization, invalid input and state conflicts |

## Evidence and completion decision

See [assessment evidence](../../../evidence/assessment-02/README.md). Captured paths are relative to the evidence directory.

Core state transitions are available. Address edits, catalog feed imports, complete moderation workflows and list pagination across all resources are open.

Status: Partial. The listed follow-up requirements remain open.

## Detailed request checklist

Objective:

Implement seller onboarding, catalog, variants, cart, checkout, orders, promotions, returns, reviews and settlement APIs with clear state transitions.

Required implementation:

- REST API architecture.
- Seller APIs.
- Catalog APIs.
- SKU APIs.
- Cart APIs.
- Checkout APIs.
- Order APIs.
- Promotion APIs.
- Return APIs.
- Review APIs.
- Settlement APIs.
- Validation.
- Pagination.
- Filtering.
- Consistent errors.
- Request IDs.
- API versioning.

Required evidence:

- Complete API route inventory.
- OpenAPI specification.
- Postman collection.
- Successful request/response examples.
- Invalid request examples.
- Authorization failures.
- API test reports.
- Screenshots of Swagger documentation.
