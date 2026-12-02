# Database design

```mermaid
erDiagram
  USERS ||--o{ SESSIONS : owns
  USERS ||--o| SELLERS : applies
  USERS ||--o{ ORDERS : places
  USERS ||--o{ ADDRESSES : owns
  USERS ||--o{ NOTIFICATION_OUTBOX : receives
  NOTIFICATION_OUTBOX ||--o| CAPTURED_EMAIL : delivers
  SELLERS ||--o{ PRODUCTS : lists
  PRODUCTS ||--o{ VARIANTS : contains
  PRODUCTS ||--o{ REVIEWS : receives
  PRODUCTS ||--o| PRODUCT_IMAGES : stores
  VARIANTS ||--o{ STOCK : held
  WAREHOUSES ||--o{ STOCK : stores
  STOCK ||--o{ MOVEMENTS : audits
  ORDERS ||--|{ ORDER_ITEMS : snapshots
  ORDERS ||--|| PAYMENTS : attempted
  PAYMENTS ||--o{ PAYMENT_EVENTS : reconciled
  ORDERS ||--o{ SHIPMENTS : fulfills
  SHIPMENTS ||--o{ CARRIER_CALLBACKS : updates
  ORDER_ITEMS ||--o| RETURNS : requested
  RETURNS ||--o| REFUNDS : credits
  SELLERS ||--o{ SETTLEMENTS : earns
  SETTLEMENTS ||--o{ SETTLEMENT_ENTRIES : statements
  TICKETS ||--o{ TICKET_NOTES : resolves
```

See [migrations](apps/api/migrations) for check constraints, unique keys, foreign keys, and indexes. Stock checks require `0 <= reserved <= on_hand`. An order has a unique customer-scoped checkout key with a request hash. Paid orders consume reservations and create separate seller shipments in the payment transaction. Failed and expired orders release reservations. A single return per fulfillment line can represent a partial quantity. A settlement entry covers one order item once. Refunds posted later create an adjustment statement and reverse commission on refunded value.
