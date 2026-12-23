const {
  DEFAULT_LOW_STOCK_THRESHOLD,
  DEFAULT_PRODUCT_LIST_LIMIT,
  MAX_ADDITIONAL_SPECIFICATIONS,
  MAX_ADMIN_LIST_LIMIT,
  MAX_FEATURED_PRODUCTS_LIMIT,
  MAX_HIGHLIGHT_LENGTH,
  MAX_LIST_PRICE,
  MAX_PRICE,
  MAX_PRODUCT_BADGES,
  MAX_PRODUCT_HIGHLIGHTS,
  MAX_PRODUCT_IMAGES,
  MAX_PUBLIC_PRODUCT_LIST_LIMIT,
  MAX_STOCK_QUANTITY,
  PRODUCT_BADGES,
  PRODUCT_CONDITIONS,
  PRODUCT_STATUSES,
  PRODUCT_TYPES,
} = require("../utils/catalogConstants");
const {
  generateSlug,
  hasOwn,
  isAllowedImageUrl,
  isPlainObject,
  isValidObjectIdString,
  isValidSlug,
  matchEnum,
  parseBooleanQuery,
  parseNonNegativeNumberQuery,
  parsePaginationQuery,
  readQueryParam,
} = require("./commonValidators");

const SKU_PATTERN = /^[A-Z0-9][A-Z0-9._-]*$/;
const SPEC_TEXT_MAX_LENGTH = 160;
const SLUG_MAX_LENGTH = 200;

const PRODUCT_SORT_OPTIONS = Object.freeze({
  newest: Object.freeze({ createdAt: -1, _id: -1 }),
  oldest: Object.freeze({ createdAt: 1, _id: 1 }),
  price_asc: Object.freeze({ retailPrice: 1, _id: 1 }),
  price_desc: Object.freeze({ retailPrice: -1, _id: 1 }),
  name_asc: Object.freeze({ name: 1, _id: 1 }),
  name_desc: Object.freeze({ name: -1, _id: 1 }),
  featured: Object.freeze({
    featured: -1,
    featuredOrder: 1,
    createdAt: -1,
    _id: -1,
  }),
  featured_order: Object.freeze({
    featured: -1,
    featuredOrder: 1,
    createdAt: -1,
    _id: -1,
  }),
});

const PRODUCT_UPDATE_FIELDS = Object.freeze([
  "name",
  "slug",
  "sku",
  "brand",
  "category",
  "type",
  "condition",
  "shortDescription",
  "description",
  "specifications",
  "retailPrice",
  "wholesalePrice",
  "salePrice",
  "saleStartDate",
  "saleEndDate",
  "badges",
  "highlights",
  "images",
  "featured",
  "featuredOrder",
  "status",
]);

const SPEC_KEYS = Object.freeze([
  "processor",
  "ram",
  "storage",
  "graphics",
  "display",
  "operatingSystem",
  "connectivity",
  "battery",
]);

function parseName(raw, errors, value) {
  if (typeof raw !== "string") {
    errors.push("Product name is required.");
    return;
  }
  const name = raw.trim();
  if (!name) {
    errors.push("Product name is required.");
  } else if (name.length < 2) {
    errors.push("Product name must be at least 2 characters.");
  } else if (name.length > 160) {
    errors.push("Product name must be 160 characters or fewer.");
  } else {
    value.name = name;
  }
}

function parseSlug(raw, errors, value) {
  if (raw === undefined || raw === null || raw === "") return;
  if (typeof raw !== "string") {
    errors.push("Slug must be a string.");
    return;
  }
  const slug = raw.trim().toLowerCase();
  if (!slug) return;
  if (!isValidSlug(slug, SLUG_MAX_LENGTH)) {
    errors.push(
      "Slug must contain only lowercase letters, numbers, and hyphens (max 200 characters).",
    );
    return;
  }
  value.slug = slug;
}

