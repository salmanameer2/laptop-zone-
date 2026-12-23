const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");

const {
  ADMIN_TOKEN,
  CATEGORY_ID,
  NOW,
  PRODUCT_ID,
  categoryDoc,
  closeListening,
  mockQuery,
  productDoc,
  request,
  setTestEnv,
  startListening,
  validProductBody,
  withAdminAuth,
  withPatches,
} = require("./helpers/phase4TestUtils");

setTestEnv();

const { app } = require("../server");
const Admin = require("../models/Admin");
const Product = require("../models/Product");
const Category = require("../models/Category");
const Inventory = require("../models/Inventory");
const Inquiry = require("../models/Inquiry");

let httpServer;
let baseUrl;

before(async () => {
  ({ server: httpServer, baseUrl } = await startListening(app));
});

after(async () => {
  await closeListening(httpServer);
});

test("POST /api/products rejects missing and invalid admin tokens", async () => {
  const missing = await request(baseUrl, "/api/products", {
    method: "POST",
    body: validProductBody(),
  });
  assert.equal(missing.status, 401);
  assert.equal(missing.json.success, false);
  assert.equal(missing.json.message, "Authentication required.");

  const invalid = await request(baseUrl, "/api/products", {
    method: "POST",
    body: validProductBody(),
    token: "not.a.valid.token",
  });
  assert.equal(invalid.status, 401);
  assert.equal(invalid.json.message, "Invalid authentication token.");
});

test("POST /api/products creates a product and its inventory record", async () => {
  const existsFilters = [];
  let createdProduct;
  let createdInventory;

  await withAdminAuth(
    Admin,
    [
      [
        Category,
        "exists",
        async (filter) => ({ _id: filter._id }),
      ],
      [
        Product,
        "exists",
        async (filter) => {
          existsFilters.push(filter);
          return null;
        },
      ],
      [
        Product,
        "create",
        async (document) => {
          createdProduct = document;
          return { _id: PRODUCT_ID, ...document, createdAt: NOW, updatedAt: NOW };
        },
      ],
      [
        Inventory,
        "create",
        async (document) => {
          createdInventory = document;
          return { _id: "inv-1", ...document };
        },
      ],
    ],
    async () => {
      const result = await request(baseUrl, "/api/products", {
        method: "POST",
        token: ADMIN_TOKEN,
        body: validProductBody({
          sku: "lz-rog-g16",
          inventory: { quantity: 7, lowStockThreshold: 2 },
        }),
      });

      assert.equal(result.status, 201);
      assert.equal(result.json.success, true);
      assert.equal(result.json.message, "Product created successfully.");
      assert.equal(result.response.headers.get("cache-control"), "no-store");
      assert.equal(result.json.data.id, String(PRODUCT_ID));
      assert.equal(result.json.data.sku, "LZ-ROG-G16");
      assert.equal(result.json.data.slug, "asus-rog-strix-g16");
      assert.equal(result.json.data.wholesalePrice, 230000);
      assert.equal(result.json.data.category, String(CATEGORY_ID));
      assert.equal(result.json.data.status, "Active");
      assert.equal(result.json.data.images[0].publicId, "lz/products/rog-strix-g16");
    },
  );

  assert.equal("inventory" in createdProduct, false);
  assert.equal(createdProduct.sku, "LZ-ROG-G16");
  assert.equal(createdProduct.retailPrice, 250000);
  assert.equal(createdProduct.wholesalePrice, 230000);
  assert.equal(createdProduct.images[0].isPrimary, true);

  assert.equal(String(createdInventory.product), String(PRODUCT_ID));
  assert.equal(createdInventory.quantity, 7);
  assert.equal(createdInventory.lowStockThreshold, 2);

  assert.deepEqual(existsFilters, [
    { sku: "LZ-ROG-G16" },
    { slug: "asus-rog-strix-g16" },
  ]);
});

