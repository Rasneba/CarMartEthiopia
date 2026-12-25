// Listings whose imported photos do not show the advertised vehicle.
//
// The catalogue came from a Telegram import where part of the photo sets were
// filed under the wrong listing, so roughly two in five listings show another
// car (or another car's interior) on their card and gallery. Nothing is
// deleted: the records stay in the database, keep their price and details, and
// remain visible to their seller and to administrators. They are simply not
// approved for public pages until the photos are replaced or remapped from the
// original posts.
//
// This list is the source of truth for the seed and for tests. It must stay in
// step with db/migrations/006_photo_review_hold.sql, which applies the same
// hold to databases that already exist; scripts/db-integration.ts fails when
// the two drift apart.

export const photoReviewListings: Record<string, string> = {
  "tg-435247-chery-tiggo-2-pro-2022": "another car's red leather interior in the first two photos",
  "tg-435257-byd-sealion-06-ev-2025": "a Toyota Highlander",
  "tg-435310-byd-seagull-2025": "a larger BYD sedan",
  "tg-435323-honda-e-ns1-2022": "a Toyota Corolla sedan",
  "tg-435339-toyota-corolla-levin-2022": "a white crossover",
  "tg-435343-suzuki-alto-2020": "a Toyota sedan",
  "tg-435346-suzuki-swift-2022": "a green Suzuki Celerio",
  "tg-435351-toyota-hilux-d-4d-2007": "a small Suzuki saloon",
  "tg-435358-toyota-highlander-2010": "a green Hilux pickup",
  "tg-435364-toyota-bz4x-2023": "a Toyota Highlander",
  "tg-435369-suzuki-celerio-2022": "a Toyota bZ4X",
  "tg-435373-byd-seagull-2025": "a Suzuki Celerio",
  "tg-435375-toyota-yaris-belta-2009": "a Toyota C-HR",
  "tg-435379-byd-seagull-2025": "a Toyota sedan",
  "tg-435383-neta-aya-2022": "a BYD Seagull",
  "tg-435389-toyota-yaris-sedan-2008": "a hatchback",
  "tg-435397-mitsubishi-attrage-2020": "a Toyota sedan",
  "tg-435402-toyota-abadula-van-2007": "a sedan",
  "tg-435406-toyota-bz4x-awd-2023": "a Hyundai van",
  "tg-435413-hyundai-avante-2015": "a Toyota Prius",
  "tg-435416-byd-seagull-2025": "a Hyundai Avante",
};

export const photoReviewIds = Object.keys(photoReviewListings);

/** Moderation note shown to the seller and to administrators. */
export function photoReviewNote(id: string): string | null {
  const shows = photoReviewListings[id];
  if (!shows) return null;
  return `Withheld from public pages: the photos show ${shows}. Replace the photos, then submit the listing again.`;
}

export function isPhotoReviewListing(id: string): boolean {
  return id in photoReviewListings;
}
