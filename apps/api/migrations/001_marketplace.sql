CREATE TYPE account_role AS ENUM ('customer','seller','warehouse','support','admin');
CREATE TABLE users (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), email text UNIQUE NOT NULL CHECK(email=lower(email)),
 name text NOT NULL, password_hash text NOT NULL, role account_role NOT NULL,
 active boolean NOT NULL DEFAULT true, created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE sessions (
 token_hash text PRIMARY KEY, user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 expires_at timestamptz NOT NULL
);
CREATE INDEX sessions_user ON sessions(user_id);
CREATE TABLE sellers (
 user_id uuid PRIMARY KEY REFERENCES users(id), store text NOT NULL, business text NOT NULL, contact text NOT NULL,
 status text NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','active','rejected','suspended')),
 commission_bps int NOT NULL DEFAULT 1000 CHECK(commission_bps BETWEEN 0 AND 10000)
);
CREATE TABLE products (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), seller_id uuid NOT NULL REFERENCES sellers(user_id),
 title text NOT NULL, description text NOT NULL, category text NOT NULL, brand text NOT NULL,
 image_url text, attributes jsonb NOT NULL DEFAULT '{}',
 status text NOT NULL DEFAULT 'active' CHECK(status IN ('active','draft','archived')),
 updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX catalog_category ON products(category, status);
