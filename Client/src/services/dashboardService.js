import { apiRequest } from "./api";
import { normalizeInquiry } from "./adapters";

/** Admin: live dashboard metrics derived from real database counts. */
export async function fetchDashboardSummary() {
  const body = await apiRequest({
    url: "/admin/dashboard",
    method: "get",
  });
  const data = body?.data || {};
  return {
    products: {
      total: Number(data.products?.total) || 0,
      active: Number(data.products?.active) || 0,
      featured: Number(data.products?.featured) || 0,
    },
    inventory: {
      lowStock: Number(data.inventory?.lowStock) || 0,
      outOfStock: Number(data.inventory?.outOfStock) || 0,
    },
    inquiries: {
      total: Number(data.inquiries?.total) || 0,
      new: Number(data.inquiries?.new) || 0,
      unread: Number(data.inquiries?.unread) || 0,
      wholesale: Number(data.inquiries?.wholesale) || 0,
      recent: (Array.isArray(data.inquiries?.recent)
        ? data.inquiries.recent
        : []
      )
        .map(normalizeInquiry)
        .filter(Boolean),
    },
  };
}
