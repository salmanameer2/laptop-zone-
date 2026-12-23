const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");

const {
  ADMIN_TOKEN,
  CATEGORY_ID,
  INVENTORY_ID,
  PRODUCT_ID,
  closeListening,
  inventoryDoc,
  inventoryProductDoc,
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
const Category = require("../models/Category");
const Inventory = require("../models/Inventory");
const Product = require("../models/Product");

let httpServer;
let baseUrl;

before(async () => {
  ({ server: httpServer, baseUrl } = await startListening(app));
});

after(async () => {
  await closeListening(httpServer);
});

test("Inventory endpoints require admin authentication", async () => {
  const paths = [
    ["GET", "/api/inventory"],
    ["GET", `/api/inventory/${PRODUCT_ID}`],
    ["PATCH", `/api/inventory/${PRODUCT_ID}/adjust`],
    ["PATCH", `/api/inventory/${PRODUCT_ID}`],
  ];

  for (const [method, pathname] of paths) {
    const missing = await request(baseUrl, pathname, {
      method,
      body: method === "PATCH" ? { action: "increase", amount: 1 } : undefined,
    });
    assert.equal(missing.status, 401, `${method} ${pathname}`);
    assert.equal(missing.json.message, "Authentication required.");

    const invalid = await request(baseUrl, pathname, {
      method,
      token: "bad.token.value",
      body: method === "PATCH" ? { action: "increase", amount: 1 } : undefined,
    });
    assert.equal(invalid.status, 401, `${method} ${pathname}`);
    assert.equal(invalid.json.message, "Invalid authentication token.");
  }
});

test("GET /api/inventory lists stock with product details and pagination", async () => {
  const capture = {};
  let countFilter;

  await withAdminAuth(
    Admin,
    [
      [
        Inventory,
        "find",
        (filter) => {
          capture.filter = filter;
          return mockQuery(
            [
              inventoryDoc({ product: inventoryProductDoc(), quantity: 10 }),
              inventoryDoc({
                _id: "inv-2",
                product: inventoryProductDoc({
                  _id: "product-2",
                  name: "Lenovo ThinkPad E14",
                  sku: "LZ-E14",
                  brand: "Lenovo",
                }),
                quantity: 2,
                lowStockThreshold: 3,
              }),
            ],
            capture,
          );
        },
      ],
      [
        Inventory,
        "countDocuments",
        async (filter) => {
          countFilter = filter;
          return 3;
        },
      ],
    ],
    async () => {
      const result = await request(
        baseUrl,
        "/api/inventory?stockStatus=low_stock&sort=quantity_asc&page=1&limit=2",
        { token: ADMIN_TOKEN },
      );

      assert.equal(result.status, 200);
      assert.equal(result.json.success, true);
      assert.equal(result.json.message, "Inventory retrieved successfully");
      assert.equal(result.response.headers.get("cache-control"), "no-store");
      assert.deepEqual(result.json.pagination, {
        page: 1,
        limit: 2,
        total: 3,
        totalPages: 2,
      });
      assert.equal(result.json.data.length, 2);

      const [first, second] = result.json.data;
      assert.equal(first.id, String(INVENTORY_ID));
      assert.deepEqual(first.product, {
        id: String(PRODUCT_ID),
        name: "ASUS ROG Strix G16",
        sku: "LZ-ROG-G16",
        brand: "ASUS",
        type: "Laptop",
        status: "Active",
        retailPrice: 250000,
        image: "/images/products/rog-strix-g16.jpg",
      });
      assert.equal(first.quantity, 10);
      assert.equal(first.lowStockThreshold, 3);
      assert.equal(first.stockStatus, "in_stock");
      assert.equal(first.isLowStock, false);
      assert.equal(first.isOutOfStock, false);

      assert.equal(second.stockStatus, "low_stock");
      assert.equal(second.isLowStock, true);
      assert.equal(second.isOutOfStock, false);
    },
  );

  assert.deepEqual(capture.filter, {
    $expr: {
      $and: [
        { $gt: ["$quantity", 0] },
        { $lte: ["$quantity", "$lowStockThreshold"] },
      ],
    },
  });
  assert.deepEqual(countFilter, capture.filter);
  assert.deepEqual(capture.sort, [{ quantity: 1, _id: 1 }]);
  assert.deepEqual(capture.skip, [0]);
  assert.deepEqual(capture.limit, [2]);
  assert.deepEqual(capture.populate[0], "product");
});

test("GET /api/inventory filters by stock status, search, and category", async () => {
  const findCapture = {};
  let inventoryFilter;

  await withAdminAuth(
    Admin,
    [
      [Inventory, "find", (filter) => {
        inventoryFilter = filter;
        return mockQuery([inventoryDoc({ quantity: 0 })], findCapture);
      }],
      [Inventory, "countDocuments", async () => 1],
    ],
    async () => {
      const out = await request(baseUrl, "/api/inventory?stockStatus=out_of_stock", {
        token: ADMIN_TOKEN,
      });
      assert.equal(out.status, 200);
      assert.equal(out.json.data[0].quantity, 0);
      assert.equal(out.json.data[0].stockStatus, "out_of_stock");
      assert.equal(out.json.data[0].isOutOfStock, true);
    },
  );
  assert.deepEqual(inventoryFilter, { quantity: 0 });

  let categoryLookup;
  let inventoryFindCalls = 0;
  const productFindCapture = {};
  let productFilterSeen;

  await withAdminAuth(
    Admin,
    [
      [
        Category,
        "findOne",
        (filter) => {
          categoryLookup = filter;
          return mockQuery({ _id: CATEGORY_ID });
        },
      ],
      [
        Product,
        "find",
        (filter) => {
          productFilterSeen = filter;
          return mockQuery([{ _id: PRODUCT_ID }], productFindCapture);
        },
      ],
      [
        Inventory,
        "find",
        (filter) => {
          inventoryFindCalls += 1;
          inventoryFilter = filter;
          return mockQuery([inventoryDoc()], findCapture);
        },
      ],
      [Inventory, "countDocuments", async () => 1],
    ],
    async () => {
      const filtered = await request(
        baseUrl,
        "/api/inventory?search=ROG&category=gaming-laptops&stockStatus=in_stock",
        { token: ADMIN_TOKEN },
      );
      assert.equal(filtered.status, 200);
      assert.equal(filtered.json.data.length, 1);
    },
  );

  assert.deepEqual(categoryLookup, { slug: "gaming-laptops" });
  assert.equal(String(productFilterSeen.category), String(CATEGORY_ID));
  assert.equal(productFilterSeen.$or.length, 3);
  assert.ok(productFilterSeen.$or[0].name.test("ASUS ROG Strix"));
  assert.ok(!productFilterSeen.$or[0].name.test("Dell Latitude"));
  assert.equal(inventoryFindCalls, 1);
  assert.deepEqual(inventoryFilter.product, { $in: [PRODUCT_ID] });
  assert.deepEqual(inventoryFilter.$expr, {
    $gt: ["$quantity", "$lowStockThreshold"],
  });

  // No matching products short-circuits without querying inventory.
  let listCalled = false;
  await withAdminAuth(
    Admin,
    [
      [Product, "find", () => mockQuery([])],
      [
        Inventory,
        "find",
        () => {
          listCalled = true;
          return mockQuery([]);
        },
      ],
    ],
    async () => {
      const empty = await request(baseUrl, "/api/inventory?search=zzz-no-match", {
        token: ADMIN_TOKEN,
      });
      assert.equal(empty.status, 200);
      assert.deepEqual(empty.json.data, []);
      assert.equal(empty.json.pagination.total, 0);
    },
  );
  assert.equal(listCalled, false);
});

test("GET /api/inventory rejects invalid query parameters", async () => {
  const invalidQueries = [
    "stockStatus=unknown",
    "sort=random",
    "page=0",
    "limit=500",
    "category=not%20valid!",
    "search=" + "a".repeat(101),
    "stockStatus=low_stock&stockStatus=out_of_stock",
  ];

  await withAdminAuth(Admin, [], async () => {
    for (const query of invalidQueries) {
      const result = await request(baseUrl, `/api/inventory?${query}`, {
        token: ADMIN_TOKEN,
      });
      assert.equal(result.status, 400, query);
      assert.equal(result.json.success, false);
      assert.ok(Array.isArray(result.json.errors));
    }
  });
});

test("GET /api/inventory/:productId validates ids and handles missing records", async () => {
  await withAdminAuth(Admin, [], async () => {
    const invalid = await request(baseUrl, "/api/inventory/not-an-id", {
      token: ADMIN_TOKEN,
    });
    assert.equal(invalid.status, 400);
    assert.equal(invalid.json.message, "Invalid identifier.");

    let inventoryQueried = false;
    await withPatches(
      [
        [
          Inventory,
          "findOne",
          () => {
            inventoryQueried = true;
            return mockQuery(null);
          },
        ],
        [Product, "exists", async () => null],
      ],
      async () => {
        const missingProduct = await request(
          baseUrl,
          `/api/inventory/${PRODUCT_ID}`,
          { token: ADMIN_TOKEN },
        );
        assert.equal(missingProduct.status, 404);
        assert.equal(missingProduct.json.message, "Product not found.");
      },
    );
    assert.equal(inventoryQueried, true);

    await withPatches(
      [
        [Inventory, "findOne", () => mockQuery(null)],
        [Product, "exists", async () => ({ _id: PRODUCT_ID })],
      ],
      async () => {
        const missingInventory = await request(
          baseUrl,
          `/api/inventory/${PRODUCT_ID}`,
          { token: ADMIN_TOKEN },
        );
        assert.equal(missingInventory.status, 404);
        assert.equal(
          missingInventory.json.message,
          "Inventory record not found for this product.",
        );
      },
    );

    const findCapture = {};
    await withPatches(
      [
        [
          Inventory,
          "findOne",
          (filter) => {
            findCapture.filter = filter;
            return mockQuery(inventoryDoc(), findCapture);
          },
        ],
      ],
      async () => {
        const found = await request(
          baseUrl,
          `/api/inventory/${PRODUCT_ID}`,
          { token: ADMIN_TOKEN },
        );
        assert.equal(found.status, 200);
        assert.equal(found.json.message, "Inventory retrieved successfully");
        assert.equal(found.json.data.id, String(INVENTORY_ID));
        assert.equal(found.json.data.quantity, 10);
        assert.equal(found.json.data.stockStatus, "in_stock");
      },
    );
    assert.deepEqual(findCapture.filter, { product: String(PRODUCT_ID) });
  });
});

test("PATCH /api/inventory/:productId/adjust increases stock atomically", async () => {
  let call;

  await withAdminAuth(
    Admin,
    [
      [Product, "exists", async () => ({ _id: PRODUCT_ID })],
      [
        Inventory,
        "findOneAndUpdate",
        (...args) => {
          call = args;
          return mockQuery(inventoryDoc({ quantity: 15 }));
        },
      ],
    ],
    async () => {
      const result = await request(
        baseUrl,
        `/api/inventory/${PRODUCT_ID}/adjust`,
        {
          method: "PATCH",
          token: ADMIN_TOKEN,
          body: { action: "Increase", amount: 5 },
        },
      );

      assert.equal(result.status, 200);
      assert.equal(result.json.message, "Stock adjusted successfully.");
      assert.equal(result.json.data.quantity, 15);
      assert.equal(result.json.data.stockStatus, "in_stock");
    },
  );

  assert.deepEqual(call[0], { product: String(PRODUCT_ID) });
  assert.deepEqual(call[1], { $inc: { quantity: 5 } });
  assert.deepEqual(call[2], {
    returnDocument: "after",
    runValidators: true,
    upsert: true,
    setDefaultsOnInsert: true,
  });
});

test("PATCH /api/inventory/:productId/adjust decreases stock and rejects overdraws", async () => {
  let call;

  await withAdminAuth(
    Admin,
    [
      [Product, "exists", async () => ({ _id: PRODUCT_ID })],
      [
        Inventory,
        "findOneAndUpdate",
        (...args) => {
          call = args;
          return mockQuery(inventoryDoc({ quantity: 5 }));
        },
      ],
    ],
    async () => {
      const result = await request(
        baseUrl,
        `/api/inventory/${PRODUCT_ID}/adjust`,
        {
          method: "PATCH",
          token: ADMIN_TOKEN,
          body: { action: "decrease", amount: 5 },
        },
      );

      assert.equal(result.status, 200);
      assert.equal(result.json.data.quantity, 5);
    },
  );

  assert.deepEqual(call[0], {
    product: String(PRODUCT_ID),
    quantity: { $gte: 5 },
  });
  assert.deepEqual(call[1], { $inc: { quantity: -5 } });
  assert.deepEqual(call[2], { returnDocument: "after", runValidators: true });

  // Insufficient stock: guarded update matches nothing, current stock is read.
  let searched;
  await withAdminAuth(
    Admin,
    [
      [Product, "exists", async () => ({ _id: PRODUCT_ID })],
      [Inventory, "findOneAndUpdate", () => mockQuery(null)],
      [
        Inventory,
        "findOne",
        (filter) => {
          searched = filter;
          return mockQuery({ quantity: 2 });
        },
      ],
    ],
    async () => {
      const result = await request(
        baseUrl,
        `/api/inventory/${PRODUCT_ID}/adjust`,
        {
          method: "PATCH",
          token: ADMIN_TOKEN,
          body: { action: "decrease", amount: 10 },
        },
      );
      assert.equal(result.status, 409);
      assert.equal(result.json.success, false);
      assert.equal(
        result.json.message,
        "Insufficient stock. Only 2 unit(s) available.",
      );
    },
  );
  assert.deepEqual(searched, { product: String(PRODUCT_ID) });

  // Missing inventory record behaves as zero stock.
  await withAdminAuth(
    Admin,
    [
      [Product, "exists", async () => ({ _id: PRODUCT_ID })],
      [Inventory, "findOneAndUpdate", () => mockQuery(null)],
      [Inventory, "findOne", () => mockQuery(null)],
    ],
    async () => {
      const result = await request(
        baseUrl,
        `/api/inventory/${PRODUCT_ID}/adjust`,
        {
          method: "PATCH",
          token: ADMIN_TOKEN,
          body: { action: "decrease", amount: 1 },
        },
      );
      assert.equal(result.status, 409);
      assert.equal(
        result.json.message,
        "Insufficient stock. Only 0 unit(s) available.",
      );
    },
  );
});

test("PATCH /api/inventory/:productId/adjust supports setting absolute stock", async () => {
  let call;

  await withAdminAuth(
    Admin,
    [
      [Product, "exists", async () => ({ _id: PRODUCT_ID })],
      [
        Inventory,
        "findOneAndUpdate",
        (...args) => {
          call = args;
          return mockQuery(inventoryDoc({ quantity: 0 }));
        },
      ],
    ],
    async () => {
      const result = await request(
        baseUrl,
        `/api/inventory/${PRODUCT_ID}/adjust`,
        {
          method: "PATCH",
          token: ADMIN_TOKEN,
          body: { action: "set", amount: 0 },
        },
      );

      assert.equal(result.status, 200);
      assert.equal(result.json.data.quantity, 0);
      assert.equal(result.json.data.isOutOfStock, true);
      assert.equal(result.json.data.stockStatus, "out_of_stock");
    },
  );

  assert.deepEqual(call[0], { product: String(PRODUCT_ID) });
  assert.deepEqual(call[1], { $set: { quantity: 0 } });
  assert.equal(call[2].upsert, true);
});

test("PATCH /api/inventory/:productId/adjust rejects invalid changes", async () => {
  let productLookedUp = false;

  await withAdminAuth(
    Admin,
    [
      [
        Product,
        "exists",
        async () => {
          productLookedUp = true;
          return { _id: PRODUCT_ID };
        },
      ],
    ],
    async () => {
      const cases = [
        {
          body: {},
          expected: [
            "Adjustment action is required (increase, decrease, or set).",
            "Adjustment amount is required.",
          ],
        },
        {
          body: { action: "add", amount: 5 },
          expected: ["Adjustment action must be increase, decrease, or set."],
        },
        {
          body: { action: "increase", amount: 0 },
          expected: ["Adjustment amount must be greater than 0."],
        },
        {
          body: { action: "decrease", amount: -3 },
          expected: ["Adjustment amount must be greater than 0."],
        },
        {
          body: { action: "increase", amount: 2.5 },
          expected: ["Adjustment amount must be a whole number."],
        },
        {
          body: { action: "increase", amount: "5" },
          expected: ["Adjustment amount must be a whole number."],
        },
        {
          body: { action: "set", amount: -1 },
          expected: ["Stock quantity cannot be negative."],
        },
        {
          body: { action: "increase" },
          expected: ["Adjustment amount is required."],
        },
      ];

      for (const { body, expected } of cases) {
        const result = await request(
          baseUrl,
          `/api/inventory/${PRODUCT_ID}/adjust`,
          { method: "PATCH", token: ADMIN_TOKEN, body },
        );
        assert.equal(result.status, 400, JSON.stringify(body));
        assert.equal(result.json.message, "Validation failed.");
        for (const message of expected) {
          assert.ok(
            result.json.errors.includes(message),
            `${JSON.stringify(body)} -> ${result.json.errors.join(" | ")}`,
          );
        }
      }
    },
  );

  assert.equal(productLookedUp, false);

  await withAdminAuth(
    Admin,
    [[Product, "exists", async () => null]],
    async () => {
      const missing = await request(
        baseUrl,
        `/api/inventory/${PRODUCT_ID}/adjust`,
        {
          method: "PATCH",
          token: ADMIN_TOKEN,
          body: { action: "increase", amount: 1 },
        },
      );
      assert.equal(missing.status, 404);
      assert.equal(missing.json.message, "Product not found.");
    },
  );
});

test("PATCH /api/inventory/:productId sets quantity and low-stock threshold", async () => {
  let call;

  await withAdminAuth(
    Admin,
    [
      [Product, "exists", async () => ({ _id: PRODUCT_ID })],
      [
        Inventory,
        "findOneAndUpdate",
        (...args) => {
          call = args;
          return mockQuery(
            inventoryDoc({ quantity: 3, lowStockThreshold: 5 }),
          );
        },
      ],
    ],
    async () => {
      const result = await request(baseUrl, `/api/inventory/${PRODUCT_ID}`, {
        method: "PATCH",
        token: ADMIN_TOKEN,
        body: { quantity: 3, lowStockThreshold: 5 },
      });

      assert.equal(result.status, 200);
      assert.equal(result.json.message, "Inventory updated successfully.");
      assert.equal(result.json.data.quantity, 3);
      assert.equal(result.json.data.lowStockThreshold, 5);
      assert.equal(result.json.data.isLowStock, true);
      assert.equal(result.json.data.isOutOfStock, false);
      assert.equal(result.json.data.stockStatus, "low_stock");
    },
  );

  assert.deepEqual(call[0], { product: String(PRODUCT_ID) });
  assert.deepEqual(call[1], {
    $set: { quantity: 3, lowStockThreshold: 5 },
  });
  assert.deepEqual(call[2], {
    returnDocument: "after",
    runValidators: true,
    upsert: true,
    setDefaultsOnInsert: true,
  });

  await withAdminAuth(Admin, [], async () => {
    const cases = [
      { body: {}, expected: "Provide quantity and/or lowStockThreshold to update inventory." },
      { body: { quantity: -1 } },
      { body: { quantity: 1.5 } },
      { body: { quantity: "3" } },
      { body: { lowStockThreshold: -2 } },
      { body: { lowStockThreshold: 2.5 } },
      { body: { quantity: 5, lowStockThreshold: -1 } },
    ];

    for (const { body, expected } of cases) {
      const result = await request(baseUrl, `/api/inventory/${PRODUCT_ID}`, {
        method: "PATCH",
        token: ADMIN_TOKEN,
        body,
      });
      assert.equal(result.status, 400, JSON.stringify(body));
      assert.equal(result.json.message, "Validation failed.");
      assert.ok(Array.isArray(result.json.errors) && result.json.errors.length > 0);
      if (expected) assert.ok(result.json.errors.includes(expected));
    }
  });

  await withAdminAuth(
    Admin,
    [[Product, "exists", async () => null]],
    async () => {
      const missing = await request(baseUrl, `/api/inventory/${PRODUCT_ID}`, {
        method: "PATCH",
        token: ADMIN_TOKEN,
        body: { quantity: 5 },
      });
      assert.equal(missing.status, 404);
      assert.equal(missing.json.message, "Product not found.");
    },
  );
});
