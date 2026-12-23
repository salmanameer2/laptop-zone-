const jwt = require("jsonwebtoken");
const mongoose = require("mongoose");

const JWT_SECRET = "phase4-test-only-jwt-secret-0123456789abcdef";
const TOKEN_ISSUER = "laptop-zone-api";
const TOKEN_AUDIENCE = "laptop-zone-admin";

const ADMIN_ID = new mongoose.Types.ObjectId();
const CATEGORY_ID = new mongoose.Types.ObjectId();
const CATEGORY_B_ID = new mongoose.Types.ObjectId();
const PRODUCT_ID = new mongoose.Types.ObjectId();
const INVENTORY_ID = new mongoose.Types.ObjectId();
const INQUIRY_ID = new mongoose.Types.ObjectId();
const NOW = new Date("2026-01-01T00:00:00.000Z");

const ADMIN_TOKEN = jwt.sign({ role: "admin" }, JWT_SECRET, {
  algorithm: "HS256",
  issuer: TOKEN_ISSUER,
  audience: TOKEN_AUDIENCE,
  subject: String(ADMIN_ID),
  expiresIn: "10m",
});

const activeAdmin = {
  _id: ADMIN_ID,
  name: "Test Admin",
  email: "admin@example.com",
  role: "admin",
  isActive: true,
};

/**
 * Sets the minimum environment so requiring ../server never touches a real
 * database. Must be called before requiring the Express app.
 */
function setTestEnv() {
  process.env.NODE_ENV = "test";
  process.env.PORT = "5000";
  process.env.MONGODB_URI = "mongodb://127.0.0.1:1/laptop_zone_test";
  process.env.JWT_SECRET = JWT_SECRET;
  process.env.JWT_EXPIRES_IN = "1h";
  process.env.CLIENT_URL = "http://localhost:5173";
  process.env.ADMIN_EMAIL = "admin@example.com";
  process.env.ADMIN_PASSWORD = "StrongPass123";
}

async function startListening(app) {
  const server = await new Promise((resolve, reject) => {
    const instance = app.listen(0, "127.0.0.1", () => resolve(instance));
    instance.once("error", reject);
  });
  return {
    server,
    baseUrl: `http://127.0.0.1:${server.address().port}`,
  };
}

function closeListening(server) {
  return new Promise((resolve) => server.close(resolve));
}

/**
 * Chainable Mongoose query stand-in. Awaiting the returned object resolves to
 * the provided result; every chain method records its arguments in `capture`.
 */
function mockQuery(result, capture = {}) {
  const query = {};
  for (const method of ["select", "populate", "sort", "skip", "limit"]) {
    query[method] = (...args) => {
      capture[method] = args;
      return query;
    };
  }
  query.lean = () => {
    capture.lean = true;
    return query;
  };
  query.then = (onFulfilled, onRejected) =>
    Promise.resolve(
      typeof result === "function" ? result() : result,
    ).then(onFulfilled, onRejected);
  query.catch = (onRejected) => query.then(undefined, onRejected);
  return query;
}

async function withPatches(patches, callback) {
  const applied = [];
  try {
    for (const [target, key, replacement] of patches) {
      applied.push([target, key, target[key]]);
      target[key] = replacement;
    }
    return await callback();
  } finally {
    for (const [target, key, original] of applied.reverse()) {
      target[key] = original;
    }
  }
}

async function withAdminAuth(Admin, patches, callback) {
  return withPatches(
    [[Admin, "findOne", () => mockQuery(activeAdmin)], ...patches],
    callback,
  );
}

/**
 * @param {string} baseUrl
 * @param {string} pathname
 * @param {{ method?: string, body?: unknown, token?: string, headers?: Record<string,string>, rawBody?: string }} [options]
 */
async function request(baseUrl, pathname, options = {}) {
  const { method = "GET", body, token, headers: extraHeaders = {}, rawBody } = options;
  const headers = { ...extraHeaders };
  if (token) headers.Authorization = `Bearer ${token}`;

  let payload;
  if (rawBody !== undefined) {
    headers["Content-Type"] = headers["Content-Type"] || "application/json";
    payload = rawBody;
  } else if (body !== undefined) {
    headers["Content-Type"] = "application/json";
    payload = JSON.stringify(body);
  }

  const response = await fetch(`${baseUrl}${pathname}`, {
    method,
    headers,
    body: payload,
  });
  const text = await response.text();
  let json = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    json = null;
  }
  return { response, status: response.status, json, text };
}

function categoryDoc(overrides = {}) {
  return {
    _id: CATEGORY_ID,
    name: "Gaming Laptops",
    slug: "gaming-laptops",
    description: "High performance gaming laptops",
    type: "Laptop",
    image: {
      url: "/images/categories/laptops.jpg",
      publicId: "lz/categories/laptops",
      alt: "Gaming laptops",
    },
    status: "Active",
    createdAt: NOW,
    updatedAt: NOW,
    ...overrides,
  };
}

