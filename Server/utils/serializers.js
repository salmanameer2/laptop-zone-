/**
 * Response serializers. Every API response passes through an explicit
 * allowlist so private fields (password hashes, wholesale prices, Cloudinary
 * public IDs on public endpoints, internal Mongoose fields) are never leaked.
 */

function toSafeAdmin(admin) {
  if (!admin) return null;

  return {
    id: String(admin._id),
    name: admin.name || "Administrator",
    email: admin.email,
    role: admin.role || "admin",
  };
}

function serializeCategoryReference(category) {
  if (!category) return null;

  if (typeof category === "object" && category.name !== undefined) {
    return {
      id: String(category._id),
      name: category.name,
      slug: category.slug,
      type: category.type,
    };
  }

  return String(category);
}

function serializeProductReference(product) {
  if (!product) return null;

  if (typeof product === "object" && product.name !== undefined) {
    const reference = {
      id: String(product._id),
      name: product.name,
      slug: product.slug,
    };
    if (product.sku) reference.sku = product.sku;
    return reference;
  }

  return String(product);
}

function serializeSpecifications(specifications) {
  const source = specifications || {};
  return {
    processor: source.processor || "",
    ram: source.ram || "",
    storage: source.storage || "",
    graphics: source.graphics || "",
    display: source.display || "",
    operatingSystem: source.operatingSystem || "",
    connectivity: source.connectivity || "",
    battery: source.battery || "",
    additional: Array.isArray(source.additional)
      ? source.additional.map((entry) => ({
          label: entry.label,
          value: entry.value,
        }))
      : [],
  };
}

function toTimestamp(value) {
  if (!value) return null;
  const time = new Date(value).getTime();
  return Number.isFinite(time) ? time : null;
}

/**
 * Computes whether an optional promotional price is currently active.
 * A promotion is active only when a sale price below retail is set and the
 * current time falls inside the optional start/end window.
 */
function computeSaleState(product, now = new Date()) {
  const retailPrice = Number(product?.retailPrice);
  const salePrice =
    product?.salePrice === null || product?.salePrice === undefined
      ? null
      : Number(product.salePrice);

  let saleActive = false;
  if (
    Number.isFinite(retailPrice) &&
    retailPrice > 0 &&
    Number.isFinite(salePrice) &&
    salePrice > 0 &&
    salePrice < retailPrice
  ) {
    const nowTime = now instanceof Date ? now.getTime() : Number(now);
    const startTime = toTimestamp(product.saleStartDate);
    const endTime = toTimestamp(product.saleEndDate);
    const afterStart = startTime === null || nowTime >= startTime;
    const beforeEnd = endTime === null || nowTime <= endTime;
    saleActive = afterStart && beforeEnd;
  }

  const discountPercent =
    saleActive && Number.isFinite(retailPrice) && retailPrice > 0
      ? Math.round(((retailPrice - salePrice) / retailPrice) * 100)
      : 0;

  return { saleActive, salePrice, discountPercent };
}

function normalizeBadges(product) {
  const allowed = [
    "New Arrival",
    "Best Seller",
    "Hot Deal",
    "Recommended",
    "Limited Stock",
  ];
  const badges = (Array.isArray(product?.badges) ? product.badges : []).filter(
    (badge) => typeof badge === "string" && allowed.includes(badge),
  );
  return [...new Set(badges)];
}

function normalizeHighlights(product) {
  const highlights = (Array.isArray(product?.highlights) ? product.highlights : [])
    .filter((entry) => typeof entry === "string" && entry.trim())
    .map((entry) => entry.trim());
  return [...new Set(highlights)];
}

function serializePublicImages(images) {
  return (Array.isArray(images) ? images : []).map((image) => ({
    url: image.url,
    alt: image.alt || "",
    isPrimary: Boolean(image.isPrimary),
  }));
}

