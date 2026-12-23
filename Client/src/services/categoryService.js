import { apiRequest } from "./api";
import {
  cleanParams,
  normalizeAdminCategory,
  normalizePublicCategory,
  toApiCategoryStatus,
  toApiType,
} from "./adapters";

function buildCategoryPayload(input = {}) {
  const payload = {};
  if ("name" in input) payload.name = input.name;
  if ("slug" in input) payload.slug = input.slug;
  if ("description" in input) payload.description = input.description;
  if ("type" in input) payload.type = toApiType(input.type);
  if ("status" in input) payload.status = toApiCategoryStatus(input.status);

  if ("image" in input) {
    if (typeof input.image === "string") {
      payload.image = {
        url: input.image,
        publicId: input.imagePublicId || "",
        alt: input.imageAlt || input.name || "",
      };
    } else if (input.image && typeof input.image === "object") {
      payload.image = {
        url: input.image.url || "",
        publicId: input.image.publicId || "",
        alt: input.image.alt || input.name || "",
      };
    } else {
      payload.image = { url: "", publicId: "", alt: "" };
    }
  }

  return payload;
}

/* ---------------------------------------------------------------- public */

export async function fetchPublicCategories(params = {}) {
  const query = cleanParams(params);
  if (query.type) query.type = toApiType(query.type);
  const body = await apiRequest({
    url: "/categories",
    method: "get",
    params: query,
  });
  return (Array.isArray(body?.data) ? body.data : [])
    .map(normalizePublicCategory)
    .filter(Boolean);
}

export async function fetchPublicCategoryBySlug(slug) {
  const body = await apiRequest({
    url: `/categories/${encodeURIComponent(slug)}`,
    method: "get",
  });
  return normalizePublicCategory(body?.data);
}

/* ----------------------------------------------------------------- admin */

export async function fetchAdminCategories(params = {}) {
  const query = cleanParams(params);
  if (query.type) query.type = toApiType(query.type);
  if (query.status) query.status = toApiCategoryStatus(query.status);
  const body = await apiRequest({
    url: "/categories/admin",
    method: "get",
    params: query,
  });
  return (Array.isArray(body?.data) ? body.data : [])
    .map(normalizeAdminCategory)
    .filter(Boolean);
}

export async function fetchAdminCategory(id) {
  const body = await apiRequest({
    url: `/categories/admin/${encodeURIComponent(id)}`,
    method: "get",
  });
  return normalizeAdminCategory(body?.data);
}

export async function createCategory(input) {
  const body = await apiRequest({
    url: "/categories",
    method: "post",
    data: buildCategoryPayload(input),
  });
  return normalizeAdminCategory(body?.data);
}

export async function updateCategory(id, input) {
  const body = await apiRequest({
    url: `/categories/${encodeURIComponent(id)}`,
    method: "put",
    data: buildCategoryPayload(input),
  });
  return normalizeAdminCategory(body?.data);
}

export async function deleteCategory(id) {
  const body = await apiRequest({
    url: `/categories/${encodeURIComponent(id)}`,
    method: "delete",
  });
  return body?.data;
}
