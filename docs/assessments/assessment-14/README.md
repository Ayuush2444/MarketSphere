# Assessment 14 — Marketplace deployment

## Objective

Provide production-like configuration, hardening, backup, recovery and operational evidence locally.

## Implementation and acceptance

- Review [implementation](../../../docs/operations/LOCAL_RUNBOOK.md) against the handbook requirement.
- Verify the main success path and evaluate applicable validation, ownership, and foreseeable failure behavior.
- Re-run the local test sequence from the project README and compare the outputs in the assessment evidence folder.
- Demonstrate the relevant UI, endpoint, inputs and database behavior where applicable.

## Traceability

| Requirement | Implementation source | Verification |
| --- | --- | --- |
| Provide production-like configuration, hardening, backup, recovery and operational evidence locally. | `docs/operations/LOCAL_RUNBOOK.md` | Loopback health checks; PostgreSQL backup/restore is documented |

## Evidence and completion decision

See [assessment evidence](../../../evidence/assessment-14/README.md). Captured paths are relative to the evidence directory.

Host services, the full container stack through Nginx and a six-migration PostgreSQL restore were verified locally. TLS, centralized alerts and production rollout validation remain open.

Status: Partial. The listed follow-up requirements remain open.

## Detailed request checklist

Objective:

Deploy customer storefront and seller portal with HTTPS, CDN or asset caching, private database access, backups, monitoring and separate environments.

I do not authorize an actual deployment.

Implement deployment-ready configuration and locally demonstrable equivalents.

Required implementation:

- Development configuration.
- Staging configuration.
- Production-like configuration.
- HTTPS-ready reverse proxy configuration.
- Secure database network isolation.
- Asset caching configuration.
- Backup scripts.
- Restore scripts.
- Monitoring configuration.
- Health checks.
- Logging.
- Environment-specific secrets configuration.
- Deployment runbook.
- Rollback documentation.

Demonstrate locally:

- Application startup.
- Reverse proxy configuration.
- Health checks.
- Backup creation.
- Database restoration.
- Configuration separation.
- Monitoring and logs.

Required evidence:

- Environment architecture diagram.
- Reverse proxy configuration.
- Backup report.
- Restore test report.
- Monitoring evidence.
- Health-check results.
- Deployment checklist.
- Deployment runbook.
- Known limitations explaining that actual cloud deployment was intentionally not performed.
