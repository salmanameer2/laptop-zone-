import { LOW_STOCK_THRESHOLD } from "./constants";

/* ------------------------------------------------------------------ dates */

export function formatDate(value) {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);
  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(date);
}

export function formatDateTime(value) {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);
  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  }).format(date);
}

export function todayISO() {
  return new Date().toISOString().slice(0, 10);
}

/* ------------------------------------------------------------------ strings */

export function initialsOf(name = "") {
  const parts = String(name).trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  return parts
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase();
}

export function slugify(value = "") {
  return String(value)
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

/* ------------------------------------------------------------------ stock */

export function getStockLevel(stock) {
  const quantity = Number(stock) || 0;
  if (quantity <= 0) return "out";
  if (quantity <= LOW_STOCK_THRESHOLD) return "low";
  return "in";
}

export const STOCK_LEVEL_LABEL = {
  in: "In stock",
  low: "Low stock",
  out: "Out of stock",
};

/* ------------------------------------------------------------------ images */

export const FALLBACK_PRODUCT_IMAGE = "/images/hero-laptop.jpg";

/** Image onError handler that swaps a broken image for the local fallback once. */
export function handleImageError(fallback = FALLBACK_PRODUCT_IMAGE) {
  return (event) => {
    const image = event.currentTarget;
    if (!image || image.dataset.fallbackApplied) return;
    image.dataset.fallbackApplied = "true";
    image.src = fallback;
  };
}

/* ------------------------------------------------------------------ phones */

/** Convert a local Pakistani number (0300…) to WhatsApp format (92300…). */
export function toWhatsAppNumber(phone = "") {
  let digits = String(phone).replace(/\D/g, "");
  if (digits.startsWith("0")) digits = `92${digits.slice(1)}`;
  return digits;
}

/* ------------------------------------------------------------------ header */

const PAGE_TITLES = [
  { match: /^\/admin\/products\/add\/?$/, section: "Catalogue", title: "Add Product" },
  { match: /^\/admin\/products\/edit\/[^/]+\/?$/, section: "Catalogue", title: "Edit Product" },
  { match: /^\/admin\/products\/?$/, section: "Catalogue", title: "Products" },
  { match: /^\/admin\/categories\/?$/, section: "Catalogue", title: "Categories" },
  { match: /^\/admin\/inventory\/?$/, section: "Catalogue", title: "Inventory" },
  { match: /^\/admin\/inquiries\/[^/]+\/?$/, section: "Customers", title: "Inquiry Details" },
  { match: /^\/admin\/inquiries\/?$/, section: "Customers", title: "Inquiries" },
  { match: /^\/admin\/settings\/?$/, section: "System", title: "Settings" },
  { match: /^\/admin\/?$/, section: "Overview", title: "Dashboard" },
];

export function getAdminPageMeta(pathname = "") {
  return (
    PAGE_TITLES.find((item) => item.match.test(pathname)) || {
      section: "Admin",
      title: "Page Not Found",
    }
  );
}
