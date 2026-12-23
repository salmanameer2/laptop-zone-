const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const jwt = require("jsonwebtoken");

const {
  ADMIN_ID,
  ADMIN_TOKEN,
  CATEGORY_ID,
  INQUIRY_ID,
  JWT_SECRET,
  PRODUCT_ID,
  closeListening,
  mockQuery,
  request,
  setTestEnv,
  startListening,
  withAdminAuth,
  withPatches,
} = require("./helpers/phase4TestUtils");

setTestEnv();

const { app } = require("../server");
const Admin = require("../models/Admin");
const Product = require("../models/Product");

let httpServer;
let baseUrl;

before(async () => {
  ({ server: httpServer, baseUrl } = await startListening(app));
});

after(async () => {
  await closeListening(httpServer);
});

const EXPIRED_TOKEN = jwt.sign({ role: "admin" }, JWT_SECRET, {
  algorithm: "HS256",
  issuer: "laptop-zone-api",
  audience: "laptop-zone-admin",
  subject: String(ADMIN_ID),
  expiresIn: -10,
});

const WRONG_SECRET_TOKEN = jwt.sign({ role: "admin" }, "wrong-secret-that-is-long-enough-0123456789", {
  algorithm: "HS256",
  issuer: "laptop-zone-api",
  audience: "laptop-zone-admin",
  subject: String(ADMIN_ID),
  expiresIn: "10m",
});

const PROTECTED_ROUTES = [
  ["POST", "/api/products"],
  ["PUT", `/api/products/${PRODUCT_ID}`],
  ["DELETE", `/api/products/${PRODUCT_ID}`],
  ["GET", "/api/products/admin"],
  ["GET", `/api/products/admin/${PRODUCT_ID}`],
  ["POST", "/api/categories"],
  ["PUT", `/api/categories/${CATEGORY_ID}`],
  ["DELETE", `/api/categories/${CATEGORY_ID}`],
  ["GET", "/api/categories/admin"],
  ["GET", `/api/categories/admin/${CATEGORY_ID}`],
  ["GET", "/api/inventory"],
  ["GET", `/api/inventory/${PRODUCT_ID}`],
  ["PATCH", `/api/inventory/${PRODUCT_ID}/adjust`],
  ["PATCH", `/api/inventory/${PRODUCT_ID}`],
  ["GET", "/api/inquiries"],
  ["GET", `/api/inquiries/${INQUIRY_ID}`],
  ["PATCH", `/api/inquiries/${INQUIRY_ID}/status`],
  ["PATCH", `/api/inquiries/${INQUIRY_ID}/read`],
  ["DELETE", `/api/inquiries/${INQUIRY_ID}`],
];

test("Every admin route rejects missing and invalid JWTs", async () => {
  for (const [method, pathname] of PROTECTED_ROUTES) {
    const body = method === "GET" || method === "DELETE" ? undefined : {};
    const label = `${method} ${pathname}`;

    const missing = await request(baseUrl, pathname, { method, body });
    assert.equal(missing.status, 401, label);
    assert.equal(missing.json.success, false);
    assert.equal(missing.json.message, "Authentication required.", label);
    assert.equal(missing.response.headers.get("www-authenticate"), "Bearer");

    const invalid = await request(baseUrl, pathname, {
      method,
      body,
      token: "not.a.valid.token",
    });
    assert.equal(invalid.status, 401, label);
    assert.equal(invalid.json.message, "Invalid authentication token.", label);

    const wrongSecret = await request(baseUrl, pathname, {
      method,
      body,
      token: WRONG_SECRET_TOKEN,
    });
    assert.equal(wrongSecret.status, 401, label);
    assert.equal(wrongSecret.json.message, "Invalid authentication token.", label);

    const expired = await request(baseUrl, pathname, {
      method,
      body,
      token: EXPIRED_TOKEN,
    });
    assert.equal(expired.status, 401, label);
    assert.equal(
      expired.json.message,
      "Session has expired. Please log in again.",
      label,
    );
  }
});

