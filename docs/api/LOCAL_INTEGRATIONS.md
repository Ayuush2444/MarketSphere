# Local integration adapters

| Surface | Adapter | Verification |
| --- | --- | --- |
| Payment | Local sandbox outcomes and signed HMAC callbacks. Payment and order changes share the stock transaction. | Replay, invalid signature, terminal transitions and failure release in API tests. |
| Carrier | Local status timeline, signed callbacks, persisted event IDs and up to five scheduled attempts. | Out-of-order event retries and eventual delivery in API tests. |
| Email | PostgreSQL outbox and capture transport. Customers can read their own messages under Notifications. | Receipt, dispatch, delivery and refund capture and replay in API tests. |
| Product image | PostgreSQL-backed storage with seller ownership. Local JPEG re-encoding strips input metadata and limits pixel dimensions. | Invalid image, draft visibility, storage, public retrieval and removal in API tests. |

Configure separate random `PAYMENT_SECRET` and `SHIPPING_SECRET` values. `scripts/setup.ps1` generates them for local development. Email capture uses neither SMTP credentials nor a network service. Image storage shares the project database. Only still JPEG, PNG and WebP are accepted. Uploads are limited to 165 KB before Base64 encoding, and decoded images to nine megapixels.

The background worker uses BullMQ with bounded retries. A capture reuses the notification UUID, so a retry cannot send two local copies. Carrier events are persisted before acknowledgement and deduplicated by provider event ID. See [API verification](../../evidence/test-reports/api.txt) and [runtime logs](../../evidence/logs).
