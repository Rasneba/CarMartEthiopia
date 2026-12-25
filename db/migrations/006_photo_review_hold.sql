-- Listings whose imported photos show a different vehicle than the title.
--
-- Part of the Telegram import paired listings with another car's photo set, so
-- these listings currently show the wrong car on their card and in the gallery.
-- Nothing is deleted and availability is untouched: the listings stay in the
-- database and remain visible to their seller and to administrators, with the
-- note below. They are simply not approved for public pages until the photos
-- are replaced or remapped from the original posts.
--
-- Keep this list in step with lib/photoReview.ts. The schema_migrations guard
-- makes the hold a one-time correction: rebuilding or restarting a deployment
-- never re-applies it, so an approval made after the photos are fixed stands.

UPDATE __SCHEMA__.listings AS l
SET moderation_status = 'Rejected',
    moderation_reason = v.reason,
    lifecycle_status = 'Rejected',
    updated_at = now()
FROM (VALUES
  ('tg-435247-chery-tiggo-2-pro-2022', 'Withheld from public pages: the photos show another car''s red leather interior in the first two photos. Replace the photos, then submit the listing again.'),
  ('tg-435257-byd-sealion-06-ev-2025', 'Withheld from public pages: the photos show a Toyota Highlander. Replace the photos, then submit the listing again.'),
  ('tg-435310-byd-seagull-2025', 'Withheld from public pages: the photos show a larger BYD sedan. Replace the photos, then submit the listing again.'),
  ('tg-435323-honda-e-ns1-2022', 'Withheld from public pages: the photos show a Toyota Corolla sedan. Replace the photos, then submit the listing again.'),
  ('tg-435339-toyota-corolla-levin-2022', 'Withheld from public pages: the photos show a white crossover. Replace the photos, then submit the listing again.'),
  ('tg-435343-suzuki-alto-2020', 'Withheld from public pages: the photos show a Toyota sedan. Replace the photos, then submit the listing again.'),
  ('tg-435346-suzuki-swift-2022', 'Withheld from public pages: the photos show a green Suzuki Celerio. Replace the photos, then submit the listing again.'),
  ('tg-435351-toyota-hilux-d-4d-2007', 'Withheld from public pages: the photos show a small Suzuki saloon. Replace the photos, then submit the listing again.'),
  ('tg-435358-toyota-highlander-2010', 'Withheld from public pages: the photos show a green Hilux pickup. Replace the photos, then submit the listing again.'),
  ('tg-435364-toyota-bz4x-2023', 'Withheld from public pages: the photos show a Toyota Highlander. Replace the photos, then submit the listing again.'),
  ('tg-435369-suzuki-celerio-2022', 'Withheld from public pages: the photos show a Toyota bZ4X. Replace the photos, then submit the listing again.'),
  ('tg-435373-byd-seagull-2025', 'Withheld from public pages: the photos show a Suzuki Celerio. Replace the photos, then submit the listing again.'),
  ('tg-435375-toyota-yaris-belta-2009', 'Withheld from public pages: the photos show a Toyota C-HR. Replace the photos, then submit the listing again.'),
  ('tg-435379-byd-seagull-2025', 'Withheld from public pages: the photos show a Toyota sedan. Replace the photos, then submit the listing again.'),
  ('tg-435383-neta-aya-2022', 'Withheld from public pages: the photos show a BYD Seagull. Replace the photos, then submit the listing again.'),
  ('tg-435389-toyota-yaris-sedan-2008', 'Withheld from public pages: the photos show a hatchback. Replace the photos, then submit the listing again.'),
  ('tg-435397-mitsubishi-attrage-2020', 'Withheld from public pages: the photos show a Toyota sedan. Replace the photos, then submit the listing again.'),
  ('tg-435402-toyota-abadula-van-2007', 'Withheld from public pages: the photos show a sedan. Replace the photos, then submit the listing again.'),
  ('tg-435406-toyota-bz4x-awd-2023', 'Withheld from public pages: the photos show a Hyundai van. Replace the photos, then submit the listing again.'),
  ('tg-435413-hyundai-avante-2015', 'Withheld from public pages: the photos show a Toyota Prius. Replace the photos, then submit the listing again.'),
  ('tg-435416-byd-seagull-2025', 'Withheld from public pages: the photos show a Hyundai Avante. Replace the photos, then submit the listing again.')
) AS v(id, reason)
WHERE l.id = v.id
  AND NOT EXISTS (SELECT 1 FROM __SCHEMA__.schema_migrations WHERE version = 6);

INSERT INTO __SCHEMA__.schema_migrations (version) VALUES (6) ON CONFLICT (version) DO NOTHING;
