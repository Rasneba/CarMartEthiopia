import { table, transaction, type QueryExecutor } from "@/lib/db";
import { vehicles, type Vehicle } from "@/lib/vehicles";
import { isPhotoReviewListing, photoReviewNote } from "@/lib/photoReview";

const users = [
  { id: "demo-customer", email: "customer@example.com", name: "Demo Customer", role: "customer", status: "Active" },
  { id: "demo-dealer", email: "dealer@example.com", name: "Demo Dealer", role: "dealer", status: "Active" },
  { id: "demo-admin", email: "admin@example.com", name: "Demo Admin", role: "admin", status: "Active" },
  { id: "user-101", email: "customer.a@example.com", name: "Demo Customer A", role: "customer", status: "Active" },
  { id: "user-102", email: "dealer.b@example.com", name: "Demo Dealer B", role: "dealer", status: "Active" },
  { id: "user-103", email: "customer.c@example.com", name: "Demo Customer C", role: "customer", status: "Suspended" },
  { id: "user-104", email: "dealer.d@example.com", name: "Demo Dealer D", role: "dealer", status: "Active" },
];

// The only seeded seller that is a real business. Every other seeded record is
// a fixture and is stored with is_demo=true so it never reaches public pages.
const marketplaceSellerId = "seller-carmart-ethiopia";

type SeedSeller = { id: string; userId: string | null; name: string; area: string; initials: string; rating: number; status: string; phone?: string; whatsapp?: string; email?: string };
const sellers: SeedSeller[] = [
  { id: "seller-bole", userId: "demo-dealer", name: "Bole Motors", area: "Bole · Addis Ababa", initials: "BM", rating: 4.9, status: "Approved" },
  { id: "seller-merkato", userId: null, name: "Merkato Auto House", area: "CMC · Addis Ababa", initials: "MA", rating: 4.8, status: "Approved" },
  { id: "seller-summit", userId: null, name: "Summit Auto Gallery", area: "Old Airport · Addis Ababa", initials: "SA", rating: 4.8, status: "Approved" },
  { id: "seller-carmart", userId: null, name: "CarMart Certified", area: "Marketplace inspected", initials: "CC", rating: 5, status: "Approved" },
  { id: "seller-carmart-ethiopia", userId: null, name: "CarMart Ethiopia", area: "Addis Ababa · Ethiopia", initials: "CE", rating: 5, status: "Approved", phone: "+251911282070", whatsapp: "251911282070", email: "contact@carmart.et" },
  { id: "seller-kazanchis", userId: null, name: "Kazanchis Motors", area: "Kazanchis · Addis Ababa", initials: "KM", rating: 4.7, status: "Approved" },
  { id: "seller-sarbet", userId: null, name: "Sar Bet Auto", area: "Sar Bet · Addis Ababa", initials: "SB", rating: 4.8, status: "Approved" },
  { id: "seller-pending-1", userId: "user-102", name: "Demo Dealer B Motors", area: "Bole · Addis Ababa", initials: "DB", rating: 5, status: "Pending" },
  { id: "seller-pending-2", userId: "user-104", name: "Demo Dealer D Motors", area: "Adama", initials: "DD", rating: 5, status: "Pending" },
];

const sellerByName: Record<string, string> = {
  "Bole Motors": "seller-bole",
  "Merkato Auto House": "seller-merkato",
  "Summit Auto Gallery": "seller-summit",
  "CarMart Certified": "seller-carmart",
  "CarMart Ethiopia": "seller-carmart-ethiopia",
  "Kazanchis Motors": "seller-kazanchis",
  "Sar Bet Auto": "seller-sarbet",
};

type SeedListing = { id: string; vehicle: Vehicle; sellerId: string; status: string; moderationStatus: string; moderationReason?: string };
// Listings whose imported photos show a different car are held back from public
// pages, exactly as db/migrations/006_photo_review_hold.sql does for databases
// that already exist. See lib/photoReview.ts.
const listingSeeds: SeedListing[] = vehicles.map((vehicle) => isPhotoReviewListing(vehicle.id)
  ? { id: vehicle.id, vehicle, sellerId: sellerByName[vehicle.seller.name], status: "Active", moderationStatus: "Rejected", moderationReason: photoReviewNote(vehicle.id) || undefined }
  : { id: vehicle.id, vehicle, sellerId: sellerByName[vehicle.seller.name], status: "Active", moderationStatus: "Approved" });
listingSeeds.push(
  { id: "dealer-pending-1", vehicle: vehicles[0], sellerId: "seller-bole", status: "Pending", moderationStatus: "Pending" },
  { id: "dealer-sold-1", vehicle: vehicles[0], sellerId: "seller-bole", status: "Sold", moderationStatus: "Approved" },
  { id: "pending-listing-1", vehicle: vehicles[2], sellerId: "seller-summit", status: "Pending", moderationStatus: "Pending" },
  { id: "pending-listing-2", vehicle: vehicles[3], sellerId: "seller-carmart", status: "Pending", moderationStatus: "Pending" },
);

async function insertUser(executor: QueryExecutor, user: typeof users[number]) {
  await executor.query(
    `INSERT INTO ${table("users")} (id, email, name, role, status, is_demo) VALUES ($1,$2,$3,$4,$5,true) ON CONFLICT (id) DO NOTHING`,
    [user.id, user.email, user.name, user.role, user.status],
  );
}

