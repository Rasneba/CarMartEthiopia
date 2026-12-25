import assert from "node:assert/strict";

async function main() {
  process.env.ENABLE_DEMO_LISTINGS = "true"; // The fixtures drive this workflow.
  process.env.DATABASE_URL = "pglite://memory";
  process.env.DB_SCHEMA = "carmart_kyb_integration";
  process.env.AUTH_SECRET = "kyb-integration-secret-with-sufficient-length";
  process.env.ENABLE_DEMO_AUTH = "true";

  const db = await import("@/lib/db");
  const { applyMigrations } = await import("@/lib/migrations");
  const { seedDatabase } = await import("@/lib/seed");
  const kyb = await import("@/lib/dealerships");
  const repository = await import("@/lib/repository");
  const { DealershipError } = kyb;
  const { RepositoryError } = repository;
  const schema = db.databaseSchema();
  const migrated = await applyMigrations(schema);
  assert.equal(migrated.version, 5);
  await applyMigrations(schema);
  await seedDatabase();

  const hasError = (StatusClass: typeof DealershipError | typeof RepositoryError, status: number) => (error: unknown) => error instanceof StatusClass && error.status === status;

  assert.equal(kyb.normalizeTin("0123-4567 89"), "0123456789");
  assert.match(kyb.tinError("123"), /exactly 10 digits/);
  assert.equal(kyb.tinError("0123456789"), "");
  assert.equal(kyb.normalizeLicenseNumber(" aa/123-45 "), "AA/123-45");
  assert.match(kyb.licenseNumberError("A!"), /4-40/);
  assert.equal(kyb.normalizeDateInput("2026-02-29"), undefined);
  assert.equal(kyb.normalizeDateInput("2026-03-01"), "2026-03-01");
  assert.equal(kyb.businessNamesConsistent("Bole Motors PLC", "Bole Auto"), true);
  assert.equal(kyb.businessNamesConsistent("Bole Motors PLC", "Kazanchis Auto"), false);
  assert.equal(kyb.documentSignatureMatches(new TextEncoder().encode("%PDF-1.7 private fixture"), "application/pdf"), true);
  assert.equal(kyb.documentSignatureMatches(new Uint8Array([0xff, 0xd8, 0xff]), "image/jpeg"), true);
  assert.equal(kyb.documentSignatureMatches(new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), "image/png"), true);
  assert.equal(kyb.documentSignatureMatches(new TextEncoder().encode("%PDF-1.7"), "image/jpeg"), false);
  console.log("✓ KYB normalization, date, name consistency, and file signature checks");

  const insertUser = (id: string, email: string, name: string, role: string, phone: string, accountType: string) =>
    db.query(`INSERT INTO ${db.table("users")} (id,email,name,role,status,is_demo,phone,account_type) VALUES ($1,$2,$3,$4,'Active',false,$5,$6)`, [id, email, name, role, phone, accountType]);
  await insertUser("kyb-manager", "kyb.manager@example.com", "Kalkidan Manager", "dealer", "+251911223334", "dealer");
  await insertUser("kyb-sales", "kyb.sales@example.com", "Naol Sales", "customer", "+251911223335", "buyer");
  await insertUser("kyb-third", "kyb.third@example.com", "Third Dealer", "dealer", "+251911223336", "dealer");

  const owner = { subject: "demo-dealer", role: "dealer", demo: true } as const;
  const manager = { subject: "kyb-manager", role: "dealer", demo: true } as const;
  const sales = { subject: "kyb-sales", role: "customer", demo: true } as const;
  const otherDealer = { subject: "user-102", role: "dealer", demo: true } as const;
  const thirdDealer = { subject: "kyb-third", role: "dealer", demo: true } as const;
  const admin = { subject: "demo-admin", role: "admin", demo: true } as const;

  const futureDate = (days: number) => new Date(Date.now() + days * 86_400_000).toISOString().slice(0, 10);
  const mainTin = "0123456789";
  const mainLicense = "AA-SHEGER-001";
  const baseDraft = {
    legalName: "Bole Motors Share Company", tradeName: "Bole Motors", legalForm: "Share Company",
    tin: mainTin, licenseNumber: mainLicense, licenseIssueDate: "2025-01-01", licenseExpiryDate: futureDate(300),
    issuingAuthority: "Addis Ababa Trade Bureau", region: "Addis Ababa", city: "Addis Ababa", subCity: "Bole",
    address: "Africa Avenue, Bole, Addis Ababa", businessPhone: "0911220001", businessEmail: "dealer@example.com",
    representativeName: "Demo Dealer", representativePhone: "0911220002", representativeEmail: "dealer@example.com",
    representativePosition: "General Manager", authorizationConfirmed: true,
  };

  await assert.rejects(() => kyb.saveDealershipDraft(owner, { ...baseDraft, tin: "12345" }), hasError(DealershipError, 400));
  await assert.rejects(() => kyb.saveDealershipDraft(owner, { ...baseDraft, licenseNumber: "A!" }), hasError(DealershipError, 400));
  await assert.rejects(() => kyb.saveDealershipDraft(owner, { ...baseDraft, licenseExpiryDate: "2026-02-30" }), hasError(DealershipError, 400));
  const draft = await kyb.saveDealershipDraft(owner, baseDraft);
  assert.equal(draft.status, "Draft");
  assert.equal(draft.tin, mainTin);
  assert.equal(draft.representativeFaydaStatus, "Pending");
  assert.equal((await kyb.getDealershipMembership(owner))?.role, "Owner");
  await kyb.saveDealershipDraft(owner, { legalName: "Bole Motors Share Company" });
  assert.equal((await kyb.getDealershipWorkspace(owner))?.dealership.id, draft.id);
  console.log("✓ draft validation, persistence, defaults, and owner membership");

  await assert.rejects(() => kyb.saveDealershipDraft(otherDealer, { ...baseDraft, licenseNumber: "AA-OTHER-001" }), hasError(DealershipError, 409));
  await assert.rejects(() => kyb.saveDealershipDraft(otherDealer, { ...baseDraft, tin: "9876543210" }), hasError(DealershipError, 409));
  const managerStaff = await kyb.addDealershipStaff(owner, { fullName: "Kalkidan Manager", phone: "0911223334", email: "kyb.manager@example.com", role: "Manager" });
  const salesStaff = await kyb.addDealershipStaff(owner, { fullName: "Naol Sales", phone: "0911223335", email: "kyb.sales@example.com", role: "Sales Staff" });
  assert.equal(managerStaff.status, "Active");
  assert.equal(salesStaff.status, "Active");
  assert.equal(managerStaff.userId, manager.subject);
  assert.equal(salesStaff.userId, sales.subject);
  assert.equal((await kyb.getDealershipMembership(manager))?.role, "Manager");
  assert.equal((await kyb.getDealershipMembership(sales))?.role, "Sales Staff");
  await assert.rejects(() => kyb.addDealershipStaff(manager, { fullName: "Second Manager", phone: "0911229991", role: "Manager" }), hasError(DealershipError, 403));
  await assert.rejects(() => kyb.addDealershipStaff(sales, { fullName: "Blocked Invite", phone: "0911229992", role: "Sales Staff" }), hasError(DealershipError, 403));
  await assert.rejects(() => kyb.saveDealershipDraft(manager, { legalName: "Unauthorized Change" }), hasError(DealershipError, 403));
  await assert.rejects(() => repository.updateDealerProfile(manager, { name: "Bole Motors", area: "Bole, Addis Ababa", phone: "+251911220001", email: "dealer@example.com" }), (error: unknown) => error instanceof RepositoryError && error.status === 403);
  const ownerPermissions = (await kyb.getDealershipWorkspace(owner))?.permissions;
  assert.deepEqual(ownerPermissions, { canManageProfile: true, canManageStaff: true, canManageListings: true, canManageEnquiries: true, canManageBranches: true, canUploadDocuments: true, canViewDocuments: true });
  const managerPermissions = (await kyb.getDealershipWorkspace(manager))?.permissions;
  assert.equal(managerPermissions?.canManageStaff, true);
  assert.equal(managerPermissions?.canManageProfile, false);
  assert.equal(managerPermissions?.canUploadDocuments, true);
  const salesPermissions = (await kyb.getDealershipWorkspace(sales))?.permissions;
  assert.equal(salesPermissions?.canManageListings, true);
  assert.equal(salesPermissions?.canManageEnquiries, true);
  assert.equal(salesPermissions?.canManageStaff, false);
  assert.equal(salesPermissions?.canManageBranches, false);
  assert.equal(salesPermissions?.canUploadDocuments, false);
  assert.equal(salesPermissions?.canViewDocuments, false);
  console.log("✓ duplicate TIN/license blocking and Owner/Manager/Sales Staff permissions");

  const location = await kyb.saveDealershipLocation(owner, { name: "Bole Showroom", region: "Addis Ababa", city: "Addis Ababa", subCity: "Bole", address: "Africa Avenue, Bole", phone: "0911220003", email: "bole@example.com", isPrimary: true });
  assert.equal(location.isPrimary, true);
  assert.equal(location.badge, null);
  await assert.rejects(() => kyb.saveDealershipLocation(sales, { name: "Unauthorized Branch", address: "No access road" }), hasError(DealershipError, 403));
  await assert.rejects(() => kyb.reviewDealership(admin, draft.id, "verify_branch", { locationId: location.id }), hasError(DealershipError, 400));

  await assert.rejects(() => kyb.submitDealership(owner, false, true), hasError(DealershipError, 400));
  await assert.rejects(() => kyb.submitDealership(owner, true, true), /Upload the following documents/);
  const pdf = new TextEncoder().encode("%PDF-1.7 dealership verification integration fixture");
  await assert.rejects(() => kyb.saveDealershipDocument(owner, "trade_certificate", "certificate.txt", "text/plain", pdf), hasError(DealershipError, 415));
  await assert.rejects(() => kyb.saveDealershipDocument(owner, "trade_certificate", "certificate.pdf", "application/pdf", new TextEncoder().encode("not a pdf")), hasError(DealershipError, 415));
  const oversized = new Uint8Array(kyb.maximumDocumentBytes + 1);
  oversized.set([0x25, 0x50, 0x44, 0x46]);
  await assert.rejects(() => kyb.saveDealershipDocument(owner, "trade_certificate", "oversized.pdf", "application/pdf", oversized), hasError(DealershipError, 413));
  await assert.rejects(() => kyb.saveDealershipDocument(sales, "additional", "blocked.pdf", "application/pdf", pdf), hasError(DealershipError, 403));
  const certificate = await kyb.saveDealershipDocument(owner, "trade_certificate", "trade-certificate.pdf", "application/pdf", pdf);
  const licenseDoc = await kyb.saveDealershipDocument(manager, "trade_license", "trade-license.pdf", "application/pdf", pdf);
  const tinDoc = await kyb.saveDealershipDocument(manager, "tin_certificate", "tin-certificate.png", "image/png", new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3]));
  const extra = await kyb.saveDealershipDocument(owner, "additional", "extra-evidence.jpg", "image/jpeg", new Uint8Array([0xff, 0xd8, 0xff, 1, 2, 3]));
  assert.equal(kyb.missingRequiredDocuments([certificate, licenseDoc, tinDoc]).length, 0);
  const spacedDraft = { ...draft, representativeEmail: "someone.else@example.com" };
  const authorizationErrors = kyb.submissionErrors(spacedDraft, [certificate, licenseDoc, tinDoc], { nameConsistencyConfirmed: true, ownerEmail: "dealer@example.com" });
  assert.equal(authorizationErrors.some((error) => error.includes("representative authorization")), true);
  console.log("✓ draft submission gates, MIME/signature/size enforcement, and required representative authorization");

  assert.equal(await kyb.canViewDealershipDocument(owner, draft.id), true);
  assert.equal(await kyb.canViewDealershipDocument(manager, draft.id), true);
  assert.equal(await kyb.canViewDealershipDocument(sales, draft.id), false);
  assert.equal(await kyb.canViewDealershipDocument(otherDealer, draft.id), false);
  assert.equal(await kyb.canViewDealershipDocument(admin, draft.id), true);
  const download = await kyb.getDealershipDocumentForDownload(certificate.id);
  assert.equal(download?.mimeType, "application/pdf");
  assert.equal(download?.data.byteLength, pdf.byteLength);
  const signed = new URL(certificate.signedUrl, "http://localhost");
  assert.equal(kyb.verifyDocumentSignature(certificate.id, signed.searchParams.get("expires"), signed.searchParams.get("signature")), true);
  assert.equal(kyb.verifyDocumentSignature(certificate.id, signed.searchParams.get("expires"), "tampered"), false);
  assert.equal(kyb.verifyDocumentSignature(certificate.id, String(Math.floor(Date.now() / 1000) - 10), signed.searchParams.get("signature")), false);
  await assert.rejects(() => kyb.deleteDealershipDocument(sales, extra.id), hasError(DealershipError, 403));
  const reviewedExtra = await kyb.reviewDealership(admin, draft.id, "document_review", { documentId: extra.id, documentStatus: "Rejected", note: "Additional document is not legible." });
  assert.equal(reviewedExtra?.document?.status, "Rejected");
  assert.equal((await kyb.deleteDealershipDocument(owner, extra.id))?.ok, true);
  const workspaceBeforeSubmit = await kyb.getDealershipWorkspace(owner);
  assert.equal(workspaceBeforeSubmit?.documents.some((document) => document.id === extra.id), false);
  assert.equal(workspaceBeforeSubmit?.documents.every((document) => !("data" in document)), true);
  console.log("✓ private document access controls, signed URL validation, review note, and deletion");

  const submitted = await kyb.submitDealership(owner, true, true);
  assert.equal(submitted.status, "Submitted");
  assert.ok(submitted.consentAt);
  assert.ok(submitted.submittedAt);
  let sellerState = await db.query<{ status: string; verified: boolean; verification_status: string }>(`SELECT status,verified,verification_status FROM ${db.table("sellers")} WHERE id=$1`, [draft.sellerId]);
  assert.deepEqual(sellerState.rows[0], { status: "Pending", verified: false, verification_status: "Pending" });
  assert.equal((await kyb.getAdminDealerships(otherDealer).catch((error: unknown) => error)) instanceof DealershipError, true);
  assert.equal((await kyb.reviewDealership(admin, draft.id, "review"))?.statusTo, "Under Review");
  assert.equal((await kyb.reviewDealership(admin, draft.id, "request_info", { reason: "Please upload a clearer TIN certificate." }))?.statusTo, "More Information Required");
  assert.equal((await kyb.submitDealership(owner, true, true)).status, "Submitted");
  await assert.rejects(() => kyb.reviewDealership(admin, draft.id, "approve", { verificationLevel: "Verified Dealership", identityConfirmed: false }), /identity evidence was reviewed/);
  const approved = await kyb.reviewDealership(admin, draft.id, "approve", { verificationLevel: "Premium Verified Dealer", identityConfirmed: true, note: "Manual representative identity review completed.", reason: "Business registration and trade license evidence reviewed manually." });
  assert.equal(approved?.statusTo, "Approved");
  const approvedWorkspace = await kyb.getDealershipWorkspace(owner);
  assert.equal(approvedWorkspace?.dealership.status, "Approved");
  assert.equal(approvedWorkspace?.dealership.verificationLevel, "Premium Verified Dealer");
  assert.equal(approvedWorkspace?.dealership.representativeFaydaStatus, "Pending", "Manual review must not claim a Fayda check");
  assert.equal(approvedWorkspace?.dealership.identityReviewedBy, admin.subject);
  assert.equal(approvedWorkspace?.documents.every((document) => document.status === "Accepted"), true);
  assert.equal(approvedWorkspace?.badge, "Premium Verified Dealer");
  assert.equal(approvedWorkspace?.licenseHistory.length, 1);
  assert.ok(approvedWorkspace?.inventorySummary.total);
  sellerState = await db.query<{ status: string; verified: boolean; verification_status: string }>(`SELECT status,verified,verification_status FROM ${db.table("sellers")} WHERE id=$1`, [draft.sellerId]);
  assert.deepEqual(sellerState.rows[0], { status: "Approved", verified: true, verification_status: "Verified" });
  const approvedPublic = await repository.getVehicleForActor("mercedes-g63-2023", null);
  assert.equal(approvedPublic?.seller.badge, "Premium Verified Dealer");
  const adminQueue = await kyb.getAdminDealerships(admin);
  const adminRecord = adminQueue.find((entry) => entry.dealership.id === draft.id);
  assert.equal(adminRecord?.ownerEmail, "dealer@example.com");
  assert.equal(adminRecord?.documents.length, 3);
  assert.equal(adminRecord?.verifiedBranchCount, 0);
  const branchVerification = await kyb.reviewDealership(admin, draft.id, "verify_branch", { locationId: location.id });
  assert.equal(branchVerification?.branch?.verified, true);
  const verifiedWorkspace = await kyb.getDealershipWorkspace(owner);
  assert.equal(verifiedWorkspace?.locations.find((entry) => entry.id === location.id)?.badge, "Verified Dealer Branch");
  assert.equal((await kyb.getAdminDealerships(admin)).find((entry) => entry.dealership.id === draft.id)?.verifiedBranchCount, 1);
  console.log("✓ submitted/under-review/request-info/resubmit/approve workflow, docs acceptance, seller sync, license history, badges, and branch verification");

  assert.equal(await repository.respondToInquiry(sales, "inquiry-1001", "Should not be allowed yet"), null);
  assert.equal((await repository.getDealerData(sales)).inventory.length, 0);
  assert.equal((await repository.respondToInquiry(manager, "inquiry-1001", "Manager response on dealership inquiry"))?.status, "Replied");
  await assert.rejects(() => repository.updateDealerListing(manager, "mercedes-g63-2023", "edit", { price: 24500000, mileage: 12400, assignedStaffUserId: manager.subject, hasAssignment: true }), (error: unknown) => error instanceof RepositoryError && error.status === 400);
  const assignment = await repository.updateDealerListing(manager, "mercedes-g63-2023", "edit", { price: 24500000, mileage: 12400, assignedStaffUserId: sales.subject, hasAssignment: true });
  assert.equal(assignment?.assignedStaffUserId, sales.subject);
  assert.equal(assignment?.assignedStaffName, "Naol Sales");
  const assignedSecond = await repository.updateDealerListing(manager, "dealer-pending-1", "edit", { price: 24500000, mileage: 12400, assignedStaffUserId: sales.subject, hasAssignment: true });
  assert.equal(assignedSecond?.assignedStaffUserId, sales.subject);
  const salesData = await repository.getDealerData(sales);
  assert.deepEqual(salesData.inventory.map((item) => item.vehicle.id).sort(), ["dealer-pending-1", "mercedes-g63-2023"]);
  assert.equal(salesData.inventory.every((item) => item.assignedStaffUserId === sales.subject && item.assignedStaffName === "Naol Sales"), true);
  assert.equal(salesData.inquiries.some((inquiry) => inquiry.id === "inquiry-1001"), true);
  assert.equal((await repository.respondToInquiry(sales, "inquiry-1001", "Sales Staff saved response"))?.status, "Replied");
  assert.equal((await repository.getDealerData(sales)).inquiries.find((inquiry) => inquiry.id === "inquiry-1001")?.response, "Sales Staff saved response");
  await assert.rejects(() => repository.updateDealerListing(sales, "mercedes-g63-2023", "edit", { price: 24500000, mileage: 12400, assignedStaffUserId: null, hasAssignment: true }), (error: unknown) => error instanceof RepositoryError && error.status === 403);
  assert.equal((await repository.getVehicleForActor("mercedes-g63-2023", sales))?.id, "mercedes-g63-2023");
  assert.equal(await repository.getVehicleForActor("dealer-sold-1", sales), null);
  const availability = await repository.updateDealerListing(sales, "dealer-pending-1", "availability", { status: "Reserved" });
  assert.equal(availability?.status, "Reserved");
  await kyb.updateDealershipStaff(owner, salesStaff.id, "suspend");
  assert.equal(await kyb.getDealershipMembership(sales), null);
  await assert.rejects(() => repository.updateDealerListing(manager, "dealer-pending-1", "edit", { price: 24500000, mileage: 12400, assignedStaffUserId: sales.subject, hasAssignment: true }), hasError(RepositoryError, 400));
  assert.equal((await kyb.updateDealershipStaff(owner, salesStaff.id, "activate"))?.status, "Active");
  assert.equal((await kyb.getDealershipMembership(sales))?.role, "Sales Staff");
  console.log("✓ listing assignment, Sales Staff scoped inventory/inquiries/responses, Manager oversight, and suspended staff blocking");

  const suspended = await kyb.reviewDealership(admin, draft.id, "suspend", { reason: "Temporary compliance review required." });
  assert.equal(suspended?.statusTo, "Suspended");
  assert.equal(await repository.getVehicleForActor("mercedes-g63-2023", null), null);
  sellerState = await db.query<{ status: string; verified: boolean; verification_status: string }>(`SELECT status,verified,verification_status FROM ${db.table("sellers")} WHERE id=$1`, [draft.sellerId]);
  assert.deepEqual(sellerState.rows[0], { status: "Pending", verified: false, verification_status: "Suspended" });
  const reactivated = await kyb.reviewDealership(admin, draft.id, "reactivate");
  assert.equal(reactivated?.statusTo, "Approved");
  assert.equal((await repository.getVehicleForActor("mercedes-g63-2023", null))?.seller.badge, "Premium Verified Dealer");
  const expired = await kyb.reviewDealership(admin, draft.id, "expire", { reason: "Trade license renewal required." });
  assert.equal(expired?.statusTo, "Expired");
  assert.equal(await repository.getVehicleForActor("mercedes-g63-2023", null), null);
  const expiredWorkspace = await kyb.getDealershipWorkspace(owner);
  assert.equal(expiredWorkspace?.dealership.status, "Expired");
  assert.match(expiredWorkspace?.reminder || "", /expired/i);
  const renewalExpiry = futureDate(600);
  const renewalDraft = await kyb.saveDealershipDraft(owner, { licenseExpiryDate: renewalExpiry });
  assert.equal(renewalDraft.status, "Draft");
  assert.equal((await kyb.submitDealership(owner, true, true)).status, "Submitted");
  await kyb.reviewDealership(admin, draft.id, "approve", { verificationLevel: "Verified Dealership", identityConfirmed: true });
  const renewedWorkspace = await kyb.getDealershipWorkspace(owner);
  assert.equal(renewedWorkspace?.dealership.status, "Approved");
  assert.equal(renewedWorkspace?.dealership.licenseExpiryDate, renewalExpiry);
  assert.equal(renewedWorkspace?.licenseHistory.length, 2);
  assert.equal(renewedWorkspace?.badge, "Verified Dealership");
  await db.query(`UPDATE ${db.table("dealerships")} SET license_expiry_date = CURRENT_DATE - 1 WHERE id=$1`, [draft.id]);
  const autoExpiredQueue = await kyb.getAdminDealerships(admin);
  assert.equal(autoExpiredQueue.find((entry) => entry.dealership.id === draft.id)?.dealership.status, "Expired");
  sellerState = await db.query<{ status: string; verified: boolean; verification_status: string }>(`SELECT status,verified,verification_status FROM ${db.table("sellers")} WHERE id=$1`, [draft.sellerId]);
  assert.deepEqual(sellerState.rows[0], { status: "Pending", verified: false, verification_status: "Expired" });
  const finalWorkspace = await kyb.getDealershipWorkspace(owner);
  assert.ok((finalWorkspace?.verifications.length || 0) >= 8);
  assert.ok((finalWorkspace?.auditLogs.length || 0) >= 8);
  assert.equal(finalWorkspace?.verifications[0]?.action, "expired");
  console.log("✓ suspend/reactivate/expire, renewal history, automatic expiry sync, audit trail, and seller visibility");

  const otherDraft = await kyb.saveDealershipDraft(otherDealer, {
    ...baseDraft, legalName: "Sheger Auto PLC", tradeName: "Sheger Auto", tin: "9876543210", licenseNumber: "AA-SHEGER-002",
    businessEmail: "dealer.b@example.com", representativeName: "Dealer B", representativeEmail: "dealer.b@example.com",
  });
  for (const type of kyb.requiredDocumentTypes) await kyb.saveDealershipDocument(otherDealer, type, `${type}.pdf`, "application/pdf", pdf);
  await kyb.submitDealership(otherDealer, true, true);
  const rejected = await kyb.reviewDealership(admin, otherDraft.id, "reject", { reason: "Trade license details could not be confirmed during manual review." });
  assert.equal(rejected?.statusTo, "Rejected");
  const rejectedWorkspace = await kyb.getDealershipWorkspace(otherDealer);
  assert.equal(rejectedWorkspace?.dealership.status, "Rejected");
  assert.equal(rejectedWorkspace?.dealership.verificationLevel, "None");
  sellerState = await db.query<{ status: string; verified: boolean; verification_status: string }>(`SELECT status,verified,verification_status FROM ${db.table("sellers")} WHERE id=$1`, [otherDraft.sellerId]);
  assert.deepEqual(sellerState.rows[0], { status: "Rejected", verified: false, verification_status: "Rejected" });
  const reuse = await kyb.saveDealershipDraft(thirdDealer, {
    ...baseDraft, legalName: "Rejected TIN Reuse PLC", tradeName: "Reuse Auto", tin: "9876543210", licenseNumber: "AA-REUSE-003",
    businessEmail: "kyb.third@example.com", representativeName: "Third Dealer", representativeEmail: "kyb.third@example.com",
  });
  assert.equal(reuse.status, "Draft");
  console.log("✓ rejection workflow, seller rejection sync, and duplicate-index reuse after rejection");

  console.log("Dealership KYB integration checks passed. No external database was used.");
}

main().catch((error) => {
  console.error("Dealership KYB integration failed:", error);
  process.exit(1);
});




