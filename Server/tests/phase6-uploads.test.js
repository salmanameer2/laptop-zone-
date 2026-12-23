const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const cloudinary = require("cloudinary").v2;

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
  withAdminAuth,
  withPatches,
} = require("./helpers/phase4TestUtils");

setTestEnv();

const CLOUD_ENV = {
  CLOUDINARY_CLOUD_NAME: "lz-test-cloud",
  CLOUDINARY_API_KEY: "1234567890",
  CLOUDINARY_API_SECRET: "test-cloudinary-secret-value",
};
Object.assign(process.env, CLOUD_ENV);

const { app } = require("../server");
const Admin = require("../models/Admin");
const Product = require("../models/Product");
const Category = require("../models/Category");
const Inventory = require("../models/Inventory");
const Inquiry = require("../models/Inquiry");
const ImageCleanupTask = require("../models/ImageCleanupTask");
const {
  getCloudinarySettings,
} = require("../config/cloudinary");
const {
  createImageUploadSignature,
  parseManagedPublicId,
  retryPendingImageCleanups,
} = require("../services/cloudinaryService");

let httpServer;
let baseUrl;

const PRODUCT_OLD_ID = "laptop-zone/products/old-product-image";
const PRODUCT_KEEP_ID = "laptop-zone/products/keep-product-image";
const PRODUCT_NEW_ID = "laptop-zone/products/new-product-image";
const CATEGORY_OLD_ID = "laptop-zone/categories/old-category-image";
const CATEGORY_NEW_ID = "laptop-zone/categories/new-category-image";

function cloudUrl(publicId, extension = "jpg") {
  return `https://res.cloudinary.com/lz-test-cloud/image/upload/v1700000000/${publicId}.${extension}`;
}

function managedProductImage(publicId, overrides = {}) {
  return {
    url: cloudUrl(publicId),
    publicId,
    alt: "Product image",
    isPrimary: false,
    ...overrides,
  };
}

function managedCategoryImage(publicId, overrides = {}) {
  return {
    url: cloudUrl(publicId),
    publicId,
    alt: "Category image",
    ...overrides,
  };
}

function validSignatureBody(overrides = {}) {
  return {
    kind: "product",
    file: {
      name: "laptop-front.jpg",
      type: "image/jpeg",
      size: 240_000,
    },
    ...overrides,
  };
}

