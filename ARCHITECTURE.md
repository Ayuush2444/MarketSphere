# Architecture

```mermaid
flowchart LR
  Browser --> Web["Next.js storefront and dashboards"]
  Web --> API["Express REST API"]
  API --> DB[("PostgreSQL")]
  API --> Intel["FastAPI catalog intelligence"]
  API --> Queue["Redis + BullMQ"]
  Queue --> Worker["Maintenance worker"]
  Worker --> DB
  Sandbox["Simulated payment and shipping"] --> API
```

Express alone writes authoritative order, cart, identity, inventory and seller data. The checkout path uses PostgreSQL transactions and deterministic stock row locks. FastAPI transforms supplied input and has no direct access to customer records. BullMQ schedules reservation expiration, stale carts and sessions, and carrier callback retries. Incoming callback payloads persist in PostgreSQL before a successful acknowledgement.

Order and refund transitions also persist notification outbox entries. A retry-safe local email transport stores messages for the signed-in customer. The image adapter re-encodes supported uploads and stores them in PostgreSQL.

The database uses Drizzle parameterized SQL for the catalog and direct parameterized PostgreSQL queries for write paths that need row-lock control, predicate updates or transaction ordering. SQL migrations are versioned, checksum checked, and protected by an advisory lock.

Money is stored as integer USD cents. Basis points express commissions. The checkout rounds a demonstration tax of 7.5% after discounts and allocates coupon cents across eligible lines. Shipping uses flat demonstration rates. Returns refund net merchandise value. No live funds or external carrier accounts are involved.