CREATE INDEX catalog_seller ON products(seller_id);
CREATE INDEX catalog_search ON products USING gin(to_tsvector('simple',title || ' ' || description || ' ' || brand));
CREATE TABLE variants (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), product_id uuid NOT NULL REFERENCES products(id),
 sku text UNIQUE NOT NULL, label text NOT NULL, price int NOT NULL CHECK(price BETWEEN 1 AND 100000000)
);
CREATE INDEX variants_product ON variants(product_id);
CREATE TABLE warehouses (id text PRIMARY KEY, name text NOT NULL, location text NOT NULL);
CREATE TABLE stock (
 variant_id uuid REFERENCES variants(id), warehouse_id text REFERENCES warehouses(id),
 on_hand int NOT NULL DEFAULT 0 CHECK(on_hand>=0),
 reserved int NOT NULL DEFAULT 0 CHECK(reserved BETWEEN 0 AND on_hand),
 PRIMARY KEY(variant_id,warehouse_id)
);
CREATE TABLE movements (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), variant_id uuid NOT NULL, warehouse_id text NOT NULL,
 operation text NOT NULL, delta int NOT NULL, reserved_delta int NOT NULL DEFAULT 0,
 actor uuid REFERENCES users(id), reference text NOT NULL, at timestamptz NOT NULL DEFAULT now(),
 FOREIGN KEY(variant_id,warehouse_id) REFERENCES stock(variant_id,warehouse_id),
 UNIQUE(variant_id,warehouse_id,operation,reference)
);
CREATE TABLE carts (
 user_id uuid REFERENCES users(id), variant_id uuid REFERENCES variants(id),
 quantity int NOT NULL CHECK(quantity BETWEEN 1 AND 99), updated_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(user_id,variant_id)
);
CREATE TABLE addresses (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid NOT NULL REFERENCES users(id), label text NOT NULL,
 recipient text NOT NULL, street text NOT NULL, city text NOT NULL, postal_code text NOT NULL
);
CREATE TABLE coupons (
 code text PRIMARY KEY, seller_id uuid REFERENCES sellers(user_id), kind text NOT NULL CHECK(kind IN ('fixed','percent')),
 amount int NOT NULL CHECK(amount>0 AND (kind='fixed' OR amount<=100)),
 expires_at timestamptz NOT NULL, max_uses int NOT NULL CHECK(max_uses>0),
 minimum int NOT NULL DEFAULT 0 CHECK(minimum>=0)
);
CREATE TABLE orders (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), number bigint GENERATED ALWAYS AS IDENTITY UNIQUE,
 user_id uuid NOT NULL REFERENCES users(id), idempotency_key text NOT NULL, request_hash text NOT NULL,
 status text NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','paid','cancelled','partially_shipped','shipped','delivered')),
 subtotal int NOT NULL CHECK(subtotal>=0), discount int NOT NULL CHECK(discount BETWEEN 0 AND subtotal),
 tax int NOT NULL CHECK(tax>=0), shipping int NOT NULL CHECK(shipping>=0),
 total int GENERATED ALWAYS AS (subtotal-discount+tax+shipping) STORED,
 address jsonb NOT NULL, shipping_method text NOT NULL, coupon text REFERENCES coupons(code),
 expires_at timestamptz NOT NULL, created_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE(user_id,idempotency_key)
);
CREATE INDEX order_expiry ON orders(expires_at) WHERE status='pending';
CREATE INDEX coupon_orders ON orders(coupon) WHERE status<>'cancelled';
CREATE TABLE order_items (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), order_id uuid NOT NULL REFERENCES orders(id),
 variant_id uuid NOT NULL, warehouse_id text NOT NULL, seller_id uuid NOT NULL REFERENCES sellers(user_id),
 title text NOT NULL, quantity int NOT NULL CHECK(quantity>0), price int NOT NULL CHECK(price>0),
 discount int NOT NULL DEFAULT 0 CHECK(discount BETWEEN 0 AND quantity*price),
 commission_bps int NOT NULL CHECK(commission_bps BETWEEN 0 AND 10000),
 FOREIGN KEY(variant_id,warehouse_id) REFERENCES stock(variant_id,warehouse_id),
 UNIQUE(order_id,variant_id,warehouse_id)
);
CREATE INDEX order_items_seller ON order_items(seller_id,order_id);
CREATE TABLE payments (
 order_id uuid PRIMARY KEY REFERENCES orders(id), id uuid NOT NULL UNIQUE DEFAULT gen_random_uuid(),
 status text NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','succeeded','failed','cancelled')),
 updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE payment_events (id text PRIMARY KEY, payment_id uuid NOT NULL REFERENCES payments(id), outcome text NOT NULL);
CREATE TABLE shipments (
 order_id uuid REFERENCES orders(id), seller_id uuid REFERENCES sellers(user_id),
 tracking uuid NOT NULL UNIQUE DEFAULT gen_random_uuid(), status text NOT NULL DEFAULT 'picking'
 CHECK(status IN ('picking','packed','dispatched','delivered')), updated_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(order_id,seller_id)
);
CREATE TABLE shipment_events (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), tracking uuid NOT NULL REFERENCES shipments(tracking),
 status text NOT NULL, created_at timestamptz NOT NULL DEFAULT now(), UNIQUE(tracking,status)
);
CREATE TABLE returns (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), item_id uuid UNIQUE NOT NULL REFERENCES order_items(id),
 quantity int NOT NULL CHECK(quantity>0), reason text NOT NULL, resolution text,
 status text NOT NULL DEFAULT 'requested' CHECK(status IN ('requested','approved','rejected','received','refunded')),
 tracking uuid UNIQUE, created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE refunds (
 return_id uuid PRIMARY KEY REFERENCES returns(id), amount int NOT NULL CHECK(amount>=0),
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE reviews (
 product_id uuid REFERENCES products(id), user_id uuid REFERENCES users(id),
 rating int NOT NULL CHECK(rating BETWEEN 1 AND 5), body text NOT NULL, seller_response text,
 status text NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','visible','hidden')),
 PRIMARY KEY(product_id,user_id)
);
CREATE TABLE tickets (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid NOT NULL REFERENCES users(id),
 order_id uuid REFERENCES orders(id), subject text NOT NULL, body text NOT NULL,
 status text NOT NULL DEFAULT 'open' CHECK(status IN ('open','investigating','resolved')),
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE ticket_notes (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), ticket_id uuid NOT NULL REFERENCES tickets(id),
 author_id uuid NOT NULL REFERENCES users(id), body text NOT NULL, created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE settlements (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), seller_id uuid NOT NULL REFERENCES sellers(user_id),
 gross bigint NOT NULL, commission bigint NOT NULL, refund bigint NOT NULL,
 net bigint GENERATED ALWAYS AS (gross-commission-refund) STORED,
 status text NOT NULL DEFAULT 'recorded' CHECK(status IN ('recorded','paid')),
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE settlement_entries (
 item_id uuid PRIMARY KEY REFERENCES order_items(id), settlement_id uuid NOT NULL REFERENCES settlements(id)
);
