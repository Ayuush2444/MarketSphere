# Local operations

1. Check Docker health with `docker compose ps`.
2. Run `powershell -ExecutionPolicy Bypass -File scripts/verify.ps1 -SkipTests` for infrastructure and application health.
3. Inspect `evidence/logs` using request IDs. Payment callbacks and internal notes may contain sensitive data, so use synthetic records for assessment evidence.
4. Run `scripts/backup.ps1` to capture a PostgreSQL SQL dump under `evidence/backups`. These dumps contain database records and must stay local.

To rehearse restore, use an isolated database on the existing PostgreSQL container. Create it with `createdb -U marketsphere marketsphere_restore`, pipe the backup to `psql -X -v ON_ERROR_STOP=1 -U marketsphere -d marketsphere_restore`, and compare migration versions, user and product counts. Use a direct binary-safe stdin redirection. Switch applications only after confirming the target database and freezing writes. The backup does not contain the local account password file or cache.

For a production-like rehearsal, use `docker compose -f compose.yaml -f compose.full.yaml config --quiet`, then `docker compose -f compose.yaml -f compose.full.yaml up --build --wait`. Open the loopback Nginx endpoint at http://127.0.0.1:4330. Override `MARKETSPHERE_PROXY_PORT` if necessary. Host setup seeds the same database. To stop only the optional app containers, run `docker compose -f compose.yaml -f compose.full.yaml stop proxy web api intelligence`. Before any managed rollout, add a managed TLS certificate, set SECURE_COOKIES=true, scope the allowed frontend origin, create restricted database credentials and establish recovery and monitoring gates.
