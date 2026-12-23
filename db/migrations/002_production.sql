ALTER TABLE __SCHEMA__.users ADD COLUMN IF NOT EXISTS password_hash text;
ALTER TABLE __SCHEMA__.users ADD COLUMN IF NOT EXISTS phone text;
ALTER TABLE __SCHEMA__.users ADD COLUMN IF NOT EXISTS account_type text NOT NULL DEFAULT 'buyer' CHECK (account_type IN ('buyer', 'individual_seller', 'dealer'));
ALTER TABLE __SCHEMA__.users ADD COLUMN IF NOT EXISTS email_verified_at timestamptz;
ALTER TABLE __SCHEMA__.users ADD COLUMN IF NOT EXISTS phone_verified_at timestamptz;
ALTER TABLE __SCHEMA__.users ADD COLUMN IF NOT EXISTS password_changed_at timestamptz;
UPDATE __SCHEMA__.users SET account_type = 'dealer' WHERE role = 'dealer' AND account_type = 'buyer';
CREATE UNIQUE INDEX IF NOT EXISTS users_email_lower_idx ON __SCHEMA__.users (lower(email));
CREATE UNIQUE INDEX IF NOT EXISTS users_phone_idx ON __SCHEMA__.users (phone) WHERE phone IS NOT NULL;

CREATE TABLE IF NOT EXISTS __SCHEMA__.sessions (
  id text PRIMARY KEY,
  user_id text NOT NULL REFERENCES __SCHEMA__.users(id) ON DELETE CASCADE,
  token_hash text NOT NULL UNIQUE,
  expires_at timestamptz NOT NULL,
  last_seen_at timestamptz NOT NULL DEFAULT now(),
  revoked_at timestamptz,
  ip_hash text,
  user_agent text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS sessions_user_idx ON __SCHEMA__.sessions (user_id, expires_at DESC);

CREATE TABLE IF NOT EXISTS __SCHEMA__.password_reset_tokens (
  id text PRIMARY KEY,
  user_id text NOT NULL REFERENCES __SCHEMA__.users(id) ON DELETE CASCADE,
  token_hash text NOT NULL UNIQUE,
  expires_at timestamptz NOT NULL,
  used_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS password_reset_user_idx ON __SCHEMA__.password_reset_tokens (user_id, expires_at DESC);

CREATE TABLE IF NOT EXISTS __SCHEMA__.audit_events (
  id bigserial PRIMARY KEY,
  actor_user_id text REFERENCES __SCHEMA__.users(id) ON DELETE SET NULL,
  action text NOT NULL,
  entity text,
  record_id text,
  ip_hash text,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS audit_events_action_idx ON __SCHEMA__.audit_events (action, created_at DESC);

CREATE TABLE IF NOT EXISTS __SCHEMA__.rate_limits (
  bucket text NOT NULL,
  window_start bigint NOT NULL,
  count integer NOT NULL DEFAULT 0,
  PRIMARY KEY (bucket, window_start)
);

ALTER TABLE __SCHEMA__.sellers ADD COLUMN IF NOT EXISTS verification_status text;
UPDATE __SCHEMA__.sellers SET verification_status = CASE WHEN status = 'Approved' AND verified THEN 'Verified' WHEN status = 'Rejected' THEN 'Rejected' ELSE 'Pending' END WHERE verification_status IS NULL;
ALTER TABLE __SCHEMA__.sellers ALTER COLUMN verification_status SET DEFAULT 'Pending';
ALTER TABLE __SCHEMA__.sellers ALTER COLUMN verification_status SET NOT NULL;
ALTER TABLE __SCHEMA__.sellers ADD COLUMN IF NOT EXISTS description text;
ALTER TABLE __SCHEMA__.sellers ADD COLUMN IF NOT EXISTS logo_url text;
ALTER TABLE __SCHEMA__.sellers ADD COLUMN IF NOT EXISTS document_name text;
ALTER TABLE __SCHEMA__.sellers ADD COLUMN IF NOT EXISTS document_mime text;
ALTER TABLE __SCHEMA__.sellers ADD COLUMN IF NOT EXISTS document_data bytea;
ALTER TABLE __SCHEMA__.sellers ADD COLUMN IF NOT EXISTS reviewed_by text REFERENCES __SCHEMA__.users(id) ON DELETE SET NULL;
ALTER TABLE __SCHEMA__.sellers ADD COLUMN IF NOT EXISTS reviewed_at timestamptz;

ALTER TABLE __SCHEMA__.listings DROP CONSTRAINT IF EXISTS listings_status_check;
ALTER TABLE __SCHEMA__.listings ADD CONSTRAINT listings_status_check CHECK (status IN ('Active', 'Pending', 'Reserved', 'Sold', 'Unavailable', 'Archived'));
ALTER TABLE __SCHEMA__.listings ADD COLUMN IF NOT EXISTS lifecycle_status text;
UPDATE __SCHEMA__.listings SET lifecycle_status = CASE
  WHEN moderation_status = 'Rejected' THEN 'Rejected'
  WHEN status = 'Active' AND moderation_status = 'Approved' THEN 'Published'
  WHEN status = 'Pending' OR moderation_status = 'Pending' THEN 'Pending Review'
  WHEN status = 'Sold' THEN 'Sold'
  ELSE 'Archived'
END WHERE lifecycle_status IS NULL;
ALTER TABLE __SCHEMA__.listings ALTER COLUMN lifecycle_status SET DEFAULT 'Pending Review';
ALTER TABLE __SCHEMA__.listings ALTER COLUMN lifecycle_status SET NOT NULL;
ALTER TABLE __SCHEMA__.listings ADD COLUMN IF NOT EXISTS trim text;
ALTER TABLE __SCHEMA__.listings ADD COLUMN IF NOT EXISTS interior_color text;
ALTER TABLE __SCHEMA__.listings ADD COLUMN IF NOT EXISTS import_status text;
ALTER TABLE __SCHEMA__.listings ADD COLUMN IF NOT EXISTS registration_status text;
ALTER TABLE __SCHEMA__.listings ADD COLUMN IF NOT EXISTS ownership_evidence text;
ALTER TABLE __SCHEMA__.listings ADD COLUMN IF NOT EXISTS inspection_documents text;
ALTER TABLE __SCHEMA__.listings ADD COLUMN IF NOT EXISTS price_usd bigint;
ALTER TABLE __SCHEMA__.listings ADD COLUMN IF NOT EXISTS price_on_request boolean NOT NULL DEFAULT false;
ALTER TABLE __SCHEMA__.listings ADD COLUMN IF NOT EXISTS submitted_at timestamptz;
ALTER TABLE __SCHEMA__.listings ADD COLUMN IF NOT EXISTS published_at timestamptz;
ALTER TABLE __SCHEMA__.listings DROP CONSTRAINT IF EXISTS listings_price_check;
ALTER TABLE __SCHEMA__.listings ALTER COLUMN price DROP NOT NULL;
ALTER TABLE __SCHEMA__.listings ADD CONSTRAINT listings_price_check CHECK ((price IS NOT NULL AND price >= 1000) OR (price_on_request = true AND price IS NULL));
CREATE INDEX IF NOT EXISTS listings_lifecycle_idx ON __SCHEMA__.listings (lifecycle_status, moderation_status, created_at DESC);

ALTER TABLE __SCHEMA__.inquiries ADD COLUMN IF NOT EXISTS buyer_email text;
ALTER TABLE __SCHEMA__.inquiries ADD COLUMN IF NOT EXISTS buyer_phone text;

INSERT INTO __SCHEMA__.schema_migrations (version) VALUES (2) ON CONFLICT (version) DO NOTHING;
