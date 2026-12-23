-- Ethiopian dealership business verification (KYB).
-- Additive and idempotent: safe to run on every deployment.

CREATE TABLE IF NOT EXISTS __SCHEMA__.dealerships (
  id text PRIMARY KEY,
  seller_id text UNIQUE REFERENCES __SCHEMA__.sellers(id) ON DELETE SET NULL,
  owner_user_id text NOT NULL REFERENCES __SCHEMA__.users(id) ON DELETE RESTRICT,
  legal_name text NOT NULL,
  trade_name text,
  tin text,
  license_number text,
  legal_form text,
  license_issue_date date,
  license_expiry_date date,
  issuing_authority text,
  region text,
  city text,
  sub_city text,
  address text,
  business_phone text,
  business_email text,
  status text NOT NULL DEFAULT 'Draft' CHECK (status IN ('Draft', 'Submitted', 'Under Review', 'More Information Required', 'Approved', 'Rejected', 'Suspended', 'Expired')),
  verification_level text NOT NULL DEFAULT 'None' CHECK (verification_level IN ('None', 'Verified Dealership', 'Premium Verified Dealer')),
  representative_name text,
  representative_phone text,
  representative_email text,
  representative_position text,
  representative_fayda_status text NOT NULL DEFAULT 'Unverified' CHECK (representative_fayda_status IN ('Unverified', 'Pending', 'Verified')),
  representative_user_id text REFERENCES __SCHEMA__.users(id) ON DELETE SET NULL,
  authorization_confirmed boolean NOT NULL DEFAULT false,
  consent_at timestamptz,
  submitted_at timestamptz,
  reviewed_at timestamptz,
  reviewed_by text REFERENCES __SCHEMA__.users(id) ON DELETE SET NULL,
  identity_reviewed_at timestamptz,
  identity_reviewed_by text REFERENCES __SCHEMA__.users(id) ON DELETE SET NULL,
  identity_review_note text,
  rejection_reason text,
  expires_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS dealerships_tin_unique_idx ON __SCHEMA__.dealerships (lower(tin)) WHERE tin IS NOT NULL AND status <> 'Rejected';
CREATE UNIQUE INDEX IF NOT EXISTS dealerships_license_unique_idx ON __SCHEMA__.dealerships (lower(license_number)) WHERE license_number IS NOT NULL AND status <> 'Rejected';
CREATE INDEX IF NOT EXISTS dealerships_owner_idx ON __SCHEMA__.dealerships (owner_user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS dealerships_status_idx ON __SCHEMA__.dealerships (status, submitted_at DESC);

CREATE TABLE IF NOT EXISTS __SCHEMA__.dealership_documents (
  id text PRIMARY KEY,
  dealership_id text NOT NULL REFERENCES __SCHEMA__.dealerships(id) ON DELETE CASCADE,
  type text NOT NULL CHECK (type IN ('trade_certificate', 'trade_license', 'tin_certificate', 'representative_authorization', 'additional')),
  name text NOT NULL,
  mime_type text NOT NULL CHECK (mime_type IN ('application/pdf', 'image/jpeg', 'image/png')),
  size_bytes integer NOT NULL CHECK (size_bytes > 0),
  checksum text NOT NULL,
  data bytea NOT NULL,
  status text NOT NULL DEFAULT 'Pending' CHECK (status IN ('Pending', 'Accepted', 'Rejected')),
  review_note text,
  uploaded_by text REFERENCES __SCHEMA__.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS dealership_documents_lookup_idx ON __SCHEMA__.dealership_documents (dealership_id, type, created_at DESC);

CREATE TABLE IF NOT EXISTS __SCHEMA__.dealership_verifications (
  id text PRIMARY KEY,
  dealership_id text NOT NULL REFERENCES __SCHEMA__.dealerships(id) ON DELETE CASCADE,
  action text NOT NULL,
  status_from text,
  status_to text NOT NULL,
  reason text,
  reviewer_id text REFERENCES __SCHEMA__.users(id) ON DELETE SET NULL,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS dealership_verifications_history_idx ON __SCHEMA__.dealership_verifications (dealership_id, created_at DESC);

CREATE TABLE IF NOT EXISTS __SCHEMA__.dealership_owners (
  id text PRIMARY KEY,
  dealership_id text NOT NULL REFERENCES __SCHEMA__.dealerships(id) ON DELETE CASCADE,
  user_id text NOT NULL REFERENCES __SCHEMA__.users(id) ON DELETE CASCADE,
  full_name text NOT NULL,
  phone text,
  email text,
  role text NOT NULL DEFAULT 'Owner',
  fayda_status text NOT NULL DEFAULT 'Unverified' CHECK (fayda_status IN ('Unverified', 'Pending', 'Verified')),
  is_primary boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (dealership_id, user_id)
);
CREATE INDEX IF NOT EXISTS dealership_owners_user_idx ON __SCHEMA__.dealership_owners (user_id);

CREATE TABLE IF NOT EXISTS __SCHEMA__.dealership_staff (
  id text PRIMARY KEY,
  dealership_id text NOT NULL REFERENCES __SCHEMA__.dealerships(id) ON DELETE CASCADE,
  user_id text REFERENCES __SCHEMA__.users(id) ON DELETE SET NULL,
  full_name text NOT NULL,
  phone text NOT NULL,
  email text,
  role text NOT NULL CHECK (role IN ('Manager', 'Sales Staff')),
  status text NOT NULL DEFAULT 'Invited' CHECK (status IN ('Invited', 'Active', 'Suspended')),
  invited_by text REFERENCES __SCHEMA__.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS dealership_staff_phone_idx ON __SCHEMA__.dealership_staff (dealership_id, phone);
CREATE UNIQUE INDEX IF NOT EXISTS dealership_staff_user_idx ON __SCHEMA__.dealership_staff (dealership_id, user_id) WHERE user_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS dealership_staff_member_idx ON __SCHEMA__.dealership_staff (user_id, status);

CREATE TABLE IF NOT EXISTS __SCHEMA__.dealership_locations (
  id text PRIMARY KEY,
  dealership_id text NOT NULL REFERENCES __SCHEMA__.dealerships(id) ON DELETE CASCADE,
  name text NOT NULL,
  region text,
  city text,
  sub_city text,
  address text NOT NULL,
  phone text,
  email text,
  is_primary boolean NOT NULL DEFAULT false,
  verified boolean NOT NULL DEFAULT false,
  status text NOT NULL DEFAULT 'Active' CHECK (status IN ('Active', 'Inactive')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS dealership_locations_lookup_idx ON __SCHEMA__.dealership_locations (dealership_id, status);

CREATE TABLE IF NOT EXISTS __SCHEMA__.dealership_license_history (
  id bigserial PRIMARY KEY,
  dealership_id text NOT NULL REFERENCES __SCHEMA__.dealerships(id) ON DELETE CASCADE,
  license_number text NOT NULL,
  issue_date date,
  expiry_date date,
  issuing_authority text,
  document_id text REFERENCES __SCHEMA__.dealership_documents(id) ON DELETE SET NULL,
  recorded_by text REFERENCES __SCHEMA__.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS dealership_license_history_idx ON __SCHEMA__.dealership_license_history (dealership_id, created_at DESC);

CREATE TABLE IF NOT EXISTS __SCHEMA__.dealership_audit_logs (
  id bigserial PRIMARY KEY,
  dealership_id text NOT NULL REFERENCES __SCHEMA__.dealerships(id) ON DELETE CASCADE,
  actor_user_id text REFERENCES __SCHEMA__.users(id) ON DELETE SET NULL,
  action text NOT NULL,
  detail text,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  ip_hash text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS dealership_audit_logs_idx ON __SCHEMA__.dealership_audit_logs (dealership_id, created_at DESC);

ALTER TABLE __SCHEMA__.listings ADD COLUMN IF NOT EXISTS assigned_staff_user_id text REFERENCES __SCHEMA__.users(id) ON DELETE SET NULL;
CREATE INDEX IF NOT EXISTS listings_assigned_staff_idx ON __SCHEMA__.listings (assigned_staff_user_id) WHERE assigned_staff_user_id IS NOT NULL;

INSERT INTO __SCHEMA__.schema_migrations (version) VALUES (3) ON CONFLICT (version) DO NOTHING;
