import { useEffect, useState } from "react";
import { useLocation } from "react-router-dom";
import { fetchInventory } from "../services/inventoryService";
import { fetchAdminInquiries } from "../services/inquiryService";
import { ADMIN_DATA_CHANGED_EVENT } from "../utils/adminEvents";

/**
 * Live badge counts for the admin shell:
 * - stockAlerts: low-stock + out-of-stock inventory records
 * - newInquiries: inquiries whose status is "New"
 *
 * Counts are read from the pagination totals of lightweight list requests
 * (limit=1) and silently fall back to zero if the API is unavailable.
 */
export default function useAdminMetaCounts() {
  const { pathname } = useLocation();
  const [counts, setCounts] = useState({ stockAlerts: 0, newInquiries: 0 });

  useEffect(() => {
    let active = true;

    async function loadCounts() {
      const [low, out, fresh] = await Promise.allSettled([
        fetchInventory({ stockStatus: "low", page: 1, limit: 1 }),
        fetchInventory({ stockStatus: "out", page: 1, limit: 1 }),
        fetchAdminInquiries({ status: "new", page: 1, limit: 1 }),
      ]);

      if (!active) return;
      const lowTotal =
        low.status === "fulfilled" ? low.value.pagination.total : 0;
      const outTotal =
        out.status === "fulfilled" ? out.value.pagination.total : 0;
      const newTotal =
        fresh.status === "fulfilled" ? fresh.value.pagination.total : 0;

      setCounts({
        stockAlerts: lowTotal + outTotal,
        newInquiries: newTotal,
      });
    }

    loadCounts();

    function handleChanged() {
      loadCounts();
    }

    window.addEventListener(ADMIN_DATA_CHANGED_EVENT, handleChanged);
    return () => {
      active = false;
      window.removeEventListener(ADMIN_DATA_CHANGED_EVENT, handleChanged);
    };
  }, [pathname]);

  return counts;
}
