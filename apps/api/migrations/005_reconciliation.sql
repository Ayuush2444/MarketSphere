CREATE TABLE stock_reconciliations (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), variant_id uuid NOT NULL,warehouse_id text NOT NULL,
 actor uuid NOT NULL REFERENCES users(id), previous_on_hand int NOT NULL, previous_reserved int NOT NULL,
 corrected_on_hand int NOT NULL, corrected_reserved int NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now(),
 FOREIGN KEY(variant_id,warehouse_id) REFERENCES stock(variant_id,warehouse_id)
);
CREATE TABLE payment_reconciliations (
 order_id uuid PRIMARY KEY REFERENCES orders(id), actor uuid NOT NULL REFERENCES users(id),
 created_at timestamptz NOT NULL DEFAULT now()
);
