# Local development

Use [the setup and start commands](README.md). Use `scripts/start.ps1 -Development` for the Next.js development server. Restart the API service when backend code changes. Run `npm.cmd run migrate -w apps/api` after introducing a migration. Applied migration files are immutable. Changes that need a migration should add the next ordered SQL file.

To issue a synthetic password reset, run the following from apps/api and handle the result as a secret.

```powershell
../../node_modules/.bin/tsx.cmd --env-file=../../.env src/reset.ts customer@marketsphere.test
```

See [operations](docs/operations/LOCAL_RUNBOOK.md) for backups, recovery and local production-like operation.