test("POST /api/products defaults inventory and draft status when omitted", async () => {
  let createdProduct;
  let createdInventory;

  await withAdminAuth(
    Admin,
    [
      [Category, "exists", async () => ({ _id: CATEGORY_ID })],
      [Product, "exists", async () => null],
      [
        Product,
        "create",
        async (document) => {
          createdProduct = document;
          return { _id: PRODUCT_ID, ...document };
        },
      ],
      [
        Inventory,
        "create",
        async (document) => {
          createdInventory = document;
          return { _id: "inv-1", ...document };
        },
      ],
    ],
    async () => {
      const body = validProductBody({
        status: undefined,
        featured: undefined,
        condition: undefined,
        images: [],
      });
      const result = await request(baseUrl, "/api/products", {
        method: "POST",
        token: ADMIN_TOKEN,
        body,
      });
      assert.equal(result.status, 201);
      assert.equal(result.json.data.status, "Draft");
      assert.equal(result.json.data.condition, "New");
      assert.equal(result.json.data.featured, false);
    },
  );

  assert.equal(createdProduct.status, "Draft");
  assert.equal(createdProduct.condition, "New");
  assert.equal(createdInventory.quantity, 0);
  assert.equal(createdInventory.lowStockThreshold, 5);
});

test("POST /api/products rolls back the product if inventory creation fails and hides internal errors", async () => {
  const deleted = [];
  const originalError = console.error;
  console.error = () => {};

  try {
    await withAdminAuth(
      Admin,
      [
        [Category, "exists", async () => ({ _id: CATEGORY_ID })],
        [Product, "exists", async () => null],
        [
          Product,
          "create",
          async (document) => ({ _id: PRODUCT_ID, ...document }),
        ],
        [
          Inventory,
          "create",
          async () => {
            throw new Error("simulated inventory failure with secret details");
          },
        ],
        [
          Product,
          "deleteOne",
          async (filter) => {
            deleted.push(filter);
            return { deletedCount: 1 };
          },
        ],
      ],
      async () => {
        const result = await request(baseUrl, "/api/products", {
          method: "POST",
          token: ADMIN_TOKEN,
          body: validProductBody(),
        });

        assert.equal(result.status, 500);
        assert.equal(result.json.success, false);
        assert.equal(result.json.message, "Internal server error.");
        assert.ok(!result.text.includes("simulated inventory failure"));
        assert.ok(!result.text.includes("stack"));
      },
    );
  } finally {
    console.error = originalError;
  }

  assert.deepEqual(deleted, [{ _id: PRODUCT_ID }]);
});

test("POST /api/products rejects duplicate SKU and duplicate slug", async () => {
  await withAdminAuth(
    Admin,
    [
      [Category, "exists", async () => ({ _id: CATEGORY_ID })],
      [
        Product,
        "exists",
        async (filter) => (filter.sku ? { _id: PRODUCT_ID } : null),
      ],
      [
        Product,
        "create",
        async () => {
          throw new Error("should not create a duplicate product");
        },
      ],
    ],
    async () => {
      const result = await request(baseUrl, "/api/products", {
        method: "POST",
        token: ADMIN_TOKEN,
        body: validProductBody(),
      });
      assert.equal(result.status, 409);
      assert.equal(result.json.message, "A product with this SKU already exists.");
    },
  );

  await withAdminAuth(
    Admin,
    [
      [Category, "exists", async () => ({ _id: CATEGORY_ID })],
      [
        Product,
        "exists",
        async (filter) => (filter.slug ? { _id: PRODUCT_ID } : null),
      ],
      [
        Product,
        "create",
        async () => {
          throw new Error("should not create a duplicate product");
        },
      ],
    ],
    async () => {
      const result = await request(baseUrl, "/api/products", {
        method: "POST",
        token: ADMIN_TOKEN,
        body: validProductBody(),
      });
      assert.equal(result.status, 409);
      assert.equal(result.json.message, "A product with this slug already exists.");
    },
  );
});

test("POST /api/products rejects a category that does not exist", async () => {
  let productCreated = false;

  await withAdminAuth(
    Admin,
    [
      [Category, "exists", async () => null],
      [Product, "exists", async () => null],
      [
        Product,
        "create",
        async () => {
          productCreated = true;
          return {};
        },
      ],
    ],
    async () => {
      const result = await request(baseUrl, "/api/products", {
        method: "POST",
        token: ADMIN_TOKEN,
        body: validProductBody(),
      });
      assert.equal(result.status, 400);
      assert.equal(result.json.success, false);
      assert.equal(result.json.message, "Selected category does not exist.");
    },
  );

  assert.equal(productCreated, false);
});

