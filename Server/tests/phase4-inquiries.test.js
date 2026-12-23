const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");

const {
  ADMIN_TOKEN,
  INQUIRY_ID,
  NOW,
  PRODUCT_ID,
  closeListening,
  inquiryDoc,
  mockQuery,
  request,
  setTestEnv,
  startListening,
  validInquiryBody,
  withAdminAuth,
  withPatches,
} = require("./helpers/phase4TestUtils");

setTestEnv();

const { app } = require("../server");
const Admin = require("../models/Admin");
const Inquiry = require("../models/Inquiry");
const Product = require("../models/Product");

let httpServer;
let baseUrl;

before(async () => {
  ({ server: httpServer, baseUrl } = await startListening(app));
});

after(async () => {
  await closeListening(httpServer);
});

test("POST /api/inquiries accepts a public product inquiry and ignores admin fields", async () => {
  let createdDocument;
  let productFilter;

  await withPatches(
    [
      [
        Product,
        "exists",
        async (filter) => {
          productFilter = filter;
          return { _id: PRODUCT_ID };
        },
      ],
      [
        Inquiry,
        "create",
        async (document) => {
          createdDocument = document;
          return {
            _id: INQUIRY_ID,
            ...document,
            createdAt: NOW,
            updatedAt: NOW,
          };
        },
      ],
    ],
    async () => {
      const result = await request(baseUrl, "/api/inquiries", {
        method: "POST",
        body: validInquiryBody({
          customerName: "  Ali Raza  ",
          email: " ALI@Example.com ",
          phone: "+92 300 1234567",
          inquiryType: "wholesale",
          product: String(PRODUCT_ID),
          subject: "  Bulk order for office  ",
          message: "  I need 20 laptops for my office in Lahore.  ",
          status: "Resolved",
          isRead: true,
          adminId: "injected-admin-id",
          role: "admin",
        }),
      });

      assert.equal(result.status, 201);
      assert.equal(result.json.success, true);
      assert.equal(result.json.message, "Inquiry submitted successfully.");
      assert.deepEqual(result.json.data, {
        id: String(INQUIRY_ID),
        inquiryType: "Wholesale",
        status: "New",
        createdAt: NOW.toISOString(),
      });
      assert.equal("email" in result.json.data, false);
      assert.equal("phone" in result.json.data, false);
      assert.equal("message" in result.json.data, false);
      assert.ok(!result.text.includes("ali@example.com"));
      assert.ok(!result.text.includes("I need 20 laptops"));
    },
  );

  assert.deepEqual(productFilter, {
    _id: String(PRODUCT_ID),
    status: "Active",
  });
  assert.equal(createdDocument.customerName, "Ali Raza");
  assert.equal(createdDocument.email, "ali@example.com");
  assert.equal(createdDocument.inquiryType, "Wholesale");
  assert.equal(createdDocument.subject, "Bulk order for office");
  assert.equal(
    createdDocument.message,
    "I need 20 laptops for my office in Lahore.",
  );
  assert.equal(createdDocument.product, String(PRODUCT_ID));
  assert.equal(createdDocument.status, "New");
  assert.equal(createdDocument.isRead, false);
  assert.equal("adminId" in createdDocument, false);
  assert.equal("role" in createdDocument, false);
});

test("POST /api/inquiries defaults to a general inquiry without a product", async () => {
  let createdDocument;
  let productLookedUp = false;

  await withPatches(
    [
      [
        Product,
        "exists",
        async () => {
          productLookedUp = true;
          return null;
        },
      ],
      [
        Inquiry,
        "create",
        async (document) => {
          createdDocument = document;
          return { _id: INQUIRY_ID, ...document, createdAt: NOW };
        },
      ],
    ],
    async () => {
      const body = validInquiryBody({ inquiryType: undefined, product: undefined });
      const result = await request(baseUrl, "/api/inquiries", {
        method: "POST",
        body,
      });
      assert.equal(result.status, 201);
      assert.equal(result.json.data.inquiryType, "General");
      assert.equal(result.json.data.status, "New");
    },
  );

  assert.equal(productLookedUp, false);
  assert.equal(createdDocument.inquiryType, "General");
  assert.equal(createdDocument.product, null);
});