function serializeAdminImages(images) {
  return (Array.isArray(images) ? images : []).map((image) => ({
    url: image.url,
    publicId: image.publicId || "",
    alt: image.alt || "",
    isPrimary: Boolean(image.isPrimary),
  }));
}

/**
 * Public product shape. Explicitly excludes wholesalePrice, status, and
 * Cloudinary public IDs.
 */
function toPublicProduct(product, { now = new Date() } = {}) {
  if (!product) return null;
  const sale = computeSaleState(product, now);

  return {
    id: String(product._id),
    name: product.name,
    slug: product.slug,
    sku: product.sku,
    brand: product.brand,
    category: serializeCategoryReference(product.category),
    type: product.type,
    condition: product.condition,
    shortDescription: product.shortDescription || "",
    description: product.description || "",
    specifications: serializeSpecifications(product.specifications),
    retailPrice: product.retailPrice,
    salePrice: sale.saleActive ? sale.salePrice : null,
    saleActive: sale.saleActive,
    discountPercent: sale.discountPercent,
    badges: normalizeBadges(product),
    highlights: normalizeHighlights(product),
    images: serializePublicImages(product.images),
    featured: Boolean(product.featured),
    createdAt: product.createdAt,
    updatedAt: product.updatedAt,
  };
}

/**
 * Admin product shape. Includes wholesalePrice, status, and image public IDs.
 */
function toAdminProduct(product, { now = new Date() } = {}) {
  if (!product) return null;
  const sale = computeSaleState(product, now);

  return {
    id: String(product._id),
    name: product.name,
    slug: product.slug,
    sku: product.sku,
    brand: product.brand,
    category: serializeCategoryReference(product.category),
    type: product.type,
    condition: product.condition,
    shortDescription: product.shortDescription || "",
    description: product.description || "",
    specifications: serializeSpecifications(product.specifications),
    retailPrice: product.retailPrice,
    wholesalePrice: product.wholesalePrice,
    salePrice: product.salePrice ?? null,
    saleStartDate: product.saleStartDate || null,
    saleEndDate: product.saleEndDate || null,
    saleActive: sale.saleActive,
    discountPercent: sale.discountPercent,
    badges: normalizeBadges(product),
    highlights: normalizeHighlights(product),
    images: serializeAdminImages(product.images),
    featured: Boolean(product.featured),
    featuredOrder: Number.isInteger(product.featuredOrder)
      ? product.featuredOrder
      : 0,
    status: product.status,
    createdAt: product.createdAt,
    updatedAt: product.updatedAt,
  };
}

function toCategory(
  category,
  { productCount = 0, includePrivateFields = false } = {},
) {
  if (!category) return null;
  const image = category.image || {};

  const serializedImage = {
    url: image.url || "",
    alt: image.alt || "",
  };
  if (includePrivateFields) {
    serializedImage.publicId = image.publicId || "";
  }

  return {
    id: String(category._id),
    name: category.name,
    slug: category.slug,
    description: category.description || "",
    type: category.type,
    image: serializedImage,
    status: category.status,
    productCount,
    createdAt: category.createdAt,
    updatedAt: category.updatedAt,
  };
}

function computeStockState(quantity, lowStockThreshold) {
  const safeQuantity = Number(quantity) || 0;
  const safeThreshold = Number(lowStockThreshold) || 0;

  let stockStatus = "in_stock";
  if (safeQuantity === 0) {
    stockStatus = "out_of_stock";
  } else if (safeQuantity <= safeThreshold) {
    stockStatus = "low_stock";
  }

  return {
    quantity: safeQuantity,
    lowStockThreshold: safeThreshold,
    isLowStock: stockStatus === "low_stock",
    isOutOfStock: stockStatus === "out_of_stock",
    stockStatus,
  };
}