test("POST /api/products rejects invalid payloads before touching the database", async () => {
  const cases = [
    {
      body: {},
      expected: [
        "Product name is required.",
        "SKU is required.",
        "A valid category reference is required.",
        "Type must be one of: Laptop, Accessory.",
        "Retail price is required.",
        "Wholesale price is required.",
      ],
    },
    {
      body: validProductBody({ wholesalePrice: 300000 }),
      expected: ["Wholesale price must not exceed retail price."],
    },
    {
      body: validProductBody({ status: "Active", images: [] }),
      expected: ["At least one image is required for active products."],
    },
    {
      body: validProductBody({ retailPrice: -10 }),
      expected: ["Retail price must be greater than 0."],
    },
    {
      body: validProductBody({ wholesalePrice: 0 }),
      expected: ["Wholesale price must be greater than 0."],
    },
    {
      body: validProductBody({ condition: "Broken" }),
      expected: ["Condition must be one of: New, Used, Refurbished."],
    },
    {
      body: validProductBody({ status: "Published" }),
      expected: ["Status must be one of: Active, Draft, Archived."],
    },
    {
      body: validProductBody({
        images: [{ url: "javascript:alert(1)", isPrimary: true }],
      }),
      expected: [
        "Image 1 URL must be an http(s) URL or a local path starting with /.",
      ],
    },
    {
      body: validProductBody({ sku: "bad sku" }),
      expected: [
        "SKU may contain only letters, numbers, dots, underscores, and hyphens.",
      ],
    },
    {
      body: {
        name: { $gt: "" },
        sku: ["LZ-1"],
        brand: 42,
        category: { $ne: null },
        type: "Laptop",
        retailPrice: { $gt: 0 },
        wholesalePrice: 1,
      },
      expected: [
        "Product name is required.",
        "SKU is required.",
        "Brand is required.",
        "A valid category reference is required.",
        "Retail price must be a valid number.",
      ],
    },
  ];

  await withAdminAuth(Admin, [], async () => {
    for (const { body, expected } of cases) {
      const result = await request(baseUrl, "/api/products", {
        method: "POST",
        token: ADMIN_TOKEN,
        body,
      });

      assert.equal(result.status, 400, JSON.stringify(body));
      assert.equal(result.json.success, false);
      assert.equal(result.json.message, "Validation failed.");
      for (const message of expected) {
        assert.ok(
          result.json.errors.includes(message),
          `expected "${message}" in ${JSON.stringify(result.json.errors)}`,
        );
      }
    }
  });
});

test("PUT /api/products/:id updates a product and regenerates slug on rename", async () => {
  const existing = productDoc({ category: CATEGORY_ID });
  let updateCall;

  const updatedDocument = productDoc({
    name: "ASUS ROG Strix G18",
    slug: "asus-rog-strix-g18",
    retailPrice: 260000,
    wholesalePrice: 240000,
  });

  await withAdminAuth(
    Admin,
    [
      [Product, "findById", () => mockQuery(existing)],
      [Category, "exists", async () => ({ _id: CATEGORY_ID })],
      [Product, "exists", async () => null],
      [
        Product,
        "findByIdAndUpdate",
        (...args) => {
          updateCall = args;
          return mockQuery(updatedDocument);
        },
      ],
    ],
    async () => {
      const result = await request(baseUrl, `/api/products/${PRODUCT_ID}`, {
        method: "PUT",
        token: ADMIN_TOKEN,
        body: { name: "ASUS ROG Strix G18", retailPrice: 260000 },
      });

      assert.equal(result.status, 200);
      assert.equal(result.json.message, "Product updated successfully.");
      assert.equal(result.json.data.name, "ASUS ROG Strix G18");
      assert.equal(result.json.data.slug, "asus-rog-strix-g18");
      assert.equal(result.json.data.wholesalePrice, 240000);
    },
  );

  assert.equal(updateCall[0], String(PRODUCT_ID));
  assert.equal(updateCall[1].$set.slug, "asus-rog-strix-g18");
  assert.equal(updateCall[1].$set.name, "ASUS ROG Strix G18");
  assert.equal(updateCall[1].$set.retailPrice, 260000);
  assert.equal(updateCall[1].$set.wholesalePrice, 230000);
  assert.equal(updateCall[2].returnDocument, "after");
  assert.equal(updateCall[2].runValidators, true);
});

