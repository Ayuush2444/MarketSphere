# Assessment 04 — Marketplace security

## Objective

Protect authentication, session handling, role checks, ownership, input validation and sensitive data.

## Implementation and acceptance

- Review [implementation](../../../SECURITY.md) against the handbook requirement.
- Verify the main success path and evaluate applicable validation, ownership, and foreseeable failure behavior.
- Re-run the local test sequence from the project README and compare the outputs in the assessment evidence folder.
- Demonstrate the relevant UI, endpoint, inputs and database behavior where applicable.

## Traceability

| Requirement | Implementation source | Verification |
| --- | --- | --- |
| Protect authentication, session handling, role checks, ownership, input validation and sensitive data. | `SECURITY.md` | Session rotation, customer order isolation, role rejection, callback rejection |

## Evidence and completion decision

See [assessment evidence](../../../evidence/assessment-04/README.md). Captured paths are relative to the evidence directory.

Defensive controls are tested. External audit, file upload hardening, centralized audit policy and exhaustive tenant fuzzing remain open.

Status: Partial. The listed follow-up requirements remain open.

## Detailed request checklist

Objective:

Enforce seller ownership, customer order privacy, admin permissions, secure checkout, validation, rate limits and safe upload handling.

Required implementation:

- RBAC.
- Resource-level authorization.
- Seller data isolation.
- Customer order privacy.
- Admin permission boundaries.
- Secure authentication.
- Input validation.
- Rate limiting.
- Secure file uploads.
- File type and size restrictions.
- Secure HTTP headers.
- CORS configuration.
- Password hashing.
- Refresh token protection.
- Webhook authentication.
- Sensitive-data protection.
- Security audit logging.

Required security tests:

- Unauthorized access.
- Customer accessing another customer's order.
- Seller accessing another seller's product.
- Seller changing another seller's inventory.
- Customer accessing admin functions.
- Invalid JWT.
- Expired JWT.
- Invalid webhook signature.
- Malicious upload.
- Rate-limit violation.
- Checkout manipulation.
- Price manipulation.

Required evidence:

- Security architecture.
- Security test report.
- Authorization test results.
- Rate-limit test results.
- Upload validation results.
- Redacted logs.
- Security checklist.
- Screenshots of relevant security behavior.
