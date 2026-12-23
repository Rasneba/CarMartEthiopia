import { test, expect } from "@playwright/test";

const baseURL = process.env.PLAYWRIGHT_BASE_URL || "http://127.0.0.1:3000";
const adminDecision = { entity: "listing", id: "mercedes-g63-2023", action: "approve" };
const dealerDecision = { action: "availability", vehicleId: "mercedes-g63-2023", status: "Active" };

test("page and API authorization matrix for anonymous, customer, dealer, and admin sessions", async ({ browser }) => {
  for (const role of [null, "customer", "dealer", "admin"] as const) {
    const context = await browser.newContext();
    if (role) {
      const auth = await context.request.post(`${baseURL}/api/auth/demo`, { data: { role } });
      expect(auth.ok()).toBeTruthy();
      expect(auth.headers()["cache-control"]).toContain("no-store");
    }
    const page = await context.newPage();
    for (const route of ["/dealer", "/admin"] as const) {
      const allowed = role === "admin" || role === "dealer" && route === "/dealer";
      await page.goto(baseURL + route, { waitUntil: "domcontentloaded" });
      const url = new URL(page.url());
      if (allowed) expect(url.pathname, `${role} should access ${route}`).toBe(route);
      else {
        expect(url.pathname, `${role} should be redirected from ${route}`).toBe("/login");
        expect(url.searchParams.get("next")).toBe(route);
        if (role) await expect(page.getByText(/does not authorize this workspace/)).toBeVisible();
      }
    }
    const admin = await context.request.post(`${baseURL}/api/admin/moderation`, { data: adminDecision });
    expect(admin.status(), `${role} admin API status`).toBe(role === "admin" ? 200 : 403);
    const dealer = await context.request.post(`${baseURL}/api/dealer/actions`, { data: dealerDecision });
    expect(dealer.status(), `${role} dealer API status`).toBe(role === "dealer" || role === "admin" ? 200 : 403);
    if (admin.ok()) {
      expect(admin.headers()["cache-control"]).toContain("no-store");
      expect((await admin.json()).persisted).toBe(true);
    }
    if (dealer.ok()) {
      expect(dealer.headers()["cache-control"]).toContain("no-store");
      expect((await dealer.json()).persisted).toBe(true);
    }
    await context.close();
    console.log(`✓ authorization matrix ${role || "anonymous"}`);
  }
});

