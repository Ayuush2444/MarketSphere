CREATE TABLE carrier_callbacks (
 id text PRIMARY KEY, tracking uuid NOT NULL REFERENCES shipments(tracking),
 status text NOT NULL CHECK(status IN ('packed','dispatched','delivered')),
 processed_at timestamptz, queued_at timestamptz NOT NULL DEFAULT now(),
 attempts int NOT NULL DEFAULT 0, next_attempt timestamptz NOT NULL DEFAULT now(),
 last_error text
);
CREATE INDEX carrier_pending ON carrier_callbacks(next_attempt) WHERE processed_at IS NULL AND attempts<5;