async function withEnv(values, callback) {
  const saved = {};
  for (const [key, value] of Object.entries(values)) {
    saved[key] = process.env[key];
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
  try {
    return await callback();
  } finally {
    for (const [key, value] of Object.entries(saved)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  }
}

/** Cloudinary destroy mock that returns an "ok" result and records calls. */
function destroyRecorder(calls) {
  return async (publicId, options) => {
    calls.push({ publicId, options });
    return { result: "ok" };
  };
}

/** Model patches shared by product update/delete cleanup tests. */
function cleanupModelPatches({
  destroyed,
  destroyedResult = "ok",
  destroyError = null,
  existingProductImageRef = null,
  existingCategoryImageRef = null,
  cleanupTasks = [],
} = {}) {
  return [
    [
      Product,
      "exists",
      async (filter) => {
        if (filter && filter["images.publicId"]) {
          return existingProductImageRef ? { _id: existingProductImageRef } : null;
        }
        return null;
      },
    ],
    [
      Category,
      "exists",
      async (filter) => {
        if (filter && filter["image.publicId"]) {
          return existingCategoryImageRef ? { _id: existingCategoryImageRef } : null;
        }
        if (filter && filter._id && !filter.slug) return { _id: CATEGORY_ID };
        return null;
      },
    ],
    [
      cloudinary.uploader,
      "destroy",
      async (publicId, options) => {
        destroyed.push({ publicId, options });
        if (destroyError) throw destroyError;
        return { result: destroyedResult };
      },
    ],
    [
      ImageCleanupTask,
      "deleteOne",
      async () => ({ deletedCount: 1 }),
    ],
    [
      ImageCleanupTask,
      "updateOne",
      async (filter, update, options) => {
        cleanupTasks.push({ filter, update, options });
        return { acknowledged: true };
      },
    ],
  ];
}

before(async () => {
  ({ server: httpServer, baseUrl } = await startListening(app));
});

after(async () => {
  await closeListening(httpServer);
});

/* ------------------------------------------------------- configuration */

test("Cloudinary configuration validation reports missing and invalid values without exposing secrets", () => {
  return (async () => {
    await withEnv(
      {
        CLOUDINARY_CLOUD_NAME: undefined,
        CLOUDINARY_API_KEY: "",
        CLOUDINARY_API_SECRET: "   ",
      },
      () => {
        const settings = getCloudinarySettings();
        assert.equal(settings.configured, false);
        assert.deepEqual(settings.missing, [
          "CLOUDINARY_CLOUD_NAME",
          "CLOUDINARY_API_KEY",
          "CLOUDINARY_API_SECRET",
        ]);
        assert.equal(JSON.stringify(settings).includes(CLOUD_ENV.CLOUDINARY_API_SECRET), false);
      },
    );

    await withEnv(
      {
        CLOUDINARY_CLOUD_NAME: "bad cloud name!",
        CLOUDINARY_API_KEY: "bad key!",
        CLOUDINARY_API_SECRET: CLOUD_ENV.CLOUDINARY_API_SECRET,
      },
      () => {
        const settings = getCloudinarySettings();
        assert.equal(settings.configured, false);
        assert.equal(settings.errors.length, 2);
        assert.equal(
          JSON.stringify(settings.errors).includes(CLOUD_ENV.CLOUDINARY_API_SECRET),
          false,
        );
      },
    );

    const configured = getCloudinarySettings();
    assert.equal(configured.configured, true);
    assert.equal(configured.cloudName, CLOUD_ENV.CLOUDINARY_CLOUD_NAME);
  })();
});

test("POST /api/uploads/signature requires an authenticated admin", async () => {
  const missing = await request(baseUrl, "/api/uploads/signature", {
    method: "POST",
    body: validSignatureBody(),
  });
  assert.equal(missing.status, 401);
  assert.equal(missing.json.message, "Authentication required.");

  const invalid = await request(baseUrl, "/api/uploads/signature", {
    method: "POST",
    token: "not.a.real.token",
    body: validSignatureBody(),
  });
  assert.equal(invalid.status, 401);
  assert.equal(invalid.json.message, "Invalid authentication token.");
});

test("POST /api/uploads/signature returns signed, folder-controlled parameters without the API secret", async () => {
  let signedParams;
  let signedSecret;
  const destroyed = [];
  const cleanupTasks = [];

  await withAdminAuth(
    Admin,
    [
      ...cleanupModelPatches({ destroyed, cleanupTasks }),
      [
        cloudinary.utils,
        "api_sign_request",
        (params, secret) => {
          signedParams = params;
          signedSecret = secret;
          return "stub-signature";
        },
      ],
    ],
    async () => {
      const productRes = await request(baseUrl, "/api/uploads/signature", {
        method: "POST",
        token: ADMIN_TOKEN,
        body: validSignatureBody(),
      });
      assert.equal(productRes.status, 200);
      assert.equal(productRes.json.success, true);
      assert.equal(
        productRes.json.message,
        "Upload signature generated successfully.",
      );
      assert.equal(productRes.response.headers.get("cache-control"), "no-store");
      const data = productRes.json.data;
      assert.equal(data.signature, "stub-signature");
      assert.equal(data.cloudName, CLOUD_ENV.CLOUDINARY_CLOUD_NAME);
      assert.equal(data.apiKey, CLOUD_ENV.CLOUDINARY_API_KEY);
      assert.equal(data.folder, "laptop-zone/products");
      assert.match(
        data.publicId,
        /^laptop-zone\/products\/[0-9a-f-]{36}$/i,
      );
      assert.equal(data.uploadParams.public_id, data.publicId);
      assert.equal(data.uploadParams.timestamp, data.timestamp);
      assert.equal(
        data.uploadParams.allowed_formats,
        "jpg,jpeg,png,webp,avif,gif",
      );
      assert.deepEqual(signedParams, data.uploadParams);
      assert.equal(signedSecret, CLOUD_ENV.CLOUDINARY_API_SECRET);
      assert.equal(Number.isInteger(data.timestamp), true);
      assert.equal(
        data.uploadUrl,
        "https://api.cloudinary.com/v1_1/lz-test-cloud/image/upload",
      );
      assert.equal(data.maxFileSizeBytes, 8 * 1024 * 1024);
      assert.ok(Array.isArray(data.allowedFormats));
      assert.equal("apiSecret" in data, false);
      assert.equal("api_secret" in data, false);
      assert.equal(productRes.text.includes(CLOUD_ENV.CLOUDINARY_API_SECRET), false);
      assert.equal(productRes.text.includes("test-cloudinary-secret"), false);

      const categoryRes = await request(baseUrl, "/api/uploads/signature", {
        method: "POST",
        token: ADMIN_TOKEN,
        body: validSignatureBody({ kind: "category" }),
      });
      assert.equal(categoryRes.status, 200);
      assert.equal(categoryRes.json.data.folder, "laptop-zone/categories");
      assert.match(
        categoryRes.json.data.publicId,
        /^laptop-zone\/categories\/[0-9a-f-]{36}$/i,
      );
      assert.equal(destroyed.length, 0);
      assert.equal(cleanupTasks.length, 0);
    },
  );
});

test("POST /api/uploads/signature validates upload parameters server-side", async () => {
  await withAdminAuth(Admin, [], async () => {
    const cases = [
      {
        body: { file: { name: "a.jpg", type: "image/jpeg", size: 10 } },
        expected: "Upload kind must be one of: product, category.",
      },
      {
        body: validSignatureBody({ kind: "avatar" }),
        expected: "Upload kind must be one of: product, category.",
      },
      {
        body: validSignatureBody({ kind: "hero" }),
        expected: "Upload kind must be one of: product, category.",
      },
      {
        body: { kind: "product" },
        expected: "Image file details are required.",
      },
      {
        body: validSignatureBody({
          file: { name: "payload.svg", type: "image/svg+xml", size: 100 },
        }),
        expected:
          "Unsupported image format. Allowed formats: jpg, jpeg, png, webp, avif, gif.",
      },
      {
        body: validSignatureBody({
          file: { name: "photo.png", type: "image/jpeg", size: 100 },
        }),
        expected: "Image file type does not match its extension.",
      },
      {
        body: validSignatureBody({
          file: { name: "huge.png", type: "image/png", size: 9 * 1024 * 1024 },
        }),
        expected: "Image is too large. Maximum size is 8 MB.",
      },
      {
        body: validSignatureBody({
          file: { name: "empty.png", type: "image/png", size: 0 },
        }),
        expected: "Image file size must be a positive whole number of bytes.",
      },
      {
        body: validSignatureBody({
          file: { name: "../evil.jpg", type: "image/jpeg", size: 100 },
        }),
        expected: "Image file name is invalid.",
      },
    ];

    for (const { body, expected } of cases) {
      const result = await request(baseUrl, "/api/uploads/signature", {
        method: "POST",
        token: ADMIN_TOKEN,
        body,
      });
      assert.equal(result.status, 400, JSON.stringify(body));
      assert.equal(result.json.message, "Validation failed.");
      assert.ok(
        result.json.errors.includes(expected),
        `expected "${expected}" in ${JSON.stringify(result.json.errors)}`,
      );
      assert.equal(result.text.includes(CLOUD_ENV.CLOUDINARY_API_SECRET), false);
    }
  });
});

test("POST /api/uploads/signature returns a clear safe error when Cloudinary is not configured", async () => {
  await withEnv(
    {
      CLOUDINARY_CLOUD_NAME: undefined,
      CLOUDINARY_API_KEY: undefined,
      CLOUDINARY_API_SECRET: undefined,
    },
    async () => {
      const originalError = console.error;
      console.error = () => {};
      try {
        await withAdminAuth(Admin, [], async () => {
          const result = await request(baseUrl, "/api/uploads/signature", {
            method: "POST",
            token: ADMIN_TOKEN,
            body: validSignatureBody(),
          });
          assert.equal(result.status, 503);
          assert.equal(result.json.success, false);
          assert.match(result.json.message, /not configured/i);
          assert.match(result.json.message, /CLOUDINARY_CLOUD_NAME/);
          assert.equal(result.text.includes("apiSecret"), false);
        });
      } finally {
        console.error = originalError;
      }
    },
  );
});

test("createImageUploadSignature rejects an unknown kind when called directly", () => {
  assert.throws(
    () => createImageUploadSignature({ kind: "other" }),
    /Upload kind must be one of/,
  );
});

/* ------------------------------------------------------ managed IDs */

test("parseManagedPublicId accepts only IDs inside Laptop Zone upload folders", () => {
  assert.deepEqual(parseManagedPublicId(PRODUCT_OLD_ID), {
    kind: "product",
    publicId: PRODUCT_OLD_ID,
    folder: "laptop-zone/products",
  });
  assert.equal(parseManagedPublicId(CATEGORY_OLD_ID).kind, "category");
  for (const value of [
    "",
    "/images/products/rog.jpg",
    "lz/products/legacy-id",
    "laptop-zone/products/",
    "laptop-zone/products/../other",
    "laptop-zone/products/a/b",
    "laptop-zone/products/space id",
    "laptop-zone/heroes/legacy-hero-id",
    "other-folder/products/id",
    null,
  ]) {
    assert.equal(parseManagedPublicId(value), null, String(value));
  }
});

/* ----------------------------------------------------- product updates */

test("PUT /api/products/:id preserves kept images and deletes only removed managed Cloudinary assets after saving", async () => {
  const existingImages = [
    managedProductImage(PRODUCT_OLD_ID, { isPrimary: true }),
    managedProductImage(PRODUCT_KEEP_ID),
  ];
  const nextImages = [
    managedProductImage(PRODUCT_KEEP_ID, { isPrimary: true }),
    managedProductImage(PRODUCT_NEW_ID),
  ];
  const existing = productDoc({ category: CATEGORY_ID, images: existingImages });
  const updatedDocument = productDoc({
    category: CATEGORY_ID,
    images: nextImages,
  });
  const destroyed = [];
  const cleanupTasks = [];

  await withAdminAuth(
    Admin,
    [
      [Product, "findById", () => mockQuery(existing)],
      [
        Product,
        "findByIdAndUpdate",
        () => mockQuery(updatedDocument),
      ],
      ...cleanupModelPatches({ destroyed, cleanupTasks }),
    ],
    async () => {
      const result = await request(baseUrl, `/api/products/${PRODUCT_ID}`, {
        method: "PUT",
        token: ADMIN_TOKEN,
        body: {
          images: nextImages.map((image, index) => ({
            url: image.url,
            publicId: image.publicId,
            alt: image.alt,
            isPrimary: index === 0,
          })),
        },
      });
      assert.equal(result.status, 200);
      assert.equal(result.json.data.images[0].publicId, PRODUCT_KEEP_ID);
      assert.equal(result.json.data.images[1].publicId, PRODUCT_NEW_ID);
    },
  );

  assert.deepEqual(destroyed, [
    {
      publicId: PRODUCT_OLD_ID,
      options: { resource_type: "image", invalidate: true },
    },
  ]);
  assert.equal(cleanupTasks.length, 0);
});

test("PUT /api/products/:id does not delete unchanged or reordered images", async () => {
  const existingImages = [
    managedProductImage(PRODUCT_OLD_ID, { isPrimary: true }),
    managedProductImage(PRODUCT_KEEP_ID),
  ];
  const existing = productDoc({ category: CATEGORY_ID, images: existingImages });
  const updatedDocument = productDoc({
    category: CATEGORY_ID,
    name: "Renamed Product",
    images: [existingImages[1], existingImages[0]],
  });
  const destroyed = [];

  await withAdminAuth(
    Admin,
    [
      [Product, "findById", () => mockQuery(existing)],
      [Product, "findByIdAndUpdate", () => mockQuery(updatedDocument)],
      ...cleanupModelPatches({ destroyed }),
    ],
    async () => {
      const result = await request(baseUrl, `/api/products/${PRODUCT_ID}`, {
        method: "PUT",
        token: ADMIN_TOKEN,
        body: {
          name: "Renamed Product",
          images: [existingImages[1], existingImages[0]],
        },
      });
      assert.equal(result.status, 200);
    },
  );

  assert.deepEqual(destroyed, []);
});

test("PUT /api/products/:id does not delete a previously saved asset when the database update fails", async () => {
  const existingImages = [
    managedProductImage(PRODUCT_OLD_ID, { isPrimary: true }),
  ];
  const nextImages = [managedProductImage(PRODUCT_NEW_ID, { isPrimary: true })];
  const existing = productDoc({ category: CATEGORY_ID, images: existingImages });
  const destroyed = [];
  const cleanupTasks = [];
  const originalError = console.error;
  console.error = () => {};

  try {
    await withAdminAuth(
      Admin,
      [
        [Product, "findById", () => mockQuery(existing)],
        [
          Product,
          "findByIdAndUpdate",
          () => {
            throw new Error("database write failed");
          },
        ],
        ...cleanupModelPatches({ destroyed, cleanupTasks }),
      ],
      async () => {
        const result = await request(baseUrl, `/api/products/${PRODUCT_ID}`, {
          method: "PUT",
          token: ADMIN_TOKEN,
          body: { images: nextImages },
        });
        assert.equal(result.status, 500);
        assert.equal(result.json.message, "Internal server error.");
        assert.equal(result.text.includes("database write failed"), false);
      },
    );
  } finally {
    console.error = originalError;
  }

  assert.deepEqual(destroyed, []);
  assert.equal(cleanupTasks.length, 0);
});

test("PUT /api/products/:id still succeeds and queues cleanup when Cloudinary deletion fails", async () => {
  const existingImages = [
    managedProductImage(PRODUCT_OLD_ID, { isPrimary: true }),
  ];
  const nextImages = [managedProductImage(PRODUCT_NEW_ID, { isPrimary: true })];
  const existing = productDoc({ category: CATEGORY_ID, images: existingImages });
  const updatedDocument = productDoc({
    category: CATEGORY_ID,
    images: nextImages,
  });
  const destroyed = [];
  const cleanupTasks = [];
  const logged = [];
  const originalError = console.error;
  console.error = (...args) => logged.push(args.join(" "));

  try {
    await withAdminAuth(
      Admin,
      [
        [Product, "findById", () => mockQuery(existing)],
        [Product, "findByIdAndUpdate", () => mockQuery(updatedDocument)],
        ...cleanupModelPatches({
          destroyed,
          cleanupTasks,
          destroyError: { http_code: 503, message: "secret-ish raw sdk message" },
        }),
      ],
      async () => {
        const result = await request(baseUrl, `/api/products/${PRODUCT_ID}`, {
          method: "PUT",
          token: ADMIN_TOKEN,
          body: { images: nextImages },
        });
        assert.equal(result.status, 200);
        assert.equal(result.json.data.images[0].publicId, PRODUCT_NEW_ID);
      },
    );
  } finally {
    console.error = originalError;
  }

  assert.equal(destroyed.length, 1);
  assert.equal(destroyed[0].publicId, PRODUCT_OLD_ID);
  assert.equal(cleanupTasks.length, 1);
  assert.equal(cleanupTasks[0].filter.publicId, PRODUCT_OLD_ID);
  assert.equal(cleanupTasks[0].options.upsert, true);
  assert.equal(cleanupTasks[0].update.$set.kind, "product");
  assert.match(cleanupTasks[0].update.$set.reason, /HTTP 503/);
  assert.equal(logged.join("\n").includes(CLOUD_ENV.CLOUDINARY_API_SECRET), false);
  assert.equal(logged.join("\n").includes("secret-ish raw sdk message"), false);
});

test("PUT /api/products/:id skips Cloudinary deletion while another record still references the image", async () => {
  const existingImages = [
    managedProductImage(PRODUCT_OLD_ID, { isPrimary: true }),
  ];
  const nextImages = [managedProductImage(PRODUCT_NEW_ID, { isPrimary: true })];
  const existing = productDoc({ category: CATEGORY_ID, images: existingImages });
  const updatedDocument = productDoc({
    category: CATEGORY_ID,
    images: nextImages,
  });
  const destroyed = [];

  await withAdminAuth(
    Admin,
    [
      [Product, "findById", () => mockQuery(existing)],
      [Product, "findByIdAndUpdate", () => mockQuery(updatedDocument)],
      ...cleanupModelPatches({
        destroyed,
        existingProductImageRef: "another-product",
      }),
    ],
    async () => {
      const result = await request(baseUrl, `/api/products/${PRODUCT_ID}`, {
        method: "PUT",
        token: ADMIN_TOKEN,
        body: { images: nextImages },
      });
      assert.equal(result.status, 200);
    },
  );

  assert.deepEqual(destroyed, []);
});

/* ------------------------------------------------------ product delete */

test("DELETE /api/products/:id deletes managed Cloudinary assets after the database delete and ignores local/external images", async () => {
  const images = [
    managedProductImage(PRODUCT_OLD_ID, { isPrimary: true }),
    { url: "/images/products/local.jpg", publicId: "", alt: "Local", isPrimary: false },
    { url: "https://example.com/external.jpg", publicId: "other-vendor/external", alt: "External", isPrimary: false },
  ];
  const destroyed = [];
  const calls = {};

  await withAdminAuth(
    Admin,
    [
      [
        Product,
        "findById",
        () => mockQuery(productDoc({ category: CATEGORY_ID, images })),
      ],
      [
        Product,
        "deleteOne",
        async (filter) => {
          calls.productDelete = filter;
          return { deletedCount: 1 };
        },
      ],
      [Inventory, "deleteOne", async () => ({ deletedCount: 1 })],
      [Inquiry, "updateMany", async () => ({ modifiedCount: 0 })],
      ...cleanupModelPatches({ destroyed }),
    ],
    async () => {
      const result = await request(baseUrl, `/api/products/${PRODUCT_ID}`, {
        method: "DELETE",
        token: ADMIN_TOKEN,
      });
      assert.equal(result.status, 200);
      assert.deepEqual(result.json.data, { id: String(PRODUCT_ID) });
    },
  );

  assert.equal(calls.productDelete._id, String(PRODUCT_ID));
  assert.deepEqual(destroyed, [
    {
      publicId: PRODUCT_OLD_ID,
      options: { resource_type: "image", invalidate: true },
    },
  ]);
});

test("DELETE /api/products/:id does not touch Cloudinary when the database delete fails", async () => {
  const images = [managedProductImage(PRODUCT_OLD_ID, { isPrimary: true })];
  const destroyed = [];
  const originalError = console.error;
  console.error = () => {};

  try {
    await withAdminAuth(
      Admin,
      [
        [
          Product,
          "findById",
          () => mockQuery(productDoc({ category: CATEGORY_ID, images })),
        ],
        [
          Product,
          "deleteOne",
          async () => {
            throw new Error("delete failed");
          },
        ],
        ...cleanupModelPatches({ destroyed }),
      ],
      async () => {
        const result = await request(baseUrl, `/api/products/${PRODUCT_ID}`, {
          method: "DELETE",
          token: ADMIN_TOKEN,
        });
        assert.equal(result.status, 500);
        assert.equal(result.json.message, "Internal server error.");
      },
    );
  } finally {
    console.error = originalError;
  }

  assert.deepEqual(destroyed, []);
});

/* ---------------------------------------------------- category updates */

test("PUT /api/categories/:id deletes a replaced managed category image only after saving", async () => {
  const existing = categoryDoc({ image: managedCategoryImage(CATEGORY_OLD_ID) });
  const updated = categoryDoc({
    image: managedCategoryImage(CATEGORY_NEW_ID),
  });
  const destroyed = [];

  await withAdminAuth(
    Admin,
    [
      [Category, "findById", () => mockQuery(existing)],
      [Category, "findByIdAndUpdate", () => mockQuery(updated)],
      [Product, "countDocuments", async () => 0],
      ...cleanupModelPatches({ destroyed }),
    ],
    async () => {
      const result = await request(baseUrl, `/api/categories/${CATEGORY_ID}`, {
        method: "PUT",
        token: ADMIN_TOKEN,
        body: {
          image: {
            url: updated.image.url,
            publicId: CATEGORY_NEW_ID,
            alt: "New category image",
          },
        },
      });
      assert.equal(result.status, 200);
      assert.equal(result.json.data.image.publicId, CATEGORY_NEW_ID);
      assert.equal(result.json.data.image.url, updated.image.url);
    },
  );

  assert.deepEqual(destroyed, [
    {
      publicId: CATEGORY_OLD_ID,
      options: { resource_type: "image", invalidate: true },
    },
  ]);
});

test("PUT /api/categories/:id keeps the old image if the database update fails and reuses unchanged images", async () => {
  const existing = categoryDoc({ image: managedCategoryImage(CATEGORY_OLD_ID) });
  const destroyed = [];
  const originalError = console.error;
  console.error = () => {};

  try {
    await withAdminAuth(
      Admin,
      [
        [Category, "findById", () => mockQuery(existing)],
        [
          Category,
          "findByIdAndUpdate",
          () => ({
            lean: () => Promise.reject(new Error("category update failed")),
          }),
        ],
        ...cleanupModelPatches({ destroyed }),
      ],
      async () => {
        const result = await request(baseUrl, `/api/categories/${CATEGORY_ID}`, {
          method: "PUT",
          token: ADMIN_TOKEN,
          body: {
            image: {
              url: cloudUrl(CATEGORY_NEW_ID),
              publicId: CATEGORY_NEW_ID,
              alt: "New",
            },
          },
        });
        assert.equal(result.status, 500);
        assert.equal(result.json.message, "Internal server error.");
      },
    );
  } finally {
    console.error = originalError;
  }
  assert.deepEqual(destroyed, []);

  await withAdminAuth(
    Admin,
    [
      [Category, "findById", () => mockQuery(existing)],
      [Category, "findByIdAndUpdate", () => mockQuery(existing)],
      [Product, "countDocuments", async () => 0],
      ...cleanupModelPatches({ destroyed }),
    ],
    async () => {
      const result = await request(baseUrl, `/api/categories/${CATEGORY_ID}`, {
        method: "PUT",
        token: ADMIN_TOKEN,
        body: { status: "Inactive" },
      });
      assert.equal(result.status, 200);
    },
  );
  assert.deepEqual(destroyed, []);
});

test("DELETE /api/categories/:id deletes its managed Cloudinary image after the database delete", async () => {
  const existing = categoryDoc({ image: managedCategoryImage(CATEGORY_OLD_ID) });
  const destroyed = [];

  await withAdminAuth(
    Admin,
    [
      [Category, "findById", () => mockQuery(existing)],
      [Product, "countDocuments", async () => 0],
      [Category, "deleteOne", async () => ({ deletedCount: 1 })],
      ...cleanupModelPatches({ destroyed }),
    ],
    async () => {
      const result = await request(baseUrl, `/api/categories/${CATEGORY_ID}`, {
        method: "DELETE",
        token: ADMIN_TOKEN,
      });
      assert.equal(result.status, 200);
      assert.deepEqual(result.json.data, { id: String(CATEGORY_ID) });
    },
  );

  assert.deepEqual(destroyed, [
    {
      publicId: CATEGORY_OLD_ID,
      options: { resource_type: "image", invalidate: true },
    },
  ]);
});

/* ------------------------------------------------------- cleanup route */

test("POST /api/uploads/cleanup is admin-only and rejects arbitrary, bundled, and malformed public IDs", async () => {
  const noAuth = await request(baseUrl, "/api/uploads/cleanup", {
    method: "POST",
    body: { publicId: PRODUCT_OLD_ID },
  });
  assert.equal(noAuth.status, 401);

  const destroyed = [];
  await withAdminAuth(
    Admin,
    [
      [Product, "exists", async () => null],
      [Category, "exists", async () => null],
      [cloudinary.uploader, "destroy", destroyRecorder(destroyed)],
    ],
    async () => {
      const cases = [
        {},
        { publicId: "" },
        { publicId: "/images/products/rog.jpg" },
        { publicId: "lz/products/legacy-id" },
        { publicId: "laptop-zone/products/../other" },
        { publicId: "laptop-zone/products/a/b" },
        { publicId: "https://example.com/image.jpg" },
        { publicId: "x".repeat(201) },
      ];
      for (const body of cases) {
        const result = await request(baseUrl, "/api/uploads/cleanup", {
          method: "POST",
          token: ADMIN_TOKEN,
          body,
        });
        assert.equal(result.status, 400, JSON.stringify(body));
        assert.equal(result.json.success, false);
      }
    },
  );
  assert.deepEqual(destroyed, []);
});

test("POST /api/uploads/cleanup removes an unreferenced managed asset and reports already-missing assets as success", async () => {
  const destroyed = [];
  let nextResult = "ok";

  await withAdminAuth(
    Admin,
    [
      [Product, "exists", async () => null],
      [Category, "exists", async () => null],
      [ImageCleanupTask, "deleteOne", async () => ({ deletedCount: 1 })],
      [
        cloudinary.uploader,
        "destroy",
        async (publicId, options) => {
          destroyed.push({ publicId, options });
          return { result: nextResult };
        },
      ],
    ],
    async () => {
      const first = await request(baseUrl, "/api/uploads/cleanup", {
        method: "POST",
        token: ADMIN_TOKEN,
        body: { publicId: PRODUCT_NEW_ID },
      });
      assert.equal(first.status, 200);
      assert.equal(first.json.message, "Uploaded image cleaned up successfully.");
      assert.equal(first.json.data.publicId, PRODUCT_NEW_ID);
      assert.equal(first.json.data.removed, true);
      assert.equal(first.response.headers.get("cache-control"), "no-store");
      assert.equal(first.text.includes(CLOUD_ENV.CLOUDINARY_API_SECRET), false);

      nextResult = "not found";
      const second = await request(baseUrl, "/api/uploads/cleanup", {
        method: "POST",
        token: ADMIN_TOKEN,
        body: { publicId: CATEGORY_NEW_ID },
      });
      assert.equal(second.status, 200);
      assert.equal(second.json.data.alreadyMissing, true);
    },
  );

  assert.equal(destroyed.length, 2);
  assert.equal(destroyed[0].publicId, PRODUCT_NEW_ID);
  assert.equal(destroyed[1].publicId, CATEGORY_NEW_ID);
});

test("POST /api/uploads/cleanup refuses to delete assets still referenced by a product or category", async () => {
  const destroyed = [];

  await withAdminAuth(
    Admin,
    [
      [Product, "exists", async (filter) => ({ _id: "referencing-product", filter })],
      [Category, "exists", async () => null],
      [cloudinary.uploader, "destroy", destroyRecorder(destroyed)],
    ],
    async () => {
      const productRef = await request(baseUrl, "/api/uploads/cleanup", {
        method: "POST",
        token: ADMIN_TOKEN,
        body: { publicId: PRODUCT_OLD_ID },
      });
      assert.equal(productRef.status, 409);
      assert.equal(
        productRef.json.message,
        "This image is still in use and cannot be removed.",
      );
    },
  );

  await withAdminAuth(
    Admin,
    [
      [Product, "exists", async () => null],
      [Category, "exists", async () => ({ _id: "referencing-category" })],
      [cloudinary.uploader, "destroy", destroyRecorder(destroyed)],
    ],
    async () => {
      const categoryRef = await request(baseUrl, "/api/uploads/cleanup", {
        method: "POST",
        token: ADMIN_TOKEN,
        body: { publicId: CATEGORY_OLD_ID },
      });
      assert.equal(categoryRef.status, 409);
    },
  );

  assert.deepEqual(destroyed, []);
});

test("POST /api/uploads/cleanup queues failed Cloudinary deletions, returns a safe error, and never leaks secrets", async () => {
  const cleanupTasks = [];
  const logged = [];
  const originalError = console.error;
  console.error = (...args) => logged.push(args.join(" "));

  try {
    await withAdminAuth(
      Admin,
      [
        [Product, "exists", async () => null],
        [Category, "exists", async () => null],
        [
          cloudinary.uploader,
          "destroy",
          async () => {
            throw { http_code: 500, message: "raw sdk failure with details" };
          },
        ],
        [
          ImageCleanupTask,
          "updateOne",
          async (filter, update, options) => {
            cleanupTasks.push({ filter, update, options });
            return { acknowledged: true };
          },
        ],
      ],
      async () => {
        const result = await request(baseUrl, "/api/uploads/cleanup", {
          method: "POST",
          token: ADMIN_TOKEN,
          body: { publicId: PRODUCT_NEW_ID },
        });
        assert.equal(result.status, 502);
        assert.match(result.json.message, /queued for retry/i);
        assert.equal(result.text.includes(CLOUD_ENV.CLOUDINARY_API_SECRET), false);
        assert.equal(result.text.includes("raw sdk failure"), false);
      },
    );
  } finally {
    console.error = originalError;
  }

  assert.equal(cleanupTasks.length, 1);
  assert.equal(cleanupTasks[0].options.upsert, true);
  assert.equal(cleanupTasks[0].update.$set.kind, "product");
  assert.match(cleanupTasks[0].update.$set.reason, /HTTP 500/);
  assert.equal(logged.join("\n").includes(CLOUD_ENV.CLOUDINARY_API_SECRET), false);
});

test("POST /api/uploads/cleanup queues and returns 503 when Cloudinary is not configured", async () => {
  await withEnv(
    {
      CLOUDINARY_CLOUD_NAME: undefined,
      CLOUDINARY_API_KEY: undefined,
      CLOUDINARY_API_SECRET: undefined,
    },
    async () => {
      const cleanupTasks = [];
      const destroyed = [];
      const originalError = console.error;
      console.error = () => {};
      try {
        await withAdminAuth(
          Admin,
          [
            [Product, "exists", async () => null],
            [Category, "exists", async () => null],
            [cloudinary.uploader, "destroy", destroyRecorder(destroyed)],
            [
              ImageCleanupTask,
              "updateOne",
              async (filter, update, options) => {
                cleanupTasks.push({ filter, update, options });
                return { acknowledged: true };
              },
            ],
          ],
          async () => {
            const result = await request(baseUrl, "/api/uploads/cleanup", {
              method: "POST",
              token: ADMIN_TOKEN,
              body: { publicId: PRODUCT_NEW_ID },
            });
            assert.equal(result.status, 503);
            assert.match(result.json.message, /not configured/i);
          },
        );
      } finally {
        console.error = originalError;
      }
      assert.equal(destroyed.length, 0);
      assert.equal(cleanupTasks.length, 1);
      assert.equal(cleanupTasks[0].update.$set.kind, "product");
    },
  );
});

/* ------------------------------------------------------- retry service */

test("retryPendingImageCleanups deletes unreferenced assets, skips referenced assets, and counts failures", async () => {
  const tasks = [
    {
      _id: "task-1",
      publicId: PRODUCT_NEW_ID,
      kind: "product",
      createdAt: NOW,
    },
    {
      _id: "task-2",
      publicId: PRODUCT_OLD_ID,
      kind: "product",
      createdAt: NOW,
    },
    {
      _id: "task-3",
      publicId: CATEGORY_NEW_ID,
      kind: "category",
      createdAt: NOW,
    },
  ];
  const deletedTaskIds = [];
  const updatedTasks = [];
  const destroyed = [];

  await withPatches(
    [
      [
        ImageCleanupTask,
        "find",
        () => mockQuery(tasks),
      ],
      [
        ImageCleanupTask,
        "deleteOne",
        async (filter) => {
          deletedTaskIds.push(filter);
          return { deletedCount: 1 };
        },
      ],
      [
        ImageCleanupTask,
        "updateOne",
        async (filter, update) => {
          updatedTasks.push({ filter, update });
          return { acknowledged: true };
        },
      ],
      [
        Product,
        "exists",
        async (filter) =>
          filter["images.publicId"] === PRODUCT_OLD_ID
            ? { _id: "still-referenced" }
            : null,
      ],
      [Category, "exists", async () => null],
      [
        cloudinary.uploader,
        "destroy",
        async (publicId, options) => {
          destroyed.push({ publicId, options });
          if (publicId === CATEGORY_NEW_ID) {
            throw { http_code: 503 };
          }
          return { result: "ok" };
        },
      ],
    ],
    async () => {
      const summary = await retryPendingImageCleanups({ limit: 10 });
      assert.deepEqual(summary, {
        processed: 3,
        deleted: 1,
        skipped: 1,
        failed: 1,
      });
    },
  );

  assert.deepEqual(destroyed, [
    {
      publicId: PRODUCT_NEW_ID,
      options: { resource_type: "image", invalidate: true },
    },
    {
      publicId: CATEGORY_NEW_ID,
      options: { resource_type: "image", invalidate: true },
    },
  ]);
  assert.deepEqual(deletedTaskIds, [{ _id: "task-1" }]);
  assert.equal(updatedTasks.length, 1);
  assert.equal(updatedTasks[0].filter._id, "task-3");
  assert.match(updatedTasks[0].update.$set.reason, /HTTP 503/);
});

/* ---------------------------------------------------------------- compatibility */

test("Cloudinary image metadata is preserved for admins and hidden from public product responses", async () => {
  const images = [
    {
      url: cloudUrl(PRODUCT_NEW_ID),
      publicId: PRODUCT_NEW_ID,
      alt: "Uploaded laptop",
      isPrimary: true,
    },
  ];

  await withPatches(
    [
      [
        Product,
        "findOne",
        () =>
          mockQuery(
            productDoc({ category: categoryDoc(), images }),
          ),
      ],
    ],
    async () => {
      const publicDetail = await request(baseUrl, "/api/products/asus-rog-strix-g16");
      assert.equal(publicDetail.status, 200);
      assert.equal(publicDetail.json.data.images[0].url, cloudUrl(PRODUCT_NEW_ID));
      assert.equal("publicId" in publicDetail.json.data.images[0], false);
      assert.equal("wholesalePrice" in publicDetail.json.data, false);
      assert.equal(publicDetail.text.includes(CLOUD_ENV.CLOUDINARY_API_SECRET), false);
    },
  );

  await withAdminAuth(
    Admin,
    [
      [Product, "findById", () => mockQuery(productDoc({ category: categoryDoc(), images }))],
    ],
    async () => {
      const adminDetail = await request(
        baseUrl,
        `/api/products/admin/${PRODUCT_ID}`,
        { token: ADMIN_TOKEN },
      );
      assert.equal(adminDetail.status, 200);
      assert.equal(adminDetail.json.data.images[0].publicId, PRODUCT_NEW_ID);
      assert.equal(adminDetail.json.data.images[0].url, cloudUrl(PRODUCT_NEW_ID));
      assert.equal(adminDetail.json.data.wholesalePrice, 230000);
    },
  );

  await withPatches(
    [
      [Category, "findOne", () => mockQuery(categoryDoc({ image: managedCategoryImage(CATEGORY_NEW_ID) }))],
      [Product, "countDocuments", async () => 1],
    ],
    async () => {
      const publicCategory = await request(baseUrl, "/api/categories/gaming-laptops");
      assert.equal(publicCategory.status, 200);
      assert.equal(publicCategory.json.data.image.url, cloudUrl(CATEGORY_NEW_ID));
      assert.equal("publicId" in publicCategory.json.data.image, false);
    },
  );

  await withAdminAuth(
    Admin,
    [
      [Category, "findById", () => mockQuery(categoryDoc({ image: managedCategoryImage(CATEGORY_NEW_ID) }))],
      [Product, "countDocuments", async () => 1],
    ],
    async () => {
      const adminCategory = await request(
        baseUrl,
        `/api/categories/admin/${CATEGORY_ID}`,
        { token: ADMIN_TOKEN },
      );
      assert.equal(adminCategory.status, 200);
      assert.equal(adminCategory.json.data.image.publicId, CATEGORY_NEW_ID);
      assert.equal(adminCategory.json.data.image.url, cloudUrl(CATEGORY_NEW_ID));
    },
  );
});
