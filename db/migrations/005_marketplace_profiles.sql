-- Demo separation, public contact consent, and dealership profile images.
-- Additive and idempotent: no record is deleted, and safe to run on every deployment.

ALTER TABLE __SCHEMA__.listings ADD COLUMN IF NOT EXISTS is_demo boolean NOT NULL DEFAULT false;
ALTER TABLE __SCHEMA__.sellers ADD COLUMN IF NOT EXISTS is_demo boolean NOT NULL DEFAULT false;

-- Sellers were previously told their phone number stays private, so existing
-- listings stay inquiry-only until the seller opts in.
ALTER TABLE __SCHEMA__.listings ADD COLUMN IF NOT EXISTS contact_public boolean NOT NULL DEFAULT false;

-- One-time classification of the records created by the original seed script.
UPDATE __SCHEMA__.listings SET is_demo = true
WHERE id IN (
  'mercedes-g63-2023', 'toyota-land-cruiser-2022', 'bmw-m4-2024', 'range-rover-2022', 'audi-a8-2022',
  'mercedes-amg-gt-2021', 'lincoln-navigator-2023', 'lexus-lx600-2023', 'porsche-911-2021',
  'dealer-pending-1', 'dealer-sold-1', 'pending-listing-1', 'pending-listing-2'
) AND NOT EXISTS (SELECT 1 FROM __SCHEMA__.schema_migrations WHERE version = 5);

UPDATE __SCHEMA__.sellers SET is_demo = true
WHERE id IN (
  'seller-bole', 'seller-merkato', 'seller-summit', 'seller-carmart', 'seller-kazanchis', 'seller-sarbet',
  'seller-pending-1', 'seller-pending-2'
) AND NOT EXISTS (SELECT 1 FROM __SCHEMA__.schema_migrations WHERE version = 5);

-- CarMart Ethiopia publishes this number itself, so its own stock keeps direct contact.
UPDATE __SCHEMA__.listings SET contact_public = true
WHERE seller_id = 'seller-carmart-ethiopia'
  AND NOT EXISTS (SELECT 1 FROM __SCHEMA__.schema_migrations WHERE version = 5);

CREATE TABLE IF NOT EXISTS __SCHEMA__.seller_images (
  seller_id text NOT NULL REFERENCES __SCHEMA__.sellers(id) ON DELETE CASCADE,
  kind text NOT NULL CHECK (kind IN ('logo', 'cover')),
  mime_type text NOT NULL CHECK (mime_type IN ('image/webp', 'image/jpeg', 'image/png')),
  data bytea NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (seller_id, kind)
);

INSERT INTO __SCHEMA__.schema_migrations (version) VALUES (5) ON CONFLICT (version) DO NOTHING;
