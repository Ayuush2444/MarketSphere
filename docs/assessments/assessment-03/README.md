# Assessment 03 — Commerce database model

## Objective

Model PostgreSQL entities with constraints, indexes, migrations and transactional consistency.

## Implementation and acceptance

- Review [implementation](../../../apps/api/migrations) against the handbook requirement.
- Verify the main success path and evaluate applicable validation, ownership, and foreseeable failure behavior.
- Re-run the local test sequence from the project README and compare the outputs in the assessment evidence folder.
- Demonstrate the relevant UI, endpoint, inputs and database behavior where applicable.

## Traceability

| Requirement | Implementation source | Verification |
| --- | --- | --- |
| Model PostgreSQL entities with constraints, indexes, migrations and transactional consistency. | `apps/api/migrations` | Fixture, contention, replay and database inspection assertions |

## Evidence and completion decision

See [assessment evidence](../../../evidence/assessment-03/README.md). Captured paths are relative to the evidence directory.

Six applied migrations and an ERD. A large marketplace load test and tested migration downgrade are open.

Status: Partial. The listed follow-up requirements remain open.

## Detailed request checklist

Objective:

Design products, SKUs, sellers, warehouses, stock ledger, reservations, carts, orders, line items, discounts, payments, returns and commissions.

Required implementation:

- PostgreSQL schema.
- Normalized relational model.
- Primary keys.
- Foreign keys.
- Unique constraints.
- Check constraints.
- Indexes.
- Migrations.
- Seed data.
- Transaction boundaries.
- Concurrency decisions.
- Audit history.

Required evidence:

- ER diagram.
- Database schema documentation.
- Table relationship documentation.
- Migration execution output.
- Seed execution output.
- Database constraint tests.
- Transaction tests.
- Query examples.
- Index justification.
- Database inspection screenshots.
