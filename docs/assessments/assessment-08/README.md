# Assessment 08 — Commerce third-party integrations

## Objective

Integrate sandbox payments, shipping, notifications and storage with callback reliability.

## Implementation and acceptance

- Review [implementation](../../../apps/api/src/commerce.ts) against the handbook requirement.
- Verify the main success path and evaluate applicable validation, ownership, and foreseeable failure behavior.
- Re-run the local test sequence from the project README and compare the outputs in the assessment evidence folder.
- Demonstrate the relevant UI, endpoint, inputs and database behavior where applicable.

## Traceability

| Requirement | Implementation source | Verification |
| --- | --- | --- |
| Integrate sandbox payments, shipping, notifications and storage with callback reliability. | `apps/api/src/commerce.ts` | Signed payment replay and carrier callback retry tests |

## Evidence and completion decision

See [assessment evidence](../../../evidence/assessment-08/README.md). Captured paths are relative to the evidence directory.

Simulated payment, carrier, email capture and PostgreSQL-backed image storage are implemented. See [adapter details](../../api/LOCAL_INTEGRATIONS.md). Complete provider abstraction, per-operation timeout and retry coverage, and evaluator demonstration are open.

Status: Partial. The listed follow-up requirements remain open.

## Detailed request checklist

Objective:

Integrate payment and shipping sandboxes, email provider and object storage. Validate signatures, provider IDs, retry behavior and event deduplication.

Required implementation:

- Payment provider abstraction.
- Payment sandbox adapter.
- Shipping provider abstraction.
- Shipping sandbox adapter.
- Email provider abstraction.
- Local email testing implementation.
- Object storage abstraction.
- Local storage adapter.
- Upload management.
- Webhook verification.
- Provider ID validation.
- Timeouts.
- Retry policies.
- Idempotency.
- Duplicate event handling.
- Integration error logging.

External integrations must remain sandbox-based or locally simulated.

Do not require paid accounts or real API credentials.

Required evidence:

- Integration architecture.
- Provider configuration examples.
- Sandbox payment success.
- Sandbox payment failure.
- Shipping event examples.
- Email preview or locally captured email.
- Upload examples.
- Invalid signature tests.
- Retry test results.
- Duplicate webhook test results.
- Integration logs.