function parseSku(raw, errors, value) {
  if (typeof raw !== "string") {
    errors.push("SKU is required.");
    return;
  }
  const sku = raw.trim().toUpperCase();
  if (!sku) {
    errors.push("SKU is required.");
  } else if (sku.length > 40) {
    errors.push("SKU must be 40 characters or fewer.");
  } else if (!SKU_PATTERN.test(sku)) {
    errors.push(
      "SKU may contain only letters, numbers, dots, underscores, and hyphens.",
    );
  } else {
    value.sku = sku;
  }
}

function parseBrand(raw, errors, value) {
  if (typeof raw !== "string") {
    errors.push("Brand is required.");
    return;
  }
  const brand = raw.trim();
  if (!brand) {
    errors.push("Brand is required.");
  } else if (brand.length > 80) {
    errors.push("Brand must be 80 characters or fewer.");
  } else {
    value.brand = brand;
  }
}

function parseCategory(raw, errors, value) {
  if (typeof raw !== "string" || !isValidObjectIdString(raw.trim())) {
    errors.push("A valid category reference is required.");
    return;
  }
  value.category = raw.trim().toLowerCase();
}

function parseType(raw, errors, value) {
  const type = matchEnum(raw, PRODUCT_TYPES);
  if (!type) {
    errors.push(`Type must be one of: ${PRODUCT_TYPES.join(", ")}.`);
    return;
  }
  value.type = type;
}

function parseCondition(raw, errors, value) {
  const condition = matchEnum(raw, PRODUCT_CONDITIONS);
  if (!condition) {
    errors.push(`Condition must be one of: ${PRODUCT_CONDITIONS.join(", ")}.`);
    return;
  }
  value.condition = condition;
}

function parseStatus(raw, errors, value) {
  const status = matchEnum(raw, PRODUCT_STATUSES);
  if (!status) {
    errors.push(`Status must be one of: ${PRODUCT_STATUSES.join(", ")}.`);
    return;
  }
  value.status = status;
}

function parseOptionalText(
  raw,
  { fieldName, label, maxLength, value, errors, allowNull = false },
) {
  if (raw === undefined || raw === null || (allowNull && raw === "")) {
    value[fieldName] = "";
    return;
  }
  if (typeof raw !== "string") {
    errors.push(`${label} must be a string.`);
    return;
  }
  const text = raw.trim();
  if (text.length > maxLength) {
    errors.push(`${label} must be ${maxLength} characters or fewer.`);
    return;
  }
  value[fieldName] = text;
}

function emptySpecifications() {
  return {
    processor: "",
    ram: "",
    storage: "",
    graphics: "",
    display: "",
    operatingSystem: "",
    connectivity: "",
    battery: "",
    additional: [],
  };
}

function parseSpecifications(raw, errors) {
  const specs = emptySpecifications();

  if (raw === undefined || raw === null) return specs;
  if (!isPlainObject(raw)) {
    errors.push("Specifications must be an object.");
    return specs;
  }

  for (const key of SPEC_KEYS) {
    const fieldValue = raw[key];
    if (fieldValue === undefined || fieldValue === null || fieldValue === "") {
      continue;
    }
    if (typeof fieldValue !== "string") {
      errors.push(`Specifications ${key} must be a string.`);
      continue;
    }
    const text = fieldValue.trim();
    if (text.length > SPEC_TEXT_MAX_LENGTH) {
      errors.push(
        `Specifications ${key} must be ${SPEC_TEXT_MAX_LENGTH} characters or fewer.`,
      );
      continue;
    }
    specs[key] = text;
  }

  const additional = raw.additional;
  if (additional === undefined || additional === null) return specs;

  if (!Array.isArray(additional)) {
    errors.push("Additional specifications must be an array.");
    return specs;
  }
  if (additional.length > MAX_ADDITIONAL_SPECIFICATIONS) {
    errors.push(
      `At most ${MAX_ADDITIONAL_SPECIFICATIONS} additional specifications are allowed.`,
    );
    return specs;
  }

  additional.forEach((entry, index) => {
    const position = index + 1;
    if (!isPlainObject(entry)) {
      errors.push(`Additional specification ${position} must be an object.`);
      return;
    }
    const label = typeof entry.label === "string" ? entry.label.trim() : "";
    const specValue =
      typeof entry.value === "string" ? entry.value.trim() : "";

    if (!label) {
      errors.push(`Additional specification ${position} requires a label.`);
    } else if (label.length > 80) {
      errors.push(
        `Additional specification ${position} label must be 80 characters or fewer.`,
      );
    }
    if (!specValue) {
      errors.push(`Additional specification ${position} requires a value.`);
    } else if (specValue.length > 200) {
      errors.push(
        `Additional specification ${position} value must be 200 characters or fewer.`,
      );
    }
    if (label && specValue && label.length <= 80 && specValue.length <= 200) {
      specs.additional.push({ label, value: specValue });
    }
  });

  return specs;
}

