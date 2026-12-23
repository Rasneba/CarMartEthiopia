-- Google OAuth and Fayda identity verification.
-- Additive and idempotent: safe to run on every deployment.

ALTER TABLE __SCHEMA__.users ADD COLUMN IF NOT EXISTS google_id text;
CREATE UNIQUE INDEX IF NOT EXISTS users_google_id_idx ON __SCHEMA__.users (google_id) WHERE google_id IS NOT NULL;

ALTER TABLE __SCHEMA__.users ADD COLUMN IF NOT EXISTS fayda_id text;
ALTER TABLE __SCHEMA__.users ADD COLUMN IF NOT EXISTS fayda_verified_at timestamptz;
CREATE UNIQUE INDEX IF NOT EXISTS users_fayda_id_idx ON __SCHEMA__.users (fayda_id) WHERE fayda_id IS NOT NULL;

CREATE TABLE IF NOT EXISTS __SCHEMA__.fayda_verifications (
  id text PRIMARY KEY,
  user_id text NOT NULL REFERENCES __SCHEMA__.users(id) ON DELETE CASCADE,
  fayda_id text,
  full_name text,
  date_of_birth date,
  verification_status text NOT NULL DEFAULT 'Pending' CHECK (verification_status IN ('Pending', 'Verified', 'Rejected', 'Expired')),
  evidence_url text,
  verified_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS fayda_verifications_user_idx ON __SCHEMA__.fayda_verifications (user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS fayda_verifications_fayda_id_idx ON __SCHEMA__.fayda_verifications (fayda_id) WHERE fayda_id IS NOT NULL;

INSERT INTO __SCHEMA__.schema_migrations (version) VALUES (4) ON CONFLICT (version) DO NOTHING;