test("PUT /api/products/:id validates merged fields and rejects bad updates", async () => {
  const existing = productDoc({ category: CATEGORY_ID });
  let updateCalled = false;

  await withAdminAuth(
    Admin,
    [
      [Product, "findById", () => mockQuery(existing)],
      [
        Product,
        "findByIdAndUpdate",
        async () => {
          updateCalled = true;
          return {};
        },
      ],
    ],
    async () => {
      // Existing retail is 250000, so new wholesale 300000 must be rejected.
      const priceResult = await request(
        baseUrl,
        `/api/products/${PRODUCT_ID}`,
        {
          method: "PUT",
          token: ADMIN_TOKEN,
          body: { wholesalePrice: 300000 },
        },
      );
      assert.equal(priceResult.status, 400);
      assert.equal(priceResult.json.message, "Validation failed.");
      assert.ok(
        priceResult.json.errors.includes(
          "Wholesale price must not exceed retail price.",
        ),
      );

      // Empty body is rejected.
      const emptyResult = await request(
        baseUrl,
        `/api/products/${PRODUCT_ID}`,
        {
          method: "PUT",
          token: ADMIN_TOKEN,
          body: {},
        },
      );
      assert.equal(emptyResult.status, 400);
      assert.ok(
        emptyResult.json.errors.includes(
          "At least one product field must be provided for update.",
        ),
      );
    },
  );

  assert.equal(updateCalled, false);

  await withAdminAuth(Admin, [], async () => {
    const invalidId = await request(baseUrl, "/api/products/not-an-object-id", {
      method: "PUT",
      token: ADMIN_TOKEN,
      body: { name: "Whatever" },
    });
    assert.equal(invalidId.status, 400);
    assert.equal(invalidId.json.message, "Invalid identifier.");
  });

  await withAdminAuth(
    Admin,
    [[Product, "findById", () => mockQuery(null)]],
    async () => {
      const missing = await request(
        baseUrl,
        `/api/products/${PRODUCT_ID}`,
        {
          method: "PUT",
          token: ADMIN_TOKEN,
          body: { name: "Missing Product" },
        },
      );
      assert.equal(missing.status, 404);
      assert.equal(missing.json.message, "Product not found.");
    },
  );
});

test("DELETE /api/products/:id removes product, inventory, and clears inquiry references", async () => {
  const calls = {};

  await withAdminAuth(
    Admin,
    [
      [Product, "findById", () => mockQuery(productDoc({ category: CATEGORY_ID }))],
      [
        Product,
        "deleteOne",
        async (filter) => {
          calls.product = filter;
          return { deletedCount: 1 };
        },
      ],
      [
        Inventory,
        "deleteOne",
        async (filter) => {
          calls.inventory = filter;
          return { deletedCount: 1 };
        },
      ],
      [
        Inquiry,
        "updateMany",
        async (filter, update) => {
          calls.inquiry = { filter, update };
          return { modifiedCount: 2 };
        },
      ],
    ],
    async () => {
      const result = await request(baseUrl, `/api/products/${PRODUCT_ID}`, {
        method: "DELETE",
        token: ADMIN_TOKEN,
      });
      assert.equal(result.status, 200);
      assert.equal(result.json.message, "Product deleted successfully.");
      assert.deepEqual(result.json.data, { id: String(PRODUCT_ID) });
    },
  );

  assert.deepEqual(calls.product, { _id: String(PRODUCT_ID) });
  assert.deepEqual(calls.inventory, { product: String(PRODUCT_ID) });
  assert.deepEqual(calls.inquiry, {
    filter: { product: String(PRODUCT_ID) },
    update: { $set: { product: null } },
  });

  await withAdminAuth(
    Admin,
    [[Product, "findById", () => mockQuery(null)]],
    async () => {
      const missing = await request(baseUrl, `/api/products/${PRODUCT_ID}`, {
        method: "DELETE",
        token: ADMIN_TOKEN,
      });
      assert.equal(missing.status, 404);
      assert.equal(missing.json.message, "Product not found.");
    },
  );
});

