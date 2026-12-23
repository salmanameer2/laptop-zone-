import { apiRequest } from "./api";
import {
  SORT_KEY_TO_API,
  cleanParams,
  normalizeAdminProduct,
  normalizePagination,
  normalizePublicProduct,
  toApiCondition,
  toApiProductStatus,
  toApiType,
} from "./adapters";

function buildProductQuery(params = {}, { admin = false } = {}) {
  const query = cleanParams(params);
  if (query.type) query.type = toApiType(query.type);
  if (query.condition) query.condition = toApiCondition(query.condition);
  if (query.sort) query.sort = SORT_KEY_TO_API[query.sort] || query.sort;
  if (admin && query.status) {
    query.status = toApiProductStatus(query.status);
  }
  return query;
}

function normalizeProductList(body, normalize) {
  return {
    items: (Array.isArray(body?.data) ? body.data : [])
      .map(normalize)
      .filter(Boolean),
    pagination: normalizePagination(body?.pagination),
    message: body?.message || "",
  };
}

/* ---------------------------------------------------------------- public */

export async function fetchPublicProducts(params = {}) {
  const body = await apiRequest({
    url: "/products",
    method: "get",
    params: buildProductQuery(params),
  });
  return normalizeProductList(body, normalizePublicProduct);
}

export async function fetchFeaturedProducts(limit = 8) {
  const body = await apiRequest({
    url: "/products/featured",
    method: "get",
    params: cleanParams({ limit }),
  });
  return (Array.isArray(body?.data) ? body.data : [])
    .map(normalizePublicProduct)
    .filter(Boolean);
}

export async function fetchPublicProductBySlug(slug) {
  const body = await apiRequest({
    url: `/products/${encodeURIComponent(slug)}`,
    method: "get",
  });
  return normalizePublicProduct(body?.data);
}

/* ----------------------------------------------------------------- admin */

export async function fetchAdminProducts(params = {}) {
  const body = await apiRequest({
    url: "/products/admin",
    method: "get",
    params: buildProductQuery(params, { admin: true }),
  });
  return normalizeProductList(body, normalizeAdminProduct);
}

/**
 * Fetch every page of the admin product list (max 100 per request). Used by
 * the dashboard aggregates and the low-stock filter where the API has no
 * aggregate endpoint of its own.
 */
export async function fetchAllAdminProducts(params = {}) {
  const limit = 100;
  const first = await fetchAdminProducts({ ...params, page: 1, limit });
  const items = [...first.items];
  for (let page = 2; page <= first.pagination.totalPages; page += 1) {
    const next = await fetchAdminProducts({ ...params, page, limit });
    items.push(...next.items);
  }
  return { items, pagination: first.pagination };
}

export async function fetchAdminProduct(id) {
  const body = await apiRequest({
    url: `/products/admin/${encodeURIComponent(id)}`,
    method: "get",
  });
  return normalizeAdminProduct(body?.data);
}

/**
 * Convert admin form values into the exact product payload expected by the
 * backend. Only fields present in `input` are sent, so the same helper works
 * for both create and partial update requests.
 */
export function buildProductPayload(input = {}) {
  const payload = {};

  if ("name" in input) payload.name = input.name;
  if ("slug" in input) payload.slug = input.slug;
  if ("sku" in input) payload.sku = input.sku;
  if ("brand" in input) payload.brand = input.brand;
  if ("categoryId" in input || "category" in input) {
    payload.category = input.categoryId ?? input.category;
  }
  if ("type" in input) payload.type = toApiType(input.type);
  if ("condition" in input) payload.condition = toApiCondition(input.condition);
  if ("shortDescription" in input) {
    payload.shortDescription = input.shortDescription;
  }
  if ("description" in input) payload.description = input.description;

  if ("specifications" in input) {
    const specs = input.specifications || {};
    payload.specifications = {
      processor: specs.processor || "",
      ram: specs.ram || "",
      storage: specs.storage || "",
      graphics: specs.graphics || "",
      display: specs.display || "",
      operatingSystem: specs.operatingSystem || "",
      connectivity: specs.connectivity || "",
      battery: specs.battery || "",
      additional: Array.isArray(specs.additional)
        ? specs.additional
            .filter((entry) => entry?.label?.trim() && entry?.value?.trim())
            .map((entry) => ({
              label: entry.label.trim(),
              value: entry.value.trim(),
            }))
        : [],
    };
  }

  if ("retailPrice" in input || "price" in input) {
    payload.retailPrice = Number(input.retailPrice ?? input.price);
  }
  if ("wholesalePrice" in input) {
    payload.wholesalePrice = Number(input.wholesalePrice);
  }

  if ("salePrice" in input) {
    const raw = input.salePrice;
    payload.salePrice =
      raw === "" || raw === null || raw === undefined ? null : Number(raw);
  }
  if ("saleStartDate" in input) {
    payload.saleStartDate = input.saleStartDate || null;
  }
  if ("saleEndDate" in input) {
    payload.saleEndDate = input.saleEndDate || null;
  }
  if ("badges" in input) {
    payload.badges = Array.isArray(input.badges) ? [...input.badges] : [];
  }
  if ("highlights" in input) {
    payload.highlights = Array.isArray(input.highlights)
      ? input.highlights
          .map((entry) => (typeof entry === "string" ? entry.trim() : ""))
          .filter(Boolean)
      : [];
  }
  if ("featuredOrder" in input) {
    payload.featuredOrder =
      input.featuredOrder === "" || input.featuredOrder === null
        ? 0
        : Number(input.featuredOrder);
  }

  if ("images" in input) {
    payload.images = (Array.isArray(input.images) ? input.images : []).map(
      (image) => {
        if (typeof image === "string") {
          return {
            url: image,
            publicId: "",
            alt: input.name || "",
            isPrimary: false,
          };
        }
        return {
          url: image.url,
          publicId: image.publicId || "",
          alt: image.alt ?? input.name ?? "",
          isPrimary: Boolean(image.isPrimary),
        };
      },
    );
  }

  if ("featured" in input) payload.featured = Boolean(input.featured);
  if ("status" in input) payload.status = toApiProductStatus(input.status);

  if ("inventory" in input && input.inventory) {
    payload.inventory = {
      quantity: Number(input.inventory.quantity),
      lowStockThreshold: Number(input.inventory.lowStockThreshold),
    };
  }

  return payload;
}

export async function createProduct(input) {
  const data = buildProductPayload(input);
  const body = await apiRequest({
    url: "/products",
    method: "post",
    data,
  });
  return normalizeAdminProduct(body?.data);
}

export async function updateProduct(id, input) {
  // Build a partial payload containing only the keys supplied by the caller.
  const data = buildProductPayload(input);
  const body = await apiRequest({
    url: `/products/${encodeURIComponent(id)}`,
    method: "put",
    data,
  });
  return normalizeAdminProduct(body?.data);
}

export async function deleteProduct(id) {
  const body = await apiRequest({
    url: `/products/${encodeURIComponent(id)}`,
    method: "delete",
  });
  return body?.data;
}