test("moderation, dealer, inquiry, authentication, and upload validation failures", async ({ browser }) => {
  const context = await browser.newContext();
  expect((await context.request.get(`${baseURL}/api/favorites`)).status()).toBe(401);
  expect((await context.request.post(`${baseURL}/api/auth/demo`, { data: { role: "owner" } })).status()).toBe(400);
  expect((await context.request.post(`${baseURL}/api/inquiries`, { data: { vehicleId: "mercedes-g63-2023" } })).status()).toBe(400);
  expect((await context.request.post(`${baseURL}/api/inquiries`, { data: { vehicleId: "not-a-vehicle", name: "Demo Buyer", contact: "buyer@example.com", message: "Is this vehicle available?" } })).status()).toBe(404);

  await context.request.post(`${baseURL}/api/auth/demo`, { data: { role: "admin" } });
  for (const data of [
    { entity: "unknown", id: "record-1", action: "approve" },
    { entity: "listing", id: "x", action: "approve" },
    { entity: "listing", id: "record-1", action: "reject" },
    { entity: "user", id: "record-1", action: "suspend", reason: "no" },
    { entity: "listing", id: "record-1", action: "delete" },
  ]) expect((await context.request.post(`${baseURL}/api/admin/moderation`, { data })).status()).toBe(400);
  const rejected = await context.request.post(`${baseURL}/api/admin/moderation`, { data: { entity: "listing", id: "pending-listing-1", action: "reject", reason: "Documents are not clear enough." } });
  expect(rejected.status()).toBe(200);
  expect((await rejected.json()).persisted).toBe(true);

  await context.request.post(`${baseURL}/api/auth/demo`, { data: { role: "dealer" } });
  expect((await context.request.post(`${baseURL}/api/dealer/actions`, { data: { ...dealerDecision, status: "Deleted" } })).status()).toBe(400);
  expect((await context.request.post(`${baseURL}/api/dealer/actions`, { data: { ...dealerDecision, vehicleId: "not-a-vehicle" } })).status()).toBe(404);
  expect((await context.request.post(`${baseURL}/api/dealer/actions`, { data: { action: "edit", vehicleId: "mercedes-g63-2023", price: 10, mileage: -1 } })).status()).toBe(400);
  expect((await context.request.post(`${baseURL}/api/dealer/actions`, { data: { action: "respond", inquiryId: "inquiry-1001", message: "" } })).status()).toBe(400);
  const response = await context.request.post(`${baseURL}/api/dealer/actions`, { data: { action: "respond", inquiryId: "inquiry-1001", message: "Thank you for your saved inquiry." } });
  expect(response.status()).toBe(200);
  expect((await response.json()).delivered).toBe(false);
  expect((await response.json()).persisted).toBe(true);

  const required = {
    brand: "Mercedes-Benz", model: "G 63 AMG", year: "2023", mileage: "1000", type: "SUV", condition: "Used",
    transmission: "Automatic", fuel: "Petrol", drivetrain: "4WD", engine: "4.0L V8", color: "Black", seats: "5",
    description: "A complete demo description with more than twenty characters.", price: "24500000", location: "Bole, Addis Ababa",
    sellerName: "Demo Seller", phone: "+251911111111", email: "seller@example.com", sellerType: "Private seller", coverId: "cover-1",
  };
  expect((await context.request.post(`${baseURL}/api/listings`, { multipart: { ...required, contactAuthorized: "false" } })).status()).toBe(403);
  expect((await context.request.post(`${baseURL}/api/listings`, { multipart: { ...required, contactAuthorized: "true" } })).status()).toBe(400);
  expect((await context.request.post(`${baseURL}/api/listings`, { multipart: { ...required, contactAuthorized: "true", photos: { name: "notes.txt", mimeType: "text/plain", buffer: Buffer.from("not an image") } } })).status()).toBe(415);
  expect((await context.request.post(`${baseURL}/api/listings`, { multipart: { ...required, contactAuthorized: "true", photos: { name: "cover-1.png", mimeType: "image/png", buffer: Buffer.from("not an image") } } })).status()).toBe(415);
  const logout = await context.request.delete(`${baseURL}/api/auth/demo`);
  expect(logout.ok()).toBeTruthy();
  expect(logout.headers()["cache-control"]).toContain("no-store");
  expect((await context.request.post(`${baseURL}/api/dealer/actions`, { data: dealerDecision })).status()).toBe(403);
  await context.close();
});