test("Public product list and detail never expose wholesalePrice", async () => {
  const listCapture = {};
  const detailCapture = {};

  await withPatches(
    [
      [
        Product,
        "find",
        (filter) => {
          listCapture.filter = filter;
          return mockQuery([productDoc()], listCapture);
        },
      ],
      [Product, "countDocuments", async () => 1],
      [
        Product,
        "findOne",
        (filter) => {
          detailCapture.filter = filter;
          return mockQuery(productDoc(), detailCapture);
        },
      ],
    ],
    async () => {
      const list = await request(baseUrl, "/api/products");
      assert.equal(list.status, 200);
      assert.equal(list.json.success, true);
      assert.equal(list.json.message, "Products retrieved successfully");
      assert.equal(list.json.data.length, 1);
      assert.equal(list.json.data[0].id, String(PRODUCT_ID));
      assert.equal(list.json.data[0].retailPrice, 250000);
      assert.equal("wholesalePrice" in list.json.data[0], false);
      assert.equal("status" in list.json.data[0], false);
      assert.equal("publicId" in list.json.data[0].images[0], false);
      assert.deepEqual(list.json.data[0].category, {
        id: String(CATEGORY_ID),
        name: "Gaming Laptops",
        slug: "gaming-laptops",
        type: "Laptop",
      });
      assert.deepEqual(list.json.pagination, {
        page: 1,
        limit: 12,
        total: 1,
        totalPages: 1,
      });
      assert.ok(!list.text.includes("wholesalePrice"));
      assert.ok(!list.text.includes("230000"));
      assert.ok(!listCapture.select[0].includes("wholesalePrice"));

      const detail = await request(
        baseUrl,
        "/api/products/asus-rog-strix-g16",
      );
      assert.equal(detail.status, 200);
      assert.equal(detail.json.message, "Product retrieved successfully");
      assert.equal(detail.json.data.slug, "asus-rog-strix-g16");
      assert.equal("wholesalePrice" in detail.json.data, false);
      assert.ok(!detail.text.includes("wholesalePrice"));
      assert.ok(!detail.text.includes("230000"));
      assert.deepEqual(detailCapture.filter, {
        slug: "asus-rog-strix-g16",
        status: "Active",
      });
    },
  );
});

test("Public product detail returns 404 for missing, draft, and invalid slugs", async () => {
  await withPatches(
    [[Product, "findOne", () => mockQuery(null)]],
    async () => {
      const missing = await request(baseUrl, "/api/products/unknown-laptop");
      assert.equal(missing.status, 404);
      assert.equal(missing.json.success, false);
      assert.equal(missing.json.message, "Product not found.");
    },
  );

  let queried = false;
  await withPatches(
    [
      [
        Product,
        "findOne",
        () => {
          queried = true;
          return mockQuery(null);
        },
      ],
    ],
    async () => {
      const invalid = await request(baseUrl, "/api/products/Not%20A%20Slug");
      assert.equal(invalid.status, 404);
      assert.equal(invalid.json.message, "Product not found.");
    },
  );
  assert.equal(queried, false);
});

test("GET /api/products/featured returns only featured public products", async () => {
  const capture = {};

  await withPatches(
    [
      [
        Product,
        "find",
        (filter) => {
          capture.filter = filter;
          return mockQuery(
            [
              productDoc(),
              productDoc({
                _id: "product-2",
                name: "Dell XPS 15",
                slug: "dell-xps-15",
                sku: "LZ-XPS-15",
                wholesalePrice: 310000,
              }),
            ],
            capture,
          );
        },
      ],
    ],
    async () => {
      const result = await request(baseUrl, "/api/products/featured?limit=4");
      assert.equal(result.status, 200);
      assert.equal(result.json.message, "Featured products retrieved successfully");
      assert.equal(result.json.data.length, 2);
      assert.ok(!result.text.includes("wholesalePrice"));
      assert.ok(!result.text.includes("230000"));
      assert.ok(!result.text.includes("310000"));
    },
  );

  assert.deepEqual(capture.filter, { status: "Active", featured: true });
  assert.deepEqual(capture.limit, [4]);
  assert.deepEqual(capture.sort, [
    { featuredOrder: 1, createdAt: -1, _id: -1 },
  ]);
  assert.ok(!capture.select[0].includes("wholesalePrice"));

  const invalidLimit = await request(
    baseUrl,
    "/api/products/featured?limit=0",
  );
  assert.equal(invalidLimit.status, 400);
  assert.equal(invalidLimit.json.message, "Validation failed.");
});

