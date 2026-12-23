const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");

const {
  ADMIN_TOKEN,
  CATEGORY_B_ID,
  CATEGORY_ID,
  NOW,
  categoryDoc,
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
const Category = require("../models/Category");
const Product = require("../models/Product");

let httpServer;
let baseUrl;

before(async () => {
  ({ server: httpServer, baseUrl } = await startListening(app));
});

after(async () => {
  await closeListening(httpServer);
});

test("GET /api/categories returns active categories with product counts", async () => {
  const capture = {};
  let aggregatePipeline;

  const categories = [
    categoryDoc(),
    categoryDoc({
      _id: CATEGORY_B_ID,
      name: "Accessories",
      slug: "accessories",
      type: "Accessory",
    }),
  ];

  await withPatches(
    [
      [
        Category,
        "find",
        (filter) => {
          capture.filter = filter;
          return mockQuery(categories, capture);
        },
      ],
      [
        Product,
        "aggregate",
        async (pipeline) => {
          aggregatePipeline = pipeline;
          return [{ _id: CATEGORY_ID, count: 4 }];
        },
      ],
    ],
    async () => {
      const result = await request(baseUrl, "/api/categories?type=laptop");
      assert.equal(result.status, 200);
      assert.equal(result.json.success, true);
      assert.equal(result.json.message, "Categories retrieved successfully");
      assert.equal(result.json.data.length, 2);
      assert.equal(result.json.data[0].id, String(CATEGORY_ID));
      assert.equal(result.json.data[0].productCount, 4);
      assert.equal(result.json.data[1].productCount, 0);
      assert.equal(result.json.data[0].image.url, "/images/categories/laptops.jpg");
      assert.equal("publicId" in result.json.data[0].image, false);
      assert.equal(result.json.data[0].status, "Active");
    },
  );

  assert.deepEqual(capture.filter, { status: "Active", type: "Laptop" });
  assert.deepEqual(capture.sort, [{ name: 1, _id: 1 }]);
  assert.deepEqual(aggregatePipeline[0], {
    $match: {
      category: { $in: [CATEGORY_ID, CATEGORY_B_ID] },
      status: "Active",
    },
  });

  const invalidType = await request(baseUrl, "/api/categories?type=Tablet");
  assert.equal(invalidType.status, 400);
  assert.equal(invalidType.json.message, "Validation failed.");
});

test("GET /api/categories/:slug returns an active category or 404", async () => {
  const capture = {};
  let countFilter;

  await withPatches(
    [
      [
        Category,
        "findOne",
        (filter) => {
          capture.filter = filter;
          return mockQuery(categoryDoc());
        },
      ],
      [
        Product,
        "countDocuments",
        async (filter) => {
          countFilter = filter;
          return 6;
        },
      ],
    ],
    async () => {
      const result = await request(baseUrl, "/api/categories/gaming-laptops");
      assert.equal(result.status, 200);
      assert.equal(result.json.data.slug, "gaming-laptops");
      assert.equal(result.json.data.productCount, 6);
      assert.equal("publicId" in result.json.data.image, false);
    },
  );

  assert.deepEqual(capture.filter, {
    slug: "gaming-laptops",
    status: "Active",
  });
  assert.deepEqual(countFilter, { category: CATEGORY_ID, status: "Active" });

  await withPatches(
    [[Category, "findOne", () => mockQuery(null)]],
    async () => {
      const missing = await request(baseUrl, "/api/categories/inactive-category");
      assert.equal(missing.status, 404);
      assert.equal(missing.json.message, "Category not found.");
    },
  );

  let queried = false;
  await withPatches(
    [
      [
        Category,
        "findOne",
        () => {
          queried = true;
          return mockQuery(null);
        },
      ],
    ],
    async () => {
      const invalid = await request(baseUrl, "/api/categories/Not%20Valid");
      assert.equal(invalid.status, 404);
    },
  );
  assert.equal(queried, false);
});

test("POST /api/categories creates a category with an automatic slug", async () => {
  let createdDocument;

  const noAuth = await request(baseUrl, "/api/categories", {
    method: "POST",
    body: { name: "Gaming Laptops", type: "Laptop" },
  });
  assert.equal(noAuth.status, 401);

  await withAdminAuth(
    Admin,
    [
      [Category, "exists", async () => null],
      [
        Category,
        "create",
        async (document) => {
          createdDocument = document;
          return {
            _id: CATEGORY_ID,
            ...document,
            createdAt: NOW,
            updatedAt: NOW,
          };
        },
      ],
    ],
    async () => {
      const result = await request(baseUrl, "/api/categories", {
        method: "POST",
        token: ADMIN_TOKEN,
        body: {
          name: "Gaming Laptops!",
          type: "laptop",
          description: "High performance gaming laptops",
          image: { url: "/images/categories/laptops.jpg", alt: "Gaming laptops" },
          status: "inactive",
        },
      });

      assert.equal(result.status, 201);
      assert.equal(result.json.message, "Category created successfully.");
      assert.equal(result.json.success, true);
      assert.equal(result.response.headers.get("cache-control"), "no-store");
      assert.equal(result.json.data.slug, "gaming-laptops");
      assert.equal(result.json.data.type, "Laptop");
      assert.equal(result.json.data.status, "Inactive");
      assert.equal(result.json.data.productCount, 0);
      assert.equal(result.json.data.image.publicId, "");
    },
  );

  assert.equal(createdDocument.slug, "gaming-laptops");
  assert.equal(createdDocument.type, "Laptop");
  assert.equal(createdDocument.status, "Inactive");
  assert.equal(createdDocument.image.url, "/images/categories/laptops.jpg");
});

test("POST /api/categories rejects duplicate slugs and invalid payloads", async () => {
  await withAdminAuth(
    Admin,
    [
      [Category, "exists", async () => ({ _id: CATEGORY_ID })],
      [
        Category,
        "create",
        async () => {
          throw new Error("should not create a duplicate category");
        },
      ],
    ],
    async () => {
      const duplicate = await request(baseUrl, "/api/categories", {
        method: "POST",
        token: ADMIN_TOKEN,
        body: { name: "Gaming Laptops", slug: "gaming-laptops", type: "Laptop" },
      });
      assert.equal(duplicate.status, 409);
      assert.equal(
        duplicate.json.message,
        "A category with this slug already exists.",
      );
    },
  );

  await withAdminAuth(Admin, [], async () => {
    const invalid = await request(baseUrl, "/api/categories", {
      method: "POST",
      token: ADMIN_TOKEN,
      body: {
        name: "",
        type: "Tablet",
        image: { url: "javascript:alert(1)" },
        status: "Hidden",
      },
    });

    assert.equal(invalid.status, 400);
    assert.equal(invalid.json.message, "Validation failed.");
    for (const message of [
      "Category name is required.",
      "Type must be one of: Laptop, Accessory.",
      "Status must be one of: Active, Inactive.",
      "Image URL must be an http(s) URL or a local path starting with /.",
    ]) {
      assert.ok(invalid.json.errors.includes(message), message);
    }
  });
});

test("PUT /api/categories/:id updates a category and regenerates its slug", async () => {
  let updateCall;

  await withAdminAuth(
    Admin,
    [
      [Category, "findById", () => mockQuery(categoryDoc())],
      [Category, "exists", async () => null],
      [
        Category,
        "findByIdAndUpdate",
        (...args) => {
          updateCall = args;
          return mockQuery({
            ...categoryDoc(),
            name: "Gaming Laptops Pro",
            slug: "gaming-laptops-pro",
            status: "Inactive",
          });
        },
      ],
      [Product, "countDocuments", async () => 2],
    ],
    async () => {
      const result = await request(baseUrl, `/api/categories/${CATEGORY_ID}`, {
        method: "PUT",
        token: ADMIN_TOKEN,
        body: { name: "Gaming Laptops Pro", status: "Inactive" },
      });

      assert.equal(result.status, 200);
      assert.equal(result.json.message, "Category updated successfully.");
      assert.equal(result.json.data.slug, "gaming-laptops-pro");
      assert.equal(result.json.data.productCount, 2);
      assert.equal(result.json.data.status, "Inactive");
    },
  );

  assert.equal(updateCall[0], String(CATEGORY_ID));
  assert.equal(updateCall[1].$set.slug, "gaming-laptops-pro");
  assert.equal(updateCall[1].$set.name, "Gaming Laptops Pro");
  assert.equal(updateCall[1].$set.status, "Inactive");
  assert.equal(updateCall[2].returnDocument, "after");
  assert.equal(updateCall[2].runValidators, true);

  await withAdminAuth(
    Admin,
    [
      [Category, "findById", () => mockQuery(categoryDoc())],
      [Category, "exists", async () => ({ _id: CATEGORY_B_ID })],
      [
        Category,
        "findByIdAndUpdate",
        async () => {
          throw new Error("should not update with a duplicate slug");
        },
      ],
    ],
    async () => {
      const duplicate = await request(
        baseUrl,
        `/api/categories/${CATEGORY_ID}`,
        {
          method: "PUT",
          token: ADMIN_TOKEN,
          body: { slug: "accessories" },
        },
      );
      assert.equal(duplicate.status, 409);
      assert.equal(
        duplicate.json.message,
        "A category with this slug already exists.",
      );
    },
  );

  await withAdminAuth(Admin, [], async () => {
    const invalidId = await request(baseUrl, "/api/categories/not-an-id", {
      method: "PUT",
      token: ADMIN_TOKEN,
      body: { name: "Valid Name" },
    });
    assert.equal(invalidId.status, 400);
    assert.equal(invalidId.json.message, "Invalid identifier.");

    const emptyBody = await request(baseUrl, `/api/categories/${CATEGORY_ID}`, {
      method: "PUT",
      token: ADMIN_TOKEN,
      body: {},
    });
    assert.equal(emptyBody.status, 400);
    assert.ok(
      emptyBody.json.errors.includes(
        "At least one category field must be provided for update.",
      ),
    );
  });

  await withAdminAuth(
    Admin,
    [[Category, "findById", () => mockQuery(null)]],
    async () => {
      const missing = await request(baseUrl, `/api/categories/${CATEGORY_ID}`, {
        method: "PUT",
        token: ADMIN_TOKEN,
        body: { name: "Missing Category" },
      });
      assert.equal(missing.status, 404);
      assert.equal(missing.json.message, "Category not found.");
    },
  );
});

test("DELETE /api/categories/:id is blocked while products are assigned", async () => {
  let deleteCalled = false;

  const noAuth = await request(baseUrl, `/api/categories/${CATEGORY_ID}`, {
    method: "DELETE",
  });
  assert.equal(noAuth.status, 401);

  await withAdminAuth(
    Admin,
    [
      [Category, "findById", () => mockQuery(categoryDoc())],
      [Product, "countDocuments", async () => 3],
      [
        Category,
        "deleteOne",
        async () => {
          deleteCalled = true;
          return { deletedCount: 1 };
        },
      ],
    ],
    async () => {
      const blocked = await request(baseUrl, `/api/categories/${CATEGORY_ID}`, {
        method: "DELETE",
        token: ADMIN_TOKEN,
      });
      assert.equal(blocked.status, 409);
      assert.equal(blocked.json.success, false);
      assert.match(blocked.json.message, /products are still assigned/i);
    },
  );

  assert.equal(deleteCalled, false);

  const deletedFilters = [];
  await withAdminAuth(
    Admin,
    [
      [Category, "findById", () => mockQuery(categoryDoc())],
      [Product, "countDocuments", async () => 0],
      [
        Category,
        "deleteOne",
        async (filter) => {
          deletedFilters.push(filter);
          return { deletedCount: 1 };
        },
      ],
    ],
    async () => {
      const success = await request(baseUrl, `/api/categories/${CATEGORY_ID}`, {
        method: "DELETE",
        token: ADMIN_TOKEN,
      });
      assert.equal(success.status, 200);
      assert.equal(success.json.message, "Category deleted successfully.");
      assert.deepEqual(success.json.data, { id: String(CATEGORY_ID) });
    },
  );

  assert.deepEqual(deletedFilters, [{ _id: String(CATEGORY_ID) }]);

  await withAdminAuth(
    Admin,
    [[Category, "findById", () => mockQuery(null)]],
    async () => {
      const missing = await request(baseUrl, `/api/categories/${CATEGORY_ID}`, {
        method: "DELETE",
        token: ADMIN_TOKEN,
      });
      assert.equal(missing.status, 404);
      assert.equal(missing.json.message, "Category not found.");
    },
  );
});

test("Admin category endpoints include inactive categories and require auth", async () => {
  const noAuth = await request(baseUrl, "/api/categories/admin");
  assert.equal(noAuth.status, 401);

  const capture = {};
  let aggregatePipeline;

  await withAdminAuth(
    Admin,
    [
      [
        Category,
        "find",
        (filter) => {
          capture.filter = filter;
          return mockQuery([categoryDoc({ status: "Inactive" })], capture);
        },
      ],
      [
        Product,
        "aggregate",
        async (pipeline) => {
          aggregatePipeline = pipeline;
          return [{ _id: CATEGORY_ID, count: 2 }];
        },
      ],
    ],
    async () => {
      const list = await request(
        baseUrl,
        "/api/categories/admin?status=Inactive&type=Laptop&search=gaming",
        { token: ADMIN_TOKEN },
      );
      assert.equal(list.status, 200);
      assert.equal(list.json.data[0].status, "Inactive");
      assert.equal(list.json.data[0].productCount, 2);
      assert.equal(list.json.data[0].image.publicId, "lz/categories/laptops");
      assert.equal(list.response.headers.get("cache-control"), "no-store");
    },
  );

  assert.equal(capture.filter.status, "Inactive");
  assert.equal(capture.filter.type, "Laptop");
  assert.ok(capture.filter.name.test("Gaming Laptops"));
  assert.ok(!capture.filter.name.test("Accessories"));
  assert.deepEqual(aggregatePipeline[0], {
    $match: { category: { $in: [CATEGORY_ID] } },
  });

  await withAdminAuth(
    Admin,
    [
      [Category, "findById", () => mockQuery(categoryDoc())],
      [Product, "countDocuments", async () => 2],
    ],
    async () => {
      const detail = await request(
        baseUrl,
        `/api/categories/admin/${CATEGORY_ID}`,
        { token: ADMIN_TOKEN },
      );
      assert.equal(detail.status, 200);
      assert.equal(detail.json.data.id, String(CATEGORY_ID));
      assert.equal(detail.json.data.productCount, 2);
      assert.equal(detail.json.data.image.publicId, "lz/categories/laptops");

      const invalid = await request(baseUrl, "/api/categories/admin/not-an-id", {
        token: ADMIN_TOKEN,
      });
      assert.equal(invalid.status, 400);
      assert.equal(invalid.json.message, "Invalid identifier.");
    },
  );

  await withAdminAuth(
    Admin,
    [[Category, "findById", () => mockQuery(null)]],
    async () => {
      const missing = await request(
        baseUrl,
        `/api/categories/admin/${CATEGORY_ID}`,
        { token: ADMIN_TOKEN },
      );
      assert.equal(missing.status, 404);
      assert.equal(missing.json.message, "Category not found.");
    },
  );
});
