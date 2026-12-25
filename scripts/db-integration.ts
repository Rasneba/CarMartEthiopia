import assert from "node:assert/strict";

async function main() {
  process.env.DATABASE_URL = "pglite://memory";
  process.env.DB_SCHEMA = "carmart_integration";
  process.env.AUTH_SECRET = "integration-only-secret-with-sufficient-length";
  process.env.ENABLE_DEMO_AUTH = "true";

  const db = await import("@/lib/db");
  const { applyMigrations } = await import("@/lib/migrations");
  const { seedDatabase } = await import("@/lib/seed");
  const accounts = await import("@/lib/accounts");
  const repository = await import("@/lib/repository");
  const { RepositoryError } = repository;
  const { photoReviewIds, photoReviewNote } = await import("@/lib/photoReview");
  const schema = db.databaseSchema();
  const migrated = await applyMigrations(schema);
  assert.equal(migrated.version, 6);
  await applyMigrations(schema);
  await seedDatabase();
  await seedDatabase();

  const counts = await db.query<{ table_name: string; records: number }>(`
    SELECT 'users' AS table_name,count(*)::int AS records FROM ${db.table("users")}
    UNION ALL SELECT 'sellers',count(*)::int FROM ${db.table("sellers")}
    UNION ALL SELECT 'listings',count(*)::int FROM ${db.table("listings")}
    UNION ALL SELECT 'photos',count(*)::int FROM ${db.table("listing_photos")}
    UNION ALL SELECT 'inquiries',count(*)::int FROM ${db.table("inquiries")}
  `);
  const initial = Object.fromEntries(counts.rows.map((row) => [row.table_name, Number(row.records)]));
  assert.deepEqual(initial, { users: 7, sellers: 9, listings: 63, photos: 278, inquiries: 5 });
  console.log("✓ migration and non-destructive seed are repeatable", initial);

  const customer = { subject: "demo-customer", role: "customer", demo: true } as const;
  const dealer = { subject: "demo-dealer", role: "dealer", demo: true } as const;
  const otherDealer = { subject: "user-102", role: "dealer", demo: true } as const;
  const admin = { subject: "demo-admin", role: "admin", demo: true } as const;
  const demoId = "mercedes-g63-2023";
  const publicId = "tg-435208-suzuki-dzire-2022";
  const secondPublicId = "tg-435213-byd-song-plus-2025";

  // 50 imported listings minus the 21 held back because their photos show a
  // different vehicle (lib/photoReview.ts).
  assert.equal(photoReviewIds.length, 21);
  const publicListings = await repository.getPublicVehicles();
  assert.equal(publicListings.length, 29);
  assert.equal(publicListings.some((vehicle) => photoReviewIds.includes(vehicle.id)), false, "listings with the wrong photos must never be public");
  const held = await db.query<{ id: string; moderation_status: string; moderation_reason: string | null; status: string }>(
    `SELECT id,moderation_status,moderation_reason,status FROM ${db.table("listings")} WHERE id = ANY($1::text[]) ORDER BY id`, [photoReviewIds],
  );
  assert.equal(held.rows.length, photoReviewIds.length, "every held listing is kept in the database");
  for (const row of held.rows) {
    assert.equal(row.moderation_status, "Rejected", `${row.id} must be withheld from public pages`);
    assert.equal(row.moderation_reason, photoReviewNote(row.id), `${row.id} carries the photo note`);
    assert.equal(row.status, "Active", `${row.id} keeps its availability and price`);
    assert.equal(await repository.getVehicleForActor(row.id, null), null, `${row.id} is not public`);
    assert.equal((await repository.getVehicleForActor(row.id, admin))?.id, row.id, `${row.id} stays visible to administrators`);
  }
  console.log("✓ listings with another vehicle's photos are withheld but kept");
  assert.equal(publicListings.every((vehicle) => !["+251911000000", "251911000000", "+251911111111", "251900000000"].includes(vehicle.seller.phone) && !["251911000000", "251911111111", "251900000000"].includes(vehicle.seller.whatsapp)), true, "placeholder seller contacts must not be exposed publicly");
  assert.equal(publicListings.some((vehicle) => vehicle.seller.whatsapp === "251911282070" && vehicle.seller.phone === "+251911282070"), true, "authorized CarMart Ethiopia contact is exposed on its public listings");
  assert.equal(publicListings.some((vehicle) => vehicle.id === "dealer-pending-1"), false);
  assert.equal(await repository.getVehicleForActor("dealer-pending-1", null), null);
  assert.equal(await repository.getVehicleForActor(demoId, null), null, "seeded demo listings must never be public");
  assert.equal((await repository.getVehicleForActor(demoId, admin))?.id, demoId, "seeded demo listings are kept");
  assert.deepEqual((await repository.getPublicDealerships()).map((dealer) => [dealer.id, dealer.badge, dealer.listings]), [["seller-carmart-ethiopia", "", 29]], "no dealership shows a badge without an approved case");
  assert.equal((await repository.getVehicleForActor("dealer-pending-1", dealer))?.id, "dealer-pending-1");
  assert.equal(await repository.getVehicleForActor("dealer-pending-1", otherDealer), null);
  console.log("✓ public catalog and authorized pending-listing previews");

  assert.deepEqual(await repository.syncFavorites(customer.subject, [publicId, "dealer-pending-1", "not valid"]), [publicId]);
  assert.deepEqual((await repository.syncFavorites(customer.subject, [secondPublicId])).sort(), [publicId, secondPublicId].sort());
  assert.equal((await repository.getAccountData(customer)).favorites, 2);
  await repository.setFavorite(customer.subject, publicId, false);
  assert.deepEqual(await repository.getFavoriteIds(customer.subject), [secondPublicId]);
  await assert.rejects(() => repository.setFavorite(customer.subject, "dealer-pending-1", true), (error: unknown) => error instanceof RepositoryError && error.status === 404);
  await repository.clearFavorites(customer.subject);
  assert.deepEqual(await repository.getFavoriteIds(customer.subject), []);
  console.log("✓ favorite merge, public-listing constraints, removal, and clear");

  const savedInquiry = await repository.createInquiry({ vehicleId: publicId, name: "Integration Buyer", contact: "buyer@example.com", message: "Please save this integration inquiry." }, customer);
  assert.match(savedInquiry.reference, /^CM-/);
  const storedInquiry = await db.query<{ buyer_user_id: string; status: string }>(
    `SELECT buyer_user_id,status FROM ${db.table("inquiries")} WHERE id=$1`, [savedInquiry.id],
  );
  assert.equal(storedInquiry.rows[0].buyer_user_id, customer.subject);
  assert.equal(storedInquiry.rows[0].status, "New");
  assert.equal((await repository.getAccountData(customer)).inquiries, 1);
  await assert.rejects(() => repository.createInquiry({ vehicleId: "dealer-pending-1", name: "Integration Buyer", contact: "buyer@example.com", message: "This must not be saved." }, null), (error: unknown) => error instanceof RepositoryError && error.status === 404);
  console.log("✓ persistent account/anonymous inquiry rules");

  assert.equal(await repository.respondToInquiry(otherDealer, "inquiry-1001", "Not authorized"), null);
  const response = await repository.respondToInquiry(dealer, "inquiry-1001", "Saved dealer response");
  assert.equal(response?.status, "Replied");
  const dealerData = await repository.getDealerData(dealer);
  assert.equal(dealerData.inquiries.find((inquiry) => inquiry.id === "inquiry-1001")?.response, "Saved dealer response");
  assert.equal((await repository.getDealerData(otherDealer)).inquiries.some((inquiry) => inquiry.id === "inquiry-1001"), false);
  console.log("✓ dealer inquiry ownership and persisted responses");

  const listingInput = {
    brand: "Toyota", model: "Integration SUV", year: 2026, mileage: 100, type: "SUV" as const, condition: "Used" as const,
    transmission: "Automatic", fuel: "Petrol", drivetrain: "4WD", engine: "2.0L", color: "White", seats: 5,
    description: "A complete integration listing used to verify persistent marketplace workflows.",
    features: ["Integration feature"], price: 5_000_000, location: "Bole, Addis Ababa", sellerName: "Bole Motors",
    phone: "+251911000000", email: "dealer@example.com", sellerType: "Dealership" as const,
  };
  const photo = { clientId: "cover-photo", mimeType: "image/png", data: new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]) };
  const dealerListing = await repository.createListing(dealer, listingInput, [photo], photo.clientId);
  assert.equal(dealerListing.photoCount, 1);
  assert.equal(await repository.updateDealerListing(otherDealer, dealerListing.id, "edit", { price: 1, mileage: 1 }), null);
  assert.deepEqual(await repository.updateDealerListing(dealer, dealerListing.id, "edit", { price: 5_500_000, mileage: 125 }), { price: 5_500_000, mileage: 125 });
  assert.deepEqual(await repository.updateDealerListing(dealer, dealerListing.id, "availability", { status: "Sold" }), { status: "Sold", lifecycleStatus: "Sold" });
  const edited = await db.query<{ price: string; mileage: number; status: string; moderation_status: string }>(
    `SELECT price,mileage,status,moderation_status FROM ${db.table("listings")} WHERE id=$1`, [dealerListing.id],
  );
  assert.equal(Number(edited.rows[0].price), 5_500_000);
  assert.equal(edited.rows[0].mileage, 125);
  assert.equal(edited.rows[0].status, "Sold");
  assert.equal(edited.rows[0].moderation_status, "Pending");
  console.log("✓ listing/photo creation, dealer ownership, edits, and availability");

  const adminInput = { ...listingInput, model: "Moderation SUV", sellerName: "Integration Pending Motors", email: "pending-motors@example.com" };
  const moderatedListing = await repository.createListing(admin, adminInput, [photo], photo.clientId);
  const photoRow = await db.query<{ id: string }>(
    `SELECT id FROM ${db.table("listing_photos")} WHERE listing_id=$1`, [moderatedListing.id],
  );
  const photoId = photoRow.rows[0].id;
  assert.equal(await repository.getVehicleForActor(moderatedListing.id, null), null);
  assert.equal(await repository.getAuthorizedPhoto(moderatedListing.id, photoId, null), null);
  assert.equal(await repository.getAuthorizedPhoto(moderatedListing.id, photoId, customer), null);
  assert.deepEqual(Array.from((await repository.getAuthorizedPhoto(moderatedListing.id, photoId, admin))!.data), Array.from(photo.data));
  await repository.moderate(admin, "listing", moderatedListing.id, "approve", "");
  assert.equal(await repository.getVehicleForActor(moderatedListing.id, null), null, "pending seller must keep an approved listing private");
  const sellerRow = await db.query<{ id: string }>(`SELECT id FROM ${db.table("sellers")} WHERE user_id=$1`, [admin.subject]);
  await repository.moderate(admin, "dealer", sellerRow.rows[0].id, "approve", "");
  assert.equal((await repository.getVehicleForActor(moderatedListing.id, null))?.id, moderatedListing.id);
  assert.deepEqual(Array.from((await repository.getAuthorizedPhoto(moderatedListing.id, photoId, null))!.data), Array.from(photo.data));
  await repository.moderate(admin, "listing", moderatedListing.id, "reject", "Integration rejection");
  assert.equal(await repository.getVehicleForActor(moderatedListing.id, null), null);
  assert.equal(await repository.getAuthorizedPhoto(moderatedListing.id, photoId, null), null);
  assert.ok(await repository.getAuthorizedPhoto(moderatedListing.id, photoId, admin));
  console.log("✓ private photo bytes and listing + seller moderation visibility");

  await repository.moderate(admin, "inquiry", savedInquiry.id, "flag", "Integration safety review");
  const adminData = await repository.getAdminData(admin);
  assert.equal(adminData.inquiries.find((inquiry) => inquiry.id === savedInquiry.id)?.status, "Flagged");
  await repository.moderate(admin, "user", "user-101", "suspend", "Integration suspension");
  assert.equal((await repository.getAdminData(admin)).users.find((user) => user.id === "user-101")?.status, "Suspended");
  await assert.rejects(() => repository.moderate(admin, "user", admin.subject, "suspend", "Invalid self suspension"), RepositoryError);
  await repository.moderate(admin, "user", "user-101", "activate", "");
  const log = await db.query<{ count: number }>(`SELECT count(*)::int AS count FROM ${db.table("moderation_log")}`);
  assert.equal(Number(log.rows[0].count), 6);
  console.log("✓ admin inquiry/user moderation, self-suspension guard, and audit log");

  const request = new Request("http://localhost/api/auth/register", { method: "POST", headers: { "user-agent": "integration-test", "x-forwarded-for": "127.0.0.1" } });
  const registered = await accounts.registerAccount({ fullName: "Real Buyer", email: "real.buyer@example.com", phone: "0911223344", password: "Password123", confirmPassword: "Password123", accountType: "buyer" }, request);
  assert.equal(registered.role, "customer");
  assert.equal(registered.accountType, "buyer");
  assert.ok(registered.session.token.length > 20);
  const userRow = await db.query<{ password_hash: string | null; account_type: string }>(`SELECT password_hash,account_type FROM ${db.table("users")} WHERE id=$1`, [registered.id]);
  assert.match(userRow.rows[0].password_hash || "", /^scrypt\$/);
  assert.equal(userRow.rows[0].account_type, "buyer");
  const sessionRow = await db.query<{ count: number }>(`SELECT count(*)::int AS count FROM ${db.table("sessions")} WHERE user_id=$1 AND revoked_at IS NULL`, [registered.id]);
  assert.equal(Number(sessionRow.rows[0].count), 1);
  await assert.rejects(() => accounts.registerAccount({ fullName: "Duplicate", email: "REAL.BUYER@example.com", phone: "0911223345", password: "Password123", confirmPassword: "Password123", accountType: "buyer" }, request), (error: unknown) => error instanceof RepositoryError && error.status === 409);
  await assert.rejects(() => accounts.loginAccount("real.buyer@example.com", "WrongPass123", request), (error: unknown) => error instanceof RepositoryError && error.status === 401);
  const login = await accounts.loginAccount("0911223344", "Password123", request, true);
  assert.equal(login.user.id, registered.id);
  assert.equal(login.session.maxAge, 30 * 24 * 60 * 60);
  const resetRequest = await accounts.requestPasswordReset("real.buyer@example.com");
  assert.ok(resetRequest.developmentToken);
  await assert.rejects(() => accounts.resetPassword(resetRequest.developmentToken, "NewPassword456", "Different456"), (error: unknown) => error instanceof RepositoryError && error.status === 400);
  await accounts.resetPassword(resetRequest.developmentToken, "NewPassword456", "NewPassword456");
  await assert.rejects(() => accounts.loginAccount("real.buyer@example.com", "Password123", request), (error: unknown) => error instanceof RepositoryError && error.status === 401);
  const resetLogin = await accounts.loginAccount("real.buyer@example.com", "NewPassword456", request);
  assert.equal(resetLogin.user.id, registered.id);
  const revoked = await db.query<{ count: number }>(`SELECT count(*)::int AS count FROM ${db.table("sessions")} WHERE user_id=$1 AND revoked_at IS NULL`, [registered.id]);
  assert.equal(Number(revoked.rows[0].count), 1, "password reset revokes existing sessions and creates a new one");
  await assert.rejects(() => accounts.resetPassword(resetRequest.developmentToken, "AnotherPass789", "AnotherPass789"), (error: unknown) => error instanceof RepositoryError && error.status === 400);
  console.log("✓ real registration, duplicate protection, login, password reset, session revocation, and audit trail");

  const dealerRequest = new Request("http://localhost/api/auth/register", { method: "POST", headers: { "user-agent": "integration-test", "x-forwarded-for": "127.0.0.2" } });
  const dealerReg = await accounts.registerAccount({ fullName: "Real Dealer", email: "real.dealer@example.com", phone: "0911556677", password: "Password123", confirmPassword: "Password123", accountType: "dealer", businessName: "Real Dealer Motors", businessPhone: "0911778899", location: "Bole, Addis Ababa", description: "Verified dealership profile for integration tests." }, dealerRequest);
  assert.equal(dealerReg.accountType, "dealer");
  assert.equal(dealerReg.role, "dealer");
  const realDealer = { subject: dealerReg.id, role: "dealer", demo: false, accountType: "dealer" } as const;
  const dealerProfile = await repository.getDealerProfile(realDealer);
  assert.equal(dealerProfile?.verificationStatus, "Pending");
  const updatedProfile = await repository.updateDealerProfile(realDealer, { name: "Real Dealer Motors", area: "CMC, Addis Ababa", phone: "0911334455", email: "real.dealer@example.com", description: "Updated profile." });
  assert.equal(updatedProfile.phone, "0911334455");
  const documentBytes = new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x34]);
  const savedDocument = await repository.saveDealerDocument(realDealer, "registration.pdf", "application/pdf", documentBytes);
  assert.equal(savedDocument.documentName, "registration.pdf");
  assert.deepEqual(Array.from((await repository.getDealerDocument(admin, savedDocument.id))!.data), Array.from(documentBytes));
  assert.equal(await repository.getAuthorizedPhoto(publicId, "not-a-photo", realDealer), null);
  const sellerBytes = await db.query<{ document_data: Uint8Array }>(`SELECT document_data FROM ${db.table("sellers")} WHERE id=$1`, [savedDocument.id]);
  assert.deepEqual(Array.from(sellerBytes.rows[0].document_data), Array.from(documentBytes));
  console.log("✓ dealer registration, profile updates, private document storage, and verification defaults");

  const individualReg = await accounts.registerAccount({ fullName: "Individual Seller", email: "individual.seller@example.com", phone: "0911229900", password: "Password123", confirmPassword: "Password123", accountType: "individual_seller" }, dealerRequest);
  const individual = { subject: individualReg.id, role: "customer", demo: false, accountType: "individual_seller" } as const;
  const requestSaleInput = { ...listingInput, price: null, priceOnRequest: true, trim: "Base", interiorColor: "Black", importStatus: "Duty paid", registrationStatus: "Clean", ownershipEvidence: "Available on request", inspectionDocuments: "Available on request" };
  const secondPhoto = { clientId: "second-photo", mimeType: "image/png", data: new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3, 4]) };
  const requestSale = await repository.createListing(individual, requestSaleInput, [photo, secondPhoto], "second-photo");
  assert.equal(requestSale.photoCount, 2);
  const requestSaleRow = await db.query<{ price: string | null; price_on_request: boolean; lifecycle_status: string; trim: string; interior_color: string; import_status: string }>(`SELECT price,price_on_request,lifecycle_status,trim,interior_color,import_status FROM ${db.table("listings")} WHERE id=$1`, [requestSale.id]);
  assert.equal(requestSaleRow.rows[0].price, null);
  assert.equal(requestSaleRow.rows[0].price_on_request, true);
  assert.equal(requestSaleRow.rows[0].lifecycle_status, "Pending Review");
  assert.equal(requestSaleRow.rows[0].trim, "Base");
  assert.equal(requestSaleRow.rows[0].interior_color, "Black");
  assert.equal(requestSaleRow.rows[0].import_status, "Duty paid");
  const salePhotos = await db.query<{ id: string }>(`SELECT id FROM ${db.table("listing_photos")} WHERE listing_id=$1 ORDER BY position`, [requestSale.id]);
  assert.equal(salePhotos.rows.length, 2);
  assert.equal(await repository.deleteListingPhoto(individual, requestSale.id, salePhotos.rows[0].id) !== null, true);
  assert.equal((await db.query<{ count: number }>(`SELECT count(*)::int AS count FROM ${db.table("listing_photos")} WHERE listing_id=$1`, [requestSale.id])).rows[0].count, 1);
  await assert.rejects(() => repository.deleteListingPhoto(individual, requestSale.id, salePhotos.rows[1].id), (error: unknown) => error instanceof RepositoryError && error.status === 400);
  assert.equal(await repository.deleteListingPhoto(dealer, requestSale.id, salePhotos.rows[1].id), null);
  console.log("✓ individual seller submission, price-on-request listing, extended metadata, and photo deletion protection");

  const editable = await repository.getListingForEdit(individual, requestSale.id);
  assert.equal(editable?.vehicle.trim, "Base");
  assert.equal(await repository.getListingForEdit(dealer, requestSale.id), null);
  const individualSeller = (await repository.getDealerData(individual)).seller!;
  assert.equal(individualSeller.kind, "Private seller", "the account type decides the seller type");
  await repository.moderate(admin, "dealer", individualSeller.id, "approve", "");
  await repository.moderate(admin, "listing", requestSale.id, "approve", "");
  const approvedSale = (await repository.getVehicleForActor(requestSale.id, null))!;
  assert.equal(approvedSale.seller.verified, false, "publishing permission is not a verification badge");
  assert.equal(approvedSale.seller.phone, "", "contacts stay private until the seller opts in");
  const keptPhoto = salePhotos.rows[1].id;
  const update = { ...listingInput, trim: "Base", interiorColor: "Black", importStatus: "Duty paid", registrationStatus: "Clean", price: 4_200_000, priceOnRequest: false, contactPublic: true };
  const priced = await repository.updateListing(individual, requestSale.id, update, [], [keptPhoto]);
  assert.equal(priced?.review, false);
  assert.equal((await repository.getVehicleForActor(requestSale.id, null))?.price, 4_200_000);
  assert.equal(await repository.updateListing(dealer, requestSale.id, update, [], [keptPhoto]), null);
  await assert.rejects(() => repository.updateListing(individual, requestSale.id, update, [], []), RepositoryError);
  const thirdPhoto = { ...photo, clientId: "third-photo" };
  const changed = await repository.updateListing(individual, requestSale.id, { ...update, model: "Renamed" }, [thirdPhoto], ["third-photo", keptPhoto]);
  assert.deepEqual([changed?.review, changed?.moderationStatus, changed?.photoCount], [true, "Pending", 2]);
  assert.equal(await repository.getVehicleForActor(requestSale.id, null), null, "changed claims need a new review");
  console.log("✓ full listing edits: price goes live, changed claims return to review, photos reorder, other sellers are refused");

  const { upgradeAccount } = await import("@/lib/accounts");
  await assert.rejects(() => upgradeAccount(registered.id, { accountType: "admin" }), RepositoryError);
  await upgradeAccount(registered.id, { accountType: "individual_seller" });
  await upgradeAccount(registered.id, { accountType: "dealer" });
  assert.equal((await db.query<{ role: string }>(`SELECT role FROM ${db.table("users")} WHERE id=$1`, [registered.id])).rows[0].role, "dealer");
  await assert.rejects(() => upgradeAccount(admin.subject, { accountType: "individual_seller" }), RepositoryError);

  const google = await import("@/lib/oauth-server");
  const newProfile = google.normalizeGoogleUser({ id: "g-1", email: "New.Google@Example.com", verified_email: true, name: "New Google" });
  assert.deepEqual([newProfile.sub, newProfile.email, newProfile.email_verified], ["g-1", "new.google@example.com", true]);
  const created = await google.findOrCreateGoogleUser(newProfile, request);
  assert.equal(created.isNew, true);
  assert.equal((await google.findOrCreateGoogleUser({ ...newProfile, email: "changed@example.com" }, request)).user.id, created.user.id, "returning users are matched by Google id");
  const buyerProfile = google.normalizeGoogleUser({ sub: "g-2", email: "real.buyer@example.com", email_verified: true });
  await assert.rejects(() => google.findOrCreateGoogleUser(buyerProfile, request), /google_password_account/);
  await assert.rejects(() => google.findOrCreateGoogleUser({ ...newProfile, sub: "g-3", email: "x@example.com", email_verified: false }, request), /google_email_unverified/);
  assert.equal((await google.findOrCreateGoogleUser(buyerProfile, request, registered.id)).user.id, registered.id);
  await assert.rejects(() => google.findOrCreateGoogleUser(buyerProfile, request, individualReg.id), /google_email_mismatch/);
  console.log("✓ account upgrade and Google account creation, matching, and safe linking");

  const cover = await repository.saveSellerImage(realDealer, "cover", { mimeType: "image/png", data: photo.data });
  assert.equal(await repository.getSellerImage(cover.sellerId, "cover", null), null, "images of unapproved dealerships stay private");
  assert.ok(await repository.getSellerImage(cover.sellerId, "cover", realDealer));
  await assert.rejects(() => repository.saveSellerImage(individual, "cover", { mimeType: "image/png", data: photo.data }), RepositoryError);
  const viewsBefore = (await repository.getVehicleForActor(publicId, null))!.views;
  await repository.recordListingView(publicId);
  assert.equal((await repository.getVehicleForActor(publicId, null))!.views, viewsBefore + 1);
  assert.equal((await repository.getBuyerInquiries(customer))[0].listingId, publicId);
  console.log("✓ dealership images, view counting, and buyer inquiry history");

  console.log("Database integration checks passed. No external database was used.");
}

main().catch((error) => {
  console.error("Database integration failed:", error);
  process.exitCode = 1;
}).finally(async () => {
  const { closeDatabase } = await import("@/lib/db");
  await closeDatabase().catch(() => undefined);
});