test("GET /api/products applies allowlisted filters, sorting, and pagination", async () => {
  const findCapture = {};
  const productFindFilter = { captured: false };
  let categoryResolvedSlug;
  let countFilter;
  let distinctFilter;

  await withPatches(
    [
      [
        Category,
        "findOne",
        (filter) => {
          categoryResolvedSlug = filter;
          return mockQuery({ _id: CATEGORY_ID });
        },
      ],
      [
        Inventory,
        "distinct",
        async (field, filter) => {
          distinctFilter = { field, filter };
          return [PRODUCT_ID];
        },
      ],
      [
        Product,
        "find",
        (filter) => {
          productFindFilter.captured = true;
          productFindFilter.value = filter;
          return mockQuery([productDoc()], findCapture);
        },
      ],
      [
        Product,
        "countDocuments",
        async (filter) => {
          countFilter = filter;
          return 25;
        },
      ],
    ],
    async () => {
      const query =
        "?search=ROG%20(16)&category=gaming-laptops&brand=ASUS&condition=used&type=laptop&minPrice=1000&maxPrice=5000&featured=true&inStock=true&sort=price_asc&page=2&limit=10&status=Draft";
      const result = await request(baseUrl, `/api/products${query}`);

      assert.equal(result.status, 200);
      assert.deepEqual(result.json.pagination, {
        page: 2,
        limit: 10,
        total: 25,
        totalPages: 3,
      });
      assert.ok(!result.text.includes("wholesalePrice"));
    },
  );

  assert.deepEqual(categoryResolvedSlug, { slug: "gaming-laptops" });
  assert.deepEqual(distinctFilter, {
    field: "product",
    filter: { quantity: { $gt: 0 } },
  });
  assert.deepEqual(findCapture.skip, [10]);
  assert.deepEqual(findCapture.limit, [10]);
  assert.deepEqual(findCapture.sort, [{ retailPrice: 1, _id: 1 }]);

  const filter = productFindFilter.value;
  assert.equal(filter.status, "Active");
  assert.equal(String(filter.category), String(CATEGORY_ID));
  assert.equal(filter.condition, "Used");
  assert.equal(filter.type, "Laptop");
  assert.equal(filter.featured, true);
  assert.deepEqual(filter._id, { $in: [PRODUCT_ID] });
  assert.deepEqual(filter.retailPrice, { $gte: 1000, $lte: 5000 });
  assert.ok(filter.brand.test("ASUS"));
  assert.ok(filter.brand.test("asus"));
  assert.ok(!filter.brand.test("ASUS ROG"));
  assert.equal(filter.$or.length, 4);
  assert.ok(filter.$or[0].name.test("ROG (16)"));
  assert.ok(!filter.$or[0].name.test("ROG 16"));
  assert.deepEqual(countFilter, filter);
});

test("GET /api/products search escapes regex and inStock=false uses $nin", async () => {
  const capture = {};
  let filterSeen;

  await withPatches(
    [
      [Inventory, "distinct", async () => [PRODUCT_ID]],
      [
        Product,
        "find",
        (filter) => {
          filterSeen = filter;
          return mockQuery([], capture);
        },
      ],
      [Product, "countDocuments", async () => 0],
    ],
    async () => {
      const result = await request(
        baseUrl,
        "/api/products?search=.*&inStock=false&limit=5",
      );
      assert.equal(result.status, 200);
      assert.deepEqual(result.json.data, []);
      assert.deepEqual(result.json.pagination, {
        page: 1,
        limit: 5,
        total: 0,
        totalPages: 0,
      });
    },
  );

  assert.ok(!filterSeen.$or[0].name.test("any product name"));
  assert.ok(filterSeen.$or[0].name.test("literal .* here"));
  assert.deepEqual(filterSeen._id, { $nin: [PRODUCT_ID] });
});

