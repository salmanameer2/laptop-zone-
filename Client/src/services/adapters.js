import {
  BADGE_TONES,
  BUSINESS,
  PRODUCT_BADGES,
  SPEC_GROUPS,
} from "../utils/constants";

/**
 * Adapters between API response shapes and the shapes expected by the
 * existing Laptop Zone UI. Nothing here invents backend data: unsupported
 * fields (ratings, public stock counts) are deliberately omitted.
 */

export function normalizeKey(value) {
  return String(value ?? "")
    .trim()
    .toLowerCase()
    .replace(/[\s-]+/g, "_");
}

export function normalizePagination(pagination = {}) {
  const page = Number(pagination.page) || 1;
  const limit = Number(pagination.limit) || 0;
  const total = Number(pagination.total) || 0;
  const totalPages = Number(pagination.totalPages) || 0;
  return { page, limit, total, totalPages };
}

/* ------------------------------------------------------------ enum maps */

const TYPE_KEY_BY_TITLE = {
  Laptop: "laptop",
  Accessory: "accessory",
};
const TYPE_TITLE_BY_KEY = {
  laptop: "Laptop",
  accessory: "Accessory",
};

const CONDITION_KEY_BY_TITLE = {
  New: "new",
  Used: "used",
  Refurbished: "refurbished",
};
const CONDITION_TITLE_BY_KEY = {
  new: "New",
  used: "Used",
  refurbished: "Refurbished",
};

const PRODUCT_STATUS_KEY_BY_TITLE = {
  Active: "active",
  Draft: "draft",
  Archived: "archived",
};
const PRODUCT_STATUS_TITLE_BY_KEY = {
  active: "Active",
  draft: "Draft",
  archived: "Archived",
};

const CATEGORY_STATUS_KEY_BY_TITLE = {
  Active: "active",
  Inactive: "inactive",
};
const CATEGORY_STATUS_TITLE_BY_KEY = {
  active: "Active",
  inactive: "Inactive",
};

const INQUIRY_STATUS_KEY_BY_TITLE = {
  New: "new",
  "In Progress": "in_progress",
  Resolved: "resolved",
};
const INQUIRY_STATUS_TITLE_BY_KEY = {
  new: "New",
  in_progress: "In Progress",
  resolved: "Resolved",
};

const INQUIRY_TYPE_KEY_BY_TITLE = {
  Product: "product",
  Wholesale: "wholesale",
  General: "general",
};
const INQUIRY_TYPE_TITLE_BY_KEY = {
  product: "Product",
  wholesale: "Wholesale",
  general: "General",
};

export const toApiType = (value) =>
  TYPE_TITLE_BY_KEY[String(value || "").toLowerCase()] ||
  (TYPE_KEY_BY_TITLE[value] ? value : "Laptop");

export const toApiCondition = (value) =>
  CONDITION_TITLE_BY_KEY[String(value || "").toLowerCase()] ||
  (CONDITION_KEY_BY_TITLE[value] ? value : "New");

export const toApiProductStatus = (value) =>
  PRODUCT_STATUS_TITLE_BY_KEY[String(value || "").toLowerCase()] ||
  (PRODUCT_STATUS_KEY_BY_TITLE[value] ? value : "Draft");

export const toApiCategoryStatus = (value) =>
  CATEGORY_STATUS_TITLE_BY_KEY[String(value || "").toLowerCase()] ||
  (CATEGORY_STATUS_KEY_BY_TITLE[value] ? value : "Active");

export const toApiInquiryStatus = (value) =>
  INQUIRY_STATUS_TITLE_BY_KEY[String(value || "").toLowerCase()] ||
  (INQUIRY_STATUS_KEY_BY_TITLE[value] ? value : "New");

export const toApiInquiryType = (value) =>
  INQUIRY_TYPE_TITLE_BY_KEY[String(value || "").toLowerCase()] ||
  (INQUIRY_TYPE_KEY_BY_TITLE[value] ? value : "General");

/* ----------------------------------------------------------- products */

