# MarketSphere

MarketSphere is a local multi-vendor marketplace. The Next.js storefront and role workspaces use an Express API backed by PostgreSQL. FastAPI provides catalog processing and ranking. Redis and BullMQ run recurring maintenance and carrier callback processing.

## Run locally

From the project root in PowerShell:

```powershell
powershell -ExecutionPolicy Bypass -File scripts/setup.ps1
powershell -ExecutionPolicy Bypass -File scripts/start.ps1
```

Open http://127.0.0.1:4300. Synthetic accounts use `@marketsphere.test` with the names `customer`, `seller`, `seller2`, `warehouse`, `support`, and `admin`. Their generated passwords are in `.data/demo-accounts.json`. FastAPI's interactive documentation is at http://127.0.0.1:8100/docs.

To check services and run tests:

```powershell
$env:PLAYWRIGHT_BROWSERS_PATH = (New-Item -Force -ItemType Directory .cache/playwright).FullName
node_modules/.bin/playwright.cmd install chromium
powershell -ExecutionPolicy Bypass -File scripts/verify.ps1
```

To stop the application and its infrastructure without removing data:

```powershell
powershell -ExecutionPolicy Bypass -File scripts/stop.ps1
```

See [Project status](PROJECT_STATUS.md), [traceability](ASSESSMENT_TRACEABILITY_MATRIX.md), [local prerequisites](docs/LOCAL_PREREQUISITES.md), and [evidence](evidence/README.md).
