export const ADMIN_DATA_CHANGED_EVENT = "lz:admin-data-changed";

/** Tell the admin shell (sidebar/header badges) to refresh its live counts. */
export function notifyAdminDataChanged() {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event(ADMIN_DATA_CHANGED_EVENT));
  }
}