function productDoc(overrides = {}) {
  return {
    _id: PRODUCT_ID,
    name: "ASUS ROG Strix G16",
    slug: "asus-rog-strix-g16",
    sku: "LZ-ROG-G16",
    brand: "ASUS",
    category: categoryDoc(),
    type: "Laptop",
    condition: "New",
    shortDescription: "Gaming laptop with RTX graphics",
    description: "A detailed description of the ASUS ROG Strix G16.",
    specifications: {
      processor: "Intel Core i7-13650HX",
      ram: "16GB DDR5",
      storage: "1TB NVMe SSD",
      graphics: "NVIDIA RTX 4060 8GB",
      display: "16-inch QHD+ 240Hz",
      additional: [{ label: "Warranty", value: "1 Year International" }],
    },
    retailPrice: 250000,
    wholesalePrice: 230000,
    images: [
      {
        url: "/images/products/rog-strix-g16.jpg",
        publicId: "lz/products/rog-strix-g16",
        alt: "ASUS ROG Strix G16 front view",
        isPrimary: true,
      },
    ],
    featured: true,
    status: "Active",
    createdAt: NOW,
    updatedAt: NOW,
    ...overrides,
  };
}

function inventoryProductDoc(overrides = {}) {
  return {
    _id: PRODUCT_ID,
    name: "ASUS ROG Strix G16",
    sku: "LZ-ROG-G16",
    brand: "ASUS",
    type: "Laptop",
    status: "Active",
    retailPrice: 250000,
    images: [
      { url: "/images/products/rog-strix-g16.jpg", isPrimary: true },
    ],
    ...overrides,
  };
}

function inventoryDoc(overrides = {}) {
  return {
    _id: INVENTORY_ID,
    product: inventoryProductDoc(),
    quantity: 10,
    lowStockThreshold: 3,
    createdAt: NOW,
    updatedAt: NOW,
    ...overrides,
  };
}

function inquiryDoc(overrides = {}) {
  return {
    _id: INQUIRY_ID,
    customerName: "Ali Raza",
    email: "ali@example.com",
    phone: "+92 300 1234567",
    inquiryType: "Wholesale",
    product: { _id: PRODUCT_ID, name: "ASUS ROG Strix G16", slug: "asus-rog-strix-g16", sku: "LZ-ROG-G16" },
    subject: "Bulk order for office",
    message: "I need 20 laptops for my office in Lahore.",
    status: "New",
    isRead: false,
    createdAt: NOW,
    updatedAt: NOW,
    ...overrides,
  };
}

function validProductBody(overrides = {}) {
  return {
    name: "ASUS ROG Strix G16",
    slug: "asus-rog-strix-g16",
    sku: "LZ-ROG-G16",
    brand: "ASUS",
    category: String(CATEGORY_ID),
    type: "Laptop",
    condition: "New",
    shortDescription: "Gaming laptop with RTX graphics",
    description: "A detailed description of the ASUS ROG Strix G16.",
    specifications: {
      processor: "Intel Core i7-13650HX",
      ram: "16GB DDR5",
      storage: "1TB NVMe SSD",
      graphics: "NVIDIA RTX 4060 8GB",
      display: "16-inch QHD+ 240Hz",
      additional: [{ label: "Warranty", value: "1 Year International" }],
    },
    retailPrice: 250000,
    wholesalePrice: 230000,
    images: [
      {
        url: "/images/products/rog-strix-g16.jpg",
        publicId: "lz/products/rog-strix-g16",
        alt: "ASUS ROG Strix G16 front view",
        isPrimary: true,
      },
    ],
    featured: true,
    status: "Active",
    ...overrides,
  };
}

function validInquiryBody(overrides = {}) {
  return {
    customerName: "Ali Raza",
    email: "ali@example.com",
    phone: "+92 300 1234567",
    inquiryType: "Wholesale",
    subject: "Bulk order for office",
    message: "I need 20 laptops for my office in Lahore.",
    ...overrides,
  };
}

module.exports = {
  ADMIN_ID,
  ADMIN_TOKEN,
  CATEGORY_B_ID,
  CATEGORY_ID,
  INQUIRY_ID,
  INVENTORY_ID,
  JWT_SECRET,
  NOW,
  PRODUCT_ID,
  activeAdmin,
  categoryDoc,
  closeListening,
  inquiryDoc,
  inventoryDoc,
  inventoryProductDoc,
  mockQuery,
  productDoc,
  request,
  setTestEnv,
  startListening,
  validInquiryBody,
  validProductBody,
  withAdminAuth,
  withPatches,
};
