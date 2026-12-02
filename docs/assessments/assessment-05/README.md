# Assessment 05 — Python pricing and feed engine

## Objective

Implement correct pricing, commission and normalization with validation and rejected-row reporting.

## Implementation and acceptance

- Review [implementation](../../../apps/recommendation-service/main.py) against the handbook requirement.
- Verify the main success path and evaluate applicable validation, ownership, and foreseeable failure behavior.
- Re-run the local test sequence from the project README and compare the outputs in the assessment evidence folder.
- Demonstrate the relevant UI, endpoint, inputs and database behavior where applicable.

## Traceability

| Requirement | Implementation source | Verification |
| --- | --- | --- |
| Implement correct pricing, commission and normalization with validation and rejected-row reporting. | `apps/recommendation-service/main.py` | pytest pricing, invalid input, normalization and duplicate rows |

## Evidence and completion decision

See [assessment evidence](../../../evidence/assessment-05/README.md). Captured paths are relative to the evidence directory.

JSON feed normalizes independently. Persisting bulk feed jobs, CSV handling and integration of the pricing engine into checkout remain open.

Status: Partial. The listed follow-up requirements remain open.

## Detailed request checklist

Objective:

Implement promotion rules, commission calculation, price imports, catalog normalization and bulk feed processing with deterministic results.

Required implementation:

- Python pricing engine.
- Discount calculations.
- Promotion rules.
- Commission calculations.
- Seller fee calculations.
- Product feed import.
- CSV processing.
- JSON processing.
- Catalog normalization.
- Invalid record detection.
- Bulk processing.
- Deterministic output.
- Error reporting.
- Performance benchmark.

Required evidence:

- Python implementation.
- Sample input files.
- Sample output files.
- Invalid input examples.
- Calculation reports.
- Unit test results.
- pytest reports.
- Benchmark results.
- Processing logs.
- Before/after normalization examples.