test("POST /api/inquiries rejects invalid submissions", async () => {
  let createCalled = false;

  await withPatches(
    [
      [
        Inquiry,
        "create",
        async () => {
          createCalled = true;
          return {};
        },
      ],
    ],
    async () => {
      const invalidCases = [
        {
          body: {},
          expected: [
            "Customer name is required.",
            "Email is required.",
            "Phone number is required.",
            "Subject is required.",
            "Message is required.",
          ],
        },
        {
          body: validInquiryBody({ email: "not-an-email" }),
          expected: ["A valid email address is required."],
        },
        {
          body: validInquiryBody({ phone: "abc" }),
          expected: ["A valid phone number is required."],
        },
        {
          body: validInquiryBody({ phone: "12345" }),
          expected: ["A valid phone number is required."],
        },
        {
          body: validInquiryBody({ inquiryType: "Complaint" }),
          expected: ["Inquiry type must be one of: Product, Wholesale, General."],
        },
        {
          body: validInquiryBody({ product: "not-an-object-id" }),
          expected: ["Product reference must be a valid product id."],
        },
        {
          body: validInquiryBody({ product: { $ne: null } }),
          expected: ["Product reference must be a valid product id."],
        },
        {
          body: validInquiryBody({ message: "Too short" }),
          expected: ["Message must be at least 10 characters."],
        },
        {
          body: validInquiryBody({ message: "x".repeat(2001) }),
          expected: ["Message must be 2000 characters or fewer."],
        },
        {
          body: validInquiryBody({ subject: "x".repeat(151) }),
          expected: ["Subject must be 150 characters or fewer."],
        },
        {
          body: {
            customerName: { $gt: "" },
            email: ["a@b.com"],
            phone: 1234567890,
            subject: "Hello there",
            message: "This message is long enough to pass the length rule.",
          },
          expected: [
            "Customer name is required.",
            "Email is required.",
            "Phone number is required.",
          ],
        },
      ];

      for (const { body, expected } of invalidCases) {
        const result = await request(baseUrl, "/api/inquiries", {
          method: "POST",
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
    },
  );

  assert.equal(createCalled, false);

  // Valid shape, but the referenced product does not exist / is not active.
  await withPatches(
    [
      [Product, "exists", async () => null],
      [
        Inquiry,
        "create",
        async () => {
          createCalled = true;
          return {};
        },
      ],
    ],
    async () => {
      const result = await request(baseUrl, "/api/inquiries", {
        method: "POST",
        body: validInquiryBody({ product: String(PRODUCT_ID) }),
      });
      assert.equal(result.status, 400);
      assert.equal(result.json.message, "Selected product is not available.");
    },
  );

  assert.equal(createCalled, false);
});

test("GET /api/inquiries requires admin auth and supports filters and pagination", async () => {
  const missing = await request(baseUrl, "/api/inquiries");
  assert.equal(missing.status, 401);
  assert.equal(missing.json.message, "Authentication required.");

  const invalid = await request(baseUrl, "/api/inquiries", {
    token: "invalid.token.here",
  });
  assert.equal(invalid.status, 401);
  assert.equal(invalid.json.message, "Invalid authentication token.");

  const capture = {};
  let countFilter;

  await withAdminAuth(
    Admin,
    [
      [
        Inquiry,
        "find",
        (filter) => {
          capture.filter = filter;
          return mockQuery([inquiryDoc()], capture);
        },
      ],
      [
        Inquiry,
        "countDocuments",
        async (filter) => {
          countFilter = filter;
          return 30;
        },
      ],
    ],
    async () => {
      const result = await request(
        baseUrl,
        `/api/inquiries?search=ali&status=In%20Progress&inquiryType=Wholesale&isRead=false&product=${PRODUCT_ID}&sort=oldest&page=2&limit=5`,
        { token: ADMIN_TOKEN },
      );

      assert.equal(result.status, 200);
      assert.equal(result.json.success, true);
      assert.equal(result.json.message, "Inquiries retrieved successfully");
      assert.equal(result.response.headers.get("cache-control"), "no-store");
      assert.deepEqual(result.json.pagination, {
        page: 2,
        limit: 5,
        total: 30,
        totalPages: 6,
      });

      const inquiry = result.json.data[0];
      assert.equal(inquiry.id, String(INQUIRY_ID));
      assert.equal(inquiry.email, "ali@example.com");
      assert.equal(inquiry.phone, "+92 300 1234567");
      assert.deepEqual(inquiry.product, {
        id: String(PRODUCT_ID),
        name: "ASUS ROG Strix G16",
        slug: "asus-rog-strix-g16",
        sku: "LZ-ROG-G16",
      });
    },
  );

  assert.equal(capture.filter.status, "In Progress");
  assert.equal(capture.filter.inquiryType, "Wholesale");
  assert.equal(capture.filter.isRead, false);
  assert.equal(capture.filter.product, String(PRODUCT_ID));
  assert.equal(capture.filter.$or.length, 9);
  assert.ok(capture.filter.$or[0].customerName.test("Ali Raza"));
  assert.ok(!capture.filter.$or[0].customerName.test("Someone Else"));
  assert.deepEqual(countFilter, capture.filter);
  assert.deepEqual(capture.sort, [{ createdAt: 1, _id: 1 }]);
  assert.deepEqual(capture.skip, [5]);
  assert.deepEqual(capture.limit, [5]);
  assert.deepEqual(capture.populate[0], "product");
});

test("GET /api/inquiries rejects invalid query parameters", async () => {
  await withAdminAuth(Admin, [], async () => {
    const invalidQueries = [
      "status=Closed",
      "inquiryType=Complaint",
      "isRead=maybe",
      "product=not-an-id",
      "sort=random",
      "page=0",
      "limit=1000",
      `status=${encodeURIComponent("New")}&status=${encodeURIComponent("Resolved")}`,
      "search=" + "a".repeat(101),
    ];

    for (const query of invalidQueries) {
      const result = await request(baseUrl, `/api/inquiries?${query}`, {
        token: ADMIN_TOKEN,
      });
      assert.equal(result.status, 400, query);
      assert.equal(result.json.success, false);
      assert.equal(result.json.message, "Validation failed.");
      assert.ok(Array.isArray(result.json.errors));
    }
  });
});

test("GET /api/inquiries/:id is admin-only and validates the identifier", async () => {
  const noAuth = await request(baseUrl, `/api/inquiries/${INQUIRY_ID}`);
  assert.equal(noAuth.status, 401);

  await withAdminAuth(
    Admin,
    [[Inquiry, "findById", () => mockQuery(inquiryDoc())]],
    async () => {
      const invalid = await request(baseUrl, "/api/inquiries/not-an-id", {
        token: ADMIN_TOKEN,
      });
      assert.equal(invalid.status, 400);
      assert.equal(invalid.json.message, "Invalid identifier.");

      const found = await request(baseUrl, `/api/inquiries/${INQUIRY_ID}`, {
        token: ADMIN_TOKEN,
      });
      assert.equal(found.status, 200);
      assert.equal(found.json.message, "Inquiry retrieved successfully");
      assert.equal(found.json.data.id, String(INQUIRY_ID));
      assert.equal(found.json.data.status, "New");
    },
  );

  await withAdminAuth(
    Admin,
    [[Inquiry, "findById", () => mockQuery(null)]],
    async () => {
      const missing = await request(baseUrl, `/api/inquiries/${INQUIRY_ID}`, {
        token: ADMIN_TOKEN,
      });
      assert.equal(missing.status, 404);
      assert.equal(missing.json.message, "Inquiry not found.");
    },
  );
});

test("PATCH /api/inquiries/:id/status updates status and validates input", async () => {
  const noAuth = await request(
    baseUrl,
    `/api/inquiries/${INQUIRY_ID}/status`,
    { method: "PATCH", body: { status: "Resolved" } },
  );
  assert.equal(noAuth.status, 401);

  let updateCall;

  await withAdminAuth(
    Admin,
    [
      [
        Inquiry,
        "findByIdAndUpdate",
        (...args) => {
          updateCall = args;
          return mockQuery(inquiryDoc({ status: "Resolved" }));
        },
      ],
    ],
    async () => {
      const invalidId = await request(baseUrl, "/api/inquiries/not-an-id/status", {
        method: "PATCH",
        token: ADMIN_TOKEN,
        body: { status: "Resolved" },
      });
      assert.equal(invalidId.status, 400);
      assert.equal(invalidId.json.message, "Invalid identifier.");

      const missingStatus = await request(
        baseUrl,
        `/api/inquiries/${INQUIRY_ID}/status`,
        { method: "PATCH", token: ADMIN_TOKEN, body: {} },
      );
      assert.equal(missingStatus.status, 400);
      assert.ok(missingStatus.json.errors.includes("Status is required."));

      const badStatus = await request(
        baseUrl,
        `/api/inquiries/${INQUIRY_ID}/status`,
        { method: "PATCH", token: ADMIN_TOKEN, body: { status: "Closed" } },
      );
      assert.equal(badStatus.status, 400);
      assert.ok(
        badStatus.json.errors.includes(
          "Status must be one of: New, In Progress, Resolved.",
        ),
      );

      const success = await request(
        baseUrl,
        `/api/inquiries/${INQUIRY_ID}/status`,
        {
          method: "PATCH",
          token: ADMIN_TOKEN,
          body: { status: "Resolved", isRead: false, customerName: "Hacker" },
        },
      );
      assert.equal(success.status, 200);
      assert.equal(success.json.message, "Inquiry status updated successfully.");
      assert.equal(success.json.data.status, "Resolved");
    },
  );

  assert.equal(updateCall[0], String(INQUIRY_ID));
  assert.deepEqual(updateCall[1], { $set: { status: "Resolved" } });
  assert.deepEqual(updateCall[2], { returnDocument: "after", runValidators: true });

  updateCall = undefined;
  await withAdminAuth(
    Admin,
    [[Inquiry, "findByIdAndUpdate", () => mockQuery(null)]],
    async () => {
      const missing = await request(
        baseUrl,
        `/api/inquiries/${INQUIRY_ID}/status`,
        { method: "PATCH", token: ADMIN_TOKEN, body: { status: "Resolved" } },
      );
      assert.equal(missing.status, 404);
      assert.equal(missing.json.message, "Inquiry not found.");
    },
  );
});

test("PATCH /api/inquiries/:id/read marks inquiries read or unread", async () => {
  const noAuth = await request(baseUrl, `/api/inquiries/${INQUIRY_ID}/read`, {
    method: "PATCH",
    body: {},
  });
  assert.equal(noAuth.status, 401);

  const calls = [];
  await withAdminAuth(
    Admin,
    [
      [
        Inquiry,
        "findByIdAndUpdate",
        (...args) => {
          calls.push(args);
          const isRead = args[1].$set.isRead;
          return mockQuery(inquiryDoc({ isRead }));
        },
      ],
    ],
    async () => {
      // No body defaults to marking as read.
      const markedRead = await request(
        baseUrl,
        `/api/inquiries/${INQUIRY_ID}/read`,
        { method: "PATCH", token: ADMIN_TOKEN },
      );
      assert.equal(markedRead.status, 200);
      assert.equal(
        markedRead.json.message,
        "Inquiry read status updated successfully.",
      );
      assert.equal(markedRead.json.data.isRead, true);

      const markedUnread = await request(
        baseUrl,
        `/api/inquiries/${INQUIRY_ID}/read`,
        { method: "PATCH", token: ADMIN_TOKEN, body: { isRead: false } },
      );
      assert.equal(markedUnread.status, 200);
      assert.equal(markedUnread.json.data.isRead, false);

      const invalid = await request(
        baseUrl,
        `/api/inquiries/${INQUIRY_ID}/read`,
        { method: "PATCH", token: ADMIN_TOKEN, body: { isRead: "yes" } },
      );
      assert.equal(invalid.status, 400);
      assert.ok(invalid.json.errors.includes("isRead must be true or false."));

      const badId = await request(baseUrl, "/api/inquiries/bad-id/read", {
        method: "PATCH",
        token: ADMIN_TOKEN,
        body: { isRead: true },
      });
      assert.equal(badId.status, 400);
      assert.equal(badId.json.message, "Invalid identifier.");
    },
  );

  assert.equal(calls.length, 2);
  assert.deepEqual(calls[0], [
    String(INQUIRY_ID),
    { $set: { isRead: true } },
    { returnDocument: "after", runValidators: true },
  ]);
  assert.deepEqual(calls[1][1], { $set: { isRead: false } });

  await withAdminAuth(
    Admin,
    [[Inquiry, "findByIdAndUpdate", () => mockQuery(null)]],
    async () => {
      const missing = await request(
        baseUrl,
        `/api/inquiries/${INQUIRY_ID}/read`,
        { method: "PATCH", token: ADMIN_TOKEN, body: { isRead: true } },
      );
      assert.equal(missing.status, 404);
      assert.equal(missing.json.message, "Inquiry not found.");
    },
  );
});

test("DELETE /api/inquiries/:id is admin-only and validates ids", async () => {
  const noAuth = await request(baseUrl, `/api/inquiries/${INQUIRY_ID}`, {
    method: "DELETE",
  });
  assert.equal(noAuth.status, 401);

  let deletedId;

  await withAdminAuth(
    Admin,
    [
      [
        Inquiry,
        "findByIdAndDelete",
        (id) => {
          deletedId = id;
          return mockQuery(inquiryDoc());
        },
      ],
    ],
    async () => {
      const invalid = await request(baseUrl, "/api/inquiries/bad-id", {
        method: "DELETE",
        token: ADMIN_TOKEN,
      });
      assert.equal(invalid.status, 400);
      assert.equal(invalid.json.message, "Invalid identifier.");

      const success = await request(baseUrl, `/api/inquiries/${INQUIRY_ID}`, {
        method: "DELETE",
        token: ADMIN_TOKEN,
      });
      assert.equal(success.status, 200);
      assert.equal(success.json.message, "Inquiry deleted successfully.");
      assert.deepEqual(success.json.data, { id: String(INQUIRY_ID) });
    },
  );

  assert.equal(deletedId, String(INQUIRY_ID));

  await withAdminAuth(
    Admin,
    [[Inquiry, "findByIdAndDelete", () => mockQuery(null)]],
    async () => {
      const missing = await request(baseUrl, `/api/inquiries/${INQUIRY_ID}`, {
        method: "DELETE",
        token: ADMIN_TOKEN,
      });
      assert.equal(missing.status, 404);
      assert.equal(missing.json.message, "Inquiry not found.");
    },
  );
});

test("Public inquiry submissions are rate limited", async () => {
  let limited = null;

  for (let attempt = 0; attempt < 40; attempt += 1) {
    const result = await request(baseUrl, "/api/inquiries", {
      method: "POST",
      body: {},
    });
    if (result.status === 429) {
      limited = result;
      break;
    }
    assert.equal(result.status, 400);
  }

  assert.ok(limited, "expected the public inquiry limiter to trigger");
  assert.equal(limited.json.success, false);
  assert.match(limited.json.message, /Too many inquiries submitted/);
  assert.ok(Number(limited.response.headers.get("retry-after")) >= 1);
});