function normalizeImages(rawImages, { includePrivate = false } = {}) {
  const list = Array.isArray(rawImages) ? rawImages : [];
  const withIndex = list
    .filter((image) => image && typeof image.url === "string" && image.url)
    .map((image, index) => ({
      url: image.url,
      alt: image.alt || "",
      isPrimary: Boolean(image.isPrimary),
      publicId: includePrivate ? image.publicId || "" : undefined,
      _index: index,
    }));

  withIndex.sort((a, b) => {
    if (a.isPrimary !== b.isPrimary) return a.isPrimary ? -1 : 1;
    return a._index - b._index;
  });

  const imageObjects = withIndex.map((entry) =>
    includePrivate
      ? {
          url: entry.url,
          alt: entry.alt,
          isPrimary: entry.isPrimary,
          publicId: entry.publicId,
        }
      : { url: entry.url, alt: entry.alt, isPrimary: entry.isPrimary },
  );
  return {
    imageObjects,
    images: imageObjects.map((image) => image.url),
  };
}

function normalizeCategoryRef(rawCategory) {
  if (rawCategory && typeof rawCategory === "object") {
    return {
      id: rawCategory.id || rawCategory._id || "",
      name: rawCategory.name || "",
      slug: rawCategory.slug || "",
      type: rawCategory.type || "",
    };
  }
  return { id: "", name: "", slug: "", type: "" };
}

function normalizeSpecifications(rawSpecs) {
  const specs = rawSpecs && typeof rawSpecs === "object" ? rawSpecs : {};
  const additional = Array.isArray(specs.additional)
    ? specs.additional
        .filter((entry) => entry && entry.label && entry.value)
        .map((entry) => ({
          label: String(entry.label),
          value: String(entry.value),
        }))
    : [];

  const core = {
    processor: specs.processor || "",
    ram: specs.ram || "",
    storage: specs.storage || "",
    graphics: specs.graphics || "",
    display: specs.display || "",
    operatingSystem: specs.operatingSystem || "",
    connectivity: specs.connectivity || "",
    battery: specs.battery || "",
  };

  return { ...core, additional };
}

function buildSpecEntries(specs) {
  const entries = [];
  SPEC_GROUPS.forEach(({ group, fields }) => {
    fields.forEach(({ key, label }) => {
      if (specs[key]) entries.push({ group, label, value: specs[key] });
    });
  });
  specs.additional.forEach((entry) => {
    entries.push({ group: "Other", label: entry.label, value: entry.value });
  });
  return entries;
}

function normalizeBadgeList(rawBadges) {
  const list = Array.isArray(rawBadges) ? rawBadges : [];
  const seen = new Set();
  const badges = [];
  list.forEach((label) => {
    if (typeof label !== "string") return;
    if (!PRODUCT_BADGES.includes(label) || seen.has(label)) return;
    seen.add(label);
    badges.push({ label, tone: BADGE_TONES[label] || "blue" });
  });
  return badges;
}

function normalizeHighlights(rawHighlights) {
  if (!Array.isArray(rawHighlights)) return [];
  return rawHighlights
    .filter((entry) => typeof entry === "string" && entry.trim())
    .map((entry) => entry.trim());
}

