/**
 * Real MongoDB integration tests for Phase 4.
 *
 * These tests run only when invoked explicitly (`npm run test:integration`)
 * and MONGODB_URI is available (from the environment or Server/.env).
 *
 * Safety: the configured database name is always replaced with
 * "laptopzone_phase4_test" (which must end in "_test"). The test database is
 * dropped before and after the run; the application database is never touched.
 * The connection string and credentials are never printed.
 */
const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");
const dotenv = require("dotenv");

dotenv.config({ path: path.resolve(__dirname, "..", ".env"), quiet: true });

const TEST_DATABASE_NAME = "laptopzone_phase4_test";
const rawUri =
  typeof process.env.MONGODB_URI === "string"
    ? process.env.MONGODB_URI.trim()
    : "";

function buildTestUri(uri) {
  if (!uri || !/^mongodb(\+srv)?:\/\//i.test(uri)) return null;
  try {
    const parsed = new URL(uri);
    parsed.pathname = `/${TEST_DATABASE_NAME}`;
    return parsed.toString();
  } catch {
    return null;
  }
}

const testUri = buildTestUri(rawUri);

// Configure deterministic test environment before loading the app.
process.env.NODE_ENV = "test";
process.env.JWT_SECRET = "phase4-integration-test-secret-0123456789abcdef";
process.env.JWT_EXPIRES_IN = "1h";
process.env.CLIENT_URL = "http://localhost:5173";
process.env.ADMIN_EMAIL = "integration-admin@example.com";
process.env.ADMIN_PASSWORD = "IntegrationPass123";
process.env.MONGODB_URI = testUri || "mongodb://127.0.0.1:1/unused";

const mongoose = require("mongoose");
const { app } = require("../server");
const { connectDB, disconnectDB, formatDbError } = require("../config/db");
const Admin = require("../models/Admin");
const Product = require("../models/Product");
const Category = require("../models/Category");
const Inventory = require("../models/Inventory");
const Inquiry = require("../models/Inquiry");
const { hashPassword } = require("../utils/passwords");
const {
  mockQuery,
  request,
  startListening,
  closeListening,
} = require("./helpers/phase4TestUtils");

if (!testUri) {
  test("MongoDB integration tests skipped: MONGODB_URI is not configured", () => {
    console.log(
      "[integration] MONGODB_URI not configured; skipping real database tests.",
    );
  });
} else {
  let httpServer;
  let baseUrl;
  let adminToken;

  const state = {
    gamingCategoryId: null,
    accessoriesCategoryId: null,
    rogId: null,
    rogSlug: null,
    dellId: null,
    draftId: null,
    logitechId: null,
    productInquiryId: null,
    wholesaleInquiryId: null,
  };

  const adminEmail = process.env.ADMIN_EMAIL;
  const adminPassword = process.env.ADMIN_PASSWORD;

  before(async () => {
    await connectDB(testUri, {
      serverSelectionTimeoutMS: 15000,
      connectTimeoutMS: 15000,
    });

    const dbName = mongoose.connection.name;
    if (dbName !== TEST_DATABASE_NAME || !dbName.endsWith("_test")) {
      throw new Error(
        `Refusing to run integration tests against unexpected database "${dbName}".`,
      );
    }

    await mongoose.connection.dropDatabase();
    await Promise.all([
      Admin.init(),
      Category.init(),
      Product.init(),
      Inventory.init(),
      Inquiry.init(),
    ]);

    const passwordHash = await hashPassword(adminPassword);
    await Admin.create({
      name: "Integration Admin",
      email: adminEmail,
      passwordHash,
      role: "admin",
      isActive: true,
    });

    ({ server: httpServer, baseUrl } = await startListening(app));
  });

  after(async () => {
    try {
      if (httpServer) await closeListening(httpServer);
      if (
        mongoose.connection.readyState === 1 &&
        mongoose.connection.name === TEST_DATABASE_NAME
      ) {
        await mongoose.connection.dropDatabase();
      }
    } catch (error) {
      console.error(
        "[integration] Cleanup error:",
        formatDbError(error),
      );
    } finally {
      await disconnectDB().catch(() => {});
    }
  });

  function productBody(overrides = {}) {
    return {
      name: "ASUS ROG Strix G16",
      slug: "asus-rog-strix-g16",
      sku: "INT-ROG-16",
      brand: "ASUS",
      category: state.gamingCategoryId,
      type: "Laptop",
      condition: "New",
      shortDescription: "Gaming laptop with RTX graphics",
      description: "Detailed description for the ASUS ROG Strix G16.",
      specifications: {
        processor: "Intel Core i7-13650HX",
        ram: "16GB DDR5",
        storage: "1TB NVMe SSD",
        graphics: "RTX 4060 8GB",
        display: "16-inch QHD+ 240Hz",
        additional: [{ label: "Warranty", value: "1 Year" }],
      },
      retailPrice: 250000,
      wholesalePrice: 230000,
      images: [
        {
          url: "/images/products/rog-strix-g16.jpg",
          publicId: "lz/products/rog-strix-g16",
          alt: "ASUS ROG Strix G16",
          isPrimary: true,
        },
      ],
      featured: true,
      status: "Active",
      ...overrides,
    };
  }

  test("integration: Phase 3 login and admin profile work against real MongoDB", async () => {
    const login = await request(baseUrl, "/api/auth/login", {
      method: "POST",
      body: { email: adminEmail, password: adminPassword },
    });
    assert.equal(login.status, 200);
    assert.equal(login.json.success, true);
    assert.equal(login.json.admin.email, adminEmail);
    assert.equal("passwordHash" in login.json.admin, false);
    adminToken = login.json.token;

    const me = await request(baseUrl, "/api/auth/me", { token: adminToken });
    assert.equal(me.status, 200);
    assert.equal(me.json.admin.email, adminEmail);

    const wrongPassword = await request(baseUrl, "/api/auth/login", {
      method: "POST",
      body: { email: adminEmail, password: "WrongPass123" },
    });
    assert.equal(wrongPassword.status, 401);
  });

  test("integration: category CRUD, duplicate slug rejection, and product counts", async () => {
    const gaming = await request(baseUrl, "/api/categories", {
      method: "POST",
      token: adminToken,
      body: {
        name: "Gaming Laptops",
        type: "Laptop",
        description: "High performance gaming laptops",
        image: { url: "/images/categories/gaming.jpg", alt: "Gaming" },
      },
    });
    assert.equal(gaming.status, 201);
    assert.equal(gaming.json.data.slug, "gaming-laptops");
    assert.equal(gaming.json.data.productCount, 0);
    state.gamingCategoryId = gaming.json.data.id;

    const accessories = await request(baseUrl, "/api/categories", {
      method: "POST",
      token: adminToken,
      body: { name: "Accessories", type: "Accessory" },
    });
    assert.equal(accessories.status, 201);
    assert.equal(accessories.json.data.slug, "accessories");
    state.accessoriesCategoryId = accessories.json.data.id;

    const inactive = await request(baseUrl, "/api/categories", {
      method: "POST",
      token: adminToken,
      body: {
        name: "Retired Laptops",
        type: "Laptop",
        status: "Inactive",
      },
    });
    assert.equal(inactive.status, 201);
    assert.equal(inactive.json.data.status, "Inactive");

    const duplicate = await request(baseUrl, "/api/categories", {
      method: "POST",
      token: adminToken,
      body: { name: "Gaming Laptops", type: "Laptop" },
    });
    assert.equal(duplicate.status, 409);
    assert.equal(
      duplicate.json.message,
      "A category with this slug already exists.",
    );

    const publicList = await request(baseUrl, "/api/categories");
    assert.equal(publicList.status, 200);
    const slugs = publicList.json.data.map((category) => category.slug).sort();
    assert.deepEqual(slugs, ["accessories", "gaming-laptops"]);
    for (const category of publicList.json.data) {
      assert.equal("publicId" in category.image, false);
      assert.equal(category.productCount, 0);
    }

    const publicSingle = await request(
      baseUrl,
      "/api/categories/gaming-laptops",
    );
    assert.equal(publicSingle.status, 200);
    assert.equal(publicSingle.json.data.productCount, 0);

    const inactivePublic = await request(
      baseUrl,
      "/api/categories/retired-laptops",
    );
    assert.equal(inactivePublic.status, 404);

    const adminList = await request(
      baseUrl,
      "/api/categories/admin?status=Inactive",
      { token: adminToken },
    );
    assert.equal(adminList.status, 200);
    assert.equal(adminList.json.data.length, 1);
    assert.equal(adminList.json.data[0].slug, "retired-laptops");
  });

  test("integration: product creation, inventory initialization, validation, and privacy", async () => {
    const created = await request(baseUrl, "/api/products", {
      method: "POST",
      token: adminToken,
      body: productBody({
        inventory: { quantity: 10, lowStockThreshold: 3 },
      }),
    });
    assert.equal(created.status, 201, JSON.stringify(created.json));
    assert.equal(created.json.data.slug, "asus-rog-strix-g16");
    assert.equal(created.json.data.wholesalePrice, 230000);
    state.rogId = created.json.data.id;
    state.rogSlug = created.json.data.slug;

    const inventory = await Inventory.findOne({
      product: state.rogId,
    }).lean();
    assert.ok(inventory, "inventory record should be created with the product");
    assert.equal(inventory.quantity, 10);
    assert.equal(inventory.lowStockThreshold, 3);

    const duplicateSku = await request(baseUrl, "/api/products", {
      method: "POST",
      token: adminToken,
      body: productBody({
        name: "Another Laptop",
        slug: "another-laptop",
        sku: "INT-ROG-16",
      }),
    });
    assert.equal(duplicateSku.status, 409);
    assert.equal(
      duplicateSku.json.message,
      "A product with this SKU already exists.",
    );

    const invalidCategory = await request(baseUrl, "/api/products", {
      method: "POST",
      token: adminToken,
      body: productBody({
        sku: "INT-BAD-CAT",
        slug: "bad-category-product",
        category: new mongoose.Types.ObjectId().toString(),
      }),
    });
    assert.equal(invalidCategory.status, 400);
    assert.equal(
      invalidCategory.json.message,
      "Selected category does not exist.",
    );

    const draft = await request(baseUrl, "/api/products", {
      method: "POST",
      token: adminToken,
      body: productBody({
        name: "HP Pavilion 15 Draft",
        slug: "hp-pavilion-15-draft",
        sku: "INT-HP-15",
        brand: "HP",
        retailPrice: 150000,
        wholesalePrice: 140000,
        images: [],
        featured: false,
        status: "Draft",
      }),
    });
    assert.equal(draft.status, 201);
    assert.equal(draft.json.data.status, "Draft");
    state.draftId = draft.json.data.id;

    const dell = await request(baseUrl, "/api/products", {
      method: "POST",
      token: adminToken,
      body: productBody({
        name: "Dell Latitude 5540",
        slug: "dell-latitude-5540",
        sku: "INT-DELL-5540",
        brand: "Dell",
        condition: "Used",
        retailPrice: 120000,
        wholesalePrice: 110000,
        featured: false,
        inventory: { quantity: 0, lowStockThreshold: 3 },
      }),
    });
    assert.equal(dell.status, 201);
    state.dellId = dell.json.data.id;

    const logitech = await request(baseUrl, "/api/products", {
      method: "POST",
      token: adminToken,
      body: productBody({
        name: "Logitech MX Keys",
        slug: "logitech-mx-keys",
        sku: "INT-LOGI-MXKEYS",
        brand: "Logitech",
        category: state.accessoriesCategoryId,
        type: "Accessory",
        condition: "New",
        retailPrice: 25000,
        wholesalePrice: 22000,
        shortDescription: "Wireless keyboard",
        description: "Wireless productivity keyboard.",
        specifications: { additional: [] },
        images: [
          {
            url: "/images/products/mx-keys.jpg",
            alt: "Logitech MX Keys",
            isPrimary: true,
          },
        ],
        featured: false,
        inventory: { quantity: 5, lowStockThreshold: 2 },
      }),
    });
    assert.equal(logitech.status, 201);
    state.logitechId = logitech.json.data.id;

    // At least one image is required for Active products.
    const activeWithoutImage = await request(baseUrl, "/api/products", {
      method: "POST",
      token: adminToken,
      body: productBody({
        sku: "INT-NO-IMAGE",
        slug: "no-image-product",
        images: [],
      }),
    });
    assert.equal(activeWithoutImage.status, 400);
    assert.ok(
      activeWithoutImage.json.errors.includes(
        "At least one image is required for active products.",
      ),
    );

    // Wholesale price above retail price is rejected.
    const badWholesale = await request(baseUrl, "/api/products", {
      method: "POST",
      token: adminToken,
      body: productBody({
        sku: "INT-BAD-PRICE",
        slug: "bad-price-product",
        retailPrice: 100000,
        wholesalePrice: 120000,
      }),
    });
    assert.equal(badWholesale.status, 400);
    assert.ok(
      badWholesale.json.errors.includes(
        "Wholesale price must not exceed retail price.",
      ),
    );

    // Public detail: active product visible, draft hidden, no wholesale price.
    const publicDetail = await request(
      baseUrl,
      `/api/products/${state.rogSlug}`,
    );
    assert.equal(publicDetail.status, 200);
    assert.equal(publicDetail.json.data.retailPrice, 250000);
    assert.equal("wholesalePrice" in publicDetail.json.data, false);
    assert.ok(!publicDetail.text.includes("wholesalePrice"));
    assert.ok(!publicDetail.text.includes("230000"));
    assert.equal(publicDetail.json.data.category.slug, "gaming-laptops");

    const draftDetail = await request(
      baseUrl,
      "/api/products/hp-pavilion-15-draft",
    );
    assert.equal(draftDetail.status, 404);

    // Public list excludes drafts and wholesale prices.
    const list = await request(baseUrl, "/api/products");
    assert.equal(list.status, 200);
    assert.equal(list.json.pagination.total, 3);
    assert.equal(list.json.pagination.page, 1);
    assert.equal(list.json.pagination.limit, 12);
    assert.equal(list.json.pagination.totalPages, 1);
    assert.ok(!list.text.includes("wholesalePrice"));
    assert.ok(!list.text.includes("230000"));
    assert.ok(!list.text.includes("HP Pavilion 15 Draft"));

    // Featured products.
    const featured = await request(baseUrl, "/api/products/featured?limit=5");
    assert.equal(featured.status, 200);
    assert.equal(featured.json.data.length, 1);
    assert.equal(featured.json.data[0].slug, "asus-rog-strix-g16");
    assert.ok(!featured.text.includes("wholesalePrice"));

    // Filtering and sorting.
    const expectations = [
      ["type=Laptop", 2],
      ["type=Accessory", 1],
      ["category=accessories", 1],
      ["brand=asus", 1],
      ["condition=Used", 1],
      ["condition=New", 2],
      ["featured=true", 1],
      ["minPrice=200000&maxPrice=260000", 1],
      ["search=latitude", 1],
      ["search=ROG%20Strix", 1],
      ["inStock=true", 2],
      ["inStock=false", 1],
      ["status=Draft", 3],
    ];

    for (const [query, expectedTotal] of expectations) {
      const result = await request(baseUrl, `/api/products?${query}`);
      assert.equal(result.status, 200, query);
      assert.equal(result.json.pagination.total, expectedTotal, query);
      assert.ok(!result.text.includes("wholesalePrice"), query);
    }

    const searchByCategorySlug = await request(
      baseUrl,
      "/api/products?category=accessories",
    );
    assert.equal(searchByCategorySlug.json.data[0].slug, "logitech-mx-keys");

    const sortedAsc = await request(
      baseUrl,
      "/api/products?sort=price_asc",
    );
    assert.deepEqual(
      sortedAsc.json.data.map((product) => product.slug),
      ["logitech-mx-keys", "dell-latitude-5540", "asus-rog-strix-g16"],
    );

    const sortedDesc = await request(
      baseUrl,
      "/api/products?sort=price_desc&limit=2&page=1",
    );
    assert.deepEqual(
      sortedDesc.json.data.map((product) => product.slug),
      ["asus-rog-strix-g16", "dell-latitude-5540"],
    );
    assert.equal(sortedDesc.json.pagination.totalPages, 2);

    const page2 = await request(baseUrl, "/api/products?limit=2&page=2");
    assert.equal(page2.json.data.length, 1);
    assert.equal(page2.json.pagination.page, 2);

    const regexLiteral = await request(baseUrl, "/api/products?search=.*");
    assert.equal(regexLiteral.status, 200);
    assert.equal(regexLiteral.json.pagination.total, 0);

    // Category product counts reflect all products for admin and active only publicly.
    const categories = await request(baseUrl, "/api/categories");
    const gamingCategory = categories.json.data.find(
      (category) => category.slug === "gaming-laptops",
    );
    assert.equal(gamingCategory.productCount, 2);
    const accessoriesCategory = categories.json.data.find(
      (category) => category.slug === "accessories",
    );
    assert.equal(accessoriesCategory.productCount, 1);

    const adminProducts = await request(
      baseUrl,
      "/api/products/admin?status=Draft",
      { token: adminToken },
    );
    assert.equal(adminProducts.status, 200);
    assert.equal(adminProducts.json.pagination.total, 1);
    assert.equal(adminProducts.json.data[0].wholesalePrice, 140000);

    const adminDetail = await request(
      baseUrl,
      `/api/products/admin/${state.rogId}`,
      { token: adminToken },
    );
    assert.equal(adminDetail.status, 200);
    assert.equal(adminDetail.json.data.wholesalePrice, 230000);

    // Invalid filters are rejected.
    for (const query of [
      "condition=Broken",
      "sort=random",
      "minPrice=abc",
      "minPrice=500&maxPrice=100",
      "page=0",
      "limit=1000",
    ]) {
      const invalid = await request(baseUrl, `/api/products?${query}`);
      assert.equal(invalid.status, 400, query);
      assert.equal(invalid.json.message, "Validation failed.");
    }
  });

  test("integration: product updates regenerate slugs and keep inventory consistent", async () => {
    const updated = await request(baseUrl, `/api/products/${state.rogId}`, {
      method: "PUT",
      token: adminToken,
      body: {
        name: "ASUS ROG Strix G18",
        retailPrice: 260000,
        wholesalePrice: 240000,
      },
    });
    assert.equal(updated.status, 200);
    assert.equal(updated.json.data.slug, "asus-rog-strix-g18");
    assert.equal(updated.json.data.retailPrice, 260000);
    assert.equal(updated.json.data.wholesalePrice, 240000);
    assert.equal(updated.json.data.inventory, undefined);

    state.rogSlug = "asus-rog-strix-g18";

    const oldSlug = await request(baseUrl, "/api/products/asus-rog-strix-g16");
    assert.equal(oldSlug.status, 404);
    const newSlug = await request(baseUrl, "/api/products/asus-rog-strix-g18");
    assert.equal(newSlug.status, 200);
    assert.equal(newSlug.json.data.name, "ASUS ROG Strix G18");

    // Inventory quantity is untouched by product updates.
    const inventory = await Inventory.findOne({ product: state.rogId }).lean();
    assert.equal(inventory.quantity, 10);

    const invalidPrice = await request(
      baseUrl,
      `/api/products/${state.rogId}`,
      {
        method: "PUT",
        token: adminToken,
        body: { wholesalePrice: 300000 },
      },
    );
    assert.equal(invalidPrice.status, 400);
    assert.ok(
      invalidPrice.json.errors.includes(
        "Wholesale price must not exceed retail price.",
      ),
    );

    // Duplicate SKU on update is rejected.
    const duplicateSku = await request(
      baseUrl,
      `/api/products/${state.rogId}`,
      {
        method: "PUT",
        token: adminToken,
        body: { sku: "INT-DELL-5540" },
      },
    );
    assert.equal(duplicateSku.status, 409);

    // Updating a product can fail category validation atomically.
    const invalidCategory = await request(
      baseUrl,
      `/api/products/${state.rogId}`,
      {
        method: "PUT",
        token: adminToken,
        body: { category: new mongoose.Types.ObjectId().toString() },
      },
    );
    assert.equal(invalidCategory.status, 400);

    const stillThere = await Product.findById(state.rogId).lean();
    assert.equal(stillThere.slug, "asus-rog-strix-g18");

    const badId = await request(baseUrl, "/api/products/not-an-id", {
      method: "PUT",
      token: adminToken,
      body: { name: "Invalid Id Product" },
    });
    assert.equal(badId.status, 400);
    assert.equal(badId.json.message, "Invalid identifier.");
  });

  test("integration: inventory adjustments, low-stock detection, and validation", async () => {
    const noAuth = await request(baseUrl, "/api/inventory");
    assert.equal(noAuth.status, 401);

    const initial = await request(baseUrl, `/api/inventory/${state.rogId}`, {
      token: adminToken,
    });
    assert.equal(initial.status, 200);
    assert.equal(initial.json.data.quantity, 10);
    assert.equal(initial.json.data.stockStatus, "in_stock");
    assert.equal(initial.json.data.product.sku, "INT-ROG-16");

    const increase = await request(
      baseUrl,
      `/api/inventory/${state.rogId}/adjust`,
      {
        method: "PATCH",
        token: adminToken,
        body: { action: "increase", amount: 5 },
      },
    );
    assert.equal(increase.status, 200);
    assert.equal(increase.json.data.quantity, 15);

    const decrease = await request(
      baseUrl,
      `/api/inventory/${state.rogId}/adjust`,
      {
        method: "PATCH",
        token: adminToken,
        body: { action: "decrease", amount: 4 },
      },
    );
    assert.equal(decrease.status, 200);
    assert.equal(decrease.json.data.quantity, 11);

    const overdraw = await request(
      baseUrl,
      `/api/inventory/${state.rogId}/adjust`,
      {
        method: "PATCH",
        token: adminToken,
        body: { action: "decrease", amount: 100 },
      },
    );
    assert.equal(overdraw.status, 409);
    assert.equal(
      overdraw.json.message,
      "Insufficient stock. Only 11 unit(s) available.",
    );
    const afterOverdraw = await Inventory.findOne({
      product: state.rogId,
    }).lean();
    assert.equal(afterOverdraw.quantity, 11);

    const setLow = await request(
      baseUrl,
      `/api/inventory/${state.rogId}/adjust`,
      {
        method: "PATCH",
        token: adminToken,
        body: { action: "set", amount: 2 },
      },
    );
    assert.equal(setLow.status, 200);
    assert.equal(setLow.json.data.quantity, 2);
    assert.equal(setLow.json.data.isLowStock, true);
    assert.equal(setLow.json.data.isOutOfStock, false);
    assert.equal(setLow.json.data.stockStatus, "low_stock");

    const lowStockList = await request(
      baseUrl,
      "/api/inventory?stockStatus=low_stock",
      { token: adminToken },
    );
    assert.equal(lowStockList.status, 200);
    assert.equal(lowStockList.json.pagination.total, 1);
    assert.equal(lowStockList.json.data[0].product.id, state.rogId);

    const outOfStockList = await request(
      baseUrl,
      "/api/inventory?stockStatus=out_of_stock",
      { token: adminToken },
    );
    assert.equal(outOfStockList.json.pagination.total, 2);
    assert.deepEqual(
      outOfStockList.json.data.map((item) => item.product.id).sort(),
      [state.dellId, state.draftId].sort(),
    );
    assert.ok(
      outOfStockList.json.data.every((item) => item.isOutOfStock === true),
    );

    const negative = await request(
      baseUrl,
      `/api/inventory/${state.rogId}`,
      {
        method: "PATCH",
        token: adminToken,
        body: { quantity: -1 },
      },
    );
    assert.equal(negative.status, 400);
    const afterNegative = await Inventory.findOne({
      product: state.rogId,
    }).lean();
    assert.equal(afterNegative.quantity, 2);

    const zero = await request(baseUrl, `/api/inventory/${state.rogId}`, {
      method: "PATCH",
      token: adminToken,
      body: { quantity: 0 },
    });
    assert.equal(zero.status, 200);
    assert.equal(zero.json.data.isOutOfStock, true);

    const outAfterZero = await request(
      baseUrl,
      "/api/inventory?stockStatus=out_of_stock",
      { token: adminToken },
    );
    assert.equal(outAfterZero.json.pagination.total, 3);

    const restore = await request(baseUrl, `/api/inventory/${state.rogId}`, {
      method: "PATCH",
      token: adminToken,
      body: { quantity: 8, lowStockThreshold: 2 },
    });
    assert.equal(restore.status, 200);
    assert.equal(restore.json.data.stockStatus, "in_stock");

    const inStockList = await request(
      baseUrl,
      "/api/inventory?stockStatus=in_stock&sort=quantity_desc",
      { token: adminToken },
    );
    assert.equal(inStockList.json.pagination.total, 2);
    assert.deepEqual(
      inStockList.json.data.map((item) => item.product.id),
      [state.rogId, state.logitechId],
    );

    // Search joins product fields (name, SKU, brand).
    const searchList = await request(
      baseUrl,
      "/api/inventory?search=latitude",
      { token: adminToken },
    );
    assert.equal(searchList.json.pagination.total, 1);
    assert.equal(searchList.json.data[0].product.id, state.dellId);

    // Category filter on inventory.
    const categoryList = await request(
      baseUrl,
      `/api/inventory?category=accessories`,
      { token: adminToken },
    );
    assert.equal(categoryList.json.pagination.total, 1);
    assert.equal(categoryList.json.data[0].product.id, state.logitechId);

    const invalidAdjust = await request(
      baseUrl,
      `/api/inventory/${state.rogId}/adjust`,
      {
        method: "PATCH",
        token: adminToken,
        body: { action: "increase", amount: 0 },
      },
    );
    assert.equal(invalidAdjust.status, 400);

    const missingProduct = await request(
      baseUrl,
      `/api/inventory/${new mongoose.Types.ObjectId().toString()}`,
      { token: adminToken },
    );
    assert.equal(missingProduct.status, 404);
    assert.equal(missingProduct.json.message, "Product not found.");
  });

  test("integration: inquiry submission, admin management, and authorization", async () => {
    const submitted = await request(baseUrl, "/api/inquiries", {
      method: "POST",
      body: {
        customerName: "  Integration Customer ",
        email: " CUSTOMER@Example.com ",
        phone: "+92 300 1112233",
        inquiryType: "product",
        product: state.rogId,
        subject: "Availability question",
        message:
          "Is this laptop available in your Lahore showroom today?",
        status: "Resolved",
        isRead: true,
      },
    });
    assert.equal(submitted.status, 201);
    assert.equal(submitted.json.message, "Inquiry submitted successfully.");
    assert.equal(submitted.json.data.status, "New");
    assert.equal(submitted.json.data.inquiryType, "Product");
    assert.equal("email" in submitted.json.data, false);
    assert.ok(!submitted.text.includes("customer@example.com"));
    state.productInquiryId = submitted.json.data.id;

    const stored = await Inquiry.findById(state.productInquiryId).lean();
    assert.equal(stored.email, "customer@example.com");
    assert.equal(stored.status, "New");
    assert.equal(stored.isRead, false);

    const wholesale = await request(baseUrl, "/api/inquiries", {
      method: "POST",
      body: {
        customerName: "Wholesale Buyer",
        email: "wholesale@example.com",
        phone: "0300-2223344",
        inquiryType: "Wholesale",
        subject: "Wholesale pricing",
        message: "Please share wholesale rates for a bulk laptop order.",
      },
    });
    assert.equal(wholesale.status, 201);
    assert.equal(wholesale.json.data.inquiryType, "Wholesale");
    state.wholesaleInquiryId = wholesale.json.data.id;

    const general = await request(baseUrl, "/api/inquiries", {
      method: "POST",
      body: {
        customerName: "General Visitor",
        email: "visitor@example.com",
        phone: "042-35770000",
        subject: "Showroom timings",
        message: "What are your showroom opening hours on Saturday?",
      },
    });
    assert.equal(general.status, 201);
    assert.equal(general.json.data.inquiryType, "General");
    const generalInquiryId = general.json.data.id;

    // Invalid submissions.
    const invalidEmail = await request(baseUrl, "/api/inquiries", {
      method: "POST",
      body: {
        customerName: "Bad Email",
        email: "not-an-email",
        phone: "+92 300 1112233",
        subject: "Question",
        message: "This message is long enough to pass validation rules.",
      },
    });
    assert.equal(invalidEmail.status, 400);
    assert.ok(invalidEmail.json.errors.includes("A valid email address is required."));

    const shortMessage = await request(baseUrl, "/api/inquiries", {
      method: "POST",
      body: {
        customerName: "Short Message",
        email: "short@example.com",
        phone: "+92 300 1112233",
        subject: "Question",
        message: "Too short",
      },
    });
    assert.equal(shortMessage.status, 400);
    assert.ok(shortMessage.json.errors.includes("Message must be at least 10 characters."));

    const missingProduct = await request(baseUrl, "/api/inquiries", {
      method: "POST",
      body: {
        customerName: "Missing Product",
        email: "missing@example.com",
        phone: "+92 300 1112233",
        inquiryType: "Product",
        product: new mongoose.Types.ObjectId().toString(),
        subject: "Question",
        message: "Is this product available for purchase right now?",
      },
    });
    assert.equal(missingProduct.status, 400);
    assert.equal(missingProduct.json.message, "Selected product is not available.");

    // Public users cannot list or read inquiries.
    const unauthorizedList = await request(baseUrl, "/api/inquiries");
    assert.equal(unauthorizedList.status, 401);
    const unauthorizedDetail = await request(
      baseUrl,
      `/api/inquiries/${state.productInquiryId}`,
    );
    assert.equal(unauthorizedDetail.status, 401);

    // Admin list, filter, sort, paginate.
    const list = await request(
      baseUrl,
      "/api/inquiries?status=New&sort=oldest",
      { token: adminToken },
    );
    assert.equal(list.status, 200);
    assert.equal(list.json.pagination.total, 3);
    assert.equal(list.json.data.length, 3);
    assert.ok(list.text.includes("customer@example.com"));

    const detail = await request(
      baseUrl,
      `/api/inquiries/${state.productInquiryId}`,
      { token: adminToken },
    );
    assert.equal(detail.status, 200);
    assert.equal(detail.json.data.email, "customer@example.com");
    assert.equal(detail.json.data.phone, "+92 300 1112233");
    assert.deepEqual(detail.json.data.product, {
      id: state.rogId,
      name: "ASUS ROG Strix G18",
      slug: "asus-rog-strix-g18",
      sku: "INT-ROG-16",
    });
    assert.equal(detail.json.data.status, "New");
    assert.equal(detail.json.data.isRead, false);

    const byType = await request(
      baseUrl,
      "/api/inquiries?inquiryType=Wholesale",
      { token: adminToken },
    );
    assert.equal(byType.json.pagination.total, 1);
    assert.equal(byType.json.data[0].id, state.wholesaleInquiryId);

    const unread = await request(baseUrl, "/api/inquiries?isRead=false", {
      token: adminToken,
    });
    assert.equal(unread.json.pagination.total, 3);

    const search = await request(
      baseUrl,
      "/api/inquiries?search=showroom",
      { token: adminToken },
    );
    assert.equal(search.json.pagination.total, 2);

    const byProduct = await request(
      baseUrl,
      `/api/inquiries?product=${state.rogId}`,
      { token: adminToken },
    );
    assert.equal(byProduct.json.pagination.total, 1);

    const paged = await request(
      baseUrl,
      "/api/inquiries?sort=oldest&limit=1&page=2",
      { token: adminToken },
    );
    assert.equal(paged.json.data.length, 1);
    assert.equal(paged.json.data[0].id, state.wholesaleInquiryId);
    assert.equal(paged.json.pagination.totalPages, 3);

    // Status update.
    const resolved = await request(
      baseUrl,
      `/api/inquiries/${state.productInquiryId}/status`,
      {
        method: "PATCH",
        token: adminToken,
        body: { status: "Resolved" },
      },
    );
    assert.equal(resolved.status, 200);
    assert.equal(resolved.json.data.status, "Resolved");

    const resolvedList = await request(
      baseUrl,
      "/api/inquiries?status=Resolved",
      { token: adminToken },
    );
    assert.equal(resolvedList.json.pagination.total, 1);

    const inProgress = await request(
      baseUrl,
      `/api/inquiries/${state.productInquiryId}/status`,
      {
        method: "PATCH",
        token: adminToken,
        body: { status: "In Progress" },
      },
    );
    assert.equal(inProgress.status, 200);
    assert.equal(inProgress.json.data.status, "In Progress");

    const invalidStatus = await request(
      baseUrl,
      `/api/inquiries/${state.productInquiryId}/status`,
      {
        method: "PATCH",
        token: adminToken,
        body: { status: "Closed" },
      },
    );
    assert.equal(invalidStatus.status, 400);

    // Read/unread.
    const markRead = await request(
      baseUrl,
      `/api/inquiries/${state.productInquiryId}/read`,
      { method: "PATCH", token: adminToken, body: { isRead: true } },
    );
    assert.equal(markRead.status, 200);
    assert.equal(markRead.json.data.isRead, true);

    const readList = await request(baseUrl, "/api/inquiries?isRead=true", {
      token: adminToken,
    });
    assert.equal(readList.json.pagination.total, 1);

    const markUnread = await request(
      baseUrl,
      `/api/inquiries/${state.productInquiryId}/read`,
      { method: "PATCH", token: adminToken, body: { isRead: false } },
    );
    assert.equal(markUnread.status, 200);
    assert.equal(markUnread.json.data.isRead, false);

    // Delete.
    const deleted = await request(
      baseUrl,
      `/api/inquiries/${generalInquiryId}`,
      { method: "DELETE", token: adminToken },
    );
    assert.equal(deleted.status, 200);
    const afterDelete = await request(
      baseUrl,
      `/api/inquiries/${generalInquiryId}`,
      { token: adminToken },
    );
    assert.equal(afterDelete.status, 404);
  });

  test("integration: product deletion cascades safely and categories with products cannot be deleted", async () => {
    const blockedDelete = await request(
      baseUrl,
      `/api/categories/${state.gamingCategoryId}`,
      { method: "DELETE", token: adminToken },
    );
    assert.equal(blockedDelete.status, 409);
    assert.match(blockedDelete.json.message, /products are still assigned/i);

    // Delete the ROG product that has both inventory and an inquiry.
    const deleteRog = await request(baseUrl, `/api/products/${state.rogId}`, {
      method: "DELETE",
      token: adminToken,
    });
    assert.equal(deleteRog.status, 200);
    assert.deepEqual(deleteRog.json.data, { id: state.rogId });

    assert.equal(await Product.findById(state.rogId).lean(), null);
    assert.equal(
      await Inventory.findOne({ product: state.rogId }).lean(),
      null,
    );

    const inquiryAfterProductDelete = await request(
      baseUrl,
      `/api/inquiries/${state.productInquiryId}`,
      { token: adminToken },
    );
    assert.equal(inquiryAfterProductDelete.status, 200);
    assert.equal(inquiryAfterProductDelete.json.data.product, null);

    // Deleting a product that does not exist returns 404.
    const deleteAgain = await request(baseUrl, `/api/products/${state.rogId}`, {
      method: "DELETE",
      token: adminToken,
    });
    assert.equal(deleteAgain.status, 404);

    // Category still blocked because Draft and Dell products remain.
    const stillBlocked = await request(
      baseUrl,
      `/api/categories/${state.gamingCategoryId}`,
      { method: "DELETE", token: adminToken },
    );
    assert.equal(stillBlocked.status, 409);

    for (const id of [state.draftId, state.dellId, state.logitechId]) {
      const deleted = await request(baseUrl, `/api/products/${id}`, {
        method: "DELETE",
        token: adminToken,
      });
      assert.equal(deleted.status, 200, `delete product ${id}`);
    }

    const orphanedInventory = await Inventory.find({}).lean();
    assert.equal(orphanedInventory.length, 0);
    const remainingProducts = await Product.find({}).lean();
    assert.equal(remainingProducts.length, 0);

    // Now both categories can be deleted.
    for (const id of [state.gamingCategoryId, state.accessoriesCategoryId]) {
      const deletedCategory = await request(
        baseUrl,
        `/api/categories/${id}`,
        { method: "DELETE", token: adminToken },
      );
      assert.equal(deletedCategory.status, 200, `delete category ${id}`);
    }

    const categoriesLeft = await Category.countDocuments({});
    assert.equal(categoriesLeft, 1); // the inactive "Retired Laptops" category

    // Public endpoints work after the cascade.
    const emptyList = await request(baseUrl, "/api/products");
    assert.equal(emptyList.status, 200);
    assert.equal(emptyList.json.pagination.total, 0);
    assert.equal(emptyList.json.pagination.totalPages, 0);
  });

  test("integration: required indexes exist in MongoDB", async () => {
    function names(indexes) {
      return indexes.map((index) => index.name);
    }

    const productIndexes = await Product.collection.indexes();
    for (const expected of [
      "sku_1",
      "slug_1",
      "category_1",
      "brand_1",
      "status_1",
      "type_1",
      "createdAt_-1",
    ]) {
      assert.ok(
        productIndexes.some((index) => index.name === expected),
        `missing product index ${expected}`,
      );
    }
    assert.equal(
      productIndexes.find((index) => index.name === "sku_1").unique,
      true,
    );
    assert.equal(
      productIndexes.find((index) => index.name === "slug_1").unique,
      true,
    );

    const categoryIndexes = await Category.collection.indexes();
    assert.equal(
      categoryIndexes.find((index) => index.name === "slug_1").unique,
      true,
    );

    const inventoryIndexes = await Inventory.collection.indexes();
    assert.equal(
      inventoryIndexes.find((index) => index.name === "product_1").unique,
      true,
    );

    const inquiryIndexes = await Inquiry.collection.indexes();
    assert.ok(names(inquiryIndexes).includes("status_1"));
    assert.ok(names(inquiryIndexes).includes("createdAt_-1"));

    const adminIndexes = await Admin.collection.indexes();
    assert.equal(
      adminIndexes.find((index) => index.name === "email_1").unique,
      true,
    );
  });
}
