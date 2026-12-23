CREATE TABLE IF NOT EXISTS __SCHEMA__.schema_migrations (
  version integer PRIMARY KEY,
  applied_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS __SCHEMA__.users (
  id text PRIMARY KEY,
  email text NOT NULL UNIQUE,
  name text NOT NULL,
  role text NOT NULL CHECK (role IN ('customer', 'dealer', 'admin')),
  status text NOT NULL DEFAULT 'Active' CHECK (status IN ('Active', 'Suspended')),
  is_demo boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS __SCHEMA__.sellers (
  id text PRIMARY KEY,
  user_id text UNIQUE REFERENCES __SCHEMA__.users(id) ON DELETE SET NULL,
  name text NOT NULL,
  kind text NOT NULL CHECK (kind IN ('Dealership', 'Private seller')),
  verified boolean NOT NULL DEFAULT false,
  response_time text NOT NULL DEFAULT 'Usually responds within 1 hour',
  member_since text NOT NULL DEFAULT '2026',
  phone text NOT NULL,
  whatsapp text NOT NULL,
  email text NOT NULL,
  area text NOT NULL DEFAULT 'Addis Ababa',
  rating numeric(2,1) NOT NULL DEFAULT 5.0,
  initials text NOT NULL,
  status text NOT NULL DEFAULT 'Pending' CHECK (status IN ('Pending', 'Approved', 'Rejected')),
  moderation_reason text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS __SCHEMA__.listings (
  id text PRIMARY KEY,
  seller_id text NOT NULL REFERENCES __SCHEMA__.sellers(id) ON DELETE RESTRICT,
  brand text NOT NULL,
  model text NOT NULL,
  year integer NOT NULL CHECK (year BETWEEN 1990 AND 2100),
  price bigint NOT NULL CHECK (price >= 1000),
  mileage integer NOT NULL CHECK (mileage >= 0),
  location text NOT NULL,
  condition text NOT NULL CHECK (condition IN ('New', 'Used', 'Certified pre-owned')),
  type text NOT NULL CHECK (type IN ('SUV', 'Sedan', 'Coupe', 'Electric', 'Pickup')),
  transmission text NOT NULL,
  fuel text NOT NULL,
  drivetrain text NOT NULL,
  engine text NOT NULL,
  color text NOT NULL,
  seats integer NOT NULL CHECK (seats BETWEEN 1 AND 12),
  description text NOT NULL,
  features jsonb NOT NULL DEFAULT '[]'::jsonb,
  status text NOT NULL DEFAULT 'Pending' CHECK (status IN ('Active', 'Pending', 'Sold', 'Unavailable')),
  moderation_status text NOT NULL DEFAULT 'Pending' CHECK (moderation_status IN ('Pending', 'Approved', 'Rejected')),
  moderation_reason text,
  featured boolean NOT NULL DEFAULT false,
  views bigint NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS __SCHEMA__.listing_photos (
  id text PRIMARY KEY,
  listing_id text NOT NULL REFERENCES __SCHEMA__.listings(id) ON DELETE CASCADE,
  position integer NOT NULL CHECK (position >= 0),
  source_url text,
  mime_type text NOT NULL,
  data bytea,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (listing_id, position),
  CHECK ((source_url IS NOT NULL AND data IS NULL) OR (source_url IS NULL AND data IS NOT NULL))
);

CREATE TABLE IF NOT EXISTS __SCHEMA__.favorites (
  user_id text NOT NULL REFERENCES __SCHEMA__.users(id) ON DELETE CASCADE,
  listing_id text NOT NULL REFERENCES __SCHEMA__.listings(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, listing_id)
);

CREATE TABLE IF NOT EXISTS __SCHEMA__.inquiries (
  id text PRIMARY KEY,
  listing_id text NOT NULL REFERENCES __SCHEMA__.listings(id) ON DELETE CASCADE,
  buyer_user_id text REFERENCES __SCHEMA__.users(id) ON DELETE SET NULL,
  buyer_name text NOT NULL,
  buyer_contact text NOT NULL,
  message text NOT NULL,
  status text NOT NULL DEFAULT 'New' CHECK (status IN ('New', 'Replied', 'Flagged', 'Resolved')),
  response_text text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS __SCHEMA__.moderation_log (
  id bigserial PRIMARY KEY,
  entity text NOT NULL,
  record_id text NOT NULL,
  action text NOT NULL,
  reason text,
  moderator_id text NOT NULL REFERENCES __SCHEMA__.users(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS listings_public_idx ON __SCHEMA__.listings (status, moderation_status, created_at DESC);
CREATE INDEX IF NOT EXISTS listings_seller_idx ON __SCHEMA__.listings (seller_id, updated_at DESC);
CREATE INDEX IF NOT EXISTS photos_listing_idx ON __SCHEMA__.listing_photos (listing_id, position);
CREATE INDEX IF NOT EXISTS favorites_listing_idx ON __SCHEMA__.favorites (listing_id);
CREATE INDEX IF NOT EXISTS inquiries_listing_idx ON __SCHEMA__.inquiries (listing_id, created_at DESC);
CREATE INDEX IF NOT EXISTS inquiries_buyer_idx ON __SCHEMA__.inquiries (buyer_user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS moderation_record_idx ON __SCHEMA__.moderation_log (entity, record_id, created_at DESC);

INSERT INTO __SCHEMA__.schema_migrations (version) VALUES (1) ON CONFLICT (version) DO NOTHING;