function normalizeProduct(raw, { admin = false } = {}) {
  if (!raw || typeof raw !== "object") return null;

  const category = normalizeCategoryRef(raw.category);
  const images = normalizeImages(raw.images, { includePrivate: admin });
  const specifications = normalizeSpecifications(raw.specifications);
  const retailPrice = Number(raw.retailPrice) || 0;
  const rawSalePrice = Number(raw.salePrice);
  const saleActive =
    Boolean(raw.saleActive) &&
    Number.isFinite(rawSalePrice) &&
    rawSalePrice > 0 &&
    rawSalePrice < retailPrice;
  const salePrice = saleActive ? rawSalePrice : null;
  const price = saleActive ? salePrice : retailPrice;
  const oldPrice = saleActive ? retailPrice : 0;
  const discountPercent = saleActive
    ? Number(raw.discountPercent) ||
      Math.round(((retailPrice - salePrice) / retailPrice) * 100)
    : 0;
  const badges = normalizeBadgeList(raw.badges);
  const highlights = normalizeHighlights(raw.highlights);
  const shortSpecs = [
    specifications.processor,
    specifications.ram,
    specifications.storage,
    specifications.display || specifications.graphics,
  ]
    .filter(Boolean)
    .join(" · ");

  const product = {
    id: String(raw.id || raw._id || ""),
    name: raw.name || "",
    slug: raw.slug || "",
    sku: raw.sku || "",
    brand: raw.brand || "",
    categoryId: category.id,
    categoryName: category.name || "Uncategorised",
    categorySlug: category.slug,
    categoryType: category.type,
    type: TYPE_KEY_BY_TITLE[raw.type] || normalizeKey(raw.type) || "laptop",
    typeTitle: raw.type || "Laptop",
    condition:
      CONDITION_KEY_BY_TITLE[raw.condition] ||
      normalizeKey(raw.condition) ||
      "new",
    conditionTitle: raw.condition || "New",
    shortDescription: raw.shortDescription || "",
    description: raw.description || "",
    specifications,
    specEntries: buildSpecEntries(specifications),
    processor: specifications.processor,
    ram: specifications.ram,
    storage: specifications.storage,
    graphics: specifications.graphics,
    display: specifications.display,
    operatingSystem: specifications.operatingSystem,
    connectivity: specifications.connectivity,
    battery: specifications.battery,
    additionalSpecs: specifications.additional,
    retailPrice,
    price,
    oldPrice,
    salePrice,
    saleActive,
    discountPercent,
    badges,
    badge: badges[0] || null,
    highlights,
    images: images.images,
    imageObjects: images.imageObjects,
    image: images.images[0] || "",
    shortSpecs,
    featured: Boolean(raw.featured),
    createdAt: raw.createdAt || "",
    updatedAt: raw.updatedAt || "",
    // Rating, reviews and stock counts are not exposed by the public API.
    rating: null,
    reviews: null,
    stock: null,
  };

  if (admin) {
    product.wholesalePrice = Number(raw.wholesalePrice) || 0;
    product.status =
      PRODUCT_STATUS_KEY_BY_TITLE[raw.status] ||
      normalizeKey(raw.status) ||
      "draft";
    product.statusTitle =
      raw.status || PRODUCT_STATUS_TITLE_BY_KEY[product.status] || "Draft";
    product.saleStartDate = raw.saleStartDate || "";
    product.saleEndDate = raw.saleEndDate || "";
    product.salePriceRaw =
      Number.isFinite(rawSalePrice) && rawSalePrice > 0 ? rawSalePrice : "";
    product.badgeLabels = badges.map((entry) => entry.label);
    product.featuredOrder = Number.isInteger(raw.featuredOrder)
      ? raw.featuredOrder
      : 0;
  }

  return product;
}

export function normalizePublicProduct(raw) {
  return normalizeProduct(raw, { admin: false });
}

export function normalizeAdminProduct(raw) {
  return normalizeProduct(raw, { admin: true });
}

/* ---------------------------------------------------------- categories */

function normalizeCategory(raw, { admin = false } = {}) {
  if (!raw || typeof raw !== "object") return null;
  const typeKey = TYPE_KEY_BY_TITLE[raw.type] || normalizeKey(raw.type) || "laptop";
  const statusKey =
    CATEGORY_STATUS_KEY_BY_TITLE[raw.status] || normalizeKey(raw.status) || "active";
  const image =
    raw.image && typeof raw.image === "object"
      ? {
          url: raw.image.url || "",
          alt: raw.image.alt || "",
          ...(admin ? { publicId: raw.image.publicId || "" } : {}),
        }
      : { url: "", alt: "" };

  const category = {
    id: String(raw.id || raw._id || ""),
    name: raw.name || "",
    slug: raw.slug || "",
    description: raw.description || "",
    type: typeKey,
    typeTitle: TYPE_TITLE_BY_KEY[typeKey] || raw.type || "Laptop",
    image,
    imageUrl: image.url,
    imageAlt: image.alt || raw.name || "",
    productCount: Number(raw.productCount) || 0,
    createdAt: raw.createdAt || "",
    updatedAt: raw.updatedAt || "",
  };

  if (admin) {
    category.status = statusKey;
    category.statusTitle =
      raw.status || CATEGORY_STATUS_TITLE_BY_KEY[statusKey] || "Active";
  }

  return category;
}

export function normalizePublicCategory(raw) {
  return normalizeCategory(raw, { admin: false });
}

export function normalizeAdminCategory(raw) {
  return normalizeCategory(raw, { admin: true });
}

/* ----------------------------------------------------------- inventory */

function normalizeStockLevel(stockStatus) {
  if (stockStatus === "out_of_stock") return "out";
  if (stockStatus === "low_stock") return "low";
  return "in";
}