test("GET /api/products returns an empty page when the category slug does not exist", async () => {
  let productQueried = false;

  await withPatches(
    [
      [Category, "findOne", () => mockQuery(null)],
      [
        Product,
        "find",
        () => {
          productQueried = true;
          return mockQuery([]);
        },
      ],
      [Product, "countDocuments", async () => 0],
    ],
    async () => {
      const result = await request(
        baseUrl,
        "/api/products?category=no-such-category",
      );
      assert.equal(result.status, 200);
      assert.deepEqual(result.json.data, []);
      assert.equal(result.json.pagination.total, 0);
      assert.equal(result.json.pagination.totalPages, 0);
    },
  );

  assert.equal(productQueried, false);
});

test("GET /api/products rejects invalid query parameters", async () => {
  const invalidQueries = [
    "condition=Broken",
    "type=Desktop",
    "minPrice=abc",
    "minPrice=-5",
    "minPrice=5000&maxPrice=100",
    "sort=random",
    "page=0",
    "limit=1000",
    "featured=yes",
    "inStock=maybe",
    "brand=" + "a".repeat(81),
    "category=not%20a%20category!",
    "condition=New&condition=Used",
  ];

  for (const query of invalidQueries) {
    const result = await request(baseUrl, `/api/products?${query}`);
    assert.equal(result.status, 400, query);
    assert.equal(result.json.success, false);
    assert.equal(result.json.message, "Validation failed.");
    assert.ok(Array.isArray(result.json.errors) && result.json.errors.length > 0);
  }
});

test("Admin product endpoints include wholesalePrice and require authentication", async () => {
  const noAuth = await request(baseUrl, "/api/products/admin");
  assert.equal(noAuth.status, 401);

  const noAuthDetail = await request(
    baseUrl,
    `/api/products/admin/${PRODUCT_ID}`,
  );
  assert.equal(noAuthDetail.status, 401);

  const capture = {};
  const detailCapture = {};

  await withAdminAuth(
    Admin,
    [
      [
        Product,
        "find",
        (filter) => {
          capture.filter = filter;
          return mockQuery([productDoc()], capture);
        },
      ],
      [Product, "countDocuments", async () => 1],
      [
        Product,
        "findById",
        (id) => {
          detailCapture.id = id;
          return mockQuery(productDoc({ category: categoryDoc() }), detailCapture);
        },
      ],
    ],
    async () => {
      const list = await request(
        baseUrl,
        "/api/products/admin?status=Draft&limit=5",
        { token: ADMIN_TOKEN },
      );
      assert.equal(list.status, 200);
      assert.equal(list.json.data[0].wholesalePrice, 230000);
      assert.equal(list.json.data[0].status, "Active");
      assert.equal(list.response.headers.get("cache-control"), "no-store");

      const detail = await request(
        baseUrl,
        `/api/products/admin/${PRODUCT_ID}`,
        { token: ADMIN_TOKEN },
      );
      assert.equal(detail.status, 200);
      assert.equal(detail.json.data.wholesalePrice, 230000);
      assert.equal(detail.json.data.images[0].publicId, "lz/products/rog-strix-g16");
      assert.equal(detailCapture.id, String(PRODUCT_ID));

      const invalidId = await request(
        baseUrl,
        "/api/products/admin/not-an-id",
        { token: ADMIN_TOKEN },
      );
      assert.equal(invalidId.status, 400);
      assert.equal(invalidId.json.message, "Invalid identifier.");
    },
  );

  assert.deepEqual(capture.filter, { status: "Draft" });
  assert.deepEqual(capture.limit, [5]);
  assert.ok(capture.select[0].includes("wholesalePrice"));

  await withAdminAuth(
    Admin,
    [[Product, "findById", () => mockQuery(null)]],
    async () => {
      const missing = await request(
        baseUrl,
        `/api/products/admin/${PRODUCT_ID}`,
        { token: ADMIN_TOKEN },
      );
      assert.equal(missing.status, 404);
      assert.equal(missing.json.message, "Product not found.");
    },
  );
});

test("Query-string operator injection attempts are ignored on public product list", async () => {
  let filterSeen;

  await withPatches(
    [
      [
        Product,
        "find",
        (filter) => {
          filterSeen = filter;
          return mockQuery([]);
        },
      ],
      [Product, "countDocuments", async () => 0],
    ],
    async () => {
      const result = await request(
        baseUrl,
        "/api/products?status[$ne]=Draft&search[$regex]=.*&$where=1",
      );
      assert.equal(result.status, 200);
    },
  );

  assert.deepEqual(filterSeen, { status: "Active" });
});