function parsePrice(raw, { fieldName, label, value, errors }) {
  if (raw === undefined || raw === null) {
    errors.push(`${label} is required.`);
    return;
  }
  if (typeof raw !== "number" || !Number.isFinite(raw)) {
    errors.push(`${label} must be a valid number.`);
    return;
  }
  if (raw <= 0) {
    errors.push(`${label} must be greater than 0.`);
    return;
  }
  if (raw > MAX_PRICE) {
    errors.push(`${label} must not exceed ${MAX_PRICE}.`);
    return;
  }
  value[fieldName] = raw;
}

function parseSalePrice(raw, errors, value) {
  if (raw === undefined || raw === null || raw === "") {
    value.salePrice = null;
    return;
  }
  if (typeof raw !== "number" || !Number.isFinite(raw)) {
    errors.push("Sale price must be a valid number.");
    return;
  }
  if (raw <= 0) {
    errors.push("Sale price must be greater than 0.");
    return;
  }
  if (raw > MAX_PRICE) {
    errors.push(`Sale price must not exceed ${MAX_PRICE}.`);
    return;
  }
  value.salePrice = raw;
}

function parseOptionalDate(raw, { fieldName, label, errors, value }) {
  if (raw === undefined || raw === null || raw === "") {
    value[fieldName] = null;
    return;
  }
  if (typeof raw !== "string" && !(raw instanceof Date)) {
    errors.push(`${label} must be a valid date.`);
    return;
  }
  const date = new Date(raw);
  if (Number.isNaN(date.getTime())) {
    errors.push(`${label} must be a valid date.`);
    return;
  }
  value[fieldName] = date;
}

function parseBadges(raw, errors, value) {
  if (raw === undefined || raw === null) {
    value.badges = [];
    return;
  }
  if (!Array.isArray(raw)) {
    errors.push("Badges must be an array.");
    value.badges = [];
    return;
  }
  if (raw.length > MAX_PRODUCT_BADGES) {
    errors.push(`At most ${MAX_PRODUCT_BADGES} badges are allowed per product.`);
    value.badges = [];
    return;
  }
  const badges = [];
  raw.forEach((entry) => {
    const badge = matchEnum(entry, PRODUCT_BADGES);
    if (!badge) {
      errors.push(`Badges must be one of: ${PRODUCT_BADGES.join(", ")}.`);
      return;
    }
    if (!badges.includes(badge)) badges.push(badge);
  });
  value.badges = badges;
}

function parseHighlights(raw, errors, value) {
  if (raw === undefined || raw === null) {
    value.highlights = [];
    return;
  }
  if (!Array.isArray(raw)) {
    errors.push("Highlights must be an array of strings.");
    value.highlights = [];
    return;
  }
  if (raw.length > MAX_PRODUCT_HIGHLIGHTS) {
    errors.push(
      `At most ${MAX_PRODUCT_HIGHLIGHTS} highlights are allowed per product.`,
    );
    value.highlights = [];
    return;
  }
  const highlights = [];
  raw.forEach((entry, index) => {
    if (typeof entry !== "string") {
      errors.push(`Highlight ${index + 1} must be a string.`);
      return;
    }
    const text = entry.trim();
    if (!text) return;
    if (text.length > MAX_HIGHLIGHT_LENGTH) {
      errors.push(
        `Each highlight must be ${MAX_HIGHLIGHT_LENGTH} characters or fewer.`,
      );
      return;
    }
    if (!highlights.includes(text)) highlights.push(text);
  });
  value.highlights = highlights;
}