export function normalizeInventoryItem(raw) {
  if (!raw || typeof raw !== "object") return null;
  const rawProductRef = raw.product;
  const productRef =
    rawProductRef && typeof rawProductRef === "object" ? rawProductRef : {};
  const quantity = Number(raw.quantity) || 0;
  const lowStockThreshold = Number(raw.lowStockThreshold) || 0;
  const retailPrice = Number(productRef.retailPrice) || 0;
  const stockStatus = raw.stockStatus || "in_stock";
  const level = normalizeStockLevel(stockStatus);

  return {
    id: String(raw.id || raw._id || ""),
    productId: String(
      productRef.id ||
        productRef._id ||
        (typeof rawProductRef === "string" ? rawProductRef : ""),
    ),
    product: {
      id: String(productRef.id || productRef._id || ""),
      name: productRef.name || "",
      sku: productRef.sku || "",
      brand: productRef.brand || "",
      type: TYPE_KEY_BY_TITLE[productRef.type] || normalizeKey(productRef.type) || "",
      typeTitle: productRef.type || "",
      status:
        PRODUCT_STATUS_KEY_BY_TITLE[productRef.status] ||
        normalizeKey(productRef.status) ||
        "",
      retailPrice,
      image: productRef.image || "",
    },
    quantity,
    lowStockThreshold,
    isLowStock: Boolean(raw.isLowStock),
    isOutOfStock: Boolean(raw.isOutOfStock),
    stockStatus,
    stockLevel: level,
    stockValue: retailPrice * quantity,
    createdAt: raw.createdAt || "",
    updatedAt: raw.updatedAt || "",
  };
}

/* ----------------------------------------------------------- inquiries */

function displayReference(id) {
  const compact = String(id || "").replace(/[^a-zA-Z0-9]/g, "");
  return compact ? `INQ-${compact.slice(-6).toUpperCase()}` : "INQ";
}

export function normalizeInquiry(raw) {
  if (!raw || typeof raw !== "object") return null;
  const id = String(raw.id || raw._id || "");
  const productRef =
    raw.product && typeof raw.product === "object"
      ? raw.product
      : raw.product
        ? { id: String(raw.product) }
        : null;
  const typeKey =
    INQUIRY_TYPE_KEY_BY_TITLE[raw.inquiryType] ||
    normalizeKey(raw.inquiryType) ||
    "general";
  const statusKey =
    INQUIRY_STATUS_KEY_BY_TITLE[raw.status] ||
    normalizeKey(raw.status) ||
    "new";

  return {
    id,
    reference: displayReference(id),
    customerName: raw.customerName || "",
    name: raw.customerName || "",
    contactPerson: raw.contactPerson || "",
    businessName: raw.businessName || "",
    email: raw.email || "",
    phone: raw.phone || "",
    whatsapp: raw.whatsapp || "",
    inquiryType: raw.inquiryType || "General",
    type: typeKey,
    typeTitle: INQUIRY_TYPE_TITLE_BY_KEY[typeKey] || raw.inquiryType || "General",
    product: productRef,
    productId: productRef?.id || "",
    productName: productRef?.name || "",
    productSlug: productRef?.slug || "",
    productSku: productRef?.sku || "",
    productOfInterest: raw.productOfInterest || "",
    estimatedQuantity:
      raw.estimatedQuantity === null || raw.estimatedQuantity === undefined
        ? null
        : Number(raw.estimatedQuantity),
    subject: raw.subject || "",
    message: raw.message || "",
    internalNotes: raw.internalNotes || "",
    status: statusKey,
    statusTitle: INQUIRY_STATUS_TITLE_BY_KEY[statusKey] || raw.status || "New",
    isRead: Boolean(raw.isRead),
    read: Boolean(raw.isRead),
    createdAt: raw.createdAt || "",
    updatedAt: raw.updatedAt || "",
  };
}

export function normalizeAdmin(raw) {
  if (!raw || typeof raw !== "object") return null;
  return {
    id: String(raw.id || raw._id || ""),
    name: raw.name || "Administrator",
    email: raw.email || "",
    role: raw.role || "admin",
  };
}

/* --------------------------------------------------------- settings */

function socialListFromMap(map) {
  const labels = [
    ["facebook", "Facebook"],
    ["instagram", "Instagram"],
    ["youtube", "YouTube"],
    ["x", "X (Twitter)"],
  ];
  return labels
    .filter(([key]) => typeof map?.[key] === "string" && map[key].trim())
    .map(([key, label]) => ({ label, href: map[key].trim() }));
}