test("real account registration, login, password reset, and session revocation", async ({ browser }) => {
  const context = await browser.newContext();
  const email = "auth.buyer@example.com";
  const password = "password123";
  let response = await context.request.post(`${baseURL}/api/auth/register`, {
    data: { fullName: "Auth Buyer", email, phone: "0911334455", password, confirmPassword: password, accountType: "buyer" },
  });
  expect(response.status()).toBe(201);
  expect((await response.json()).persisted).toBe(true);
  expect((await context.request.get(`${baseURL}/api/favorites`)).status()).toBe(200);
  expect((await context.request.post(`${baseURL}/api/auth/register`, {
    data: { fullName: "Duplicate Buyer", email, phone: "0911334466", password, confirmPassword: password, accountType: "buyer" },
  })).status()).toBe(409);
  expect((await context.request.post(`${baseURL}/api/auth/login`, { data: { identifier: email, password: "wrongpass1" } })).status()).toBe(401);
  const logout = await context.request.post(`${baseURL}/api/auth/logout`);
  expect(logout.ok()).toBeTruthy();
  expect((await context.request.get(`${baseURL}/api/favorites`)).status()).toBe(401);
  response = await context.request.post(`${baseURL}/api/auth/login`, { data: { identifier: "0911334455", password } });
  expect(response.ok()).toBeTruthy();
  expect((await response.json()).user.accountType).toBe("buyer");
  const forgot = await context.request.post(`${baseURL}/api/auth/forgot-password`, { data: { identifier: email } });
  expect(forgot.ok()).toBeTruthy();
  const resetToken = (await forgot.json()).developmentResetToken as string;
  expect(resetToken.length).toBeGreaterThan(20);
  expect((await context.request.post(`${baseURL}/api/auth/reset-password`, { data: { token: resetToken, password: "newpassword456", confirmPassword: "newpassword456" } })).ok()).toBeTruthy();
  expect((await context.request.get(`${baseURL}/api/favorites`)).status()).toBe(401);
  expect((await context.request.post(`${baseURL}/api/auth/login`, { data: { identifier: email, password } })).status()).toBe(401);
  response = await context.request.post(`${baseURL}/api/auth/login`, { data: { identifier: email, password: "newpassword456" } });
  expect(response.ok()).toBeTruthy();
  await context.close();
});

test("account favorites merge, persist, remove, and clear through the API", async ({ browser }) => {
  const context = await browser.newContext();
  await context.request.post(`${baseURL}/api/auth/demo`, { data: { role: "customer" } });
  const merged = await context.request.put(`${baseURL}/api/favorites`, { data: { ids: ["mercedes-g63-2023", "dealer-pending-1"] } });
  expect(merged.status()).toBe(200);
  expect(merged.headers()["cache-control"]).toContain("no-store");
  expect((await merged.json()).favorites).toEqual(["mercedes-g63-2023"]);
  const added = await context.request.post(`${baseURL}/api/favorites`, { data: { id: "toyota-land-cruiser-2022", favorite: true } });
  expect(added.status()).toBe(200);
  expect((await added.json()).persisted).toBe(true);
  expect((await added.json()).favorites).toHaveLength(2);
  expect((await (await context.request.get(`${baseURL}/api/favorites`)).json()).favorites).toHaveLength(2);
  const removed = await context.request.post(`${baseURL}/api/favorites`, { data: { id: "mercedes-g63-2023", favorite: false } });
  expect((await removed.json()).favorites).toEqual(["toyota-land-cruiser-2022"]);
  expect((await context.request.post(`${baseURL}/api/favorites`, { data: { id: "dealer-pending-1", favorite: true } })).status()).toBe(404);
  const cleared = await context.request.delete(`${baseURL}/api/favorites`);
  expect(cleared.status()).toBe(200);
  expect((await cleared.json()).favorites).toEqual([]);
  await context.close();
});

test("login destinations are restricted to normalized same-origin paths", async ({ browser }) => {
  for (const destination of ["https://invalid.example/", "//invalid.example/", "/\\invalid.example/"]) {
    const context = await browser.newContext();
    await context.request.post(`${baseURL}/api/auth/demo`, { data: { role: "customer" } });
    const page = await context.newPage();
    await page.goto(`${baseURL}/login?next=${encodeURIComponent(destination)}`, { waitUntil: "networkidle" });
    const url = new URL(page.url());
    expect(url.origin).toBe(new URL(baseURL).origin);
    expect(url.pathname).toBe("/account");
    await context.close();
  }
  const context = await browser.newContext();
  await context.request.post(`${baseURL}/api/auth/demo`, { data: { role: "admin" } });
  const page = await context.newPage();
  await page.goto(`${baseURL}/login?next=${encodeURIComponent("/dealer?view=inventory#top")}`, { waitUntil: "networkidle" });
  const url = new URL(page.url());
  expect(url.pathname).toBe("/dealer");
  expect(url.searchParams.get("view")).toBe("inventory");
  expect(url.hash).toBe("#top");
  await context.close();
});
