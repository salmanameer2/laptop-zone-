const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");

const {
  ADMIN_TOKEN,
  CATEGORY_ID,
  INQUIRY_ID,
  NOW,
  PRODUCT_ID,
  categoryDoc,
  closeListening,
  inquiryDoc,
  mockQuery,
  productDoc,
  request,
  setTestEnv,
  startListening,
  validInquiryBody,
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
const BusinessSettings = require("../models/BusinessSettings");
const ImageCleanupTask = require("../models/ImageCleanupTask");
const {
  computeSaleState,
  toAdminProduct,
  toAdminSettings,
  toPublicProduct,
  toPublicSettings,
  toInquiry,
} = require("../utils/serializers");
const { validateSettingsUpdate } = require("../validators/settingsValidators");
const {
  extractProductFields,
  parseProductListQuery,
  validateProductCreate,
  validateProductUpdate,
} = require("../validators/productValidators");
const {
  parseInquiryListQuery,
  validateInquiryCreate,
  validateInquiryNotesUpdate,
} = require("../validators/inquiryValidators");
const { DEFAULT_SETTINGS } = require("../utils/siteDefaults");

let httpServer;
let baseUrl;

function validSettingsBody(overrides = {}) {
  return {
    businessName: "  Laptop Zone Lahore  ",
    tagline: "  Laptops & More  ",
    description: "  Trusted laptop shop in Lahore.  ",
    phone: "+92 300 1234567",
    whatsapp: "+92 300 1234567",
    email: " HELLO@Example.com ",
    address: {
      line1: " Shop 24, Hall Road ",
      line2: " Near Regal Chowk ",
      city: " Lahore ",
      country: " Pakistan ",
    },
    mapUrl: "https://www.google.com/maps/search/?api=1&query=Hall+Road+Lahore",
    hours: [{ days: " Mon - Sat ", time: " 10:00 AM - 9:00 PM " }],
    socials: {
      facebook: "https://www.facebook.com/laptopzone",
      instagram: "https://www.instagram.com/laptopzone",
      youtube: "",
      x: "",
    },
    footerInfo: {
      about: " Genuine products, honest prices. ",
      note: " Visit our Hall Road store. ",
    },
    siteUrl: "https://laptopzone.pk/",
    ...overrides,
  };
}

function settingsDoc(overrides = {}) {
  return {
    _id: "settings-1",
    key: "business-settings",
    businessName: "Laptop Zone Lahore",
    tagline: "Laptops & More",
    description: "Trusted laptop shop in Lahore.",
    phone: "+92 300 1234567",
    whatsapp: "923001234567",
    email: "hello@example.com",
    address: {
      line1: "Shop 24, Hall Road",
      line2: "Near Regal Chowk",
      city: "Lahore",
      country: "Pakistan",
    },
    mapUrl: "https://www.google.com/maps/search/?api=1&query=Hall+Road+Lahore",
    hours: [{ days: "Mon - Sat", time: "10:00 AM - 9:00 PM" }],
    socials: {
      facebook: "https://www.facebook.com/laptopzone",
      instagram: "https://www.instagram.com/laptopzone",
      youtube: "",
      x: "",
    },
    footerInfo: {
      about: "Genuine products, honest prices.",
      note: "Visit our Hall Road store.",
    },
    siteUrl: "https://laptopzone.pk",
    createdAt: NOW,
    updatedAt: NOW,
    ...overrides,
  };
}

before(async () => {
  ({ server: httpServer, baseUrl } = await startListening(app));
});

after(async () => {
  await closeListening(httpServer);
});

/* =========================================== products, promotions, badges */

test("computeSaleState activates sales only inside the optional date window with a positive price below retail", () => {
  const midWindow = new Date("2026-06-15T12:00:00.000Z");
  const base = {
    retailPrice: 200000,
    salePrice: 150000,
    saleStartDate: new Date("2026-06-01T00:00:00.000Z"),
    saleEndDate: new Date("2026-06-30T23:59:59.000Z"),
  };

  assert.deepEqual(computeSaleState(base, midWindow), {
    saleActive: true,
    salePrice: 150000,
    discountPercent: 25,
  });

  assert.equal(
    computeSaleState(base, new Date("2026-05-31T23:59:59.000Z")).saleActive,
    false,
  );
  assert.equal(
    computeSaleState(base, new Date("2026-07-01T00:00:00.000Z")).saleActive,
    false,
  );

  // End exactly at "now" is still active.
  assert.equal(
    computeSaleState(base, base.saleEndDate).saleActive,
    true,
  );
  // Start exactly at "now" is active.
  assert.equal(
    computeSaleState(base, base.saleStartDate).saleActive,
    true,
  );

  // No dates: always active when the price is valid.
  assert.deepEqual(
    computeSaleState(
      { retailPrice: 100000, salePrice: 80000, saleStartDate: null, saleEndDate: null },
      midWindow,
    ),
    { saleActive: true, salePrice: 80000, discountPercent: 20 },
  );

  for (const invalidSalePrice of [null, undefined, 0, -5, 200000, 250000]) {
    const state = computeSaleState(
      { retailPrice: 200000, salePrice: invalidSalePrice },
      midWindow,
    );
    assert.equal(state.saleActive, false);
    assert.equal(state.discountPercent, 0);
  }
});

test("public product serializer exposes active sale price and hides wholesale price and admin-only fields", () => {
  const now = new Date("2026-06-15T12:00:00.000Z");
  const product = productDoc({
    salePrice: 200000,
    saleStartDate: new Date("2026-06-01T00:00:00.000Z"),
    saleEndDate: new Date("2026-06-30T00:00:00.000Z"),
    badges: ["Hot Deal", "Arbitrary <b>HTML</b>", "Hot Deal", "New Arrival"],
    highlights: ["  RTX 4060 graphics  ", "", "  165Hz display  "],
    featuredOrder: 3,
    specifications: {
      processor: "Core i7",
      ram: "",
      additional: [{ label: "Warranty", value: "1 Year" }],
    },
  });

  const publicProduct = toPublicProduct(product, { now });
  assert.equal(publicProduct.retailPrice, 250000);
  assert.equal(publicProduct.salePrice, 200000);
  assert.equal(publicProduct.saleActive, true);
  assert.equal(publicProduct.discountPercent, 20);
  assert.deepEqual(publicProduct.badges, ["Hot Deal", "New Arrival"]);
  assert.deepEqual(publicProduct.highlights, [
    "RTX 4060 graphics",
    "165Hz display",
  ]);
  assert.equal(publicProduct.specifications.processor, "Core i7");
  assert.equal(publicProduct.specifications.ram, "");
  assert.deepEqual(publicProduct.specifications.additional, [
    { label: "Warranty", value: "1 Year" },
  ]);
  assert.equal(publicProduct.images[0].publicId, undefined);
  assert.equal("publicId" in publicProduct.images[0], false);

  for (const hidden of [
    "wholesalePrice",
    "status",
    "featuredOrder",
    "saleStartDate",
    "saleEndDate",
  ]) {
    assert.equal(hidden in publicProduct, false, `${hidden} must stay private`);
  }

  const adminProduct = toAdminProduct(product, { now });
  assert.equal(adminProduct.wholesalePrice, 230000);
  assert.equal(adminProduct.status, "Active");
  assert.equal(adminProduct.featuredOrder, 3);
  assert.equal(adminProduct.salePrice, 200000);
  assert.equal(adminProduct.saleActive, true);
  assert.equal(adminProduct.discountPercent, 20);
  assert.equal(adminProduct.images[0].publicId, "lz/products/rog-strix-g16");
});

test("public product serializer hides expired and scheduled promotions and omits empty badges", () => {
  const product = productDoc({
    salePrice: 180000,
    saleStartDate: new Date("2026-01-01T00:00:00.000Z"),
    saleEndDate: new Date("2026-01-10T00:00:00.000Z"),
    badges: [],
    highlights: [],
  });

  const expired = toPublicProduct(product, {
    now: new Date("2026-02-01T00:00:00.000Z"),
  });
  assert.equal(expired.saleActive, false);
  assert.equal(expired.salePrice, null);
  assert.equal(expired.discountPercent, 0);
  assert.equal(expired.retailPrice, 250000);
  assert.deepEqual(expired.badges, []);
  assert.deepEqual(expired.highlights, []);

  const future = toPublicProduct(
    productDoc({
      salePrice: 180000,
      saleStartDate: new Date("2026-03-01T00:00:00.000Z"),
      saleEndDate: null,
    }),
    { now: new Date("2026-02-01T00:00:00.000Z") },
  );
  assert.equal(future.saleActive, false);
  assert.equal(future.salePrice, null);

  const adminExpired = toAdminProduct(product, {
    now: new Date("2026-02-01T00:00:00.000Z"),
  });
  assert.equal(adminExpired.salePrice, 180000);
  assert.equal(adminExpired.saleActive, false);
});

test("product validators enforce promotional price and date rules", () => {
  const valid = validateProductCreate(
    validProductBody({
      salePrice: 200000,
      saleStartDate: "2026-06-01T00:00:00.000Z",
      saleEndDate: "2026-06-30T00:00:00.000Z",
    }),
  );
  assert.deepEqual(valid.errors, []);
  assert.equal(valid.value.salePrice, 200000);
  assert.equal(valid.value.saleStartDate.toISOString(), "2026-06-01T00:00:00.000Z");
  assert.equal(valid.value.saleEndDate.toISOString(), "2026-06-30T00:00:00.000Z");

  const cases = [
    {
      body: { salePrice: 250000 },
      expected: "Sale price must be below the retail price.",
    },
    {
      body: { salePrice: 300000 },
      expected: "Sale price must be below the retail price.",
    },
    {
      body: { salePrice: 0 },
      expected: "Sale price must be greater than 0.",
    },
    {
      body: { salePrice: -100 },
      expected: "Sale price must be greater than 0.",
    },
    {
      body: { salePrice: "199999" },
      expected: "Sale price must be a valid number.",
    },
    {
      body: { salePrice: 200000, saleStartDate: "not-a-date" },
      expected: "Sale start date must be a valid date.",
    },
    {
      body: { salePrice: 200000, saleEndDate: "not-a-date" },
      expected: "Sale end date must be a valid date.",
    },
    {
      body: {
        salePrice: 200000,
        saleStartDate: "2026-06-30T00:00:00.000Z",
        saleEndDate: "2026-06-01T00:00:00.000Z",
      },
      expected: "Sale end date must be on or after the sale start date.",
    },
  ];

  for (const { body, expected } of cases) {
    const result = validateProductCreate(validProductBody(body));
    assert.equal(result.value, null);
    assert.ok(
      result.errors.includes(expected),
      `Expected "${expected}" in ${JSON.stringify(result.errors)}`,
    );
  }

  // Equal start and end dates are allowed.
  const sameDay = validateProductCreate(
    validProductBody({
      salePrice: 200000,
      saleStartDate: "2026-06-15T00:00:00.000Z",
      saleEndDate: "2026-06-15T00:00:00.000Z",
    }),
  );
  assert.deepEqual(sameDay.errors, []);

  // Clearing a sale price or date is allowed.
  const cleared = validateProductCreate(
    validProductBody({
      salePrice: null,
      saleStartDate: null,
      saleEndDate: null,
    }),
  );
  assert.deepEqual(cleared.errors, []);
  assert.equal(cleared.value.salePrice, null);
  assert.equal(cleared.value.saleStartDate, null);
  assert.equal(cleared.value.saleEndDate, null);
});

test("product validators restrict badges to the allowlist and sanitize highlights", () => {
  const valid = validateProductCreate(
    validProductBody({
      badges: ["Hot Deal", "New Arrival", "Hot Deal"],
      highlights: [
        "  Up to 16GB RAM  ",
        "",
        "Up to 16GB RAM",
        "512GB SSD storage",
      ],
    }),
  );
  assert.deepEqual(valid.errors, []);
  assert.deepEqual(valid.value.badges, ["Hot Deal", "New Arrival"]);
  assert.deepEqual(valid.value.highlights, [
    "Up to 16GB RAM",
    "512GB SSD storage",
  ]);

  const arbitraryHtml = validateProductCreate(
    validProductBody({ badges: ["<img src=x onerror=alert(1)>"] }),
  );
  assert.equal(arbitraryHtml.value, null);
  assert.ok(
    arbitraryHtml.errors.some((message) =>
      message.startsWith("Badges must be one of:"),
    ),
  );

  const tooManyBadges = validateProductCreate(
    validProductBody({
      badges: ["New Arrival", "Best Seller", "Hot Deal", "Recommended"],
    }),
  );
  assert.equal(tooManyBadges.value, null);
  assert.ok(
    tooManyBadges.errors.includes("At most 3 badges are allowed per product."),
  );

  const nonArrayBadges = validateProductCreate(
    validProductBody({ badges: "Hot Deal" }),
  );
  assert.ok(nonArrayBadges.errors.includes("Badges must be an array."));

  const badHighlights = validateProductCreate(
    validProductBody({
      highlights: ["ok", 42, "x".repeat(61)],
    }),
  );
  assert.equal(badHighlights.value, null);
  assert.ok(badHighlights.errors.includes("Highlight 2 must be a string."));
  assert.ok(
    badHighlights.errors.includes("Each highlight must be 60 characters or fewer."),
  );

  const tooManyHighlights = validateProductCreate(
    validProductBody({
      highlights: Array.from({ length: 7 }, (_, index) => `Highlight ${index + 1}`),
    }),
  );
  assert.ok(
    tooManyHighlights.errors.includes(
      "At most 6 highlights are allowed per product.",
    ),
  );
});

test("product specifications are optional, preserve additional fields, and do not require laptop specs", () => {
  const accessory = validateProductCreate(
    validProductBody({
      name: "USB-C Docking Station",
      slug: "usb-c-docking-station",
      sku: "LZ-DOCK-01",
      type: "Accessory",
      specifications: undefined,
    }),
  );
  assert.deepEqual(accessory.errors, []);
  assert.deepEqual(accessory.value.specifications, {
    processor: "",
    ram: "",
    storage: "",
    graphics: "",
    display: "",
    operatingSystem: "",
    connectivity: "",
    battery: "",
    additional: [],
  });

  const withExtras = validateProductCreate(
    validProductBody({
      specifications: {
        processor: "  Intel Core Ultra 7  ",
        ram: "32GB LPDDR5X",
        operatingSystem: "Windows 11 Pro",
        connectivity: "Wi-Fi 6E, Bluetooth 5.3",
        battery: "72Wh",
        additional: [
          { label: "  Warranty  ", value: "  2 Years  " },
          { label: "Ports", value: "2x Thunderbolt 4, HDMI 2.1" },
        ],
      },
    }),
  );
  assert.deepEqual(withExtras.errors, []);
  assert.equal(withExtras.value.specifications.processor, "Intel Core Ultra 7");
  assert.equal(withExtras.value.specifications.operatingSystem, "Windows 11 Pro");
  assert.equal(withExtras.value.specifications.connectivity, "Wi-Fi 6E, Bluetooth 5.3");
  assert.equal(withExtras.value.specifications.battery, "72Wh");
  assert.deepEqual(withExtras.value.specifications.additional, [
    { label: "Warranty", value: "2 Years" },
    { label: "Ports", value: "2x Thunderbolt 4, HDMI 2.1" },
  ]);

  const badExtra = validateProductCreate(
    validProductBody({
      specifications: {
        additional: [{ label: "Warranty", value: "" }],
      },
    }),
  );
  assert.equal(badExtra.value, null);
  assert.ok(
    badExtra.errors.includes("Additional specification 1 requires a value."),
  );

  const preserved = extractProductFields(
    productDoc({
      salePrice: 200000,
      saleStartDate: new Date("2026-06-01T00:00:00.000Z"),
      saleEndDate: new Date("2026-06-30T00:00:00.000Z"),
      badges: ["Hot Deal"],
      highlights: ["Great battery"],
      featuredOrder: 2,
    }),
  );
  assert.equal(preserved.salePrice, 200000);
  assert.equal(preserved.badges[0], "Hot Deal");
  assert.equal(preserved.highlights[0], "Great battery");
  assert.equal(preserved.featuredOrder, 2);
  assert.equal(preserved.wholesalePrice, 230000);
});

test("product update validation ignores unknown fields and validates featured order", () => {
  const featuredUpdate = validateProductUpdate({
    featured: true,
    featuredOrder: 4,
    badges: ["Best Seller"],
    injected: "ignored",
  });
  assert.deepEqual(featuredUpdate.errors, []);
  assert.deepEqual(featuredUpdate.value, {
    featured: true,
    featuredOrder: 4,
    badges: ["Best Seller"],
  });

  const onlyUnknown = validateProductUpdate({ injected: "ignored" });
  assert.equal(onlyUnknown.value, null);
  assert.ok(
    onlyUnknown.errors.includes(
      "At least one product field must be provided for update.",
    ),
  );

  for (const invalidOrder of [-1, 1.5, 10000, "3"]) {
    const result = validateProductUpdate({ featuredOrder: invalidOrder });
    assert.equal(result.value, null);
    assert.ok(
      result.errors.includes(
        "Featured order must be a whole number between 0 and 9999.",
      ),
    );
  }

  const validOrder = validateProductCreate(
    validProductBody({ featuredOrder: 1 }),
  );
  assert.deepEqual(validOrder.errors, []);
  assert.equal(validOrder.value.featuredOrder, 1);
  assert.equal(
    parseProductListQuery({ featured: "maybe" }).errors[0],
    "featured must be true or false.",
  );
});

test("GET /api/products/featured returns active featured products in featuredOrder and hides wholesale prices", async () => {
  const capture = {};
  let seenFilter;

  await withPatches(
    [
      [
        Product,
        "find",
        (filter) => {
          seenFilter = filter;
          return mockQuery(
            [
              productDoc({
                featured: true,
                featuredOrder: 1,
                salePrice: 200000,
                saleStartDate: null,
                saleEndDate: null,
                badges: ["Hot Deal"],
              }),
            ],
            capture,
          );
        },
      ],
    ],
    async () => {
      const res = await request(baseUrl, "/api/products/featured?limit=4");
      assert.equal(res.status, 200);
      assert.equal(res.json.data.length, 1);
      const item = res.json.data[0];
      assert.equal(item.salePrice, 200000);
      assert.equal(item.retailPrice, 250000);
      assert.equal(item.saleActive, true);
      assert.equal(item.discountPercent, 20);
      assert.deepEqual(item.badges, ["Hot Deal"]);
      assert.equal("wholesalePrice" in item, false);
      assert.ok(!res.text.includes("wholesalePrice"));
    },
  );

  assert.deepEqual(seenFilter, { status: "Active", featured: true });
  assert.deepEqual(capture.sort, [{ featuredOrder: 1, createdAt: -1, _id: -1 }]);
  assert.deepEqual(capture.limit, [4]);
  assert.equal(capture.select[0].includes("wholesalePrice"), false);
});

test("GET /api/products/featured gracefully returns an empty list and validates the limit", async () => {
  await withPatches(
    [[Product, "find", () => mockQuery([])]],
    async () => {
      const empty = await request(baseUrl, "/api/products/featured");
      assert.equal(empty.status, 200);
      assert.deepEqual(empty.json.data, []);
      assert.equal(empty.json.message, "Featured products retrieved successfully");
    },
  );

  for (const limit of ["0", "25", "abc", "-1", "1.5"]) {
    const res = await request(baseUrl, `/api/products/featured?limit=${limit}`);
    assert.equal(res.status, 400, `limit=${limit} should be rejected`);
    assert.ok(
      res.json.errors.some((message) =>
        message.startsWith("limit must be an integer between 1 and 24."),
      ),
    );
  }
});

test("admin product listing supports featured, badge, onSale, and status filters", async () => {
  let seenFilter;
  const capture = {};

  await withAdminAuth(
    Admin,
    [
      [
        Product,
        "find",
        (filter) => {
          seenFilter = filter;
          return mockQuery([], capture);
        },
      ],
      [Product, "countDocuments", async () => 0],
    ],
    async () => {
      const res = await request(
        baseUrl,
        "/api/products/admin?featured=true&badge=Hot%20Deal&onSale=true&status=Active",
        { token: ADMIN_TOKEN },
      );
      assert.equal(res.status, 200);
      assert.deepEqual(res.json.data, []);
    },
  );

  assert.equal(seenFilter.status, "Active");
  assert.equal(seenFilter.featured, true);
  assert.equal(seenFilter.badges, "Hot Deal");
  assert.ok(seenFilter.$expr, "onSale=true should add an $expr check");
  assert.ok(Array.isArray(seenFilter.$expr.$and));

  await withAdminAuth(
    Admin,
    [
      [
        Product,
        "find",
        (filter) => {
          seenFilter = filter;
          return mockQuery([], capture);
        },
      ],
      [Product, "countDocuments", async () => 0],
    ],
    async () => {
      const res = await request(baseUrl, "/api/products/admin?onSale=false", {
        token: ADMIN_TOKEN,
      });
      assert.equal(res.status, 200);
      assert.ok(seenFilter.$expr.$not, "onSale=false should negate the sale check");
    },
  );

  await withAdminAuth(Admin, [], async () => {
    const invalidBadge = await request(
      baseUrl,
      "/api/products/admin?badge=Arbitrary",
      { token: ADMIN_TOKEN },
    );
    assert.equal(invalidBadge.status, 400);
    assert.ok(
      invalidBadge.json.errors.some((message) =>
        message.startsWith("badge must be one of:"),
      ),
    );
  });
});

test("PUT /api/products/:id allows admins to mark and unmark products as featured with ordering", async () => {
  const existing = productDoc({ featured: false, featuredOrder: 0 });

  async function updateProductRequest(body, { token = ADMIN_TOKEN } = {}) {
    let capturedUpdate;
    let updatedDoc;
    let result;

    const patches = [
      [Product, "findById", () => mockQuery(existing)],
      [Category, "exists", async () => ({ _id: CATEGORY_ID })],
      [Product, "exists", async () => null],
      [
        Product,
        "findByIdAndUpdate",
        (_id, update) => {
          capturedUpdate = update;
          updatedDoc = {
            ...existing,
            ...update.$set,
            _id: PRODUCT_ID,
            category: categoryDoc(),
            updatedAt: NOW,
          };
          return mockQuery(updatedDoc);
        },
      ],
    ];

    const run = async () => {
      result = await request(baseUrl, `/api/products/${PRODUCT_ID}`, {
        method: "PUT",
        token,
        body,
      });
    };

    if (token) {
      await withAdminAuth(Admin, patches, run);
    } else {
      await withPatches(patches, run);
    }
    return { result, capturedUpdate };
  }

  const marked = await updateProductRequest({ featured: true, featuredOrder: 2 });
  assert.equal(marked.result.status, 200);
  assert.equal(marked.capturedUpdate.$set.featured, true);
  assert.equal(marked.capturedUpdate.$set.featuredOrder, 2);
  assert.equal(marked.capturedUpdate.$set.status, "Active");
  assert.equal(marked.result.json.data.featured, true);
  assert.equal(marked.result.json.data.featuredOrder, 2);
  assert.equal(marked.result.json.data.wholesalePrice, 230000);

  const unmarked = await updateProductRequest({ featured: false });
  assert.equal(unmarked.result.status, 200);
  assert.equal(unmarked.capturedUpdate.$set.featured, false);
  assert.equal(unmarked.result.json.data.featured, false);
  // Unrelated fields are preserved from the merged stored product.
  assert.equal(unmarked.capturedUpdate.$set.retailPrice, 250000);
  assert.equal(unmarked.capturedUpdate.$set.salePrice, null);

  const unauth = await updateProductRequest(
    { featured: true },
    { token: null },
  );
  assert.equal(unauth.result.status, 401);

  const invalid = await updateProductRequest({ featured: "yes" });
  assert.equal(invalid.result.status, 400);
  assert.ok(
    invalid.result.json.errors.includes("Featured must be true or false."),
  );
});

/* ==================================================== wholesale inquiries */

test("POST /api/inquiries accepts wholesale fields, strips admin fields, and returns a minimal receipt", async () => {
  let createdDocument;

  await withPatches(
    [
      [
        Product,
        "exists",
        async (filter) => {
          assert.deepEqual(filter, {
            _id: String(PRODUCT_ID),
            status: "Active",
          });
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
      const res = await request(baseUrl, "/api/inquiries", {
        method: "POST",
        body: validInquiryBody({
          customerName: "  Bilal Ahmed  ",
          contactPerson: "  Bilal Ahmed  ",
          businessName: "  Bilal Traders (Pvt) Ltd  ",
          email: " BUYER@Example.com ",
          phone: "+92 300 1112223",
          whatsapp: " +92 300 1112223 ",
          inquiryType: "Wholesale",
          product: String(PRODUCT_ID),
          productOfInterest: "  Lenovo ThinkPad T14 Gen 4  ",
          estimatedQuantity: 25,
          subject: "  Bulk quote for office  ",
          message: "  We need 25 ThinkPads for our new office in Lahore.  ",
          internalNotes: "injected note",
          status: "Resolved",
          isRead: true,
        }),
      });

      assert.equal(res.status, 201);
      assert.equal(res.json.success, true);
      assert.deepEqual(res.json.data, {
        id: String(INQUIRY_ID),
        inquiryType: "Wholesale",
        status: "New",
        createdAt: NOW.toISOString(),
      });
      assert.equal("internalNotes" in res.json.data, false);
      assert.equal("businessName" in res.json.data, false);
      assert.equal("estimatedQuantity" in res.json.data, false);
      assert.ok(!res.text.includes("Bilal Traders"));
      assert.ok(!res.text.includes("injected note"));
      assert.ok(!res.text.includes("25 ThinkPads"));
    },
  );

  assert.equal(createdDocument.customerName, "Bilal Ahmed");
  assert.equal(createdDocument.contactPerson, "Bilal Ahmed");
  assert.equal(createdDocument.businessName, "Bilal Traders (Pvt) Ltd");
  assert.equal(createdDocument.email, "buyer@example.com");
  assert.equal(createdDocument.whatsapp, "+92 300 1112223");
  assert.equal(createdDocument.inquiryType, "Wholesale");
  assert.equal(createdDocument.product, String(PRODUCT_ID));
  assert.equal(createdDocument.productOfInterest, "Lenovo ThinkPad T14 Gen 4");
  assert.equal(createdDocument.estimatedQuantity, 25);
  assert.equal(createdDocument.subject, "Bulk quote for office");
  assert.equal(
    createdDocument.message,
    "We need 25 ThinkPads for our new office in Lahore.",
  );
  assert.equal(createdDocument.internalNotes, "");
  assert.equal(createdDocument.status, "New");
  assert.equal(createdDocument.isRead, false);
});

test("wholesale inquiry validation rejects malformed business details and quantities", () => {
  const invalid = validateInquiryCreate(
    validInquiryBody({
      inquiryType: "Wholesale",
      contactPerson: 123,
      businessName: 456,
      whatsapp: "not-a-phone",
      productOfInterest: 789,
      estimatedQuantity: 0,
    }),
  );

  assert.equal(invalid.value, null);
  for (const expected of [
    "Contact person must be a string.",
    "Business name must be a string.",
    "A valid WhatsApp number is required.",
    "Product of interest must be a string.",
    "Estimated quantity must be a whole number between 1 and 1000000.",
  ]) {
    assert.ok(
      invalid.errors.includes(expected),
      `Expected "${expected}" in ${JSON.stringify(invalid.errors)}`,
    );
  }

  for (const badQuantity of [1.5, -2, 1_000_001, "20"]) {
    const result = validateInquiryCreate(
      validInquiryBody({ inquiryType: "Wholesale", estimatedQuantity: badQuantity }),
    );
    assert.equal(result.value, null);
    assert.ok(
      result.errors.some((message) =>
        message.startsWith("Estimated quantity must be a whole number"),
      ),
    );
  }

  const valid = validateInquiryCreate(
    validInquiryBody({
      inquiryType: "Wholesale",
      contactPerson: "  Bilal  ",
      businessName: "  Bilal Traders  ",
      whatsapp: " +92 300 1112223 ",
      productOfInterest: "  ThinkPad T14  ",
      estimatedQuantity: 100,
    }),
  );
  assert.deepEqual(valid.errors, []);
  assert.equal(valid.value.contactPerson, "Bilal");
  assert.equal(valid.value.businessName, "Bilal Traders");
  assert.equal(valid.value.whatsapp, "+92 300 1112223");
  assert.equal(valid.value.productOfInterest, "ThinkPad T14");
  assert.equal(valid.value.estimatedQuantity, 100);

  // Omitting optional wholesale fields stays backward compatible.
  const general = validateInquiryCreate(validInquiryBody({ inquiryType: undefined }));
  assert.deepEqual(general.errors, []);
  assert.equal(general.value.inquiryType, "General");
  assert.equal(general.value.estimatedQuantity, null);
  assert.equal(general.value.whatsapp, "");
});

test("admin inquiry listing filters Wholesale inquiries and returns private wholesale fields", async () => {
  const capture = {};
  let seenFilter;

  await withAdminAuth(
    Admin,
    [
      [
        Inquiry,
        "find",
        (filter) => {
          seenFilter = filter;
          return mockQuery(
            [
              inquiryDoc({
                contactPerson: "Bilal Ahmed",
                businessName: "Bilal Traders (Pvt) Ltd",
                whatsapp: "+92 300 1112223",
                productOfInterest: "Lenovo ThinkPad T14",
                estimatedQuantity: 25,
                internalNotes: "Call back after Friday prayers.",
              }),
            ],
            capture,
          );
        },
      ],
      [Inquiry, "countDocuments", async () => 1],
    ],
    async () => {
      const res = await request(
        baseUrl,
        "/api/inquiries?inquiryType=Wholesale&search=Bilal&status=New&sort=oldest",
        { token: ADMIN_TOKEN },
      );

      assert.equal(res.status, 200);
      assert.equal(res.response.headers.get("cache-control"), "no-store");
      assert.equal(res.json.data.length, 1);
      const item = res.json.data[0];
      assert.equal(item.inquiryType, "Wholesale");
      assert.equal(item.contactPerson, "Bilal Ahmed");
      assert.equal(item.businessName, "Bilal Traders (Pvt) Ltd");
      assert.equal(item.whatsapp, "+92 300 1112223");
      assert.equal(item.productOfInterest, "Lenovo ThinkPad T14");
      assert.equal(item.estimatedQuantity, 25);
      assert.equal(item.internalNotes, "Call back after Friday prayers.");
      assert.equal("wholesalePrice" in item, false);
      assert.equal(typeof item.product, "object");
    },
  );

  assert.equal(seenFilter.inquiryType, "Wholesale");
  assert.equal(seenFilter.status, "New");
  assert.ok(seenFilter.$or.some((entry) => entry.businessName));
  assert.ok(seenFilter.$or.some((entry) => entry.contactPerson));
  assert.ok(seenFilter.$or.some((entry) => entry.whatsapp));
  assert.ok(seenFilter.$or.some((entry) => entry.productOfInterest));
  assert.deepEqual(capture.select, ["+internalNotes"]);
  assert.deepEqual(capture.sort, [{ createdAt: 1, _id: 1 }]);

  const listQuery = parseInquiryListQuery({ inquiryType: "Wholesale" });
  assert.deepEqual(listQuery.errors, []);
  assert.equal(listQuery.value.inquiryType, "Wholesale");
});

test("PATCH /api/inquiries/:id/notes is admin-only, trims notes, and cannot change other fields", async () => {
  const unauth = await request(baseUrl, `/api/inquiries/${INQUIRY_ID}/notes`, {
    method: "PATCH",
    body: { internalNotes: "Private note" },
  });
  assert.equal(unauth.status, 401);

  await withAdminAuth(Admin, [], async () => {
    const cases = [
      { body: {}, expected: "Internal notes field is required." },
      { body: { internalNotes: 123 }, expected: "Internal notes must be a string." },
      {
        body: { internalNotes: "x".repeat(2001) },
        expected: "Internal notes must be 2000 characters or fewer.",
      },
    ];
    for (const { body, expected } of cases) {
      const res = await request(baseUrl, `/api/inquiries/${INQUIRY_ID}/notes`, {
        method: "PATCH",
        token: ADMIN_TOKEN,
        body,
      });
      assert.equal(res.status, 400);
      assert.ok(
        res.json.errors.includes(expected),
        `Expected "${expected}" in ${JSON.stringify(res.json.errors)}`,
      );
    }
  });

  let capturedUpdate;
  await withAdminAuth(
    Admin,
    [
      [
        Inquiry,
        "findByIdAndUpdate",
        (_id, update) => {
          capturedUpdate = update;
          return mockQuery(
            inquiryDoc({
              contactPerson: "Bilal Ahmed",
              businessName: "Bilal Traders",
              estimatedQuantity: 25,
              internalNotes: "Follow up on Monday about 25 units.",
            }),
          );
        },
      ],
    ],
    async () => {
      const res = await request(baseUrl, `/api/inquiries/${INQUIRY_ID}/notes`, {
        method: "PATCH",
        token: ADMIN_TOKEN,
        body: {
          internalNotes: "  Follow up on Monday about 25 units.  ",
          status: "Resolved",
          isRead: true,
        },
      });

      assert.equal(res.status, 200);
      assert.equal(res.response.headers.get("cache-control"), "no-store");
      assert.equal(res.json.data.internalNotes, "Follow up on Monday about 25 units.");
      assert.equal(res.json.data.status, "New");
      assert.equal(res.json.data.estimatedQuantity, 25);
      assert.equal(res.json.data.contactPerson, "Bilal Ahmed");
    },
  );

  assert.deepEqual(capturedUpdate, {
    $set: { internalNotes: "Follow up on Monday about 25 units." },
  });

  // Missing inquiry returns 404.
  await withAdminAuth(
    Admin,
    [[Inquiry, "findByIdAndUpdate", () => mockQuery(null)]],
    async () => {
      const res = await request(baseUrl, `/api/inquiries/${INQUIRY_ID}/notes`, {
        method: "PATCH",
        token: ADMIN_TOKEN,
        body: { internalNotes: "Note" },
      });
      assert.equal(res.status, 404);
      assert.equal(res.json.message, "Inquiry not found.");
    },
  );

  const validated = validateInquiryNotesUpdate({ internalNotes: "  trimmed  " });
  assert.deepEqual(validated.errors, []);
  assert.deepEqual(validated.value, { internalNotes: "trimmed" });
});

test("DELETE /api/inquiries/:id is admin-only, confirms deletion, and returns 404 when missing", async () => {
  const unauth = await request(baseUrl, `/api/inquiries/${INQUIRY_ID}`, {
    method: "DELETE",
  });
  assert.equal(unauth.status, 401);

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
      const res = await request(baseUrl, `/api/inquiries/${INQUIRY_ID}`, {
        method: "DELETE",
        token: ADMIN_TOKEN,
      });
      assert.equal(res.status, 200);
      assert.equal(res.json.data.id, String(INQUIRY_ID));
      assert.equal(res.json.message, "Inquiry deleted successfully.");
    },
  );
  assert.equal(deletedId, String(INQUIRY_ID));

  await withAdminAuth(
    Admin,
    [[Inquiry, "findByIdAndDelete", () => mockQuery(null)]],
    async () => {
      const res = await request(baseUrl, `/api/inquiries/${INQUIRY_ID}`, {
        method: "DELETE",
        token: ADMIN_TOKEN,
      });
      assert.equal(res.status, 404);
      assert.equal(res.json.message, "Inquiry not found.");
    },
  );
});

test("toInquiry exposes admin wholesale fields and keeps public receipts minimal", () => {
  const serialized = toInquiry(
    inquiryDoc({
      contactPerson: "Bilal Ahmed",
      businessName: "Bilal Traders",
      whatsapp: "+92 300 1112223",
      productOfInterest: "ThinkPad T14",
      estimatedQuantity: 25,
      internalNotes: "Private note",
    }),
  );
  assert.equal(serialized.contactPerson, "Bilal Ahmed");
  assert.equal(serialized.businessName, "Bilal Traders");
  assert.equal(serialized.whatsapp, "+92 300 1112223");
  assert.equal(serialized.productOfInterest, "ThinkPad T14");
  assert.equal(serialized.estimatedQuantity, 25);
  assert.equal(serialized.internalNotes, "Private note");
});

/* =============================================================== settings */

test("GET /api/settings/public returns safe fallbacks when no settings document exists", async () => {
  await withPatches(
    [[BusinessSettings, "findOne", () => mockQuery(null)]],
    async () => {
      const res = await request(baseUrl, "/api/settings/public");
      assert.equal(res.status, 200);
      const data = res.json.data;
      assert.equal(data.businessName, DEFAULT_SETTINGS.businessName);
      assert.equal(data.phone, DEFAULT_SETTINGS.phone);
      assert.equal(data.whatsapp, DEFAULT_SETTINGS.whatsapp);
      assert.equal(data.email, DEFAULT_SETTINGS.email);
      assert.equal(data.address.city, "Lahore");
      assert.deepEqual(Object.keys(data).sort(), [
        "address",
        "businessName",
        "description",
        "email",
        "footerInfo",
        "hours",
        "mapUrl",
        "ownerName",
        "phone",
        "rating",
        "siteUrl",
        "socials",
        "tagline",
        "whatsapp",
      ]);
      for (const forbidden of [
        "updatedAt",
        "key",
        "_id",
        "adminEmail",
        "passwordHash",
        "role",
      ]) {
        assert.equal(forbidden in data, false);
      }
    },
  );
});

test("GET /api/settings/public returns stored public fields and never leaks admin account fields", async () => {
  await withPatches(
    [
      [
        BusinessSettings,
        "findOne",
        (filter) => {
          assert.deepEqual(filter, { key: "business-settings" });
          return mockQuery(
            settingsDoc({
              adminEmail: "admin@example.com",
              passwordHash: "$2b$10$secret-hash",
              role: "superadmin",
            }),
          );
        },
      ],
    ],
    async () => {
      const res = await request(baseUrl, "/api/settings/public");
      assert.equal(res.status, 200);
      const data = res.json.data;
      assert.equal(data.businessName, "Laptop Zone Lahore");
      assert.equal(data.phone, "+92 300 1234567");
      assert.equal(data.whatsapp, "923001234567");
      assert.equal(data.email, "hello@example.com");
      assert.equal(data.address.line1, "Shop 24, Hall Road");
      assert.equal(data.address.city, "Lahore");
      assert.deepEqual(data.hours, [
        { days: "Mon - Sat", time: "10:00 AM - 9:00 PM" },
      ]);
      assert.equal(data.socials.facebook, "https://www.facebook.com/laptopzone");
      assert.equal(data.footerInfo.about, "Genuine products, honest prices.");
      assert.equal(data.siteUrl, "https://laptopzone.pk");

      assert.ok(!res.text.includes("admin@example.com"));
      assert.ok(!res.text.includes("secret-hash"));
      assert.ok(!res.text.includes("superadmin"));
      assert.ok(!res.text.includes("passwordHash"));
      assert.equal("updatedAt" in data, false);
    },
  );
});

test("Settings admin endpoints require authentication", async () => {
  const getRes = await request(baseUrl, "/api/settings");
  assert.equal(getRes.status, 401);

  const putRes = await request(baseUrl, "/api/settings", {
    method: "PUT",
    body: validSettingsBody(),
  });
  assert.equal(putRes.status, 401);

  const patchRes = await request(baseUrl, "/api/settings", {
    method: "PATCH",
    body: validSettingsBody(),
  });
  assert.equal(patchRes.status, 401);
});

test("PUT /api/settings validates business details, phone/WhatsApp, URLs, hours, and footer copy", async () => {
  await withAdminAuth(Admin, [], async () => {
    const cases = [
      {
        body: validSettingsBody({ businessName: "   " }),
        expected: "Business name is required.",
      },
      {
        body: validSettingsBody({ businessName: "A" }),
        expected: "Business name must be at least 2 characters.",
      },
      {
        body: validSettingsBody({ phone: "abc" }),
        expected: "A valid contact phone number is required.",
      },
      {
        body: validSettingsBody({ whatsapp: "12345" }),
        expected: "WhatsApp number must contain 10 to 15 digits only.",
      },
      {
        body: validSettingsBody({ email: "not-an-email" }),
        expected: "A valid email address is required.",
      },
      {
        body: validSettingsBody({
          address: { line1: "", line2: "", city: "Lahore", country: "Pakistan" },
        }),
        expected: "Address line 1 is required.",
      },
      {
        body: validSettingsBody({
          address: { line1: "Hall Road", line2: "", city: "", country: "" },
        }),
        expected: "City is required.",
      },
      {
        body: validSettingsBody({ mapUrl: "javascript:alert(1)" }),
        expected: "Map URL must be a valid http(s) URL.",
      },
      {
        body: validSettingsBody({ hours: [{ days: "Mon - Sat", time: "" }] }),
        expected: "Opening hours row 1 requires hours.",
      },
      {
        body: validSettingsBody({ hours: [{ days: "", time: "10 - 6" }] }),
        expected: "Opening hours row 1 requires days.",
      },
      {
        body: validSettingsBody({
          hours: Array.from({ length: 11 }, (_, index) => ({
            days: `Day ${index + 1}`,
            time: "10:00 - 18:00",
          })),
        }),
        expected: "At most 10 opening hour rows are allowed.",
      },
      {
        body: validSettingsBody({
          socials: { facebook: "javascript:alert(1)" },
        }),
        expected:
          "Social link for facebook must be a valid http(s) URL starting with https://.",
      },
      {
        body: validSettingsBody({
          socials: { instagram: "not a link" },
        }),
        expected:
          "Social link for instagram must be a valid http(s) URL starting with https://.",
      },
      {
        body: validSettingsBody({ footerInfo: { about: "x".repeat(401), note: "" } }),
        expected: "Footer about text must be 400 characters or fewer.",
      },
      {
        body: validSettingsBody({ footerInfo: { about: "", note: "x".repeat(301) } }),
        expected: "Footer note must be 300 characters or fewer.",
      },
      {
        body: validSettingsBody({ siteUrl: "ftp://laptopzone.pk" }),
        expected: "Site URL must be a valid http(s) URL.",
      },
    ];

    for (const { body, expected } of cases) {
      const res = await request(baseUrl, "/api/settings", {
        method: "PUT",
        token: ADMIN_TOKEN,
        body,
      });
      assert.equal(res.status, 400);
      assert.ok(
        res.json.errors.includes(expected),
        `Expected "${expected}" in ${JSON.stringify(res.json.errors)}`,
      );
    }
  });
});

test("PUT /api/settings upserts the singleton document with allowlisted, normalized values", async () => {
  let capturedFilter;
  let capturedUpdate;
  let capturedOptions;

  const patches = [
    [
      BusinessSettings,
      "findOne",
      () => mockQuery(settingsDoc()),
    ],
    [
      BusinessSettings,
      "findOneAndUpdate",
      (filter, update, options) => {
        capturedFilter = filter;
        capturedUpdate = update;
        capturedOptions = options;
        return mockQuery({
          _id: "settings-1",
          key: "business-settings",
          ...update.$set,
          createdAt: NOW,
          updatedAt: NOW,
        });
      },
    ],
  ];

  await withAdminAuth(
    Admin,
    [
      ...patches,
      [
        BusinessSettings,
        "findOneAndUpdate",
        (filter, update, options) => {
          capturedFilter = filter;
          capturedUpdate = update;
          capturedOptions = options;
          return mockQuery({
            _id: "settings-1",
            key: "business-settings",
            ...update.$set,
            createdAt: NOW,
            updatedAt: NOW,
          });
        },
      ],
    ],
    async () => {
      // Admin read returns the stored shape with updatedAt.
      const readRes = await request(baseUrl, "/api/settings", {
        token: ADMIN_TOKEN,
      });
      assert.equal(readRes.status, 200);
      assert.equal(readRes.json.data.businessName, "Laptop Zone Lahore");
      assert.equal(readRes.json.data.updatedAt, NOW.toISOString());

      const res = await request(baseUrl, "/api/settings", {
        method: "PUT",
        token: ADMIN_TOKEN,
        body: {
          ...validSettingsBody(),
          adminEmail: "attacker@example.com",
          passwordHash: "should-not-persist",
          role: "superadmin",
          _id: "overwrite-id",
        },
      });

      assert.equal(res.status, 200);
      assert.equal(res.response.headers.get("cache-control"), "no-store");
      assert.equal(res.json.data.businessName, "Laptop Zone Lahore");
      assert.equal(res.json.data.phone, "+92 300 1234567");
      assert.equal(res.json.data.whatsapp, "923001234567");
      assert.equal(res.json.data.email, "hello@example.com");
      assert.equal(res.json.data.address.line1, "Shop 24, Hall Road");
      assert.equal(res.json.data.address.city, "Lahore");
      assert.equal(res.json.data.siteUrl, "https://laptopzone.pk");
      assert.equal(res.json.data.updatedAt, NOW.toISOString());
      for (const forbidden of ["adminEmail", "passwordHash", "role"]) {
        assert.equal(forbidden in res.json.data, false);
      }
      assert.ok(!res.text.includes("attacker@example.com"));
      assert.ok(!res.text.includes("should-not-persist"));
    },
  );

  assert.deepEqual(capturedFilter, { key: "business-settings" });
  assert.equal(capturedOptions.upsert, true);
  assert.equal(capturedOptions.runValidators, true);
  assert.equal(capturedUpdate.$setOnInsert.key, "business-settings");

  assert.deepEqual(Object.keys(capturedUpdate.$set).sort(), [
    "address",
    "businessName",
    "description",
    "email",
    "footerInfo",
    "hours",
    "mapUrl",
    "phone",
    "siteUrl",
    "socials",
    "tagline",
    "whatsapp",
  ]);
  assert.equal(capturedUpdate.$set.businessName, "Laptop Zone Lahore");
  assert.equal(capturedUpdate.$set.whatsapp, "923001234567");
  assert.equal(capturedUpdate.$set.email, "hello@example.com");
  assert.equal(capturedUpdate.$set.siteUrl, "https://laptopzone.pk");
  assert.deepEqual(capturedUpdate.$set.hours, [
    { days: "Mon - Sat", time: "10:00 AM - 9:00 PM" },
  ]);
  assert.deepEqual(capturedUpdate.$set.address, {
    line1: "Shop 24, Hall Road",
    line2: "Near Regal Chowk",
    city: "Lahore",
    country: "Pakistan",
  });
  assert.equal("adminEmail" in capturedUpdate.$set, false);
  assert.equal("passwordHash" in capturedUpdate.$set, false);
  assert.equal("role" in capturedUpdate.$set, false);

  // PATCH is wired to the same validated handler.
  await withAdminAuth(
    Admin,
    [
      [
        BusinessSettings,
        "findOneAndUpdate",
        (_filter, update) =>
          mockQuery({
            key: "business-settings",
            ...update.$set,
            createdAt: NOW,
            updatedAt: NOW,
          }),
      ],
    ],
    async () => {
      const patchRes = await request(baseUrl, "/api/settings", {
        method: "PATCH",
        token: ADMIN_TOKEN,
        body: validSettingsBody({ businessName: "Laptop Zone Updated" }),
      });
      assert.equal(patchRes.status, 200);
      assert.equal(patchRes.json.data.businessName, "Laptop Zone Updated");
    },
  );
});

test("settings serializer keeps admin responses strictly allowlisted", () => {
  const publicSettings = toPublicSettings(
    settingsDoc({ passwordHash: "secret", adminEmail: "admin@example.com" }),
  );
  const adminSettings = toAdminSettings(
    settingsDoc({ passwordHash: "secret", adminEmail: "admin@example.com" }),
  );

  assert.equal("passwordHash" in publicSettings, false);
  assert.equal("adminEmail" in publicSettings, false);
  assert.equal("updatedAt" in publicSettings, false);
  assert.equal(new Date(adminSettings.updatedAt).toISOString(), NOW.toISOString());
  assert.equal("passwordHash" in adminSettings, false);
  assert.equal("adminEmail" in adminSettings, false);

  const validated = validateSettingsUpdate(validSettingsBody());
  assert.deepEqual(validated.errors, []);
  assert.equal(validated.value.whatsapp, "923001234567");
  assert.equal(validated.value.siteUrl, "https://laptopzone.pk");
});

/* ================================================================== SEO */

test("GET /sitemap.xml includes static routes, active categories, and active products using the configured site URL", async () => {
  const productCapture = {};
  const categoryCapture = {};
  let productFilter;
  let categoryFilter;

  await withPatches(
    [
      [
        BusinessSettings,
        "findOne",
        () => mockQuery({ siteUrl: "https://laptopzone.pk/" }),
      ],
      [
        Product,
        "find",
        (filter) => {
          productFilter = filter;
          return mockQuery(
            [
              { slug: "asus-rog-strix-g16", updatedAt: NOW },
              { slug: "lenovo-thinkpad-t14", updatedAt: NOW },
            ],
            productCapture,
          );
        },
      ],
      [
        Category,
        "find",
        (filter) => {
          categoryFilter = filter;
          return mockQuery(
            [{ slug: "gaming-laptops", updatedAt: NOW }],
            categoryCapture,
          );
        },
      ],
    ],
    async () => {
      const res = await request(baseUrl, "/sitemap.xml");
      assert.equal(res.status, 200);
      assert.match(
        res.response.headers.get("content-type"),
        /^application\/xml/,
      );
      assert.equal(
        res.response.headers.get("cache-control"),
        "public, max-age=3600",
      );
      assert.match(res.text, /^<\?xml version="1.0" encoding="UTF-8"\?>/);
      assert.ok(res.text.includes("<loc>https://laptopzone.pk/</loc>"));
      for (const path of [
        "/products",
        "/laptops",
        "/accessories",
        "/about",
        "/contact",
        "/privacy-policy",
        "/terms-of-service",
      ]) {
        assert.ok(res.text.includes(`<loc>https://laptopzone.pk${path}</loc>`));
      }
      assert.ok(
        res.text.includes(
          "<loc>https://laptopzone.pk/products?category=gaming-laptops</loc>",
        ),
      );
      assert.ok(
        res.text.includes(
          "<loc>https://laptopzone.pk/products/asus-rog-strix-g16</loc>",
        ),
      );
      assert.ok(
        res.text.includes(
          "<loc>https://laptopzone.pk/products/lenovo-thinkpad-t14</loc>",
        ),
      );
      assert.ok(res.text.includes("<lastmod>2026-01-01T00:00:00.000Z</lastmod>"));
      assert.ok(!res.text.includes("/admin"));
    },
  );

  assert.deepEqual(productFilter, { status: "Active" });
  assert.equal(productCapture.select[0], "slug updatedAt");
  assert.deepEqual(productCapture.sort, [{ updatedAt: -1 }]);
  assert.deepEqual(categoryFilter, { status: "Active" });
  assert.equal(categoryCapture.select[0], "slug updatedAt");
});

test("GET /sitemap.xml falls back to the configured client URL and static routes when data is unavailable", async () => {
  await withPatches(
    [
      [BusinessSettings, "findOne", () => mockQuery(null)],
      [Product, "find", () => mockQuery([])],
      [Category, "find", () => mockQuery([])],
    ],
    async () => {
      const res = await request(baseUrl, "/sitemap.xml");
      assert.equal(res.status, 200);
      assert.ok(res.text.includes("<loc>http://localhost:5173/</loc>"));
      assert.ok(res.text.includes("<loc>http://localhost:5173/products</loc>"));
    },
  );

  await withPatches(
    [
      [
        BusinessSettings,
        "findOne",
        () => mockQuery({ siteUrl: "https://laptopzone.pk" }),
      ],
      [
        Product,
        "find",
        () => {
          throw new Error("database offline");
        },
      ],
      [
        Category,
        "find",
        () => {
          throw new Error("database offline");
        },
      ],
    ],
    async () => {
      const res = await request(baseUrl, "/sitemap.xml");
      assert.equal(res.status, 200);
      assert.ok(res.text.includes("<loc>https://laptopzone.pk/</loc>"));
      assert.ok(res.text.includes("<loc>https://laptopzone.pk/contact</loc>"));
    },
  );
});

test("GET /robots.txt disallows admin areas and points to the sitemap", async () => {
  await withPatches(
    [
      [
        BusinessSettings,
        "findOne",
        () => mockQuery({ siteUrl: "https://laptopzone.pk/" }),
      ],
    ],
    async () => {
      const res = await request(baseUrl, "/robots.txt");
      assert.equal(res.status, 200);
      assert.match(
        res.response.headers.get("content-type"),
        /^text\/plain/,
      );
      assert.equal(
        res.response.headers.get("cache-control"),
        "public, max-age=3600",
      );
      assert.equal(
        res.text,
        [
          "User-agent: *",
          "Allow: /",
          "Disallow: /admin",
          "Disallow: /admin/",
          "",
          "Sitemap: https://laptopzone.pk/sitemap.xml",
          "",
        ].join("\n"),
      );
    },
  );
});

/* ============================================================== dashboard */

test("GET /api/admin/dashboard requires admin authentication", async () => {
  const res = await request(baseUrl, "/api/admin/dashboard");
  assert.equal(res.status, 401);
  assert.equal(res.json.message, "Authentication required.");
});

test("GET /api/admin/dashboard returns real counts, recent inquiries, and blanks internal notes", async () => {
  const countCalls = [];
  const findCapture = {};

  await withAdminAuth(
    Admin,
    [
      [
        Product,
        "countDocuments",
        async (filter) => {
          countCalls.push(["product", filter]);
          if (Object.keys(filter).length === 0) return 12;
          if (filter.featured === true && filter.status === "Active") return 4;
          if (filter.status === "Active") return 9;
          return 0;
        },
      ],
      [
        Inventory,
        "countDocuments",
        async (filter) => {
          countCalls.push(["inventory", filter]);
          if (filter.quantity === 0) return 1;
          return 2;
        },
      ],
      [
        Inquiry,
        "countDocuments",
        async (filter) => {
          countCalls.push(["inquiry", filter]);
          if (Object.keys(filter).length === 0) return 20;
          if (filter.status === "New") return 5;
          if (filter.isRead === false) return 3;
          if (filter.inquiryType === "Wholesale") return 7;
          return 0;
        },
      ],
      [
        Inquiry,
        "find",
        () =>
          mockQuery(
            [
              inquiryDoc({
                contactPerson: "Bilal Ahmed",
                businessName: "Bilal Traders",
                estimatedQuantity: 25,
                internalNotes: "TOP SECRET NOTE",
              }),
              inquiryDoc({ _id: "inq-2", customerName: "Sara Khan", internalNotes: "Another secret" }),
            ],
            findCapture,
          ),
      ],
    ],
    async () => {
      const res = await request(baseUrl, "/api/admin/dashboard", {
        token: ADMIN_TOKEN,
      });

      assert.equal(res.status, 200);
      assert.equal(res.response.headers.get("cache-control"), "no-store");
      assert.deepEqual(res.json.data, {
        products: { total: 12, active: 9, featured: 4 },
        inventory: { lowStock: 2, outOfStock: 1 },
        inquiries: {
          total: 20,
          new: 5,
          unread: 3,
          wholesale: 7,
          recent: [
            {
              id: String(INQUIRY_ID),
              customerName: "Ali Raza",
              contactPerson: "Bilal Ahmed",
              businessName: "Bilal Traders",
              email: "ali@example.com",
              phone: "+92 300 1234567",
              whatsapp: "",
              inquiryType: "Wholesale",
              product: {
                id: String(PRODUCT_ID),
                name: "ASUS ROG Strix G16",
                slug: "asus-rog-strix-g16",
                sku: "LZ-ROG-G16",
              },
              productOfInterest: "",
              estimatedQuantity: 25,
              subject: "Bulk order for office",
              message: "I need 20 laptops for my office in Lahore.",
              internalNotes: "",
              status: "New",
              isRead: false,
              createdAt: NOW.toISOString(),
              updatedAt: NOW.toISOString(),
            },
            {
              id: "inq-2",
              customerName: "Sara Khan",
              contactPerson: "",
              businessName: "",
              email: "ali@example.com",
              phone: "+92 300 1234567",
              whatsapp: "",
              inquiryType: "Wholesale",
              product: {
                id: String(PRODUCT_ID),
                name: "ASUS ROG Strix G16",
                slug: "asus-rog-strix-g16",
                sku: "LZ-ROG-G16",
              },
              productOfInterest: "",
              estimatedQuantity: null,
              subject: "Bulk order for office",
              message: "I need 20 laptops for my office in Lahore.",
              internalNotes: "",
              status: "New",
              isRead: false,
              createdAt: NOW.toISOString(),
              updatedAt: NOW.toISOString(),
            },
          ],
        },
      });
      assert.ok(!res.text.includes("TOP SECRET NOTE"));
      assert.ok(!res.text.includes("Another secret"));
      assert.equal("wholesalePrice" in res.json.data, false);
      assert.equal("products" in res.json.data.products, false);
    },
  );

  assert.deepEqual(countCalls[0], ["product", {}]);
  assert.deepEqual(countCalls[1], ["product", { status: "Active" }]);
  assert.deepEqual(countCalls[2], [
    "product",
    { featured: true, status: "Active" },
  ]);
  assert.equal(countCalls[3][0], "inventory");
  assert.ok(countCalls[3][1].$expr);
  assert.deepEqual(countCalls[4], ["inventory", { quantity: 0 }]);
  assert.deepEqual(countCalls[5], ["inquiry", {}]);
  assert.deepEqual(countCalls[6], ["inquiry", { status: "New" }]);
  assert.deepEqual(countCalls[7], ["inquiry", { isRead: false }]);
  assert.deepEqual(countCalls[8], ["inquiry", { inquiryType: "Wholesale" }]);

  assert.deepEqual(findCapture.populate, ["product", "name slug sku"]);
  assert.deepEqual(findCapture.sort, [{ createdAt: -1, _id: -1 }]);
  assert.deepEqual(findCapture.limit, [5]);
});

/* ================================================================ models */

test("Phase 7 models enforce singleton keys, allowlist badges, and private internal notes", async () => {
  assert.equal(BusinessSettings.schema.path("key").options.unique, true);
  assert.equal(Inquiry.schema.path("internalNotes").options.select, false);
  const cleanupKindEnum = ImageCleanupTask.schema.path("kind").options.enum;
  const cleanupKinds = Array.isArray(cleanupKindEnum)
    ? cleanupKindEnum
    : cleanupKindEnum.values;
  assert.deepEqual(cleanupKinds, ["product", "category"]);

  const settingsErrors = await new BusinessSettings({
    phone: "abc",
    whatsapp: "123",
    email: "not-an-email",
  })
    .validate()
    .catch((error) => error);
  assert.ok(settingsErrors?.errors?.phone);
  assert.ok(settingsErrors?.errors?.whatsapp);
  assert.ok(settingsErrors?.errors?.email);

  const badgeErrors = await new Product({
    ...productDoc(),
    badges: ["Arbitrary HTML <b>x</b>"],
  })
    .validate()
    .catch((error) => error);
  assert.ok(badgeErrors?.errors?.["badges.0"]);

  const saleErrors = await new Product({
    ...productDoc(),
    salePrice: 250000,
    saleStartDate: new Date("2026-06-30T00:00:00.000Z"),
    saleEndDate: new Date("2026-06-01T00:00:00.000Z"),
  })
    .validate()
    .catch((error) => error);
  assert.ok(saleErrors?.errors?.salePrice);
  assert.ok(saleErrors?.errors?.saleEndDate);
});
