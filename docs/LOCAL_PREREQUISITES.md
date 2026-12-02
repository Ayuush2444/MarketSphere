# Local prerequisites

- Windows PowerShell, Node.js 24 and npm 11, Python 3.11, and an accessible Docker Desktop Linux engine with Docker Compose.
- Existing access to approved package registries or prepopulated caches for setup. Playwright Chromium is installed separately into `.cache/playwright`.
- Loopback ports 4300, 4100, 8100, 55432 and 56379 must be available. The optional containerized frontend uses 4330.
- Docker stores containers and base images in its existing engine storage. PostgreSQL and Redis service data are bind mounted under `.data`.
- Local Node packages are recorded in the workspace lockfile. Python requirements install into `.venv` with a workspace cache. No package or driver installation requires a machine-wide package manager.