function parseFeaturedOrder(raw, errors, value) {
  if (raw === undefined || raw === null || raw === "") {
    value.featuredOrder = 0;
    return;
  }
  if (typeof raw !== "number" || !Number.isInteger(raw)) {
    errors.push("Featured order must be a whole number between 0 and 9999.");
    return;
  }
  if (raw < 0 || raw > 9999) {
    errors.push("Featured order must be a whole number between 0 and 9999.");
    return;
  }
  value.featuredOrder = raw;
}

function validateSaleFields(value, errors) {
  if (
    value.salePrice !== null &&
    value.salePrice !== undefined &&
    typeof value.retailPrice === "number" &&
    value.salePrice >= value.retailPrice
  ) {
    errors.push("Sale price must be below the retail price.");
  }
  if (value.saleStartDate && value.saleEndDate) {
    if (value.saleEndDate.getTime() < value.saleStartDate.getTime()) {
      errors.push("Sale end date must be on or after the sale start date.");
    }
  }
}

function parseImages(raw, errors) {
  if (raw === undefined || raw === null) return [];
  if (!Array.isArray(raw)) {
    errors.push("Images must be an array.");
    return [];
  }
  if (raw.length > MAX_PRODUCT_IMAGES) {
    errors.push(
      `A product can have at most ${MAX_PRODUCT_IMAGES} images.`,
    );
    return [];
  }

  const images = [];
  raw.forEach((entry, index) => {
    const position = index + 1;
    if (!isPlainObject(entry)) {
      errors.push(`Image ${position} must be an object.`);
      return;
    }

    const url = typeof entry.url === "string" ? entry.url.trim() : "";
    if (!url) {
      errors.push(`Image ${position} requires a URL.`);
    } else if (!isAllowedImageUrl(url)) {
      errors.push(
        `Image ${position} URL must be an http(s) URL or a local path starting with /.`,
      );
    }

    let publicId = "";
    if (entry.publicId !== undefined && entry.publicId !== null) {
      if (typeof entry.publicId !== "string") {
        errors.push(`Image ${position} public ID must be a string.`);
      } else {
        publicId = entry.publicId.trim();
        if (publicId.length > 200) {
          errors.push(`Image ${position} public ID must be 200 characters or fewer.`);
        }
      }
    }

    let alt = "";
    if (entry.alt !== undefined && entry.alt !== null) {
      if (typeof entry.alt !== "string") {
        errors.push(`Image ${position} alt text must be a string.`);
      } else {
        alt = entry.alt.trim();
        if (alt.length > 200) {
          errors.push(`Image ${position} alt text must be 200 characters or fewer.`);
        }
      }
    }

    let isPrimary = false;
    if (entry.isPrimary !== undefined && entry.isPrimary !== null) {
      if (typeof entry.isPrimary !== "boolean") {
        errors.push(`Image ${position} primary flag must be true or false.`);
      } else {
        isPrimary = entry.isPrimary;
      }
    }

    if (url) {
      images.push({
        url,
        publicId: publicId.slice(0, 200),
        alt: alt.slice(0, 200),
        isPrimary,
      });
    }
  });

  // Exactly one primary image is kept: the first image marked primary, or the
  // first image when none is marked.
  let primaryAssigned = false;
  for (const image of images) {
    if (image.isPrimary && !primaryAssigned) {
      primaryAssigned = true;
    } else {
      image.isPrimary = false;
    }
  }
  if (!primaryAssigned && images.length > 0) {
    images[0].isPrimary = true;
  }

  return images;
}

