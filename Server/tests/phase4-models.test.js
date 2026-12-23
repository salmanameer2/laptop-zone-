const { test } = require("node:test");
const assert = require("node:assert/strict");
const mongoose = require("mongoose");

const Product = require("../models/Product");
const Category = require("../models/Category");
const Inventory = require("../models/Inventory");
const Inquiry = require("../models/Inquiry");
const { computeStockState } = require("../utils/serializers");

const CATEGORY_ID = new mongoose.Types.ObjectId();
const PRODUCT_ID = new mongoose.Types.ObjectId();

function draftProduct(overrides = {}) {
  return new Product({
    name: "Dell Latitude 5540",
    slug: "dell-latitude-5540",
    sku: "LZ-DELL-5540",
    brand: "Dell",
    category: CATEGORY_ID,
    type: "Laptop",
    condition: "New",
    retailPrice: 180000,
    wholesalePrice: 165000,
    status: "Draft",
    ...overrides,
  });
}

async function expectValidationError(document, field) {
  await assert.rejects(
    () => document.validate(),
    (error) => {
      assert.equal(error.name, "ValidationError");
      const keys = Object.keys(error.errors);
      assert.ok(
        keys.some((key) => key === field || key.startsWith(`${field}.`)),
        `expected a validation error on "${field}", got: ${keys.join(", ")}`,
      );
      return true;
    },
  );
}

test("Product model validates required fields, enums, and positive prices", async () => {
  const valid = draftProduct();
  await valid.validate();

  await expectValidationError(
    new Product({
      sku: "SKU-NO-NAME",
      brand: "Dell",
      category: CATEGORY_ID,
      type: "Laptop",
      retailPrice: 100,
      wholesalePrice: 90,
    }),
    "name",
  );

  await expectValidationError(
    new Product({
      name: "No SKU Product",
      slug: "no-sku-product",
      brand: "Dell",
      category: CATEGORY_ID,
      type: "Laptop",
      retailPrice: 100,
      wholesalePrice: 90,
    }),
    "sku",
  );

  await expectValidationError(
    new Product({
      name: "Missing Category",
      slug: "missing-category",
      sku: "SKU-MISSING-CAT",
      brand: "Dell",
      type: "Laptop",
      retailPrice: 100,
      wholesalePrice: 90,
    }),
    "category",
  );

  await expectValidationError(draftProduct({ retailPrice: -5 }), "retailPrice");
  await expectValidationError(draftProduct({ retailPrice: 0 }), "retailPrice");
  await expectValidationError(
    draftProduct({ wholesalePrice: 0 }),
    "wholesalePrice",
  );
  await expectValidationError(draftProduct({ condition: "Broken" }), "condition");
  await expectValidationError(draftProduct({ status: "Published" }), "status");
  await expectValidationError(draftProduct({ type: "Desktop" }), "type");
  await expectValidationError(
    draftProduct({ sku: "invalid sku with spaces" }),
    "sku",
  );
});

test("Product model rejects wholesale price above retail price", async () => {
  await expectValidationError(
    draftProduct({ retailPrice: 100000, wholesalePrice: 120000 }),
    "wholesalePrice",
  );

  // Equal prices are allowed.
  const equal = draftProduct({ retailPrice: 100000, wholesalePrice: 100000 });
  await equal.validate();
});

test("Product model requires at least one image only for Active products", async () => {
  const draft = draftProduct({ status: "Draft", images: [] });
  await draft.validate();

  const archived = draftProduct({ status: "Archived", images: [] });
  await archived.validate();

  const active = draftProduct({ status: "Active", images: [] });
  await expectValidationError(active, "images");
  assert.match(
    active.errors.images.message,
    /At least one image is required for active products/,
  );

  const activeWithImage = draftProduct({
    status: "Active",
    images: [{ url: "/images/products/dell-5540.jpg", alt: "Dell 5540" }],
  });
  await activeWithImage.validate();
  assert.equal(activeWithImage.images[0].isPrimary, true);
});

