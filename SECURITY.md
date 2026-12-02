# Security controls

Scrypt with per-account salts protects passwords. The browser receives a random opaque session cookie with HTTP-only and SameSite Strict attributes. PostgreSQL stores its SHA-256 digest. Renewal rotates the token and logout revokes it. Use Secure cookies with HTTPS when operating behind TLS.

Authentication resolves the current account and role per request. Resource queries scope customer addresses, orders and returns by account and seller orders by seller. Sensitive operations require a role check. Origin checks protect browser mutations and limit credentialed requests. Zod validates request bodies and query values. Request limits and Helmet are applied globally.

Payment and carrier demonstrations authenticate callbacks with HMAC SHA-256 and reject event ID reuse with different data. Sign the exact canonical JSON Field order used by the adapter and provide the hexadecimal digest in X-MarketSphere-Signature. Secrets live in .env and credential records under .data. The reset CLI issues a one-time account-bound token, expiring after 15 minutes. Handle its terminal output privately.

Uploaded product images are decoded under byte and pixel limits, restricted to still raster content, and recoded as JPEG before storage. Only the owning seller can upload or remove a product image. Public delivery requires an active product and seller.

See [test results](evidence/test-reports/api.txt) for authorization and transaction checks. Centralized audit storage, external scanning, role provisioning, and migration to production-grade provider adapters remain open.
