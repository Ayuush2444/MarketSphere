# Assessment 06 — FastAPI recommendation service

## Objective

Bound and validate recommendation requests and evaluate deterministic ranking and failure behavior.

## Implementation and acceptance

- Review [implementation](../../../apps/recommendation-service/main.py) against the handbook requirement.
- Verify the main success path and evaluate applicable validation, ownership, and foreseeable failure behavior.
- Re-run the local test sequence from the project README and compare the outputs in the assessment evidence folder.
- Demonstrate the relevant UI, endpoint, inputs and database behavior where applicable.

## Traceability

| Requirement | Implementation source | Verification |
| --- | --- | --- |
| Bound and validate recommendation requests and evaluate deterministic ranking and failure behavior. | `apps/recommendation-service/main.py` | HTTPX test client and local in-process ranking benchmark |

## Evidence and completion decision

See [assessment evidence](../../../evidence/assessment-06/README.md). Captured paths are relative to the evidence directory.

Live related products use category context and paid popularity. Historical affinity capture, cache and HTTP percentile benchmarks remain open.

Status: Partial. The listed follow-up requirements remain open.

## Detailed request checklist

Objective:

Build product recommendation and discovery endpoints using synthetic browsing/purchase data. Include explainable fallback behavior when no history exists.

Required implementation:

- Separate FastAPI service.
- Recommendation endpoints.
- Product discovery endpoints.
- Synthetic browsing data.
- Synthetic purchase data.
- Popularity-based recommendations.
- Similar-product recommendations.
- User-history recommendations.
- Explainable recommendation results.
- New-user fallback.
- No-history fallback.
- Validation.
- Error handling.
- Performance benchmarks.

Required evidence:

- FastAPI source.
- Swagger screenshots.
- Sample requests.
- Sample responses.
- New-user recommendation examples.
- Returning-user examples.
- Empty-history fallback.
- Invalid-input tests.
- pytest report.
- HTTPX tests.
- Benchmark report.