function parseInitialInventory(raw, errors) {
  const result = {
    quantity: 0,
    lowStockThreshold: DEFAULT_LOW_STOCK_THRESHOLD,
  };
  if (raw === undefined || raw === null) return result;
  if (!isPlainObject(raw)) {
    errors.push("Inventory must be an object.");
    return result;
  }

  if (raw.quantity !== undefined) {
    if (
      typeof raw.quantity !== "number" ||
      !Number.isInteger(raw.quantity) ||
      raw.quantity < 0 ||
      raw.quantity > MAX_STOCK_QUANTITY
    ) {
      errors.push(
        `Initial quantity must be a whole number between 0 and ${MAX_STOCK_QUANTITY}.`,
      );
    } else {
      result.quantity = raw.quantity;
    }
  }

  if (raw.lowStockThreshold !== undefined) {
    if (
      typeof raw.lowStockThreshold !== "number" ||
      !Number.isInteger(raw.lowStockThreshold) ||
      raw.lowStockThreshold < 0 ||
      raw.lowStockThreshold > MAX_STOCK_QUANTITY
    ) {
      errors.push(
        `Low stock threshold must be a whole number between 0 and ${MAX_STOCK_QUANTITY}.`,
      );
    } else {
      result.lowStockThreshold = raw.lowStockThreshold;
    }
  }

  return result;
}

/**
 * Validates a complete product payload (used for creation and for the merged
 * result of an update). Returns normalized fields ready to be persisted.
 */
function validateProductCreate(body) {
  if (!isPlainObject(body)) {
    return {
      errors: ["Request body must be a JSON object."],
      value: null,
    };
  }

  const errors = [];
  const value = {};

  parseName(body.name, errors, value);
  parseSlug(body.slug, errors, value);
  parseSku(body.sku, errors, value);
  parseBrand(body.brand, errors, value);
  parseCategory(body.category, errors, value);
  parseType(body.type, errors, value);

  if (body.condition === undefined || body.condition === null || body.condition === "") {
    value.condition = "New";
  } else {
    parseCondition(body.condition, errors, value);
  }

  parseOptionalText(body.shortDescription, {
    fieldName: "shortDescription",
    label: "Short description",
    maxLength: 300,
    value,
    errors,
    allowNull: true,
  });
  parseOptionalText(body.description, {
    fieldName: "description",
    label: "Description",
    maxLength: 5000,
    value,
    errors,
    allowNull: true,
  });

  value.specifications = parseSpecifications(body.specifications, errors);

  parsePrice(body.retailPrice, {
    fieldName: "retailPrice",
    label: "Retail price",
    value,
    errors,
  });
  parsePrice(body.wholesalePrice, {
    fieldName: "wholesalePrice",
    label: "Wholesale price",
    value,
    errors,
  });

  if (
    typeof value.retailPrice === "number" &&
    typeof value.wholesalePrice === "number" &&
    value.wholesalePrice > value.retailPrice
  ) {
    errors.push("Wholesale price must not exceed retail price.");
  }

  parseSalePrice(body.salePrice, errors, value);
  parseOptionalDate(body.saleStartDate, {
    fieldName: "saleStartDate",
    label: "Sale start date",
    errors,
    value,
  });
  parseOptionalDate(body.saleEndDate, {
    fieldName: "saleEndDate",
    label: "Sale end date",
    errors,
    value,
  });
  validateSaleFields(value, errors);

  parseBadges(body.badges, errors, value);
  parseHighlights(body.highlights, errors, value);
  parseFeaturedOrder(body.featuredOrder, errors, value);

  value.images = parseImages(body.images, errors);

  if (body.featured === undefined || body.featured === null) {
    value.featured = false;
  } else if (typeof body.featured !== "boolean") {
    errors.push("Featured must be true or false.");
  } else {
    value.featured = body.featured;
  }

  if (body.status === undefined || body.status === null || body.status === "") {
    value.status = "Draft";
  } else {
    parseStatus(body.status, errors, value);
  }

  if (!value.slug) {
    const generated = generateSlug(value.name || "");
    if (!generated) {
      errors.push("A slug is required.");
    } else {
      value.slug = generated;
    }
  }

  if (value.status === "Active" && value.images.length === 0) {
    errors.push("At least one image is required for active products.");
  }

  const inventory = parseInitialInventory(body.inventory, errors);
  value.inventory = inventory;

  return errors.length > 0
    ? { errors, value: null }
    : { errors: [], value };
}

