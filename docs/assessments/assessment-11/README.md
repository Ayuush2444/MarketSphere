# Assessment 11 — Marketplace CI/CD

## Objective

Provide pipeline definitions and demonstrate equivalent local quality gates.

## Implementation and acceptance

- Review [implementation](../../../.github/workflows/local-equivalent.yml) against the handbook requirement.
- Verify the main success path and evaluate applicable validation, ownership, and foreseeable failure behavior.
- Re-run the local test sequence from the project README and compare the outputs in the assessment evidence folder.
- Demonstrate the relevant UI, endpoint, inputs and database behavior where applicable.

## Traceability

| Requirement | Implementation source | Verification |
| --- | --- | --- |
| Provide pipeline definitions and demonstrate equivalent local quality gates. | `.github/workflows/local-equivalent.yml` | Local build, API, Python, React and Playwright checks |

## Evidence and completion decision

See [assessment evidence](../../../evidence/assessment-11/README.md). Captured paths are relative to the evidence directory.

Local runs provide evidence for lint, build, API, Python, React and browser checks. The workflow file describes equivalent checks and Compose configuration validation. Remote workflow execution is outside the local scope. Automated container release gates and rollback remain open.

Status: Partial. The listed follow-up requirements remain open.

## Detailed request checklist

Objective:

Run UI/API/Python tests, lint/type checks, security scans, Docker builds, registry publishing, staging deployment and production approval/rollback.

Create local workflow configurations and execute all suitable checks locally.

Required implementation:

- GitHub Actions workflow files.
- Frontend test workflow.
- Backend test workflow.
- Python test workflow.
- Lint checks.
- Type checks.
- Security scanning.
- Dependency auditing.
- Docker build workflow.
- Staging deployment configuration as an artifact.
- Production approval workflow as an artifact.
- Rollback procedure.
- CI/CD documentation.

Important:

Do not publish images to a registry.
Do not run GitHub Actions remotely.
Do not deploy staging or production.
Do not connect to external repositories.

Required evidence:

- Workflow YAML files.
- Local test execution reports.
- Lint reports.
- Type-check reports.
- Security reports.
- Docker build results when Docker is available.
- Sample CI execution summary.
- Rollback simulation.
- Pipeline architecture diagram.

Clearly distinguish locally executed checks from remote CI/CD executions.
