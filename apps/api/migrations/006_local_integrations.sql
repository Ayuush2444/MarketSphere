CREATE TABLE product_images (
 product_id uuid PRIMARY KEY REFERENCES products(id) ON DELETE CASCADE,
 contents bytea NOT NULL CHECK(octet_length(contents) BETWEEN 1 AND 250000),
 updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE notification_outbox (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid NOT NULL REFERENCES users(id),
 event_key text NOT NULL UNIQUE, subject text NOT NULL, body text NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now(), delivered_at timestamptz
);
CREATE INDEX notification_pending ON notification_outbox(created_at) WHERE delivered_at IS NULL;
CREATE TABLE captured_email (
 id uuid PRIMARY KEY REFERENCES notification_outbox(id), user_id uuid NOT NULL REFERENCES users(id),
 subject text NOT NULL, body text NOT NULL, captured_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX captured_email_user ON captured_email(user_id,captured_at DESC);