/**
 * Validates a partial product update. Cross-field rules (wholesale vs retail,
 * active image requirement, slug generation on rename) are checked by the
 * service after merging the update with the stored product.
 */
function validateProductUpdate(body) {
  if (!isPlainObject(body)) {
    return {
      errors: ["Request body must be a JSON object."],
      value: null,
    };
  }

  const errors = [];
  const value = {};
  const has = (key) => hasOwn(body, key) && body[key] !== undefined;

  if (!PRODUCT_UPDATE_FIELDS.some((key) => has(key))) {
    return {
      errors: ["At least one product field must be provided for update."],
      value: null,
    };
  }

  if (has("name")) parseName(body.name, errors, value);
  if (has("slug")) parseSlug(body.slug, errors, value);
  if (has("sku")) parseSku(body.sku, errors, value);
  if (has("brand")) parseBrand(body.brand, errors, value);
  if (has("category")) parseCategory(body.category, errors, value);
  if (has("type")) parseType(body.type, errors, value);
  if (has("condition")) parseCondition(body.condition, errors, value);
  if (has("shortDescription")) {
    parseOptionalText(body.shortDescription, {
      fieldName: "shortDescription",
      label: "Short description",
      maxLength: 300,
      value,
      errors,
      allowNull: true,
    });
  }
  if (has("description")) {
    parseOptionalText(body.description, {
      fieldName: "description",
      label: "Description",
      maxLength: 5000,
      value,
      errors,
      allowNull: true,
    });
  }
  if (has("specifications")) {
    value.specifications = parseSpecifications(body.specifications, errors);
  }
  if (has("retailPrice")) {
    parsePrice(body.retailPrice, {
      fieldName: "retailPrice",
      label: "Retail price",
      value,
      errors,
    });
  }
  if (has("wholesalePrice")) {
    parsePrice(body.wholesalePrice, {
      fieldName: "wholesalePrice",
      label: "Wholesale price",
      value,
      errors,
    });
  }
  if (has("salePrice")) parseSalePrice(body.salePrice, errors, value);
  if (has("saleStartDate")) {
    parseOptionalDate(body.saleStartDate, {
      fieldName: "saleStartDate",
      label: "Sale start date",
      errors,
      value,
    });
  }
  if (has("saleEndDate")) {
    parseOptionalDate(body.saleEndDate, {
      fieldName: "saleEndDate",
      label: "Sale end date",
      errors,
      value,
    });
  }
  if (has("badges")) parseBadges(body.badges, errors, value);
  if (has("highlights")) parseHighlights(body.highlights, errors, value);
  if (has("featuredOrder")) parseFeaturedOrder(body.featuredOrder, errors, value);
  if (has("images")) {
    value.images = parseImages(body.images, errors);
  }
  if (has("featured")) {
    if (typeof body.featured !== "boolean") {
      errors.push("Featured must be true or false.");
    } else {
      value.featured = body.featured;
    }
  }
  if (has("status")) parseStatus(body.status, errors, value);

  return errors.length > 0
    ? { errors, value: null }
    : { errors: [], value };
}

/**
 * Extracts only the editable product fields from a stored document, producing
 * a canonical plain object suitable for merging with validated updates.
 */
