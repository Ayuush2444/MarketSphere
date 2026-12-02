# API reference

The Express API listens on `http://127.0.0.1:4100`. The [OpenAPI route index](docs/api/openapi.json) and [Postman request collection](docs/api/MarketSphere.postman_collection.json) document endpoints and path parameters. Configure synthetic request bodies and IDs in Postman. FastAPI exposes its generated schema at `http://127.0.0.1:8100/openapi.json` and interactive Swagger UI at `http://127.0.0.1:8100/docs`.

Protected routes use an HTTP-only session cookie. Responses carry an X-Request-ID. Checkout and stock movements require an Idempotency-Key. Exact replays return the original result. Different inputs with that key return HTTP 409.

| Operation | JSON fields |
| --- | --- |
| Customer registration | email, name, password, optional role |
| Seller registration | email, name, password, role seller, store, business, contact |
| Save address | label, recipient, street, city, postal_code |
| Set cart quantity | quantity, an integer from 1 to 99 |
| Checkout | address UUID, method standard or express, optional coupon |
| Simulated payment | outcome success, failure or cancel |
| Payment callback | id, payment UUID, outcome |
| Carrier callback | id, tracking UUID, status packed, dispatched or delivered |
| Inventory adjustment | variant_id UUID, warehouse_id, signed delta, optional destination |
| Return | item_id UUID, quantity, reason |

The payment and carrier simulations authenticate callbacks with separate HMAC secrets. Carrier callbacks are acknowledged after persistence and processed asynchronously. See the [local integration adapters](docs/api/LOCAL_INTEGRATIONS.md) for email capture and image upload. Product search accepts q, category, sort, page and limit. The Zod request validators under apps/api/src define additional field limits.
