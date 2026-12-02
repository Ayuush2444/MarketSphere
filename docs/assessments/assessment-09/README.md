# Assessment 09 — Docker marketplace environment

## Objective

Provide repeatable local orchestration with health checks, persistence and operational scripts.

## Implementation and acceptance

- Review [implementation](../../../compose.yaml) against the handbook requirement.
- Verify the main success path and evaluate applicable validation, ownership, and foreseeable failure behavior.
- Re-run the local test sequence from the project README and compare the outputs in the assessment evidence folder.
- Demonstrate the relevant UI, endpoint, inputs and database behavior where applicable.

## Traceability

| Requirement | Implementation source | Verification |
| --- | --- | --- |
| Provide repeatable local orchestration with health checks, persistence and operational scripts. | `compose.yaml` | Docker infrastructure health + app startup; full-stack Compose is a separate profile |

## Evidence and completion decision

See [assessment evidence](../../../evidence/assessment-09/README.md). Captured paths are relative to the evidence directory.

PostgreSQL, Redis, Express, FastAPI, Next.js and Nginx were built or started through Compose. The proxy served a real catalog response. See [container runtime evidence](../../../evidence/api-evidence/container-runtime.txt). Comprehensive outage and restart recovery exercises remain open.

Status: Partial. The listed follow-up requirements remain open.

## Detailed request checklist

Objective:

Containerize frontend, API, recommendation service, PostgreSQL, Redis and workers with internal networks, persistent volumes and health checks.

Required implementation:

- Frontend Dockerfile.
- API Dockerfile.
- Python Dockerfile.
- PostgreSQL service.
- Redis service.
- Worker service.
- Docker Compose.
- Internal networking.
- Persistent volumes.
- Health checks.
- Readiness checks.
- Environment-specific configuration.
- Graceful shutdown.
- Container logs.

Required evidence:

- Docker Compose configuration.
- Dockerfile documentation.
- Service architecture diagram.
- Container startup logs.
- Container health evidence.
- Database persistence test.
- Redis connectivity test.
- Service-to-service connectivity test.
- Restart recovery test.
- Screenshots of running services when Docker is available.

Do not install Docker Desktop.
