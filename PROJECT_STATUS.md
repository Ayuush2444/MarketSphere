# MarketSphere project status

Workspace `D:\Ayush\Assesssment 4`.

## Delivered and verified

- Next.js storefront and role workspaces for customers, sellers, warehouse operators, support agents and administrators.
- Express REST API with opaque session rotation, RBAC, resource ownership, catalog, inventory, cart, transaction-backed checkout, simulated payment, shipping, returns, refunds, reviews, tickets, settlements and analytics.
- FastAPI pricing, feed normalization and ranking. The product page requests live recommendations.
- PostgreSQL migrations and synthetic accounts and catalog. Redis and BullMQ schedule expiry, carrier callbacks and captured email delivery. Image uploads use a bounded local PostgreSQL adapter.
- PowerShell setup, start, stop, verification, backup and limited demo reset scripts. Container builds, Nginx proxy configuration, local Git collaboration material and CI workflow definition.
- All 26 automated tests passed in the final local run (14 API, 5 Python, 3 React, 4 browser). Lint and the production build passed. API coverage reached 77.42% of lines, 71.42% of statements, 67.14% of functions and 58.08% of branches.
- 83 evidence files, including five screenshots and four browser recordings. API tests exercise multi-seller fulfillment and tenant isolation, the two-customer checkout race, carrier callback retry, payment and stock reconciliation, and duplicate refund prevention. Performance evidence includes PostgreSQL search and Python ranking benchmarks.
- The full Docker stack built and served real catalog data through Nginx. The optional profile was stopped after verification. The host app remains available at http://127.0.0.1:4300.
- A PostgreSQL backup restored all six migrations, public catalog records, warehouses, and captured test email into a dedicated rehearsal database.

## Assessment outcomes

All 15 assessments have reports, evidence references and recorded gaps in the [assessment traceability matrix](ASSESSMENT_TRACEABILITY_MATRIX.md). They are marked partial pending the remaining criteria. The [provisional scoring report](evidence/final-submission/ASSESSMENT_SCORING_REPORT.md) is a self-assessment, with no evaluator result.

## Continuation

1. Finish persistent feed ingestion, historical recommendation signals, address editing, complete reviews and moderation, and settlement exports. Expand role workspaces and the multi-seller and operational regression suites.
2. Add end-to-end pricing and commission contract verification, HTTP load and queue-recovery measurements, and complete API payload and response examples.
3. Finish TLS, least-privilege database role separation and monitoring in the local container profile. Extend backup exercises to cover service recovery. Capture the remaining evaluator demonstrations and recordings.
4. Re-run the full local verification and update each assessment decision from the new evidence.

[Setup and local start and stop](README.md) · [Known limitations](KNOWN_LIMITATIONS.md) · [Evidence index](evidence/final-submission/README.md)

No Git repository was initialized and no source, image, or evidence was pushed to GitHub or deployed.