function serializeInventoryProduct(product) {
  if (!product) return null;

  if (typeof product === "object" && product.name !== undefined) {
    const images = Array.isArray(product.images) ? product.images : [];
    const primaryImage =
      images.find((image) => image.isPrimary) || images[0] || null;

    return {
      id: String(product._id),
      name: product.name,
      sku: product.sku,
      brand: product.brand,
      type: product.type,
      status: product.status,
      retailPrice: product.retailPrice,
      image: primaryImage ? primaryImage.url : "",
    };
  }

  return String(product);
}

function toInventoryItem(inventory) {
  if (!inventory) return null;

  return {
    id: String(inventory._id),
    product: serializeInventoryProduct(inventory.product),
    ...computeStockState(inventory.quantity, inventory.lowStockThreshold),
    createdAt: inventory.createdAt,
    updatedAt: inventory.updatedAt,
  };
}

function toInquiry(inquiry) {
  if (!inquiry) return null;

  return {
    id: String(inquiry._id),
    customerName: inquiry.customerName,
    contactPerson: inquiry.contactPerson || "",
    businessName: inquiry.businessName || "",
    email: inquiry.email,
    phone: inquiry.phone,
    whatsapp: inquiry.whatsapp || "",
    inquiryType: inquiry.inquiryType,
    product: serializeProductReference(inquiry.product),
    productOfInterest: inquiry.productOfInterest || "",
    estimatedQuantity:
      inquiry.estimatedQuantity === null ||
      inquiry.estimatedQuantity === undefined
        ? null
        : inquiry.estimatedQuantity,
    subject: inquiry.subject,
    message: inquiry.message,
    internalNotes: inquiry.internalNotes || "",
    status: inquiry.status,
    isRead: Boolean(inquiry.isRead),
    createdAt: inquiry.createdAt,
    updatedAt: inquiry.updatedAt,
  };
}

/**
 * Public business settings shape. Admin account data is never part of the
 * settings model, and this allowlist keeps the response strictly public.
 */
function toPublicSettings(settings) {
  if (!settings) return null;
  return {
    businessName: settings.businessName || "",
    ownerName: settings.ownerName || "",
    rating:
      typeof settings.rating === "number" && settings.rating > 0
        ? settings.rating
        : null,
    tagline: settings.tagline || "",
    description: settings.description || "",
    phone: settings.phone || "",
    whatsapp: settings.whatsapp || "",
    email: settings.email || "",
    address: {
      line1: settings.address?.line1 || "",
      line2: settings.address?.line2 || "",
      city: settings.address?.city || "",
      country: settings.address?.country || "",
    },
    mapUrl: settings.mapUrl || "",
    hours: Array.isArray(settings.hours)
      ? settings.hours.map((slot) => ({
          days: slot.days || "",
          time: slot.time || "",
        }))
      : [],
    socials: {
      facebook: settings.socials?.facebook || "",
      instagram: settings.socials?.instagram || "",
      youtube: settings.socials?.youtube || "",
      x: settings.socials?.x || "",
    },
    footerInfo: {
      about: settings.footerInfo?.about || "",
      note: settings.footerInfo?.note || "",
    },
    siteUrl: settings.siteUrl || "",
  };
}

function toAdminSettings(settings) {
  const base = toPublicSettings(settings);
  if (!base) return null;
  return {
    ...base,
    updatedAt: settings.updatedAt || null,
  };
}

/**
 * Minimal receipt returned to a public inquiry submitter. Never returns
 * internal management fields.
 */
function toPublicInquiryReceipt(inquiry) {
  if (!inquiry) return null;

  return {
    id: String(inquiry._id),
    inquiryType: inquiry.inquiryType,
    status: inquiry.status || "New",
    createdAt: inquiry.createdAt,
  };
}

module.exports = {
  computeSaleState,
  computeStockState,
  toAdminProduct,
  toAdminSettings,
  toCategory,
  toInquiry,
  toInventoryItem,
  toPublicInquiryReceipt,
  toPublicProduct,
  toPublicSettings,
  toSafeAdmin,
};