test("Product model normalizes slugs and keeps exactly one primary image", async () => {
  const product = draftProduct({
    slug: undefined,
    images: [
      { url: "/a.jpg", isPrimary: false },
      { url: "/b.jpg", isPrimary: true },
      { url: "/c.jpg", isPrimary: true },
    ],
  });
  await product.validate();

  assert.equal(product.slug, "dell-latitude-5540");
  assert.deepEqual(
    product.images.map((image) => image.isPrimary),
    [false, true, false],
  );

  const productWithoutPrimary = draftProduct({
    images: [{ url: "/a.jpg" }, { url: "/b.jpg" }],
  });
  await productWithoutPrimary.validate();
  assert.deepEqual(
    productWithoutPrimary.images.map((image) => image.isPrimary),
    [true, false],
  );
});

test("Product model rejects unsafe image URLs and too many images", async () => {
  await expectValidationError(
    draftProduct({
      images: [{ url: "javascript:alert(1)" }],
    }),
    "images",
  );

  const tooMany = Array.from({ length: 13 }, (_, index) => ({
    url: `/images/${index}.jpg`,
  }));
  await expectValidationError(draftProduct({ images: tooMany }), "images");
});

test("Product serialization never exposes wholesalePrice by default", () => {
  const product = draftProduct({ wholesalePrice: 165000 });
  const json = product.toJSON();
  const object = product.toObject();

  assert.equal("wholesalePrice" in json, false);
  assert.equal("wholesalePrice" in object, false);
  assert.equal("__v" in json, false);
  assert.equal("wholesalePrice" in product.toObject({ transform: false }), true);

  const adminSerializer = require("../utils/serializers").toAdminProduct;
  assert.equal(adminSerializer(product).wholesalePrice, 165000);
});

test("Category model auto-generates slugs and validates type, status, and name", async () => {
  const category = new Category({ name: "Gaming Laptops!", type: "Laptop" });
  await category.validate();
  assert.equal(category.slug, "gaming-laptops");
  assert.equal(category.status, "Active");
  assert.deepEqual(category.image.toObject(), {
    url: "",
    publicId: "",
    alt: "",
  });

  await expectValidationError(
    new Category({ name: "Tablets", type: "Tablet" }),
    "type",
  );
  await expectValidationError(
    new Category({ name: "Accessories", type: "Accessory", status: "Hidden" }),
    "status",
  );
  await expectValidationError(
    new Category({ type: "Laptop" }),
    "name",
  );
  await expectValidationError(
    new Category({
      name: "Bad Image",
      slug: "bad-image",
      type: "Laptop",
      image: { url: "javascript:alert(1)" },
    }),
    "image.url",
  );
});

test("Inventory model rejects negative and non-integer quantities", async () => {
  const valid = new Inventory({
    product: PRODUCT_ID,
    quantity: 10,
    lowStockThreshold: 3,
  });
  await valid.validate();
  assert.equal(valid.isLowStock, false);
  assert.equal(valid.isOutOfStock, false);
  assert.equal(valid.stockStatus, "in_stock");

  await expectValidationError(
    new Inventory({ product: PRODUCT_ID, quantity: -1 }),
    "quantity",
  );
  await expectValidationError(
    new Inventory({ product: PRODUCT_ID, quantity: 1.5 }),
    "quantity",
  );
  await expectValidationError(
    new Inventory({ product: PRODUCT_ID, lowStockThreshold: -2 }),
    "lowStockThreshold",
  );
  await expectValidationError(
    new Inventory({ product: PRODUCT_ID, lowStockThreshold: 0.5 }),
    "lowStockThreshold",
  );
});

test("Inventory model exposes low-stock and out-of-stock state", () => {
  const low = new Inventory({
    product: PRODUCT_ID,
    quantity: 3,
    lowStockThreshold: 5,
  });
  assert.equal(low.isLowStock, true);
  assert.equal(low.isOutOfStock, false);
  assert.equal(low.stockStatus, "low_stock");

  const atThreshold = new Inventory({
    product: PRODUCT_ID,
    quantity: 5,
    lowStockThreshold: 5,
  });
  assert.equal(atThreshold.isLowStock, true);

  const out = new Inventory({
    product: PRODUCT_ID,
    quantity: 0,
    lowStockThreshold: 5,
  });
  assert.equal(out.isOutOfStock, true);
  assert.equal(out.isLowStock, false);
  assert.equal(out.stockStatus, "out_of_stock");

  const json = out.toJSON();
  assert.equal(json.isOutOfStock, true);
  assert.equal(json.isLowStock, false);
  assert.equal(json.stockStatus, "out_of_stock");
});