function extractProductFields(product) {
  const specs = product.specifications || {};
  const category = product.category;

  return {
    name: product.name,
    slug: product.slug,
    sku: product.sku,
    brand: product.brand,
    category:
      category && typeof category === "object" && category._id
        ? String(category._id)
        : String(category || ""),
    type: product.type,
    condition: product.condition || "New",
    shortDescription: product.shortDescription || "",
    description: product.description || "",
    specifications: {
      processor: specs.processor || "",
      ram: specs.ram || "",
      storage: specs.storage || "",
      graphics: specs.graphics || "",
      display: specs.display || "",
      operatingSystem: specs.operatingSystem || "",
      connectivity: specs.connectivity || "",
      battery: specs.battery || "",
      additional: Array.isArray(specs.additional)
        ? specs.additional.map((entry) => ({
            label: entry.label,
            value: entry.value,
          }))
        : [],
    },
    retailPrice: product.retailPrice,
    wholesalePrice: product.wholesalePrice,
    salePrice: product.salePrice ?? null,
    saleStartDate: product.saleStartDate || null,
    saleEndDate: product.saleEndDate || null,
    badges: Array.isArray(product.badges) ? [...product.badges] : [],
    highlights: Array.isArray(product.highlights) ? [...product.highlights] : [],
    images: Array.isArray(product.images)
      ? product.images.map((image) => ({
          url: image.url,
          publicId: image.publicId || "",
          alt: image.alt || "",
          isPrimary: Boolean(image.isPrimary),
        }))
      : [],
    featured: Boolean(product.featured),
    featuredOrder: Number.isInteger(product.featuredOrder)
      ? product.featuredOrder
      : 0,
    status: product.status || "Draft",
  };
}

function readPriceFilter(source, key, errors) {
  const param = readQueryParam(source, key);
  if (param.error) {
    errors.push(param.error);
    return null;
  }
  if (!param.provided || param.value === "") return null;

  const parsed = parseNonNegativeNumberQuery(param.value);
  if (parsed === null || parsed > MAX_LIST_PRICE) {
    errors.push(`${key} must be a non-negative number.`);
    return null;
  }
  return parsed;
}

function readBooleanFilter(source, key, errors) {
  const param = readQueryParam(source, key);
  if (param.error) {
    errors.push(param.error);
    return undefined;
  }
  if (!param.provided || param.value === "") return undefined;

  const parsed = parseBooleanQuery(param.value);
  if (parsed === null) {
    errors.push(`${key} must be true or false.`);
    return undefined;
  }
  return parsed;
}

/**
 * Parses and allowlists public/admin product list query parameters.
 */
