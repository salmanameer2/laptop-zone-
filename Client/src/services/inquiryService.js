import { apiRequest } from "./api";
import {
  cleanParams,
  normalizeInquiry,
  normalizePagination,
  toApiInquiryStatus,
  toApiInquiryType,
} from "./adapters";

/* ---------------------------------------------------------------- public */

/**
 * Submit a public inquiry. UI-friendly keys are mapped to the backend
 * contract here so forms cannot accidentally send server-managed fields.
 */
export async function submitInquiry(input = {}) {
  const payload = {
    customerName: input.name ?? input.customerName ?? "",
    email: input.email ?? "",
    phone: input.phone ?? "",
    inquiryType: toApiInquiryType(input.inquiryType || "General"),
    subject: input.subject ?? "",
    message: input.message ?? "",
  };

  if (input.productId) {
    payload.product = input.productId;
  }

  // Optional wholesale / business fields. Empty values are omitted so older
  // general inquiries keep their original compact payload.
  const optionalText = {
    contactPerson: input.contactPerson,
    businessName: input.businessName,
    whatsapp: input.whatsapp,
    productOfInterest: input.productOfInterest,
  };
  Object.entries(optionalText).forEach(([key, value]) => {
    const text = typeof value === "string" ? value.trim() : "";
    if (text) payload[key] = text;
  });

  if (
    input.estimatedQuantity !== undefined &&
    input.estimatedQuantity !== null &&
    input.estimatedQuantity !== ""
  ) {
    payload.estimatedQuantity = Number(input.estimatedQuantity);
  }

  const body = await apiRequest({
    url: "/inquiries",
    method: "post",
    data: payload,
  });

  return {
    receipt: body?.data || null,
    message: body?.message || "Inquiry submitted successfully.",
  };
}

/* ----------------------------------------------------------------- admin */

export async function fetchAdminInquiries(params = {}) {
  const query = cleanParams(params);

  if (query.type) {
    query.inquiryType = toApiInquiryType(query.type);
    delete query.type;
  } else if (query.inquiryType) {
    query.inquiryType = toApiInquiryType(query.inquiryType);
  }

  if (query.status) query.status = toApiInquiryStatus(query.status);

  if (query.read) {
    if (query.read === "read") query.isRead = "true";
    if (query.read === "unread") query.isRead = "false";
    delete query.read;
  }

  const body = await apiRequest({
    url: "/inquiries",
    method: "get",
    params: query,
  });

  return {
    items: (Array.isArray(body?.data) ? body.data : [])
      .map(normalizeInquiry)
      .filter(Boolean),
    pagination: normalizePagination(body?.pagination),
    message: body?.message || "",
  };
}

/** Fetch every page of the admin inquiry list (max 100 per request). */
export async function fetchAllAdminInquiries(params = {}) {
  const limit = 100;
  const first = await fetchAdminInquiries({ ...params, page: 1, limit });
  const items = [...first.items];
  for (let page = 2; page <= first.pagination.totalPages; page += 1) {
    const next = await fetchAdminInquiries({ ...params, page, limit });
    items.push(...next.items);
  }
  return { items, pagination: first.pagination };
}

export async function fetchAdminInquiry(id) {
  const body = await apiRequest({
    url: `/inquiries/${encodeURIComponent(id)}`,
    method: "get",
  });
  return normalizeInquiry(body?.data);
}

export async function updateInquiryStatus(id, status) {
  const body = await apiRequest({
    url: `/inquiries/${encodeURIComponent(id)}/status`,
    method: "patch",
    data: { status: toApiInquiryStatus(status) },
  });
  return normalizeInquiry(body?.data);
}

export async function updateInquiryRead(id, isRead) {
  const body = await apiRequest({
    url: `/inquiries/${encodeURIComponent(id)}/read`,
    method: "patch",
    data: { isRead: Boolean(isRead) },
  });
  return normalizeInquiry(body?.data);
}

/** Admin: save private internal notes on an inquiry (never shown publicly). */
export async function updateInquiryNotes(id, internalNotes) {
  const body = await apiRequest({
    url: `/inquiries/${encodeURIComponent(id)}/notes`,
    method: "patch",
    data: { internalNotes },
  });
  return normalizeInquiry(body?.data);
}

export async function deleteInquiry(id) {
  const body = await apiRequest({
    url: `/inquiries/${encodeURIComponent(id)}`,
    method: "delete",
  });
  return body?.data;
}