test("computeStockState covers boundary combinations", () => {
  assert.equal(computeStockState(0, 5).stockStatus, "out_of_stock");
  assert.equal(computeStockState(1, 5).stockStatus, "low_stock");
  assert.equal(computeStockState(5, 5).stockStatus, "low_stock");
  assert.equal(computeStockState(6, 5).stockStatus, "in_stock");
  assert.equal(computeStockState(0, 0).stockStatus, "out_of_stock");
  assert.equal(computeStockState(1, 0).stockStatus, "in_stock");
  assert.equal(computeStockState(10, 5).isLowStock, false);
  assert.equal(computeStockState(10, 5).isOutOfStock, false);
});

test("Inquiry model validates email, phone, type, and message length", async () => {
  const valid = new Inquiry({
    customerName: "Ali Raza",
    email: "ALI@Example.com ",
    phone: "+92 300 1234567",
    subject: "General question",
    message: "I would like to know your showroom timings in Lahore.",
  });
  await valid.validate();
  assert.equal(valid.email, "ali@example.com");
  assert.equal(valid.inquiryType, "General");
  assert.equal(valid.status, "New");
  assert.equal(valid.isRead, false);
  assert.equal(valid.product, null);

  const base = {
    customerName: "Ali Raza",
    email: "ali@example.com",
    phone: "+92 300 1234567",
    subject: "General question",
    message: "I would like to know your showroom timings in Lahore.",
  };

  await expectValidationError(new Inquiry({ ...base, email: "not-an-email" }), "email");
  await expectValidationError(new Inquiry({ ...base, phone: "abc" }), "phone");
  await expectValidationError(new Inquiry({ ...base, inquiryType: "Complaint" }), "inquiryType");
  await expectValidationError(
    new Inquiry({ ...base, message: "Too short" }),
    "message",
  );
  await expectValidationError(
    new Inquiry({ ...base, message: "x".repeat(2001) }),
    "message",
  );
  await expectValidationError(
    new Inquiry({ ...base, status: "Closed" }),
    "status",
  );
  await expectValidationError(new Inquiry({ ...base, customerName: "" }), "customerName");
  await expectValidationError(new Inquiry({ ...base, subject: "" }), "subject");
});

test("Phase 4 models define the required indexes", () => {
  function indexedFields(schema) {
    return schema.indexes().map(([keys, options]) => ({
      field: Object.keys(keys)[0],
      direction: Object.values(keys)[0],
      unique: Boolean(options.unique),
    }));
  }

  const productIndexes = indexedFields(Product.schema);
  for (const field of ["sku", "slug", "category", "brand", "status", "type"]) {
    assert.ok(
      productIndexes.some((index) => index.field === field),
      `Product should index "${field}"`,
    );
  }
  assert.equal(
    productIndexes.find((index) => index.field === "sku").unique,
    true,
  );
  assert.equal(
    productIndexes.find((index) => index.field === "slug").unique,
    true,
  );

  const categoryIndexes = indexedFields(Category.schema);
  assert.ok(
    categoryIndexes.some((index) => index.field === "slug" && index.unique),
  );

  const inventoryIndexes = indexedFields(Inventory.schema);
  assert.ok(
    inventoryIndexes.some(
      (index) => index.field === "product" && index.unique,
    ),
  );

  const inquiryIndexes = indexedFields(Inquiry.schema);
  assert.ok(inquiryIndexes.some((index) => index.field === "status"));
  assert.ok(
    inquiryIndexes.some(
      (index) => index.field === "createdAt" && index.direction === -1,
    ),
  );
});