async function insertSeller(executor: QueryExecutor, seller: SeedSeller) {
  const verification = seller.status === "Approved" ? "Verified" : seller.status === "Rejected" ? "Rejected" : "Pending";
  await executor.query(
    `INSERT INTO ${table("sellers")} (id,user_id,name,kind,verified,response_time,member_since,phone,whatsapp,email,area,rating,initials,status,verification_status,is_demo)
     VALUES ($1,$2,$3,'Dealership',$4,'Usually responds within 1 hour','2022',$5,$6,$7,$8,$9,$10,$11,$12,$13) ON CONFLICT (id) DO NOTHING`,
    [seller.id, seller.userId, seller.name, seller.status === "Approved", seller.phone || "+251911000000", seller.whatsapp || "251911000000", seller.email || `${seller.id}@example.com`, seller.area, seller.rating, seller.initials, seller.status, verification, seller.id !== marketplaceSellerId],
  );
}

async function insertListing(executor: QueryExecutor, seed: SeedListing) {
  const { vehicle } = seed;
  const lifecycle = seed.moderationStatus === "Rejected" ? "Rejected" : seed.status === "Active" && seed.moderationStatus === "Approved" ? "Published" : seed.status === "Sold" ? "Sold" : seed.status === "Pending" || seed.moderationStatus === "Pending" ? "Pending Review" : "Archived";
  await executor.query(
    `INSERT INTO ${table("listings")} (id,seller_id,brand,model,year,price,mileage,location,condition,type,transmission,fuel,drivetrain,engine,color,seats,description,features,status,moderation_status,moderation_reason,lifecycle_status,featured,views,created_at,updated_at,is_demo,contact_public)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18::jsonb,$19,$20,$21,$22,$23,$24,$25,$25,$26,$27) ON CONFLICT (id) DO NOTHING`,
    [seed.id, seed.sellerId, vehicle.brand, vehicle.model, vehicle.year, vehicle.price, vehicle.mileage, vehicle.location, vehicle.condition, vehicle.type, vehicle.transmission, vehicle.fuel, vehicle.drivetrain, vehicle.engine, vehicle.color, vehicle.seats, vehicle.description, JSON.stringify(vehicle.features), seed.status, seed.moderationStatus, seed.moderationReason || null, lifecycle, Boolean(vehicle.featured), vehicle.views, new Date(`${vehicle.createdAt}T12:00:00.000Z`), seed.sellerId !== marketplaceSellerId, seed.sellerId === marketplaceSellerId],
  );
  for (const [index, sourceUrl] of vehicle.images.entries()) {
    await executor.query(
      `INSERT INTO ${table("listing_photos")} (id,listing_id,position,source_url,mime_type) VALUES ($1,$2,$3,$4,'image/jpeg') ON CONFLICT (id) DO NOTHING`,
      [`${seed.id}-photo-${index + 1}`, seed.id, index, sourceUrl],
    );
  }
}

async function insertInquiry(executor: QueryExecutor, inquiry: { id: string; listingId: string; buyer: string; message: string; status: string; minutesAgo: number; response?: string }) {
  const createdAt = new Date(Date.now() - inquiry.minutesAgo * 60_000);
  await executor.query(
    `INSERT INTO ${table("inquiries")} (id,listing_id,buyer_name,buyer_contact,message,status,response_text,created_at,updated_at)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$8) ON CONFLICT (id) DO NOTHING`,
    [inquiry.id, inquiry.listingId, inquiry.buyer, "buyer@example.com", inquiry.message, inquiry.status, inquiry.response || null, createdAt],
  );
}

async function seed(executor: QueryExecutor) {
  for (const user of users) await insertUser(executor, user);
  for (const seller of sellers) await insertSeller(executor, seller);
  for (const listing of listingSeeds) await insertListing(executor, listing);
  const inquiries = [
    { id: "inquiry-1001", listingId: "mercedes-g63-2023", buyer: "Demo Buyer A", message: "Is this vehicle available for a viewing this weekend?", status: "New", minutesAgo: 10 },
    { id: "inquiry-1002", listingId: "mercedes-amg-gt-2021", buyer: "Demo Buyer B", message: "Could you share the service history and confirm whether the tires are new?", status: "New", minutesAgo: 60 },
    { id: "inquiry-1003", listingId: "mercedes-g63-2023", buyer: "Demo Buyer C", message: "Is the listed price negotiable for a verified buyer?", status: "Replied", minutesAgo: 1440, response: "Thank you for your interest. The listed price is firm for this demo." },
    { id: "inquiry-201", listingId: "toyota-land-cruiser-2022", buyer: "Demo Buyer D", message: "Is the vehicle available for inspection this weekend?", status: "New", minutesAgo: 30 },
    { id: "inquiry-202", listingId: "bmw-m4-2024", buyer: "Demo Buyer E", message: "Thank you for the detailed response.", status: "Resolved", minutesAgo: 2880 },
  ];
  for (const inquiry of inquiries) await insertInquiry(executor, inquiry);
}

export async function seedDatabase(executor?: QueryExecutor) {
  if (executor) return seed(executor);
  return transaction(seed);
}
