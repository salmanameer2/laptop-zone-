import { apiRequest } from "./api";
import {
  normalizeAdminSettings,
  normalizePublicSettings,
} from "./adapters";

/** Fetch public business details (name, contacts, hours, socials, footer). */
export async function fetchPublicSettings() {
  const body = await apiRequest({
    url: "/settings/public",
    method: "get",
  });
  return normalizePublicSettings(body?.data);
}

/** Admin: fetch the stored business settings document. */
export async function fetchAdminSettings() {
  const body = await apiRequest({
    url: "/settings",
    method: "get",
  });
  return normalizeAdminSettings(body?.data);
}

/**
 * Admin: save business settings. Accepts the API-shaped payload built by
 * AdminSettings; server-side validation is authoritative.
 */
export async function updateAdminSettings(payload) {
  const body = await apiRequest({
    url: "/settings",
    method: "put",
    data: payload,
  });
  return normalizeAdminSettings(body?.data);
}