function parseProductListQuery(query, { admin = false } = {}) {
  const source = isPlainObject(query) ? query : {};
  const errors = [];

  const pagination = parsePaginationQuery(source, {
    defaultLimit: DEFAULT_PRODUCT_LIST_LIMIT,
    maxLimit: admin ? MAX_ADMIN_LIST_LIMIT : MAX_PUBLIC_PRODUCT_LIST_LIMIT,
  });
  errors.push(...pagination.errors);

  const searchParam = readQueryParam(source, "search");
  if (searchParam.error) errors.push(searchParam.error);
  const search = searchParam.value || "";
  if (search.length > 100) {
    errors.push("search must be 100 characters or fewer.");
  }

  const categoryParam = readQueryParam(source, "category");
  let category = null;
  if (categoryParam.error) {
    errors.push(categoryParam.error);
  } else if (categoryParam.value) {
    const raw = categoryParam.value;
    if (isValidObjectIdString(raw)) {
      category = { type: "id", value: raw.toLowerCase() };
    } else if (isValidSlug(raw, 200)) {
      category = { type: "slug", value: raw.toLowerCase() };
    } else {
      errors.push("category must be a valid category id or slug.");
    }
  }

  const brandParam = readQueryParam(source, "brand");
  if (brandParam.error) errors.push(brandParam.error);
  const brand = brandParam.value || "";
  if (brand.length > 80) {
    errors.push("brand must be 80 characters or fewer.");
  }

  const conditionParam = readQueryParam(source, "condition");
  let condition = null;
  if (conditionParam.error) {
    errors.push(conditionParam.error);
  } else if (conditionParam.value) {
    condition = matchEnum(conditionParam.value, PRODUCT_CONDITIONS);
    if (!condition) {
      errors.push(
        `condition must be one of: ${PRODUCT_CONDITIONS.join(", ")}.`,
      );
    }
  }

  const typeParam = readQueryParam(source, "type");
  let type = null;
  if (typeParam.error) {
    errors.push(typeParam.error);
  } else if (typeParam.value) {
    type = matchEnum(typeParam.value, PRODUCT_TYPES);
    if (!type) {
      errors.push(`type must be one of: ${PRODUCT_TYPES.join(", ")}.`);
    }
  }

  const minPrice = readPriceFilter(source, "minPrice", errors);
  const maxPrice = readPriceFilter(source, "maxPrice", errors);
  if (minPrice !== null && maxPrice !== null && minPrice > maxPrice) {
    errors.push("minPrice must not be greater than maxPrice.");
  }

  const featured = readBooleanFilter(source, "featured", errors);
  const inStock = readBooleanFilter(source, "inStock", errors);
  const onSale = readBooleanFilter(source, "onSale", errors);

  const badgeParam = readQueryParam(source, "badge");
  let badge = null;
  if (badgeParam.error) {
    errors.push(badgeParam.error);
  } else if (badgeParam.value) {
    badge = matchEnum(badgeParam.value, PRODUCT_BADGES);
    if (!badge) {
      errors.push(`badge must be one of: ${PRODUCT_BADGES.join(", ")}.`);
    }
  }

  const sortParam = readQueryParam(source, "sort");
  let sort = "newest";
  if (sortParam.error) {
    errors.push(sortParam.error);
  } else if (sortParam.value) {
    const candidate = sortParam.value.toLowerCase();
    if (!hasOwn(PRODUCT_SORT_OPTIONS, candidate)) {
      errors.push(
        `sort must be one of: ${Object.keys(PRODUCT_SORT_OPTIONS).join(", ")}.`,
      );
    } else {
      sort = candidate;
    }
  }

  let status = null;
  if (admin) {
    const statusParam = readQueryParam(source, "status");
    if (statusParam.error) {
      errors.push(statusParam.error);
    } else if (statusParam.value) {
      status = matchEnum(statusParam.value, PRODUCT_STATUSES);
      if (!status) {
        errors.push(`status must be one of: ${PRODUCT_STATUSES.join(", ")}.`);
      }
    }
  }

  if (errors.length > 0) {
    return { errors, value: null };
  }

  return {
    errors: [],
    value: {
      admin,
      search,
      category,
      brand,
      condition,
      type,
      minPrice,
      maxPrice,
      featured,
      inStock,
      onSale,
      badge,
      sort,
      sortOption: PRODUCT_SORT_OPTIONS[sort],
      page: pagination.value.page,
      limit: pagination.value.limit,
      skip: pagination.value.skip,
      status,
    },
  };
}

function parseFeaturedProductsQuery(query) {
  const source = isPlainObject(query) ? query : {};
  const errors = [];
  let limit = 8;

  const limitParam = readQueryParam(source, "limit");
  if (limitParam.error) {
    errors.push(limitParam.error);
  } else if (limitParam.provided && limitParam.value !== "") {
    if (!/^\d+$/.test(limitParam.value)) {
      errors.push(
        `limit must be an integer between 1 and ${MAX_FEATURED_PRODUCTS_LIMIT}.`,
      );
    } else {
      limit = Number(limitParam.value);
      if (
        !Number.isSafeInteger(limit) ||
        limit < 1 ||
        limit > MAX_FEATURED_PRODUCTS_LIMIT
      ) {
        errors.push(
          `limit must be an integer between 1 and ${MAX_FEATURED_PRODUCTS_LIMIT}.`,
        );
      }
    }
  }

  if (errors.length > 0) return { errors, value: null };
  return { errors: [], value: { limit } };
}

module.exports = {
  PRODUCT_SORT_OPTIONS,
  extractProductFields,
  parseFeaturedProductsQuery,
  parseProductListQuery,
  validateProductCreate,
  validateProductUpdate,
};