test("Admin routes reject JWTs whose admin no longer exists or is inactive", async () => {
  await withAdminAuth(Admin, [], async () => {
    // Sanity check: with an active admin loaded from the database lookup the
    // same token reaches controller validation rather than auth rejection.
    const accepted = await request(baseUrl, "/api/inventory/not-an-id", {
      token: ADMIN_TOKEN,
    });
    assert.equal(accepted.status, 400);
    assert.equal(accepted.json.message, "Invalid identifier.");
  });

  // Without a matching active admin the auth middleware rejects the token.
  await withPatches(
    [[Admin, "findOne", () => mockQuery(null)]],
    async () => {
      const rejected = await request(baseUrl, "/api/inventory", {
        token: ADMIN_TOKEN,
      });
      assert.equal(rejected.status, 401);
      assert.equal(
        rejected.json.message,
        "Authentication failed. Please log in again.",
      );
    },
  );
});

test("Invalid MongoDB ObjectIds are rejected before services run", async () => {
  const cases = [
    ["PUT", "/api/products/not-an-object-id", { name: "Valid Name" }],
    ["DELETE", "/api/products/not-an-object-id", undefined],
    ["GET", "/api/products/admin/not-an-object-id", undefined],
    ["PUT", "/api/categories/not-an-object-id", { name: "Valid Name" }],
    ["DELETE", "/api/categories/not-an-object-id", undefined],
    ["GET", "/api/categories/admin/not-an-object-id", undefined],
    ["GET", "/api/inventory/not-an-object-id", undefined],
    [
      "PATCH",
      "/api/inventory/not-an-object-id/adjust",
      { action: "increase", amount: 1 },
    ],
    ["PATCH", "/api/inventory/not-an-object-id", { quantity: 1 }],
    ["GET", "/api/inquiries/not-an-object-id", undefined],
    [
      "PATCH",
      "/api/inquiries/not-an-object-id/status",
      { status: "Resolved" },
    ],
    ["PATCH", "/api/inquiries/not-an-object-id/read", { isRead: true }],
    ["DELETE", "/api/inquiries/not-an-object-id", undefined],
    ["GET", `/api/inventory/${"a".repeat(23)}`, undefined],
    ["GET", `/api/inquiries/${"z".repeat(24)}`, undefined],
  ];

  await withAdminAuth(Admin, [], async () => {
    for (const [method, pathname, body] of cases) {
      const result = await request(baseUrl, pathname, {
        method,
        body,
        token: ADMIN_TOKEN,
      });
      assert.equal(result.status, 400, `${method} ${pathname}`);
      assert.equal(result.json.success, false);
      assert.equal(result.json.message, "Invalid identifier.", `${method} ${pathname}`);
    }
  });
});

test("Malformed JSON and oversized request bodies return safe errors", async () => {
  const malformed = await request(baseUrl, "/api/inquiries", {
    method: "POST",
    rawBody: "{",
  });
  assert.equal(malformed.status, 400);
  assert.equal(malformed.json.success, false);
  assert.equal(malformed.json.message, "Malformed JSON request body.");

  const oversized = await request(baseUrl, "/api/inquiries", {
    method: "POST",
    rawBody: JSON.stringify({ message: "x".repeat(150000) }),
  });
  assert.equal(oversized.status, 413);
  assert.equal(oversized.json.success, false);
  assert.ok(!oversized.text.toLowerCase().includes("stack"));
});

test("Public product and category routes remain readable without authentication", async () => {
  const productResponse = await fetch(`${baseUrl}/api/products?condition=Broken`);
  assert.equal(productResponse.status, 400);

  // Route registration check: public paths exist without returning 404/401.
  await withPatches([[Product, "find", () => mockQuery([])]], async () => {
    const featured = await request(baseUrl, "/api/products/featured");
    assert.equal(featured.status, 200);
    assert.equal(featured.json.message, "Featured products retrieved successfully");
  });
  const categories = await request(baseUrl, "/api/categories?type=Tablet");
  assert.equal(categories.status, 400);
  assert.equal(categories.json.message, "Validation failed.");

  // Unknown nested paths still return the central JSON 404.
  const unknown = await request(baseUrl, "/api/products/a/b/c");
  assert.equal(unknown.status, 404);
  assert.match(unknown.json.message, /Route not found/);
});
