import { apiRequest } from "./api";
import {
  SORT_KEY_TO_API,
  STOCK_LEVEL_TO_API,
  cleanParams,
  normalizeInventoryItem,
  normalizePagination,
} from "./adapters";

export async function fetchInventory(params = {}) {
  const query = cleanParams(params);
  if (query.stockStatus) {
    query.stockStatus = STOCK_LEVEL_TO_API[query.stockStatus] || query.stockStatus;
  }
  if (query.sort) query.sort = SORT_KEY_TO_API[query.sort] || query.sort;

  const body = await apiRequest({
    url: "/inventory",
    method: "get",
    params: query,
  });

  return {
    items: (Array.isArray(body?.data) ? body.data : [])
      .map(normalizeInventoryItem)
      .filter(Boolean),
    pagination: normalizePagination(body?.pagination),
    message: body?.message || "",
  };
}

/** Fetch every page of the inventory list (max 100 per request). */
export async function fetchAllInventory(params = {}) {
  const limit = 100;
  const first = await fetchInventory({ ...params, page: 1, limit });
  const items = [...first.items];
  for (let page = 2; page <= first.pagination.totalPages; page += 1) {
    const next = await fetchInventory({ ...params, page, limit });
    items.push(...next.items);
  }
  return { items, pagination: first.pagination };
}

export async function fetchInventoryItem(productId) {
  const body = await apiRequest({
    url: `/inventory/${encodeURIComponent(productId)}`,
    method: "get",
  });
  return normalizeInventoryItem(body?.data);
}

/** action: "increase" | "decrease" | "set"; amount: whole number. */
export async function adjustInventory(productId, { action, amount }) {
  const body = await apiRequest({
    url: `/inventory/${encodeURIComponent(productId)}/adjust`,
    method: "patch",
    data: { action, amount: Number(amount) },
  });
  return normalizeInventoryItem(body?.data);
}

/** Set absolute quantity and/or lowStockThreshold. */
export async function setInventory(productId, updates = {}) {
  const data = {};
  if (updates.quantity !== undefined) data.quantity = Number(updates.quantity);
  if (updates.lowStockThreshold !== undefined) {
    data.lowStockThreshold = Number(updates.lowStockThreshold);
  }
  const body = await apiRequest({
    url: `/inventory/${encodeURIComponent(productId)}`,
    method: "patch",
    data,
  });
  return normalizeInventoryItem(body?.data);
}