function normalizeSettings(raw, { admin = false } = {}) {
  const source = raw && typeof raw === "object" ? raw : {};
  const address = source.address && typeof source.address === "object" ? source.address : {};
  const socialsMap = {
    facebook: source.socials?.facebook || "",
    instagram: source.socials?.instagram || "",
    youtube: source.socials?.youtube || "",
    x: source.socials?.x || "",
  };
  const rawHours = Array.isArray(source.hours)
    ? source.hours
        .filter((slot) => slot && (slot.days || slot.time))
        .map((slot) => ({ days: slot.days || "", time: slot.time || "" }))
    : [];

  // Admin receives the stored values verbatim so optional fields can be
  // cleared. Public consumers get sensible built-in fallbacks instead.
  const line1 = admin ? address.line1 || "" : address.line1 || BUSINESS.addressLine1;
  const line2 = address.line2 || "";
  const city = admin ? address.city || "" : address.city || BUSINESS.city;
  const country = admin ? address.country || "" : address.country || BUSINESS.country;
  const phoneDisplay = admin
    ? source.phone || ""
    : source.phone || BUSINESS.phoneDisplay;
  const phoneHref = `tel:${String(phoneDisplay).replace(/[^\d+]/g, "")}`;
  const whatsappNumber = String(
    admin ? source.whatsapp || "" : source.whatsapp || BUSINESS.whatsappNumber,
  ).replace(/\D/g, "");
  const socials = socialListFromMap(socialsMap);
  const addressLines = [
    [line1, line2].filter(Boolean).join(", "),
    [city, country].filter(Boolean).join(", "),
  ].filter(Boolean);
  const hours =
    rawHours.length > 0 ? rawHours : admin ? [] : BUSINESS.hours;

  const business = {
    name: admin ? source.businessName || "" : source.businessName || BUSINESS.name,
    ownerName: admin
      ? source.ownerName || ""
      : source.ownerName || BUSINESS.ownerName,
    rating: admin
      ? source.rating || ""
      : source.rating || BUSINESS.rating,
    tagline: admin ? source.tagline || "" : source.tagline || BUSINESS.tagline,
    description: admin
      ? source.description || ""
      : source.description || BUSINESS.description,
    city,
    country,
    phoneDisplay,
    phoneHref,
    whatsappNumber,
    email: admin ? source.email || "" : source.email || BUSINESS.email,
    address: addressLines.length > 0 ? addressLines : admin ? [] : BUSINESS.address,
    addressLine1: line1,
    addressLine2: line2,
    hours,
    mapUrl: admin ? source.mapUrl || "" : source.mapUrl || BUSINESS.mapUrl,
    socials,
    socialsMap,
    footerAbout: admin
      ? source.footerInfo?.about || ""
      : source.footerInfo?.about || BUSINESS.footerAbout,
    footerNote: admin
      ? source.footerInfo?.note || ""
      : source.footerInfo?.note || BUSINESS.footerNote,
    siteUrl: source.siteUrl || "",
  };

  if (admin) {
    business.updatedAt = source.updatedAt || null;
  }
  return business;
}

export function normalizePublicSettings(raw) {
  return normalizeSettings(raw, { admin: false });
}

export function normalizeAdminSettings(raw) {
  return normalizeSettings(raw, { admin: true });
}

/* ------------------------------------------------------------- queries */

/** Remove empty query values and normalize booleans for Express query parsing. */
export function cleanParams(params = {}) {
  const result = {};
  Object.entries(params).forEach(([key, value]) => {
    if (value === undefined || value === null || value === "") return;
    if (typeof value === "boolean") {
      result[key] = value ? "true" : "false";
    } else {
      result[key] = value;
    }
  });
  return result;
}

export const SORT_KEY_TO_API = {
  "price-asc": "price_asc",
  "price-desc": "price_desc",
  "name-asc": "name_asc",
  "name-desc": "name_desc",
  "stock-asc": "quantity_asc",
  "stock-desc": "quantity_desc",
  "value-desc": "quantity_desc",
  newest: "newest",
  oldest: "oldest",
  featured: "featured",
  updated: "updated",
};

export const STOCK_LEVEL_TO_API = {
  in: "in_stock",
  low: "low_stock",
  out: "out_of_stock",
};
